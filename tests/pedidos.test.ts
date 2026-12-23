import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import * as db from '../src/db';
import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
  const pedidosCreados: number[] = [];

  before(async () => {
    await prepararBase();
  });

  after(async () => {
    if (pedidosCreados.length === 0) return;
    await db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidosCreados]);
  });

  test('POST /api/pedidos calcula el total del pedido', async () => {
    const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
    const muffin = await productoPorNombre('Muffin de chocolate'); // $2500

    const res = await postConToken(agente(), '/api/pedidos', {
      mesa: '3',
      cliente: 'Ana',
      items: [
        { productoId: espresso.id, cantidad: 2 },
        { productoId: muffin.id, cantidad: 1 },
      ],
    }, 'anónimo');
    const id = Number(res.body?.id);
    if (Number.isInteger(id)) pedidosCreados.push(id);

    assert.equal(res.status, 201);
    assert.equal(res.body.mesa, '3');
    assert.equal(res.body.cliente, 'Ana');
    assert.equal(res.body.estado, 'abierto');
    // 5740 x 2 + 2500 x 1 = 13980
    assert.equal(Number(res.body.total), 13980);
    assert.equal(res.body.items.length, 2);
  });

  test('el total es la suma de calcularPrecio() por cantidad', async () => {
    const filtrado = await productoPorNombre('Filtrado Taza grande Brasil'); // $6700

    const res = await postConToken(agente(), '/api/pedidos', {
      mesa: '1',
      cliente: 'Beto',
      items: [{ productoId: filtrado.id, cantidad: 3 }],
    }, 'anónimo');
    const id = Number(res.body?.id);
    if (Number.isInteger(id)) pedidosCreados.push(id);

    assert.equal(res.status, 201);
    assert.equal(Number(res.body.total), 6700 * 3);
  });

  test('GET /api/pedidos lista los pedidos de todas las mesas', async () => {
    const res = await agente().get('/api/pedidos');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.pedidos));
    assert.ok(res.body.pedidos.length >= 2);
  });

  test('GET /api/pedidos/:id devuelve el pedido con sus items', async () => {
    const etiopia = await productoPorNombre('Espresso Taza grande Etiopía'); // $11140

    const creado = await postConToken(agente(), '/api/pedidos', {
      mesa: '7',
      cliente: 'Caro',
      items: [{ productoId: etiopia.id, cantidad: 1 }],
    }, 'anónimo');
    const id = Number(creado.body?.id);
    if (Number.isInteger(id)) pedidosCreados.push(id);

    const res = await agente().get(`/api/pedidos/${creado.body.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.cliente, 'Caro');
    assert.equal(res.body.items.length, 1);
    assert.equal(Number(res.body.total), 11140);
  });

  test('el estado de un pedido se puede actualizar', async () => {
    const colombia = await productoPorNombre('Espresso Pocillo Colombia');

    const creado = await postConToken(agente(), '/api/pedidos', {
      mesa: '2',
      cliente: 'Dani',
      items: [{ productoId: colombia.id, cantidad: 1 }],
    }, 'anónimo');
    const id = Number(creado.body?.id);
    if (Number.isInteger(id)) pedidosCreados.push(id);

    const res = await patchConToken(agente(), `/api/pedidos/${creado.body.id}/estado`, {
      estado: 'preparando',
    }, 'anónimo');

    assert.equal(res.status, 200);
    assert.equal(res.body.estado, 'preparando');
  });
});

type Conexion = import('pg').PoolClient;
type EstadoPedidos = Awaited<ReturnType<typeof leerEstadoPedidos>>;

function exigirExclusividad(): Promise<void> {
  return obtenerReservaPedidos().verificar();
}

async function leerEstadoPedidos(cliente: Pick<Conexion, 'query'>) {
  const { rows: pedidos } = await cliente.query<{ id: number }>('SELECT * FROM pedidos ORDER BY id');
  const { rows: items } = await cliente.query<{ id: number; pedido_id: number }>('SELECT * FROM pedido_items ORDER BY id');
  return { pedidos, items };
}

function mismoEstado(actual: EstadoPedidos, esperado: EstadoPedidos): boolean {
  return JSON.stringify(actual) === JSON.stringify(esperado);
}

function altaPropia(antes: EstadoPedidos, despues: EstadoPedidos, id: number) {
  if (antes.pedidos.some(pedido => pedido.id === id) || antes.items.some(item => item.pedido_id === id)) return undefined;
  const nuevas = despues.pedidos.filter(pedido => pedido.id === id);
  if (nuevas.length !== 1) return undefined;
  const idsPrevios = new Set(antes.items.map(item => item.id));
  if (despues.items.some(item => !idsPrevios.has(item.id) && item.pedido_id !== id)) return undefined;
  const resto = {
    pedidos: despues.pedidos.filter(pedido => pedido.id !== id),
    items: despues.items.filter(item => item.pedido_id !== id),
  };
  return mismoEstado(resto, antes) ? nuevas[0] : undefined;
}

function propagarErrores(errores: unknown[], mensaje: string): void {
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, mensaje);
}

async function limpiarPedidoPropio(id: number, antes: EstadoPedidos, despues: EstadoPedidos): Promise<void> {
  const reserva = obtenerReservaPedidos();
  const cliente = await reserva.limpieza.connect();
  const errores: unknown[] = [];
  let transaccion = false;
  let descartar = true;
  try {
    await cliente.query('BEGIN');
    transaccion = true;
    await exigirExclusividad();
    const { rows } = await cliente.query('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]);
    const actual = await leerEstadoPedidos(cliente);
    const propio = altaPropia(antes, actual, id);
    if (!propio || rows.length !== 1 || JSON.stringify(rows[0]) !== JSON.stringify(propio) ||
      !mismoEstado(actual, despues)) {
      throw new Error('Cambió la evidencia de propiedad antes de la limpieza.');
    }
    await exigirExclusividad();
    const borrado = await cliente.query('DELETE FROM pedidos WHERE id = $1', [id]);
    if (borrado.rowCount !== 1 || !mismoEstado(await leerEstadoPedidos(cliente), antes)) {
      throw new Error('El borrado no restituyó el estado previo de pedidos e ítems.');
    }
    await exigirExclusividad();
    await cliente.query('COMMIT');
    transaccion = false;
    await exigirExclusividad();
    descartar = false;
  } catch (error) {
    errores.push(error);
    if (transaccion) {
      try { await cliente.query('ROLLBACK'); }
      catch (reversion) { errores.push(reversion); }
    }
    try { reserva.retener('escritura-incierta'); }
    catch (retencion) { errores.push(retencion); }
  } finally {
    try { cliente.release(descartar); }
    catch (error) { errores.push(error); }
  }
  propagarErrores(errores, 'Falló la limpieza o la reversión del pedido.');
}

type RespuestaPedido = Awaited<ReturnType<typeof postConToken>>;

async function comprobarCreacionLocal(
  enviar: () => Promise<RespuestaPedido>,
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
    const res = await enviar();
    const candidato: unknown = res.body?.id;
    huboRespuesta = true;
    if (typeof candidato === 'number' && Number.isInteger(candidato) && candidato > 0 && candidato <= 2147483647) {
      id = candidato;
    }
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
        if (id === undefined || !altaPropia(antes, despues, id)) {
          throw new Error('No se pudo acreditar la propiedad por ID. Puede quedar un residuo.');
        }
        await limpiarPedidoPropio(id, antes, despues);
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

  test('CA-19: REST acepta 100 unidades y calcula el total', async () => {
    const cliente = 'CA19-' + randomBytes(10).toString('hex');
    await comprobarCreacionLocal(
      () => postConToken(agente(), '/api/pedidos', {
        mesa: '3',
        cliente,
        items: [{ productoId: muffin.id, cantidad: 100 }],
      }, 'anónimo'),
      res => {
        assert.equal(res.status, 201);
        assert.equal(res.body.items.length, 1);
        assert.equal(res.body.items[0].cantidad, 100);
        assert.equal(Number(res.body.total), 100 * muffin.precio);
      },
    );
  });

  test('CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', async (t) => {
    const items = [{ productoId: muffin.id, cantidad: 1 }];

    async function contarFilas() {
      const { rows } = await obtenerReservaPedidos().persistencia.query<{ pedidos: string; items: string }>(
        `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
                (SELECT count(*) FROM pedido_items) AS items`
      );
      return rows[0];
    }

    for (const { omitido, error } of [
      { omitido: 'mesa', error: 'La mesa no es válida.' },
      { omitido: 'cliente', error: 'El nombre del cliente no es válido.' },
    ]) {
      await t.test(`sin ${omitido}`, async () => {
        const marca = randomBytes(10).toString('hex');
        const datos = omitido === 'mesa' ? { cliente: marca } : { mesa: marca };
        const antes = await contarFilas();
        await comprobarCreacionLocal(
          () => postConToken(agente(), '/api/pedidos', { ...datos, items }, 'anónimo'),
          async (res, errores) => {
            try { assert.equal(res.status, 400); } catch (fallo) { errores.push(fallo); }
            try { assert.deepEqual(res.body, { error }); } catch (fallo) { errores.push(fallo); }
            try { assert.deepEqual(await contarFilas(), antes); } catch (fallo) { errores.push(fallo); }
          },
          true,
        );
      });
    }
  });
});
