import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test, type TestContext } from 'node:test';
import { Client } from 'pg';
import request from 'supertest';
import { pool, query } from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import app from '../src/app';

const nombre = `Consulta-${randomUUID()}`;
const producto = `Producto-${randomUUID()}`;
let productoId: number | undefined;
const pedidos: number[] = [];
let ausente: number;
let fecha: string;

before(async () => {
  const alta = await query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, precio_base, precio_por_gramo)
     VALUES ($1, 'pasteleria', 300, 0) RETURNING id`, [producto]
  );
  productoId = alta.rows[0].id;
  for (const cliente of [nombre, null]) {
    const { rows: [pedido] } = await query<{ id: number; creado_en: Date }>(
      'INSERT INTO pedidos (mesa, cliente, total) VALUES ($1, $2, $3) RETURNING id, creado_en',
      ['3', cliente, 600]
    );
    pedidos.push(pedido.id);
    await query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`, [pedido.id, productoId, 2, 300]
    );
    if (cliente !== null) {
      fecha = pedido.creado_en.toISOString();
    }
  }
  // Reservar un ID de la secuencia sin crear una fila ni borrar pedidos ajenos.
  const reserva = await query<{ id: number }>(
    "SELECT nextval(pg_get_serial_sequence('pedidos', 'id'))::int AS id"
  );
  ausente = reserva.rows[0].id;
});

after(async () => {
  // La FK elimina en cascada solo los ítems de estos pedidos.
  try {
    await query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidos]);
    if (productoId !== undefined) await query('DELETE FROM productos WHERE id = $1', [productoId]);
  } finally {
    await pool.end();
  }
});

const detalle = 'query ($id: ID!) { pedido(id: $id) { id items { producto { id } } } }';

function consultar(id: string | number) {
  return request(app).post('/graphql').send({ query: detalle, variables: { id } });
}

// El mock de TestContext se restaura al terminar cada prueba, incluso si falla.
function observarLecturas(t: TestContext, fallarCabecera = false) {
  const lecturas: string[] = [];
  const original = Client.prototype.query;
  t.mock.method(Client.prototype, 'query', function (this: Client, ...args: unknown[]) {
    const [consulta] = args;
    const sql = typeof consulta === 'string' ? consulta : (consulta as { text?: string }).text ?? '';
    const tablas = sql.replaceAll('"', '').matchAll(/\b(?:FROM|JOIN)\s+(?:public\.)?(pedidos|pedido_items|productos)\b/gi);
    for (const coincidencia of tablas) {
      const tabla = coincidencia[1].toLowerCase();
      lecturas.push(tabla);
      if (fallarCabecera && tabla === 'pedidos') {
        throw new Error('Fallo privado de lectura: SELECT * FROM pedidos');
      }
    }
    return Reflect.apply(original, this, args);
  });
  return lecturas;
}

test('CA-4: pedido inexistente devuelve null sin errores ni búsqueda de ítems', async (t) => {
  const lecturas = observarLecturas(t);
  const res = await consultar(ausente);
  assert.deepEqual(res.body, { data: { pedido: null } });
  assert.ok(!lecturas.includes('pedido_items'));
});

test('CA-5: IDs fuera de dominio devuelven null sin SQL del pedido', async (t) => {
  const lecturas = observarLecturas(t);
  for (const id of ['', 'abc', '1.5', '1e2', ' 1', '0', '-1', '2147483648']) {
    const res = await consultar(id);
    assert.deepEqual(res.body, { data: { pedido: null } }, JSON.stringify(id));
    assert.deepEqual(lecturas, [], JSON.stringify(id));
  }
});

test('CA-6: validación y coerción de ID! rechazan entradas con BAD_USER_INPUT', async (t) => {
  const lecturas = observarLecturas(t);
  for (const cuerpo of [
    { query: '{ pedido { id } }' },
    { query: '{ pedido(id: null) { id } }' },
    { query: '{ pedido(id: true) { id } }' },
    { query: detalle, variables: { id: 1.5 } },
  ]) {
    const res = await request(app).post('/graphql').send(cuerpo);
    assert.deepEqual(res.body, {
      errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    assert.deepEqual(lecturas, []);
  }
});

test('CA-8: fallo de cabecera devuelve null y un error interno sanitizado', async (t) => {
  const lecturas = observarLecturas(t, true);
  const res = await consultar(pedidos[0]);
  assert.ok(lecturas.includes('pedidos'), 'No se alcanzó la lectura de cabecera');
  assert.deepEqual(res.body, {
    data: { pedido: null },
    errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
  });
});

test('CA-18: pedido(id) conserva el detalle público y devuelve null para identificadores no resueltos', async () => {
  const documento = `query DetallePublico($id: ID!) {
    pedido(id: $id) {
      id mesa { numero } estado total creadoEn
      items { producto { id nombre } cantidad subtotal }
    }
  }`;
  const detalle = (id: string) => request(app).post('/graphql').send({
    query: documento, variables: { id },
  }).expect(200);

  const res = await detalle(String(pedidos[0]));
  assert.deepEqual(res.body, { data: { pedido: {
    id: String(pedidos[0]), mesa: { numero: 3 }, estado: 'PENDIENTE', total: 600, creadoEn: fecha,
    items: [{ producto: { id: String(productoId), nombre: producto }, cantidad: 2, subtotal: 600 }],
  } } });

  for (const id of ['abc', String(ausente)]) {
    assert.deepEqual((await detalle(id)).body, { data: { pedido: null } });
  }
});

async function privacidad(rol: Rol | null) {
  const sid = randomUUID();
  if (rol) {
    sesiones.set(sid, {
      usuario: { id: 1, username: rol, rol, nombre: null },
      csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
    });
  }
  try {
    const peticion = request(app).post('/graphql');
    if (rol) peticion.set('Cookie', `sid=${sid}`);
    const res = await peticion.send({
      query: `query ($con: ID!, $sin: ID!) {
        yo { rol }
        con: pedido(id: $con) { estado titular: cliente }
        sin: pedido(id: $sin) { estado titular: cliente }
      }`,
      variables: { con: pedidos[0], sin: pedidos[1] },
    });
    if (!rol || rol === 'cliente') assert.ok(!res.text.includes(nombre), 'Nombre expuesto');
    return res.body as unknown;
  } finally {
    if (rol) sesiones.delete(sid);
  }
}

function respuesta(rol: Rol | null, titular: string | null) {
  return { data: {
    yo: rol ? { rol: rol.toUpperCase() } : null,
    con: { estado: 'PENDIENTE', titular },
    sin: { estado: 'PENDIENTE', titular: null },
  } };
}

test('CA-12: HTTP oculta cliente sin sesión en pedidos reales', async () => {
  assert.deepEqual(await privacidad(null), respuesta(null, null));
});

test('CA-13: HTTP oculta cliente al rol CLIENTE en pedidos reales', async () => {
  assert.deepEqual(await privacidad('cliente'), respuesta('cliente', null));
});

test('CA-14: HTTP entrega el nombre o null a BARISTA, MOZO y ADMIN', async () => {
  const roles = ['barista', 'mozo', 'admin'] as const;
  assert.deepEqual(await Promise.all(roles.map(privacidad)), roles.map(rol => respuesta(rol, nombre)));
});

