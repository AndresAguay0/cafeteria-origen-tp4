import { z } from 'zod';
import type { Caso, Etapa, Resultado } from './contratos';
import { origenLocal, tokenValido } from './validacion';

const respuestas = {
  resetear: z.strictObject({ resetear: z.literal(true) }),
  sembrar: z.strictObject({ sembrar: z.literal(true) }),
};

const errorSeguro = z.object({
  extensions: z.object({
    code: z.enum(['BAD_USER_INPUT', 'NOT_FOUND', 'UNAUTHENTICATED', 'FORBIDDEN',
      'TOO_MANY_REQUESTS', 'INTERNAL_SERVER_ERROR']),
  }),
});

async function preparar(
  origen: string, token: string, enviar: typeof fetch, etapa: Etapa,
): Promise<Resultado> {
  const respuesta = await enviar(origen + '/graphql', {
    method: 'POST',
    redirect: 'error',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json', 'X-Test-Token': token },
    body: JSON.stringify({ query: 'mutation { ' + etapa + ' }' }),
  });
  if (respuesta.redirected) return { salida: 1, etapa };
  const cuerpo: unknown = await respuesta.json();
  const datos = z.object({
    data: respuestas[etapa],
    errors: z.array(z.unknown()).max(0).optional(),
  });
  if (respuesta.ok && datos.safeParse(cuerpo).success) return { salida: 0 };

  const errores = z.object({ errors: z.array(z.unknown()) }).safeParse(cuerpo);
  if (errores.success) {
    for (const error of errores.data.errors) {
      const seguro = errorSeguro.safeParse(error);
      if (seguro.success) return { salida: 1, etapa, codigo: seguro.data.extensions.code };
    }
  }
  return { salida: 1, etapa };
}

export async function prepararYRecorrer<T>(caso: Caso<T>): Promise<Resultado> {
  let etapa = 'configuracion';
  try {
    const { origen, token, enviar } = caso;
    if (!origenLocal(origen) || !tokenValido(token)) return { salida: 1, etapa };
    for (const paso of ['resetear', 'sembrar'] as const) {
      etapa = paso;
      const resultado = await preparar(origen, token, enviar.bind(caso), paso);
      if (resultado.salida !== 0) return resultado;
    }
    etapa = 'contexto';
    const contexto = await caso.contexto();
    try {
      etapa = 'recorrido';
      await caso.recorrer(contexto);
      etapa = 'cerrar';
    } finally {
      await contexto.cerrar();
    }
    return { salida: 0 };
  } catch {
    return { salida: 1, etapa };
  }
}
