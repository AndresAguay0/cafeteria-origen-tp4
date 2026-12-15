import { GraphQLError } from 'graphql';
import type { ZodType } from 'zod';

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
