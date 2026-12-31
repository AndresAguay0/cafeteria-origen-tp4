import { ApolloServer } from '@apollo/server';
import { Server } from 'node:http';
import { beforeEach, expect, it, vi } from 'vitest';
import type { OpcionesGraphQL } from '../../src/app';
import type { Contexto } from '../../src/graphql/contexto';
import { conAppSupertest } from './helpers/supertest';

const query = 'query Eco($texto: String!) { eco(texto: $texto) }';
const peticion = { query, variables: { texto: 'origen' } };

function prepararPrueba() {
  const eco = vi.fn((_padre: unknown, { texto }: { texto: string }, contexto: Contexto) => {
    contexto.res.setHeader('X-CA12-Contexto', contexto.req.get('X-CA12-Peticion') ?? 'sin cabecera');
    return texto;
  });
  const opciones: OpcionesGraphQL = {
    typeDefs: 'type Query { eco(texto: String!): String! }',
    resolvers: { Query: { eco } },
  };

  // Los spies observan las llamadas reales de Apollo y del servidor temporal de Supertest.
  const detener = vi.spyOn(ApolloServer.prototype, 'stop');
  const escuchar = vi.spyOn(Server.prototype, 'listen');

  function verificarCierre() {
    expect(detener).toHaveBeenCalledTimes(2);
    expect(new Set(detener.mock.contexts).size).toBe(2);
    expect(detener.mock.settledResults).toEqual([
      { type: 'fulfilled', value: undefined },
      { type: 'fulfilled', value: undefined },
    ]);

    expect(escuchar).toHaveBeenCalled();
    for (const servidor of escuchar.mock.contexts) {
      expect(servidor).toHaveProperty('listening', false);
    }
  }

  return { opciones, eco, verificarCierre };
}

beforeEach(() => {
  // El helper debe gestionar también la instancia por defecto creada al importar la app.
  vi.resetModules();
});

it('CA-12: verifica HTTP, middleware y contexto, y cierra ambas instancias de Apollo', async () => {
  const { opciones, eco, verificarCierre } = prepararPrueba();

  await expect(conAppSupertest(opciones, async cliente => {
    const respuesta = await cliente.post('/graphql')
      .set('X-CA12-Peticion', 'peticion-http')
      .send(peticion)
      .expect('Content-Type', /application\/json/)
      .expect('X-Content-Type-Options', 'nosniff')
      .expect('X-CA12-Contexto', 'peticion-http')
      .expect(200);

    expect(eco.mock.calls[0]?.[2]).toMatchObject({
      usuario: null,
      csrfToken: null,
      req: expect.objectContaining({ method: 'POST', originalUrl: '/graphql' }),
    });

    const rechazada = await cliente.get('/graphql').query({ query: '{ __typename }' }).expect(400);
    expect(rechazada.body).toEqual({
      errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    expect(eco).toHaveBeenCalledTimes(1);

    const cuerpo: unknown = respuesta.body;
    return cuerpo;
  })).resolves.toEqual({ data: { eco: 'origen' } });

  verificarCierre();
});

it('CA-12: espera ambos cierres de Apollo aunque falle el consumidor del helper', async () => {
  const { opciones, verificarCierre } = prepararPrueba();
  const fallo = new Error('Falló la comprobación del consumidor.');

  await expect(conAppSupertest(opciones, async cliente => {
    await cliente.post('/graphql').send(peticion).expect(200);
    throw fallo;
  })).rejects.toBe(fallo);

  verificarCierre();
});