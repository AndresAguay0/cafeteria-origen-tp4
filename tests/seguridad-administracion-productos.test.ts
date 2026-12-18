import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests de seguridad de los productos (change administracion-productos): permisos, reglas de
 * datos (dec. 55), nombre repetido, entrada inválida y las mismas reglas en el REST. Los casos
 * aceptados están en tests/administracion-productos.test.ts, salvo el último paso de CA-7.
 *
 * Usan la app real y la misma base que la app. Cada test trabaja con productos y usuarios
 * propios, que se borran al terminar. Los productos se borran por id y por prefijo, sin
 * distinguir mayúsculas ni espacios. Antes de implementar, el REST puede crear un producto sin
 * el prefijo, así que se registra el id que devuelve la respuesta. Nunca se cambia un producto
 * que ya existía.
 *
 * Las sesiones se arman en el `Map` `sesiones`, con el id real de cada usuario.
 *
 * Los tests con varios casos juntan el resultado de todos y los comparan una sola vez, para que
 * el mensaje muestre todos los que fallan.
 */

/** Prefijo de los usuarios de prueba. */
const PREFIJO_USUARIO = 'sec_usr_';

/** Prefijo de los productos de prueba. */
const PREFIJO_PRODUCTO = 'sec_prod_';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

/** Valor de `_csrf` de las sesiones de prueba. */
const TOKEN_CSRF = 'token-prueba';

const CREAR_PRODUCTO = `
  mutation CrearProducto($input: NuevoProductoInput!) {
    crearProducto(input: $input) { id nombre }
  }
`;

const ACTUALIZAR_PRODUCTO = `
  mutation ActualizarProducto($id: ID!, $input: ActualizarProductoInput!) {
    actualizarProducto(id: $id, input: $input) { id nombre }
  }
`;

const ELIMINAR_PRODUCTO = `
  mutation EliminarProducto($id: ID!) {
    eliminarProducto(id: $id)
  }
`;

const SIN_SESION = [
  { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } },
];

const SIN_PERMISO = [
  { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } },
];

const ENTRADA_INVALIDA = [
  { message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } },
];

const NO_EXISTE = [{ message: 'El recurso no existe.', extensions: { code: 'NOT_FOUND' } }];

type Errores = typeof SIN_SESION;

/** Ids mal formados (CA-20). */
const IDS_MAL_FORMADOS = ['abc', '0', '-1', '1.5', '1e1', '', '2147483648'];

/** Valores de precio, gramos y variedad que no cumplen la dec. 55 (CA-5 y CA-10). */
const VALORES_INVALIDOS: Record<string, Record<string, unknown>> = {
  'precioBase 0': { precioBase: 0 },
  'precioBase -1': { precioBase: -1 },
  'precioBase 100000000': { precioBase: 100_000_000 },
  'precioPorGramo -1': { precioPorGramo: -1 },
  'precioPorGramo 100000000': { precioPorGramo: 100_000_000 },
  'gramosCafe -1': { gramosCafe: -1 },
  'variedad Kenia': { variedad: 'Kenia' },
};

/** Valores que no cumplen las reglas en el REST (CA-23), con los nombres de columna. */
const VALORES_INVALIDOS_REST: Record<string, Record<string, unknown>> = {
  'nombre vacío': { nombre: '' },
  'precio_base 0': { precio_base: 0 },
  'precio_base 2500.5': { precio_base: 2500.5 },
  'precio_por_gramo -1': { precio_por_gramo: -1 },
  'gramos -1': { gramos: -1 },
  'tipo bebida': { tipo: 'bebida' },
  'tipo EXPRESO': { tipo: 'EXPRESO' },
  'variedad Kenia': { variedad: 'Kenia' },
};

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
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

/** Lo que importa de una respuesta GraphQL rechazada: sus errores y sus datos. */
interface Resultado {
  errors: unknown;
  data: unknown;
}

interface Caso {
  cookie: string | null;
  query: string;
  variables: Record<string, unknown>;
}

const COLUMNAS =
  'id, nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo';

/** Ids de los usuarios y productos creados por los tests. */
const idsUsuarios: number[] = [];
const idsProductos: number[] = [];

/** Datos válidos para `crearProducto`, con el nombre indicado. */
function nuevoProducto(nombre: string): Record<string, unknown> {
  return {
    tipo: 'EXPRESO',
    nombre,
    tamanio: 'Pocillo',
    gramosCafe: 18,
    variedad: 'Colombia',
    precioBase: 2500,
    precioPorGramo: 100,
    descripcion: 'Producto de prueba.',
  };
}

/** Datos válidos para `POST /api/admin/productos`, con el nombre indicado. */
function nuevoProductoRest(nombre: string): Record<string, unknown> {
  return {
    nombre,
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

/** Abre una sesión del usuario y devuelve su cookie `sid=valor`. */
function abrirSesion({ id, username, nombre, rol }: UsuarioPrueba): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id, username, nombre, rol },
    csrfToken: TOKEN_CSRF,
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  return `sid=${sid}`;
}

/** Ejecuta una operación, con la cookie indicada o sin sesión si es `null`. */
async function ejecutar(
  cookie: string | null,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<request.Response> {
  const peticion = request(app).post('/graphql');
  if (cookie !== null) peticion.set('Cookie', cookie);
  return peticion.send({ query, variables });
}

/** Errores y datos de la respuesta. Sin datos, `data` es `null`. */
function resultado(res: request.Response): Resultado {
  return { errors: res.body.errors, data: res.body.data ?? null };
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

/**
 * Ejecuta cada caso y comprueba, todos juntos, que se rechacen con esos errores y sin datos, y
 * que no cambie ningún producto.
 */
async function comprobarRechazos(casos: Record<string, Caso>, errores: Errores): Promise<void> {
  const antes = await instantanea();
  const obtenido: Record<string, Resultado> = {};
  const esperado: Record<string, Resultado> = {};
  for (const [caso, { cookie, query, variables }] of Object.entries(casos)) {
    obtenido[caso] = resultado(await ejecutar(cookie, query, variables));
    esperado[caso] = { errors: errores, data: null };
  }
  assert.deepEqual(obtenido, esperado);
  assert.deepEqual(await instantanea(), antes, 'un rechazo no tiene que cambiar ningún producto');
}

/** Casos de las tres mutaciones, con datos válidos e inválidos, para los tests de permisos. */
function casosDePermisos(
  cookie: string | null,
  etiqueta: string,
  producto: FilaProducto
): Record<string, Caso> {
  const id = String(producto.id);
  return {
    [`${etiqueta}crearProducto, datos válidos`]: {
      cookie,
      query: CREAR_PRODUCTO,
      variables: { input: nuevoProducto(`${PREFIJO_PRODUCTO}permiso_nuevo1`) },
    },
    [`${etiqueta}crearProducto, datos inválidos`]: {
      cookie,
      query: CREAR_PRODUCTO,
      variables: { input: { ...nuevoProducto(''), precioBase: 0 } },
    },
    [`${etiqueta}actualizarProducto, datos válidos`]: {
      cookie,
      query: ACTUALIZAR_PRODUCTO,
      variables: { id, input: { precioBase: 3000 } },
    },
    [`${etiqueta}actualizarProducto, datos inválidos`]: {
      cookie,
      query: ACTUALIZAR_PRODUCTO,
      variables: { id, input: { nombre: '', precioBase: 0 } },
    },
    [`${etiqueta}eliminarProducto, datos válidos`]: {
      cookie,
      query: ELIMINAR_PRODUCTO,
      variables: { id },
    },
    [`${etiqueta}eliminarProducto, datos inválidos`]: {
      cookie,
      query: ELIMINAR_PRODUCTO,
      variables: { id: 'abc' },
    },
  };
}

/**
 * Envía una petición REST de administración con la sesión y el token anti-CSRF de prueba. Si la
 * respuesta trae el id de un producto, lo registra para borrarlo al terminar: antes de
 * implementar, un `POST` inválido puede crear un producto.
 */
async function enviarRest(
  metodo: 'post' | 'put',
  cookie: string,
  url: string,
  cuerpo: Record<string, unknown>
): Promise<request.Response> {
  const peticion = metodo === 'post' ? request(app).post(url) : request(app).put(url);
  const res = await peticion.set('Cookie', cookie).send({ ...cuerpo, _csrf: TOKEN_CSRF });
  const id: unknown = res.body?.id;
  if (typeof id === 'number') idsProductos.push(id);
  return res;
}

describe('Seguridad · Productos', () => {
  let cookieAdmin: string;

  /** Cierra las sesiones de los usuarios de prueba y borra los usuarios y productos de prueba. */
  async function borrarDatos(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO_USUARIO) || idsUsuarios.includes(usuario.id)) {
        sesiones.delete(sid);
      }
    }
    await db.query(
      "DELETE FROM productos WHERE id = ANY($1::int[]) OR TRIM(nombre) ILIKE 'sec\\_prod\\_%'",
      [idsProductos]
    );
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_usr\\_%'");
    await db.query('DELETE FROM usuarios WHERE id = ANY($1::int[])', [idsUsuarios]);
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    cookieAdmin = abrirSesion(await insertarUsuario('padmin1', 'admin'));
  });

  after(async () => {
    await borrarDatos();
  });

  // ---------- permisos ----------

  test('CA-1: rechaza las tres mutaciones sin sesión con UNAUTHENTICATED', async () => {
    const producto = await insertarProducto('ca1x1');

    await comprobarRechazos(casosDePermisos(null, '', producto), SIN_SESION);
  });

  test('CA-2: rechaza las tres mutaciones con otro rol con FORBIDDEN', async () => {
    const producto = await insertarProducto('ca2x1');
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    let casos: Record<string, Caso> = {};

    for (const rol of roles) {
      const cookie = abrirSesion(await insertarUsuario(`pca2${rol}1`, rol));
      casos = { ...casos, ...casosDePermisos(cookie, `${rol}, `, producto) };
    }

    await comprobarRechazos(casos, SIN_PERMISO);
  });

  // ---------- reglas de datos en crearProducto ----------

  test('CA-5: crearProducto rechaza datos que no cumplen las reglas con BAD_USER_INPUT', async () => {
    const nombre = `${PREFIJO_PRODUCTO}ca5nuevo1`;
    const casos: Record<string, Caso> = {
      'nombre vacío': {
        cookie: cookieAdmin,
        query: CREAR_PRODUCTO,
        variables: { input: nuevoProducto('') },
      },
      'nombre solo con espacios': {
        cookie: cookieAdmin,
        query: CREAR_PRODUCTO,
        variables: { input: nuevoProducto('   ') },
      },
    };
    for (const [caso, valor] of Object.entries(VALORES_INVALIDOS)) {
      casos[caso] = {
        cookie: cookieAdmin,
        query: CREAR_PRODUCTO,
        variables: { input: { ...nuevoProducto(nombre), ...valor } },
      };
    }

    await comprobarRechazos(casos, ENTRADA_INVALIDA);
  });

  test('CA-6: crearProducto rechaza un nombre repetido con BAD_USER_INPUT', async () => {
    const existente = await insertarProducto('ca6x1');

    await comprobarRechazos(
      {
        'nombre exacto': {
          cookie: cookieAdmin,
          query: CREAR_PRODUCTO,
          variables: { input: nuevoProducto(existente.nombre) },
        },
        'nombre con espacios en los extremos': {
          cookie: cookieAdmin,
          query: CREAR_PRODUCTO,
          variables: { input: nuevoProducto(`  ${existente.nombre}  `) },
        },
      },
      ENTRADA_INVALIDA
    );
  });

  test('CA-7: el nombre repetido se compara sin distinguir mayúsculas', async () => {
    const primero = await insertarProducto('ca7x1');
    const segundo = await insertarProducto('ca7x2');
    const enMayusculas = primero.nombre.toUpperCase();

    await comprobarRechazos(
      {
        'crearProducto con otras mayúsculas': {
          cookie: cookieAdmin,
          query: CREAR_PRODUCTO,
          variables: { input: nuevoProducto(enMayusculas) },
        },
        'actualizarProducto de otro con otras mayúsculas': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_PRODUCTO,
          variables: { id: String(segundo.id), input: { nombre: enMayusculas } },
        },
      },
      ENTRADA_INVALIDA
    );

    // El propio producto no cuenta como repetido: puede cambiar solo sus mayúsculas.
    const res = await ejecutar(cookieAdmin, ACTUALIZAR_PRODUCTO, {
      id: String(primero.id),
      input: { nombre: enMayusculas },
    });
    assert.equal(res.body.errors, undefined, `errores: ${JSON.stringify(res.body.errors)}`);
    const { rows } = await db.query<{ nombre: string }>(
      'SELECT nombre FROM productos WHERE id = $1',
      [primero.id]
    );
    assert.equal(rows[0].nombre, enMayusculas);
  });

  // ---------- entrada de actualizarProducto ----------

  test('CA-9: actualizarProducto rechaza un nombre vacío o null con BAD_USER_INPUT', async () => {
    const producto = await insertarProducto('ca9x1');
    const id = String(producto.id);
    const casos: Record<string, Caso> = {};
    for (const [caso, nombre] of Object.entries({
      'nombre vacío': '',
      'nombre solo con espacios': '   ',
      'nombre null': null,
    })) {
      casos[caso] = {
        cookie: cookieAdmin,
        query: ACTUALIZAR_PRODUCTO,
        variables: { id, input: { nombre, precioBase: 3000 } },
      };
    }

    await comprobarRechazos(casos, ENTRADA_INVALIDA);
  });

  test('CA-10: actualizarProducto rechaza precios, gramos y variedad fuera de regla con BAD_USER_INPUT', async () => {
    const producto = await insertarProducto('ca10x1');
    const id = String(producto.id);
    const casos: Record<string, Caso> = {};
    for (const [caso, valor] of Object.entries(VALORES_INVALIDOS)) {
      casos[caso] = {
        cookie: cookieAdmin,
        query: ACTUALIZAR_PRODUCTO,
        variables: { id, input: valor },
      };
    }

    await comprobarRechazos(casos, ENTRADA_INVALIDA);
  });

  test('CA-11: actualizarProducto rechaza null en los campos obligatorios con BAD_USER_INPUT', async () => {
    const producto = await insertarProducto('ca11x1');
    const id = String(producto.id);
    const casos: Record<string, Caso> = {};
    for (const campo of ['tipo', 'precioBase', 'precioPorGramo', 'activo']) {
      casos[`${campo} null`] = {
        cookie: cookieAdmin,
        query: ACTUALIZAR_PRODUCTO,
        variables: { id, input: { [campo]: null } },
      };
    }

    await comprobarRechazos(casos, ENTRADA_INVALIDA);
  });

  test('CA-13: actualizarProducto rechaza un nombre repetido con BAD_USER_INPUT', async () => {
    const uno = await insertarProducto('ca13x1');
    const otro = await insertarProducto('ca13x2');

    await comprobarRechazos(
      {
        'nombre exacto de otro': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_PRODUCTO,
          variables: { id: String(uno.id), input: { nombre: otro.nombre } },
        },
      },
      ENTRADA_INVALIDA
    );
  });

  test('CA-14: actualizarProducto rechaza un input vacío con BAD_USER_INPUT', async () => {
    const producto = await insertarProducto('ca14x1');

    await comprobarRechazos(
      {
        'input vacío': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_PRODUCTO,
          variables: { id: String(producto.id), input: {} },
        },
      },
      ENTRADA_INVALIDA
    );
  });

  test('CA-15: actualizarProducto rechaza un producto inexistente con NOT_FOUND', async () => {
    await comprobarRechazos(
      {
        'id inexistente': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_PRODUCTO,
          variables: { id: await idInexistente(), input: { precioBase: 3000 } },
        },
      },
      NO_EXISTE
    );
  });

  // ---------- eliminarProducto e ids ----------

  test('CA-19: eliminarProducto rechaza un producto inexistente con NOT_FOUND', async () => {
    await comprobarRechazos(
      {
        'id inexistente': {
          cookie: cookieAdmin,
          query: ELIMINAR_PRODUCTO,
          variables: { id: await idInexistente() },
        },
      },
      NO_EXISTE
    );
  });

  test('CA-20: rechaza un id mal formado con BAD_USER_INPUT', async () => {
    const casos: Record<string, Caso> = {};
    for (const id of IDS_MAL_FORMADOS) {
      casos[`actualizarProducto, id ${JSON.stringify(id)}`] = {
        cookie: cookieAdmin,
        query: ACTUALIZAR_PRODUCTO,
        variables: { id, input: { precioBase: 3000 } },
      };
      casos[`eliminarProducto, id ${JSON.stringify(id)}`] = {
        cookie: cookieAdmin,
        query: ELIMINAR_PRODUCTO,
        variables: { id },
      };
    }

    await comprobarRechazos(casos, ENTRADA_INVALIDA);
  });

  // ---------- REST ----------

  test('CA-23: POST y PUT de /api/admin/productos rechazan datos fuera de regla con 400', async () => {
    const existente = await insertarProducto('ca23x1');
    const urlPut = `/api/admin/productos/${existente.id}`;
    const antes = await instantanea();

    const estados: Record<string, number> = {};
    const esperado: Record<string, number> = {};
    let i = 0;
    for (const [caso, valor] of Object.entries(VALORES_INVALIDOS_REST)) {
      // Un nombre distinto por caso: si hoy un caso crea el producto, el siguiente no recibe 409.
      i += 1;
      const cuerpoPost = { ...nuevoProductoRest(`${PREFIJO_PRODUCTO}ca23_${i}`), ...valor };
      estados[`POST, ${caso}`] = (
        await enviarRest('post', cookieAdmin, '/api/admin/productos', cuerpoPost)
      ).status;
      estados[`PUT, ${caso}`] = (await enviarRest('put', cookieAdmin, urlPut, valor)).status;
      esperado[`POST, ${caso}`] = 400;
      esperado[`PUT, ${caso}`] = 400;
    }
    estados['PUT, cuerpo sin campos'] = (await enviarRest('put', cookieAdmin, urlPut, {})).status;
    esperado['PUT, cuerpo sin campos'] = 400;

    assert.deepEqual(estados, esperado);
    assert.deepEqual(await instantanea(), antes, 'un rechazo no tiene que cambiar ningún producto');
  });

  test('CA-24: POST y PUT de /api/admin/productos rechazan un nombre repetido con 409', async () => {
    const primero = await insertarProducto('ca24x1');
    const segundo = await insertarProducto('ca24x2');
    const enMayusculas = primero.nombre.toUpperCase();
    const antes = await instantanea();

    const estados = {
      'POST, nombre exacto': (
        await enviarRest('post', cookieAdmin, '/api/admin/productos', nuevoProductoRest(primero.nombre))
      ).status,
      'POST, otras mayúsculas': (
        await enviarRest('post', cookieAdmin, '/api/admin/productos', nuevoProductoRest(enMayusculas))
      ).status,
      'PUT, otras mayúsculas': (
        await enviarRest('put', cookieAdmin, `/api/admin/productos/${segundo.id}`, {
          nombre: enMayusculas,
        })
      ).status,
    };

    assert.deepEqual(estados, {
      'POST, nombre exacto': 409,
      'POST, otras mayúsculas': 409,
      'PUT, otras mayúsculas': 409,
    });
    assert.deepEqual(await instantanea(), antes, 'un rechazo no tiene que cambiar ningún producto');
  });
});
