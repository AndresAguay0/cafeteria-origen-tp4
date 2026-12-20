import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { crearApp } from '../app';
import config from '../config';
import { pool } from '../db';
import type { Contexto } from '../graphql/contexto';
import { resolvers } from '../graphql/resolvers';
import { denegarTesting, ejecutarOperacionTesting } from './aislamiento';
import { arrancarServidorTesting } from './arranque';

const adquirirCliente = () => pool.connect();

export async function iniciarTesting(): Promise<void> {
  await arrancarServidorTesting(process.env, {
    adquirirCliente,
    escuchar(tokenEsperado, host) {
      async function operacion(_raiz: unknown, _args: unknown, { req }: Contexto): Promise<boolean> {
        await ejecutarOperacionTesting({
          token: req.get('X-Test-Token'),
          tokenEsperado,
          databaseEsperada: config.db.database,
          usernameEsperado: config.db.user ?? '',
          adquirirCliente,
          // Ambas operaciones quedan bloqueadas hasta la fase de reset y seed.
          escribir: async () => denegarTesting(),
        });
        return true;
      }

      const base = readFileSync(join(__dirname, '../graphql/schema.graphql'), 'utf8');
      const extension = readFileSync(join(__dirname, 'schema.graphql'), 'utf8');
      const app = crearApp({
        typeDefs: base + '\n' + extension,
        resolvers: [
          ...(Array.isArray(resolvers) ? resolvers : [resolvers]),
          { Mutation: { resetear: operacion, sembrar: operacion } },
        ],
      });
      // En Docker el compose aislado debe publicar HTTP solo en loopback.
      app.listen(config.port, host === 'db-test' ? '0.0.0.0' : '127.0.0.1');
    },
  });
}
