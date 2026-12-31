import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';

import { query } from '../src/db';
import { cerrarSesionesDe } from '../src/middleware/sesion';
import { app, borrarUsuarioDePrueba, cookieCruda, crearUsuarioFuncionalDePrueba } from './helpers';

const campos = `
  id estado
  mesa {
    numero
    pedidos(limit: 2) { id estado }
    pendientes: pedidos(estado: PENDIENTE, limit: 2) { id estado }
    preparando: pedidos(estado: EN_PREPARACION, limit: 2) { id estado }
  }`;

const operacion = `mutation CambiarDosPedidos($primero: ID!, $segundo: ID!) {
  cambiarEstadoPedido(id: $primero, estado: EN_PREPARACION) { ${campos} }
  segundo: cambiarEstadoPedido(id: $segundo, estado: EN_PREPARACION) { ${campos} }
}`;

test('CA-14: dos cambios en una solicitud conservan la primera respuesta y actualizan las tres listas', async t => {
  const marca = `ca14_${randomUUID()}`;
  t.after(() => borrarUsuarioDePrueba(marca));
  const { id, res } = await crearUsuarioFuncionalDePrueba(marca, randomUUID(), 'barista');
  assert.ok(id);
  t.after(() => cerrarSesionesDe(id));
  assert.equal(res.status, 200);
  const cookie = cookieCruda(res).split(';')[0];

  // No modificar pedidos ajenos para obtener una mesa con exactamente dos pendientes.
  const { rows: [libre] } = await query<{ numero: number }>(`
    SELECT numero FROM generate_series(1, 20) AS numero
    WHERE NOT EXISTS (SELECT 1 FROM pedidos WHERE mesa = numero::text)
    ORDER BY numero LIMIT 1`);
  assert.ok(libre, 'Se necesita una mesa libre en la base de pruebas.');
  const { numero } = libre;
  t.after(async () => { await query('DELETE FROM pedidos WHERE cliente = $1', [marca]); });
  const { rows } = await query<{ id: number }>(
    `INSERT INTO pedidos (mesa, cliente, estado)
     VALUES ($1, $2, 'abierto'), ($1, $2, 'abierto') RETURNING id`, [String(numero), marca]
  );
  const [primero, segundo] = rows.map(p => p.id).sort((a, b) => a - b);
  const variables = { primero: String(primero), segundo: String(segundo) };

  // Contar lecturas de listas entre confirmaciones, sin incluir los bloqueos de la transición.
  const espia = t.mock.method(Client.prototype, 'query');
  const lecturas: string[][] = [];
  let respuesta: request.Response;
  try {
    respuesta = await request(app).post('/graphql').set('Cookie', cookie)
      .send({ query: operacion, variables }).expect(200);
    for (const llamada of espia.mock.calls) {
      const consulta = llamada.arguments[0] as string | { text: string; values?: unknown[] };
      const sql = typeof consulta === 'string' ? consulta : consulta.text;
      if (/^COMMIT\b/i.test(sql)) lecturas.push([]);
      if (!/\bFROM\s+pedidos\b/i.test(sql) || /FOR UPDATE/i.test(sql)) continue;
      const valores = typeof consulta === 'string' ? llamada.arguments[1] : consulta.values;
      assert.ok(lecturas.length > 0 && Array.isArray(valores));
      const estado = valores.find(valor => valor === 'abierto' || valor === 'preparando');
      lecturas[lecturas.length - 1].push(estado ?? 'todos');
    }
  } finally {
    espia.mock.restore();
  }

  assert.equal(respuesta.body.errors, undefined);
  const { rows: persistidos } = await query<{ id: number; estado: string }>(
    'SELECT id, estado FROM pedidos WHERE mesa = $1 ORDER BY id', [String(numero)]
  );
  assert.deepEqual(persistidos, [
    { id: primero, estado: 'preparando' }, { id: segundo, estado: 'preparando' },
  ]);
  const uno = { id: variables.primero, estado: 'EN_PREPARACION' };
  const dos = { id: variables.segundo, estado: 'EN_PREPARACION' };
  const pendiente = { id: variables.segundo, estado: 'PENDIENTE' };
  const { cambiarEstadoPedido, segundo: actualizado } = respuesta.body.data;
  assert.deepEqual(cambiarEstadoPedido, {
    ...uno, mesa: { numero, pedidos: [pendiente, uno], pendientes: [pendiente], preparando: [uno] },
  });
  assert.equal(actualizado.id, dos.id);
  assert.equal(actualizado.estado, dos.estado);
  t.diagnostic(`Ambos cambios persistidos y primera respuesta intacta. Lecturas tras cada COMMIT: ${JSON.stringify(lecturas)}`);
  assert.deepEqual(actualizado.mesa, {
    numero, pedidos: [dos, uno], pendientes: [], preparando: [dos, uno],
  });
  const filtros = new Set(['abierto', 'preparando', 'todos']);
  assert.deepEqual(lecturas.map(grupo => new Set(grupo)), [filtros, filtros]);
});
