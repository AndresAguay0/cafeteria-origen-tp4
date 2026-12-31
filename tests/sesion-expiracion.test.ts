import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Request } from 'express';
import request from 'supertest';
import app from '../src/app';
import { obtenerSesion, sesiones } from '../src/middleware/sesion';

test('una sesión vencida se rechaza y elimina', () => {
  const id = 'prueba-expiracion';

  sesiones.set(id, {
    usuario: {
      id: 1,
      username: 'prueba',
      nombre: 'Prueba',
      rol: 'admin',
    },
    creadaEn: Date.now() - 60 * 60 * 1000,
    expiraEn: Date.now() - 1000,
    csrfToken: 'test-token'
  });

  const req = {
    headers: { cookie: `sid=${id}` },
  } as Request;

  assert.equal(obtenerSesion(req), null);
  assert.equal(sesiones.has(id), false);
});

test('una sesión vencida devuelve yo null y no accede a usuarios', async (t) => {
  const casos = [
    { id: 'yo-expirado', query: 'query IdentidadVencida { yo { id } }', body: { data: { yo: null } } },
    {
      id: 'usuarios-expirado',
      query: 'query UsuariosSinSesionVigente { usuarios { id } }',
      body: { data: null, errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }] },
    },
  ];
  for (const { id, query, body } of casos) {
    sesiones.set(id, {
      usuario: { id: 1, username: 'admin', nombre: 'Administrador', rol: 'admin' },
      creadaEn: Date.now() - 60 * 60 * 1000,
      expiraEn: Date.now() - 1000,
      csrfToken: 'test-token',
    });
    t.after(() => { sesiones.delete(id); });
    const res = await request(app).post('/graphql').set('Cookie', `sid=${id}`).send({ query });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, body);
    assert.equal(sesiones.has(id), false);
  }
});
