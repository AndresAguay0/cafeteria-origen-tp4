import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, mock, test, type TestContext } from 'node:test';
import type { PoolClient } from 'pg';
import request from 'supertest';

import app from '../src/app';
import { pool, query } from '../src/db';
import { crearCargadoresPedidos, type ClavePedidosMesa } from '../src/graphql/loaders';
import { sesiones } from '../src/middleware/sesion';

let conexion: PoolClient;

before(async () => {
  // Como en gestión de pedidos, el listado real y los resolvers ven las mismas tablas temporales.
  conexion = await pool.connect();
  // Los resolvers encolan sus cargas en paralelo. El único cliente de pg ejecuta de a una.
  let turno = Promise.resolve();
  mock.method(pool, 'query', (sql: string, valores?: unknown[]) => {
    const lectura = turno.then(() => conexion.query(sql, valores));
    turno = lectura.then(() => undefined, () => undefined);
    return lectura;
  });
  await conexion.query('BEGIN');
  await conexion.query('CREATE TEMP TABLE pedidos (LIKE public.pedidos INCLUDING DEFAULTS) ON COMMIT DROP');
  await conexion.query('CREATE TEMP TABLE pedido_items (LIKE public.pedido_items INCLUDING DEFAULTS) ON COMMIT DROP');
  await conexion.query(`
    INSERT INTO pedidos (id, mesa, estado) VALUES
      (1020, '7', 'abierto'), (1019, '8', 'abierto'), (1018, '7', 'abierto'),
      (1017, '9', 'abierto'), (1016, '8', 'abierto'), (1015, NULL, 'listo'),
      (1001, '8', 'listo'), (949, '8', 'listo'), (940, '8', 'listo')`);
  // El corte 999/1000 distingue el orden numérico del textual. Hay más de 50 en la mesa 7.
  await conexion.query(`
    INSERT INTO pedidos (id, mesa, estado)
    SELECT n, '7', 'listo' FROM generate_series(950, 1000) AS n`);
});

after(async () => {
  mock.restoreAll();
  try {
    await conexion?.query('ROLLBACK');
  } finally {
    conexion?.release(true);
    await pool.end();
  }
});

interface Lectura {
  sql: string;
  valores: unknown[];
}

async function medir<T>(t: TestContext, ejecutar: () => Promise<T>) {
  const lecturas: Lectura[] = [];
  const original = conexion.query;
  const espia = t.mock.method(conexion, 'query', function (this: PoolClient, ...args: unknown[]) {
    const consulta = args[0] as string | { text: string; values?: unknown[] };
    const sql = typeof consulta === 'string' ? consulta : consulta.text;
    const valores = typeof consulta === 'string' ? args[1] : consulta.values;
    lecturas.push({ sql, valores: Array.isArray(valores) ? valores : [] });
    return Reflect.apply(original, this, args);
  });
  try {
    await query('SELECT 1');
    assert.equal(lecturas.length, 1);
    lecturas.length = 0;
    const resultado = await ejecutar();
    return { resultado, lecturas };
  } finally {
    espia.mock.restore();
  }
}

function cabeceras(lecturas: Lectura[]) {
  return lecturas.filter(({ sql }) => /\b(?:FROM|JOIN)\s+(?:public\.)?pedidos\b/i.test(sql.replaceAll('"', '')));
}

// Considerar solo parámetros referenciados en SQL, sin imponer un orden de enlace.
function ligados({ sql, valores }: Lectura) {
  const posiciones = new Set([...sql.matchAll(/\$(\d+)/g)].map(m => Number(m[1]) - 1));
  return new Set([...posiciones].flatMap(i => valores[i]).filter(valor => valor !== null));
}

const predeterminados = [1020, 1018, ...Array.from({ length: 48 }, (_, i) => 1000 - i)];
const mesas = [8, 7, 9, 7, 8, 9];

function cargarListos({ pedidosPorMesa } = crearCargadoresPedidos()) {
  return Promise.all(mesas.map(numero => pedidosPorMesa.load({ numero, estado: 'listo', limit: 2 })));
}

test('CA-6: el cargador conserva posiciones, repeticiones y listas vacías con límite por mesa', async t => {
  const cargadores = crearCargadoresPedidos();
  const listas = await cargarListos(cargadores);
  assert.deepEqual(listas.map(lista => lista.map(({ pedido }) => pedido.id)), [
    [1001, 949], [1000, 999], [], [1000, 999], [1001, 949], [],
  ]);
  const repetidas = await medir(t, () => cargarListos(cargadores));
  assert.deepEqual(repetidas.resultado, listas);
  assert.deepEqual(repetidas.lecturas, []);
});

test('CA-6: el cargador agrupa las mesas distintas en una lectura parametrizada de pedidos', async t => {
  const { lecturas } = await medir(t, cargarListos);
  const pedidos = cabeceras(lecturas);
  assert.equal(pedidos.length, 1);
  assert.deepEqual(ligados(pedidos[0]), new Set(['7', '8', '9', 'listo', 2]));
});

function verificarVariantes(lecturas: Lectura[]) {
  const pedidos = cabeceras(lecturas);
  assert.equal(pedidos.length, 4);
  assert.deepEqual(new Set(pedidos.map(ligados)), new Set([
    new Set(['7', 50]), new Set(['7', 'listo', 1]),
    new Set(['7', 'listo', 2]), new Set(['7', 'abierto', 1]),
  ]));
}

test('CA-7: el cargador unifica omisión, null y 50 y separa estado y límite efectivos', async t => {
  const { pedidosPorMesa } = crearCargadoresPedidos();
  const claves: ClavePedidosMesa[] = [
    { numero: 7 }, { numero: 7, estado: null, limit: null }, { numero: 7, limit: 50 },
    { numero: 7, estado: 'listo', limit: 1 }, { numero: 7, estado: 'listo', limit: 2 },
    { numero: 7, estado: 'abierto', limit: 1 },
  ];
  const { resultado, lecturas } = await medir(t, async () => {
    const listas = await Promise.all(claves.map(clave => pedidosPorMesa.load(clave)));
    listas.push(await pedidosPorMesa.load({ numero: 7, estado: null, limit: 50 }));
    return listas.map(lista => lista.map(({ pedido }) => pedido.id));
  });
  assert.deepEqual(resultado, [predeterminados, predeterminados, predeterminados,
    [1000], [1000, 999], [1020], predeterminados]);
  verificarVariantes(lecturas);
});

const porMesa = `query Mesas($incluir: Boolean!) {
  pedidos(limit: 6) {
    id mesa { numero pedidos(estado: LISTO, limit: 2) @include(if: $incluir) { id } }
  }
}`;

const variantes = `query Variantes($incluir: Boolean!) {
  pedido(id: 1020) {
    mesa {
      numero
      ... @include(if: $incluir) {
        omitidos: pedidos { id }
        nulos: pedidos(estado: null, limit: null) { id }
        primero: pedidos(estado: LISTO, limit: 1) { id }
        dos: pedidos(estado: LISTO, limit: 2) { id }
        pendiente: pedidos(estado: PENDIENTE, limit: 1) { id }
      }
    }
  }
}`;

async function consultar(rol: 'mozo' | 'admin', operacion: string, incluir = true) {
  const sid = randomUUID();
  sesiones.set(sid, {
    usuario: { id: 1, username: rol, rol, nombre: null },
    csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
  });
  try {
    const respuesta = await request(app).post('/graphql').set('Cookie', `sid=${sid}`)
      .send({ query: operacion, variables: { incluir } }).expect(200);
    assert.equal(respuesta.body.errors, undefined);
    return respuesta.body.data as unknown;
  } finally {
    sesiones.delete(sid);
  }
}

async function lecturasAnidadas(t: TestContext, rol: 'mozo' | 'admin', operacion: string) {
  // Medir el mismo padre sin el historial para descontar solo sus consultas reales.
  const base = await medir(t, () => consultar(rol, operacion, false));
  const completa = await medir(t, () => consultar(rol, operacion));
  assert.ok(base.lecturas.length > 0);
  assert.deepEqual(completa.lecturas.slice(0, base.lecturas.length), base.lecturas);
  const adicionales = completa.lecturas.slice(base.lecturas.length);
  t.diagnostic(`SQL adicionales: ${adicionales.length}, de pedidos: ${cabeceras(adicionales).length}`);
  return adicionales;
}

function ids(...numeros: number[]) {
  return numeros.map(id => ({ id: String(id) }));
}

test('CA-6: MOZO recibe los dos LISTO más recientes de cada mesa, [] sin coincidencias y null en retiro', async () => {
  const siete = { numero: 7, pedidos: ids(1000, 999) };
  const ocho = { numero: 8, pedidos: ids(1001, 949) };
  assert.deepEqual(await consultar('mozo', porMesa), { pedidos: [
    { id: '1020', mesa: siete }, { id: '1019', mesa: ocho }, { id: '1018', mesa: siete },
    { id: '1017', mesa: { numero: 9, pedidos: [] } }, { id: '1016', mesa: ocho },
    { id: '1015', mesa: null },
  ] });
});

test('CA-6: Mesa.pedidos agrega una consulta para todas las mesas del mismo nivel', async t => {
  const adicionales = await lecturasAnidadas(t, 'mozo', porMesa);
  assert.equal(adicionales.length, 1);
  assert.deepEqual(ligados(adicionales[0]), new Set(['7', '8', '9', 'listo', 2]));
});

test('CA-7: ADMIN recibe las cinco listas correctas sin contaminación entre alias anidados', async () => {
  assert.deepEqual(await consultar('admin', variantes), { pedido: { mesa: {
    numero: 7, omitidos: ids(...predeterminados), nulos: ids(...predeterminados),
    primero: ids(1000), dos: ids(1000, 999), pendiente: ids(1020),
  } } });
});

test('CA-7: los cinco alias anidados comparten una lectura por combinación efectiva', async t => {
  verificarVariantes(await lecturasAnidadas(t, 'admin', variantes));
});
