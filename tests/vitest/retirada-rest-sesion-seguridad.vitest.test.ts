import request from 'supertest';
import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import app from '../../src/app';
import { almacenIntentos, LIMITE_INTENTOS, VENTANA_MS } from '../../src/middleware/limiteLogin';
import { sesiones } from '../../src/middleware/sesion';
import type { Usuario } from '../../src/tipos';

const dobles = vi.hoisted(() => ({
  autenticar: vi.fn<(usuario: string, contrasena: string) => Promise<Usuario | null>>(),
  mkdir: vi.fn(),
  escribir: vi.fn(),
}));

// Apollo y Vitest deben resolver la misma instancia de GraphQL, como en dataloader-pedidos.
vi.mock('graphql', async () => {
  const { createRequire } = await import('node:module');
  return createRequire(__filename)('graphql') as typeof import('graphql');
});

vi.mock('../../src/services/usuarios.service', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/services/usuarios.service')>(),
  autenticar: dobles.autenticar,
}));

vi.mock('fs', async importOriginal => {
  const fs = await importOriginal<typeof import('fs')>();
  const aislado = { ...fs, mkdirSync: dobles.mkdir, writeFileSync: dobles.escribir };
  return { ...aislado, default: aislado };
});

const admin: Usuario = {
  id: 12, username: 'admin-de-prueba', nombre: 'Prueba', rol: 'admin',
  password: 'valor-privado-de-fixture', creado_en: new Date(0),
};
const clave = 'entrada-doble-de-prueba';
const login = 'mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }';
const yo = 'query Sesion { yo { usuario rol } }';
const csrf = 'query Token { csrfToken }';
const logout = 'mutation Salir { logout }';
const datosAdmin = { login: { id: String(admin.id), usuario: admin.username, rol: 'ADMIN' } };
const sinSesion = { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } };
const png = { nombre: 'foto.png', contenidoBase64: Buffer.from('89504e470d0a1a0a', 'hex').toString('base64') };

function graphql(query: string, variables: Record<string, unknown> = {}, cookie?: string) {
  const peticion = request(app).post('/graphql');
  if (cookie) peticion.set('Cookie', cookie);
  return peticion.send({ query, variables });
}

async function iniciar(cookie?: string) {
  const respuesta = await graphql(login, { usuario: admin.username, contrasena: clave }, cookie).expect(200);
  expect(respuesta.body).toEqual({ data: datosAdmin });
  const setCookie: unknown = respuesta.headers['set-cookie'];
  expect(setCookie).toEqual([expect.stringMatching(/^sid=[0-9a-f]{64};/u)]);
  const [cabecera] = setCookie as string[];
  expect(cabecera).toMatch(/;\s*HttpOnly\b/i);
  expect(cabecera).toMatch(/;\s*SameSite=Lax\b/i);
  expect(respuesta.text).not.toContain(admin.password);
  return cabecera.split(';')[0];
}

function subir(cookie: string, token: string) {
  return request(app).post('/api/admin/imagenes').set('Host', 'localhost')
    .set('Origin', 'http://localhost').set('Cookie', cookie).set('X-CSRF-Token', token).send(png);
}

beforeEach(async () => {
  sesiones.clear();
  await almacenIntentos.resetAll();
  dobles.autenticar.mockImplementation(async (usuario, contrasena) =>
    usuario === admin.username && contrasena === clave ? admin : null,
  );
});

afterAll(async () => {
  sesiones.clear();
  await almacenIntentos.resetAll();
  await app.detenerApollo();
});

test('sesión CA-70: login GraphQL conserva identidad y reemplaza la sid previa', async () => {
  const anterior = await iniciar();
  const vigente = await iniciar(anterior);
  expect(vigente).not.toBe(anterior);
  expect(sesiones.has(anterior.slice(4))).toBe(false);
  const { body: cerrada } = await graphql(yo, {}, anterior).expect(200);
  expect(cerrada).toEqual({ data: { yo: null } });
  const { body: actual } = await graphql(yo, {}, vigente).expect(200);
  expect(actual).toEqual({ data: { yo: { usuario: admin.username, rol: 'ADMIN' } } });

  const vieja = await request(app).post('/api/auth/login').send({}).expect(404);
  expect(vieja.body).toEqual({ error: 'Ruta no encontrada.' });
  expect(vieja.headers['set-cookie']).toBeUndefined();
  expect(sesiones.size).toBe(1);
});

test('sesión CA-69/71 e imágenes CA-31: token propio, cambio de identidad y cierre sin escrituras indebidas', async () => {
  const a = await iniciar();
  const { body: datosA } = await graphql(csrf, {}, a).expect(200);
  const tokenA = datosA.data.csrfToken as string;
  const b = await iniciar();
  const { body: datosB } = await graphql(csrf, {}, b).expect(200);
  const tokenB = datosB.data.csrfToken as string;
  expect(tokenA).toMatch(/^[0-9a-f]{64}$/);
  expect(tokenB).toMatch(/^[0-9a-f]{64}$/);
  expect(tokenB).not.toBe(tokenA);

  await subir(b, tokenA).expect(403, { error: 'Token anti-CSRF inválido o faltante.' });
  expect(dobles.mkdir).not.toHaveBeenCalled();
  expect(dobles.escribir).not.toHaveBeenCalled();

  await subir(b, tokenB).expect(201);
  expect(dobles.escribir).toHaveBeenCalledTimes(1);
  const cierre = await graphql(logout, {}, b).expect(200);
  expect(cierre.body).toEqual({ data: { logout: true } });
  expect(cierre.headers['set-cookie']).toEqual([expect.stringMatching(/^sid=;.*Expires=/i)]);
  expect(sesiones.has(b.slice(4))).toBe(false);
  expect(sesiones.has(a.slice(4))).toBe(true);

  await subir(b, tokenB).expect(401, { error: 'Necesitás iniciar sesión.' });
  expect(dobles.mkdir).toHaveBeenCalledTimes(1);
  expect(dobles.escribir).toHaveBeenCalledTimes(1);
});

test('sesión: usuario inexistente y contraseña incorrecta reciben el mismo error público', async () => {
  for (const variables of [
    { usuario: 'usuario-ausente', contrasena: clave },
    { usuario: admin.username, contrasena: 'otra-entrada' },
  ]) {
    const respuesta = await graphql(login, variables).expect(200);
    expect(respuesta.body).toEqual({ data: null, errors: [sinSesion] });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
  }
  expect(sesiones.size).toBe(0);
});

test('sesión CA-8: recupera el login después de la ventana en el mismo origen', async () => {
  const tiempo = Date.now();
  const reloj = vi.spyOn(Date, 'now').mockReturnValue(tiempo);
  for (let i = 0; i < LIMITE_INTENTOS; i++) {
    const respuesta = await graphql(login, { usuario: admin.username, contrasena: 'entrada-incorrecta' }).expect(200);
    expect(respuesta.body).toEqual({ data: null, errors: [sinSesion] });
  }
  const bloqueado = await graphql(login, { usuario: admin.username, contrasena: clave });
  expect(bloqueado.body.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS');
  expect(bloqueado.headers['set-cookie']).toBeUndefined();
  expect(dobles.autenticar).toHaveBeenCalledTimes(LIMITE_INTENTOS);
  reloj.mockReturnValue(tiempo + VENTANA_MS + 1);
  await iniciar();
  expect(dobles.autenticar).toHaveBeenCalledTimes(LIMITE_INTENTOS + 1);
});

test('sesión vencida: GraphQL elimina la sid y deniega el acceso administrativo', async () => {
  const vencida = { usuario: admin, csrfToken: 'fixture', creadaEn: 0, expiraEn: Date.now() - 1 };
  sesiones.set('vencida-yo', vencida);
  expect((await graphql(yo, {}, 'sid=vencida-yo').expect(200)).body).toEqual({ data: { yo: null } });
  expect(sesiones.has('vencida-yo')).toBe(false);
  sesiones.set('vencida-administracion', vencida);
  expect((await graphql('query Usuarios { usuarios { id } }', {}, 'sid=vencida-administracion')).body)
    .toEqual({ data: null, errors: [sinSesion] });
  expect(sesiones.has('vencida-administracion')).toBe(false);
});


test('cookies CA-9: Apollo rechaza un cierre con transporte simple y conserva la sesión', async () => {
  const cookie = await iniciar();
  for (const cabecera of ['x=%; ' + cookie, cookie + '; x=%']) {
    const respuesta = await request(app).post('/graphql').set('Cookie', cabecera)
      .type('text/plain').send(JSON.stringify({ query: logout })).expect(400);
    expect(respuesta.body).toEqual({
      errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    expect(respuesta.headers['set-cookie']).toBeUndefined();
    expect(sesiones.has(cookie.slice(4))).toBe(true);
  }
});

test('imágenes CA-11: Referer ajeno y control de origen previo a la sesión impiden escribir', async () => {
  const cookie = await iniciar();
  const { body } = await graphql(csrf, {}, cookie).expect(200);
  const csrfToken = body.data.csrfToken as string;

  await request(app).post('/api/admin/imagenes').set('Host', 'localhost')
    .set('Referer', 'https://otro.example/panel').set('Cookie', cookie)
    .set('X-CSRF-Token', csrfToken).send(png).expect(403, { error: 'Origen no permitido (CSRF).' });
  await request(app).post('/api/admin/imagenes').set('Host', 'localhost')
    .set('Origin', 'https://otro.example').send(png).expect(403, { error: 'Origen no permitido (CSRF).' });
  expect(dobles.mkdir).not.toHaveBeenCalled();
  expect(dobles.escribir).not.toHaveBeenCalled();
});
