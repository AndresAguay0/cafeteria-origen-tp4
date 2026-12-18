import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import request from 'supertest';
import { pool, query } from '../src/db';
import type { FiltroProductos, Producto } from '../src/graphql/generated/types';
import { app, prepararBase } from './helpers';

before(prepararBase);

type Fila = Pick<Producto, 'id' | 'nombre' | 'tipo' | 'precio'> & {
  variedad: { nombre: string } | null;
};

const campos = 'id nombre tipo precio variedad { nombre }';
const espresso = 'Espresso Pocillo Brasil';
const muffin = 'Muffin de chocolate';

async function listar(filtro?: FiltroProductos | null, limit?: number): Promise<Fila[]> {
  const documento = filtro === undefined && limit === undefined
    ? `{ productos { ${campos} } }`
    : `query ($filtro: FiltroProductos, $limit: Int) {
        productos(filtro: $filtro, limit: $limit) { ${campos} }
      }`;
  const res = await request(app).post('/graphql')
    .send({ query: documento, variables: { filtro, limit } });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.errors, undefined, res.text);
  const filas: Fila[] = res.body.data.productos;
  assert.ok(Array.isArray(filas));
  assert.equal(new Set(filas.map(p => p.id)).size, filas.length);
  return filas;
}

test('CA-1: lista sin sesión los 20 activos en orden de tipo, variedad e ID', async () => {
  const { rows: [inactivo] } = await query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, precio_base, precio_por_gramo, activo)
     VALUES ($1, $2, $3, $4, false) RETURNING id`,
    ['Inactivo CA-1', 'pasteleria', 1000, 0]
  );
  try {
    const { rows } = await query<{ id: number }>(
      'SELECT id FROM productos WHERE activo ORDER BY tipo, variedad NULLS FIRST, id'
    );
    assert.equal(rows.length, 20);
    assert.deepEqual((await listar()).map(p => p.id), rows.map(p => String(p.id)));
  } finally {
    await query('DELETE FROM productos WHERE id = $1', [inactivo.id]);
  }
});

test('CA-2: filtra los 9 expresos, 9 filtrados y 2 productos de pastelería', async () => {
  for (const [tipo, cantidad] of [['EXPRESO', 9], ['FILTRADO', 9], ['PASTELERIA', 2]] as const) {
    const filas = await listar({ tipo });
    assert.equal(filas.length, cantidad);
    assert.ok(filas.every(p => p.tipo === tipo));
  }
});

test('CA-3: devuelve solo los seis cafés de Colombia', async () => {
  const filas = await listar({ origen: 'Colombia' });
  assert.equal(filas.length, 6);
  assert.ok(filas.every(p => p.variedad?.nombre === 'Colombia'));
});

test('CA-4: busca texto parcial en nombre o descripción sin distinguir mayúsculas', async () => {
  const pocillos = await listar({ texto: 'pOCiLLo' });
  assert.equal(pocillos.length, 6);
  assert.ok(pocillos.every(p => p.nombre.includes('Pocillo')));
  assert.deepEqual((await listar({ texto: 'CHIPS' })).map(p => p.nombre), [muffin]);
});

test('CA-5: incluye el espresso de 5020 en el máximo exacto y lo excluye con 5019', async () => {
  for (const precioMax of [5020, 5019]) {
    const filas = await listar({ precioMax });
    assert.ok(filas.every(p => p.precio <= precioMax));
    assert.equal(filas.find(p => p.nombre === espresso)?.precio, precioMax === 5020 ? 5020 : undefined);
  }
});

test('CA-6: con máximo 2500 devuelve solo el muffin sin gramos a 2500', async () => {
  const filas = await listar({ precioMax: 2500 });
  assert.deepEqual(filas.map(p => [p.nombre, p.precio]), [[muffin, 2500]]);
});

test('CA-7: combina tipo, origen, texto y precio máximo con AND', async () => {
  const filas = await listar({ tipo: 'EXPRESO', origen: 'Brasil', texto: 'café', precioMax: 5020 });
  assert.deepEqual(filas.map(p => p.nombre), [espresso]);
});

test('CA-8: precioMax cero devuelve una lista vacía sin errores', async () => {
  assert.deepEqual(await listar({ precioMax: 0 }), []);
});

test('CA-20: vincula tipo, origen, patrón, máximo y límite como parámetros SQL', async t => {
  const espia = t.mock.method(pool, 'query');
  const texto = "café d'origen";
  await listar({ tipo: 'EXPRESO', origen: 'Colombia', texto, precioMax: 6000 }, 7);
  const llamada = espia.mock.calls.find(({ arguments: [sql] }) =>
    typeof sql === 'string' && /\bFROM\s+productos\b/i.test(sql)
  );
  assert.ok(llamada, 'Falta la consulta SQL del catálogo');
  const [sql, valores]: unknown[] = llamada.arguments;
  assert.ok(typeof sql === 'string' && Array.isArray(valores));
  const esperados = ['espresso', 'Colombia', `%${texto}%`, 6000, 7];
  assert.deepEqual([...valores].sort(), [...esperados].sort());
  for (const valor of esperados) {
    assert.match(sql, new RegExp('\\$' + (valores.indexOf(valor) + 1) + '\\b'));
  }
  assert.doesNotMatch(sql.replace(/\$\d+/g, ''), /espresso|Colombia|d'origen|\b(?:6000|7)\b/i);
  assert.match(sql, /\bLIMIT\s+\$\d+/i);
});

test('CA-23: filtro y campos nulos equivalen a omitirlos y conservan el tipo válido', async () => {
  const nulos = { tipo: null, origen: null, texto: null, precioMax: null };
  const todos = await listar(undefined, 50);
  assert.equal(todos.length, 20);
  assert.deepEqual(await listar(null, 50), todos);
  assert.deepEqual(await listar(nulos, 50), await listar({}, 50));
  assert.deepEqual(await listar(nulos, 50), todos);
  const expresos = await listar({ tipo: 'EXPRESO' }, 50);
  assert.equal(expresos.length, 9);
  assert.ok(expresos.every(p => p.tipo === 'EXPRESO'));
  assert.deepEqual(await listar({ ...nulos, tipo: 'EXPRESO' }, 50), expresos);
});

// Solo id para que el control de costo (dec. 49) no oculte la validación de limit.
async function consultarIds(limit?: number | null, filtro?: FiltroProductos) {
  const documento = limit === undefined
    ? '{ productos { id } }'
    : `query ($limit: Int, $filtro: FiltroProductos) {
        productos(limit: $limit, filtro: $filtro) { id }
      }`;
  const res = await request(app).post('/graphql')
    .send({ query: documento, variables: { limit, filtro } });
  assert.equal(res.status, 200, res.text);
  return res.body as {
    data: { productos: { id: string }[] } | null;
    errors?: { extensions: { code: string }; message: string }[];
  };
}

async function verificarPrimeros(
  t: import('node:test').TestContext,
  limit: number | null | undefined,
  cantidad: number
) {
  const sql = 'SELECT id FROM productos WHERE activo ORDER BY tipo, variedad NULLS FIRST, id';
  const inicial = await query<{ id: number }>(sql);
  assert.equal(inicial.rows.length, 20);
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    // IDs explícitos para no consumir la secuencia SERIAL aunque se haga ROLLBACK.
    await cliente.query(
      `INSERT INTO productos (id, nombre, tipo, precio_base, activo)
       SELECT -n, 'Temporal límites ' || n, 'pasteleria', 1000, true
       FROM generate_series(1, 81) AS serie(n)`
    );
    const { rows } = await cliente.query<{ id: number }>(sql);
    assert.equal(rows.length, 101);

    // La petición usa la misma conexión y ejecuta el SQL real sin publicar los datos.
    const espia = t.mock.method(pool, 'query', cliente.query.bind(cliente));
    try {
      const resultado = await consultarIds(limit);
      assert.equal(resultado.errors, undefined);
      const productos = resultado.data?.productos;
      assert.equal(productos?.length, cantidad);
      assert.deepEqual(productos.map(p => p.id), rows.slice(0, cantidad).map(p => String(p.id)));
    } finally {
      espia.mock.restore();
    }
  } finally {
    try {
      await cliente.query('ROLLBACK');
    } finally {
      cliente.release();
    }
    assert.deepEqual((await query<{ id: number }>(sql)).rows, inicial.rows);
  }
}

test('CA-9: omitir limit devuelve los primeros 50 de 101 activos', t =>
  verificarPrimeros(t, undefined, 50));

test('CA-10: limit null devuelve los primeros 50 de 101 activos', t =>
  verificarPrimeros(t, null, 50));

test('CA-11: limit 1 devuelve el primer producto tras filtrar por pastelería', async () => {
  const { rows } = await query<{ id: number }>(
    'SELECT id FROM productos WHERE activo AND tipo = $1 ORDER BY variedad NULLS FIRST, id',
    ['pasteleria']
  );
  assert.equal(rows.length, 2);
  const resultado = await consultarIds(1, { tipo: 'PASTELERIA' });
  assert.equal(resultado.errors, undefined);
  assert.deepEqual(resultado.data?.productos, [{ id: String(rows[0].id) }]);
});

test('CA-12: limit 100 devuelve los primeros 100 de 101 activos', t =>
  verificarPrimeros(t, 100, 100));

async function verificarLimiteInvalido(limit: number) {
  const resultado = await consultarIds(limit);
  assert.deepEqual(
    resultado.errors?.map(error => ({ code: error.extensions.code, message: error.message })),
    [{ code: 'BAD_USER_INPUT', message: 'Los datos enviados no son válidos.' }],
    JSON.stringify(resultado)
  );
}

test('CA-13: rechaza limit 0 con BAD_USER_INPUT', () => verificarLimiteInvalido(0));
test('CA-14: rechaza limit -1 con BAD_USER_INPUT', () => verificarLimiteInvalido(-1));
test('CA-15: rechaza limit 101 con BAD_USER_INPUT', () => verificarLimiteInvalido(101));

async function productoActivo(nombre: string) {
  const { rows } = await query<{ id: number; descripcion: string }>(
    'SELECT id, descripcion FROM productos WHERE nombre = $1 AND activo', [nombre]
  );
  assert.equal(rows.length, 1);
  return rows[0];
}

async function consultarDetalle(id: string, seleccion = 'id') {
  const res = await request(app).post('/graphql').send({
    query: `query ($id: ID!) { producto(id: $id) { ${seleccion} } }`,
    variables: { id },
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.errors, undefined, res.text);
  return res.body.data.producto as Partial<Producto> | null;
}

test('CA-16: lista y detalle coinciden en los datos y el precio del espresso', async () => {
  const fila = await productoActivo(espresso);
  const id = String(fila.id);
  const seleccion = `id nombre descripcion tipo tamanio gramosCafe precioBase precioPorGramo
    precio variedad { nombre descripcion }`;
  const res = await request(app).post('/graphql').send({
    query: `{ productos(filtro: { tipo: EXPRESO, origen: "Brasil" }) { ${seleccion} } }`,
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.errors, undefined, res.text);
  const lista: Producto[] = res.body.data.productos;
  const enLista = lista.find(p => p.id === id);
  assert.deepEqual(enLista, {
    id, nombre: espresso, descripcion: fila.descripcion, tipo: 'EXPRESO',
    tamanio: 'Pocillo', gramosCafe: 18, precioBase: 2500, precioPorGramo: 140,
    precio: 5020,
    variedad: { nombre: 'Brasil', descripcion: 'Acidez baja, cuerpo denso, notas de avellana.' },
  });
  assert.deepEqual(await consultarDetalle(id, seleccion), enLista);
});

test('CA-17: el muffin cuesta 2500 y no tiene variedad, tamaño ni gramos', async () => {
  const id = String((await productoActivo(muffin)).id);
  const detalle = await consultarDetalle(id, 'id precio variedad { nombre } tamanio gramosCafe');
  assert.deepEqual(detalle, { id, precio: 2500, variedad: null, tamanio: null, gramosCafe: null });
});

test('CA-18: un ID válido inexistente devuelve null sin errores', async () => {
  const id = '2147483647';
  const ausente = await query('SELECT id FROM productos WHERE id = $1', [id]);
  assert.equal(ausente.rows.length, 0);
  assert.equal(await consultarDetalle(id), null);
});

test('CA-19: un producto retirado devuelve null sin errores', async t => {
  const { id } = await productoActivo(espresso);
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const cambio = await cliente.query('UPDATE productos SET activo = false WHERE id = $1', [id]);
    assert.equal(cambio.rowCount, 1);
    const espia = t.mock.method(pool, 'query', cliente.query.bind(cliente));
    try {
      assert.equal(await consultarDetalle(String(id)), null);
    } finally {
      espia.mock.restore();
    }
  } finally {
    try {
      await cliente.query('ROLLBACK');
    } finally {
      cliente.release();
    }
  }
  assert.equal((await productoActivo(espresso)).id, id);
});

test('CA-21: el detalle vincula el ID como parámetro y exige activo en SQL', async t => {
  const { id } = await productoActivo(espresso);
  const espia = t.mock.method(pool, 'query');
  const detalle = await consultarDetalle(String(id));
  const llamada = espia.mock.calls.find(({ arguments: [sql] }) =>
    typeof sql === 'string' && /\bFROM\s+productos\b/i.test(sql)
  );
  assert.ok(llamada, 'Falta la consulta SQL de detalle');
  const [sql, valores]: unknown[] = llamada.arguments;
  assert.ok(typeof sql === 'string' && Array.isArray(valores));
  const parametro = /\bid\s*=\s*\$(\d+)\b/i.exec(sql);
  assert.ok(parametro, 'El ID debe compararse con un marcador posicional');
  assert.equal(String(valores[Number(parametro[1]) - 1]), String(id));
  assert.match(sql, /\b(?:WHERE|AND)\s+(?:\w+\.)?activo\b(?:\s*(?:=|IS)\s*true\b)?(?=\s*(?:AND\b|LIMIT\b|;|$))/i);
  assert.deepEqual(detalle, { id: String(id) });
});

test('CA-22: IDs inválidos o fuera del rango de PostgreSQL devuelven null sin SQL', async t => {
  const espia = t.mock.method(pool, 'query');
  for (const id of ['abc', '0', '-1', '1.5', '2147483648', '9007199254740991', '9007199254740992']) {
    assert.equal(await consultarDetalle(id), null, `Se esperaba null para ${id}`);
    assert.equal(espia.mock.callCount(), 0, `Se ejecutó SQL para ${id}`);
  }
});
