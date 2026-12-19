import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import * as db from '../src/db';
import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

describe('Pedidos', () => {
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
    });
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
    });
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
    });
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
    });
    const id = Number(creado.body?.id);
    if (Number.isInteger(id)) pedidosCreados.push(id);

    const res = await patchConToken(agente(), `/api/pedidos/${creado.body.id}/estado`, {
      estado: 'preparando',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.estado, 'preparando');
  });

  test('CA-19: REST acepta 100 unidades y calcula el total', async (t) => {
    const muffin = await productoPorNombre('Muffin de chocolate');
    const cliente = 'CA19-' + randomBytes(10).toString('hex');
    t.after(async () => {
      await db.query('DELETE FROM pedidos WHERE cliente = $1', [cliente]);
    });

    const res = await postConToken(agente(), '/api/pedidos', {
      mesa: '3',
      cliente,
      items: [{ productoId: muffin.id, cantidad: 100 }],
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].cantidad, 100);
    assert.equal(Number(res.body.total), 100 * muffin.precio);
  });

  test('CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', async (t) => {
    const muffin = await productoPorNombre('Muffin de chocolate');
    const items = [{ productoId: muffin.id, cantidad: 1 }];

    async function contarFilas() {
      const { rows } = await db.query<{ pedidos: string; items: string }>(
        `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
                (SELECT count(*) FROM pedido_items) AS items`
      );
      return rows[0];
    }

    for (const { omitido, error } of [
      { omitido: 'mesa', error: 'La mesa no es válida.' },
      { omitido: 'cliente', error: 'El nombre del cliente no es válido.' },
    ]) {
      await t.test(`sin ${omitido}`, async (subcaso) => {
        const marca = randomBytes(10).toString('hex');
        const datos = omitido === 'mesa' ? { cliente: marca } : { mesa: marca };
        subcaso.after(async () => {
          await db.query('DELETE FROM pedidos WHERE cliente = $1 OR mesa = $1', [marca]);
        });

        const antes = await contarFilas();
        const res = await postConToken(agente(), '/api/pedidos', { ...datos, items });
        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { error });
        assert.deepEqual(await contarFilas(), antes);
      });
    }
  });
});
