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

function construirServidor({ typeDefs, resolvers }: OpcionesServidor, detenerConSenales?: boolean) {
  return new ApolloServer<Contexto>({
    typeDefs,
    resolvers,
    stopOnTerminationSignals: detenerConSenales,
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
}

/** Crea e inicia Apollo en segundo plano para los consumidores directos. */
export function crearServidor(opciones: OpcionesServidor): ApolloServer<Contexto> {
  const servidor = construirServidor(opciones);
  servidor.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests();
  return servidor;
}

/** Conserva la promesa de arranque para coordinar el middleware y el cierre. */
export function iniciarApolloParaExpress(opciones: OpcionesServidor) {
  const servidor = construirServidor(opciones, false);
  return { servidor, arranque: servidor.start() };
}
