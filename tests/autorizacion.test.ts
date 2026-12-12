import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { GraphQLError } from 'graphql';

import { sesiones } from '../src/middleware/sesion';
import { crearContexto } from '../src/graphql/contexto';
import type { Contexto } from '../src/graphql/contexto';
import { requerirSesion } from '../src/graphql/seguridad';
import type { UsuarioSesion } from '../src/tipos';

/**
 * Tests unitarios de autorización (change autorizacion-rol).
 *
 * No usan la base de datos ni levantan Apollo: no importan tests/helpers.ts,
 * que abre el pool de PostgreSQL. Las sesiones se arman directamente en el
 * Map `sesiones` de src/middleware/sesion.ts.
 */

const SID_PRUEBA = 'sid-prueba-autorizacion';

/** Petición mínima: obtenerSesion solo lee la cabecera Cookie. */
function peticion(cookie?: string): Request {
  const headers = cookie ? { cookie } : {};
  return { headers } as unknown as Request;
}

/** La respuesta no se usa en estos tests. */
const respuesta = {} as unknown as Response;

afterEach(() => {
  sesiones.delete(SID_PRUEBA);
});

test('Requisito Operaciones públicas: el contexto tiene usuario null sin sesión', async () => {
  const ctx = await crearContexto({ req: peticion(), res: respuesta });

  assert.equal(ctx.usuario, null);
});

test('Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión', async () => {
  const usuario: UsuarioSesion = {
    id: 9001,
    username: 'cliente_prueba',
    rol: 'cliente',
    nombre: 'Cliente de prueba',
  };
  sesiones.set(SID_PRUEBA, {
    usuario,
    csrfToken: 'token-prueba',
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });

  const ctx = await crearContexto({ req: peticion(`sid=${SID_PRUEBA}`), res: respuesta });

  assert.deepEqual(ctx.usuario, usuario);
});

// ---------- requerirSesion (tarea 3.1) ----------

/** Contexto armado a mano, sin pasar por crearContexto. */
function contexto(usuario: UsuarioSesion | null): Contexto {
  return { usuario, req: peticion(), res: respuesta };
}

test('Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión', () => {
  assert.throws(
    () => requerirSesion(contexto(null)),
    (err: unknown) => {
      assert.ok(err instanceof GraphQLError, 'el error tiene que ser un GraphQLError');
      assert.equal(err.extensions.code, 'UNAUTHENTICATED');
      assert.equal(err.message, 'Necesitás iniciar sesión.');
      return true;
    }
  );
});

test('Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión', () => {
  const usuario: UsuarioSesion = {
    id: 9002,
    username: 'cliente_prueba_2',
    rol: 'cliente',
    nombre: 'Cliente de prueba 2',
  };

  const resultado = requerirSesion(contexto(usuario));

  assert.deepEqual(resultado, usuario);
});
