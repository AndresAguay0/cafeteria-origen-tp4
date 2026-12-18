import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, mock, test } from 'node:test';
import type { PoolClient } from 'pg';
import request from 'supertest';
import { crearApp } from '../src/app';
import { pool } from '../src/db';
import type { QueryPedidoArgs } from '../src/graphql/generated/types';
import type { DependenciasPedidos, ListarPedidos } from '../src/graphql/resolvers/dependenciasPedidos';
import { crearResolversMesa } from '../src/graphql/resolvers/mesa';
import { crearResolversQuery } from '../src/graphql/resolvers/query';
import { sesiones } from '../src/middleware/sesion';
import * as servicios from '../src/services/pedidos.service';

// La misma representación que consulta-pedido CA-3. Los ID 99 y 100 distinguen
// el orden numérico del lexicográfico incluso después de aplicar el límite.
const estados = {
  abierto: 'PENDIENTE', preparando: 'EN_PREPARACION', listo: 'LISTO',
  entregado: 'ENTREGADO', cancelado: 'CANCELADO',
} as const;
const filas: [number, number | null, keyof typeof estados][] = [
  [91, 1, 'abierto'], [92, 1, 'preparando'], [93, 1, 'entregado'],
  [94, 1, 'cancelado'], [95, 2, 'abierto'], [96, 20, 'listo'],
  [97, 1, 'listo'], [99, 1, 'listo'], [100, 1, 'listo'],
  [101, 2, 'listo'], [102, 1, 'abierto'], [103, null, 'listo'],
];

const sid = randomUUID();
let conexion: PoolClient | undefined;
after(async () => {
  sesiones.delete(sid);
  mock.restoreAll();
  try {
    await conexion?.query('ROLLBACK');
  } finally {
    conexion?.release(true);
    await pool.end();
  }
});

before(async () => {
  conexion = await pool.connect();
  // Una sola conexión ve estas tablas temporales. El resto de la base queda intacto.
  mock.method(pool, 'query', conexion.query.bind(conexion));
  await conexion.query('BEGIN');
  await conexion.query('CREATE TEMP TABLE pedidos (LIKE public.pedidos INCLUDING DEFAULTS) ON COMMIT DROP');
  await conexion.query('CREATE TEMP TABLE pedido_items (LIKE public.pedido_items INCLUDING DEFAULTS) ON COMMIT DROP');
  for (const [id, mesa, estado] of filas) {
    await conexion.query('INSERT INTO pedidos (id, mesa, estado) VALUES ($1, $2, $3)',
      [id, mesa === null ? null : String(mesa), estado]);
  }
  sesiones.set(sid, {
    usuario: { id: 1, username: 'mozo', rol: 'mozo', nombre: null },
    csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
  });
});

function crearConsulta(dependencias: DependenciasPedidos) {
  const app = crearApp({ resolvers: {
    Query: {
      ...crearResolversQuery(dependencias),
      // Solo se aísla el origen de la mesa. Ambos listados usan sus resolvers reales.
      pedido(_: unknown, { id }: QueryPedidoArgs) {
        const fila = filas.find(([numero]) => numero === Number(id));
        return fila ? { mesa: fila[1] === null ? null : { numero: fila[1] } } : null;
      },
    },
    Mesa: crearResolversMesa(dependencias),
  } });
  return async (query: string, variables: Record<string, unknown> = {}): Promise<unknown> => {
    const res = await request(app).post('/graphql').set('Cookie', `sid=${sid}`).send({ query, variables });
    assert.equal(res.status, 200);
    return res.body;
  };
}

const consultar = crearConsulta(servicios);
const campos = 'id estado mesa { numero }';
const raiz = `query ($mesa: Int, $estado: EstadoPedido, $limit: Int) {
  pedidos(mesaId: $mesa, estado: $estado, limit: $limit) { ${campos} }
}`;
const anidado = `query ($id: ID!, $estado: EstadoPedido, $limit: Int) {
  pedido(id: $id) { mesa { pedidos(estado: $estado, limit: $limit) { ${campos} } } }
}`;

function general(...ids: number[]) {
  const pedidos = ids.map(id => {
    const fila = filas.find(([numero]) => numero === id);
    assert.ok(fila);
    return { id: String(id), estado: estados[fila[2]], mesa: fila[1] === null ? null : { numero: fila[1] } };
  });
  return { data: { pedidos } };
}

function desdeMesa(...ids: number[]) {
  return { data: { pedido: { mesa: general(...ids).data } } };
}

test('CA-5: filtros omitidos y nulos incluyen retiros en la raíz y conservan la mesa padre', async () => {
  const todas = general(103, 102, 101, 100, 99, 97, 96, 95, 94, 93, 92, 91);
  const mesa = desdeMesa(102, 100, 99, 97, 94, 93, 92, 91);
  const respuestas = [
    await consultar(`{ pedidos { ${campos} } }`),
    await consultar(raiz, { mesa: null, estado: null, limit: null }),
    await consultar(`{ pedido(id: 91) { mesa { pedidos { ${campos} } } } }`),
    await consultar(anidado, { id: 91, estado: null, limit: null }),
  ];
  assert.deepEqual(respuestas, [todas, todas, mesa, mesa]);
});

test('CA-6: las mesas 1 y 20 excluyen otras mesas y retiros', async () => {
  const respuestas = [await consultar(raiz, { mesa: 1 }), await consultar(raiz, { mesa: 20 })];
  assert.deepEqual(respuestas, [general(102, 100, 99, 97, 94, 93, 92, 91), general(96)]);
});

test('CA-7: mesa 0, negativa o 21 devuelve BAD_USER_INPUT sin ejecutar el listado', async t => {
  const listar: ListarPedidos = async () => [];
  const listarPedidos = t.mock.fn(listar);
  const ejecutar = crearConsulta({ obtenerDetalle: servicios.obtenerDetalle, listarPedidos });
  const respuestas = [];
  for (const mesa of [0, -1, 21]) respuestas.push(await ejecutar(raiz, { mesa }));
  assert.equal(listarPedidos.mock.callCount(), 0);
  for (const respuesta of respuestas) {
    assert.deepEqual(respuesta, { data: null, errors: [{
      message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' },
    }] });
  }
});

test('CA-8: ambos listados filtran y traducen los cinco estados como consulta-pedido CA-3', async () => {
  const respuestas = [];
  const esperadas = [];
  for (const estado of Object.values(estados)) {
    const coinciden = filas.filter(([, , valor]) => estados[valor] === estado).reverse();
    respuestas.push(await consultar(raiz, { estado }), await consultar(anidado, { id: 91, estado }));
    esperadas.push(general(...coinciden.map(([id]) => id)),
      desdeMesa(...coinciden.filter(([, mesa]) => mesa === 1).map(([id]) => id)));
  }
  assert.deepEqual(respuestas, esperadas);
});

test('CA-9: mesa y estado coinciden en ambas rutas con orden numérico descendente antes del límite', async () => {
  const filtros = { estado: 'LISTO', limit: 2 };
  const respuestas = [
    await consultar(raiz, { ...filtros, mesa: 1 }), await consultar(anidado, { ...filtros, id: 91 }),
    await consultar(raiz, { ...filtros, mesa: 2 }), await consultar(anidado, { ...filtros, id: 95 }),
  ];
  assert.deepEqual(respuestas, [general(100, 99), desdeMesa(100, 99), general(101), desdeMesa(101)]);
});

