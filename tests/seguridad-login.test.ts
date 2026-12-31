/**
 * =============================================================================
 * BATERÍA DE TESTS DE SEGURIDAD — login (archivo aislado)
 * =============================================================================
 *
 * Este archivo compara dos respuestas de login fallido. Por eso van en su propio
 * archivo: el rate limiting cuenta los intentos fallidos y, si compartieran
 * proceso con el resto de la suite, el bloqueo terminaría impediendo los
 * logins de los demás tests y los resultados serían inconsistentes.
 *
 * node --test ejecuta cada archivo en un proceso separado, así que este
 * archivo tiene su propio estado de rate limiting.
 * =============================================================================
 */

import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { app, prepararBase, crearUsuarioFuncionalDePrueba, borrarUsuarioDePrueba } from './helpers';
import { credencialesGraphqlTp4 } from '../scripts/testing/http-seguridad-tp4';
import { enviarGraphql } from './transporte-csrf-tp4';

const USUARIO = 'sec_enum';

describe('Seguridad · Login', () => {
  before(async () => {
    await prepararBase();
    await crearUsuarioFuncionalDePrueba(USUARIO, 'Sec_Clave_2024!', 'barista');
  });

  after(() => borrarUsuarioDePrueba(USUARIO));

  test('CA-4/5: los mensajes de login son genéricos (sin enumeración de usuarios)', async () => {
    const http = request(app);
    const esperado = {
      errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }],
      data: null,
    };
    for (const usuario of ['usuario-que-no-existe-xyz', USUARIO]) {
      const res = await enviarGraphql(http, credencialesGraphqlTp4(usuario, 'contraseña-equivocada'));
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, esperado);
      assert.equal(res.headers['set-cookie'], undefined);
    }
  });
});
