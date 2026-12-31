import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol, Variedad } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests funcionales de la administración por GraphQL (change administracion): usuarios,
 * cambio de rol, reporte por origen y prueba de conexión. Los rechazos por permisos y por
 * entrada inválida están en tests/seguridad-administracion-graphql.test.ts.
 *
 * Usan la app real, con el esquema y los resolvers reales. La base es la misma que usa la
 * app, así que cada test trabaja con usuarios, productos y pedidos propios, que se borran al
 * terminar. Nunca se cambia el rol de un usuario que ya existía.
 *
 * Los pedidos son de mayo de 2001, donde la base no tiene otros, y cada test usa sus propios
 * días. Las horas llevan `-03:00` explícito, para no calcular lo esperado con la misma
 * conversión de zona que se prueba.
 */

/** Prefijo de los usuarios y productos de prueba, y cliente de los pedidos. */
const PREFIJO = 'sec_adm_';
const CLIENTE_PRUEBA = 'sec_adm_cliente';

/** Los usuarios de prueba no inician sesión: esto tiene forma de hash, pero no es de ninguna clave. */
const HASH_SIN_USO = '$2a$10$sin.uso';

const YO = '{ yo { id rol } }';

const USUARIOS = '{ usuarios { id usuario nombre rol } }';

const CAMBIAR_ROL = `
  mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
    cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario nombre rol }
  }
`;

const REPORTE = `
  query Reporte($origen: String, $desde: String, $hasta: String) {
    reportePorOrigen(origen: $origen, desde: $desde, hasta: $hasta) {
      variedad producto unidades facturado
    }
  }
`;

const PROBAR_CONEXION = `
  mutation ProbarConexion($host: String!) {
    probarConexion(host: $host) { comando salida error }
  }
`;

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

interface FilaReporte {
  variedad: string;
  producto: string;
  unidades: number;
  facturado: number;
}

interface ItemPrueba {
  productoId: number;
  cantidad: number;
  precio: number;
}

/** Ids de las sesiones abiertas por los tests, para cerrarlas al terminar. */
const sids: string[] = [];

async function insertarUsuario(
  sufijo: string,
  rol: Rol,
  nombre: string | null = 'Usuario de prueba'
): Promise<UsuarioPrueba> {
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO + sufijo, HASH_SIN_USO, rol, nombre]
  );
  return rows[0];
}

/** Abre una sesión del usuario y devuelve su cookie `sid=valor`. */
function abrirSesion({ id, username, nombre, rol }: UsuarioPrueba): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id, username, nombre, rol },
    csrfToken: 'token-prueba',
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  sids.push(sid);
  return `sid=${sid}`;
}

/** Inserta un producto inactivo, para que no aparezca en el catálogo, y devuelve su id. */
async function insertarProducto(sufijo: string, variedad: Variedad | null): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO productos (nombre, tipo, variedad, activo)
     VALUES ($1, $2, $3, FALSE)
     RETURNING id`,
    [PREFIJO + sufijo, variedad === null ? 'pasteleria' : 'espresso', variedad]
  );
  return rows[0].id;
}

async function insertarPedido(
  creadoEn: string,
  items: ItemPrueba[],
  estado = 'entregado'
): Promise<void> {
  const { rows } = await db.query<{ id: number }>(
    'INSERT INTO pedidos (cliente, estado, creado_en) VALUES ($1, $2, $3) RETURNING id',
    [CLIENTE_PRUEBA, estado, creadoEn]
  );
  for (const { productoId, cantidad, precio } of items) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [rows[0].id, productoId, cantidad, precio]
    );
  }
}

/** Borra los datos de prueba. Los ítems de cada pedido se borran en cascada. */
async function borrarDatos(): Promise<void> {
  await db.query('DELETE FROM pedidos WHERE cliente = $1', [CLIENTE_PRUEBA]);
  await db.query("DELETE FROM productos WHERE nombre LIKE 'sec\\_adm\\_%'");
  await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_adm\\_%'");
}

async function ejecutar(
  cookie: string,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<request.Response> {
  return request(app).post('/graphql').set('Cookie', cookie).send({ query, variables });
}

describe('Administración por GraphQL', () => {
  let admin: UsuarioPrueba;
  let cookieAdmin: string;

  /** Consulta el reporte como ADMIN, comprueba que no haya errores y devuelve las filas. */
  async function consultarReporte(filtros: Record<string, string | null>): Promise<FilaReporte[]> {
    const res = await ejecutar(cookieAdmin, REPORTE, filtros);
    assert.equal(res.body.errors, undefined, JSON.stringify(filtros));
    return res.body.data.reportePorOrigen;
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    admin = await insertarUsuario('admin', 'admin');
    cookieAdmin = abrirSesion(admin);
  });

  after(async () => {
    for (const sid of sids) sesiones.delete(sid);
    await borrarDatos();
  });

  // ---------- usuarios ----------

  test('CA-3: usuarios devuelve todos los usuarios con su rol', async () => {
    const insertados = [
      await insertarUsuario('ca3_barista', 'barista'),
      await insertarUsuario('ca3_mozo', 'mozo'),
      await insertarUsuario('ca3_cliente', 'cliente', null),
    ];
    // Reescribe la primera fila: sin ORDER BY, PostgreSQL la devolvería al final.
    await db.query('UPDATE usuarios SET nombre = nombre WHERE id = $1', [insertados[0].id]);

    const res = await ejecutar(cookieAdmin, USUARIOS);

    assert.equal(res.body.errors, undefined);
    const { rows } = await db.query<UsuarioPrueba>(
      'SELECT id, username, nombre, rol FROM usuarios ORDER BY id'
    );
    assert.deepEqual(
      res.body.data.usuarios,
      rows.map((u) => ({
        id: String(u.id),
        usuario: u.username,
        nombre: u.nombre,
        rol: u.rol.toUpperCase(),
      }))
    );
    const ids = rows.map((u) => u.id);
    for (const { id } of [admin, ...insertados]) assert.ok(ids.includes(id), `falta el id ${id}`);
  });

  // ---------- cambiarRol ----------

  test('CA-5: cambiarRol guarda y devuelve el rol nuevo', async () => {
    const { id, username, nombre } = await insertarUsuario('ca5', 'cliente');

    for (const rol of ['BARISTA', 'MOZO', 'ADMIN', 'CLIENTE']) {
      const res = await ejecutar(cookieAdmin, CAMBIAR_ROL, { usuarioId: String(id), rol });

      assert.equal(res.body.errors, undefined, rol);
      assert.deepEqual(res.body.data.cambiarRol, {
        id: String(id),
        usuario: username,
        nombre,
        rol,
      });
      const { rows } = await db.query<{ rol: string }>('SELECT rol FROM usuarios WHERE id = $1', [
        id,
      ]);
      assert.equal(rows[0].rol, rol.toLowerCase());
    }
  });

  test('CA-8: rechaza un usuario inexistente con NOT_FOUND', async () => {
    const res = await ejecutar(cookieAdmin, CAMBIAR_ROL, {
      usuarioId: '2147483647',
      rol: 'MOZO',
    });

    assert.deepEqual(res.body.errors, [
      { message: 'El recurso no existe.', extensions: { code: 'NOT_FOUND' } },
    ]);
    assert.equal(res.body.data, null);
  });

  test('CA-11: cambiarRol cierra todas las sesiones del usuario afectado', async () => {
    const afectado = await insertarUsuario('ca11', 'admin');
    const cookies = [abrirSesion(afectado), abrirSesion(afectado)];
    for (const cookie of cookies) {
      const { body } = await ejecutar(cookie, YO);
      assert.deepEqual(body.data.yo, { id: String(afectado.id), rol: 'ADMIN' });
    }

    const res = await ejecutar(cookieAdmin, CAMBIAR_ROL, {
      usuarioId: String(afectado.id),
      rol: 'CLIENTE',
    });

    assert.equal(res.body.errors, undefined);
    for (const cookie of cookies) {
      const { body: yo } = await ejecutar(cookie, YO);
      assert.deepEqual(yo, { data: { yo: null } });

      const { body: usuarios } = await ejecutar(cookie, USUARIOS);
      assert.deepEqual(usuarios.errors, [
        { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } },
      ]);
    }
  });

  test('CA-12: cambiarRol no cierra las sesiones de otros usuarios', async () => {
    const afectado = await insertarUsuario('ca12_afectado', 'mozo');
    const tercero = await insertarUsuario('ca12_tercero', 'mozo');
    const cookieTercero = abrirSesion(tercero);

    const res = await ejecutar(cookieAdmin, CAMBIAR_ROL, {
      usuarioId: String(afectado.id),
      rol: 'BARISTA',
    });

    assert.equal(res.body.errors, undefined);
    const { body: yoAdmin } = await ejecutar(cookieAdmin, YO);
    assert.deepEqual(yoAdmin.data.yo, { id: String(admin.id), rol: 'ADMIN' });
    const { body: yoTercero } = await ejecutar(cookieTercero, YO);
    assert.deepEqual(yoTercero.data.yo, { id: String(tercero.id), rol: 'MOZO' });
  });

  // ---------- reportePorOrigen ----------

  test('CA-14: reportePorOrigen devuelve unidades y facturado por producto', async () => {
    const productoId = await insertarProducto('ca14', 'Colombia');
    await insertarPedido('2001-05-01T10:00:00-03:00', [{ productoId, cantidad: 2, precio: 1000 }]);
    await insertarPedido('2001-05-01T18:00:00-03:00', [{ productoId, cantidad: 3, precio: 1500 }]);

    const filas = await consultarReporte({ desde: '2001-05-01', hasta: '2001-05-01' });

    assert.deepEqual(filas, [
      { variedad: 'Colombia', producto: 'sec_adm_ca14', unidades: 5, facturado: 6500 },
    ]);
  });

  test('CA-15: los pedidos cancelados suman en el reporte', async () => {
    const productoId = await insertarProducto('ca15', 'Brasil');
    const items = [{ productoId, cantidad: 2, precio: 1000 }];
    await insertarPedido('2001-05-03T10:00:00-03:00', items, 'entregado');
    await insertarPedido('2001-05-03T11:00:00-03:00', items, 'cancelado');

    const filas = await consultarReporte({ desde: '2001-05-03', hasta: '2001-05-03' });

    assert.deepEqual(filas, [
      { variedad: 'Brasil', producto: 'sec_adm_ca15', unidades: 4, facturado: 4000 },
    ]);
  });

  test('CA-16: reportePorOrigen no incluye productos sin variedad', async () => {
    const productoId = await insertarProducto('ca16', null);
    await insertarPedido('2001-05-05T10:00:00-03:00', [{ productoId, cantidad: 1, precio: 1000 }]);

    // El 5 tiene solo la venta de pastelería. El 7 no tiene pedidos.
    assert.deepEqual(await consultarReporte({ desde: '2001-05-05', hasta: '2001-05-05' }), []);
    assert.deepEqual(await consultarReporte({ desde: '2001-05-07', hasta: '2001-05-07' }), []);
  });

  test('CA-17: reportePorOrigen filtra por origen', async () => {
    const etiopia = await insertarProducto('ca17_a', 'Etiopía');
    const colombia = await insertarProducto('ca17_b', 'Colombia');
    const brasil2 = await insertarProducto('ca17_d', 'Brasil');
    const brasil1 = await insertarProducto('ca17_c', 'Brasil');
    await insertarPedido(
      '2001-05-09T10:00:00-03:00',
      [etiopia, colombia, brasil2, brasil1].map((productoId) => ({
        productoId,
        cantidad: 1,
        precio: 1000,
      }))
    );
    const fila = (variedad: Variedad, sufijo: string): FilaReporte => ({
      variedad,
      producto: PREFIJO + sufijo,
      unidades: 1,
      facturado: 1000,
    });
    // Ordenadas por variedad y después por producto.
    const todas = [
      fila('Brasil', 'ca17_c'),
      fila('Brasil', 'ca17_d'),
      fila('Colombia', 'ca17_b'),
      fila('Etiopía', 'ca17_a'),
    ];
    const periodo = { desde: '2001-05-09', hasta: '2001-05-09' };

    for (const origen of ['Brasil', 'Colombia', 'Etiopía']) {
      assert.deepEqual(
        await consultarReporte({ ...periodo, origen }),
        todas.filter((f) => f.variedad === origen),
        origen
      );
    }
    assert.deepEqual(await consultarReporte(periodo), todas, 'sin origen');
    assert.deepEqual(await consultarReporte({ ...periodo, origen: null }), todas, 'origen null');
  });

  test('CA-19: el período incluye los dos días completos en hora de Argentina', async () => {
    const productoId = await insertarProducto('ca19', 'Brasil');
    // Cada cantidad es una potencia de 2: la suma dice qué pedidos se contaron.
    const pedidos = [
      { creadoEn: '2001-05-11T23:59:59-03:00', cantidad: 1 },
      { creadoEn: '2001-05-12T00:00:00-03:00', cantidad: 2 },
      { creadoEn: '2001-05-13T23:59:59-03:00', cantidad: 4 },
      { creadoEn: '2001-05-14T00:00:00-03:00', cantidad: 8 },
    ];
    for (const { creadoEn, cantidad } of pedidos) {
      await insertarPedido(creadoEn, [{ productoId, cantidad, precio: 100 }]);
    }

    const filas = await consultarReporte({ desde: '2001-05-12', hasta: '2001-05-13' });

    assert.deepEqual(filas, [
      { variedad: 'Brasil', producto: 'sec_adm_ca19', unidades: 6, facturado: 600 },
    ]);
  });

  test('CA-20: reportePorOrigen acepta un solo extremo', async () => {
    const productoId = await insertarProducto('ca20', 'Etiopía');
    const pedidos = [
      { creadoEn: '2001-05-16T12:00:00-03:00', cantidad: 1 },
      { creadoEn: '2001-05-17T12:00:00-03:00', cantidad: 2 },
      { creadoEn: '2001-05-18T12:00:00-03:00', cantidad: 4 },
    ];
    for (const { creadoEn, cantidad } of pedidos) {
      await insertarPedido(creadoEn, [{ productoId, cantidad, precio: 100 }]);
    }
    // Con un solo extremo entran también las ventas de otros productos: se mira solo el propio.
    const unidades = async (filtros: Record<string, string | null>): Promise<number | undefined> =>
      (await consultarReporte(filtros)).find((f) => f.producto === 'sec_adm_ca20')?.unidades;

    assert.equal(await unidades({ desde: '2001-05-17' }), 6, 'solo desde');
    assert.equal(await unidades({ desde: '2001-05-17', hasta: null }), 6, 'hasta null');
    assert.equal(await unidades({ hasta: '2001-05-17' }), 3, 'solo hasta');
    assert.equal(await unidades({ desde: null, hasta: '2001-05-17' }), 3, 'desde null');
  });

  // ---------- probarConexion ----------

  test('CA-22: probarConexion devuelve el resultado del ping', async () => {
    const res = await ejecutar(cookieAdmin, PROBAR_CONEXION, { host: '127.0.0.1' });

    assert.equal(res.body.errors, undefined);
    const { comando, salida, error } = res.body.data.probarConexion;
    assert.equal(comando, 'ping -c 3 127.0.0.1');
    assert.match(salida, /\b3 packets transmitted, 3 (?:packets )?received\b/);
    assert.equal(error, null);
  });
});
