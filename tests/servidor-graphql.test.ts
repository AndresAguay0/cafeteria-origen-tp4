import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app, { crearApp } from '../src/app';
import { sesiones } from '../src/middleware/sesion';
import type { Contexto } from '../src/graphql/contexto';
import { prepararBase, crearUsuarioFuncionalDePrueba, borrarUsuarioDePrueba, cookieCruda } from './helpers';

/**
 * Tests funcionales del endpoint /graphql (change servidor-graphql).
 *
 * "La app real" es el `export default` de src/app.ts. "La app de prueba" es
 * `crearApp({ typeDefs, resolvers })` con el esquema chico de la sección 2 del
 * design: misma configuración de Apollo y mismas rutas REST, otro esquema.
 *
 * `crearApp` se llama dentro de cada test, nunca en el nivel superior: si no
 * existe o falla, falla ese test y el resto del archivo se sigue ejecutando.
 */

/** Esquema de prueba (design, sección 2). Es el mismo en tests/seguridad-graphql.test.ts. */
const TYPE_DEFS_PRUEBA = `
  type Query { usuarioDelContexto: String, falla: String, prohibido: String }
  type Mutation { marcar: Boolean }
`;

/** Veces que se ejecutó la mutación `marcar`. */
let contadorMarcar = 0;

const resolversPrueba = {
  Query: {
    usuarioDelContexto: (_padre: unknown, _args: unknown, ctx: Contexto): string | null =>
      ctx.usuario?.username ?? null,
  },
  Mutation: {
    marcar: (): boolean => {
      contadorMarcar += 1;
      return true;
    },
  },
};

function appDePrueba() {
  return crearApp({ typeDefs: TYPE_DEFS_PRUEBA, resolvers: resolversPrueba });
}

const USUARIO_PRUEBA = 'func_graphql';
const CLAVE_PRUEBA = 'Clave_Funcional_2024!';

describe('Servidor GraphQL', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    await borrarUsuarioDePrueba(USUARIO_PRUEBA);
  });

  // Va primero: prueba el arranque en segundo plano de Apollo (design, sección 1).
  test('CA-1: responde la primera petición hecha justo después de crearApp', async () => {
    const appNueva = crearApp();

    const res = await request(appNueva).post('/graphql').send({ query: '{ __typename }' });

    assert.equal(res.status, 200);
    assert.equal(res.body.data?.__typename, 'Query');
    assert.equal(res.body.errors, undefined);
  });

  test('CA-1: responde { __typename } por POST application/json', async () => {
    const res = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ query: '{ __typename }' }));

    assert.equal(res.status, 200);
    assert.equal(res.body.data?.__typename, 'Query');
    assert.equal(res.body.errors, undefined);
  });

  // No regresión: pasa antes del montaje y tiene que seguir pasando después (tarea 3.3).
  test('CA-2: /api/salud responde 200 y una ruta inexistente bajo /api responde 404', async () => {
    const salud = await request(app).get('/api/salud');
    assert.equal(salud.status, 200);

    const inexistente = await request(app).get('/api/ruta-que-no-existe');
    assert.equal(inexistente.status, 404);
  });

  test('CA-3: con cookie sid válida el resolver recibe el usuario de la sesión', async t => {
    const { res: resLogin } = await crearUsuarioFuncionalDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
    assert.equal(resLogin.status, 200, 'el login tiene que funcionar para probar el contexto');
    const cookie = cookieCruda(resLogin).split(';')[0];
    assert.match(cookie, /^sid=.+/);

    const appContexto = appDePrueba();
    t.after(() => appContexto.detenerApollo());
    const res = await request(appContexto).post('/graphql')
      .set('Cookie', cookie)
      .send({ query: '{ usuarioDelContexto }' });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.usuarioDelContexto, USUARIO_PRUEBA);
  });

  test('CA-4: sin cookie, con cookie vencida o desconocida el contexto tiene usuario null', async () => {
    const sidVencido = 'prueba-graphql-vencida';
    sesiones.set(sidVencido, {
      usuario: { id: 1, username: 'prueba', nombre: 'Prueba', rol: 'admin' },
      creadaEn: Date.now() - 60 * 60 * 1000,
      expiraEn: Date.now() - 1000,
      csrfToken: 'test-token',
    });

    const casos: Array<{ nombre: string; cookie: string | null }> = [
      { nombre: 'sin cookie', cookie: null },
      { nombre: 'cookie vencida', cookie: `sid=${sidVencido}` },
      { nombre: 'cookie desconocida', cookie: 'sid=sesion-que-no-existe' },
    ];

    for (const caso of casos) {
      const peticion = request(appDePrueba()).post('/graphql');
      if (caso.cookie) peticion.set('Cookie', caso.cookie);
      const res = await peticion.send({ query: '{ usuarioDelContexto }' });

      assert.equal(res.status, 200, caso.nombre);
      assert.equal(res.body.errors, undefined, caso.nombre);
      assert.equal(res.body.data?.usuarioDelContexto, null, caso.nombre);
    }
  });

  test('CA-8: ejecuta una mutación por POST application/json', async () => {
    const antes = contadorMarcar;

    const res = await request(appDePrueba())
      .post('/graphql')
      .send({ query: 'mutation { marcar }' });

    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.equal(res.body.data?.marcar, true);
    assert.equal(contadorMarcar, antes + 1);
  });
});
