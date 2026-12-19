import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import request from 'supertest';
import { crearApp } from '../src/app';
import type { ListarPedidos, PedidoConDetalle } from '../src/graphql/resolvers/dependenciasPedidos';
import { crearResolversQuery } from '../src/graphql/resolvers/query';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';

function detalle(id: number, estado: 'abierto' | 'preparando'): PedidoConDetalle {
  return {
    pedido: {
      id, estado, mesa: '3', cliente: null, total: 0,
      creado_en: new Date('2026-01-01T12:00:00Z'), items: [],
    },
    items: [],
  };
}

function preparar(t: TestContext) {
  const filas = [detalle(11, 'preparando'), detalle(10, 'abierto'), detalle(9, 'abierto'), detalle(2, 'abierto')];
  const listar: ListarPedidos = async ({ estado, limit }) =>
    filas.filter(({ pedido }) => estado === undefined || pedido.estado === estado).slice(0, limit);
  const listarPedidos = t.mock.fn(listar);
  const query = crearResolversQuery({ listarPedidos, obtenerDetalle: async () => null });
  const resolverPedidos = t.mock.fn(query.pedidos);
  const app = crearApp({ resolvers: { Query: { ...query, pedidos: resolverPedidos } } });

  async function consultar(rol: Rol | null, documento: string, variables: Record<string, unknown> = {}): Promise<unknown> {
    const sid = randomUUID();
    const peticion = request(app).post('/graphql');
    try {
      if (rol !== null) {
        sesiones.set(sid, {
          usuario: { id: 1, username: rol, rol, nombre: null },
          csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
        });
        peticion.set('Cookie', `sid=${sid}`);
      }
      const respuesta = await peticion.send({ query: documento, variables });
      return respuesta.body;
    } finally {
      if (rol !== null) sesiones.delete(sid);
    }
  }

  return { consultar, listarPedidos, resolverPedidos };
}

test('CA-1: conserva el orden descendente con orden omitido, nulo o DESC', async t => {
  const casos = [
    { nombre: 'orden omitido', documento: '{ pedidos(estado: PENDIENTE, limit: 2) { id } }' },
    { nombre: 'null literal', documento: '{ pedidos(estado: PENDIENTE, limit: 2, orden: null) { id } }' },
    {
      nombre: 'variable nula',
      documento: 'query ($orden: OrdenPedido) { pedidos(estado: PENDIENTE, limit: 2, orden: $orden) { id } }',
      variables: { orden: null },
    },
    { nombre: 'DESC explícito', documento: '{ pedidos(estado: PENDIENTE, limit: 2, orden: DESC) { id } }' },
  ];
  for (const { nombre, documento, variables } of casos) {
    await t.test(nombre, async caso => {
      const { consultar, listarPedidos } = preparar(caso);
      const respuesta = await consultar('admin', documento, variables);
      assert.deepEqual(respuesta, { data: { pedidos: [{ id: '10' }, { id: '9' }] } });
      assert.deepEqual(listarPedidos.mock.calls.map(({ arguments: [filtros] }) => [filtros.estado, filtros.limit]),
        [['abierto', 2]]);
    });
  }
});

test('CA-2: rechaza una dirección desconocida como literal y variable antes del resolver', async t => {
  const casos = [
    { nombre: 'literal inválido', documento: '{ pedidos(orden: DESCONOCIDO) { id } }' },
    {
      nombre: 'variable inválida',
      documento: 'query ($orden: OrdenPedido) { pedidos(orden: $orden) { id } }',
      variables: { orden: 'DESCONOCIDO' },
    },
  ];
  for (const { nombre, documento, variables } of casos) {
    await t.test(nombre, async caso => {
      const { consultar, listarPedidos, resolverPedidos } = preparar(caso);
      const respuesta = await consultar('barista', documento, variables);
      assert.equal(resolverPedidos.mock.callCount(), 0);
      assert.equal(listarPedidos.mock.callCount(), 0);
      assert.ok(respuesta && typeof respuesta === 'object' && 'errors' in respuesta);
      assert.ok(Array.isArray(respuesta.errors) && respuesta.errors.length > 0);
      const errorEsperado = {
        message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' },
      };
      assert.deepEqual(respuesta, {
        errors: Array.from({ length: respuesta.errors.length }, () => errorEsperado),
      });
    });
  }
});

const aliasBarra = [
  { nombre: 'pendientes', estado: '$estadoPendiente' },
  { nombre: 'enPreparacion', estado: '$estadoPreparacion' },
] as const;

function consultarBarra(orden: '' | ', orden: ASC', comenzarPor: typeof aliasBarra[number]['nombre']) {
  const campos = aliasBarra.map(({ nombre, estado }) => `
    ${nombre}: pedidos(estado: ${estado}, limit: $limit${orden}) {
      id estado mesa { numero } items { cantidad producto { nombre } }
    }`);
  // El primer campo no nulo que falla puede impedir que se ejecute el segundo.
  if (comenzarPor === 'enPreparacion') campos.reverse();
  return `query ConsultarBarra($estadoPendiente: EstadoPedido!, $estadoPreparacion: EstadoPedido!, $limit: Int!) {
    ${campos.join('\n')}
  }`;
}

test('CA-7: ambos alias rechazan accesos indebidos sin llamar al servicio', async t => {
  const accesos = [
    { rol: null, code: 'UNAUTHENTICATED', message: 'Necesitás iniciar sesión.' },
    { rol: 'cliente', code: 'FORBIDDEN', message: 'No tenés permisos para esta operación.' },
  ] as const;
  const variables = { estadoPendiente: 'PENDIENTE', estadoPreparacion: 'EN_PREPARACION', limit: 50 };

  for (const orden of ['', ', orden: ASC'] as const) {
    for (const { nombre } of aliasBarra) {
      for (const { rol, code, message } of accesos) {
        await t.test(`${orden ? 'ASC' : 'orden omitido'}, ${nombre} primero, ${rol ?? 'sin sesión'}`, async caso => {
          const { consultar, listarPedidos, resolverPedidos } = preparar(caso);
          const respuesta = await consultar(rol, consultarBarra(orden, nombre), variables);
          assert.equal(listarPedidos.mock.callCount(), 0);
          assert.deepEqual(respuesta, { data: null, errors: [{ message, extensions: { code } }] });
          assert.equal(resolverPedidos.mock.callCount(), 1);
        });
      }
    }
  }
});
