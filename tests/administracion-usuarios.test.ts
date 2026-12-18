import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { agente, login, prepararBase } from './helpers';

/**
 * Tests funcionales de los usuarios por GraphQL (change administracion-usuarios): cambio de la
 * contraseña propia, edición de usuarios y cierre de sesiones. Los rechazos están en
 * tests/seguridad-administracion-usuarios.test.ts.
 *
 * Usan la app real y la misma base que la app. Cada test trabaja con usuarios propios, que se
 * borran al terminar, por prefijo y por id. Nunca se cambia un usuario que ya existía.
 *
 * Las sesiones se arman en el `Map` `sesiones`, con el id real de cada usuario. La contraseña
 * nueva se comprueba con un login exitoso; la anterior, comparando el hash guardado, porque un
 * login fallido sumaría un intento al límite compartido (dec. 35).
 */

/** Prefijo de los usuarios de prueba. */
const PREFIJO = 'sec_usr_';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

/** Comienzo de cualquier hash de bcrypt. */
const HASH_BCRYPT = /\$2[aby]\$\d{2}\$/;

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

const ENTRADA_INVALIDA = [
  { message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } },
];

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

/** Ids de los usuarios creados por los tests, por si alguno cambia de nombre de usuario. */
const idsCreados: number[] = [];

async function insertarUsuario(
  sufijo: string,
  rol: Rol,
  nombre: string | null = 'Usuario de prueba'
): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(CLAVE_INICIAL, COSTO_BCRYPT);
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO + sufijo, hash, rol, nombre]
  );
  idsCreados.push(rows[0].id);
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
  return `sid=${sid}`;
}

/** Ejecuta una operación con la cookie indicada. */
async function ejecutar(
  cookie: string,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<request.Response> {
  return request(app).post('/graphql').set('Cookie', cookie).send({ query, variables });
}

/** Ejecuta una operación y comprueba que no tenga errores. */
async function ejecutarSinErrores(
  cookie: string,
  query: string,
  variables: Record<string, unknown>
): Promise<request.Response> {
  const res = await ejecutar(cookie, query, variables);
  assert.equal(res.body.errors, undefined, `errores: ${JSON.stringify(res.body.errors)}`);
  return res;
}

/** Fila guardada del usuario, con su hash. */
async function leerUsuario(
  id: number
): Promise<{ username: string; nombre: string | null; rol: string; password: string }> {
  const { rows } = await db.query<{
    username: string;
    nombre: string | null;
    rol: string;
    password: string;
  }>('SELECT username, nombre, rol, password FROM usuarios WHERE id = $1', [id]);
  return rows[0];
}

/** Indica si la contraseña coincide con el hash guardado, sin pasar por el login. */
async function claveGuardada(id: number, clave: string): Promise<boolean> {
  const { password } = await leerUsuario(id);
  return bcrypt.compare(clave, password);
}

/** Inicia sesión por REST. Solo se usa cuando se espera que funcione (dec. 35). */
async function puedeEntrar(username: string, clave: string): Promise<boolean> {
  const res = await login(agente(), username, clave);
  return res.status === 200;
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

describe('Usuarios', () => {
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

  // ---------- cambiarMiContrasena ----------

  test('CA-4: cambiarMiContrasena cambia solo la contraseña propia con cualquier rol', async () => {
    const otro = await insertarUsuario('ca4otro1', 'cliente');
    const hashOtro = (await leerUsuario(otro.id)).password;
    const roles: Rol[] = ['cliente', 'mozo', 'barista', 'admin'];
    const nueva = 'Nueva2026x';

    for (const rol of roles) {
      const usuario = await insertarUsuario(`ca4${rol}1`, rol);

      await ejecutarSinErrores(abrirSesion(usuario), CAMBIAR_MI_CONTRASENA, { nueva });

      assert.equal(await puedeEntrar(usuario.username, nueva), true, `${rol}: con la nueva`);
      assert.equal(await claveGuardada(usuario.id, CLAVE_INICIAL), false, `${rol}: la anterior`);
    }
    assert.equal((await leerUsuario(otro.id)).password, hashOtro, 'el otro usuario no cambia');
  });

  test('CA-5: cambiarMiContrasena devuelve el usuario de la sesión', async () => {
    const usuario = await insertarUsuario('ca5x1', 'mozo', 'Mozo de prueba');
    const nueva = 'Devuelta2026';

    const res = await ejecutarSinErrores(abrirSesion(usuario), CAMBIAR_MI_CONTRASENA, { nueva });

    assert.deepEqual(res.body.data.cambiarMiContrasena, {
      id: String(usuario.id),
      usuario: usuario.username,
      nombre: 'Mozo de prueba',
      rol: 'MOZO',
    });
    assert.doesNotMatch(res.text, HASH_BCRYPT);
    assert.ok(!res.text.includes(nueva), 'la respuesta no tiene que traer la contraseña');
  });

  test('CA-7: acepta los extremos de la regla', async () => {
    const usuario = await insertarUsuario('ca7x1', 'cliente');
    const ocho = 'abcdef12';
    const setentaYDos = `a1${'ñ'.repeat(35)}`;
    assert.equal(Buffer.byteLength(ocho, 'utf8'), 8);
    assert.equal(Buffer.byteLength(setentaYDos, 'utf8'), 72);
    assert.equal(setentaYDos.length, 37, 'tiene menos caracteres que bytes');

    await ejecutarSinErrores(abrirSesion(usuario), CAMBIAR_MI_CONTRASENA, { nueva: ocho });
    // El cambio cerró la sesión: el segundo va con una nueva.
    await ejecutarSinErrores(abrirSesion(usuario), CAMBIAR_MI_CONTRASENA, { nueva: setentaYDos });

    assert.equal(await puedeEntrar(usuario.username, setentaYDos), true);
  });

  test('CA-8: cambiarMiContrasena cierra todas las sesiones del usuario', async () => {
    const usuario = await insertarUsuario('ca8x1', 'cliente');
    const otro = await insertarUsuario('ca8x2', 'cliente');
    const cookies = { primera: abrirSesion(usuario), segunda: abrirSesion(usuario) };
    const cookieOtro = abrirSesion(otro);

    const res = await ejecutarSinErrores(cookies.primera, CAMBIAR_MI_CONTRASENA, {
      nueva: 'Cerrada2026',
    });

    assert.equal(res.body.data.cambiarMiContrasena.id, String(usuario.id));
    const rest: Record<string, number> = {};
    for (const [nombre, cookie] of Object.entries(cookies)) {
      rest[nombre] = (await request(app).get('/api/auth/yo').set('Cookie', cookie)).status;
    }
    assert.deepEqual(
      { graphql: await estadoSesiones(cookies), rest },
      { graphql: { primera: false, segunda: false }, rest: { primera: 401, segunda: 401 } }
    );
    assert.equal(await sesionActiva(cookieOtro), true, 'la sesión del otro usuario sigue');
  });

  // ---------- actualizarUsuario ----------

  test('CA-9: actualizarUsuario guarda el usuario y el nombre', async () => {
    const otro = await insertarUsuario('ca9x1', 'cliente');
    const usuarioNuevo = `${PREFIJO}ca9nuevo1`;

    const res = await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_USUARIO, {
      id: String(otro.id),
      input: { usuario: usuarioNuevo, nombre: 'Nombre nuevo' },
    });

    assert.deepEqual(res.body.data.actualizarUsuario, {
      id: String(otro.id),
      usuario: usuarioNuevo,
      nombre: 'Nombre nuevo',
      rol: 'CLIENTE',
    });
    const guardado = await leerUsuario(otro.id);
    assert.deepEqual(
      { username: guardado.username, nombre: guardado.nombre },
      { username: usuarioNuevo, nombre: 'Nombre nuevo' }
    );
    assert.equal(await puedeEntrar(usuarioNuevo, CLAVE_INICIAL), true);
  });

  test('CA-10: actualizarUsuario guarda un nombre null o vacío como null', async () => {
    const conNull = await insertarUsuario('ca10x1', 'cliente');
    const conVacio = await insertarUsuario('ca10x2', 'cliente');
    const respuestas: Record<string, unknown> = {};
    const guardados: Record<string, string | null> = {};

    for (const [caso, usuario, nombre] of [
      ['null', conNull, null],
      ['vacío', conVacio, ''],
    ] as const) {
      const res = await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_USUARIO, {
        id: String(usuario.id),
        input: { nombre },
      });
      respuestas[caso] = res.body.data.actualizarUsuario.nombre;
      guardados[caso] = (await leerUsuario(usuario.id)).nombre;
    }

    assert.deepEqual({ respuestas, guardados }, {
      respuestas: { null: null, vacío: null },
      guardados: { null: null, vacío: null },
    });
  });

  test('CA-11: actualizarUsuario cambia la contraseña de otro usuario', async () => {
    const otro = await insertarUsuario('ca11x1', 'barista');
    const nueva = 'Cambiada2026';

    const res = await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_USUARIO, {
      id: String(otro.id),
      input: { contrasena: nueva },
    });

    assert.doesNotMatch(res.text, HASH_BCRYPT);
    assert.equal(await puedeEntrar(otro.username, nueva), true, 'con la nueva');
    assert.equal(await claveGuardada(otro.id, CLAVE_INICIAL), false, 'la anterior');
  });

  test('CA-13: actualizarUsuario se permite sobre el propio ADMIN con la misma regla', async () => {
    const propio = await insertarUsuario('ca13x1', 'admin');
    const cookies = { primera: abrirSesion(propio), segunda: abrirSesion(propio) };
    const id = String(propio.id);
    const hashAnterior = (await leerUsuario(propio.id)).password;

    const igual = await ejecutar(cookies.primera, ACTUALIZAR_USUARIO, {
      id,
      input: { contrasena: CLAVE_INICIAL },
    });

    assert.deepEqual(
      { errors: igual.body.errors, data: igual.body.data ?? null },
      { errors: ENTRADA_INVALIDA, data: null }
    );
    assert.equal((await leerUsuario(propio.id)).password, hashAnterior, 'el rechazo no cambia nada');

    const nueva = 'Propia2026x';
    await ejecutarSinErrores(cookies.primera, ACTUALIZAR_USUARIO, {
      id,
      input: { contrasena: nueva },
    });

    assert.equal(await claveGuardada(propio.id, nueva), true);
    assert.deepEqual(await estadoSesiones(cookies), { primera: false, segunda: false });
  });

  test('CA-20: actualizarUsuario cierra las sesiones del usuario afectado', async () => {
    const tercero = await insertarUsuario('ca20x3', 'cliente');
    const cookieTercero = abrirSesion(tercero);
    const casos: Record<string, Record<string, unknown>> = {
      usuario: { usuario: `${PREFIJO}ca20nuevo1` },
      nombre: { nombre: 'Nombre nuevo' },
      contrasena: { contrasena: 'Cerrada2026' },
    };
    const obtenido: Record<string, Record<string, boolean>> = {};
    const esperado: Record<string, Record<string, boolean>> = {};

    for (const [campo, input] of Object.entries(casos)) {
      const afectado = await insertarUsuario(`ca20${campo}1`, 'cliente');
      const cookies = {
        primera: abrirSesion(afectado),
        segunda: abrirSesion(afectado),
        admin: cookieAdmin,
        tercero: cookieTercero,
      };

      await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_USUARIO, { id: String(afectado.id), input });

      obtenido[campo] = await estadoSesiones(cookies);
      esperado[campo] = { primera: false, segunda: false, admin: true, tercero: true };
    }

    assert.deepEqual(obtenido, esperado);
  });
});
