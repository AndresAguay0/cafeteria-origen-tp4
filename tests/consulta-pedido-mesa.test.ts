import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test, type TestContext } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';
import app from '../src/app';
import { pool, query } from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';

const pedidos: number[] = [];
const mesas = [17, 18];
const casos: { numero: number; origen: number; listo: number }[] = [];

before(async () => {
  for (const numero of mesas) {
    const insertar = async (estado: string) => {
      const { rows: [{ id }] } = await query<{ id: number }>(
        'INSERT INTO pedidos (mesa, estado) VALUES ($1, $2) RETURNING id',
        [String(numero), estado]
      );
      pedidos.push(id);
      return id;
    };
    // El pedido consultado no coincide con el estado solicitado en el fragmento.
    const origen = await insertar('abierto');
    await insertar('listo');
    const listo = await insertar('listo');
    casos.push({ numero, origen, listo });
  }
});

after(async () => {
  try {
    await query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidos]);
  } finally {
    await pool.end();
  }
});

async function consultar(rol: Rol | null, id: number): Promise<unknown> {
  const sid = randomUUID();
  if (rol) {
    sesiones.set(sid, {
      usuario: { id: 1, username: rol, rol, nombre: null },
      csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
    });
  }
  try {
    const peticion = request(app).post('/graphql');
    if (rol) peticion.set('Cookie', `sid=${sid}`);
    const res = await peticion.send({
      query: `query Detalle($id: ID!, $estado: EstadoPedido!, $limit: Int!) {
        yo { rol }
        pedido(id: $id) { id estado mesa { ...Historial } }
      }
      fragment Historial on Mesa {
        numero
        historial: pedidos(estado: $estado, limit: $limit) { id estado }
      }`,
      variables: { id, estado: 'LISTO', limit: 1 },
    });
    assert.equal(res.status, 200);
    return res.body;
  } finally {
    if (rol) sesiones.delete(sid);
  }
}

async function verificarRechazo(t: TestContext, rol: 'cliente' | null, code: string, message: string) {
  const { origen } = casos[0];
  const lecturas: unknown[] = [];
  const original = Client.prototype.query;
  const espia = t.mock.method(Client.prototype, 'query', function (this: Client, ...args: unknown[]) {
    const consulta = args[0] as string | { text: string; values?: unknown[] };
    const sql = typeof consulta === 'string' ? consulta : consulta.text;
    if (/\b(?:FROM|JOIN)\s+(?:public\.)?pedidos\b/i.test(sql.replaceAll('"', ''))) {
      lecturas.push(typeof consulta === 'string' ? args[1] : consulta.values);
    }
    return Reflect.apply(original, this, args);
  });
  try {
    const respuesta = await consultar(rol, origen);
    // La única lectura permitida de pedidos es la cabecera del detalle.
    assert.deepEqual(lecturas, [[origen]]);
    assert.deepEqual(respuesta, {
      data: {
        yo: rol ? { rol: 'CLIENTE' } : null,
        pedido: { id: String(origen), estado: 'PENDIENTE', mesa: null },
      },
      errors: [{ message, extensions: { code } }],
    });
  } finally {
    espia.mock.restore();
  }
}

test('CA-15: sin sesión el error se propaga hasta mesa (autorizacion-rol CA-17)', async (t) => {
  await verificarRechazo(t, null, 'UNAUTHENTICATED', 'Necesitás iniciar sesión.');
});

test('CA-16: CLIENTE conserva el detalle sin historial (autorizacion-rol CA-18)', async (t) => {
  await verificarRechazo(t, 'cliente', 'FORBIDDEN', 'No tenés permisos para esta operación.');
});

test('CA-17: BARISTA, MOZO y ADMIN reciben solo el último listo de cada mesa (autorizacion-rol CA-19)', async () => {
  const respuestas = [];
  const esperadas = [];
  for (const rol of ['barista', 'mozo', 'admin'] as const) {
    for (const { numero, origen, listo } of casos) {
      respuestas.push(await consultar(rol, origen));
      esperadas.push({ data: {
        yo: { rol: rol.toUpperCase() },
        pedido: {
          id: String(origen), estado: 'PENDIENTE',
          mesa: { numero, historial: [{ id: String(listo), estado: 'LISTO' }] },
        },
      } });
    }
  }
  assert.deepEqual(respuestas, esperadas);
});

