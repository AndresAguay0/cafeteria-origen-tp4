import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import request from 'supertest';
import { crearApp } from '../src/app';
import { crearResolversMesa } from '../src/graphql/resolvers/mesa';
import { crearResolversQuery } from '../src/graphql/resolvers/query';
import { Pedido } from '../src/graphql/resolvers/pedido';
import { Usuario } from '../src/graphql/resolvers/usuario';
import type { DependenciasPedidos, ListarPedidos, PedidoConDetalle } from '../src/graphql/resolvers/dependenciasPedidos';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';

const general = `query General {
  ...Listado
}
fragment Listado on Query { cola: pedidos { id } }`;

const anidado = `query Detalle($id: ID!, $estado: EstadoPedido) {
  yo { rol }
  detalle: pedido(id: $id) { id estado mesa { ...Historial } }
}
fragment Historial on Mesa {
  numero
  cola: pedidos(estado: $estado, limit: 7) { id }
}`;

function detalle(id: number, mesa: number): PedidoConDetalle {
  return {
    pedido: {
      id, mesa: String(mesa), estado: 'abierto', cliente: null, total: 0,
      creado_en: new Date('2026-01-01T12:00:00Z'), items: [],
    },
    items: [],
  };
}

function preparar(t: TestContext, vacio = false) {
  const filas = [detalle(103, 3), detalle(102, 8), detalle(101, 3)];
  const listar: ListarPedidos = async ({ mesaId, estado }) => {
    if (vacio || estado === 'listo') return [];
    return filas.filter(({ pedido }) => mesaId == null || pedido.mesa === String(mesaId));
  };
  const listarPedidos = t.mock.fn(listar);
  const dependencias: DependenciasPedidos = {
    obtenerDetalle: async id => filas.find(f => f.pedido.id === id) ?? null,
    listarPedidos,
  };
  const app = crearApp({ resolvers: {
    Query: crearResolversQuery(dependencias),
    Mesa: crearResolversMesa(dependencias),
    Pedido,
    Usuario,
  } });

  async function consultar(rol: Rol | null, query: string, variables = {}): Promise<unknown> {
    const sid = randomUUID();
    const peticion = request(app).post('/graphql');
    try {
      if (rol) {
        sesiones.set(sid, {
          usuario: { id: 1, username: rol, rol, nombre: null },
          csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
        });
        peticion.set('Cookie', `sid=${sid}`);
      }
      const res = await peticion.send({ query, variables });
      assert.equal(res.status, 200);
      return res.body;
    } finally {
      if (rol) sesiones.delete(sid);
    }
  }

  return { consultar, llamadas: () => listarPedidos.mock.calls.map(c => c.arguments[0]) };
}

async function rechazo(t: TestContext, rol: 'cliente' | null, code: string, message: string) {
  const { consultar, llamadas } = preparar(t);
  const errors = [{ message, extensions: { code } }];
  const raiz = await consultar(rol, general);
  const mesa = await consultar(rol, anidado, { id: 103 });
  assert.deepEqual(llamadas(), []);
  assert.deepEqual(mesa, {
    data: {
      yo: rol ? { rol: 'CLIENTE' } : null,
      detalle: { id: '103', estado: 'PENDIENTE', mesa: null },
    },
    errors,
  });
  assert.deepEqual(raiz, { data: null, errors });
}

test('CA-1: visitante sin delegación en raíz y mesa (autorizacion-rol CA-1 y CA-17)', async t => {
  await rechazo(t, null, 'UNAUTHENTICATED', 'Necesitás iniciar sesión.');
});

test('CA-2: CLIENTE sin delegación en raíz y mesa (autorizacion-rol CA-2 y CA-18)', async t => {
  await rechazo(t, 'cliente', 'FORBIDDEN', 'No tenés permisos para esta operación.');
});

function respuestaMesa(rol: Rol, id: number, numero: number, ids: number[]) {
  return { data: {
    yo: { rol: rol.toUpperCase() },
    detalle: {
      id: String(id), estado: 'PENDIENTE',
      mesa: { numero, cola: ids.map(valor => ({ id: String(valor) })) },
    },
  } };
}

test('CA-3: BARISTA, MOZO y ADMIN acceden a ambas rutas (autorizacion-rol CA-3, CA-4 y CA-19)', async t => {
  const { consultar, llamadas } = preparar(t);
  const respuestas = [];
  const esperadas = [];
  const roles = ['barista', 'mozo', 'admin'] as const;
  for (const rol of roles) {
    respuestas.push(await consultar(rol, general));
    esperadas.push({ data: { cola: [{ id: '103' }, { id: '102' }, { id: '101' }] } });
    respuestas.push(await consultar(rol, anidado, { id: 103 }), await consultar(rol, anidado, { id: 102 }));
    esperadas.push(respuestaMesa(rol, 103, 3, [103, 101]), respuestaMesa(rol, 102, 8, [102]));
  }
  assert.deepEqual(llamadas().map(({ mesaId, limit }) => [mesaId, limit]),
    roles.flatMap(() => [[undefined, 50], [3, 7], [8, 7]]));
  assert.deepEqual(respuestas, esperadas);
});

test('CA-4: colección vacía y mesa sin coincidencias (autorizacion-rol CA-5)', async t => {
  const vacio = preparar(t, true);
  const conPedidos = preparar(t);
  const raiz = await vacio.consultar('admin', general);
  const mesa = await conPedidos.consultar('mozo', anidado, { id: 103, estado: 'LISTO' });
  assert.deepEqual(mesa, respuestaMesa('mozo', 103, 3, []));
  assert.deepEqual(conPedidos.llamadas(), [{ mesaId: 3, estado: 'listo', limit: 7 }]);
  assert.equal(vacio.llamadas().length, 1);
  assert.deepEqual(raiz, { data: { cola: [] } });
});

