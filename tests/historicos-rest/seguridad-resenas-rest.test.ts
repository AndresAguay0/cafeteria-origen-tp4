import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import type { Comentario, Rol } from '../../src/tipos';
import { prepararBase } from '../helpers';

/**
 * Tests de seguridad del borrado de reseñas por REST (change resenas-rest-admin, dec. 41).
 *
 * Usan la app real y la misma base que la app: las reseñas se insertan por SQL y se borran
 * al terminar, por id. Las sesiones se arman directamente en el Map `sesiones`.
 *
 * Hay dos respuestas 403: la del token anti-CSRF, que se controla primero, y la del rol. Por
 * eso cada rechazo comprueba también el mensaje.
 *
 * No usan `deleteConToken` de helpers.ts: manda el token en la URL, y el control anti-CSRF
 * solo lo lee de la cabecera `x-csrf-token` o del cuerpo.
 */

const SIN_SESION = { error: 'Necesitás iniciar sesión.' };
const SIN_PERMISO = { error: 'No tenés permisos para esta operación.' };
const SIN_TOKEN = { error: 'Token anti-CSRF inválido o faltante.' };
const ID_INVALIDO = { error: 'El ID debe ser un entero positivo.' };
const NO_ENCONTRADO = { error: 'Comentario no encontrado.' };

/** Sesión de prueba: su cookie y su token anti-CSRF. */
interface SesionPrueba {
  cookie: string;
  token: string;
}

/** Ids de las sesiones abiertas por los tests, para cerrarlas al terminar. */
const sids: string[] = [];

/** Ids de las reseñas insertadas por los tests, para borrarlas al terminar. */
const idsCreados: number[] = [];

/** Abre una sesión con el rol indicado y un token anti-CSRF propio. */
function abrirSesion(rol: Rol): SesionPrueba {
  const sid = crypto.randomUUID();
  const token = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id: 9003, username: 'sec_resenas_rest', rol, nombre: 'sec_resenas_rest' },
    csrfToken: token,
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  sids.push(sid);
  return { cookie: `sid=${sid}`, token };
}

/** Envía el DELETE con la cookie y el token indicados. Lo que no se indica, no se envía. */
async function borrar(
  id: number | string,
  { cookie, token }: Partial<SesionPrueba> = {}
): Promise<request.Response> {
  const peticion = request(app).delete(`/api/comentarios/${id}`);
  if (cookie !== undefined) peticion.set('Cookie', cookie);
  if (token !== undefined) peticion.set('x-csrf-token', token);
  return peticion;
}

/** Inserta una reseña por SQL y devuelve la fila. */
async function insertarResena(): Promise<Comentario> {
  const { rows } = await db.query<Comentario>(
    'INSERT INTO comentarios (autor, texto, calificacion) VALUES ($1, $2, $3) RETURNING *',
    ['sec_resenas_rest', 'Reseña existente', 4]
  );
  idsCreados.push(rows[0].id);
  return rows[0];
}

async function existe(id: number): Promise<boolean> {
  const { rows } = await db.query('SELECT 1 FROM comentarios WHERE id = $1', [id]);
  return rows.length === 1;
}

/** Comprueba el estado y el cuerpo completo de la respuesta. */
function comprobarRespuesta(
  res: request.Response,
  estado: number,
  cuerpo: { error: string },
  caso: string
): void {
  assert.equal(res.status, estado, `${caso}: estado`);
  assert.deepEqual(res.body, cuerpo, `${caso}: cuerpo`);
}

describe('Seguridad · Borrado de reseñas por REST', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    for (const sid of sids) sesiones.delete(sid);
    await db.query('DELETE FROM comentarios WHERE id = ANY($1::int[])', [idsCreados]);
  });

  test('CA-1: rechaza borrar una reseña sin sesión con 401', async () => {
    const { id } = await insertarResena();

    // Con un id inválido también responde 401: la sesión se controla primero.
    comprobarRespuesta(await borrar(id), 401, SIN_SESION, 'id existente');
    comprobarRespuesta(await borrar('abc'), 401, SIN_SESION, 'id abc');

    assert.equal(await existe(id), true, 'la reseña tiene que seguir en la base');
  });

  test('CA-2: rechaza borrar una reseña con otro rol con 403', async () => {
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    for (const rol of roles) {
      const { id } = await insertarResena();
      const sesion = abrirSesion(rol);

      for (const idEnviado of [id, 'abc']) {
        const caso = `${rol}, id ${idEnviado === id ? 'existente' : idEnviado}`;

        // Sin el token se rechaza por CSRF. Con el token cambia el mensaje: el token enviado
        // es válido, y lo que rechaza es el rol.
        const sinToken = await borrar(idEnviado, { cookie: sesion.cookie });
        comprobarRespuesta(sinToken, 403, SIN_TOKEN, `${caso}, sin token`);

        const conToken = await borrar(idEnviado, sesion);
        comprobarRespuesta(conToken, 403, SIN_PERMISO, `${caso}, con token`);
      }

      assert.equal(await existe(id), true, `${rol}: la reseña tiene que seguir en la base`);
    }
  });

  test('CA-3: un ADMIN borra la reseña', async () => {
    const borrada = await insertarResena();
    const otra = await insertarResena();

    const res = await borrar(borrada.id, abrirSesion('admin'));

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ...borrada, creado_en: borrada.creado_en.toISOString() });
    assert.equal(await existe(borrada.id), false, 'la reseña no tiene que estar en la base');
    assert.equal(await existe(otra.id), true, 'la otra reseña tiene que seguir en la base');
  });

  test('CA-4: un ADMIN recibe 400 con un id inválido y 404 con uno inexistente', async () => {
    const sesion = abrirSesion('admin');

    for (const id of ['0', '-1', 'abc', '1.5']) {
      comprobarRespuesta(await borrar(id, sesion), 400, ID_INVALIDO, `id ${id}`);
    }

    const { id } = await insertarResena();
    await db.query('DELETE FROM comentarios WHERE id = $1', [id]);
    comprobarRespuesta(await borrar(id, sesion), 404, NO_ENCONTRADO, 'reseña ya borrada');
  });

  test('CA-5: rechaza el borrado de un ADMIN sin token anti-CSRF con 403', async () => {
    const { id } = await insertarResena();
    const { cookie } = abrirSesion('admin');

    comprobarRespuesta(await borrar(id, { cookie }), 403, SIN_TOKEN, 'sin token');

    assert.equal(await existe(id), true, 'la reseña tiene que seguir en la base');
  });
});
