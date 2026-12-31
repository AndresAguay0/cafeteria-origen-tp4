import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests de seguridad de las reseñas por GraphQL (change resenas): permisos, validación de la
 * entrada y límite del listado.
 *
 * Usan la app real, con el esquema y los resolvers reales. La base es la misma que usa la
 * app: las filas se crean con autores propios y se borran al terminar, por autor. Las que
 * crea crearResena se borran también por id, por si el autor no es el esperado.
 *
 * Las sesiones se arman directamente en el Map `sesiones`: el autor y el rol salen de la
 * sesión, así que no hace falta crear usuarios ni iniciar sesión.
 */

/** Nombre del usuario de las sesiones de prueba y autor de las filas insertadas por SQL. */
const AUTOR_PRUEBA = 'sec_resenas';
const USERNAME_PRUEBA = 'sec_resenas_username';
/** Autor que intenta imponer el cliente en CA-10. */
const AUTOR_FALSO = 'sec_resenas_falso';

const CREAR = `
  mutation Crear($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje }
  }
`;

const CREAR_CON_AUTOR = `
  mutation Crear($texto: String!, $puntaje: Int!, $autor: String!) {
    crearResena(texto: $texto, puntaje: $puntaje, autor: $autor) { id autor texto puntaje }
  }
`;

const ELIMINAR = 'mutation Eliminar($id: ID!) { eliminarResena(id: $id) }';

const ENTRADA_INVALIDA = [
  { message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } },
];

const SIN_SESION = [
  { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } },
];

const SIN_PERMISO = [
  { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } },
];

/** Ids de las sesiones abiertas por los tests, para cerrarlas al terminar. */
const sids: string[] = [];

/** Ids de las reseñas que creó crearResena, para borrarlas al terminar. */
const idsCreados: string[] = [];

/** Abre una sesión con el rol indicado y devuelve su cookie `sid=valor`. */
function abrirSesion(rol: Rol): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id: 9002, username: USERNAME_PRUEBA, rol, nombre: AUTOR_PRUEBA },
    csrfToken: 'token-prueba',
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  sids.push(sid);
  return `sid=${sid}`;
}

/** Ejecuta una operación, con la cookie indicada o sin sesión si es `null`. */
async function ejecutar(
  cookie: string | null,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<request.Response> {
  const peticion = request(app).post('/graphql');
  if (cookie !== null) peticion.set('Cookie', cookie);
  const res = await peticion.send({ query, variables });
  const id: string | undefined = res.body.data?.crearResena?.id;
  if (id !== undefined) idsCreados.push(id);
  return res;
}

/** Inserta una reseña por SQL y devuelve su id. */
async function insertarResena(): Promise<string> {
  const { rows } = await db.query<{ id: number }>(
    'INSERT INTO comentarios (autor, texto, calificacion) VALUES ($1, $2, $3) RETURNING id',
    [AUTOR_PRUEBA, 'Reseña existente', 4]
  );
  return String(rows[0].id);
}

/** Texto guardado en la fila con ese id, o `undefined` si la fila no está. */
async function buscarTexto(id: string): Promise<string | undefined> {
  const { rows } = await db.query<{ texto: string }>(
    'SELECT texto FROM comentarios WHERE id = $1',
    [id]
  );
  return rows[0]?.texto;
}

async function contarFilas(): Promise<number> {
  const { rows } = await db.query<{ total: number }>(
    'SELECT count(*)::int AS total FROM comentarios'
  );
  return rows[0].total;
}

/**
 * Comprueba que la operación se rechace con esos errores, que la respuesta no traiga datos
 * y que la cantidad de reseñas de la base no cambie.
 */
async function comprobarRechazo(
  operacion: () => Promise<request.Response>,
  errores: typeof ENTRADA_INVALIDA,
  caso: string
): Promise<request.Response> {
  const filas = await contarFilas();
  const res = await operacion();
  assert.deepEqual(res.body.errors, errores, caso);
  assert.equal(res.body.data ?? null, null, `${caso}: la respuesta no tiene que traer datos`);
  assert.equal(await contarFilas(), filas, `${caso}: la cantidad de reseñas no tiene que cambiar`);
  return res;
}

describe('Seguridad · Reseñas por GraphQL', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    for (const sid of sids) sesiones.delete(sid);
    await db.query('DELETE FROM comentarios WHERE autor = ANY($1) OR id = ANY($2::int[])', [
      [AUTOR_PRUEBA, USERNAME_PRUEBA, AUTOR_FALSO],
      idsCreados,
    ]);
  });

  // ---------- resenas ----------

  test('CA-5: rechaza limit 0, -1 y 101 con BAD_USER_INPUT', async () => {
    await insertarResena();
    for (const limit of [0, -1, 101]) {
      await comprobarRechazo(
        () => ejecutar(null, `{ resenas(limit: ${limit}) { id } }`),
        ENTRADA_INVALIDA,
        `limit ${limit}`
      );
    }
  });

  // ---------- crearResena ----------

  test('CA-7: rechaza crearResena sin sesión con UNAUTHENTICATED', async () => {
    // Con datos inválidos también responde UNAUTHENTICATED: la sesión se controla primero.
    const casos = [
      { texto: 'Muy rico todo', puntaje: 5 },
      { texto: '', puntaje: 0 },
    ];
    for (const variables of casos) {
      await comprobarRechazo(
        () => ejecutar(null, CREAR, variables),
        SIN_SESION,
        JSON.stringify(variables)
      );
    }
  });

  test('CA-10: rechaza un autor enviado por el cliente con BAD_USER_INPUT', async () => {
    const cookie = abrirSesion('cliente');
    await comprobarRechazo(
      () =>
        ejecutar(cookie, CREAR_CON_AUTOR, {
          texto: 'Muy rico todo',
          puntaje: 5,
          autor: AUTOR_FALSO,
        }),
      ENTRADA_INVALIDA,
      'con autor'
    );
  });

  test('CA-12: rechaza un texto vacío o de solo espacios con BAD_USER_INPUT', async () => {
    const cookie = abrirSesion('cliente');
    for (const texto of ['', '   ', '\t\t', '\n\n', ' \t\r\n ']) {
      await comprobarRechazo(
        () => ejecutar(cookie, CREAR, { texto, puntaje: 5 }),
        ENTRADA_INVALIDA,
        `texto ${JSON.stringify(texto)}`
      );
    }
  });

  test('CA-13: rechaza un texto de 501 caracteres con BAD_USER_INPUT', async () => {
    const cookie = abrirSesion('cliente');
    const res = await comprobarRechazo(
      () => ejecutar(cookie, CREAR, { texto: 'x'.repeat(501), puntaje: 5 }),
      ENTRADA_INVALIDA,
      '501 caracteres'
    );
    assert.ok(!res.text.includes('xxx'), 'la respuesta no tiene que repetir el texto enviado');
  });

  test('CA-16: rechaza un texto con el carácter nulo con BAD_USER_INPUT', async () => {
    const cookie = abrirSesion('cliente');
    await comprobarRechazo(
      () => ejecutar(cookie, CREAR, { texto: 'a\u0000b', puntaje: 5 }),
      ENTRADA_INVALIDA,
      'con U+0000'
    );
  });

  test('CA-17: guarda como texto literal el marcado y el SQL', async () => {
    const anterior = await insertarResena();
    const texto = `<script>alert("xss")</script> & 'comillas' '); DROP TABLE comentarios; --`;

    const res = await ejecutar(abrirSesion('cliente'), CREAR, { texto, puntaje: 5 });

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.crearResena.texto, texto);
    assert.equal(await buscarTexto(res.body.data.crearResena.id), texto);
    assert.equal(await buscarTexto(anterior), 'Reseña existente');
  });

  test('CA-19: rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT', async () => {
    const cookie = abrirSesion('cliente');
    for (const puntaje of [0, 6, -1, 4.5, '5']) {
      await comprobarRechazo(
        () => ejecutar(cookie, CREAR, { texto: 'Muy rico todo', puntaje }),
        ENTRADA_INVALIDA,
        `puntaje ${JSON.stringify(puntaje)}`
      );
    }
  });

  // ---------- eliminarResena ----------

  test('CA-21: rechaza eliminarResena sin sesión con UNAUTHENTICATED', async () => {
    const existente = await insertarResena();
    // Con un id mal formado también: la sesión se controla antes de validar.
    for (const id of [existente, 'abc']) {
      await comprobarRechazo(() => ejecutar(null, ELIMINAR, { id }), SIN_SESION, `id ${id}`);
    }
    assert.notEqual(await buscarTexto(existente), undefined, 'la reseña tiene que seguir');
  });

  test('CA-22: rechaza eliminarResena con otro rol con FORBIDDEN', async () => {
    const existente = await insertarResena();
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    for (const rol of roles) {
      const cookie = abrirSesion(rol);
      // Con un id mal formado también: el rol se controla antes de validar.
      for (const id of [existente, 'abc']) {
        await comprobarRechazo(
          () => ejecutar(cookie, ELIMINAR, { id }),
          SIN_PERMISO,
          `${rol}, id ${id}`
        );
      }
    }
    assert.notEqual(await buscarTexto(existente), undefined, 'la reseña tiene que seguir');
  });

  test('CA-24: rechaza un id mal formado con BAD_USER_INPUT', async () => {
    const cookie = abrirSesion('admin');
    for (const id of ['0', '-1', 'abc', '1.5', '1e1', '', '2147483648']) {
      await comprobarRechazo(
        () => ejecutar(cookie, ELIMINAR, { id }),
        ENTRADA_INVALIDA,
        `id ${JSON.stringify(id)}`
      );
    }
  });
});
