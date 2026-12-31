import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test, type TestContext } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';
import app from '../src/app';
import { pool, query } from '../src/db';

after(async () => { await pool.end(); });

interface Producto {
  id: number;
  nombre: string;
  precio: number;
}

type Linea = [producto: Producto, cantidad: number];

async function preparar(t: TestContext) {
  const pedidos: number[] = [];
  const productos: number[] = [];
  t.after(async () => {
    // La FK elimina solo los renglones de estos pedidos.
    await query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidos]);
    await query('DELETE FROM productos WHERE id = ANY($1::int[])', [productos]);
  });

  async function producto(precio: number): Promise<Producto> {
    const nombre = `Detalle-${randomUUID()}`;
    const { rows: [{ id }] } = await query<{ id: number }>(
      `INSERT INTO productos (nombre, tipo, precio_base, precio_por_gramo)
       VALUES ($1, 'pasteleria', $2, 0) RETURNING id`, [nombre, precio]
    );
    productos.push(id);
    return { id, nombre, precio };
  }

  async function pedido(lineas: Linea[], mesa: string | null = '3', estado = 'abierto') {
    const total = lineas.reduce((suma, [p, cantidad]) => suma + p.precio * cantidad, 0);
    const { rows: [fila] } = await query<{ id: number; creado_en: Date }>(
      'INSERT INTO pedidos (mesa, estado, total) VALUES ($1, $2, $3) RETURNING id, creado_en',
      [mesa, estado, total]
    );
    pedidos.push(fila.id);
    for (const [p, cantidad] of lineas) {
      await query(
        `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`, [fila.id, p.id, cantidad, p.precio]
      );
    }
    return fila;
  }

  return { a: await producto(300), b: await producto(200), pedido };
}

async function consultar(id: number | string, campos: string): Promise<unknown> {
  const res = await request(app).post('/graphql').send({
    query: `query ($id: ID!) { pedido(id: $id) { ${campos} } }`,
    variables: { id },
  });
  assert.equal(res.status, 200);
  return res.body;
}

const importes = 'total items { producto { id nombre precio } cantidad subtotal }';

function item(p: Producto, cantidad: number, subtotal: number, precio = p.precio) {
  return { producto: { id: String(p.id), nombre: p.nombre, precio }, cantidad, subtotal };
}

test('CA-1: detalle público de mesa 3 con ID entero y cadena, fecha ISO y dos líneas', async (t) => {
  const { a, b, pedido } = await preparar(t);
  const { id, creado_en } = await pedido([[a, 2], [b, 1]]);
  const campos = `id mesa { numero } creadoEn estado ${importes}`;
  const esperado = { data: { pedido: {
    id: String(id), mesa: { numero: 3 }, creadoEn: creado_en.toISOString(),
    estado: 'PENDIENTE', total: 800, items: [item(a, 2, 600), item(b, 1, 200)],
  } } };
  const respuestas = await Promise.all([consultar(id, campos), consultar(String(id), campos)]);
  assert.deepEqual(respuestas, [esperado, esperado]);
});

test('CA-2: retiro sin sesión conserva el pedido y no resuelve pedidos de mesa', async (t) => {
  const { a, pedido } = await preparar(t);
  const { id } = await pedido([[a, 1]], null);
  assert.deepEqual(await consultar(id, 'id mesa { pedidos { id } }'), {
    data: { pedido: { id: String(id), mesa: null } },
  });
});

test('CA-3: traduce los cinco estados persistidos al enum GraphQL', async (t) => {
  const { a, pedido } = await preparar(t);
  for (const [estado, esperado] of Object.entries({
    abierto: 'PENDIENTE', preparando: 'EN_PREPARACION', listo: 'LISTO',
    entregado: 'ENTREGADO', cancelado: 'CANCELADO',
  })) {
    const { id } = await pedido([[a, 1]], '3', estado);
    assert.deepEqual(await consultar(id, 'estado'), { data: { pedido: { estado: esperado } } });
  }
});

interface Lectura {
  tabla: string;
  sql: string;
  valores: unknown[];
}

async function observar(t: TestContext, id: number, campos: string) {
  const lecturas: Lectura[] = [];
  const original = Client.prototype.query;
  const espia = t.mock.method(Client.prototype, 'query', function (this: Client, ...args: unknown[]) {
    const config = args[0] as string | { text: string; values?: unknown[] };
    const sql = typeof config === 'string' ? config : config.text;
    const valores = typeof config === 'string' ? args[1] : config.values;
    // El JOIN de obtenerConItems aporta el nombre, no es la carga del catálogo.
    const tabla = /\bFROM\s+(?:public\.)?(pedidos|pedido_items|productos)\b/i
      .exec(sql.replaceAll('"', ''))?.[1];
    if (tabla) lecturas.push({ tabla: tabla.toLowerCase(), sql, valores: Array.isArray(valores) ? valores : [] });
    return Reflect.apply(original, this, args);
  });
  try {
    return { respuesta: await consultar(id, campos), lecturas };
  } finally {
    espia.mock.restore();
  }
}

function verificarParametros(lecturas: Lectura[], tabla: string, ids: number[]) {
  const consultas = lecturas.filter(l => l.tabla === tabla);
  assert.equal(consultas.length, 1, `Se esperaba una lectura de ${tabla}`);
  const { sql, valores } = consultas[0];
  const posiciones = [...sql.matchAll(/\$(\d+)/g)].map(m => Number(m[1]) - 1);
  assert.ok(posiciones.length > 0, `Faltan parámetros en ${tabla}`);
  const sinParametros = sql.replace(/\$\d+/g, '?');
  assert.doesNotMatch(sinParametros, /(?:=|\bIN\s*\()\s*'?\d/i, 'ID literal en el SQL');
  const ligados = posiciones.flatMap(i => valores[i]).map(Number);
  assert.deepEqual(new Set(ligados), new Set(ids), `Identificadores ligados en ${tabla}`);
}

test('CA-7: parametriza los límites del ID y las lecturas de cabecera, ítems y productos', async (t) => {
  const { a, b, pedido } = await preparar(t);
  const { id } = await pedido([[a, 2], [b, 1]]);
  for (const limite of [1, 2147483647]) {
    const { lecturas } = await observar(t, limite, 'id');
    verificarParametros(lecturas, 'pedidos', [limite]);
    if (lecturas.some(l => l.tabla === 'pedido_items')) verificarParametros(lecturas, 'pedido_items', [limite]);
  }
  const { lecturas, respuesta } = await observar(t, id, 'items { producto { id } }');
  verificarParametros(lecturas, 'pedidos', [id]);
  verificarParametros(lecturas, 'pedido_items', [id]);
  verificarParametros(lecturas, 'productos', [a.id, b.id]);
  assert.deepEqual(respuesta, { data: { pedido: { items: [a, b].map(p => ({ producto: { id: String(p.id) } })) } } });
});

test('CA-9: distingue precio actual, unitarios históricos, subtotales y total guardado', async (t) => {
  const { a, b, pedido } = await preparar(t);
  const { id } = await pedido([[a, 2], [b, 1]]);
  await query('UPDATE productos SET precio_base = $1 WHERE id = $2', [450, a.id]);
  await query('UPDATE productos SET precio_base = $1 WHERE id = $2', [275, b.id]);
  const respuesta = await consultar(id, importes);
  const { rows } = await query<{ unitario: number; total: number }>(
    `SELECT i.precio_unitario::float8 AS unitario, p.total::float8 AS total
     FROM pedidos p JOIN pedido_items i ON i.pedido_id = p.id WHERE p.id = $1 ORDER BY i.id`, [id]
  );
  assert.deepEqual(rows, [{ unitario: 300, total: 800 }, { unitario: 200, total: 800 }]);
  assert.deepEqual(respuesta, { data: { pedido: {
    total: 800, items: [item(a, 2, 600, 450), item(b, 1, 200, 275)],
  } } });
});

test('CA-10: conserva producto inactivo, cantidad e importes de la compra', async (t) => {
  const { a, pedido } = await preparar(t);
  const { id } = await pedido([[a, 2]]);
  await query('UPDATE productos SET activo = false WHERE id = $1', [a.id]);
  const respuesta = await consultar(id, 'total items { producto { id nombre } cantidad subtotal }');
  assert.deepEqual(respuesta, { data: { pedido: {
    total: 600, items: [{ producto: { id: String(a.id), nombre: a.nombre }, cantidad: 2, subtotal: 600 }],
  } } });
});

test('CA-11: una lectura por lote conserva productos distintos y renglones repetidos', async (t) => {
  const { a, b, pedido } = await preparar(t);
  const casos: Linea[][] = [[[a, 1]], [[a, 1], [b, 2]], [[a, 1], [b, 2], [a, 3]]];
  const resultados = [];
  for (const lineas of casos) {
    const { id } = await pedido(lineas);
    const lectura = await observar(t, id, 'items { producto { id nombre } cantidad }');
    resultados.push({ lineas, ...lectura });
  }
  for (const { lineas, lecturas, respuesta } of resultados) {
    verificarParametros(lecturas, 'productos', lineas.map(([p]) => p.id));
    const items = lineas.map(([p, cantidad]) => ({
      producto: { id: String(p.id), nombre: p.nombre }, cantidad,
    }));
    assert.deepEqual(respuesta, { data: { pedido: { items } } });
  }
});

