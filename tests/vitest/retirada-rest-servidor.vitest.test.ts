import { basename, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { Pool } from 'pg';
import app from '../../src/app';
import config from '../../src/config';
import { pool } from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import type { Rol } from '../../src/tipos';

const efectos = vi.hoisted(() => ({
  mkdir: vi.fn(),
  escribir: vi.fn(),
  spawn: vi.fn(() => { throw new Error('El proceso de conectividad está bloqueado en RED.'); }),
}));

vi.mock('fs', async importOriginal => {
  const real = await importOriginal<typeof import('fs')>();
  const aislado = { ...real, mkdirSync: efectos.mkdir, writeFileSync: efectos.escribir };
  return { ...aislado, default: aislado };
});
vi.mock('child_process', async importOriginal => ({
  ...await importOriginal<typeof import('child_process')>(),
  spawn: efectos.spawn,
}));

const noEncontrada = { error: 'Ruta no encontrada.' };
const tokenInvalido = { error: 'Token anti-CSRF inválido o faltante.' };
const urlImagenes = '/api/admin/imagenes';
const urlAnterior = '/api/admin/subir-archivo';
const png = Buffer.from('89504e470d0a1a0a', 'hex');
const jpeg = Buffer.from('ffd8ffe0', 'hex');
const webp = Buffer.from('524946460000000057454250', 'hex');
const pngMaximo = Buffer.concat([png, Buffer.alloc(700 * 1024 - png.length)]);

type Metodo = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Cuerpo = Record<string, unknown>;

function sesionDe(id: number, rol: Rol = 'admin') {
  const sid = 'sesion-red-' + id;
  const token = String(id).padStart(64, '0');
  sesiones.set(sid, {
    usuario: { id, username: 'usuario-red-' + id, nombre: null, rol },
    csrfToken: token,
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  return { cookie: 'sid=' + sid, token };
}

type SesionPrueba = ReturnType<typeof sesionDe>;

function agente(sesion?: SesionPrueba) {
  const http = request.agent(app).set('Host', 'localhost').set('Origin', 'http://localhost');
  if (sesion) http.set('Cookie', sesion.cookie).set('X-CSRF-Token', sesion.token);
  return http;
}

function imagen(nombre: string, contenido: Buffer) {
  return { nombre, contenidoBase64: contenido.toString('base64') };
}

async function comprobar404(peticion: request.Test) {
  const res = await peticion.expect(404).expect('Content-Type', /application\/json/);
  expect(res.body).toEqual(noEncontrada);
  expect(res.headers['set-cookie']).toBeUndefined();
  expect(res.headers['x-csrf-token']).toBeUndefined();
}

beforeAll(async () => {
  // Falla antes de enviar HTTP si la app no quedó vinculada a la guarda de Vitest.
  const pgReal = await vi.importActual<typeof import('pg')>('pg');
  expect(Pool).not.toBe(pgReal.Pool);
  expect(pool).toBeInstanceOf(Pool);
  expect(pool).not.toBeInstanceOf(pgReal.Pool);
  await expect(pool.query('SELECT 1')).rejects.toThrow(/PostgreSQL están deshabilitadas/);
});

beforeEach(() => {
  sesiones.clear();
});

afterAll(async () => {
  sesiones.clear();
  await app.detenerApollo();
});

test('CA-2: conserva salud y el 404 JSON de /api', async () => {
  const salud = await agente().get('/api/salud').expect(200);
  expect(salud.body).toMatchObject({ ok: true, servicio: 'cafeteria-origen' });
  await comprobar404(agente().get('/api/inexistente-retirada'));
});

test('CA-24: el límite de GraphQL no cambia el 404 JSON de /api', async () => {
  const cuerpo = '{}' + ' '.repeat(100 * 1024 - 1);
  await agente().post('/graphql').type('json').send(cuerpo).expect(413);
  await comprobar404(agente().post('/api/inexistente-retirada').type('json').send(cuerpo));
});

const inventario: ReadonlyArray<readonly [Metodo, string, Cuerpo?]> = [
  ['post', '/api/auth/login', { username: 'usuario-red', password: 'entrada-de-prueba' }],
  ['post', '/api/auth/logout', {}],
  ['get', '/api/auth/yo'],
  ['get', '/api/productos'],
  ['get', '/api/productos/variedades'],
  ['get', '/api/productos/1'],
  ['get', '/api/pedidos'],
  ['get', '/api/pedidos/1'],
  ['post', '/api/pedidos', { mesa: '1', cliente: 'Prueba', items: [{ productoId: 1, cantidad: 1 }] }],
  ['patch', '/api/pedidos/1/estado', { estado: 'preparando' }],
  ['get', '/api/reportes/facturacion'],
  ['get', '/api/reportes/cantidad-vendida'],
  ['get', '/api/reportes/mas-vendido'],
  ['get', '/api/reportes/ticket-promedio'],
  ['get', '/api/reportes/ventas-por-variedad'],
  ['get', '/api/comentarios'],
  ['post', '/api/comentarios', { autor: 'Prueba', texto: 'Reseña de prueba', calificacion: 5 }],
  ['delete', '/api/comentarios/1'],
  ['get', '/api/admin/usuarios'],
  ['put', '/api/admin/usuarios/1', { nombre: 'Prueba' }],
  ['post', '/api/admin/cambiar-contrasena', { nueva: 'EntradaDePrueba2026' }],
  ['post', '/api/admin/productos', { nombre: 'Prueba', tipo: 'espresso', precio_base: 1000, precio_por_gramo: 0 }],
  ['put', '/api/admin/productos/1', { nombre: 'Prueba' }],
  ['delete', '/api/admin/productos/1'],
  ['post', '/api/admin/probar-conexion', { host: '127.0.0.1' }],
  ['get', '/api/_diagnostico'],
];

test.each(['anónimo', 'ADMIN'] as const)(
  'CA-29: todas las rutas retiradas responden 404 JSON al agente %s sin efectos',
  async perfil => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const sql = vi.spyOn(pool, 'query');
    const conexion = vi.spyOn(pool, 'connect');
    const desviaciones: string[] = [];

    for (const [metodo, ruta, cuerpo] of inventario) {
      // Renovar la fixture entre peticiones evita que el logout heredado oculte otras rutas.
      sesiones.clear();
      const http = agente(perfil === 'ADMIN' ? sesionDe(90) : undefined);
      const antes = structuredClone(sesiones);
      const consulta = http[metodo](ruta);
      const diagnostico = ruta === '/api/_diagnostico' ? vi.spyOn(process, 'uptime') : undefined;
      const intentosAntes = sql.mock.calls.length + conexion.mock.calls.length;
      const res = await (cuerpo ? consulta.send(cuerpo) : consulta);
      const contexto = metodo.toUpperCase() + ' ' + ruta;
      const problemas: string[] = [];
      if (res.status !== 404 || res.type !== 'application/json' ||
          !isDeepStrictEqual(res.body, noEncontrada)) problemas.push('respuesta ' + res.status);
      if (res.headers['set-cookie'] !== undefined || res.headers['x-csrf-token'] !== undefined ||
          !isDeepStrictEqual(sesiones, antes)) problemas.push('efecto de sesión');
      if (sql.mock.calls.length + conexion.mock.calls.length > intentosAntes) problemas.push('intento de SQL');
      if (diagnostico?.mock.calls.length) problemas.push('diagnóstico invocado');
      diagnostico?.mockRestore();
      if (problemas.length) desviaciones.push(contexto + ' — ' + problemas.join(', '));
    }

    expect.soft(efectos.spawn, 'ejecución de conectividad').not.toHaveBeenCalled();
    expect.soft(efectos.mkdir, 'creación del directorio de subidas').not.toHaveBeenCalled();
    expect.soft(efectos.escribir, 'escritura de imagen').not.toHaveBeenCalled();
    expect(desviaciones).toEqual([]);
  },
);

test('CA-29: los montajes de Express bajo /api se limitan a salud, imágenes y el 404 común', () => {
  type CapaExpress = { regexp: RegExp; route?: { path: string; methods: Record<string, boolean> } };
  const { _router } = app as unknown as { _router: { stack: CapaExpress[] } };
  const bajoApi = _router.stack.filter(capa => capa.regexp.source.replaceAll('\\/', '/').startsWith('^/api'));
  const rutas = bajoApi.flatMap(({ route }) =>
    route ? Object.keys(route.methods).map(metodo => metodo + ' ' + route.path) : [],
  );
  const montajes = bajoApi.filter(capa => !capa.route).map(capa => capa.regexp.source.replaceAll('\\/', '/'));
  expect.soft(rutas.sort()).toEqual(['get /api/salud', 'post /api/admin/imagenes']);
  expect(montajes).toEqual(['^/api/?(?=/|$)']);
});

describe('CA-29: conserva el contrato de imagen y sesión', () => {
  test.each([
    ['CA-1 PNG', 'foto.png', png, 'png'],
    ['CA-2 JPG', 'foto.jpg', jpeg, 'jpg'],
    ['CA-2 JPEG', 'foto.jpeg', jpeg, 'jpg'],
    ['CA-2 WEBP', 'foto.webp', webp, 'webp'],
    ['CA-6 límite de 700 KiB', 'foto.png', pngMaximo, 'png'],
    ['CA-9 nombre generado y confinamiento', '../../pwned-imagenes.png', png, 'png'],
  ] as const)('imagenes-ruta %s', async (_caso, nombre, datos, extension) => {
    const res = await agente(sesionDe(1)).post(urlImagenes).send(imagen(nombre, datos)).expect(201);
    const url: unknown = res.body.url;
    expect(url).toMatch(new RegExp('^/uploads/[0-9a-f]{32}\\.' + extension + '$'));
    expect(res.body).toEqual({ mensaje: 'Archivo subido.', url, bytes: datos.length });
    expect(efectos.mkdir).toHaveBeenCalledExactlyOnceWith(config.uploadsDir, { recursive: true });
    expect(efectos.escribir).toHaveBeenCalledExactlyOnceWith(
      join(config.uploadsDir, basename(String(url))), datos, { flag: 'wx' },
    );
  });

  test.each([
    ['CA-3 entradas faltantes, vacías o de otro tipo', [
      { contenidoBase64: png.toString('base64') }, { nombre: 'foto.png' }, imagen('', png),
      imagen('foto.png', Buffer.alloc(0)), { nombre: 1, contenidoBase64: png.toString('base64') },
      { nombre: 'foto.png', contenidoBase64: 1 },
    ], 'Falta el archivo.'],
    ['CA-4 extensión', ['foto.html', 'foto.svg', 'foto.gif', 'foto'].map(nombre => imagen(nombre, png)),
      'Formato de archivo no permitido.'],
    ['CA-5 base64', ['!', 'YQ='].map(contenidoBase64 => ({ nombre: 'foto.png', contenidoBase64 })),
      'El contenido del archivo no es válido.'],
    ['CA-6 tamaño', [imagen('foto.png', Buffer.concat([pngMaximo, Buffer.alloc(1)]))],
      'El archivo supera el tamaño permitido o está vacío.'],
    ['CA-7 contenido', [imagen('foto.png', Buffer.from('texto'))], 'El contenido no corresponde a una imagen permitida.'],
    ['CA-8 discrepancia', [imagen('foto.png', jpeg), imagen('foto.webp', png)],
      'La extensión no coincide con el contenido.'],
  ] as const)('imagenes-ruta %s rechaza sin escribir', async (_caso, cuerpos, error) => {
    const http = agente(sesionDe(1));
    for (const cuerpo of cuerpos) {
      await http.post(urlImagenes).send(cuerpo).expect(400, { error });
    }
    expect(efectos.mkdir).not.toHaveBeenCalled();
    expect(efectos.escribir).not.toHaveBeenCalled();
  });

  test('imagenes-ruta CA-10/11: exige sesión, rol, origen y token sin escribir ante rechazo', async () => {
    const cuerpo = imagen('foto.png', png);
    await agente().post(urlImagenes).send(cuerpo).expect(401, { error: 'Necesitás iniciar sesión.' });
    for (const rol of ['cliente', 'mozo', 'barista'] as const) {
      await agente(sesionDe(2, rol)).post(urlImagenes).send(cuerpo)
        .expect(403, { error: 'No tenés permisos para esta operación.' });
    }
    const admin = sesionDe(1);
    await agente().post(urlImagenes).set('Cookie', admin.cookie).send(cuerpo).expect(403, tokenInvalido);
    for (const invalido of ['f'.repeat(admin.token.length), admin.token + '0']) {
      await agente(admin).post(urlImagenes).set('X-CSRF-Token', invalido).send(cuerpo).expect(403, tokenInvalido);
    }
    await agente(admin).post(urlImagenes).set('Origin', 'https://otro.example').send(cuerpo)
      .expect(403, { error: 'Origen no permitido (CSRF).' });
    expect(efectos.mkdir).not.toHaveBeenCalled();
    expect(efectos.escribir).not.toHaveBeenCalled();
  });

  test.each(['anónimo', 'ADMIN'] as const)('imagenes-ruta CA-12: el nombre anterior responde 404 a %s', async perfil => {
    const http = agente(perfil === 'ADMIN' ? sesionDe(1) : undefined);
    await comprobar404(http.post(urlAnterior).send(imagen('foto.png', png)));
    expect(efectos.escribir).not.toHaveBeenCalled();
  });

  test('sesión CA-31: el token obtenido por GraphQL solo autoriza a su sesión', async () => {
    const a = sesionDe(1);
    const b = sesionDe(2);
    const antes = structuredClone(sesiones);
    const tokens: string[] = [];
    for (const sesion of [a, b, a]) {
      const res = await agente().post('/graphql').set('Cookie', sesion.cookie)
        .send({ query: 'query ObtenerCsrfToken { csrfToken }' }).expect(200);
      expect(res.body).toEqual({ data: { csrfToken: sesion.token } });
      expect(res.headers['set-cookie']).toBeUndefined();
      tokens.push(res.body.data.csrfToken);
    }

    const cuerpo = imagen('foto.png', png);
    await agente(b).post(urlImagenes).set('X-CSRF-Token', tokens[0]).send(cuerpo).expect(403, tokenInvalido);
    expect(efectos.mkdir).not.toHaveBeenCalled();
    expect(efectos.escribir).not.toHaveBeenCalled();
    await agente(b).post(urlImagenes).set('X-CSRF-Token', tokens[1]).send(cuerpo).expect(201);
    expect(efectos.escribir).toHaveBeenCalledTimes(1);
    expect(sesiones).toEqual(antes);
  });

  test.each(['anónimo', 'ADMIN'] as const)('sesión CA-32: el GET anterior responde 404 a %s', async perfil => {
    const http = agente(perfil === 'ADMIN' ? sesionDe(1) : undefined);
    const antes = structuredClone(sesiones);
    await comprobar404(http.get('/api/auth/csrf-token'));
    expect(sesiones).toEqual(antes);
  });
});
