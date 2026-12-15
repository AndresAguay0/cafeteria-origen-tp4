import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app';
import { sesiones } from '../src/middleware/sesion';
import { prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba } from './helpers';

/**
 * Tests funcionales de la sesión por GraphQL (change sesion): login, logout y yo.
 *
 * Usan la app real, con el esquema y los resolvers reales.
 */

const USUARIO_PRUEBA = 'func_sesion';
const USUARIO_CLIENTE = 'func_sesion_cliente';
const CLAVE_PRUEBA = 'Clave_Funcional_2024!';

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }
`;

const YO = '{ yo { id usuario nombre rol } }';

const LOGOUT = 'mutation { logout }';

/** Ejecuta la mutación login por GraphQL, sin cookie previa. */
function loginGraphQL(usuario: string, contrasena: string) {
  return request(app).post('/graphql').send({ query: LOGIN, variables: { usuario, contrasena } });
}

/** Set-Cookie completo de la cookie sid, o '' si la respuesta no la setea. */
function setCookieSid(res: request.Response): string {
  const cabeceras = res.headers['set-cookie'] as unknown as string[] | undefined;
  return cabeceras?.find((c) => c.startsWith('sid=')) ?? '';
}

/** La parte `sid=valor`, para mandarla en la cabecera Cookie. */
function cookieSid(res: request.Response): string {
  return setCookieSid(res).split(';')[0];
}

/** Indica si un Set-Cookie vence la cookie: Max-Age=0 o Expires en el pasado. */
function estaVencida(setCookie: string): boolean {
  if (/;\s*Max-Age=0\s*(;|$)/i.test(setCookie)) return true;
  const expira = /;\s*Expires=([^;]+)/i.exec(setCookie);
  return expira !== null && Date.parse(expira[1]) < Date.now();
}

/** Inicia sesión por GraphQL con el usuario de prueba y devuelve su cookie `sid=valor`. */
async function iniciarSesion(): Promise<string> {
  const res = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
  assert.equal(res.body.errors, undefined, 'el login tiene que funcionar para probar logout');
  const cookie = cookieSid(res);
  assert.match(cookie, /^sid=.+/, 'el login tiene que setear la cookie sid');
  return cookie;
}

describe('Sesión por GraphQL', () => {
  let idUsuario: number | null = null;

  before(async () => {
    await prepararBase();
    const creado = await crearUsuarioDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
    idUsuario = creado.id;
  });

  after(async () => {
    await borrarUsuarioDePrueba(USUARIO_PRUEBA);
  });

  test('CA-1: login válido devuelve el usuario y setea la cookie de sesión', async () => {
    const res = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.deepEqual(res.body.data?.login, {
      id: String(idUsuario),
      usuario: USUARIO_PRUEBA,
      nombre: 'Usuario de prueba',
      rol: 'BARISTA',
    });

    const cookie = setCookieSid(res);
    assert.match(cookie, /^sid=[^;]+/, 'la respuesta tiene que setear la cookie sid');
    assert.match(cookie, /;\s*HttpOnly/i);
    assert.match(cookie, /;\s*SameSite=Lax/i);
  });

  test('CA-2: yo devuelve el usuario después del login', async () => {
    const resLogin = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
    assert.equal(resLogin.body.errors, undefined, 'el login tiene que funcionar para probar yo');
    const cookie = cookieSid(resLogin);
    assert.match(cookie, /^sid=.+/, 'el login tiene que setear la cookie sid');

    const res = await request(app).post('/graphql').set('Cookie', cookie).send({ query: YO });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.yo?.usuario, USUARIO_PRUEBA);
    assert.deepEqual(res.body.data?.yo, resLogin.body.data?.login);
  });

  // Cada caso suma un intento fallido al límite de 5 por IP: son 2 en este archivo.
  test('CA-7: rechaza usuario o contraseña vacíos con BAD_USER_INPUT', async () => {
    const casos = [
      { nombre: 'usuario vacío', usuario: '', contrasena: CLAVE_PRUEBA, enviado: CLAVE_PRUEBA },
      { nombre: 'contraseña vacía', usuario: USUARIO_PRUEBA, contrasena: '', enviado: USUARIO_PRUEBA },
    ];

    for (const caso of casos) {
      const res = await loginGraphQL(caso.usuario, caso.contrasena);

      assert.equal(res.body.errors?.length, 1, caso.nombre);
      assert.equal(res.body.errors[0].extensions?.code, 'BAD_USER_INPUT', caso.nombre);
      assert.equal(res.body.errors[0].message, 'Los datos enviados no son válidos.', caso.nombre);
      assert.ok(!res.text.includes(caso.enviado), `${caso.nombre}: el cuerpo repite lo enviado`);
      assert.equal(setCookieSid(res), '', `${caso.nombre}: no tiene que setear la cookie sid`);
    }
  });

  test('CA-12: logout con sesión la cierra en el servidor', async () => {
    const cookie = await iniciarSesion();
    const antes = await request(app).post('/graphql').set('Cookie', cookie).send({ query: YO });
    assert.equal(antes.body.data?.yo?.usuario, USUARIO_PRUEBA, 'la sesión tiene que estar activa');

    const res = await request(app).post('/graphql').set('Cookie', cookie).send({ query: LOGOUT });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.logout, true);

    const despues = await request(app).post('/graphql').set('Cookie', cookie).send({ query: YO });
    assert.equal(despues.body.errors, undefined);
    assert.equal(despues.body.data?.yo, null);
  });

  test('CA-13: logout borra la cookie de sesión', async () => {
    const cookie = await iniciarSesion();

    const res = await request(app).post('/graphql').set('Cookie', cookie).send({ query: LOGOUT });

    assert.equal(res.body.errors, undefined);
    const setCookie = setCookieSid(res);
    assert.notEqual(setCookie, '', 'logout tiene que mandar un Set-Cookie de sid');
    assert.ok(estaVencida(setCookie), `la cookie sid tiene que quedar vencida: ${setCookie}`);
  });

  test('CA-14: logout sin sesión devuelve true', async () => {
    const res = await request(app).post('/graphql').send({ query: LOGOUT });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.logout, true);
  });

  // CA-20, CA-22 y CA-23 pasan también sin resolver de yo: son de no regresión (tarea 2.4).
  test('CA-20: yo sin sesión devuelve null', async () => {
    const res = await request(app).post('/graphql').send({ query: YO });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.yo, null);
  });

  test('CA-21: yo con sesión de rol CLIENTE devuelve el usuario', async (t) => {
    t.after(() => borrarUsuarioDePrueba(USUARIO_CLIENTE));
    // crearUsuarioDePrueba inicia sesión con POST /api/auth/login: así el test no depende
    // del login de GraphQL.
    const creado = await crearUsuarioDePrueba(USUARIO_CLIENTE, CLAVE_PRUEBA, 'cliente');
    assert.equal(creado.res.status, 200, 'el login del REST tiene que funcionar para probar yo');
    const cookie = cookieSid(creado.res);
    assert.match(cookie, /^sid=.+/, 'el login del REST tiene que setear la cookie sid');

    const res = await request(app).post('/graphql').set('Cookie', cookie).send({ query: YO });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.deepEqual(res.body.data?.yo, {
      id: String(creado.id),
      usuario: USUARIO_CLIENTE,
      nombre: 'Usuario de prueba',
      rol: 'CLIENTE',
    });
  });

  test('CA-22: yo con sesión vencida devuelve null', async (t) => {
    const sidVencido = 'prueba-sesion-vencida';
    t.after(() => sesiones.delete(sidVencido));
    sesiones.set(sidVencido, {
      usuario: { id: 1, username: 'prueba', nombre: 'Prueba', rol: 'cliente' },
      creadaEn: Date.now() - 60 * 60 * 1000,
      expiraEn: Date.now() - 1000,
      csrfToken: 'test-token',
    });

    const res = await request(app)
      .post('/graphql')
      .set('Cookie', `sid=${sidVencido}`)
      .send({ query: YO });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.yo, null);
  });

  test('CA-23: yo con una cookie que no corresponde a ninguna sesión devuelve null', async () => {
    const res = await request(app)
      .post('/graphql')
      .set('Cookie', 'sid=sesion-que-no-existe')
      .send({ query: YO });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.yo, null);
  });
});
