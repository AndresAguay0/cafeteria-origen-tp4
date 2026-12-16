import { z } from 'zod';

import * as comentarios from '../../services/comentarios.service';
import type { Comentario, UsuarioSesion } from '../../tipos';
import type { Contexto } from '../contexto';
import { validar } from '../validacion';

/** Límite de las colecciones (dec. 9). */
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAXIMO = 100;

/**
 * El valor por defecto del esquema GraphQL cubre solo el argumento omitido. Un `null`
 * explícito llega al resolver, y acá se trata igual que la omisión.
 */
const esquemaResenas = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(LIMITE_MAXIMO)
    .nullish()
    .transform((limit) => limit ?? LIMITE_POR_DEFECTO),
});

export const Query = {
  /** Usuario de la sesión, o `null` si no hay sesión, venció o no existe (dec. 6). */
  yo: (_padre: unknown, _args: unknown, ctx: Contexto): UsuarioSesion | null => ctx.usuario,

  /** Reseñas de la más nueva a la más vieja. Es pública: no controla la sesión. */
  resenas: async (_padre: unknown, args: unknown): Promise<Comentario[]> => {
    const { limit } = validar(esquemaResenas, args);
    return comentarios.listarRecientes(limit);
  },
};
