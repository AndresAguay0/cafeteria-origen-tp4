import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { before, test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import express from 'express';
import request, { type Response } from 'supertest';

import app from '../src/app';
import { destruirSesion, sesiones } from '../src/middleware/sesion';
import type { Rol, Sesion } from '../src/tipos';

const consulta = 'query ObtenerCsrfToken { csrfToken }';
const consultaConIdentidad = 'query ObtenerCsrfToken { csrfToken yo { usuario } }';
const usados = new Set<string>();
let numeroUsuario = 0;

function reservar(valor = randomBytes(32).toString('hex')): string {
  assert.ok(!usados.has(valor) && !sesiones.has(valor), 'Colisión de identificador o token');
  for (const sesion of sesiones.values()) {
    assert.ok(sesion.csrfToken !== valor, 'Colisión con un token existente');
  }
  usados.add(valor);
  return valor;
}

interface DatosPrueba {
  sid: string;
  sesion: Sesion;
  token: string;
  username: string;
}

async function conSesion(rol: Rol, verificar: (datos: DatosPrueba) => Promise<void>) {
  const sid = reservar();
  const token = reservar();
  const id = ++numeroUsuario;
  const username = `prueba_csrf_${id}`;
  const creadaEn = Date.now() - 1000;
  const sesion: Sesion = {
    usuario: { id, username, nombre: 'Prueba CSRF', rol },
    csrfToken: token,
    creadaEn,
    expiraEn: creadaEn + 30 * 60 * 1000,
  };
  try {
    sesiones.set(sid, sesion);
    await verificar({ sid, sesion, token, username });
  } finally {
    if (sesiones.get(sid) === sesion) sesiones.delete(sid);
  }
}

const codigos = new Set([
  'BAD_USER_INPUT', 'UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND',
  'TOO_MANY_REQUESTS', 'INTERNAL_SERVER_ERROR', 'GRAPHQL_VALIDATION_FAILED', 'BAD_REQUEST',
]);

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

function diagnostico(error: unknown): string {
  if (!esObjeto(error) || !esObjeto(error.extensions)) return 'sin código';
  const codigo = error.extensions.code;
  const seguro = typeof codigo === 'string' && codigos.has(codigo) ? codigo : 'desconocido';
  const fijo = 'Los datos enviados no son válidos.';
  return seguro + (error.message === fijo ? ' / mensaje fijo: ' + fijo : ' / mensaje omitido');
}

async function consultar(query: string, sid?: string) {
  const peticion = request(app).post('/graphql').type('json');
  if (sid !== undefined) peticion.set('Cookie', 'sid=' + sid);
  const respuesta = await peticion.send({ query });
  const cuerpo: unknown = respuesta.body;
  const errores: unknown[] = esObjeto(cuerpo) && Array.isArray(cuerpo.errors) ? cuerpo.errors : [];
  const detalle = `HTTP ${respuesta.status} | GraphQL ${errores.map(diagnostico).join(', ') || 'sin códigos'}`;
  assert.equal(respuesta.status, 200, detalle);
  assert.ok(esObjeto(cuerpo) && !Object.hasOwn(cuerpo, 'errors'), detalle);
  assert.ok(!Object.hasOwn(respuesta.headers, 'set-cookie'), 'Se recibió Set-Cookie');
  return cuerpo;
}

function comprobarAlmacen(esperados: Set<string>) {
  assert.ok(isDeepStrictEqual(new Set(sesiones.keys()), esperados), 'Cambió el conjunto de sesiones');
}

async function comprobarNulo(sid?: string, eliminarAlLeer?: string) {
  const esperados = new Set(sesiones.keys());
  if (eliminarAlLeer !== undefined) esperados.delete(eliminarAlLeer);
  const cuerpo = await consultar(consulta, sid);
  assert.ok(isDeepStrictEqual(cuerpo, { data: { csrfToken: null } }), 'Se esperaba únicamente csrfToken null');
  comprobarAlmacen(esperados);
}

async function comprobarToken(datos: DatosPrueba, conIdentidad = false) {
  const { sid, token, username, sesion } = datos;
  const cuerpo = await consultar(conIdentidad ? consultaConIdentidad : consulta, encodeURIComponent(sid));
  assert.ok(esObjeto(cuerpo.data) && typeof cuerpo.data.csrfToken === 'string', 'Falta el token de tipo cadena');
  assert.ok(cuerpo.data.csrfToken === token, 'El token no corresponde a la sesión');
  const data = conIdentidad ? { csrfToken: token, yo: { usuario: username } } : { csrfToken: token };
  assert.ok(isDeepStrictEqual(cuerpo, { data }), 'Identidad incorrecta o campos inesperados');
  assert.ok(sesiones.get(sid) === sesion && sesion.csrfToken === token, 'Cambió la asociación de sesión y token');
}

before(async () => {
  await conSesion('cliente', async ({ sid, username }) => {
    const cuerpo = await consultar('query ControlSesion { yo { usuario } }', encodeURIComponent(sid));
    assert.ok(isDeepStrictEqual(cuerpo, { data: { yo: { usuario: username } } }), 'Falló el control de yo');
  });
  console.info('Control yo OK');
});

test('CA-24: devuelve csrfToken null sin sesión y no crea una sesión', async () => {
  await comprobarNulo();
});

test('CA-25: devuelve el token y la identidad de la misma sesión vigente', async () => {
  const roles: Rol[] = ['cliente', 'barista', 'mozo', 'admin'];
  for (const rol of roles) {
    await conSesion(rol, datos => comprobarToken(datos, true));
  }
});

test('CA-26: devuelve csrfToken null con cookies de sesión inutilizables', async () => {
  await conSesion('mozo', async ({ sid, sesion, token }) => {
    const desconocida = reservar();
    const alterada = reservar((sid[0] === '0' ? '1' : '0') + sid.slice(1));
    for (const valor of ['', '%', desconocida, alterada]) {
      assert.ok(!sesiones.has(valor), 'La variante inválida coincide con una sesión');
      // El porcentaje debe llegar sin escapar para provocar el error de decodificación.
      await comprobarNulo(valor === '%' ? valor : encodeURIComponent(valor));
      assert.ok(sesiones.get(sid) === sesion && sesion.csrfToken === token, 'Cambió la sesión original');
    }
  });
});

test('CA-27: mantiene aislados los tokens al alternar las sesiones A, B y A', async () => {
  await conSesion('cliente', async a => {
    await conSesion('barista', async b => {
      assert.ok(a.username !== b.username && a.sid !== b.sid && a.token !== b.token, 'Sesiones no independientes');
      for (const datos of [a, b, a]) await comprobarToken(datos);
    });
  });
});

test('CA-28: devuelve csrfToken null para sesiones destruidas o vencidas', async () => {
  await conSesion('cliente', async ({ sid }) => {
    // Express construye la Request real que consume destruirSesion.
    const captura = express();
    captura.post('/', (req, res) => {
      destruirSesion(req);
      res.sendStatus(204);
    });
    const resultado = await request(captura).post('/').set('Cookie', 'sid=' + encodeURIComponent(sid));
    assert.equal(resultado.status, 204);
    assert.ok(!sesiones.has(sid), 'La destrucción no eliminó la sesión');
    await comprobarNulo(encodeURIComponent(sid));
    assert.ok(!sesiones.has(sid), 'Reapareció la sesión destruida');
  });
  await conSesion('cliente', async ({ sid, sesion }) => {
    sesion.expiraEn = Date.now();
    assert.ok(sesiones.has(sid), 'Falta la sesión vencida antes de leerla');
    await comprobarNulo(encodeURIComponent(sid), sid);
    assert.ok(!sesiones.has(sid), 'No se eliminó la sesión vencida');
  });
});

test('CA-29: consultar csrfToken dos veces conserva íntegramente la sesión', async () => {
  await conSesion('admin', async datos => {
    const { sid, sesion } = datos;
    const original = structuredClone(sesion);
    const ids = new Set(sesiones.keys());
    for (let lectura = 1; lectura <= 2; lectura++) {
      await comprobarToken(datos);
      assert.ok(sesiones.get(sid) === sesion, 'Se sustituyó la sesión');
      assert.ok(isDeepStrictEqual(sesion, original), 'Cambió el usuario, el token o las fechas');
      comprobarAlmacen(ids);
    }
  });
});

function comprobarRespuestaRetiro(respuesta: Response) {
  assert.equal(respuesta.status, 404);
  assert.ok(isDeepStrictEqual(respuesta.body, { error: 'Ruta no encontrada.' }),
    'Se esperaba únicamente el error Ruta no encontrada.');
  assert.ok(!Object.hasOwn(respuesta.headers, 'x-csrf-token'), 'Se recibió X-CSRF-Token');
  assert.ok(!Object.hasOwn(respuesta.headers, 'set-cookie'), 'Se recibió Set-Cookie');
}

test('CA-32: GET /api/auth/csrf-token sin sesión devuelve 404 sin token', async () => {
  const ids = new Set(sesiones.keys());
  const respuesta = await request(app).get('/api/auth/csrf-token');
  comprobarAlmacen(ids);
  comprobarRespuestaRetiro(respuesta);
});

test('CA-32: GET /api/auth/csrf-token con sesión válida devuelve 404 sin token', async () => {
  const ids = new Set(sesiones.keys());
  try {
    await conSesion('cliente', async ({ sid, sesion, token }) => {
      const original = structuredClone(sesion);
      const respuesta = await request(app).get('/api/auth/csrf-token')
        .set('Cookie', 'sid=' + encodeURIComponent(sid));

      comprobarAlmacen(new Set([...ids, sid]));
      assert.ok(sesiones.get(sid) === sesion && isDeepStrictEqual(sesion, original), 'Cambió la sesión propia');
      comprobarRespuestaRetiro(respuesta);
      assert.ok(!respuesta.text.includes(token) && !JSON.stringify(respuesta.headers).includes(token),
        'La respuesta expone el token propio');
    });
  } finally {
    comprobarAlmacen(ids);
  }
});
