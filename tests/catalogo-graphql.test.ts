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
