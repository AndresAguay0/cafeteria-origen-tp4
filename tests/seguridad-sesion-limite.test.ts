import { test, before, beforeEach, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app';
import { almacenIntentos } from '../src/middleware/limiteLogin';
import { agente, prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba, login } from './helpers';

/**
 * Tests del límite de intentos de login compartido entre GraphQL y el REST (change sesion).
 *
 * Van en un archivo aparte porque agotan el límite de 5 intentos fallidos por IP. El
 * contador vive en la memoria del proceso, y `node --test` corre cada archivo en el suyo.
 *
 * El conteo se comprueba por el comportamiento, sin leer el almacén: así no depende de la
 * clave (`req.ip`) que arma supertest.
 */

const USUARIO_PRUEBA = 'sec_sesion_limite';
const CLAVE_PRUEBA = 'Clave_Segura_2024!';
const CLAVE_INCORRECTA = 'contraseña-equivocada';

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }
`;

/** Respuesta completa a un login con credenciales inválidas. */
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

/** Hace `cantidad` logins inválidos por GraphQL: ninguno tiene que estar bloqueado todavía. */
async function fallarPorGraphQL(cantidad: number): Promise<void> {
  for (let i = 1; i <= cantidad; i += 1) {
    const res = await loginGraphQL(USUARIO_PRUEBA, CLAVE_INCORRECTA);
    assert.deepEqual(res.body, CREDENCIALES_RECHAZADAS, `login inválido ${i} de ${cantidad}`);
  }
}

/** Comprueba que un login válido por GraphQL esté bloqueado por el límite. */
async function comprobarBloqueo(): Promise<void> {
  const res = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
  assert.equal(res.body.errors?.[0]?.extensions?.code, 'TOO_MANY_REQUESTS');
  assert.equal(setCookieSid(res), '', 'no tiene que setear la cookie sid');
}

describe('Seguridad · Límite de intentos de login', () => {
  before(async () => {
    await prepararBase();
    await crearUsuarioDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
  });

  // Cada test empieza con el contador en cero, sin importar cómo terminó el anterior.
  beforeEach(async () => {
    await almacenIntentos.resetAll();
  });

  after(async () => {
    await borrarUsuarioDePrueba(USUARIO_PRUEBA);
  });

  test('CA-7: la entrada vacía suma un intento fallido al límite compartido (dec. 35)', async () => {
    for (let i = 1; i <= 5; i += 1) {
      const res = await loginGraphQL('', CLAVE_PRUEBA);
      assert.equal(res.body.errors?.[0]?.extensions?.code, 'BAD_USER_INPUT', `entrada vacía ${i}`);
    }

    await comprobarBloqueo();
  });

  test('CA-8: el sexto intento fallido responde TOO_MANY_REQUESTS', async () => {
    await fallarPorGraphQL(5);

    await comprobarBloqueo();
  });

  test('CA-8: el sexto intento fallido responde TOO_MANY_REQUESTS (contador compartido)', async () => {
    for (let i = 1; i <= 3; i += 1) {
      const res = await login(agente(), USUARIO_PRUEBA, CLAVE_INCORRECTA);
      assert.equal(res.status, 401, `login inválido ${i} por el REST`);
    }
    await fallarPorGraphQL(2);

    await comprobarBloqueo();
    const rest = await login(agente(), USUARIO_PRUEBA, CLAVE_PRUEBA);
    assert.equal(rest.status, 429, 'el REST también tiene que estar bloqueado');
  });

  // Si los exitosos contaran, el tercer login válido ya sería el sexto intento.
  test('CA-9: los logins exitosos no cuentan para el límite', async () => {
    for (let i = 1; i <= 3; i += 1) {
      await fallarPorGraphQL(1);
      const valido = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);
      assert.equal(valido.body.errors, undefined, `login válido ${i}`);
    }
    await fallarPorGraphQL(1);

    const res = await loginGraphQL(USUARIO_PRUEBA, CLAVE_PRUEBA);

    assert.equal(res.body.errors, undefined);
    assert.match(setCookieSid(res), /^sid=[^;]+/, 'tiene que setear la cookie sid');
  });

  // login es Usuario!: el primer error corta los demás (dec. 39).
  test('CA-10: una operación con varios login inválidos suma un solo intento', async () => {
    const query = `
      mutation ($usuario: String!, $contrasena: String!) {
        a: login(usuario: $usuario, contrasena: $contrasena) { id }
        b: login(usuario: $usuario, contrasena: $contrasena) { id }
        c: login(usuario: $usuario, contrasena: $contrasena) { id }
      }
    `;
    const variables = { usuario: USUARIO_PRUEBA, contrasena: CLAVE_INCORRECTA };
    const conAlias = await request(app).post('/graphql').send({ query, variables });
    assert.deepEqual(conAlias.body, CREDENCIALES_RECHAZADAS, 'un solo error y data null');

    // Si la operación hubiera sumado 3, el tercero de estos ya estaría bloqueado.
    await fallarPorGraphQL(4);

    await comprobarBloqueo();
  });
});
