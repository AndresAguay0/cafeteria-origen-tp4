import { ApolloServer } from '@apollo/server';
import type { ApolloServerOptionsWithTypeDefs } from '@apollo/server';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';

import config from '../config';
import type { Contexto } from './contexto';
import { MAXIMA_PROFUNDIDAD, maximaProfundidad } from './maximaProfundidad';
import { MAXIMO_ALIAS, maximoAlias } from './maximoAlias';
import { MAXIMO_COSTO, maximoCosto } from './maximoCosto';
import { formatError } from './seguridad';

/**
 * Servidor Apollo de la API GraphQL (change servidor-graphql, design sección 1).
 *
 * Recibe el esquema y los resolvers por parámetro: la app real usa los de
 * src/graphql/ y los tests usan un esquema chico propio (design, sección 2).
 */

/**
 * Resolvers que acepta `ApolloServer<Contexto>`. Se derivan de las opciones de
 * Apollo para no escribir `any` ni importar `@graphql-tools/schema`, que es
 * una dependencia transitiva.
 */
export type ResolversGraphQL = NonNullable<ApolloServerOptionsWithTypeDefs<Contexto>['resolvers']>;

export interface OpcionesServidor {
  typeDefs: string;
  resolvers: ResolversGraphQL;
}

/**
 * Crea el servidor y lo arranca en segundo plano. `expressMiddleware` espera a
 * que termine el arranque antes de atender la primera petición. Si el arranque
 * falla, el detalle queda en el log y cada petición responde un error que pasa
 * por `formatError` (design, sección 1).
 *
 * Un error en el esquema o en los resolvers lo lanza el constructor, así que
 * se detecta al crear la app y no en la primera petición.
 */
export function crearServidor({ typeDefs, resolvers }: OpcionesServidor): ApolloServer<Contexto> {
  const servidor = new ApolloServer<Contexto>({
    typeDefs,
    resolvers,
    formatError, // dec. 30, 31 y 34
    csrfPrevention: true, // default en Apollo 4; explícito (falla 8)
    allowBatchedHttpRequests: false, // default en Apollo 4; explícito (CA-16)
    includeStacktraceInErrorResponses: false, // explícito (CA-12)
    introspection: config.nodeEnv !== 'production', // dec. 38 (falla 25)
    validationRules: [
      maximoAlias(MAXIMO_ALIAS), // dec. 36 (CA-14 y CA-15)
      maximaProfundidad(MAXIMA_PROFUNDIDAD), // dec. 49 (falla 27)
    ],
    plugins: [
      ApolloServerPluginLandingPageDisabled(), // sin Sandbox (falla 25)
      maximoCosto(MAXIMO_COSTO), // dec. 49 (falla 28)
    ],
  });

  servidor.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests();
  return servidor;
}
