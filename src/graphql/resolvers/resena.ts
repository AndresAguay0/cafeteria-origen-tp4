import type { Comentario } from '../../tipos';

/**
 * Tipo `Resena`. El padre es la fila de la tabla `comentarios`: `id`, `autor` y `texto` se
 * llaman igual en el esquema y se resuelven solos.
 *
 * La base admite nulos en columnas que el esquema declara obligatorias. Una fila así hace
 * fallar la consulta (design de `resenas`, Risks).
 */
export const Resena = {
  puntaje: (padre: Comentario): number | null => padre.calificacion,

  /** Fecha en ISO 8601, en UTC. */
  creadaEn: (padre: Comentario): string => padre.creado_en.toISOString(),
};
