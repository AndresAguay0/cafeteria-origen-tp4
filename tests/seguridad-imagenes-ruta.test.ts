import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import config from '../src/config';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests de seguridad de la ruta de subida de imágenes del panel (change imagenes-ruta):
 * `POST /api/admin/imagenes` atiende la subida con las validaciones y respuestas de siempre, y
 * `POST /api/admin/subir-archivo` deja de existir.
 *
 * Prueban el backend, no el panel: la sesión y su token se arman en el `Map` `sesiones`, y el
 * token viaja solo en la cabecera `X-CSRF-Token`. Cada petición fija `Host: localhost` y, si el
 * caso no dice otra cosa, `Origin: http://localhost` y el token válido de la sesión.
 *
 * "Sin archivos nuevos" compara la lista de archivos de `config.uploadsDir` antes y después.
 * Toda respuesta 201 con `url` registra el archivo para borrarlo al terminar, también la de la
 * ruta vieja mientras exista.
 *
 * Los tests con varios casos juntan el resultado de todos y los comparan una sola vez, para que
 * el mensaje muestre todos los que fallan.
 */

/** Prefijo de los usuarios de prueba. Distinto del de otros archivos, para no pisar su limpieza. */
const PREFIJO_USUARIO = 'sec_img_usr_';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

/** `Host` de todas las peticiones, y los orígenes que se comparan con él. */
const HOST = 'localhost';
const MISMO_ORIGEN = 'http://localhost';
const ORIGEN_AJENO = 'http://evil.example';

const URL_IMAGENES = '/api/admin/imagenes';
const URL_VIEJA = '/api/admin/subir-archivo';

/** Tamaño máximo de la subida: 700 KiB. */
const MAXIMO_BYTES = 700 * 1024;

/** `url` de una subida aceptada: `/uploads/` + 32 caracteres hex + la extensión. */
const URL_SUBIDA = /^\/uploads\/[0-9a-f]{32}\.(png|jpg|webp)$/;

/** Nombre del archivo que intenta escribir el caso de path traversal (CA-9). */
const NOMBRE_TRAVERSAL = 'pwned-imagenes.png';

/** Lo que importa de un rechazo REST: el status y el campo `error`. */
interface Respuesta {
  status: number;
  error: unknown;
}

const FALTA_ARCHIVO: Respuesta = { status: 400, error: 'Falta el archivo.' };
const FORMATO_NO_PERMITIDO: Respuesta = { status: 400, error: 'Formato de archivo no permitido.' };
const CONTENIDO_INVALIDO: Respuesta = { status: 400, error: 'El contenido del archivo no es válido.' };
const TAMANO_INVALIDO: Respuesta = {
  status: 400,
  error: 'El archivo supera el tamaño permitido o está vacío.',
};
const NO_ES_IMAGEN: Respuesta = {
  status: 400,
  error: 'El contenido no corresponde a una imagen permitida.',
};
const EXTENSION_DISTINTA: Respuesta = {
  status: 400,
  error: 'La extensión no coincide con el contenido.',
};
const SIN_SESION: Respuesta = { status: 401, error: 'Necesitás iniciar sesión.' };
const SIN_PERMISO: Respuesta = { status: 403, error: 'No tenés permisos para esta operación.' };
const TOKEN_INVALIDO: Respuesta = { status: 403, error: 'Token anti-CSRF inválido o faltante.' };
const ORIGEN_NO_PERMITIDO: Respuesta = { status: 403, error: 'Origen no permitido (CSRF).' };
const RUTA_NO_ENCONTRADA: Respuesta = { status: 404, error: 'Ruta no encontrada.' };

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

/** Una sesión de prueba: su cookie `sid=valor` y su token anti-CSRF. */
interface SesionPrueba {
  cookie: string;
  token: string;
}

/**
 * Un POST de subida. `sesion: null` es sin sesión. `token` y `origin` sin indicar usan los
 * valores por defecto (token de la sesión y mismo origen); `null` no manda la cabecera.
 */
interface Peticion {
  url: string;
  sesion: SesionPrueba | null;
  token?: string | null;
  origin?: string;
  cuerpo: Record<string, unknown>;
}

/** Ids de los usuarios creados por los tests. */
const idsUsuarios: number[] = [];

/** Rutas absolutas de los archivos que crearon las subidas aceptadas. */
const archivosCreados: string[] = [];

// ---------- contenidos ----------

/** Buffer que empieza con `cabecera` y se completa con ceros hasta `largo` bytes. */
function completar(cabecera: Buffer, largo: number): Buffer {
  const buffer = Buffer.alloc(largo);
  cabecera.copy(buffer);
  return buffer;
}

const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const FIRMA_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const FIRMA_WEBP = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
]);

function png(largo = 64): Buffer {
  return completar(FIRMA_PNG, largo);
}

function jpeg(largo = 64): Buffer {
  return completar(FIRMA_JPEG, largo);
}

function webp(largo = 64): Buffer {
  return completar(FIRMA_WEBP, largo);
}

function base64(buffer: Buffer): string {
  return buffer.toString('base64');
}

/** Cuerpo de una subida. */
function subida(nombre: unknown, contenido: unknown): Record<string, unknown> {
  return { nombre, contenidoBase64: contenido };
}

// ---------- base y sesiones ----------

/** Token anti-CSRF nuevo, con el mismo formato que genera la app. */
function tokenNuevo(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Tokens incorrectos para una sesión: uno del mismo largo que el válido, que difiere solo en el
 * último carácter, y otro de distinto largo, que es el válido con un carácter de más.
 */
function tokensIncorrectos(valido: string): Record<string, string> {
  const ultimo = valido.endsWith('0') ? '1' : '0';
  return {
    'mismo largo': valido.slice(0, -1) + ultimo,
    'distinto largo': `${valido}0`,
  };
}

async function insertarUsuario(sufijo: string, rol: Rol): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(CLAVE_INICIAL, COSTO_BCRYPT);
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO_USUARIO + sufijo, hash, rol, 'Usuario de prueba']
  );
  idsUsuarios.push(rows[0].id);
  return rows[0];
}

/** Abre una sesión del usuario con un token anti-CSRF propio. */
function abrirSesion({ id, username, nombre, rol }: UsuarioPrueba): SesionPrueba {
  const sid = crypto.randomUUID();
  const token = tokenNuevo();
  sesiones.set(sid, {
    usuario: { id, username, nombre, rol },
    csrfToken: token,
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  return { cookie: `sid=${sid}`, token };
}

// ---------- peticiones ----------

/** Campo `url` del cuerpo de la respuesta, si es un string. */
function urlDe(res: request.Response): string | undefined {
  const url: unknown = res.body?.url;
  return typeof url === 'string' ? url : undefined;
}

/** Ruta absoluta en `config.uploadsDir` del archivo de una `url` `/uploads/<nombre>`. */
function archivoDe(url: string): string {
  return path.join(config.uploadsDir, path.basename(url));
}

/**
 * Envía el POST con `Host: localhost` y las cabeceras que correspondan. Si la respuesta es 201
 * con una `url`, registra el archivo para borrarlo al terminar.
 */
async function enviar(p: Peticion): Promise<request.Response> {
  const peticion = request(app).post(p.url).set('Host', HOST);
  peticion.set('Origin', p.origin ?? MISMO_ORIGEN);
  if (p.sesion !== null) {
    peticion.set('Cookie', p.sesion.cookie);
    const token = p.token === undefined ? p.sesion.token : p.token;
    if (token !== null) peticion.set('X-CSRF-Token', token);
  }
  const res = await peticion.send(p.cuerpo);
  const url = urlDe(res);
  if (res.status === 201 && url !== undefined) archivosCreados.push(archivoDe(url));
  return res;
}

/** Status y campo `error` de la respuesta. */
function respuesta(res: request.Response): Respuesta {
  return { status: res.status, error: res.body?.error };
}

/** Archivos de `config.uploadsDir`, ordenados. Vacío si la carpeta todavía no existe. */
function archivosSubidos(): string[] {
  if (!fs.existsSync(config.uploadsDir)) return [];
  return fs.readdirSync(config.uploadsDir).sort();
}

/**
 * Envía cada caso y comprueba, todos juntos, que reciban esa respuesta y que no aparezca ningún
 * archivo nuevo.
 */
async function comprobarRechazos(
  casos: Record<string, Peticion>,
  esperada: Respuesta
): Promise<void> {
  const antes = archivosSubidos();
  const obtenido: Record<string, Respuesta> = {};
  const esperado: Record<string, Respuesta> = {};
  for (const [caso, peticion] of Object.entries(casos)) {
    obtenido[caso] = respuesta(await enviar(peticion));
    esperado[caso] = esperada;
  }
  assert.deepEqual(obtenido, esperado);
  assert.deepEqual(archivosSubidos(), antes, 'un rechazo no tiene que escribir archivos');
}

describe('Seguridad · Ruta de subida de imágenes del panel', () => {
  let admin: SesionPrueba;

  /** Casos de un ADMIN con sesión contra la ruta nueva, uno por cuerpo. */
  function casosAdmin(cuerpos: Record<string, Record<string, unknown>>): Record<string, Peticion> {
    const casos: Record<string, Peticion> = {};
    for (const [caso, cuerpo] of Object.entries(cuerpos)) {
      casos[caso] = { url: URL_IMAGENES, sesion: admin, cuerpo };
    }
    return casos;
  }

  /** Cierra las sesiones de los usuarios de prueba y borra los usuarios de prueba. */
  async function borrarUsuarios(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO_USUARIO) || idsUsuarios.includes(usuario.id)) {
        sesiones.delete(sid);
      }
    }
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_img\\_usr\\_%'");
    await db.query('DELETE FROM usuarios WHERE id = ANY($1::int[])', [idsUsuarios]);
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarUsuarios();
    admin = abrirSesion(await insertarUsuario('admin1', 'admin'));
  });

  after(async () => {
    for (const archivo of archivosCreados) fs.rmSync(archivo, { force: true });
    await borrarUsuarios();
  });

  // ---------- POST /api/admin/imagenes ----------

  test('CA-1: sube un PNG válido', async () => {
    const contenido = png();

    const res = await enviar({
      url: URL_IMAGENES,
      sesion: admin,
      cuerpo: subida('foto.png', base64(contenido)),
    });

    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.mensaje, 'Archivo subido.');
    const url = urlDe(res) ?? '';
    assert.ok(URL_SUBIDA.test(url) && url.endsWith('.png'), `url inesperada: ${url}`);
    assert.equal(res.body.bytes, contenido.length);
    assert.deepEqual(fs.readFileSync(archivoDe(url)), contenido);
  });

  test('CA-2: acepta JPEG y WEBP', async () => {
    const casos: Record<string, { nombre: string; contenido: Buffer; extension: string }> = {
      'JPEG como .jpg': { nombre: 'foto.jpg', contenido: jpeg(), extension: '.jpg' },
      'JPEG como .jpeg': { nombre: 'foto.jpeg', contenido: jpeg(), extension: '.jpg' },
      'WEBP como .webp': { nombre: 'foto.webp', contenido: webp(), extension: '.webp' },
    };
    const obtenido: Record<string, { status: number; urlValida: boolean; extension: string }> = {};
    const esperado: Record<string, { status: number; urlValida: boolean; extension: string }> = {};

    for (const [caso, { nombre, contenido, extension }] of Object.entries(casos)) {
      const res = await enviar({
        url: URL_IMAGENES,
        sesion: admin,
        cuerpo: subida(nombre, base64(contenido)),
      });
      const url = urlDe(res) ?? '';
      obtenido[caso] = {
        status: res.status,
        urlValida: URL_SUBIDA.test(url),
        extension: path.extname(url),
      };
      esperado[caso] = { status: 201, urlValida: true, extension };
    }

    assert.deepEqual(obtenido, esperado);
  });

  test('CA-3: rechaza un cuerpo sin archivo', async () => {
    const contenido = base64(png());
    await comprobarRechazos(
      casosAdmin({
        'sin nombre': { contenidoBase64: contenido },
        'sin contenidoBase64': { nombre: 'foto.png' },
        'nombre vacío': subida('', contenido),
        'contenidoBase64 vacío': subida('foto.png', ''),
        'nombre que no es string': subida(123, contenido),
        'contenidoBase64 que no es string': subida('foto.png', 123),
      }),
      FALTA_ARCHIVO
    );
  });

  test('CA-4: rechaza una extensión fuera de la lista', async () => {
    const contenido = base64(png());
    await comprobarRechazos(
      casosAdmin({
        '.html': subida('foto.html', contenido),
        '.svg': subida('foto.svg', contenido),
        '.gif': subida('foto.gif', contenido),
        'sin extensión': subida('foto', contenido),
      }),
      FORMATO_NO_PERMITIDO
    );
  });

  test('CA-5: rechaza un contenido que no es base64', async () => {
    await comprobarRechazos(
      casosAdmin({
        'carácter fuera del alfabeto': subida('foto.png', `$${base64(png()).slice(1)}`),
        'largo que no es múltiplo de 4': subida('foto.png', 'iVBORw0KG'),
      }),
      CONTENIDO_INVALIDO
    );
  });

  test('CA-6: aplica el límite de 700 KiB', async () => {
    const enElLimite = await enviar({
      url: URL_IMAGENES,
      sesion: admin,
      cuerpo: subida('limite.png', base64(png(MAXIMO_BYTES))),
    });
    assert.equal(enElLimite.status, 201, JSON.stringify(enElLimite.body));
    assert.equal(enElLimite.body.bytes, MAXIMO_BYTES);

    await comprobarRechazos(
      casosAdmin({ '716.801 bytes': subida('grande.png', base64(png(MAXIMO_BYTES + 1))) }),
      TAMANO_INVALIDO
    );
  });

  test('CA-7: rechaza un contenido que no es una imagen permitida', async () => {
    await comprobarRechazos(
      casosAdmin({
        'script como .png': subida(
          'foto.png',
          base64(Buffer.from('<script>alert(1)</script>', 'utf8'))
        ),
      }),
      NO_ES_IMAGEN
    );
  });

  test('CA-8: rechaza una extensión que no coincide con el contenido', async () => {
    await comprobarRechazos(
      casosAdmin({
        'JPEG como .png': subida('foto.png', base64(jpeg())),
        'PNG como .webp': subida('foto.webp', base64(png())),
      }),
      EXTENSION_DISTINTA
    );
  });

  test('CA-9: ignora el nombre del cliente al guardar', async () => {
    const res = await enviar({
      url: URL_IMAGENES,
      sesion: admin,
      cuerpo: subida(`../../${NOMBRE_TRAVERSAL}`, base64(png())),
    });

    assert.equal(res.status, 201, JSON.stringify(res.body));
    const url = urlDe(res) ?? '';
    assert.ok(URL_SUBIDA.test(url) && url.endsWith('.png'), `url inesperada: ${url}`);
    assert.ok(!url.includes('..') && !url.includes('pwned'), `url inesperada: ${url}`);

    const fuera = [
      path.join(config.uploadsDir, '..', NOMBRE_TRAVERSAL),
      path.join(config.uploadsDir, '..', '..', NOMBRE_TRAVERSAL),
      path.join(process.cwd(), NOMBRE_TRAVERSAL),
      path.join(path.sep, NOMBRE_TRAVERSAL),
    ];
    assert.deepEqual(
      fuera.filter((destino) => fs.existsSync(destino)),
      [],
      'la subida no tiene que escribir fuera de config.uploadsDir'
    );
  });

  test('CA-10: exige sesión y rol admin', async () => {
    const cuerpo = subida('foto.png', base64(png()));

    await comprobarRechazos(
      { 'sin sesión': { url: URL_IMAGENES, sesion: null, cuerpo } },
      SIN_SESION
    );

    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    const casos: Record<string, Peticion> = {};
    for (const rol of roles) {
      const sesion = abrirSesion(await insertarUsuario(`ca10_${rol}`, rol));
      casos[rol] = { url: URL_IMAGENES, sesion, cuerpo };
    }
    await comprobarRechazos(casos, SIN_PERMISO);
  });

  test('CA-11: exige token anti-CSRF y mismo origen', async () => {
    const cuerpo = subida('foto.png', base64(png()));

    const sinTokenValido: Record<string, Peticion> = {
      'sin token': { url: URL_IMAGENES, sesion: admin, token: null, cuerpo },
    };
    for (const [caso, token] of Object.entries(tokensIncorrectos(admin.token))) {
      sinTokenValido[`token de ${caso}`] = { url: URL_IMAGENES, sesion: admin, token, cuerpo };
    }
    await comprobarRechazos(sinTokenValido, TOKEN_INVALIDO);

    await comprobarRechazos(
      {
        'token válido y Origin ajeno': {
          url: URL_IMAGENES,
          sesion: admin,
          origin: ORIGEN_AJENO,
          cuerpo,
        },
      },
      ORIGEN_NO_PERMITIDO
    );
  });

  // ---------- POST /api/admin/subir-archivo ----------

  test('CA-12: la ruta vieja responde 404', async () => {
    await comprobarRechazos(
      {
        'subir-archivo con PNG válido y token válido': {
          url: URL_VIEJA,
          sesion: admin,
          cuerpo: subida('foto.png', base64(png())),
        },
      },
      RUTA_NO_ENCONTRADA
    );
  });
});
