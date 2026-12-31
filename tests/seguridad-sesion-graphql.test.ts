import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app';
import { MAXIMO_ALIAS } from '../src/graphql/maximoAlias';
import { almacenIntentos } from '../src/middleware/limiteLogin';
import { cerrarSesionesDe, sesiones } from '../src/middleware/sesion';
import { prepararBase, crearUsuarioFuncionalDePrueba, borrarUsuarioDePrueba, consultarFuncional } from './helpers';
import { tokenCsrf } from './transporte-csrf-tp4';

/**
 * Tests de seguridad de la sesión por GraphQL (change sesion).
 *
 * Usan la app real, con el esquema y los resolvers reales.
 */

const USUARIO_PRUEBA = 'sec_sesion_graphql';
const CLAVE_PRUEBA = 'Clave_Segura_2024!';

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }
`;

const YO = '{ yo { id usuario nombre rol } }';

const LOGOUT = 'mutation { logout }';

/** Respuesta completa a un login con credenciales inválidas: la misma en todos los casos. */
const CREDENCIALES_RECHAZADAS = {
  errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }],
  data: null,
};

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

async function iniciarSesionGraphQL() {
  const res = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
  assert.equal(res.status, 200);
  assert.equal(res.body.errors, undefined);
  const usuario = res.body.data?.login;
  assert.equal(usuario?.usuario, USUARIO_PRUEBA);
  assert.equal(usuario?.rol, 'ADMIN');
  const cookie = cookieSid(res);
  assert.match(cookie, /^sid=.+/);
  return { cookie, usuario };
}

function enviarImagenVacia(cookie: string, token: string) {
  return request(app).post('/api/admin/imagenes')
    .set('Cookie', cookie).set('X-CSRF-Token', token).send({});
}

describe('Seguridad · Sesión por GraphQL', () => {
  let idUsuario: number;

  before(async () => {
    await prepararBase();
    const creado = await crearUsuarioFuncionalDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'admin');
    assert.ok(creado.id);
    idUsuario = creado.id;
  });

  after(async () => {
    cerrarSesionesDe(idUsuario);
    await borrarUsuarioDePrueba(USUARIO_PRUEBA);
  });

  test('CA-3: login regenera la sesión e invalida la cookie anterior', async () => {
    const primero = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
    assert.equal(primero.body.errors, undefined, 'el primer login tiene que funcionar');
    const anterior = cookieSid(primero);
    assert.match(anterior, /^sid=.+/, 'el primer login tiene que setear la cookie sid');
    const antes = await request(app).post('/graphql').set('Cookie', anterior).send({ query: YO });
    assert.equal(antes.body.data?.yo?.usuario, USUARIO_PRUEBA, 'la sesión tiene que estar activa');

    const segundo = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA).set('Cookie', anterior);

    assert.equal(segundo.body.errors, undefined);
    const nueva = cookieSid(segundo);
    assert.match(nueva, /^sid=.+/, 'el segundo login tiene que setear la cookie sid');
    assert.notEqual(nueva, anterior);

    const conAnterior = await request(app)
      .post('/graphql')
      .set('Cookie', anterior)
      .send({ query: YO });
    assert.equal(conAnterior.body.errors, undefined);
    assert.equal(conAnterior.body.data?.yo, null, 'la cookie anterior tiene que quedar invalidada');

    const conNueva = await request(app).post('/graphql').set('Cookie', nueva).send({ query: YO });
    assert.equal(conNueva.body.data?.yo?.usuario, USUARIO_PRUEBA);
  });

  test('CA-4: rechaza un usuario inexistente con UNAUTHENTICATED', async () => {
    const res = await loginGraphQL('sec_sesion_inexistente', CLAVE_PRUEBA);

    assert.deepEqual(res.body, CREDENCIALES_RECHAZADAS);
    assert.equal(setCookieSid(res), '', 'no tiene que setear la cookie sid');
  });

  test('CA-5: rechaza una contraseña incorrecta igual que un usuario inexistente', async () => {
    const res = await loginGraphQL(USUARIO_PRUEBA, 'contraseña-equivocada');

    // Es la misma constante que en CA-4: mismo código, mismo mensaje y nada más.
    assert.deepEqual(res.body, CREDENCIALES_RECHAZADAS);
    assert.equal(setCookieSid(res), '', 'no tiene que setear la cookie sid');
  });

  test('CA-6: las dos entradas SQL históricas se rechazan sin crear sesiones', async () => {
    const sesionesAntes = sesiones.size;

    for (const usuario of ["' OR 1=1 --", "admin'--"]) {
      const res = await loginGraphQL(usuario, 'cualquiera');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, CREDENCIALES_RECHAZADAS);
      assert.equal(setCookieSid(res), '');
      assert.equal(sesiones.size, sesionesAntes);
      assert.deepEqual(await consultarFuncional(YO), { yo: null });
    }
  });

  test('CA-11: rechaza una operación con más alias que el máximo', async (t) => {
    await almacenIntentos.resetAll();
    t.after(() => almacenIntentos.resetAll());
    const campos = Array.from(
      { length: MAXIMO_ALIAS + 1 },
      (_, i) => `a${i}: login(usuario: $usuario, contrasena: $contrasena) { id }`
    );
    const query = `mutation ($usuario: String!, $contrasena: String!) { ${campos.join(' ')} }`;

    // Credenciales válidas: si algún login se ejecutara, crearía una sesión.
    const sesionesAntes = sesiones.size;
    const validas = await request(app)
      .post('/graphql')
      .send({ query, variables: { usuario: USUARIO_PRUEBA, contrasena: CLAVE_PRUEBA } });
    assert.equal(validas.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT');
    assert.equal(validas.body.data, undefined);
    assert.equal(setCookieSid(validas), '', 'no tiene que setear la cookie sid');
    assert.equal(sesiones.size, sesionesAntes, 'no tiene que crear ninguna sesión');

    // Credenciales inválidas: si algún login se ejecutara, sumaría un intento fallido.
    const invalidas = await request(app)
      .post('/graphql')
      .send({ query, variables: { usuario: USUARIO_PRUEBA, contrasena: 'contraseña-equivocada' } });
    assert.equal(invalidas.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT');

    // El límite es 5: si la operación rechazada hubiera sumado, el quinto ya estaría bloqueado.
    for (let i = 1; i <= 5; i += 1) {
      const suelto = await loginGraphQL(USUARIO_PRUEBA, 'contraseña-equivocada');
      assert.deepEqual(suelto.body, CREDENCIALES_RECHAZADAS, `login inválido ${i}`);
    }
    const sexto = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
    assert.equal(sexto.body.errors?.[0]?.extensions?.code, 'TOO_MANY_REQUESTS');
    assert.equal(setCookieSid(sexto), '', 'no tiene que setear la cookie sid');
  });

  // CA-15 y CA-16 pasan también sin resolver de logout: el rechazo lo hace csrfPrevention
  // (tarea 2.8). Son de no regresión: importan cuando logout ya cierra la sesión.
  test('CA-15: rechaza un logout enviado como petición simple', async () => {
    const { cookie, usuario } = await iniciarSesionGraphQL();

    const res = await request(app)
      .post('/graphql')
      .set('Cookie', cookie)
      .set('Content-Type', 'text/plain')
      .send(JSON.stringify({ query: LOGOUT }));

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, {
      errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    assert.equal(setCookieSid(res), '', 'no tiene que borrar la cookie sid');
    assert.deepEqual(await consultarFuncional(YO, {}, cookie), { yo: usuario });
  });

  test('CA-16: rechaza un logout enviado por GET', async () => {
    const { cookie, usuario } = await iniciarSesionGraphQL();

    const res = await request(app).get('/graphql').set('Cookie', cookie).query({ query: LOGOUT });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, {
      errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    assert.equal(setCookieSid(res), '', 'no tiene que borrar la cookie sid');
    assert.deepEqual(await consultarFuncional(YO, {}, cookie), { yo: usuario });
  });

  test('CA-17: imágenes acepta la sesión ADMIN y el token obtenidos por GraphQL', async () => {
    const { cookie, usuario } = await iniciarSesionGraphQL();
    assert.deepEqual(await consultarFuncional(YO, {}, cookie), { yo: usuario });
    const token = await tokenCsrf(request(app), cookie);
    assert.ok(token);

    // Un cuerpo vacío alcanza la validación de archivos sin escribir en uploads.
    const res = await enviarImagenVacia(cookie, token);
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Falta el archivo.' });
  });

  test('CA-18: el login REST retirado no emite sid y GraphQL sigue reconociendo su propia sesión', async () => {
    const antes = sesiones.size;
    const res = await request(app).post('/api/auth/login')
      .send({ username: USUARIO_PRUEBA, password: CLAVE_PRUEBA });
    assert.equal(res.status, 404);
    assert.equal(res.type, 'application/json');
    assert.deepEqual(res.body, { error: 'Ruta no encontrada.' });
    assert.equal(setCookieSid(res), '');
    assert.equal(sesiones.size, antes);

    const { cookie, usuario } = await iniciarSesionGraphQL();
    assert.deepEqual(await consultarFuncional(YO, {}, cookie), { yo: usuario });
  });

  test('CA-19/71: logout invalida la sid en GraphQL e imágenes', async () => {
    const { cookie, usuario } = await iniciarSesionGraphQL();
    assert.deepEqual(await consultarFuncional(YO, {}, cookie), { yo: usuario });
    const token = await tokenCsrf(request(app), cookie);
    assert.ok(token);
    const activa = await enviarImagenVacia(cookie, token);
    assert.equal(activa.status, 400);
    assert.deepEqual(activa.body, { error: 'Falta el archivo.' });

    assert.deepEqual(await consultarFuncional(LOGOUT, {}, cookie), { logout: true });

    assert.deepEqual(await consultarFuncional(YO, {}, cookie), { yo: null });
    assert.equal(await tokenCsrf(request(app), cookie), null);
    const invalidada = await enviarImagenVacia(cookie, token);
    assert.equal(invalidada.status, 401);
    assert.deepEqual(invalidada.body, { error: 'Necesitás iniciar sesión.' });
  });
});
