import { GraphQLError } from 'graphql';

import type { Contexto } from './contexto';
import type { UsuarioSesion } from '../tipos';

/**
 * Autorización de la API GraphQL (design.md, decisiones 2 y 4).
 *
 * Los resolvers controlan la sesión y el rol con estas funciones antes de
 * validar la entrada y de llamar a los services.
 */

/** Mensajes fijos por código (decisión 30). No incluyen datos de la entrada. */
const MENSAJES = {
  UNAUTHENTICATED: 'Necesitás iniciar sesión.',
} as const;

/**
 * Devuelve el usuario de la sesión. Si no hay sesión, lanza un GraphQLError
 * con `extensions.code` UNAUTHENTICATED.
 */
export function requerirSesion(ctx: Contexto): UsuarioSesion {
  if (ctx.usuario === null) {
    throw new GraphQLError(MENSAJES.UNAUTHENTICATED, {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return ctx.usuario;
}
