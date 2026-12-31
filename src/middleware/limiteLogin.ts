import type { Request } from 'express';
import rateLimit, { MemoryStore } from 'express-rate-limit';

/**
 * Límite de intentos de login compartido entre el REST y GraphQL (dec. 35).
 *
 * El REST usa `limitadorLogin` como middleware. GraphQL no pasa por el middleware: llama
 * a `almacenIntentos` directamente, con la misma clave. No se crea un segundo `rateLimit`
 * con el mismo almacén, porque la versión 7 lo prohíbe (ERR_ERL_STORE_REUSE).
 */

/** Intentos fallidos permitidos por IP dentro de la ventana. */
export const LIMITE_INTENTOS = 5;

/** Duración de la ventana: 15 minutos. */
export const VENTANA_MS = 15 * 60 * 1000;

/** Contador de intentos por IP, en la memoria del proceso. */
export const almacenIntentos = new MemoryStore();

/** Clave del contador. Es el mismo valor que usa `express-rate-limit` por defecto. */
export function claveIntentos(req: Request): string {
  return req.ip ?? '';
}

/**
 * Middleware del login del REST. Suma un intento al entrar, y lo descuenta si la
 * respuesta es exitosa (estado menor a 400): solo los fallidos cuentan para el límite.
 */
export const limitadorLogin = rateLimit({
  windowMs: VENTANA_MS,
  limit: LIMITE_INTENTOS,
  store: almacenIntentos,
  keyGenerator: claveIntentos,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: 'Demasiados intentos de inicio de sesión. Intentá nuevamente en 15 minutos.',
  },
});
