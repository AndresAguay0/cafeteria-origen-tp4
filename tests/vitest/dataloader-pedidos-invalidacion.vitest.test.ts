import type { QueryResult } from 'pg';
import { expect, test, vi } from 'vitest';

import type { query } from '../../src/db';
import type { MesaPedidosArgs } from '../../src/graphql/generated/types';
import { Mesa } from '../../src/graphql/resolvers/mesa';
import { Mutation } from '../../src/graphql/resolvers/mutation';
import * as pedidos from '../../src/services/pedidos.service';
import type { PedidoLeido } from '../../src/services/pedidos.service';
import type { Pedido, Producto } from '../../src/tipos';
import { crearContextoMock, crearMockFuncion } from './helpers/doubles';

type Ejecutar = (...args: Parameters<typeof query>) => Promise<QueryResult<Pedido>>;
const ejecutar = crearMockFuncion<Ejecutar>();

vi.mock('../../src/db', () => ({
  pool: { connect: async () => ({ query: ejecutar, release: vi.fn() }) },
}));

const limites = [1, 2, 50];
const filtros = limites.flatMap<MesaPedidosArgs>(limit => [
  { limit }, { estado: 'PENDIENTE', limit }, { estado: 'EN_PREPARACION', limit },
]);
const inicial: Pedido = {
  id: 22, mesa: '7', estado: 'abierto', cliente: null, total: 0, creado_en: new Date(0),
};

async function preparar(fallarCommit = false) {
  const ctx = crearContextoMock({ usuario: { id: 1, username: 'barista', rol: 'barista', nombre: null } });
  const eventos: string[] = [];
  const lecturas: string[] = [];
  let confirmado = inicial;
  let escrito: Pedido | undefined;

  // Mantener el cargador real y observar cada clave que necesita una nueva lectura.
  vi.spyOn(pedidos, 'listarPedidos').mockImplementation(async filtros => {
    if (!('mesas' in filtros)) throw new Error('Se esperaba el listado de mesas.');
    const { mesas, estado, limit } = filtros;
    const filas = [confirmado, { ...inicial, id: 21 }, { ...inicial, id: 20, mesa: '8' }];
    return mesas.flatMap(numero => {
      lecturas.push([numero, estado ?? 'todos', limit].join('/'));
      return filas.filter(p => p.mesa === String(numero) && (!estado || p.estado === estado))
        .slice(0, limit).map(pedido => ({ pedido }));
    });
  });

  async function leerListas() {
    const leer = async (numero: number, args: MesaPedidosArgs) => {
      const lista = await Mesa.pedidos({ numero }, args, ctx);
      return lista.map(p => `${p.id}/${p.estado}`);
    };
    return Promise.all([
      ...filtros.map(args => leer(7, args)),
      leer(7, { estado: 'LISTO', limit: 2 }),
      leer(8, { limit: 2 }),
    ]);
  }

  const antes = await leerListas();
  const pendiente = '22/PENDIENTE';
  const ambos = [pendiente, '21/PENDIENTE'];
  expect(antes).toEqual([
    [pendiente], [pendiente], [], ambos, ambos, [], ambos, ambos, [], [], ['20/PENDIENTE'],
  ]);
  lecturas.length = 0;
  const cache = ctx.loaders.pedidosPorMesa;
  const borrar = vi.spyOn(cache, 'clear');
  const vaciar = vi.spyOn(cache, 'clearAll');
  function verificarCacheIntacta() {
    expect(borrar).not.toHaveBeenCalled();
    expect(vaciar).not.toHaveBeenCalled();
    expect(lecturas).toEqual([]);
  }

  // La escritura del doble solo pasa a ser visible cuando termina COMMIT.
  ejecutar.mockImplementation(async (sql, valores = []) => {
    let rows: Pedido[] = [];
    if (sql.startsWith('BEGIN')) {
      eventos.push('BEGIN');
    } else if (/FOR UPDATE/i.test(sql)) {
      rows = [confirmado];
    } else if (/UPDATE pedidos/i.test(sql)) {
      eventos.push('UPDATE');
      escrito = { ...confirmado, estado: String(valores[0]) };
      rows = [escrito];
    } else if (/FROM pedido_items/i.test(sql)) {
      rows = [];
    } else if (sql === 'COMMIT') {
      eventos.push('COMMIT pendiente');
      expect(await leerListas()).toEqual(antes);
      verificarCacheIntacta();
      if (fallarCommit) throw new Error('Falló la confirmación');
      if (!escrito) throw new Error('Falta la escritura.');
      confirmado = escrito;
      eventos.push('COMMIT confirmado');
    } else if (sql === 'ROLLBACK') {
      eventos.push('ROLLBACK');
      escrito = undefined;
    } else {
      throw new Error(`Consulta inesperada en la transacción: ${sql}`);
    }
    return { rows, rowCount: rows.length, command: sql.split(' ')[0], fields: [], oid: 0 };
  });

  return { ctx, antes, leerListas, eventos, lecturas, verificarCacheIntacta };
}

const cambio = { id: '22', estado: 'EN_PREPARACION' } as const;

test('CA-14: tras confirmar, recarga solo las listas afectadas de la mesa para cada límite', async () => {
  const { ctx, antes, leerListas, eventos, lecturas } = await preparar();
  const respuesta = await Mutation.cambiarEstadoPedido(null, cambio, ctx);
  expect(respuesta).toMatchObject({ id: '22', estado: 'EN_PREPARACION' });
  expect(eventos).toEqual(['BEGIN', 'UPDATE', 'COMMIT pendiente', 'COMMIT confirmado']);
  // Consultar otra vez por el resolver: la recarga revela qué claves dejaron de estar en caché.
  const despues = await leerListas();
  const cambioVisible = '22/EN_PREPARACION';
  const ambos = [cambioVisible, '21/PENDIENTE'];
  const pendientes = ['21/PENDIENTE'];
  expect.soft(lecturas.sort()).toEqual(limites.flatMap(limite =>
    ['todos', 'abierto', 'preparando'].map(estado => `7/${estado}/${limite}`)
  ).sort());
  expect(despues).toEqual([
    [cambioVisible], pendientes, [cambioVisible],
    ambos, pendientes, [cambioVisible],
    ambos, pendientes, [cambioVisible],
    antes[9], antes[10],
  ]);
});

test('CA-14: una transición rechazada conserva todas las listas precargadas', async () => {
  const { ctx, antes, leerListas, eventos, verificarCacheIntacta } = await preparar();
  await expect(Mutation.cambiarEstadoPedido(null, { id: '22', estado: 'ENTREGADO' }, ctx))
    .rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
  expect(eventos).toEqual(['BEGIN', 'ROLLBACK']);
  expect(await leerListas()).toEqual(antes);
  verificarCacheIntacta();
});

test('CA-14: si falla COMMIT se revierte la escritura sin invalidar las listas', async () => {
  const { ctx, antes, leerListas, eventos, verificarCacheIntacta } = await preparar(true);
  await expect(Mutation.cambiarEstadoPedido(null, cambio, ctx)).rejects.toThrow('Falló la confirmación');
  expect(eventos).toEqual(['BEGIN', 'UPDATE', 'COMMIT pendiente', 'ROLLBACK']);
  expect(await leerListas()).toEqual(antes);
  verificarCacheIntacta();
});

test('CA-14: al crear un pedido de mesa recarga listas generales y pendientes tras confirmar', async () => {
  const ctx = crearContextoMock({ usuario: { id: 1, username: 'barista', rol: 'barista', nombre: null } });
  const eventos: string[] = [];
  const producto: Producto = {
    id: 8, nombre: 'Café de prueba', tipo: 'espresso', variedad: null, tamano: null,
    gramos: null, precio_base: 300, precio_por_gramo: 0, descripcion: '', activo: false,
  };
  const pedido = (id: number, mesa: string, estado: string): PedidoLeido => ({
    pedido: { id, mesa, estado, cliente: null, total: 300, creado_en: new Date(0) },
  });
  const anterior = pedido(22, '7', 'abierto');
  const otroPendiente = pedido(21, '7', 'abierto');
  const otroEstado = pedido(19, '7', 'preparando');
  const otraMesa = pedido(18, '8', 'abierto');
  const nuevo = pedido(30, '7', 'abierto');
  let confirmados = [anterior, otroPendiente, otroEstado, otraMesa];
  const cache = ctx.loaders.pedidosPorMesa;
  cache.prime({ numero: 7, limit: 1 }, [anterior]);
  cache.prime({ numero: 7, limit: 2 }, [anterior, otroPendiente]);
  cache.prime({ numero: 7, estado: 'abierto', limit: 1 }, [anterior]);
  cache.prime({ numero: 7, estado: 'abierto', limit: 2 }, [anterior, otroPendiente]);
  cache.prime({ numero: 7, estado: 'preparando', limit: 2 }, [otroEstado]);
  cache.prime({ numero: 8, limit: 2 }, [otraMesa]);

  const lecturas: string[] = [];
  vi.spyOn(pedidos, 'listarPedidos').mockImplementation(async filtros => {
    if (!('mesas' in filtros)) throw new Error('Se esperaba la lectura agrupada de mesas.');
    lecturas.push(`${filtros.mesas.join(',')}/${filtros.estado ?? 'todos'}/${filtros.limit}`);
    return filtros.mesas.flatMap(numero => confirmados
      .filter(({ pedido: fila }) => fila.mesa === String(numero) &&
        (filtros.estado === null || filtros.estado === undefined || fila.estado === filtros.estado))
      .slice(0, filtros.limit));
  });

  vi.spyOn(pedidos, 'crearDesdeGraphQL').mockImplementation(async () => {
    // El resolver recibe el resultado solo después de que crearDesdeGraphQL confirma.
    const guardado: Pedido = {
      id: 30, mesa: '7', estado: 'abierto', cliente: null, total: 300, creado_en: new Date(0),
    };
    confirmados = [nuevo, ...confirmados];
    eventos.push('COMMIT confirmado');
    return {
      pedido: guardado,
      items: [{ productoId: producto.id, cantidad: 1, producto: { ...producto, precio: 300 }, precioUnitario: 300, subtotal: 300 }],
    };
  });
  const invalidacionOriginal = ctx.loaders.invalidarPedidosPorMesa;
  vi.spyOn(ctx.loaders, 'invalidarPedidosPorMesa').mockImplementation((mesa, estado, anterior) => {
    expect(eventos).toEqual(['COMMIT confirmado']);
    invalidacionOriginal(mesa, estado, anterior);
    eventos.push('invalidación');
  });

  const resultado = await Mutation.crearPedido(null, {
    input: { mesaId: 7, items: [{ productoId: String(producto.id), cantidad: 1 }] },
  }, ctx);
  expect(resultado).toMatchObject({ id: '30', mesa: { numero: 7 } });
  expect(eventos).toEqual(['COMMIT confirmado', 'invalidación']);

  const leerMesa = async (numero: number, limit: number, estado?: MesaPedidosArgs['estado']) => {
    const lista = await Mesa.pedidos({ numero }, { limit, estado }, ctx);
    return lista.map(({ id }) => Number(id));
  };
  const listas = await Promise.all([
    leerMesa(7, 1),
    leerMesa(7, 2),
    leerMesa(7, 1, 'PENDIENTE'),
    leerMesa(7, 2, 'PENDIENTE'),
    leerMesa(7, 2, 'EN_PREPARACION'),
    leerMesa(8, 2),
  ]);
  expect(listas).toEqual([
    [30], [30, 22], [30], [30, 22], [19], [18],
  ]);
  expect(lecturas.sort()).toEqual(['7/abierto/1', '7/abierto/2', '7/todos/1', '7/todos/2']);
});
