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
 * Tests funcionales de las reseñas por GraphQL (change resenas): resenas, crearResena y
 * eliminarResena.
 *
 * Usan la app real, con el esquema y los resolvers reales. La base es la misma que usa la
 * app: las filas se crean con autores propios y se borran al terminar, por autor. Las que
 * crea crearResena se borran también por id, por si el autor no es el esperado.
 *
 * Las sesiones se arman directamente en el Map `sesiones`: el autor y el rol salen de la
 * sesión, así que no hace falta crear usuarios ni iniciar sesión.
 */

/** Nombre del usuario de las sesiones de prueba y autor de las filas insertadas por SQL. */
const AUTOR_PRUEBA = 'func_resenas';
const USERNAME_PRUEBA = 'func_resenas_username';
const AUTOR_REST = 'func_resenas_rest';

/** Fecha fija de las filas insertadas por SQL. */
const CREADO_EN = '2026-03-15T12:34:56.789Z';

const RESENAS = '{ resenas { id autor texto puntaje creadaEn } }';

const CREAR = `
  mutation Crear($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
  }
`;

const ELIMINAR = 'mutation Eliminar($id: ID!) { eliminarResena(id: $id) }';

const ENTRADA_INVALIDA = [
  { message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } },
];

const NO_ENCONTRADO = [
  { message: 'El recurso no existe.', extensions: { code: 'NOT_FOUND' } },
];

/** Reseña tal como la devuelve GraphQL. */
interface ResenaGraphQL {
  id: string;
  autor: string;
  texto: string;
  puntaje: number;
  creadaEn: string;
}

/** Ids de las sesiones abiertas por los tests, para cerrarlas al terminar. */
const sids: string[] = [];

/** Ids de las reseñas que creó crearResena, para borrarlas al terminar. */
const idsCreados: string[] = [];

/** Abre una sesión con el rol y el nombre indicados, y devuelve su cookie `sid=valor`. */
function abrirSesion(rol: Rol, nombre: string | null = AUTOR_PRUEBA): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id: 9001, username: USERNAME_PRUEBA, rol, nombre },
    csrfToken: 'token-prueba',
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  sids.push(sid);
  return `sid=${sid}`;
}

/** Ejecuta una consulta sin sesión. */
function consultar(query: string) {
  return request(app).post('/graphql').send({ query });
}

async function crearResena(
  cookie: string,
  texto: string,
  puntaje = 4
): Promise<request.Response> {
  const res = await request(app)
    .post('/graphql')
    .set('Cookie', cookie)
    .send({ query: CREAR, variables: { texto, puntaje } });
  const id: string | undefined = res.body.data?.crearResena?.id;
  if (id !== undefined) idsCreados.push(id);
  return res;
}

function eliminarResena(cookie: string, id: string) {
  return request(app)
    .post('/graphql')
    .set('Cookie', cookie)
    .send({ query: ELIMINAR, variables: { id } });
}

/** Inserta reseñas por SQL con una sola consulta y devuelve sus ids, de mayor a menor. */
async function insertarResenas(cantidad: number): Promise<string[]> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO comentarios (autor, texto, calificacion, creado_en)
     SELECT $1, 'Reseña ' || n, 4, $2
     FROM generate_series(1, $3::int) AS n
     RETURNING id`,
    [AUTOR_PRUEBA, CREADO_EN, cantidad]
  );
  return rows
    .map((fila) => fila.id)
    .sort((a, b) => b - a)
    .map(String);
}

/** Fila de la base con ese id, o `undefined` si no está. */
async function buscarFila(id: string): Promise<{ autor: string; texto: string } | undefined> {
  const { rows } = await db.query<{ autor: string; texto: string }>(
    'SELECT autor, texto FROM comentarios WHERE id = $1',
    [id]
  );
  return rows[0];
}

async function contarFilas(): Promise<number> {
  const { rows } = await db.query<{ total: number }>(
    'SELECT count(*)::int AS total FROM comentarios'
  );
  return rows[0].total;
}

/** Ids que devolvió `resenas`, en el orden recibido. */
function idsRecibidos(res: request.Response): string[] {
  const resenas: Pick<ResenaGraphQL, 'id'>[] = res.body.data.resenas;
  return resenas.map((r) => r.id);
}

describe('Reseñas por GraphQL', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    for (const sid of sids) sesiones.delete(sid);
    await db.query('DELETE FROM comentarios WHERE autor = ANY($1) OR id = ANY($2::int[])', [
      [AUTOR_PRUEBA, USERNAME_PRUEBA, AUTOR_REST],
      idsCreados,
    ]);
  });

  // ---------- resenas ----------

  test('CA-1: resenas sin sesión devuelve los datos de cada reseña', async () => {
    const texto = 'Muy buen café de Etiopía.';
    const { rows } = await db.query<{ id: number }>(
      `INSERT INTO comentarios (autor, texto, calificacion, creado_en)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [AUTOR_PRUEBA, texto, 4, CREADO_EN]
    );
    const id = String(rows[0].id);

    // Sin cookie: es un visitante sin sesión.
    const res = await consultar(RESENAS);

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    const resenas: ResenaGraphQL[] = res.body.data.resenas;
    assert.deepEqual(
      resenas.find((r) => r.id === id),
      { id, autor: AUTOR_PRUEBA, texto, puntaje: 4, creadaEn: CREADO_EN }
    );
  });

  test('CA-2: resenas devuelve primero las más nuevas', async () => {
    // Las tres tienen la misma fecha: el orden lo da el id.
    const ids = await insertarResenas(3);

    const res = await consultar('{ resenas { id } }');

    assert.equal(res.body.errors, undefined);
    assert.deepEqual(idsRecibidos(res).slice(0, 3), ids);
  });

  describe('con más de 100 reseñas', () => {
    let ids: string[] = [];

    before(async () => {
      ids = await insertarResenas(101);
    });

    test('CA-3: resenas sin limit o con limit null devuelve 50', async () => {
      for (const query of ['{ resenas { id } }', '{ resenas(limit: null) { id } }']) {
        const res = await consultar(query);

        assert.equal(res.body.errors, undefined, query);
        assert.deepEqual(idsRecibidos(res), ids.slice(0, 50), query);
      }
    });

    test('CA-4: resenas acepta limit 1 y 100', async () => {
      for (const limit of [1, 100]) {
        const res = await consultar(`{ resenas(limit: ${limit}) { id } }`);

        assert.equal(res.body.errors, undefined, `limit ${limit}`);
        assert.deepEqual(idsRecibidos(res), ids.slice(0, limit), `limit ${limit}`);
      }
    });
  });

  // ---------- crearResena ----------

  test('CA-6: crearResena con cualquier rol crea la reseña', async () => {
    const roles: Rol[] = ['cliente', 'mozo', 'barista', 'admin'];
    for (const rol of roles) {
      const texto = `Reseña de ${rol}`;
      const res = await crearResena(abrirSesion(rol), texto, 5);

      assert.equal(res.body.errors, undefined, rol);
      const creada: ResenaGraphQL = res.body.data.crearResena;
      assert.equal(creada.texto, texto);
      assert.equal(creada.puntaje, 5);

      const listado = await consultar(RESENAS);
      assert.equal(listado.body.errors, undefined, rol);
      const resenas: ResenaGraphQL[] = listado.body.data.resenas;
      assert.deepEqual(
        resenas.find((r) => r.id === creada.id),
        creada,
        rol
      );
    }
  });

  test('CA-8: el autor es el nombre del usuario de la sesión', async () => {
    const res = await crearResena(abrirSesion('cliente', AUTOR_PRUEBA), 'Con nombre');

    assert.equal(res.body.errors, undefined);
    const creada: ResenaGraphQL = res.body.data.crearResena;
    assert.equal(creada.autor, AUTOR_PRUEBA);
    assert.equal((await buscarFila(creada.id))?.autor, AUTOR_PRUEBA);
  });

  test('CA-9: el autor es el username si el usuario no tiene nombre', async () => {
    for (const nombre of [null, '', '   ']) {
      const caso = `nombre ${JSON.stringify(nombre)}`;
      const res = await crearResena(abrirSesion('cliente', nombre), 'Sin nombre');

      assert.equal(res.body.errors, undefined, caso);
      const creada: ResenaGraphQL = res.body.data.crearResena;
      assert.equal(creada.autor, USERNAME_PRUEBA, caso);
      assert.equal((await buscarFila(creada.id))?.autor, USERNAME_PRUEBA, caso);
    }
  });

  test('CA-11: acepta textos de 1 y de 500 caracteres', async () => {
    const cookie = abrirSesion('cliente');
    for (const largo of [1, 500]) {
      const texto = 'a'.repeat(largo);
      const res = await crearResena(cookie, texto);

      assert.equal(res.body.errors, undefined, `${largo} caracteres`);
      const creada: ResenaGraphQL = res.body.data.crearResena;
      assert.equal((await buscarFila(creada.id))?.texto, texto, `${largo} caracteres`);
    }
  });

  test('CA-14: cuenta los caracteres en puntos de código Unicode', async () => {
    const cookie = abrirSesion('cliente');
    // Cada emoji es un punto de código y dos unidades UTF-16.
    const emoji = '😀';
    assert.equal(emoji.length, 2);

    const aceptada = await crearResena(cookie, emoji.repeat(500));
    assert.equal(aceptada.body.errors, undefined);
    const creada: ResenaGraphQL = aceptada.body.data.crearResena;
    assert.equal((await buscarFila(creada.id))?.texto, emoji.repeat(500));

    const filas = await contarFilas();
    const rechazada = await crearResena(cookie, emoji.repeat(501));
    assert.deepEqual(rechazada.body.errors, ENTRADA_INVALIDA);
    assert.equal(await contarFilas(), filas, 'no se tiene que crear ninguna reseña');
  });

  test('CA-15: los espacios de los extremos cuentan para el máximo y se guardan', async () => {
    const cookie = abrirSesion('cliente');
    const texto = `  \n${'a'.repeat(494)}\n  `;
    assert.equal(texto.length, 500);

    const aceptada = await crearResena(cookie, texto);
    assert.equal(aceptada.body.errors, undefined);
    const creada: ResenaGraphQL = aceptada.body.data.crearResena;
    assert.equal(creada.texto, texto);
    assert.equal((await buscarFila(creada.id))?.texto, texto);

    const filas = await contarFilas();
    const rechazada = await crearResena(cookie, `${texto} `);
    assert.deepEqual(rechazada.body.errors, ENTRADA_INVALIDA);
    assert.equal(await contarFilas(), filas, 'no se tiene que crear ninguna reseña');
  });

  test('CA-18: acepta puntaje 1 y 5', async () => {
    const cookie = abrirSesion('cliente');
    for (const puntaje of [1, 5]) {
      const res = await crearResena(cookie, 'Con puntaje', puntaje);

      assert.equal(res.body.errors, undefined, `puntaje ${puntaje}`);
      assert.equal(res.body.data.crearResena.puntaje, puntaje);
    }
  });

  // ---------- eliminarResena ----------

  test('CA-20: eliminarResena con rol ADMIN borra la reseña', async () => {
    const [id] = await insertarResenas(1);

    const res = await eliminarResena(abrirSesion('admin'), id);

    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data.eliminarResena, true);
    assert.equal(await buscarFila(id), undefined, 'la reseña no tiene que seguir en la base');
  });

  test('CA-23: rechaza un id sin reseña con NOT_FOUND', async () => {
    const cookie = abrirSesion('admin');
    const [id] = await insertarResenas(1);
    const primera = await eliminarResena(cookie, id);
    assert.equal(primera.body.errors, undefined, 'la primera eliminación tiene que funcionar');

    const segunda = await eliminarResena(cookie, id);

    assert.deepEqual(segunda.body.errors, NO_ENCONTRADO);
  });

  // ---------- REST ----------

  test('CA-25: el REST mantiene sus reglas para publicar', async () => {
    const texto = 'a'.repeat(501);

    // Sin cookie: el REST no exige sesión, y el autor lo envía el cliente.
    const aceptada = await request(app)
      .post('/api/comentarios')
      .send({ autor: AUTOR_REST, texto: `  ${texto}\n `, calificacion: 5 });
    assert.equal(aceptada.status, 201);
    assert.equal(aceptada.body.autor, AUTOR_REST);
    assert.equal(aceptada.body.texto, texto);

    const rechazada = await request(app)
      .post('/api/comentarios')
      .send({ autor: AUTOR_REST, texto: 'ab', calificacion: 5 });
    assert.equal(rechazada.status, 400);
  });
});
