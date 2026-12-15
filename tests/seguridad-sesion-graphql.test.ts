import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app';
import { MAXIMO_ALIAS } from '../src/graphql/maximoAlias';
import { almacenIntentos } from '../src/middleware/limiteLogin';
import { sesiones } from '../src/middleware/sesion';
import { agente, prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba, login } from './helpers';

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

/** Inicia sesión con POST /api/auth/login y devuelve su cookie `sid=valor`. */
async function iniciarSesionRest(): Promise<string> {
  const res = await login(agente(), USUARIO_PRUEBA, CLAVE_PRUEBA);
  assert.equal(res.status, 200, 'el login del REST tiene que funcionar');
  const cookie = cookieSid(res);
  assert.match(cookie, /^sid=.+/, 'el login del REST tiene que setear la cookie sid');
  return cookie;
}

describe('Seguridad · Sesión por GraphQL', () => {
  before(async () => {
    await prepararBase();
    await crearUsuarioDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
  });

  after(async () => {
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

  test('CA-3: login regenera la sesión e invalida la cookie anterior (REST)', async () => {
    // El agente conserva la cookie: el segundo login la manda, como haría el navegador.
    const http = agente();
    const primero = await login(http, USUARIO_PRUEBA, CLAVE_PRUEBA);
    assert.equal(primero.status, 200, 'el primer login tiene que funcionar');
    const anterior = cookieSid(primero);
    assert.match(anterior, /^sid=.+/, 'el primer login tiene que setear la cookie sid');
    const antes = await request(app).get('/api/auth/yo').set('Cookie', anterior);
    assert.equal(antes.status, 200, 'la sesión tiene que estar activa');

    const segundo = await login(http, USUARIO_PRUEBA, CLAVE_PRUEBA);

    assert.equal(segundo.status, 200);
    const nueva = cookieSid(segundo);
    assert.match(nueva, /^sid=.+/, 'el segundo login tiene que setear la cookie sid');
    assert.notEqual(nueva, anterior);

    const conAnterior = await request(app).get('/api/auth/yo').set('Cookie', anterior);
    assert.equal(conAnterior.status, 401, 'la cookie anterior tiene que quedar invalidada');

    const conNueva = await request(app).get('/api/auth/yo').set('Cookie', nueva);
    assert.equal(conNueva.status, 200);
  });

  // CA-4, CA-5 y CA-6 suman un intento fallido cada uno: son 3 en este archivo, y el
  // límite es 5 por IP. El contador vive en la memoria del proceso (uno por archivo).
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

  test('CA-6: rechaza un payload de inyección SQL', async () => {
    const sesionesAntes = sesiones.size;

    const res = await loginGraphQL("' OR 1=1 --", 'cualquiera');

    assert.deepEqual(res.body, CREDENCIALES_RECHAZADAS);
    assert.equal(setCookieSid(res), '', 'no tiene que setear la cookie sid');
    assert.equal(sesiones.size, sesionesAntes, 'no tiene que crear ninguna sesión');
  });

  // Empieza y termina con el contador en cero: CA-4 a CA-6 ya sumaron intentos, y los
  // tests que siguen necesitan poder iniciar sesión.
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
    const cookie = await iniciarSesionRest();

    const res = await request(app)
      .post('/graphql')
      .set('Cookie', cookie)
      .set('Content-Type', 'text/plain')
      .send(JSON.stringify({ query: LOGOUT }));

    assert.equal(res.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT');
    assert.equal(setCookieSid(res), '', 'no tiene que borrar la cookie sid');
    const yo = await request(app).get('/api/auth/yo').set('Cookie', cookie);
    assert.equal(yo.status, 200, 'la sesión tiene que seguir activa');
  });

  test('CA-16: rechaza un logout enviado por GET', async () => {
    const cookie = await iniciarSesionRest();

    const res = await request(app).get('/graphql').set('Cookie', cookie).query({ query: LOGOUT });

    assert.equal(res.status, 400);
    assert.equal(res.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT');
    assert.equal(setCookieSid(res), '', 'no tiene que borrar la cookie sid');
    const yo = await request(app).get('/api/auth/yo').set('Cookie', cookie);
    assert.equal(yo.status, 200, 'la sesión tiene que seguir activa');
  });

  test('CA-17: el REST reconoce un login hecho por GraphQL', async () => {
    const resLogin = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
    assert.equal(resLogin.body.errors, undefined, 'el login de GraphQL tiene que funcionar');

    const res = await request(app).get('/api/auth/yo').set('Cookie', cookieSid(resLogin));

    assert.equal(res.status, 200);
    assert.equal(res.body.usuario?.username, USUARIO_PRUEBA);
    // El REST devuelve el id como número y GraphQL como texto (ID).
    assert.equal(String(res.body.usuario?.id), resLogin.body.data?.login?.id);
  });

  test('CA-18: GraphQL reconoce un login hecho por el REST', async () => {
    const cookie = await iniciarSesionRest();
    const rest = await request(app).get('/api/auth/yo').set('Cookie', cookie);
    assert.equal(rest.body.usuario?.username, USUARIO_PRUEBA, 'el REST tiene que reconocerlo');

    const res = await request(app).post('/graphql').set('Cookie', cookie).send({ query: YO });

    assert.equal(res.body.errors, undefined);
    assert.deepEqual(res.body.data?.yo, {
      id: String(rest.body.usuario.id),
      usuario: rest.body.usuario.username,
      nombre: rest.body.usuario.nombre,
      rol: 'BARISTA',
    });
  });

  test('CA-19: un logout por GraphQL cierra la sesión para el REST', async () => {
    const cookie = await iniciarSesionRest();
    const antes = await request(app).get('/api/auth/yo').set('Cookie', cookie);
    assert.equal(antes.status, 200, 'la sesión tiene que estar activa');

    const res = await request(app).post('/graphql').set('Cookie', cookie).send({ query: LOGOUT });
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.logout, true);

    const despues = await request(app).get('/api/auth/yo').set('Cookie', cookie);
    assert.equal(despues.status, 401, 'la sesión tiene que quedar cerrada para el REST');
  });
});
