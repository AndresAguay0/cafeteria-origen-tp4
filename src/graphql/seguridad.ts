import { GraphQLError } from 'graphql';

import type { Contexto } from './contexto';
import type { Rol, UsuarioSesion } from '../tipos';

/**
 * Autorización de la API GraphQL (design.md, decisiones 2 y 4).
 *
 * Los resolvers controlan la sesión y el rol con estas funciones antes de
 * validar la entrada y de llamar a los services.
 */

/** Mensajes fijos por código (decisión 30). No incluyen datos de la entrada. */
const MENSAJES = {
  UNAUTHENTICATED: 'Necesitás iniciar sesión.',
  FORBIDDEN: 'No tenés permisos para esta operación.',
} as const;

/** Valores del enum `Rol` del esquema GraphQL (mayúsculas). */
export type RolGraphQL = 'ADMIN' | 'BARISTA' | 'MOZO' | 'CLIENTE';

/**
 * Traduce un rol del enum GraphQL al rol guardado en la sesión (minúsculas).
 * Es el único lugar donde se hace esa traducción (design.md, decisión 2).
 */
function normalizarRol(rol: Rol | RolGraphQL): Rol {
  switch (rol) {
    case 'ADMIN':
      return 'admin';
    case 'BARISTA':
      return 'barista';
    case 'MOZO':
      return 'mozo';
    case 'CLIENTE':
      return 'cliente';
    default:
      return rol;
  }
}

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

/**
 * Devuelve el usuario de la sesión si su rol está entre `roles`. Sin sesión,
 * lanza UNAUTHENTICATED; con un rol no permitido, lanza FORBIDDEN. Acepta los
 * roles en minúsculas (`Rol`) o en mayúsculas del enum GraphQL.
 */
export function requerirRol(ctx: Contexto, ...roles: Array<Rol | RolGraphQL>): UsuarioSesion {
  const usuario = requerirSesion(ctx);
  const permitidos = roles.map(normalizarRol);
  if (!permitidos.includes(usuario.rol)) {
    throw new GraphQLError(MENSAJES.FORBIDDEN, {
      extensions: { code: 'FORBIDDEN' },
    });
  }
  return usuario;
}

/**
 * Indica si hay sesión y su rol está entre `roles`, sin lanzar errores. Sirve
 * para campos que se ocultan sin error, como `Pedido.cliente` (decisión 2).
 * Acepta los roles en minúsculas (`Rol`) o en mayúsculas del enum GraphQL.
 */
export function tieneRol(ctx: Contexto, ...roles: Array<Rol | RolGraphQL>): boolean {
  if (ctx.usuario === null) {
    return false;
  }
  return roles.map(normalizarRol).includes(ctx.usuario.rol);
}
