import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, mock, test } from 'node:test';
import { Client, type PoolClient } from 'pg';
import request from 'supertest';
import app, { crearApp } from '../src/app';
import { pool } from '../src/db';
import type { DependenciasPedidos, ListarPedidos } from '../src/graphql/resolvers/dependenciasPedidos';
import { crearResolversMesa } from '../src/graphql/resolvers/mesa';
import { Pedido } from '../src/graphql/resolvers/pedido';
import { crearResolversQuery } from '../src/graphql/resolvers/query';
import { sesiones } from '../src/middleware/sesion';
import * as servicios from '../src/services/pedidos.service';
import type { Pedido as FilaPedido } from '../src/tipos';

const sid = randomUUID();
const csrf = randomUUID();
let conexion: PoolClient;
const ids = Array.from({ length: 220 }, (_, i) => 1109 - i);
const listos = ids.filter(id => id % 2 === 0);
const desconocido = `estado-privado-${randomUUID()}`;

after(async () => {
  sesiones.delete(sid);
  mock.restoreAll();
  try {
    await conexion?.query('ROLLBACK');
  } finally {
    conexion?.release(true);
    await pool.end();
  }
});

before(async () => {
  conexion = await pool.connect();
  mock.method(pool, 'query', (...args: unknown[]) => Reflect.apply(conexion.query, conexion, args));
  await conexion.query('BEGIN');
  await conexion.query('CREATE TEMP TABLE pedidos (LIKE public.pedidos INCLUDING DEFAULTS) ON COMMIT DROP');
  await conexion.query('CREATE TEMP TABLE pedido_items (LIKE public.pedido_items INCLUDING DEFAULTS) ON COMMIT DROP');
  await conexion.query('CREATE TEMP TABLE productos (LIKE public.productos INCLUDING DEFAULTS) ON COMMIT DROP');
  // 110 listos intercalados con abiertos, a ambos lados del cambio de 999 a 1000.
  await conexion.query(`
    INSERT INTO pedidos (id, mesa, estado)
    SELECT n, '7', CASE WHEN n % 2 = 0 THEN 'listo' ELSE 'abierto' END
    FROM generate_series(890, 1109) AS n`);
  await conexion.query(`
    INSERT INTO pedidos (id, mesa, estado, cliente, total) VALUES
      (2001, '8', 'listo', 'Ana', 1100), (2002, '8', 'listo', 'Luis', 600),
      (2003, '9', $1, NULL, 0), (2004, '9', 'abierto', NULL, 0)`, [desconocido]);
  await conexion.query(`
    INSERT INTO productos (id, nombre, tipo, precio_base) VALUES
      (401, 'Torta', 'pasteleria', 300), (402, 'Budín', 'pasteleria', 200)`);
  await conexion.query(`
    INSERT INTO pedido_items (id, pedido_id, producto_id, cantidad, precio_unitario) VALUES
      (1, 2001, 401, 2, 300), (2, 2001, 402, 1, 200), (3, 2001, 401, 1, 300),
      (4, 2002, 401, 2, 300)`);
  await conexion.query('UPDATE productos SET precio_base = 450, activo = false WHERE id = 401');
  sesiones.set(sid, {
    usuario: { id: 1, username: 'barista', rol: 'barista', nombre: null },
    csrfToken: csrf, creadaEn: Date.now(), expiraEn: null,
  });
});

function crearConsulta(dependencias: DependenciasPedidos) {
  const servidor = crearApp({ resolvers: {
    Query: crearResolversQuery(dependencias),
    Mesa: crearResolversMesa(dependencias),
    Pedido,
  } });
  return async (query: string, variables: Record<string, unknown> = {}): Promise<unknown> => {
    const res = await request(servidor).post('/graphql').set('Cookie', `sid=${sid}`)
      .send({ query, variables });
    assert.equal(res.status, 200);
    return res.body;
  };
}

const consultar = crearConsulta(servicios);

// Una operación por ruta y variante, con selección mínima para respetar la decisión 49.
async function listarIds(ejecutar: typeof consultar, limit?: number | null, filtrar = false) {
  const argumentos = [filtrar ? 'estado: LISTO' : '', limit === undefined ? '' : 'limit: $limite']
    .filter(Boolean).join(', ');
  const operacion = limit === undefined ? 'query' : 'query ($limite: Int)';
  const variables = limit === undefined ? {} : { limite: limit };
  const raiz = await ejecutar(
    `${operacion} { pedidos(mesaId: 7${argumentos ? ', ' + argumentos : ''}) { id } }`, variables
  );
  const mesa = await ejecutar(
    `${operacion} { pedido(id: 890) { mesa { pedidos${argumentos ? '(' + argumentos + ')' : ''} { id } } } }`,
    variables
  );
  return { raiz, mesa };
}

function esperados(numeros: number[]) {
  const pedidos = numeros.map(id => ({ id: String(id) }));
  return { raiz: { data: { pedidos } }, mesa: { data: { pedido: { mesa: { pedidos } } } } };
}

test('CA-10: omitir limit o enviar null devuelve los 50 mayores ID de la mesa', async () => {
  const omitido = await listarIds(consultar);
  const nulo = await listarIds(consultar, null);
  const esperado = esperados(ids.slice(0, 50));
  assert.deepEqual([omitido, nulo], [esperado, esperado]);
});

test('CA-11: ambos listados filtran y ordenan numéricamente antes de limitar a 1, 7 y 100', async () => {
  const limites = [1, 7, 100];
  const respuestas = [];
  for (const limite of limites) respuestas.push(await listarIds(consultar, limite, true));
  assert.deepEqual(respuestas, limites.map(limite => esperados(listos.slice(0, limite))));
});

test('CA-12: limit 0, negativo o 101 se rechaza en ambas rutas sin delegar', async t => {
  const listar: ListarPedidos = async () => [];
  const listarPedidos = t.mock.fn(listar);
  const ejecutar = crearConsulta({ obtenerDetalle: servicios.obtenerDetalle, listarPedidos });
  const respuestas = [];
  for (const limite of [0, -1, 101]) respuestas.push(await listarIds(ejecutar, limite));
  const errors = [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }];
  assert.equal(listarPedidos.mock.callCount(), 0);
  for (const { raiz, mesa } of respuestas) {
    assert.deepEqual(raiz, { data: null, errors });
    assert.deepEqual(mesa, { data: { pedido: { mesa: null } }, errors });
  }
});

test('CA-13: filtros e identificadores ligados, detalle por lote e importes históricos', async t => {
  const lecturas: { tabla: string; sql: string; valores: unknown[] }[] = [];
  const original = Client.prototype.query;
  const espia = t.mock.method(Client.prototype, 'query', function (this: Client, ...args: unknown[]) {
    const config = args[0] as string | { text: string; values?: unknown[] };
    const sql = typeof config === 'string' ? config : config.text;
    const valores = typeof config === 'string' ? args[1] : config.values;
    const tabla = /\bFROM\s+(?:public\.)?(pedidos|pedido_items|productos)\b/i.exec(sql.replaceAll('"', ''))?.[1];
    if (tabla) lecturas.push({ tabla: tabla.toLowerCase(), sql, valores: Array.isArray(valores) ? valores : [] });
    return Reflect.apply(original, this, args);
  });
  let respuesta: unknown;
  try {
    respuesta = await consultar(`{
      pedidos(mesaId: 8, estado: LISTO, limit: 2) {
        id cliente total items { producto { id nombre precio } cantidad subtotal }
      }
    }`);
  } finally {
    espia.mock.restore();
  }

  function parametros(tabla: string, esperados: string[]) {
    const consultas = lecturas.filter(l => l.tabla === tabla);
    assert.equal(consultas.length, 1, `Una lectura de ${tabla} para todo el listado`);
    const { sql, valores } = consultas[0];
    const ligados = [...sql.matchAll(/\$(\d+)/g)].flatMap(m => valores[Number(m[1]) - 1]).map(String);
    assert.deepEqual(new Set(ligados), new Set(esperados));
    assert.doesNotMatch(sql.replace(/\$\d+/g, '?'), /'listo'|\b(?:2001|2002|401|402)\b|\bLIMIT\s+2\b|\bmesa\s*=\s*'?8\b/i);
  }
  parametros('pedidos', ['8', 'listo', '2']);
  parametros('pedido_items', ['2001', '2002']);
  parametros('productos', ['401', '402']);
  const torta = { id: '401', nombre: 'Torta', precio: 450 };
  const budin = { id: '402', nombre: 'Budín', precio: 200 };
  const dosTortas = { producto: torta, cantidad: 2, subtotal: 600 };
  assert.deepEqual(respuesta, { data: { pedidos: [
    { id: '2002', cliente: 'Luis', total: 600, items: [dosTortas] },
    { id: '2001', cliente: 'Ana', total: 1100, items: [
      dosTortas, { producto: budin, cantidad: 1, subtotal: 200 },
      { producto: torta, cantidad: 1, subtotal: 300 },
    ] },
  ] } });
});

test('CA-14: ambos listados ocultan un estado persistido desconocido', async t => {
  // Aislar el adaptador evita confundir la falta del servicio con el error de estado.
  const { rows: [pedido] } = await conexion.query<FilaPedido>('SELECT * FROM pedidos WHERE id = $1', [2003]);
  assert.equal(pedido.estado, desconocido);
  const listar: ListarPedidos = async () => [{ pedido: { ...pedido, items: [] }, items: [] }];
  const listarPedidos = t.mock.fn(listar);
  const ejecutar = crearConsulta({ obtenerDetalle: servicios.obtenerDetalle, listarPedidos });
  const raiz = await ejecutar('{ pedidos(mesaId: 9) { estado } }');
  const mesa = await ejecutar('{ pedido(id: 2004) { mesa { pedidos { estado } } } }');
  assert.deepEqual(listarPedidos.mock.calls.map(c => [c.arguments[0].mesaId, c.arguments[0].estado]),
    [[9, undefined], [9, undefined]]);
  const errors = [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }];
  assert.deepEqual(raiz, { data: null, errors });
  assert.deepEqual(mesa, { data: { pedido: { mesa: null } }, errors });
});

test('CA-27: GET REST sin límite implícito y PATCH de abierto a preparando', async () => {
  const cookie = `sid=${sid}`;
  const todos = await request(app).get('/api/pedidos').set('Cookie', cookie).expect(200);
  const mesa = await request(app).get('/api/pedidos').query({ mesa: 7 }).set('Cookie', cookie).expect(200);
  const { rows } = await conexion.query<FilaPedido>('SELECT * FROM pedidos ORDER BY id DESC');
  const formato = ({ id, mesa, estado, total, creado_en }: FilaPedido) =>
    ({ id, mesa, estado, total, creado_en });
  const previos = rows.map(fila => ({ ...formato(fila), creado_en: fila.creado_en.toISOString() }));
  assert.deepEqual(todos.body.pedidos.map(formato), previos);
  assert.deepEqual(mesa.body.pedidos.map(formato), previos.filter(fila => fila.mesa === '7'));
  const cambio = await request(app).patch('/api/pedidos/1109/estado')
    .set('Cookie', cookie).set('x-csrf-token', csrf).send({ estado: 'preparando' }).expect(200);
  const anterior = previos.find(fila => fila.id === 1109);
  assert.equal(anterior?.estado, 'abierto');
  assert.deepEqual(formato(cambio.body), { ...anterior, estado: 'preparando' });
});

