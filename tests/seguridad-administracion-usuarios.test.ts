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
 * Tests de seguridad de los usuarios (change administracion-usuarios): permisos, regla de
 * contraseña, entrada inválida, rechazos que no cierran sesiones y la misma regla en el REST.
 * Los casos aceptados están en tests/administracion-usuarios.test.ts.
 *
 * Usan la app real y la misma base que la app. Cada test trabaja con usuarios propios, que se
 * borran al terminar, por prefijo y por id: antes de implementar, el REST puede renombrar un
 * usuario de prueba. Nunca se cambia un usuario que ya existía.
 *
 * Las sesiones se arman en el `Map` `sesiones`, con el id real de cada usuario. Ningún test
 * hace un login fallido, porque sumaría un intento al límite compartido (dec. 35).
 *
 * Los tests con varios casos juntan el resultado de todos y los comparan una sola vez, para que
 * el mensaje muestre todos los que fallan.
 */

/** Prefijo de los usuarios de prueba. */
const PREFIJO = 'sec_usr_';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Contraseña nueva que cumple la regla. */
const CLAVE_VALIDA = 'Valida2026x';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

/** Valor de `_csrf` de las sesiones de prueba. */
const TOKEN_CSRF = 'token-prueba';

const YO = '{ yo { id } }';

const CAMBIAR_MI_CONTRASENA = `
  mutation CambiarMiContrasena($nueva: String!) {
    cambiarMiContrasena(nueva: $nueva) { id usuario nombre rol }
  }
`;

const ACTUALIZAR_USUARIO = `
  mutation ActualizarUsuario($id: ID!, $input: ActualizarUsuarioInput!) {
    actualizarUsuario(id: $id, input: $input) { id usuario nombre rol }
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

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

/** Fila completa de un usuario, para comprobar que un rechazo no cambie nada. */
interface FilaUsuario {
  id: number;
  username: string;
  nombre: string | null;
  rol: string;
  password: string;
}

/** Lo que importa de una respuesta GraphQL rechazada: sus errores y sus datos. */
interface Resultado {
  errors: unknown;
  data: unknown;
}

/** Ids de los usuarios creados por los tests, por si alguno pierde el prefijo. */
const idsCreados: number[] = [];

/**
 * Contraseñas que no cumplen la regla (CA-6), para un usuario con ese nombre de usuario.
 * El nombre de usuario de prueba tiene letras y dígitos, así que en mayúsculas solo falla
 * por ser igual al usuario.
 */
function clavesInvalidas(username: string): Record<string, string> {
  return {
    vacía: '',
    '7 bytes': 'abcde12',
    '73 bytes con 38 caracteres': `a1${'ñ'.repeat(35)}b`,
    'solo letras': 'soloLetras',
    'solo dígitos': '1234567890',
    'igual al usuario con otras mayúsculas': username.toUpperCase(),
    'igual a la actual': CLAVE_INICIAL,
  };
}

async function insertarUsuario(sufijo: string, rol: Rol): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(CLAVE_INICIAL, COSTO_BCRYPT);
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO + sufijo, hash, rol, 'Usuario de prueba']
  );
  idsCreados.push(rows[0].id);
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

/** Todos los usuarios de la base, con su hash, para comprobar que un rechazo no cambie nada. */
async function instantanea(): Promise<FilaUsuario[]> {
  const { rows } = await db.query<FilaUsuario>(
    'SELECT id, username, nombre, rol, password FROM usuarios ORDER BY id'
  );
  return rows;
}

/** Indica si la cookie sigue teniendo sesión, según `yo`. */
async function sesionActiva(cookie: string): Promise<boolean> {
  const res = await ejecutar(cookie, YO);
  return res.body.data?.yo != null;
}

/** Estado de cada sesión, por nombre, para compararlas todas juntas. */
async function estadoSesiones(cookies: Record<string, string>): Promise<Record<string, boolean>> {
  const estado: Record<string, boolean> = {};
  for (const [nombre, cookie] of Object.entries(cookies)) {
    estado[nombre] = await sesionActiva(cookie);
  }
  return estado;
}

/** Las mismas sesiones, todas activas. */
function todasActivas(cookies: Record<string, string>): Record<string, boolean> {
  return Object.fromEntries(Object.keys(cookies).map((nombre) => [nombre, true]));
}

/**
 * Ejecuta cada caso y comprueba, todos juntos, que se rechacen con esos errores y sin datos,
 * que no cambie ningún usuario y que las sesiones indicadas sigan activas.
 */
async function comprobarRechazos(
  casos: Record<string, { cookie: string | null; query: string; variables: Record<string, unknown> }>,
  errores: Errores | ((caso: string) => Errores),
  sesionesQueSiguen: Record<string, string> = {}
): Promise<void> {
  const antes = await instantanea();
  const obtenido: Record<string, Resultado> = {};
  const esperado: Record<string, Resultado> = {};
  for (const [caso, { cookie, query, variables }] of Object.entries(casos)) {
    obtenido[caso] = resultado(await ejecutar(cookie, query, variables));
    esperado[caso] = { errors: typeof errores === 'function' ? errores(caso) : errores, data: null };
  }
  assert.deepEqual(obtenido, esperado);
  assert.deepEqual(await instantanea(), antes, 'un rechazo no tiene que cambiar ningún usuario');
  assert.deepEqual(
    await estadoSesiones(sesionesQueSiguen),
    todasActivas(sesionesQueSiguen),
    'un rechazo no tiene que cerrar sesiones'
  );
}

/** Ejecuta una ruta REST de administración con la sesión y el token anti-CSRF de prueba. */
function rest(cookie: string): {
  post: (url: string, cuerpo: Record<string, unknown>) => Promise<request.Response>;
  put: (url: string, cuerpo: Record<string, unknown>) => Promise<request.Response>;
} {
  return {
    post: (url, cuerpo) =>
      request(app)
        .post(url)
        .set('Cookie', cookie)
        .send({ ...cuerpo, _csrf: TOKEN_CSRF }),
    put: (url, cuerpo) =>
      request(app)
        .put(url)
        .set('Cookie', cookie)
        .send({ ...cuerpo, _csrf: TOKEN_CSRF }),
  };
}

describe('Seguridad · Usuarios', () => {
  let admin: UsuarioPrueba;
  let cookieAdmin: string;

  /** Cierra las sesiones de los usuarios de prueba y los borra, por prefijo y por id. */
  async function borrarDatos(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO) || idsCreados.includes(usuario.id)) {
        sesiones.delete(sid);
      }
    }
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_usr\\_%'");
    await db.query('DELETE FROM usuarios WHERE id = ANY($1::int[])', [idsCreados]);
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    admin = await insertarUsuario('admin1', 'admin');
    cookieAdmin = abrirSesion(admin);
  });

  after(async () => {
    await borrarDatos();
  });

  // ---------- permisos ----------

  test('CA-1: rechaza cambiarMiContrasena sin sesión con UNAUTHENTICATED', async () => {
    await comprobarRechazos(
      {
        'contraseña válida': {
          cookie: null,
          query: CAMBIAR_MI_CONTRASENA,
          variables: { nueva: CLAVE_VALIDA },
        },
        'contraseña inválida': { cookie: null, query: CAMBIAR_MI_CONTRASENA, variables: { nueva: 'corta' } },
      },
      SIN_SESION
    );
  });

  test('CA-2: rechaza actualizarUsuario sin sesión con UNAUTHENTICATED', async () => {
    const otro = await insertarUsuario('ca2x1', 'cliente');
    const id = String(otro.id);

    await comprobarRechazos(
      {
        'datos válidos': {
          cookie: null,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { nombre: 'Nombre nuevo', contrasena: CLAVE_VALIDA } },
        },
        'datos inválidos': {
          cookie: null,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { usuario: '', contrasena: 'corta' } },
        },
      },
      SIN_SESION
    );
  });

  test('CA-3: rechaza actualizarUsuario con otro rol con FORBIDDEN', async () => {
    const otro = await insertarUsuario('ca3x1', 'cliente');
    const cookieOtro = abrirSesion(otro);
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    const casos: Parameters<typeof comprobarRechazos>[0] = {};
    const sesionesQueSiguen: Record<string, string> = { otro: cookieOtro };

    for (const rol of roles) {
      const usuario = await insertarUsuario(`ca3${rol}1`, rol);
      const cookie = abrirSesion(usuario);
      sesionesQueSiguen[rol] = cookie;
      for (const [destino, id] of [
        ['otro usuario', otro.id],
        ['sí mismo', usuario.id],
      ] as const) {
        casos[`${rol}, ${destino}, datos válidos`] = {
          cookie,
          query: ACTUALIZAR_USUARIO,
          variables: { id: String(id), input: { nombre: 'Nombre nuevo', contrasena: CLAVE_VALIDA } },
        };
        casos[`${rol}, ${destino}, datos inválidos`] = {
          cookie,
          query: ACTUALIZAR_USUARIO,
          variables: { id: String(id), input: { usuario: '', contrasena: 'corta' } },
        };
      }
    }

    await comprobarRechazos(casos, SIN_PERMISO, sesionesQueSiguen);
  });

  // ---------- regla de contraseña ----------

  test('CA-6: cambiarMiContrasena rechaza una contraseña que no cumple la regla con BAD_USER_INPUT', async () => {
    const usuario = await insertarUsuario('ca6x1', 'cliente');
    const cookie = abrirSesion(usuario);
    const casos = Object.fromEntries(
      Object.entries(clavesInvalidas(usuario.username)).map(([caso, nueva]) => [
        caso,
        { cookie, query: CAMBIAR_MI_CONTRASENA, variables: { nueva } },
      ])
    );

    await comprobarRechazos(casos, ENTRADA_INVALIDA, { usuario: cookie });
  });

  test('CA-12: actualizarUsuario rechaza una contraseña que no cumple la regla con BAD_USER_INPUT', async () => {
    const otro = await insertarUsuario('ca12x1', 'cliente');
    const cookieOtro = abrirSesion(otro);
    const id = String(otro.id);
    const casos: Parameters<typeof comprobarRechazos>[0] = {};

    for (const [caso, contrasena] of Object.entries(clavesInvalidas(otro.username))) {
      casos[caso] = {
        cookie: cookieAdmin,
        query: ACTUALIZAR_USUARIO,
        variables: { id, input: { nombre: 'Nombre nuevo', contrasena } },
      };
    }
    // La contraseña se compara con el usuario que queda guardado: el nuevo.
    const usuarioNuevo = `${PREFIJO}ca12nuevo1`;
    casos['igual al usuario nuevo del mismo input'] = {
      cookie: cookieAdmin,
      query: ACTUALIZAR_USUARIO,
      variables: {
        id,
        input: { usuario: usuarioNuevo, nombre: 'Nombre nuevo', contrasena: usuarioNuevo.toUpperCase() },
      },
    };

    await comprobarRechazos(casos, ENTRADA_INVALIDA, { otro: cookieOtro, admin: cookieAdmin });
  });

  // ---------- entrada de actualizarUsuario ----------

  // Pasa antes de implementar: el esquema ya rechaza `rol` en el input (tasks, excepción).
  test('CA-14: actualizarUsuario no acepta el rol', async () => {
    const otro = await insertarUsuario('ca14x1', 'cliente');
    const id = String(otro.id);

    await comprobarRechazos(
      {
        'rol en la consulta': {
          cookie: cookieAdmin,
          query: `mutation { actualizarUsuario(id: "${id}", input: { nombre: "Nombre nuevo", rol: ADMIN }) { id rol } }`,
          variables: {},
        },
        'rol en una variable': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { nombre: 'Nombre nuevo', rol: 'ADMIN' } },
        },
      },
      ENTRADA_INVALIDA
    );
    const { rows } = await db.query<{ rol: string }>('SELECT rol FROM usuarios WHERE id = $1', [
      otro.id,
    ]);
    assert.equal(rows[0].rol, 'cliente');
  });

  test('CA-15: actualizarUsuario rechaza un usuario inexistente con NOT_FOUND', async () => {
    const otro = await insertarUsuario('ca15x1', 'cliente');
    const cookieOtro = abrirSesion(otro);
    const { rows } = await db.query<{ id: number }>(
      'SELECT COALESCE(MAX(id), 0) + 1000 AS id FROM usuarios'
    );

    await comprobarRechazos(
      {
        'id inexistente': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id: String(rows[0].id), input: { nombre: 'Nombre nuevo' } },
        },
      },
      NO_EXISTE,
      { otro: cookieOtro, admin: cookieAdmin }
    );
  });

  test('CA-16: actualizarUsuario rechaza un id mal formado con BAD_USER_INPUT', async () => {
    const ids = ['abc', '0', '-1', '1.5', '1e1', '', '2147483648'];
    const casos = Object.fromEntries(
      ids.map((id) => [
        `id ${JSON.stringify(id)}`,
        { cookie: cookieAdmin, query: ACTUALIZAR_USUARIO, variables: { id, input: { nombre: 'Nombre nuevo' } } },
      ])
    );

    await comprobarRechazos(casos, ENTRADA_INVALIDA);
  });

  test('CA-17: actualizarUsuario rechaza un input vacío con BAD_USER_INPUT', async () => {
    const otro = await insertarUsuario('ca17x1', 'cliente');

    await comprobarRechazos(
      {
        'input vacío': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id: String(otro.id), input: {} },
        },
      },
      ENTRADA_INVALIDA
    );
  });

  test('CA-18: actualizarUsuario rechaza un usuario null o vacío con BAD_USER_INPUT', async () => {
    const otro = await insertarUsuario('ca18x1', 'cliente');
    const id = String(otro.id);

    await comprobarRechazos(
      {
        'usuario null': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { usuario: null } },
        },
        'usuario vacío': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { usuario: '' } },
        },
      },
      ENTRADA_INVALIDA
    );
  });

  test('CA-19: actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT', async () => {
    const uno = await insertarUsuario('ca19x1', 'cliente');
    const otro = await insertarUsuario('ca19x2', 'cliente');

    await comprobarRechazos(
      {
        'usuario de otro': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id: String(uno.id), input: { usuario: otro.username } },
        },
      },
      ENTRADA_INVALIDA
    );
  });

  // ---------- sesiones ----------

  test('CA-21: una operación rechazada no cierra sesiones', async () => {
    const usuario = await insertarUsuario('ca21x1', 'cliente');
    const otro = await insertarUsuario('ca21x2', 'cliente');
    const cookie = abrirSesion(usuario);
    const id = String(usuario.id);
    const { rows } = await db.query<{ id: number }>(
      'SELECT COALESCE(MAX(id), 0) + 1000 AS id FROM usuarios'
    );

    await comprobarRechazos(
      {
        'cambiarMiContrasena inválida': {
          cookie,
          query: CAMBIAR_MI_CONTRASENA,
          variables: { nueva: 'corta' },
        },
        'actualizarUsuario con contraseña inválida': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { contrasena: 'corta' } },
        },
        'actualizarUsuario con usuario repetido': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: { usuario: otro.username } },
        },
        'actualizarUsuario con input vacío': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id, input: {} },
        },
        'actualizarUsuario con id inexistente': {
          cookie: cookieAdmin,
          query: ACTUALIZAR_USUARIO,
          variables: { id: String(rows[0].id), input: { nombre: 'Nombre nuevo' } },
        },
      },
      (caso) => (caso.endsWith('id inexistente') ? NO_EXISTE : ENTRADA_INVALIDA),
      { usuario: cookie, admin: cookieAdmin }
    );
  });

  // ---------- REST ----------

  test('CA-22: POST /api/admin/cambiar-contrasena aplica la regla y cierra las sesiones', async () => {
    const usuario = await insertarUsuario('ca22x1', 'admin');
    const cookies = { primera: abrirSesion(usuario), segunda: abrirSesion(usuario) };
    const { post } = rest(cookies.primera);
    const leerHash = async (): Promise<string> => {
      const { rows } = await db.query<{ password: string }>(
        'SELECT password FROM usuarios WHERE id = $1',
        [usuario.id]
      );
      return rows[0].password;
    };
    const hashAnterior = await leerHash();

    const estados: Record<string, number> = {};
    for (const [caso, nueva] of Object.entries({
      '7 bytes': 'abcde12',
      'solo letras': 'soloLetras',
      'igual a la actual': CLAVE_INICIAL,
    })) {
      estados[caso] = (await post('/api/admin/cambiar-contrasena', { nueva })).status;
    }
    assert.deepEqual(estados, { '7 bytes': 400, 'solo letras': 400, 'igual a la actual': 400 });
    assert.equal(await leerHash(), hashAnterior, 'un rechazo no tiene que cambiar la contraseña');
    assert.deepEqual(await estadoSesiones(cookies), todasActivas(cookies));

    const aceptada = await post('/api/admin/cambiar-contrasena', { nueva: CLAVE_VALIDA });

    assert.equal(aceptada.status, 200);
    assert.deepEqual(await estadoSesiones(cookies), { primera: false, segunda: false });
  });

  test('CA-23: PUT /api/admin/usuarios/:id aplica las reglas y cierra las sesiones', async () => {
    const otro = await insertarUsuario('ca23x1', 'cliente');
    const tercero = await insertarUsuario('ca23x2', 'cliente');
    const cookieOtro = abrirSesion(otro);
    const { put } = rest(cookieAdmin);
    const url = `/api/admin/usuarios/${otro.id}`;
    const antes = await instantanea();

    const estados: Record<string, number> = {};
    for (const [caso, cuerpo] of Object.entries({
      'password inválido': { password: 'abcde12' },
      'username repetido': { username: tercero.username },
      'username vacío': { username: '' },
      'cuerpo sin cambios': {},
    })) {
      estados[caso] = (await put(url, cuerpo)).status;
    }
    assert.deepEqual(estados, {
      'password inválido': 400,
      'username repetido': 400,
      'username vacío': 400,
      'cuerpo sin cambios': 400,
    });
    assert.deepEqual(await instantanea(), antes, 'un rechazo no tiene que cambiar ningún usuario');
    assert.equal(await sesionActiva(cookieOtro), true, 'un rechazo no tiene que cerrar sesiones');

    const aceptado = await put(url, { nombre: 'Nombre nuevo' });

    assert.equal(aceptado.status, 200);
    assert.deepEqual(await estadoSesiones({ otro: cookieOtro, admin: cookieAdmin }), {
      otro: false,
      admin: true,
    });
  });
});
