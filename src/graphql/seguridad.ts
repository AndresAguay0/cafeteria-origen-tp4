import { GraphQLError, type GraphQLFormattedError } from 'graphql';

import type { Contexto } from './contexto';
import { ErrorCosto } from './maximoCosto';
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
  BAD_USER_INPUT: 'Los datos enviados no son válidos.',
  NOT_FOUND: 'El recurso no existe.',
  TOO_MANY_REQUESTS: 'Demasiados intentos. Probá más tarde.',
  INTERNAL_SERVER_ERROR: 'Error interno.',
} as const;

/**
 * Mensaje fijo del rechazo por costo (dec. 49). Su código es TOO_MANY_REQUESTS, pero
 * el mensaje de ese código sería engañoso: reintentar la misma consulta no sirve.
 */
const MENSAJE_COSTO = 'La consulta supera el costo permitido.';

/** Códigos que se le pueden mostrar al cliente (todos menos INTERNAL_SERVER_ERROR). */
type CodigoEsperado = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'BAD_USER_INPUT' | 'NOT_FOUND' | 'TOO_MANY_REQUESTS';

const CODIGOS_ESPERADOS: readonly CodigoEsperado[] = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'TOO_MANY_REQUESTS',
];

/** Valores del enum `Rol` del esquema GraphQL (mayúsculas). */
export type RolGraphQL = 'ADMIN' | 'BARISTA' | 'MOZO' | 'CLIENTE';

/**
 * Traduce un rol del enum GraphQL al rol guardado en la sesión (minúsculas).
 * Es el único lugar donde se hace esa traducción (design.md, decisión 2).
 */
export function normalizarRol(rol: Rol | RolGraphQL): Rol {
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

function esCodigoEsperado(codigo: unknown): codigo is CodigoEsperado {
  return CODIGOS_ESPERADOS.some((esperado) => esperado === codigo);
}

/**
 * Error con solo el código y su mensaje fijo. No copia `locations`, `path`
 * ni otras extensiones, así que nunca lleva stacktrace, SQL ni datos de la
 * entrada (design.md, secciones 4 y 5).
 */
export function errorConMensajeFijo(codigo: keyof typeof MENSAJES): GraphQLFormattedError {
  return { message: MENSAJES[codigo], extensions: { code: codigo } };
}

/**
 * `formatError` de Apollo Server (decisiones 30, 31, 34 y 49):
 * - GRAPHQL_VALIDATION_FAILED y BAD_REQUEST se convierten en BAD_USER_INPUT.
 *   BAD_REQUEST es el rechazo de Apollo a una petición mal armada: CSRF,
 *   mutación por GET o un array de operaciones (dec. 34).
 * - Un `ErrorCosto` mantiene TOO_MANY_REQUESTS, con su propio mensaje fijo (dec. 49).
 * - Un código esperado se mantiene, con su mensaje fijo.
 * - Cualquier otro error se convierte en INTERNAL_SERVER_ERROR; el detalle
 *   se registra solo en el log del servidor.
 */
export function formatError(formattedError: GraphQLFormattedError, error: unknown): GraphQLFormattedError {
  const codigo = formattedError.extensions?.code;

  if (codigo === 'GRAPHQL_VALIDATION_FAILED' || codigo === 'BAD_REQUEST') {
    return errorConMensajeFijo('BAD_USER_INPUT');
  }
  if (error instanceof ErrorCosto) {
    return { message: MENSAJE_COSTO, extensions: { code: 'TOO_MANY_REQUESTS' } };
  }
  if (esCodigoEsperado(codigo)) {
    return errorConMensajeFijo(codigo);
  }

  const detalle = error instanceof Error ? error.message : formattedError.message;
  console.error('[graphql]', detalle);
  return errorConMensajeFijo('INTERNAL_SERVER_ERROR');
}
