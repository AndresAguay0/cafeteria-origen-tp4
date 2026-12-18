import { GraphQLError } from 'graphql';
import type { ZodType } from 'zod';

import { ErrorConflicto, ErrorDatosInvalidos } from '../services/errores';

/**
 * Valida la entrada de un resolver con un esquema de Zod y devuelve los datos con su tipo.
 *
 * Si no cumplen, lanza un GraphQLError con `extensions.code` BAD_USER_INPUT. El mensaje
 * que ve el cliente lo fija `formatError` según el código (dec. 30). El detalle de Zod no
 * se copia, porque puede describir la entrada.
 */
export function validar<T>(esquema: ZodType<T>, datos: unknown): T {
  const resultado = esquema.safeParse(datos);
  if (!resultado.success) {
    throw new GraphQLError('Entrada inválida.', { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return resultado.data;
}

/**
 * Ejecuta la llamada al service y traduce un `ErrorDatosInvalidos` o un `ErrorConflicto` a un
 * GraphQLError con `extensions.code` BAD_USER_INPUT. Cualquier otro error sigue igual.
 *
 * El mensaje del service no se copia ni se guarda como `originalError`: el cliente recibe el
 * mensaje fijo que pone `formatError` según el código (dec. 30).
 */
export async function traducirDatosInvalidos<T>(operacion: () => Promise<T>): Promise<T> {
  try {
    return await operacion();
  } catch (error) {
    if (error instanceof ErrorDatosInvalidos || error instanceof ErrorConflicto) {
      throw new GraphQLError('Entrada inválida.', { extensions: { code: 'BAD_USER_INPUT' } });
    }
    throw error;
  }
}
