/**
 * =============================================================================
 * BATERÍA DE TESTS DE SEGURIDAD — fuerza bruta (archivo aislado)
 * =============================================================================
 *
 * Este test va SOLO en su propio archivo a propósito: el rate limiting es un
 * contador en memoria del proceso de Node. Si compartiera proceso con los
 * demás tests de seguridad, el bloqueo por IP que se prueba acá terminaría
 * bloqueando los logins de esa misma suite (y los resultados serían
 * inconsistentes).
 *
 * node --test ejecuta cada archivo en un proceso separado, así que este
 * archivo tiene su propio estado de rate limiting.
 * =============================================================================
 */

import { test, before, after, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { app, prepararBase, crearUsuarioFuncionalDePrueba, borrarUsuarioDePrueba } from './helpers';
import { credencialesGraphqlTp4 } from '../scripts/testing/http-seguridad-tp4';
import { datosGraphql, enviarGraphql } from './transporte-csrf-tp4';
import { almacenIntentos, VENTANA_MS } from '../src/middleware/limiteLogin';

const USUARIO = 'sec_brute';
const CLAVE = 'Sec_Clave_2024!';

function iniciar(contrasena: string) {
  return enviarGraphql(request(app), credencialesGraphqlTp4(USUARIO, contrasena));
}

async function agotarLimite() {
  for (let intento = 1; intento <= 5; intento += 1) {
    const res = await iniciar('intento-fallido');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }],
      data: null,
    });
    assert.equal(res.headers['set-cookie'], undefined);
  }

  const bloqueo = await iniciar(CLAVE);
  assert.equal(bloqueo.status, 200);
  assert.deepEqual(bloqueo.body, {
    errors: [{ message: 'Demasiados intentos. Probá más tarde.', extensions: { code: 'TOO_MANY_REQUESTS' } }],
    data: null,
  });
  assert.equal(bloqueo.headers['set-cookie'], undefined);
}

describe('Seguridad · Fuerza bruta', () => {
  before(async () => {
    await prepararBase();
    await crearUsuarioFuncionalDePrueba(USUARIO, CLAVE, 'barista');
  });

  beforeEach(() => almacenIntentos.resetAll());

  after(() => borrarUsuarioDePrueba(USUARIO));

  test('CA-8: el login bloquea el sexto intento', agotarLimite);

  test('CA-8: el login correcto vuelve a funcionar al vencer la ventana en la misma IP', async (t) => {
    let ahora = Date.now();
    t.mock.method(Date, 'now', () => ahora);

    await agotarLimite();
    ahora += VENTANA_MS + 1;

    const res = await iniciar(CLAVE);
    assert.equal(res.body.data?.login?.usuario, USUARIO);
    assert.ok(datosGraphql(res).login);
    assert.match(JSON.stringify(res.headers['set-cookie']), /sid=[^;]+/);
  });
});
