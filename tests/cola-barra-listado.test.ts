import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test, type TestContext } from 'node:test';
import request from 'supertest';
import app from '../src/app';
import { pool } from '../src/db';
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

async function consultar(rol: Rol, query: string, variables: Record<string, unknown> = {}): Promise<unknown> {
  const sid = randomUUID();
  sesiones.set(sid, {
    usuario: { id: 1, username: rol, rol, nombre: null },
    csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
  });
  try {
    const respuesta = await request(app).post('/graphql').set('Cookie', `sid=${sid}`).send({ query, variables });
    return respuesta.body;
  } finally {
    sesiones.delete(sid);
  }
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
