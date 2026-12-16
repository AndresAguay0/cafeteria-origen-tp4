import { z } from 'zod';

import * as comentarios from '../../services/comentarios.service';
import * as reportes from '../../services/reportes.service';
import * as usuarios from '../../services/usuarios.service';
import type { Comentario, UsuarioSesion, UsuarioSinClave } from '../../tipos';
import type { Contexto } from '../contexto';
import { requerirRol } from '../seguridad';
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

/**
 * Fecha `AAAA-MM-DD` que existe en el calendario. Zod acepta el año 0000, pero PostgreSQL no.
 * El formato tiene ancho fijo, así que las fechas se comparan como texto.
 */
const esquemaFecha = z.iso.date().refine((fecha) => fecha >= '0001-01-01');

/** Filtros de `reportePorOrigen` (dec. 10 y 46). Uno omitido o `null` no limita. */
const esquemaReportePorOrigen = z
  .object({
    origen: z.enum(['Brasil', 'Colombia', 'Etiopía']).nullish(),
    desde: esquemaFecha.nullish(),
    hasta: esquemaFecha.nullish(),
  })
  .refine(({ desde, hasta }) => !desde || !hasta || desde <= hasta);

export const Query = {
  /** Usuario de la sesión, o `null` si no hay sesión, venció o no existe (dec. 6). */
  yo: (_padre: unknown, _args: unknown, ctx: Contexto): UsuarioSesion | null => ctx.usuario,

  /** Reseñas de la más nueva a la más vieja. Es pública: no controla la sesión. */
  resenas: async (_padre: unknown, args: unknown): Promise<Comentario[]> => {
    const { limit } = validar(esquemaResenas, args);
    return comentarios.listarRecientes(limit);
  },

  /** Todos los usuarios, por id. Solo ADMIN. El service no trae el hash (dec. 45). */
  usuarios: async (_padre: unknown, _args: unknown, ctx: Contexto): Promise<UsuarioSinClave[]> => {
    requerirRol(ctx, 'ADMIN');
    return usuarios.listar();
  },

  /** Ventas por producto y origen, con filtros opcionales (dec. 4). Solo ADMIN. */
  reportePorOrigen: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<reportes.FilaReporteOrigen[]> => {
    requerirRol(ctx, 'ADMIN');
    const filtros = validar(esquemaReportePorOrigen, args);
    return reportes.reportePorOrigen(filtros);
  },
};
