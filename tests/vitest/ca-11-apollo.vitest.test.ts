import { ApolloServer } from '@apollo/server';
import { expect, it, vi } from 'vitest';
import type { Contexto } from '../../src/graphql/contexto';
import { requerirSesion } from '../../src/graphql/seguridad';
import type { OpcionesServidor } from '../../src/graphql/servidor';
import { conServidorApollo } from './helpers/apollo';
import { crearContextoMock } from './helpers/doubles';

const opciones: OpcionesServidor = {
  typeDefs: 'type Query { usuario: String }',
  resolvers: {
    Query: {
      usuario: (_padre: unknown, _args: unknown, contexto: Contexto) => requerirSesion(contexto).username,
    },
  },
};
const peticion = { query: '{ usuario }' };

it('CA-11: ejecuta operaciones con contextos explícitos y devuelve datos y errores GraphQL', async () => {
  const cierre = vi.spyOn(ApolloServer.prototype, 'stop');
  const contexto = crearContextoMock({ usuario: { id: 1, username: 'origen', nombre: null, rol: 'cliente' } });

  await expect(conServidorApollo(opciones, async ejecutar => ({
    identificada: (await ejecutar(peticion, contexto)).body,
    anonima: (await ejecutar(peticion, crearContextoMock())).body,
  }))).resolves.toEqual({
    identificada: { kind: 'single', singleResult: { data: { usuario: 'origen' } } },
    anonima: {
      kind: 'single',
      singleResult: {
        data: { usuario: null },
        errors: [expect.objectContaining({ path: ['usuario'], extensions: { code: 'UNAUTHENTICATED' } })],
      },
    },
  });
  expect(cierre).toHaveBeenCalledTimes(1);
});

it('CA-11: detiene Apollo cuando falla la comprobación del consumidor', async () => {
  const cierre = vi.spyOn(ApolloServer.prototype, 'stop');
  const fallo = new Error('Falló la comprobación del consumidor.');

  await expect(conServidorApollo(opciones, async ejecutar => {
    await ejecutar(peticion, crearContextoMock());
    throw fallo;
  })).rejects.toBe(fallo);
  expect(cierre).toHaveBeenCalledTimes(1);
});
