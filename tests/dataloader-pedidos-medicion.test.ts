import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';

import { query } from '../src/db';
import { cerrarSesionesDe } from '../src/middleware/sesion';
import { app, borrarUsuarioDePrueba, cookieCruda, crearUsuarioFuncionalDePrueba } from './helpers';

const operacion = `query MedirPedidos {
  pedidos(limit: 20) {
    id
    items { cantidad subtotal producto { id nombre } }
    mesa { numero }
  }
}`;

async function autenticar(t: TestContext) {
  const usuario = `ca13_${randomUUID()}`;
  t.after(() => borrarUsuarioDePrueba(usuario));
  const { id, res } = await crearUsuarioFuncionalDePrueba(usuario, randomUUID(), 'barista');
  assert.ok(id);
  t.after(() => cerrarSesionesDe(id));
  assert.equal(res.status, 200);
  assert.equal(res.body.data?.login?.rol, 'BARISTA');
  const cookie = cookieCruda(res).split(';')[0];
  assert.match(cookie, /^sid=.+/);
  return cookie;
}

async function prepararPedidos(t: TestContext) {
  const marca = `ca13-${randomUUID()}`;
  const nombres = ['Café', 'Torta', 'Budín', 'Retirado'].map(nombre => `${nombre} ${marca}`);
  t.after(async () => {
    // La FK borra las líneas de estos pedidos antes de eliminar sus productos.
    await query('DELETE FROM pedidos WHERE cliente = $1', [marca]);
    await query('DELETE FROM productos WHERE nombre = ANY($1::text[])', [nombres]);
  });

  const productos = [];
  for (const [i, nombre] of nombres.entries()) {
    const { rows: [{ id }] } = await query<{ id: number }>(
      `INSERT INTO productos (nombre, tipo, precio_base, activo)
       VALUES ($1, 'pasteleria', $2, $3) RETURNING id`, [nombre, 900 + i, i !== 3]
    );
    productos.push({ id: String(id), nombre });
  }

  const pedidos = [];
  for (let i = 0; i < 20; i++) {
    const numero = i % 5 === 0 ? null : 1 + i % 12;
    const lineas = [
      { producto: productos[0], cantidad: 1 + i % 3, precio: 120 + i },
      { producto: productos[1 + i % 3], cantidad: 2, precio: 210 + i },
      { producto: productos[0], cantidad: 4, precio: 95 + i },
    ];
    const items = lineas.map(({ producto, cantidad, precio }) => ({
      cantidad, subtotal: cantidad * precio, producto,
    }));
    const total = items.reduce((suma, item) => suma + item.subtotal, 0);
    const { rows: [{ id }] } = await query<{ id: number }>(
      'INSERT INTO pedidos (cliente, mesa, total) VALUES ($1, $2, $3) RETURNING id',
      [marca, numero?.toString() ?? null, total]
    );
    for (const { producto, cantidad, precio } of lineas) {
      await query(
        `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`, [id, producto.id, cantidad, precio]
      );
    }
    pedidos.push({ id: String(id), items, mesa: numero === null ? null : { numero } });
  }
  return pedidos.sort((a, b) => Number(b.id) - Number(a.id));
}

function textoSql(consulta: unknown): string {
  if (typeof consulta === 'string') return consulta;
  assert.ok(consulta && typeof consulta === 'object' && 'text' in consulta && typeof consulta.text === 'string');
  return consulta.text;
}

test('CA-13: MedirPedidos devuelve 20 pedidos completos con una a tres sentencias SQL', async t => {
  const cookie = await autenticar(t);
  const pedidos = await prepararPedidos(t);
  const solicitud = request(app).post('/graphql').set('Cookie', cookie).send({ query: operacion });

  // Un único nivel de pg. La llamada original se ejecuta incluso durante la calibración.
  const espia = t.mock.method(Client.prototype, 'query');
  const sentencias = () => espia.mock.calls.map(llamada => textoSql(llamada.arguments[0]));
  try {
    const control = 'SELECT id FROM pedidos WHERE id = $1';
    const id = Number(pedidos[0].id);
    for (let i = 0; i < 2; i++) {
      const { rows } = await query<{ id: number }>(control, [id]);
      assert.deepEqual(rows, [{ id }]);
    }
    assert.deepEqual(sentencias(), [control, control]);
    t.diagnostic(`Control excluido antes de medir (2 ejecuciones idénticas): ${control}`);
    t.diagnostic('Preparación y login previos, limpieza posterior. La sesión se resuelve en memoria.');

    espia.mock.resetCalls();
    const respuesta = await solicitud;
    const incluidas = sentencias();
    t.diagnostic(`MedirPedidos: ${incluidas.length} sentencias incluidas, ninguna excluida durante la solicitud.`);
    incluidas.forEach((sql, i) => t.diagnostic(`SQL ${i + 1}: ${sql.replace(/\s+/g, ' ').trim()}`));

    assert.equal(respuesta.status, 200);
    assert.equal(pedidos.length, 20);
    assert.deepEqual(respuesta.body, { data: { pedidos } });
    assert.ok(incluidas.length >= 1 && incluidas.length <= 3,
      `Se esperaban de 1 a 3 sentencias del grafo y se ejecutaron ${incluidas.length}`);
  } finally {
    espia.mock.restore();
  }
});
