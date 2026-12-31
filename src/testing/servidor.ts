import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GraphQLError } from 'graphql';
import { crearApp } from '../app';
import config from '../config';
import { pool } from '../db';
import type { Contexto } from '../graphql/contexto';
import { resolvers } from '../graphql/resolvers';
import { denegarTesting } from './aislamiento';
import { resetear, sembrar } from './datos.service';
import { arrancarServidorTesting } from './arranque';

const adquirirCliente = () => pool.connect();

export async function iniciarTesting(): Promise<void> {
  await arrancarServidorTesting(process.env, {
    adquirirCliente,
    escuchar(tokenEsperado, host, claves) {
      function operacion(ejecutar: typeof resetear) {
        return async (_raiz: unknown, _args: unknown, { req }: Contexto): Promise<boolean> => {
          try {
            await ejecutar({
              token: req.get('X-Test-Token'),
              tokenEsperado,
              databaseEsperada: config.db.database,
              usernameEsperado: config.db.user ?? '',
              adquirirCliente,
            });
            return true;
          } catch (error) {
            if (error instanceof GraphQLError && error.extensions.code === 'FORBIDDEN') denegarTesting();
            // formatError registra el mensaje del error interno.
            throw new GraphQLError('Error interno.', { extensions: { code: 'INTERNAL_SERVER_ERROR' } });
          }
        };
      }

      const base = readFileSync(join(__dirname, '../graphql/schema.graphql'), 'utf8');
      const extension = readFileSync(join(__dirname, 'schema.graphql'), 'utf8');
      const app = crearApp({
        typeDefs: base + '\n' + extension,
        resolvers: [
          ...(Array.isArray(resolvers) ? resolvers : [resolvers]),
          { Mutation: {
            resetear: operacion(resetear),
            sembrar: operacion(acceso => sembrar(acceso, claves)),
          } },
        ],
      });
      // En Docker el compose aislado debe publicar HTTP solo en loopback.
      app.listen(config.port, host === 'db-test' ? '0.0.0.0' : '127.0.0.1');
    },
  });
}
