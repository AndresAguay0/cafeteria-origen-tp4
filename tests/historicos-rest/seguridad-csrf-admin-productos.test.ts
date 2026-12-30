import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import type { Rol } from '../../src/tipos';
import { prepararBase } from '../helpers';

/**
 * Tests de seguridad del control anti-CSRF en las rutas REST de escritura de productos del panel
 * (change csrf-admin-productos, hallazgo H5): `POST /api/admin/productos`,
 * `PUT /api/admin/productos/:id` y `DELETE /api/admin/productos/:id`.
 *
 * Prueban el backend, no el panel (H1): la sesión y su token se arman en el `Map` `sesiones`, y
 * el token viaja solo en la cabecera `X-CSRF-Token`. Nunca se manda `_csrf` en el cuerpo ni en la
 * query. Cada petición fija `Host: localhost`; `Origin` y `Referer` se agregan solo cuando el caso
 * lo pide.
 *
 * Nacen en verde, porque la protección ya existe. La sección 3 de tasks.md comprueba que fallan
 * si se quita `proteccionCsrf`. Por eso cada POST lleva un nombre propio con prefijo y se registra
 * el id que devuelva la respuesta: sin la protección, el POST crea el producto y hay que borrarlo.
 *
 * Usan la app real y la misma base que la app. Cada test trabaja con productos propios, que se
 * borran al terminar. Nunca se cambia un producto que ya existía.
 *
 * Los tests con varios casos juntan el resultado de todos y los comparan una sola vez, para que
 * el mensaje muestre todos los que fallan.
 */

/** Prefijo de los usuarios de prueba. Distinto del de otros archivos, para no pisar su limpieza. */
const PREFIJO_USUARIO = 'sec_csrf_usr_';

/** Prefijo de los productos de prueba. */
const PREFIJO_PRODUCTO = 'sec_csrf_prod_';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

/** `Host` de todas las peticiones, y los orígenes que se comparan con él. */
const HOST = 'localhost';
const MISMO_ORIGEN = 'http://localhost';
const ORIGEN_AJENO = 'http://evil.example';
const REFERER_AJENO = 'http://evil.example/pagina';

const URL_PRODUCTOS = '/api/admin/productos';

/** Cambio válido para los PUT. */
const CAMBIO_VALIDO = { precio_base: 3000 };

/** Lo que importa de una respuesta REST: el status y el campo `error`. */
interface Respuesta {
  status: number;
  error: unknown;
}

const TOKEN_INVALIDO: Respuesta = { status: 403, error: 'Token anti-CSRF inválido o faltante.' };
const ORIGEN_NO_PERMITIDO: Respuesta = { status: 403, error: 'Origen no permitido (CSRF).' };
const NO_ENCONTRADO: Respuesta = { status: 404, error: 'Producto no encontrado.' };

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

/** Una sesión de prueba: su cookie `sid=valor` y su token anti-CSRF. */
interface SesionPrueba {
  cookie: string;
  token: string;
}

/** Fila completa de un producto, para comprobar que un rechazo no cambie nada. */
interface FilaProducto {
  id: number;
  nombre: string;
  tipo: string;
  variedad: string | null;
  tamano: string | null;
  gramos: number | null;
  precio_base: string;
  precio_por_gramo: string;
  descripcion: string | null;
  activo: boolean;
}

/** Una petición REST. Lo que no se indica no se manda. */
interface Peticion {
  metodo: 'post' | 'put' | 'delete';
  url: string;
  cookie: string | null;
  token?: string;
  origin?: string;
  referer?: string;
  cuerpo?: Record<string, unknown>;
}

const COLUMNAS =
  'id, nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo';

/** Ids de los usuarios y productos creados por los tests. */
const idsUsuarios: number[] = [];
const idsProductos: number[] = [];

/** Token anti-CSRF nuevo, con el mismo formato que genera la app. */
function tokenNuevo(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Tokens incorrectos para una sesión: uno del mismo largo que el válido, que difiere solo en el
 * último carácter, y otro de distinto largo, que es el válido con un carácter de más.
 */
function tokensIncorrectos(valido: string): Record<string, string> {
  const ultimo = valido.endsWith('0') ? '1' : '0';
  return {
    'mismo largo': valido.slice(0, -1) + ultimo,
    'distinto largo': `${valido}0`,
  };
}

/** Datos válidos para `POST /api/admin/productos`, con un nombre de prueba propio. */
function nuevoProductoRest(sufijo: string): Record<string, unknown> {
  return {
    nombre: PREFIJO_PRODUCTO + sufijo,
    tipo: 'espresso',
    variedad: 'Colombia',
    tamano: 'Pocillo',
    gramos: 18,
    precio_base: 2500,
    precio_por_gramo: 100,
    descripcion: 'Producto de prueba.',
  };
}

async function insertarUsuario(sufijo: string, rol: Rol): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(CLAVE_INICIAL, COSTO_BCRYPT);
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO_USUARIO + sufijo, hash, rol, 'Usuario de prueba']
  );
  idsUsuarios.push(rows[0].id);
  return rows[0];
}

/** Inserta un producto activo con todos sus campos cargados. */
async function insertarProducto(sufijo: string): Promise<FilaProducto> {
  const { rows } = await db.query<FilaProducto>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
     VALUES ($1, 'espresso', 'Colombia', 'Pocillo', 18, 2500, 100, 'Producto de prueba.')
     RETURNING ${COLUMNAS}`,
    [PREFIJO_PRODUCTO + sufijo]
  );
  idsProductos.push(rows[0].id);
  return rows[0];
}

/** Abre una sesión del usuario con un token anti-CSRF propio. */
function abrirSesion({ id, username, nombre, rol }: UsuarioPrueba): SesionPrueba {
  const sid = crypto.randomUUID();
  const token = tokenNuevo();
  sesiones.set(sid, {
    usuario: { id, username, nombre, rol },
    csrfToken: token,
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  return { cookie: `sid=${sid}`, token };
}

/**
 * Envía la petición con `Host: localhost` y solo las cabeceras que indica. Si un POST devuelve
 * el id de un producto, lo registra para borrarlo al terminar.
 */
async function enviar(p: Peticion): Promise<request.Response> {
  const cliente = request(app);
  const peticion =
    p.metodo === 'post'
      ? cliente.post(p.url)
      : p.metodo === 'put'
        ? cliente.put(p.url)
        : cliente.delete(p.url);
  peticion.set('Host', HOST);
  if (p.cookie !== null) peticion.set('Cookie', p.cookie);
  if (p.token !== undefined) peticion.set('X-CSRF-Token', p.token);
  if (p.origin !== undefined) peticion.set('Origin', p.origin);
  if (p.referer !== undefined) peticion.set('Referer', p.referer);
  const res = p.cuerpo === undefined ? await peticion : await peticion.send(p.cuerpo);
  const id: unknown = res.body?.id;
  if (p.metodo === 'post' && typeof id === 'number') idsProductos.push(id);
  return res;
}

/** Status y campo `error` de la respuesta. */
function respuesta(res: request.Response): Respuesta {
  return { status: res.status, error: res.body?.error };
}

/** Todos los productos de la base, para comprobar que un rechazo no cambie nada. */
async function instantanea(): Promise<FilaProducto[]> {
  const { rows } = await db.query<FilaProducto>(`SELECT ${COLUMNAS} FROM productos ORDER BY id`);
  return rows;
}

/** Un id de producto que no existe. */
async function idInexistente(): Promise<string> {
  const { rows } = await db.query<{ id: number }>(
    'SELECT COALESCE(MAX(id), 0) + 1000 AS id FROM productos'
  );
  return String(rows[0].id);
}

/** Valor de `activo` del producto. */
async function estaActivo(id: number): Promise<boolean> {
  const { rows } = await db.query<{ activo: boolean }>(
    'SELECT activo FROM productos WHERE id = $1',
    [id]
  );
  return rows[0].activo;
}

/**
 * Envía cada caso y comprueba, todos juntos, que reciban esa respuesta y que no cambie ningún
 * producto.
 */
async function comprobarRespuestas(
  casos: Record<string, Peticion>,
  esperada: Respuesta
): Promise<void> {
  const antes = await instantanea();
  const obtenido: Record<string, Respuesta> = {};
  const esperado: Record<string, Respuesta> = {};
  for (const [caso, peticion] of Object.entries(casos)) {
    obtenido[caso] = respuesta(await enviar(peticion));
    esperado[caso] = esperada;
  }
  assert.deepEqual(obtenido, esperado);
  assert.deepEqual(await instantanea(), antes, 'la petición no tiene que cambiar ningún producto');
}

describe('Seguridad · CSRF en las rutas REST de productos del panel', () => {
  let adminA: SesionPrueba;
  let adminB: SesionPrueba;

  /** Cierra las sesiones de los usuarios de prueba y borra los usuarios y productos de prueba. */
  async function borrarDatos(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO_USUARIO) || idsUsuarios.includes(usuario.id)) {
        sesiones.delete(sid);
      }
    }
    await db.query(
      "DELETE FROM productos WHERE id = ANY($1::int[]) OR TRIM(nombre) ILIKE 'sec\\_csrf\\_prod\\_%'",
      [idsProductos]
    );
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_csrf\\_usr\\_%'");
    await db.query('DELETE FROM usuarios WHERE id = ANY($1::int[])', [idsUsuarios]);
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    adminA = abrirSesion(await insertarUsuario('admina1', 'admin'));
    adminB = abrirSesion(await insertarUsuario('adminb1', 'admin'));
  });

  after(async () => {
    await borrarDatos();
  });

  // ---------- POST /api/admin/productos ----------

  test('CA-1: POST sin token se rechaza con 403', async () => {
    await comprobarRespuestas(
      {
        'POST sin token ni Origin': {
          metodo: 'post',
          url: URL_PRODUCTOS,
          cookie: adminA.cookie,
          cuerpo: nuevoProductoRest('ca1'),
        },
      },
      TOKEN_INVALIDO
    );
  });

  test('CA-2: POST con token incorrecto se rechaza con 403', async () => {
    const casos: Record<string, Peticion> = {};
    for (const [caso, token] of Object.entries(tokensIncorrectos(adminA.token))) {
      casos[`POST, token de ${caso}`] = {
        metodo: 'post',
        url: URL_PRODUCTOS,
        cookie: adminA.cookie,
        token,
        cuerpo: nuevoProductoRest(`ca2_${caso.replace(' ', '_')}`),
      };
    }

    await comprobarRespuestas(casos, TOKEN_INVALIDO);
  });

  test('CA-3: POST con Origin ajeno se rechaza con 403', async () => {
    await comprobarRespuestas(
      {
        'POST, token válido y Origin ajeno': {
          metodo: 'post',
          url: URL_PRODUCTOS,
          cookie: adminA.cookie,
          token: adminA.token,
          origin: ORIGEN_AJENO,
          cuerpo: nuevoProductoRest('ca3'),
        },
      },
      ORIGEN_NO_PERMITIDO
    );
  });

  test('CA-4: POST con token válido y mismo origen pasa el CSRF', async () => {
    const antes = await instantanea();

    // Cuerpo inválido según la dec. 55 (precio_base 0): si pasa el CSRF, la ruta responde 400.
    const res = await enviar({
      metodo: 'post',
      url: URL_PRODUCTOS,
      cookie: adminA.cookie,
      token: adminA.token,
      origin: MISMO_ORIGEN,
      cuerpo: { ...nuevoProductoRest('ca4'), precio_base: 0 },
    });

    assert.equal(res.status, 400, `respuesta: ${res.status} ${JSON.stringify(res.body)}`);
    assert.deepEqual(await instantanea(), antes, 'la petición no tiene que cambiar ningún producto');
  });

  // ---------- PUT /api/admin/productos/:id ----------

  test('CA-5: PUT sin token se rechaza con 403', async () => {
    const producto = await insertarProducto('ca5x1');

    await comprobarRespuestas(
      {
        'PUT sin token': {
          metodo: 'put',
          url: `${URL_PRODUCTOS}/${producto.id}`,
          cookie: adminA.cookie,
          cuerpo: CAMBIO_VALIDO,
        },
      },
      TOKEN_INVALIDO
    );
  });

  test('CA-6: PUT con token incorrecto se rechaza con 403', async () => {
    const producto = await insertarProducto('ca6x1');
    const casos: Record<string, Peticion> = {};
    for (const [caso, token] of Object.entries(tokensIncorrectos(adminA.token))) {
      casos[`PUT, token de ${caso}`] = {
        metodo: 'put',
        url: `${URL_PRODUCTOS}/${producto.id}`,
        cookie: adminA.cookie,
        token,
        cuerpo: CAMBIO_VALIDO,
      };
    }

    await comprobarRespuestas(casos, TOKEN_INVALIDO);
  });

  test('CA-7: PUT con Origin ajeno se rechaza con 403', async () => {
    const producto = await insertarProducto('ca7x1');

    await comprobarRespuestas(
      {
        'PUT, token válido y Origin ajeno': {
          metodo: 'put',
          url: `${URL_PRODUCTOS}/${producto.id}`,
          cookie: adminA.cookie,
          token: adminA.token,
          origin: ORIGEN_AJENO,
          cuerpo: CAMBIO_VALIDO,
        },
      },
      ORIGEN_NO_PERMITIDO
    );
  });

  test('CA-8: PUT con token válido y mismo origen pasa el CSRF', async () => {
    await comprobarRespuestas(
      {
        'PUT a un id inexistente, token válido y mismo origen': {
          metodo: 'put',
          url: `${URL_PRODUCTOS}/${await idInexistente()}`,
          cookie: adminA.cookie,
          token: adminA.token,
          origin: MISMO_ORIGEN,
          cuerpo: CAMBIO_VALIDO,
        },
      },
      NO_ENCONTRADO
    );
  });

  // ---------- DELETE /api/admin/productos/:id ----------

  test('CA-9: DELETE sin token se rechaza con 403', async () => {
    const producto = await insertarProducto('ca9x1');

    await comprobarRespuestas(
      {
        'DELETE sin token': {
          metodo: 'delete',
          url: `${URL_PRODUCTOS}/${producto.id}`,
          cookie: adminA.cookie,
        },
      },
      TOKEN_INVALIDO
    );
    assert.equal(await estaActivo(producto.id), true, 'el producto tiene que seguir activo');
  });

  test('CA-10: DELETE con token incorrecto se rechaza con 403', async () => {
    const producto = await insertarProducto('ca10x1');
    const casos: Record<string, Peticion> = {};
    for (const [caso, token] of Object.entries(tokensIncorrectos(adminA.token))) {
      casos[`DELETE, token de ${caso}`] = {
        metodo: 'delete',
        url: `${URL_PRODUCTOS}/${producto.id}`,
        cookie: adminA.cookie,
        token,
      };
    }

    await comprobarRespuestas(casos, TOKEN_INVALIDO);
  });

  test('CA-11: DELETE con Origin ajeno se rechaza con 403', async () => {
    const producto = await insertarProducto('ca11x1');

    await comprobarRespuestas(
      {
        'DELETE, token válido y Origin ajeno': {
          metodo: 'delete',
          url: `${URL_PRODUCTOS}/${producto.id}`,
          cookie: adminA.cookie,
          token: adminA.token,
          origin: ORIGEN_AJENO,
        },
      },
      ORIGEN_NO_PERMITIDO
    );
  });

  test('CA-12: DELETE con token válido y mismo origen pasa el CSRF', async () => {
    await comprobarRespuestas(
      {
        'DELETE a un id inexistente, token válido y mismo origen': {
          metodo: 'delete',
          url: `${URL_PRODUCTOS}/${await idInexistente()}`,
          cookie: adminA.cookie,
          token: adminA.token,
          origin: MISMO_ORIGEN,
        },
      },
      NO_ENCONTRADO
    );
  });

  // ---------- casos comunes a las tres rutas ----------

  test('CA-13: Referer ajeno sin Origin se rechaza con 403', async () => {
    const producto = await insertarProducto('ca13x1');
    const url = `${URL_PRODUCTOS}/${producto.id}`;
    const comun = { cookie: adminA.cookie, token: adminA.token, referer: REFERER_AJENO };

    await comprobarRespuestas(
      {
        POST: { ...comun, metodo: 'post', url: URL_PRODUCTOS, cuerpo: nuevoProductoRest('ca13') },
        PUT: { ...comun, metodo: 'put', url, cuerpo: CAMBIO_VALIDO },
        DELETE: { ...comun, metodo: 'delete', url },
      },
      ORIGEN_NO_PERMITIDO
    );
  });

  test('CA-14: Origin ajeno sin sesión se rechaza con 403 y no con 401', async () => {
    const producto = await insertarProducto('ca14x1');
    const url = `${URL_PRODUCTOS}/${producto.id}`;
    const comun = { cookie: null, origin: ORIGEN_AJENO };

    await comprobarRespuestas(
      {
        POST: { ...comun, metodo: 'post', url: URL_PRODUCTOS, cuerpo: nuevoProductoRest('ca14') },
        PUT: { ...comun, metodo: 'put', url, cuerpo: CAMBIO_VALIDO },
        DELETE: { ...comun, metodo: 'delete', url },
      },
      ORIGEN_NO_PERMITIDO
    );
  });

  test('CA-15: el token de otra sesión se rechaza con 403', async () => {
    assert.notEqual(adminA.token, adminB.token, 'las sesiones A y B necesitan tokens distintos');
    const producto = await insertarProducto('ca15x1');
    const url = `${URL_PRODUCTOS}/${producto.id}`;
    const comun = { cookie: adminA.cookie, token: adminB.token };

    await comprobarRespuestas(
      {
        POST: { ...comun, metodo: 'post', url: URL_PRODUCTOS, cuerpo: nuevoProductoRest('ca15') },
        PUT: { ...comun, metodo: 'put', url, cuerpo: CAMBIO_VALIDO },
        DELETE: { ...comun, metodo: 'delete', url },
      },
      TOKEN_INVALIDO
    );
  });
});
