import { test, before, after, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import { ejecutarComando } from '../src/services/conexion.service';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests de seguridad de la administración (change administracion): permisos, validación de la
 * entrada, corte del ping y respuestas GraphQL sin el hash de la contraseña.
 *
 * Usan la app real, con el esquema y los resolvers reales. La base es la misma que usa la
 * app, así que cada test trabaja con usuarios propios, que se borran al terminar. Nunca se
 * cambia el rol ni la contraseña de un usuario que ya existía.
 *
 * `spawn` se espía sin reemplazarlo, para comprobar que un rechazo no ejecute ningún proceso.
 * Ningún test hace ping a un host de afuera.
 */

/** Prefijo de los usuarios de prueba. */
const PREFIJO = 'sec_adm_';

/** Tiene forma de hash, pero no es de ninguna clave. */
const HASH_SIN_USO = '$2a$10$sin.uso';

/** Comienzo de cualquier hash de bcrypt. */
const HASH_BCRYPT = /\$2[aby]\$\d{2}\$/;

/** Valor de `_csrf` de las sesiones de prueba. */
const TOKEN_CSRF = 'token-prueba';

/** Campos de un usuario en las respuestas GraphQL, en orden alfabético. */
const CAMPOS_PUBLICOS = ['id', 'nombre', 'rol', 'usuario'];

const LOGIN = `mutation Login($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id nombre }
}`;

const YO = '{ yo { id rol } }';

const USUARIOS = '{ usuarios { id usuario nombre rol } }';

const CAMBIAR_ROL = `
  mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
    cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol }
  }
`;

const REPORTE = `
  query Reporte($origen: String, $desde: String, $hasta: String) {
    reportePorOrigen(origen: $origen, desde: $desde, hasta: $hasta) { variedad producto }
  }
`;

const PROBAR_CONEXION = `
  mutation ProbarConexion($host: String!) {
    probarConexion(host: $host) { comando salida error }
  }
`;

const ENTRADA_INVALIDA = [
  { message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } },
];

const SIN_SESION = [
  { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } },
];

const SIN_PERMISO = [
  { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } },
];

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

interface Operacion {
  query: string;
  variables: Record<string, unknown>;
}

/** Espía de `spawn`: registra las llamadas y ejecuta el original. */
const espiaSpawn = mock.method(childProcess, 'spawn');

async function insertarUsuario(sufijo: string, rol: Rol): Promise<UsuarioPrueba> {
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO + sufijo, HASH_SIN_USO, rol, 'Usuario de prueba']
  );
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

/** Rol guardado de todos los usuarios de la base. */
async function leerRoles(): Promise<{ id: number; rol: string }[]> {
  const { rows } = await db.query<{ id: number; rol: string }>(
    'SELECT id, rol FROM usuarios ORDER BY id'
  );
  return rows;
}

/**
 * Comprueba que la operación se rechace con esos errores, que la respuesta no traiga datos,
 * que no cambie el rol de ningún usuario y que no se ejecute ningún proceso.
 */
async function comprobarRechazo(
  cookie: string | null,
  { query, variables }: Operacion,
  errores: typeof ENTRADA_INVALIDA,
  caso: string
): Promise<request.Response> {
  const roles = await leerRoles();
  const procesos = espiaSpawn.mock.callCount();
  const res = await ejecutar(cookie, query, variables);
  assert.deepEqual(res.body.errors, errores, caso);
  assert.equal(res.body.data ?? null, null, `${caso}: la respuesta no tiene que traer datos`);
  assert.deepEqual(await leerRoles(), roles, `${caso}: no tiene que cambiar ningún rol`);
  assert.equal(espiaSpawn.mock.callCount(), procesos, `${caso}: no tiene que ejecutar procesos`);
  return res;
}

/** Las cuatro operaciones con datos válidos, y las que tienen argumentos también con inválidos. */
function operacionesAdmin(usuarioId: number): Operacion[] {
  return [
    { query: USUARIOS, variables: {} },
    { query: CAMBIAR_ROL, variables: { usuarioId: String(usuarioId), rol: 'ADMIN' } },
    { query: CAMBIAR_ROL, variables: { usuarioId: 'abc', rol: 'ADMIN' } },
    { query: REPORTE, variables: { origen: 'Brasil', desde: '2001-05-01', hasta: '2001-05-02' } },
    { query: REPORTE, variables: { origen: 'Perú', desde: 'abc' } },
    { query: PROBAR_CONEXION, variables: { host: '127.0.0.1' } },
    { query: PROBAR_CONEXION, variables: { host: '127.0.0.1; id' } },
  ];
}

describe('Seguridad · Administración', () => {
  let admin: UsuarioPrueba;
  let cookieAdmin: string;

  /** Borra los usuarios de prueba y cierra sus sesiones, también las abiertas con un login. */
  async function borrarDatos(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO)) sesiones.delete(sid);
    }
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_adm\\_%'");
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    admin = await insertarUsuario('admin', 'admin');
    cookieAdmin = abrirSesion(admin);
  });

  after(async () => {
    espiaSpawn.mock.restore();
    await borrarDatos();
  });

  // ---------- permisos ----------

  test('CA-1: rechaza las operaciones de administración sin sesión con UNAUTHENTICATED', async () => {
    const otro = await insertarUsuario('ca1', 'cliente');
    for (const operacion of operacionesAdmin(otro.id)) {
      await comprobarRechazo(null, operacion, SIN_SESION, JSON.stringify(operacion));
    }
  });

  test('CA-2: rechaza las operaciones de administración con otro rol con FORBIDDEN', async () => {
    const otro = await insertarUsuario('ca2', 'cliente');
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    for (const rol of roles) {
      const cookie = abrirSesion(await insertarUsuario(`ca2_${rol}`, rol));
      for (const operacion of operacionesAdmin(otro.id)) {
        const caso = `${rol}: ${JSON.stringify(operacion)}`;
        await comprobarRechazo(cookie, operacion, SIN_PERMISO, caso);
      }
    }
  });

  // ---------- usuarios ----------

  test('CA-4: rechaza pedir la contraseña con BAD_USER_INPUT', async () => {
    for (const campo of ['password', 'contrasena']) {
      const operacion = { query: `{ usuarios { id ${campo} } }`, variables: {} };
      await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, campo);
    }
  });

  // ---------- cambiarRol ----------

  test('CA-6: un CLIENTE no puede darse el rol ADMIN', async () => {
    const cliente = await insertarUsuario('ca6', 'cliente');
    const cookie = abrirSesion(cliente);
    const variables = { usuarioId: String(cliente.id), rol: 'ADMIN' };

    await comprobarRechazo(cookie, { query: CAMBIAR_ROL, variables }, SIN_PERMISO, 'propio id');

    const { body } = await ejecutar(cookie, YO);
    assert.deepEqual(body.data.yo, { id: String(cliente.id), rol: 'CLIENTE' });
  });

  test('CA-7: un ADMIN no puede cambiar su propio rol', async () => {
    for (const rol of ['CLIENTE', 'ADMIN']) {
      const variables = { usuarioId: String(admin.id), rol };
      await comprobarRechazo(cookieAdmin, { query: CAMBIAR_ROL, variables }, SIN_PERMISO, rol);
    }
  });

  test('CA-9: rechaza un usuarioId mal formado con BAD_USER_INPUT', async () => {
    for (const usuarioId of ['0', '-1', 'abc', '1.5', '1e1', '', '2147483648']) {
      const operacion = { query: CAMBIAR_ROL, variables: { usuarioId, rol: 'MOZO' } };
      const caso = `usuarioId ${JSON.stringify(usuarioId)}`;
      await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, caso);
    }
  });

  test('CA-10: rechaza un rol fuera del enum con BAD_USER_INPUT', async () => {
    const otro = await insertarUsuario('ca10', 'cliente');
    for (const rol of ['SUPERADMIN', 'admin']) {
      const operacion = { query: CAMBIAR_ROL, variables: { usuarioId: String(otro.id), rol } };
      await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, rol);
    }
  });

  test('CA-13: un cambio de rol rechazado no cierra sesiones', async () => {
    const cliente = await insertarUsuario('ca13', 'cliente');
    const cookieCliente = abrirSesion(cliente);
    const operacion = {
      query: CAMBIAR_ROL,
      variables: { usuarioId: String(admin.id), rol: 'CLIENTE' },
    };

    await comprobarRechazo(cookieAdmin, operacion, SIN_PERMISO, 'ADMIN, su propio rol');
    await comprobarRechazo(cookieCliente, operacion, SIN_PERMISO, 'CLIENTE, el rol del ADMIN');

    const { body: yoAdmin } = await ejecutar(cookieAdmin, YO);
    assert.deepEqual(yoAdmin.data.yo, { id: String(admin.id), rol: 'ADMIN' });
    const { body: yoCliente } = await ejecutar(cookieCliente, YO);
    assert.deepEqual(yoCliente.data.yo, { id: String(cliente.id), rol: 'CLIENTE' });
  });

  // ---------- reportePorOrigen ----------

  test('CA-18: rechaza un origen inválido con BAD_USER_INPUT', async () => {
    const union = "Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--";
    for (const origen of ['Perú', 'brasil', '', union]) {
      const caso = `origen ${JSON.stringify(origen)}`;
      const operacion = { query: REPORTE, variables: { origen } };
      await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, caso);
    }
  });

  test('CA-21: rechaza fechas inválidas con BAD_USER_INPUT', async () => {
    const fechas = [
      '2026-02-30',
      '0000-01-01',
      '16/12/2026',
      '2026-12-16T00:00:00Z',
      '2026-1-5',
      'abc',
      '',
    ];
    const casos = [
      ...fechas.flatMap((fecha) => [{ desde: fecha }, { hasta: fecha }]),
      { desde: '2001-05-02', hasta: '2001-05-01' },
    ];
    for (const variables of casos) {
      const operacion = { query: REPORTE, variables };
      await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, JSON.stringify(variables));
    }
  });

  // ---------- probarConexion ----------

  test('CA-23: rechaza un host fuera de la lista con BAD_USER_INPUT', async () => {
    const hosts = [
      'db',
      'app',
      'localhost',
      '10.89.0.1',
      'PROVEEDOR.ORIGEN.COM',
      '127.0.0.1 ',
      '',
    ];
    for (const host of hosts) {
      const operacion = { query: PROBAR_CONEXION, variables: { host } };
      const caso = `host ${JSON.stringify(host)}`;
      await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, caso);
    }
  });

  test('CA-24: rechaza un comando inyectado con BAD_USER_INPUT', async () => {
    const hosts = [
      '127.0.0.1; echo marca',
      '127.0.0.1 && id',
      '127.0.0.1 | id',
      '$(id)',
      '-c 100 127.0.0.1',
    ];
    for (const host of hosts) {
      const operacion = { query: PROBAR_CONEXION, variables: { host } };
      const res = await comprobarRechazo(cookieAdmin, operacion, ENTRADA_INVALIDA, host);
      assert.ok(!res.text.includes(host), `${host}: la respuesta no tiene que repetir el valor`);
    }
  });

  // Si el corte no funciona, el proceso no termina nunca: el timeout hace fallar el test.
  test('CA-25: corta un ping que supera el tiempo máximo', { timeout: 5_000 }, async (t) => {
    const anteriores = espiaSpawn.mock.callCount();
    const procesos = () => espiaSpawn.mock.calls.slice(anteriores).map((llamada) => llamada.result);
    t.after(() => procesos().forEach((proceso) => proceso?.kill('SIGKILL')));

    const { error } = await ejecutarComando(
      process.execPath,
      ['-e', 'setInterval(() => {}, 1000)'],
      200
    );

    assert.equal(error, 'Se superó el tiempo máximo de la prueba.');
    assert.equal(procesos().length, 1);
    assert.notEqual(procesos()[0]?.signalCode ?? null, null, 'el proceso tiene que haber terminado');
  });

  test('CA-29: error es un mensaje fijo sin el texto de stderr', { timeout: 5_000 }, async () => {
    const marca = 'MARCA-STDERR-CA-29';

    const { error } = await ejecutarComando(process.execPath, [
      '-e',
      `process.stderr.write('${marca}'); process.exitCode = 1;`,
    ]);

    assert.equal(error, 'No se pudo completar la prueba de conexión.');
    assert.ok(!error.includes(marca), 'error no tiene que contener el texto de stderr');
  });

  // ---------- GraphQL: respuestas públicas de usuarios ----------

  test('CA-26: usuarios devuelve campos públicos sin hash', async () => {
    const res = await ejecutar(cookieAdmin, USUARIOS);
    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    const usuarios: Record<string, unknown>[] = res.body.data.usuarios;
    assert.ok(usuarios.some(usuario => usuario.id === String(admin.id)), 'tiene que incluir al ADMIN de prueba');
    for (const usuario of usuarios) assert.deepEqual(Object.keys(usuario).sort(), CAMPOS_PUBLICOS);
    assert.doesNotMatch(res.text, HASH_BCRYPT);
  });

  test('CA-27: actualizarUsuario devuelve campos públicos sin hash', async () => {
    const otro = await insertarUsuario('ca27', 'mozo');
    const clave = 'Clave_Nueva_27_2026!';
    const consulta = `mutation ActualizarUsuario($id: ID!, $input: ActualizarUsuarioInput!) {
      actualizarUsuario(id: $id, input: $input) { id usuario nombre rol }
    }`;
    const id = String(otro.id);

    for (const input of [{ nombre: 'Nombre nuevo' }, { contrasena: clave }]) {
      const res = await ejecutar(cookieAdmin, consulta, { id, input });
      const caso = Object.keys(input)[0];
      assert.equal(res.status, 200, caso);
      assert.deepEqual(res.body, {
        data: { actualizarUsuario: { id, usuario: otro.username, nombre: 'Nombre nuevo', rol: 'MOZO' } },
      }, caso);
      assert.doesNotMatch(res.text, HASH_BCRYPT, caso);
    }

    const noPublico = await ejecutar(cookieAdmin, consulta.replace('nombre rol', 'nombre rol password'), {
      id, input: { nombre: 'Nombre no aplicado' },
    });
    assert.deepEqual(noPublico.body, { errors: ENTRADA_INVALIDA });
    assert.doesNotMatch(noPublico.text, HASH_BCRYPT);

    const ingreso = await ejecutar(null, LOGIN, { usuario: otro.username, contrasena: clave });
    assert.equal(ingreso.status, 200);
    assert.deepEqual(ingreso.body, { data: { login: { id, nombre: 'Nombre nuevo' } } });
  });

  test('CA-28: cambiarMiContrasena devuelve campos públicos y conserva el hash solo en la base', async () => {
    const otroAdmin = await insertarUsuario('ca28', 'admin');
    const clave = 'Clave_Nueva_28_2026!';
    const consulta = `mutation CambiarMiContrasena($nueva: String!) {
      cambiarMiContrasena(nueva: $nueva) { id usuario nombre rol }
    }`;
    const cookie = abrirSesion(otroAdmin);
    const noPublico = await ejecutar(cookie, consulta.replace('nombre rol', 'nombre rol password'), { nueva: clave });
    assert.deepEqual(noPublico.body, { errors: ENTRADA_INVALIDA });
    assert.doesNotMatch(noPublico.text, HASH_BCRYPT);

    const res = await ejecutar(cookie, consulta, { nueva: clave });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { data: { cambiarMiContrasena: {
      id: String(otroAdmin.id), usuario: otroAdmin.username, nombre: otroAdmin.nombre, rol: 'ADMIN',
    } } });
    assert.doesNotMatch(res.text, HASH_BCRYPT);

    const { rows } = await db.query<{ password: string }>(
      'SELECT password FROM usuarios WHERE id = $1', [otroAdmin.id],
    );
    assert.match(rows[0].password, HASH_BCRYPT);
    assert.ok(await bcrypt.compare(clave, rows[0].password), 'el hash es de la contraseña nueva');
    const ingreso = await ejecutar(null, LOGIN, { usuario: otroAdmin.username, contrasena: clave });
    assert.equal(ingreso.status, 200);
    assert.deepEqual(ingreso.body, { data: { login: { id: String(otroAdmin.id), nombre: otroAdmin.nombre } } });
  });
});
