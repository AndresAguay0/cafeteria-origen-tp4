import type { QueryResult } from 'pg';
import { expect, test, vi } from 'vitest';

import type { query } from '../../src/db';
import type { MesaPedidosArgs } from '../../src/graphql/generated/types';
import { Mesa } from '../../src/graphql/resolvers/mesa';
import { Mutation } from '../../src/graphql/resolvers/mutation';
import * as pedidos from '../../src/services/pedidos.service';
import type { Pedido } from '../../src/tipos';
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
