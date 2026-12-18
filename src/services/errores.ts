import type { ErrorHttp } from '../tipos';

/**
 * Error de entrada que detecta un service: la operación no se puede hacer con esos datos
 * (por ejemplo, una contraseña que no cumple la regla de la dec. 54 o un usuario repetido).
 *
 * Lleva `status` 400, así que llega igual por los dos caminos:
 * - REST: `manejadorErrores` responde 400 con este mensaje.
 * - GraphQL: `traducirDatosInvalidos` (src/graphql/validacion.ts) lo convierte en
 *   BAD_USER_INPUT, y `formatError` reemplaza el mensaje por el fijo del código (dec. 30).
 *
 * El mensaje lo elige el service y es siempre un texto fijo: nunca incluye la entrada del
 * usuario, porque el REST lo muestra tal cual.
 */
export class ErrorDatosInvalidos extends Error implements ErrorHttp {
  readonly status = 400;

  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDatosInvalidos';
  }
}
