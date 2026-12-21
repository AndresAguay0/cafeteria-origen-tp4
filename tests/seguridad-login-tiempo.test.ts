import { test, before, beforeEach, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { almacenIntentos } from '../src/middleware/limiteLogin';
import {
  agente,
  crearUsuarioDePrueba,
  limpiarDatosDePrueba,
  login,
  prepararBase,
} from './helpers';

/**
 * Tests de seguridad del change login-tiempo-uniforme (falla 17): todo login que llega a
 * `autenticar` ejecuta exactamente un `bcrypt.compare`, exista o no el usuario.
 *
 * No miden tiempos (design, punto 3): espían `bcrypt.compare` con `t.mock.method`. Sin una
 * implementación propia, el espía llama al `compare` real, así que el login funciona igual, y
 * `t.mock` lo restaura al terminar cada test. El espía se instala justo antes del login que se
 * prueba, nunca en el `before`: `crearUsuarioDePrueba` hace un login exitoso que también
 * llama a `compare`.
 *
 * En cada test, la respuesta se compara antes que el conteo de llamadas. Así, antes de
 * implementar, el rojo viene del conteo y no de un cambio en la respuesta.
 *
 * Va en un archivo aparte porque provoca logins fallidos. `almacenIntentos.resetAll()` corre
 * antes de cada test: los seis criterios suman 7 logins fallidos y el límite es 5 por IP.
 */

/** Usuario que existe, con contraseña conocida (CA-2). */
const USUARIO_EXISTENTE = 'sec_tiempo_existente';
const CLAVE_EXISTENTE = 'Sec_Clave_2024!';

/** Usuario con la contraseña guardada vacía (CA-4). */
const USUARIO_SIN_CLAVE = 'sec_tiempo_sin_clave';

/** Usuarios que no existen (CA-1, CA-3, CA-5 y CA-6). */
const USUARIO_INEXISTENTE = 'sec_tiempo_inexistente';
const USUARIO_INEXISTENTE_2 = 'sec_tiempo_inexistente_2';

/** Contraseña no vacía que se envía en los logins que tienen que rechazarse. */
const CLAVE_ENVIADA = 'Clave_Enviada_2024!';

/** Hash bcrypt con el costo de `SALT_ROUNDS` (10). */
const HASH_COSTO_10 = /^\$2[ab]\$10\$/;

const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id }
  }
`;

/** Respuesta completa de GraphQL a un login inválido (dec. 16 y 33). */
const RECHAZO_GRAPHQL = {
  errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }],
  data: null,
};

/** Respuesta del REST a un login inválido. */
const RECHAZO_REST = { status: 401, body: { error: 'Usuario o contraseña incorrectos.' } };

/** Ejecuta la mutación `login`, sin cookie previa. */
function loginGraphQL(usuario: string, contrasena: string): request.Test {
  return request(app).post('/graphql').send({ query: LOGIN, variables: { usuario, contrasena } });
}

/** Hash guardado en la base para el usuario. */
async function hashGuardado(username: string): Promise<string> {
  const { rows } = await db.query<{ password: string }>(
    'SELECT password FROM usuarios WHERE username = $1',
    [username]
  );
  return rows[0].password;
}

describe('Seguridad · Login con tiempo uniforme', () => {
  before(async () => {
    await prepararBase();
    await db.query('DELETE FROM usuarios WHERE username = ANY($1::text[])', [
      [USUARIO_INEXISTENTE, USUARIO_INEXISTENTE_2],
    ]);
    const { res } = await crearUsuarioDePrueba(USUARIO_EXISTENTE, CLAVE_EXISTENTE, 'cliente');
    assert.equal(res.status, 200, 'no se pudo iniciar sesión con el usuario de prueba');
    await db.query(
      `INSERT INTO usuarios (username, password, rol, nombre)
       VALUES ($1, '', 'cliente', 'Usuario de prueba')
       ON CONFLICT (username) DO UPDATE SET password = ''`,
      [USUARIO_SIN_CLAVE]
    );
  });

  beforeEach(async () => {
    await almacenIntentos.resetAll();
  });

  after(async () => {
    await almacenIntentos.resetAll();
    await limpiarDatosDePrueba();
  });

  test('CA-1: login de GraphQL con usuario inexistente compara contra el hash ficticio', async (t) => {
    const espia = t.mock.method(bcrypt, 'compare');

    const res = await loginGraphQL(USUARIO_INEXISTENTE, CLAVE_ENVIADA);

    assert.deepEqual(res.body, RECHAZO_GRAPHQL);
    assert.equal(espia.mock.callCount(), 1, 'bcrypt.compare tiene que llamarse exactamente una vez');
    const [enviada, hash] = espia.mock.calls[0].arguments;
    assert.equal(enviada, CLAVE_ENVIADA);
    assert.match(hash, HASH_COSTO_10);
  });

  test('CA-2: login de GraphQL con contraseña incorrecta compara contra el hash guardado', async (t) => {
    const guardado = await hashGuardado(USUARIO_EXISTENTE);
    const espia = t.mock.method(bcrypt, 'compare');

    const res = await loginGraphQL(USUARIO_EXISTENTE, CLAVE_ENVIADA);

    assert.deepEqual(res.body, RECHAZO_GRAPHQL);
    assert.equal(espia.mock.callCount(), 1, 'bcrypt.compare tiene que llamarse exactamente una vez');
    const [enviada, hash] = espia.mock.calls[0].arguments;
    assert.equal(enviada, CLAVE_ENVIADA);
    assert.equal(hash, guardado);
  });

  test('CA-3: login del REST con usuario inexistente compara contra el hash ficticio', async (t) => {
    const http = agente();
    const espia = t.mock.method(bcrypt, 'compare');

    // El helper `login` agrega el token CSRF si la app lo expone.
    const res = await login(http, USUARIO_INEXISTENTE, CLAVE_ENVIADA);

    assert.deepEqual({ status: res.status, body: res.body }, RECHAZO_REST);
    assert.equal(espia.mock.callCount(), 1, 'bcrypt.compare tiene que llamarse exactamente una vez');
    const [enviada, hash] = espia.mock.calls[0].arguments;
    assert.equal(enviada, CLAVE_ENVIADA);
    assert.match(hash, HASH_COSTO_10);
  });

  test('CA-4: login de un usuario con contraseña guardada vacía compara contra el hash ficticio', async (t) => {
    const espia = t.mock.method(bcrypt, 'compare');

    const res = await loginGraphQL(USUARIO_SIN_CLAVE, CLAVE_ENVIADA);

    assert.deepEqual(res.body, RECHAZO_GRAPHQL);
    assert.equal(espia.mock.callCount(), 1, 'bcrypt.compare tiene que llamarse exactamente una vez');
    const [, hash] = espia.mock.calls[0].arguments;
    assert.notEqual(hash, '');
    assert.match(hash, HASH_COSTO_10);
  });

  test('CA-5: dos logins con usuarios inexistentes usan el mismo hash ficticio', async (t) => {
    const espia = t.mock.method(bcrypt, 'compare');

    const primero = await loginGraphQL(USUARIO_INEXISTENTE, CLAVE_ENVIADA);
    assert.deepEqual(primero.body, RECHAZO_GRAPHQL);
    assert.equal(espia.mock.callCount(), 1, 'el primer login tiene que llamar una vez a bcrypt.compare');

    const segundo = await loginGraphQL(USUARIO_INEXISTENTE_2, CLAVE_ENVIADA);
    assert.deepEqual(segundo.body, RECHAZO_GRAPHQL);
    assert.equal(espia.mock.callCount(), 2, 'el segundo login tiene que llamar una vez a bcrypt.compare');

    const [, hashPrimero] = espia.mock.calls[0].arguments;
    const [, hashSegundo] = espia.mock.calls[1].arguments;
    assert.equal(hashSegundo, hashPrimero, 'el hash ficticio no tiene que recalcularse por petición');
  });

  test('CA-6: un login con usuario inexistente se rechaza aunque compare diera true', async (t) => {
    const espia = t.mock.method(bcrypt, 'compare', async () => true);

    const res = await loginGraphQL(USUARIO_INEXISTENTE, CLAVE_ENVIADA);

    assert.deepEqual(res.body, RECHAZO_GRAPHQL);
    assert.equal(espia.mock.callCount(), 1, 'bcrypt.compare tiene que llamarse exactamente una vez');
  });
});
