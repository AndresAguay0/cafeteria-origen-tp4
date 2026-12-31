import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, test } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';
import { pool, query } from '../src/db';
import type { Pedido } from '../src/tipos';
import { cerrarSesionesDe } from '../src/middleware/sesion';
import { app, cookieCruda, crearUsuarioFuncionalDePrueba, prepararBase, productoFuncionalPorNombre } from './helpers';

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

test('CA-11: rechaza cantidades decimales o de texto en variables sin guardar el pedido', async (t) => {
  const { rows: [producto] } = await query<{ id: number }>(
    'SELECT id FROM productos WHERE activo ORDER BY id LIMIT 1'
  );
  assert.ok(producto, 'Se necesita un producto activo');

  async function contarFilas() {
    const { rows } = await query<{ pedidos: string; items: string }>(
      `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
              (SELECT count(*) FROM pedido_items) AS items`
    );
    return rows[0];
  }

  for (const cantidad of [1.5, '2']) {
    await t.test(`cantidad ${JSON.stringify(cantidad)}`, async () => {
      const antes = await contarFilas();
      const res = await request(app).post('/graphql').send({
        query: `mutation ($input: NuevoPedidoInput!) {
          crearPedido(input: $input) { id }
        }`,
        variables: { input: { items: [{ productoId: String(producto.id), cantidad }] } },
      });

      assert.deepEqual(res.body.errors, [{
        message: 'Los datos enviados no son válidos.',
        extensions: { code: 'BAD_USER_INPUT' },
      }], res.text);
      assert.deepEqual(await contarFilas(), antes);
    });
  }
});

async function verificarListaRechazada(items: { productoId: string; cantidad: number }[]) {
  async function contarFilas() {
    const { rows } = await query<{ pedidos: string; items: string }>(
      `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
              (SELECT count(*) FROM pedido_items) AS items`
    );
    return rows[0];
  }

  const antes = await contarFilas();
  const res = await request(app).post('/graphql').send({
    query: `mutation ($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id }
    }`,
    variables: { input: { items } },
  });

  assert.deepEqual(res.body.errors, [{
    message: 'Los datos enviados no son válidos.',
    extensions: { code: 'BAD_USER_INPUT' },
  }], res.text);
  assert.deepEqual(await contarFilas(), antes);
}

test('CA-7: rechaza una lista vacía sin guardar el pedido', async () => {
  await verificarListaRechazada([]);
});

test('CA-8: rechaza 21 ítems válidos sin guardar el pedido', async () => {
  const { rows: [producto] } = await query<{ id: number }>(
    'SELECT id FROM productos WHERE activo ORDER BY id LIMIT 1'
  );
  assert.ok(producto, 'Se necesita un producto activo');
  // Se permiten productos repetidos. El límite se aplica a los renglones.
  const items = Array.from({ length: 21 }, () => ({
    productoId: String(producto.id),
    cantidad: 1,
  }));
  await verificarListaRechazada(items);
});

async function verificarCantidadRechazada(cantidad: number) {
  const { rows: [producto] } = await query<{ id: number }>(
    'SELECT id FROM productos WHERE activo ORDER BY id LIMIT 1'
  );
  assert.ok(producto, 'Se necesita un producto activo');
  await verificarListaRechazada([{ productoId: String(producto.id), cantidad }]);
}

test('CA-9: rechaza cantidades negativas o cero sin guardar el pedido', async (t) => {
  for (const cantidad of [-1, 0]) {
    await t.test(`cantidad ${cantidad}`, () => verificarCantidadRechazada(cantidad));
  }
});

test('CA-10: rechaza 21 unidades de un producto sin guardar el pedido', async () => {
  await verificarCantidadRechazada(21);
});

test('CA-15: rechaza identificadores inválidos antes de acceder a PostgreSQL', async (t) => {
  async function contarFilas() {
    const { rows } = await query<{ pedidos: string; items: string }>(
      `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
              (SELECT count(*) FROM pedido_items) AS items`
    );
    return rows[0];
  }

  for (const productoId of ['abc', '0', '-1', '1.5', '2147483648', '-2147483649']) {
    await t.test(`productoId "${productoId}"`, async (caso) => {
      const antes = await contarFilas();
      const consultas = caso.mock.method(pool, 'query');
      const conexiones = caso.mock.method(pool, 'connect');
      const res = await request(app).post('/graphql').send({
        query: `mutation ($input: NuevoPedidoInput!) {
          crearPedido(input: $input) { id }
        }`,
        variables: { input: { items: [{ productoId, cantidad: 1 }] } },
      });
      // Excluir del registro las consultas de control del propio test.
      caso.mock.restoreAll();

      assert.deepEqual(res.body.errors, [{
        message: 'Los datos enviados no son válidos.',
        extensions: { code: 'BAD_USER_INPUT' },
      }], res.text);
      assert.equal(consultas.mock.callCount(), 0);
      assert.equal(conexiones.mock.callCount(), 0);
      assert.deepEqual(await contarFilas(), antes);
    });
  }
});

async function aislarPedidoDeMesa(t: import('node:test').TestContext) {
  const productoId = await aislarProductoActivo(t);
  const items = [{ productoId, cantidad: 1 }];
  return (mesaId: number, cliente?: string) => request(app).post('/graphql').send({
    query: `mutation ($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id mesa { numero } cliente }
    }`,
    variables: { input: { mesaId, cliente, items } },
  });
}

async function verificarMesaPublica(
  t: import('node:test').TestContext,
  mesaId: number,
  cliente?: string
) {
  const enviar = await aislarPedidoDeMesa(t);
  const res = await enviar(mesaId, cliente);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.errors, undefined, res.text);
  const pedido = res.body.data.crearPedido;
  assert.equal(pedido.mesa.numero, mesaId);
  assert.equal(pedido.cliente, null);
  const { rows } = await query<Pick<Pedido, 'mesa' | 'cliente'>>(
    'SELECT mesa, cliente FROM pedidos WHERE id = $1', [pedido.id]
  );
  assert.deepEqual(rows, [{ mesa: String(mesaId), cliente: cliente ?? null }]);
}

test('CA-2: crea un pedido en la mesa 1 sin cliente', async t => {
  await verificarMesaPublica(t, 1);
});

test('CA-5: guarda a Ana sin exponer su nombre en la respuesta pública', async t => {
  for (const mesaId of [20, 1]) {
    await t.test(`mesa ${mesaId}`, caso => verificarMesaPublica(caso, mesaId, 'Ana'));
  }
});

test('CA-12: rechaza mesas fuera de rango sin guardar cabecera ni ítems', async t => {
  async function contarFilas() {
    const { rows } = await query<{ pedidos: string; items: string }>(
      `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
              (SELECT count(*) FROM pedido_items) AS items`
    );
    return rows[0];
  }

  for (const mesaId of [0, 21]) {
    await t.test(`mesa ${mesaId}`, async caso => {
      const enviar = await aislarPedidoDeMesa(caso);
      const antes = await contarFilas();
      const res = await enviar(mesaId);
      assert.deepEqual(res.body.errors, [{
        message: 'Los datos enviados no son válidos.',
        extensions: { code: 'BAD_USER_INPUT' },
      }], res.text);
      assert.deepEqual(await contarFilas(), antes);
    });
  }
});

async function prepararPedidoConCliente(t: import('node:test').TestContext) {
  const productoId = await aislarProductoActivo(t);
  // CA-3 genera el username fuera del fixture. Observar sin redirigir las consultas.
  const consultas = t.mock.method(pool, 'query');
  t.after(async () => {
    consultas.mock.restore();
    for (const llamada of consultas.mock.calls) {
      const [sql, parametros] = llamada.arguments;
      if (typeof sql !== 'string' || !/^\s*INSERT INTO usuarios\b/i.test(sql)) continue;
      const username: unknown = Array.isArray(parametros) ? parametros[0] : undefined;
      if (typeof username !== 'string' || !username.startsWith('ca3_')) continue;
      const { rows } = await query<{ id: number }>(
        'DELETE FROM usuarios WHERE username = $1 RETURNING id', [username]
      );
      for (const usuario of rows) cerrarSesionesDe(usuario.id);
    }
  });
  const items = [{ productoId, cantidad: 1 }];
  return (datos: { cliente: string | null; mesaId?: number | null }) =>
    request(app).post('/graphql').send({
      query: `mutation ($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id mesa { numero } cliente }
      }`,
      variables: { input: { ...datos, items } },
    });
}

async function verificarRetiro(id: string, cliente: string | null) {
  const { rows } = await query<Pick<Pedido, 'mesa' | 'cliente'>>(
    'SELECT mesa, cliente FROM pedidos WHERE id = $1', [id]
  );
  assert.deepEqual(rows, [{ mesa: null, cliente }]);
}

test('CA-3: ADMIN puede leer el cliente de 100 caracteres sin indicar mesa', async t => {
  const enviar = await prepararPedidoConCliente(t);
  const admin = await crearUsuarioFuncionalDePrueba(`ca3_${randomUUID()}`, randomUUID(), 'admin');
  const id = admin.id;
  assert.ok(id);
  t.after(() => cerrarSesionesDe(id));
  assert.equal(admin.res.status, 200);
  const cookie = cookieCruda(admin.res).split(';')[0];
  assert.ok(cookie.startsWith('sid='));

  const cliente = 'A'.repeat(100);
  const res = await enviar({ cliente }).set('Cookie', cookie);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.errors, undefined, res.text);
  const pedido = res.body.data.crearPedido;
  assert.equal(pedido.mesa, null);
  assert.equal(pedido.cliente, cliente);
  await verificarRetiro(pedido.id, cliente);
});

test('CA-4: admite mesaId y cliente explícitamente nulos sin sesión', async t => {
  const enviar = await prepararPedidoConCliente(t);
  const res = await enviar({ mesaId: null, cliente: null });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.errors, undefined, res.text);
  const pedido = res.body.data.crearPedido;
  assert.equal(pedido.mesa, null);
  assert.equal(pedido.cliente, null);
  await verificarRetiro(pedido.id, null);
});

async function verificarClienteRechazado(t: import('node:test').TestContext, cliente: string) {
  const enviar = await prepararPedidoConCliente(t);
  async function contarFilas() {
    const { rows } = await query<{ pedidos: string; items: string }>(
      `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
              (SELECT count(*) FROM pedido_items) AS items`
    );
    return rows[0];
  }
  const antes = await contarFilas();
  const res = await enviar({ cliente });
  assert.deepEqual(res.body.errors, [{
    message: 'Los datos enviados no son válidos.',
    extensions: { code: 'BAD_USER_INPUT' },
  }], res.text);
  assert.deepEqual(await contarFilas(), antes);
}

test('CA-13: rechaza un cliente vacío o en blanco sin guardar el pedido', async t => {
  await t.test('vacío', caso => verificarClienteRechazado(caso, ''));
  await t.test('solo espacios', caso => verificarClienteRechazado(caso, '   '));
});

test('CA-14: rechaza un cliente de 101 caracteres sin guardar el pedido', async t => {
  await verificarClienteRechazado(t, 'A'.repeat(101));
});

async function aislarProductoActivo(t: import('node:test').TestContext) {
  // El producto se confirma antes del POST para que lo vea la conexión de escritura.
  const { rows: [producto] } = await query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, precio_base, precio_por_gramo, activo)
     VALUES ($1, 'pasteleria', 2500, 0, true) RETURNING id`,
    [`Producto temporal crear-pedido ${randomUUID()}`]
  );
  assert.ok(producto, 'Se necesita un producto activo');
  t.after(async () => {
    // La FK elimina los ítems del pedido aunque la respuesta no haya devuelto su ID.
    await query(
      'DELETE FROM pedidos WHERE id IN (SELECT pedido_id FROM pedido_items WHERE producto_id = $1)',
      [producto.id]
    );
    await query('DELETE FROM productos WHERE id = $1', [producto.id]);
  });
  return String(producto.id);
}

test('CA-16: rechaza el pedido completo si al producto activo le sigue uno inexistente', async t => {
  const activo = await aislarProductoActivo(t);
  const ausente = '2147483647';
  const { rows } = await query('SELECT id FROM productos WHERE id = $1', [ausente]);
  assert.equal(rows.length, 0, 'El ID debe ser válido y no existir en el catálogo');

  await verificarListaRechazada([
    { productoId: activo, cantidad: 1 },
    { productoId: ausente, cantidad: 1 },
  ]);
});

test('CA-17: rechaza una unidad de un producto inactivo sin guardar el pedido', async t => {
  const productoId = await aislarProductoActivo(t);
  const cambio = await query('UPDATE productos SET activo = false WHERE id = $1', [productoId]);
  assert.equal(cambio.rowCount, 1);

  await verificarListaRechazada([{ productoId, cantidad: 1 }]);
});

test('CA-21: otra conexión ve el pedido confirmado con dos cafés y un muffin', async () => {
  const cafe = await productoFuncionalPorNombre('Espresso Pocillo Brasil');
  const muffin = await productoFuncionalPorNombre('Muffin de chocolate');
  const cliente = `CA-21-${randomUUID()}`;
  const items = [
    { productoId: String(cafe.id), cantidad: 2 },
    { productoId: String(muffin.id), cantidad: 1 },
  ];

  // Reservar antes del POST impide que el pool use esta conexión para escribir.
  const lectura = await pool.connect();
  try {
    const res = await request(app).post('/graphql').send({
      query: `mutation ($input: NuevoPedidoInput!) {
        crearPedido(input: $input) {
          id total items { producto { id precio } cantidad subtotal }
        }
      }`,
      variables: { input: { cliente, items } },
    });
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.errors, undefined, res.text);
    const pedido = res.body.data.crearPedido;
    assert.equal(pedido.total, 12540);
    assert.deepEqual(pedido.items, [
      { producto: { id: String(cafe.id), precio: 5020 }, cantidad: 2, subtotal: 10040 },
      { producto: { id: String(muffin.id), precio: 2500 }, cantidad: 1, subtotal: 2500 },
    ]);

    const cabeceras = await lectura.query<Pick<Pedido, 'id' | 'total'>>(
      'SELECT id, total FROM pedidos WHERE cliente = $1', [cliente]
    );
    assert.equal(cabeceras.rows.length, 1);
    const [guardado] = cabeceras.rows;
    assert.equal(String(guardado.id), pedido.id);
    assert.equal(Number(guardado.total), 12540);

    const detalle = await lectura.query<{
      producto_id: number; cantidad: number; precio_unitario: string;
    }>(
      `SELECT producto_id, cantidad, precio_unitario FROM pedido_items
       WHERE pedido_id = $1 ORDER BY id`,
      [guardado.id]
    );
    assert.deepEqual(detalle.rows.map(fila => ({
      productoId: fila.producto_id,
      cantidad: fila.cantidad,
      precio: Number(fila.precio_unitario),
    })), [
      { productoId: Number(cafe.id), cantidad: 2, precio: 5020 },
      { productoId: Number(muffin.id), cantidad: 1, precio: 2500 },
    ]);
  } finally {
    try {
      // La FK borra los ítems en cascada aunque la respuesta no haya traído el ID.
      await lectura.query('DELETE FROM pedidos WHERE cliente = $1', [cliente]);
    } finally {
      lectura.release();
    }
  }
});

type RenglonEsperado = {
  producto: { id: string; precio: number };
  cantidad: number;
  subtotal: number;
};

async function verificarRenglones(
  esperados: RenglonEsperado[],
  unidades: number,
  total: number
) {
  const cliente = `Renglones-${randomUUID()}`;
  const items = esperados.map(({ producto, cantidad }) => ({ productoId: producto.id, cantidad }));
  try {
    const res = await request(app).post('/graphql').send({
      query: `mutation ($input: NuevoPedidoInput!) {
        crearPedido(input: $input) {
          id total items { producto { id precio } cantidad subtotal }
        }
      }`,
      variables: { input: { cliente, items } },
    });
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.errors, undefined, res.text);
    const pedido = res.body.data.crearPedido;
    assert.equal(pedido.total, total);
    assert.deepEqual(pedido.items, esperados);

    const cabecera = await query<Pick<Pedido, 'id' | 'total'>>(
      'SELECT id, total FROM pedidos WHERE cliente = $1', [cliente]
    );
    assert.equal(cabecera.rows.length, 1);
    const [guardado] = cabecera.rows;
    assert.equal(String(guardado.id), pedido.id);
    assert.equal(Number(guardado.total), total);

    const { rows } = await query<{
      producto_id: number; cantidad: number; precio_unitario: string;
    }>(
      `SELECT producto_id, cantidad, precio_unitario FROM pedido_items
       WHERE pedido_id = $1 ORDER BY id`,
      [guardado.id]
    );
    assert.equal(rows.length, esperados.length);
    assert.equal(rows.reduce((suma, fila) => suma + fila.cantidad, 0), unidades);
    assert.deepEqual(rows.map(fila => ({
      producto: { id: String(fila.producto_id), precio: Number(fila.precio_unitario) },
      cantidad: fila.cantidad,
      subtotal: Number(fila.precio_unitario) * fila.cantidad,
    })), esperados);
  } finally {
    // La FK elimina los ítems asociados incluso si falla una aserción.
    await query('DELETE FROM pedidos WHERE cliente = $1', [cliente]);
  }
}

test('CA-18: conserva dos renglones del mismo muffin con cantidades 20 y 1', async () => {
  const muffin = await productoFuncionalPorNombre('Muffin de chocolate');
  const producto = { id: String(muffin.id), precio: 2500 };
  await verificarRenglones([
    { producto, cantidad: 20, subtotal: 50000 },
    { producto, cantidad: 1, subtotal: 2500 },
  ], 21, 52500);
});

test('CA-6: guarda 20 renglones de 20 unidades con 20 productos activos', async () => {
  const { rows } = await query<{ id: string; precio: number }>(
    `SELECT id::text AS id, (precio_base + COALESCE(gramos, 0) * precio_por_gramo)::int AS precio
     FROM productos WHERE activo ORDER BY productos.id LIMIT 20`
  );
  assert.equal(rows.length, 20);
  const esperados = rows.map(producto => ({
    producto, cantidad: 20, subtotal: producto.precio * 20,
  }));
  const total = esperados.reduce((suma, fila) => suma + fila.subtotal, 0);
  await verificarRenglones(esperados, 400, total);
});

test('CA-22: revierte cabecera e ítems si falla la segunda inserción', async t => {
  const cafe = await productoFuncionalPorNombre('Espresso Pocillo Brasil');
  const muffin = await productoFuncionalPorNombre('Muffin de chocolate');
  const cliente = `CA-22-${randomUUID()}`;
  const items = [
    { productoId: String(cafe.id), cantidad: 1 },
    { productoId: String(muffin.id), cantidad: 1 },
  ];

  // Reservada antes del POST y fuera de cualquier transacción de escritura.
  const lectura = await pool.connect();
  try {
    let inserciones = 0;
    let pedidoId: number | undefined;
    let falloInyectado = false;
    const original = Client.prototype.query;
    // Interceptar el cliente real cubre tanto pool.query como un cliente de pool.connect.
    const espia = t.mock.method(Client.prototype, 'query', function (this: Client, ...args: unknown[]) {
      const [sql, valores] = args;
      if (typeof sql === 'string' && /^\s*INSERT\s+INTO\s+pedido_items\b/i.test(sql)
          && Array.isArray(valores)) {
        inserciones++;
        if (inserciones === 1) pedidoId = valores[0];
        if (inserciones === 2 && valores[0] === pedidoId) {
          // PostgreSQL rechaza el segundo renglón por la restricción NOT NULL.
          args[1] = [null, ...valores.slice(1)];
          falloInyectado = true;
        }
      }
      return Reflect.apply(original, this, args);
    });

    const res = await request(app).post('/graphql').send({
      query: `mutation ($input: NuevoPedidoInput!) {
        crearPedido(input: $input) { id }
      }`,
      variables: { input: { cliente, items } },
    });
    espia.mock.restore();

    assert.equal(inserciones, 2);
    assert.ok(falloInyectado);
    assert.ok(pedidoId);
    assert.deepEqual(res.body, {
      data: null,
      errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    });

    const { rows } = await lectura.query<{ cabeceras: number; items: number }>(
      `SELECT (SELECT count(*)::int FROM pedidos WHERE cliente = $1) AS cabeceras,
              (SELECT count(*)::int FROM pedido_items WHERE pedido_id = $2) AS items`,
      [cliente, pedidoId]
    );
    assert.deepEqual(rows[0], { cabeceras: 0, items: 0 });
  } finally {
    t.mock.restoreAll();
    try {
      // ON DELETE CASCADE limpia también el primer ítem si quedó confirmado.
      await lectura.query('DELETE FROM pedidos WHERE cliente = $1', [cliente]);
    } finally {
      lectura.release();
    }
  }
});
