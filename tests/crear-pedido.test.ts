import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, test } from 'node:test';
import request from 'supertest';
import { query } from '../src/db';
import type { Pedido } from '../src/tipos';
import { app, prepararBase } from './helpers';

before(prepararBase);

test('CA-1: crea un pedido para retirar sin sesión, mesa ni cliente', async () => {
  const { rows: [producto] } = await query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, precio_base, precio_por_gramo, activo)
     VALUES ($1, 'pasteleria', 2500, 0, true) RETURNING id`,
    [`Retiro CA-1 ${randomUUID()}`]
  );

  try {
    const res = await request(app).post('/graphql').send({
      query: `mutation ($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id creadoEn estado mesa { numero } cliente }
      }`,
      variables: { input: { items: [{ productoId: String(producto.id), cantidad: 1 }] } },
    });
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.errors, undefined, res.text);
    const pedido = res.body.data.crearPedido;
    assert.match(pedido.id, /^[1-9]\d*$/);
    assert.equal(pedido.estado, 'PENDIENTE');
    assert.equal(pedido.mesa, null);
    assert.equal(pedido.cliente, null);

    const { rows } = await query<Pedido & { producto_id: number; cantidad: number }>(
      `SELECT p.*, i.producto_id, i.cantidad FROM pedidos p
       JOIN pedido_items i ON i.pedido_id = p.id WHERE p.id = $1`,
      [pedido.id]
    );
    assert.equal(rows.length, 1);
    const fila = rows[0];
    assert.equal(fila.producto_id, producto.id);
    assert.equal(fila.cantidad, 1);
    assert.equal(fila.estado, 'abierto');
    assert.equal(fila.mesa, null);
    assert.equal(fila.cliente, null);
    assert.equal(Date.parse(pedido.creadoEn), fila.creado_en.getTime());
  } finally {
    // La FK elimina los ítems en cascada, incluso si falló una aserción.
    await query(
      'DELETE FROM pedidos WHERE id IN (SELECT pedido_id FROM pedido_items WHERE producto_id = $1)',
      [producto.id]
    );
    await query('DELETE FROM productos WHERE id = $1', [producto.id]);
  }
});
