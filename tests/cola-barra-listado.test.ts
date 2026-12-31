import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test, type TestContext } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';
import app from '../src/app';
import { pool, query } from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';

type Fila = readonly [id: number, mesa: string, estado: 'abierto' | 'listo'];

const pendientes: readonly Fila[] = [[2, '3', 'abierto'], [9, '3', 'abierto'], [10, '3', 'abierto']];
const otrosPedidos: readonly Fila[] = [[1, '4', 'abierto'], [3, '3', 'listo']];

after(async () => pool.end());

async function preparar(t: TestContext, filas: readonly Fila[]) {
  const conexion = await pool.connect();
  t.after(async () => {
    try {
      await conexion.query('ROLLBACK');
    } finally {
      conexion.release(true);
    }
  });

  await conexion.query('BEGIN');
  await conexion.query('CREATE TEMP TABLE pedidos (LIKE public.pedidos INCLUDING DEFAULTS) ON COMMIT DROP');
  await conexion.query('CREATE TEMP TABLE pedido_items (LIKE public.pedido_items INCLUDING DEFAULTS) ON COMMIT DROP');
  for (const fila of filas) {
    await conexion.query('INSERT INTO pedidos (id, mesa, estado) VALUES ($1, $2, $3)', [...fila]);
  }

  // Resolver el método al ejecutar la consulta permite espiar la conexión después de preparar el fixture.
  t.mock.method(pool, 'query', (...args: unknown[]) => Reflect.apply(conexion.query, conexion, args));
  return conexion;
}

async function solicitar(rol: Rol, query: string, variables: Record<string, unknown>) {
  const sid = randomUUID();
  sesiones.set(sid, {
    usuario: { id: 1, username: rol, rol, nombre: null },
    csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
  });
  try {
    return await request(app).post('/graphql').set('Cookie', `sid=${sid}`).send({ query, variables });
  } finally {
    sesiones.delete(sid);
  }
}

async function consultar(rol: Rol, query: string, variables: Record<string, unknown> = {}): Promise<unknown> {
  return (await solicitar(rol, query, variables)).body;
}

const errorDeEntrada = { errors: [{
  message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' },
}] };

const listadoMesa = `query ($orden: OrdenPedido!) {
  pedidos(mesaId: 3, limit: 1, orden: $orden) { id mesa { pedidos(limit: 1) { id } } }
}`;

function pedidoConHistorial(id: string) {
  return { data: { pedidos: [{ id, mesa: { pedidos: [{ id: '10' }] } }] } };
}

test('CA-3: el orden en la raíz es independiente del DESC fijo de la mesa', async t => {
  const conexion = await preparar(t, pendientes);

  await t.test('la mesa devuelve el mayor ID con el orden raíz en DESC', async () => {
    const respuesta = await consultar('mozo', listadoMesa, { orden: 'DESC' });
    assert.deepEqual(respuesta, pedidoConHistorial('10'));
  });

  await t.test('raíz ASC devuelve 2 y la mesa sigue devolviendo 10', async () => {
    const respuesta = await consultar('mozo', listadoMesa, { orden: 'ASC' });
    assert.deepEqual(respuesta, pedidoConHistorial('2'));
  });

  await t.test('el argumento anidado se rechaza antes de leer la base', async caso => {
    const espia = caso.mock.method(conexion, 'query');
    const respuesta = await consultar('mozo', `{
      pedidos(mesaId: 3, limit: 1, orden: ASC) { mesa { pedidos(limit: 1, orden: ASC) { id } } }
    }`);
    assert.equal(espia.mock.callCount(), 0);
    assert.deepEqual(respuesta, errorDeEntrada);
  });
});

const listadoFiltrado = `query ($mesa: Int!, $estado: EstadoPedido!, $limite: Int!, $orden: OrdenPedido!) {
  pedidos(mesaId: $mesa, estado: $estado, limit: $limite, orden: $orden) { id }
}`;
const filtros = { mesa: 3, estado: 'PENDIENTE', limite: 2 };

test('CA-4: filtra por estado y mesa antes del orden numérico y el límite', async t => {
  await preparar(t, [...pendientes, ...otrosPedidos]);

  await t.test('DESC devuelve 10 y 9 con límite 2', async () => {
    const respuesta = await consultar('barista', listadoFiltrado, { ...filtros, orden: 'DESC' });
    assert.deepEqual(respuesta, { data: { pedidos: [{ id: '10' }, { id: '9' }] } });
  });

  await t.test('ASC devuelve 2 y 9 entre los pendientes de la mesa 3', async () => {
    const respuesta = await consultar('barista', listadoFiltrado, { ...filtros, orden: 'ASC' });
    assert.deepEqual(respuesta, { data: { pedidos: [{ id: '2' }, { id: '9' }] } });
  });
});

test('CA-5: las direcciones SQL son fijas y los filtros y el límite se ligan como parámetros', async t => {
  const conexion = await preparar(t, [...pendientes, ...otrosPedidos]);
  const espia = t.mock.method(conexion, 'query');

  async function ejecutar(orden: string) {
    espia.mock.resetCalls();
    const respuesta = await consultar('barista', listadoFiltrado, { ...filtros, orden });
    const lecturas = espia.mock.calls.flatMap(({ arguments: [sql, valores] }) =>
      typeof sql === 'string' && /\bFROM\s+pedidos\b/i.test(sql) ? [{ sql, valores }] : []);
    return { respuesta, lecturas, llamadas: espia.mock.callCount() };
  }

  const asc = await ejecutar('ASC');
  const desc = await ejecutar('DESC');
  const invalido = await ejecutar('DESCONOCIDO');

  await t.test('ambas lecturas ligan mesa, estado y límite', () => {
    for (const { lecturas } of [asc, desc]) {
      assert.equal(lecturas.length, 1);
      const [{ sql, valores }] = lecturas;
      assert.ok(Array.isArray(valores));
      const parametros = [/\bmesa\s*=\s*\$(\d+)\b/i, /\bestado\s*=\s*\$(\d+)\b/i, /\bLIMIT\s+\$(\d+)\b/i];
      const ligados = parametros.map(patron => {
        const resultado = patron.exec(sql);
        assert.ok(resultado, `Se esperaba el parámetro de ${patron} en ${sql}`);
        return valores[Number(resultado[1]) - 1];
      });
      assert.deepEqual(ligados, ['3', 'abierto', 2]);
      assert.doesNotMatch(sql.replace(/\$\d+/g, '?'), /\b(?:3|abierto|2)\b/i);
    }
  });

  await t.test('DESC elige la variante SQL descendente', () => {
    assert.match(desc.lecturas[0]?.sql ?? '', /\bORDER\s+BY\s+id\s+DESC\s+LIMIT\s+\$\d+\s*;?\s*$/i);
  });

  await t.test('ASC elige la variante SQL ascendente', () => {
    assert.match(asc.lecturas[0]?.sql ?? '', /\bORDER\s+BY\s+id\s+ASC\s+LIMIT\s+\$\d+\s*;?\s*$/i);
  });

  await t.test('una dirección inválida devuelve BAD_USER_INPUT sin ejecutar SQL', () => {
    assert.equal(invalido.llamadas, 0);
    assert.deepEqual(invalido.respuesta, errorDeEntrada);
  });
});

async function prepararCola(t: TestContext) {
  const { rows: activos } = await query("SELECT id FROM pedidos WHERE estado IN ('abierto', 'preparando') LIMIT 1");
  assert.deepEqual(activos, [], 'CA-6 requiere una base de testing sin pedidos activos de otros recorridos');

  const marca = `ca6-${randomUUID()}`;
  const nombres = ['Café compartido', 'Torta de pendientes', 'Budín de preparación']
    .map(nombre => `${nombre} ${marca}`);
  t.after(async () => {
    await query('DELETE FROM pedidos WHERE cliente = $1', [marca]);
    await query('DELETE FROM productos WHERE nombre = ANY($1::text[])', [nombres]);
  });

  const { rows: productos } = await query<{ id: number; nombre: string }>(`
    INSERT INTO productos (nombre, tipo, precio_base)
    SELECT nombre, 'pasteleria', 100 FROM unnest($1::text[]) AS nombre RETURNING id, nombre`, [nombres]);
  function producto(indice: number) {
    const encontrado = productos.find(fila => fila.nombre === nombres[indice]);
    assert.ok(encontrado);
    return encontrado;
  }

  const columnas = [
    { estado: 'PENDIENTE', persistido: 'abierto', productoPropio: producto(1) },
    { estado: 'EN_PREPARACION', persistido: 'preparando', productoPropio: producto(2) },
  ];
  const compartido = producto(0);
  const pedidos = columnas.map(({ estado, persistido, productoPropio }, columna) =>
    Array.from({ length: 51 }, (_, indice) => {
      const id = 99950 + indice * 3 + columna;
      const numero = (indice + columna) % 5 === 0 ? null : 1 + (indice + columna * 7) % 20;
      const lineas = [
        { producto: compartido, cantidad: 1 + indice % 3 },
        { producto: productoPropio, cantidad: 2 + columna * 4 + indice % 4 },
        { producto: compartido, cantidad: 3 + indice % 3 },
      ];
      return { id, numero, estado, persistido, lineas };
    }));

  for (const pedido of pedidos.flat().reverse()) {
    await query('INSERT INTO pedidos (id, cliente, mesa, estado) VALUES ($1, $2, $3, $4)',
      [pedido.id, marca, pedido.numero?.toString() ?? null, pedido.persistido]);
    await query(`INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
      SELECT $1, producto, cantidad, 100 FROM unnest($2::int[], $3::int[]) AS linea(producto, cantidad)`,
    [pedido.id, pedido.lineas.map(linea => linea.producto.id), pedido.lineas.map(linea => linea.cantidad)]);
  }
  await query(`INSERT INTO pedidos (id, cliente, estado) VALUES
    (99952, $1, 'listo'), (99955, $1, 'entregado'), (99958, $1, 'cancelado')`, [marca]);

  const [pendientes, enPreparacion] = pedidos.map(columna => columna.slice(0, 50).map(pedido => ({
    id: String(pedido.id),
    estado: pedido.estado,
    mesa: pedido.numero === null ? null : { numero: pedido.numero },
    items: pedido.lineas.map(({ cantidad, producto }) => ({ cantidad, producto: { nombre: producto.nombre } })),
  })));
  return { pendientes, enPreparacion };
}

function leerSql(consulta: unknown, parametros: unknown) {
  if (typeof consulta === 'string') return { texto: consulta, valores: parametros };
  assert.ok(consulta && typeof consulta === 'object' && 'text' in consulta && typeof consulta.text === 'string');
  return { texto: consulta.text, valores: 'values' in consulta ? consulta.values : parametros };
}

function describirSentencia({ texto, valores }: ReturnType<typeof leerSql>) {
  const sql = texto.replace(/\s+/g, ' ').trim();
  const parametros: unknown[] = Array.isArray(valores) ? valores : [];
  const [claves, estado, limite] = parametros;
  if (/\bFROM pedidos\b/i.test(sql)) return `cabeceras (${estado}, límite ${limite}): ${sql}`;
  const cantidad = Array.isArray(claves) ? claves.length : parametros.length;
  if (/\bFROM pedido_items\b/i.test(sql)) return `ítems (${cantidad} claves): ${sql}`;
  if (/\bFROM productos\b/i.test(sql)) return `productos (${cantidad} claves): ${sql}`;
  return `otra sentencia: ${sql}`;
}

test('CA-6: ConsultarBarra devuelve los 50 pedidos más antiguos por estado con sus relaciones', async t => {
  const fuente = readFileSync(join(__dirname, '../src/public/js/barra.js'), 'utf8');
  const documento = /const consultaBarra = `([^`]+)`;/.exec(fuente)?.[1];
  assert.ok(documento, 'Se esperaba el documento ConsultarBarra en el frontend');
  const esperado = await prepararCola(t);
  const variables = { estadoPendientes: 'PENDIENTE', estadoPreparacion: 'EN_PREPARACION', limit: 50 };

  // Contar ejecuciones reales en pg, incluso SQL repetido y tandas de conexiones distintas.
  const espia = t.mock.method(Client.prototype, 'query');
  const sentencias = () => espia.mock.calls.map(({ arguments: [sql, valores] }) => leerSql(sql, valores));
  try {
    const control = 'SELECT id FROM pedidos WHERE id = $1';
    const id = Number(esperado.pendientes[0].id);
    for (let i = 0; i < 2; i++) {
      const { rows } = await query<{ id: number }>(control, [id]);
      assert.deepEqual(rows, [{ id }]);
    }
    assert.deepEqual(sentencias(), [{ texto: control, valores: [id] }, { texto: control, valores: [id] }]);
    t.diagnostic('Contador calibrado con dos lecturas idénticas. Se reinicia antes de la solicitud.');

    espia.mock.resetCalls();
    const respuesta = await solicitar('barista', documento, variables);
    const incluidas = sentencias();
    t.diagnostic(`ConsultarBarra: ${incluidas.length} sentencias registradas, ninguna excluida durante la solicitud. Objetivo: hasta 4.`);
    incluidas.forEach((sentencia, indice) => t.diagnostic(`SQL ${indice + 1}: ${describirSentencia(sentencia)}`));

    assert.equal(respuesta.status, 200);
    assert.deepEqual(respuesta.body, { data: esperado });
    assert.ok(incluidas.length <= 4,
      `Se esperaban hasta 4 sentencias SQL del grafo y se ejecutaron ${incluidas.length}`);
  } finally {
    espia.mock.restore();
  }
});
