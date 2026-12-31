import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { pool } from '../src/db';
import { altaPropia, leerEstadoPedidos, limpiarPedidoPropio, mismoEstado } from './limpieza-transaccional-pedidos';
import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
import {
  agente, conPedidoFuncional, conSesionFuncional, consultarFuncional, prepararBase, productoFuncionalPorNombre,
} from './helpers';

describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
  let estadoPrevio: Awaited<ReturnType<typeof leerEstadoPedidos>>;
  before(async () => {
    await prepararBase();
    estadoPrevio = await leerEstadoPedidos(pool);
  });
  after(async () => {
    assert.deepEqual(await leerEstadoPedidos(pool), estadoPrevio);
  });

  test('crearPedido calcula el total del pedido mixto', async () => {
    const espresso = await productoFuncionalPorNombre('Espresso Pocillo Colombia');
    const muffin = await productoFuncionalPorNombre('Muffin de chocolate');
    await conPedidoFuncional({
      mesaId: 3, cliente: 'Ana',
      items: [{ productoId: espresso.id, cantidad: 2 }, { productoId: muffin.id, cantidad: 1 }],
    }, async pedido => {
      assert.equal(pedido.estado, 'PENDIENTE');
      assert.deepEqual(pedido.mesa, { numero: 3 });
      assert.equal(pedido.total, 13980);
      assert.deepEqual(pedido.items, [{ cantidad: 2, subtotal: 11480 }, { cantidad: 1, subtotal: 2500 }]);
      await conSesionFuncional('mozo', async cookie => {
        const { pedido: guardado } = await consultarFuncional<{ pedido: { cliente: string } }>(
          'query ClienteDelPedido($id: ID!) { pedido(id: $id) { cliente } }', { id: pedido.id }, cookie,
        );
        assert.deepEqual(guardado, { cliente: 'Ana' });
      });
    });
  });

  test('el total es la suma de precios por cantidad', async () => {
    const filtrado = await productoFuncionalPorNombre('Filtrado Taza grande Brasil');
    await conPedidoFuncional({
      mesaId: 1, cliente: 'Beto', items: [{ productoId: filtrado.id, cantidad: 3 }],
    }, pedido => {
      assert.equal(filtrado.precio, 6700);
      assert.equal(pedido.total, 20100);
      assert.deepEqual(pedido.items, [{ cantidad: 3, subtotal: 20100 }]);
    });
  });

  test('pedidos lista pedidos de distintas mesas con sesión', async () => {
    const muffin = await productoFuncionalPorNombre('Muffin de chocolate');
    const items = [{ productoId: muffin.id, cantidad: 1 }];
    await conPedidoFuncional({ mesaId: 1, cliente: 'Listado uno', items }, primero =>
      conPedidoFuncional({ mesaId: 2, cliente: 'Listado dos', items }, segundo =>
        conSesionFuncional('barista', async cookie => {
          const { pedidos } = await consultarFuncional<{ pedidos: { id: string; mesa: { numero: number } }[] }>(
            'query PedidosPorMesa { pedidos(limit: 100) { id mesa { numero } } }', {}, cookie,
          );
          assert.deepEqual(pedidos.find(pedido => pedido.id === primero.id), { id: primero.id, mesa: { numero: 1 } });
          assert.deepEqual(pedidos.find(pedido => pedido.id === segundo.id), { id: segundo.id, mesa: { numero: 2 } });
        })));
  });

  test('pedido por ID devuelve detalle e ítems', async () => {
    const etiopia = await productoFuncionalPorNombre('Espresso Taza grande Etiopía');
    await conPedidoFuncional({
      mesaId: 7, cliente: 'Caro', items: [{ productoId: etiopia.id, cantidad: 1 }],
    }, creado => conSesionFuncional('barista', async cookie => {
      const { pedido } = await consultarFuncional<{ pedido: unknown }>(`query DetalleFuncional($id: ID!) {
        pedido(id: $id) { id cliente total items { producto { id nombre } cantidad subtotal } }
      }`, { id: creado.id }, cookie);
      assert.deepEqual(pedido, {
        id: creado.id, cliente: 'Caro', total: 11140,
        items: [{ producto: { id: etiopia.id, nombre: etiopia.nombre }, cantidad: 1, subtotal: 11140 }],
      });
    }));
  });

  test('el estado de un pedido se puede actualizar', async () => {
    const colombia = await productoFuncionalPorNombre('Espresso Pocillo Colombia');
    await conPedidoFuncional({
      mesaId: 2, cliente: 'Dani', items: [{ productoId: colombia.id, cantidad: 1 }],
    }, creado => conSesionFuncional('barista', async cookie => {
      const { cambiarEstadoPedido } = await consultarFuncional<{ cambiarEstadoPedido: unknown }>(`
        mutation PrepararPedidoFuncional($id: ID!) {
          cambiarEstadoPedido(id: $id, estado: EN_PREPARACION) { id estado }
        }`, { id: creado.id }, cookie);
      assert.deepEqual(cambiarEstadoPedido, { id: creado.id, estado: 'EN_PREPARACION' });
      const { pedido } = await consultarFuncional<{ pedido: unknown }>(
        'query EstadoPersistido($id: ID!) { pedido(id: $id) { id estado } }', { id: creado.id }, cookie,
      );
      assert.deepEqual(pedido, cambiarEstadoPedido);
    }));
  });
});
function exigirExclusividad(): Promise<void> {
  return obtenerReservaPedidos().verificar();
}

function propagarErrores(errores: unknown[], mensaje: string): void {
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, mensaje);
}

type EntradaPedido = {
  mesaId?: number;
  cliente?: string;
  items: { productoId: string; cantidad: number }[];
};

type RespuestaPedido = {
  status: number;
  body: {
    data?: { crearPedido?: {
      id?: unknown; total: number; mesa: { numero: number } | null; cliente: string | null;
      estado: string; items: { cantidad: number; subtotal: number }[];
    } } | null;
    errors?: { extensions?: { code?: string } }[];
  };
};

const crearPedido = (input: EntradaPedido): Promise<RespuestaPedido> =>
  agente().sinCookies().post('/graphql').send({
    query: `mutation CrearPedido($input: NuevoPedidoInput!) {
      crearPedido(input: $input) {
        id total estado mesa { numero } cliente items { cantidad subtotal }
      }
    }`,
    variables: { input },
  });

function idDevuelto(res: RespuestaPedido): number | undefined {
  const id = res.body.data?.crearPedido?.id;
  if (typeof id === 'string' && /^[1-9][0-9]{0,9}$/.test(id) && Number(id) <= 2147483647) {
    return Number(id);
  }
}

function verificarAlta(res: RespuestaPedido) {
  assert.equal(res.status, 200);
  assert.equal(res.body.errors, undefined);
  const pedido = res.body.data?.crearPedido;
  assert.ok(pedido);
  return pedido;
}

async function comprobarCreacionLocal(
  input: EntradaPedido,
  comprobar: (respuesta: RespuestaPedido, errores: unknown[]) => void | Promise<void>,
  rechazoEsperado = false,
): Promise<void> {
  const reserva = obtenerReservaPedidos();
  await exigirExclusividad();
  const antes = await leerEstadoPedidos(reserva.persistencia);
  const errores: unknown[] = [];
  let id: number | undefined;
  let rechazoCorrecto = false;
  let huboRespuesta = false;
  try {
    await exigirExclusividad();
    const res = await crearPedido(input);
    huboRespuesta = true;
    id = idDevuelto(res);
    await comprobar(res, errores);
    rechazoCorrecto = rechazoEsperado && errores.length === 0;
  } catch (error) {
    errores.push(error);
  } finally {
    try {
      await exigirExclusividad();
      const despues = await leerEstadoPedidos(reserva.persistencia);
      await exigirExclusividad();
      if (!huboRespuesta) reserva.retener('escritura-incierta');
      const intacto = mismoEstado(antes, despues);
      if (!intacto || (huboRespuesta && !rechazoCorrecto)) {
        const alta = id === undefined ? undefined : altaPropia(antes, despues, id);
        if (id === undefined || !alta || !('mesa' in alta) || !('cliente' in alta) ||
            alta.mesa !== (input.mesaId === undefined ? null : String(input.mesaId)) ||
            alta.cliente !== (input.cliente ?? null)) {
          throw new Error('No se pudo acreditar la propiedad por ID. Puede quedar un residuo.');
        }
        await limpiarPedidoPropio(reserva, id, antes, despues);
      }
    } catch (cause) {
      errores.push(new Error('Limpieza sin confirmar bajo las garantías de aislamiento. Puede quedar un residuo.', { cause }));
      try { reserva.retener('escritura-incierta'); }
      catch (retencion) { errores.push(retencion); }
    }
  }
  propagarErrores(errores, 'Fallaron el caso de pedidos o su limpieza.');
}

describe('Pedidos reservados', () => {
  let muffin: { id: number; precio: number };
  before(async () => {
    const reserva = obtenerReservaPedidos();
    await exigirExclusividad();
    const { rows } = await reserva.persistencia.query<{ id: number; precio: string | number }>(
      'SELECT id, precio_base AS precio FROM productos WHERE nombre = $1 AND activo AND tipo = $2',
      ['Muffin de chocolate', 'pasteleria'],
    ).catch(cause => {
      throw new Error('No se pudo verificar la preparación previa con identidad y privilegios autorizados.', { cause });
    });
    await exigirExclusividad();
    const producto = rows[0];
    if (rows.length !== 1 || !Number.isSafeInteger(producto.id) || producto.id <= 0 ||
      Number(producto.precio) !== 2500) {
      throw new Error('La preparación previa del Muffin de chocolate no está acreditada.');
    }
    muffin = { id: producto.id, precio: Number(producto.precio) };
  });

  test('CA-19: GraphQL acepta 20 unidades y calcula el total', async () => {
    const cliente = 'CA19-' + randomBytes(10).toString('hex');
    await comprobarCreacionLocal({
      mesaId: 3,
      cliente,
      items: [{ productoId: String(muffin.id), cantidad: 20 }],
    }, res => {
      const pedido = verificarAlta(res);
      assert.equal(pedido.items.length, 1);
      assert.equal(pedido.items[0].cantidad, 20);
      assert.equal(pedido.total, 20 * muffin.precio);
    });
  });

  test('CA-20: GraphQL admite omisiones válidas y rechaza 21 unidades', async t => {
    const items = [{ productoId: String(muffin.id), cantidad: 1 }];
    await t.test('sin mesa', async () => {
      const cliente = randomBytes(10).toString('hex');
      await comprobarCreacionLocal({ cliente, items }, res => {
        const pedido = verificarAlta(res);
        assert.equal(pedido.mesa, null);
        assert.equal(pedido.total, muffin.precio);
        assert.equal(pedido.items.length, 1);
        assert.equal(pedido.items[0].cantidad, 1);
      });
    });
    await t.test('sin cliente', async () => {
      await comprobarCreacionLocal({ mesaId: 3, items }, res => {
        const pedido = verificarAlta(res);
        assert.deepEqual(pedido.mesa, { numero: 3 });
        assert.equal(pedido.cliente, null);
        assert.equal(pedido.total, muffin.precio);
        assert.equal(pedido.items.length, 1);
        assert.equal(pedido.items[0].cantidad, 1);
      });
    });
    await t.test('cantidad 21', async () => {
      const contarFilas = async () => {
        const { rows } = await obtenerReservaPedidos().persistencia.query<{ pedidos: string; items: string }>(`
          SELECT (SELECT count(*) FROM pedidos) AS pedidos,
                 (SELECT count(*) FROM pedido_items) AS items`);
        return rows[0];
      };
      await exigirExclusividad();
      const antes = await contarFilas();
      const cliente = randomBytes(10).toString('hex');
      await comprobarCreacionLocal({
        mesaId: 3, cliente, items: [{ productoId: String(muffin.id), cantidad: 21 }],
      }, async (res, errores) => {
        try { assert.equal(res.status, 200); } catch (fallo) { errores.push(fallo); }
        try { assert.equal(res.body.data, null); } catch (fallo) { errores.push(fallo); }
        try {
          assert.deepEqual(res.body.errors?.map(error => error.extensions?.code), ['BAD_USER_INPUT']);
        } catch (fallo) { errores.push(fallo); }
        try {
          await exigirExclusividad();
          assert.deepEqual(await contarFilas(), antes);
        } catch (fallo) { errores.push(fallo); }
      }, true);
    });
  });
});
