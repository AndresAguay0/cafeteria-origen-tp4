import type { UsuarioSesion } from '../../tipos';
import type { Contexto } from '../contexto';

export const Query = {
  /** Usuario de la sesión, o `null` si no hay sesión, venció o no existe (dec. 6). */
  yo: (_padre: unknown, _args: unknown, ctx: Contexto): UsuarioSesion | null => ctx.usuario,
};
