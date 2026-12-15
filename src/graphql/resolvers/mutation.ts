import { GraphQLError } from 'graphql';
import { z } from 'zod';

import { claveIntentos } from '../../middleware/limiteLogin';
import * as sesion from '../../services/sesion.service';
import type { UsuarioSesion } from '../../tipos';
import type { Contexto } from '../contexto';
import { validar } from '../validacion';

const esquemaLogin = z.object({
  usuario: z.string().min(1),
  contrasena: z.string().min(1),
});

export const Mutation = {
  /**
   * Inicia sesión (design de `sesion`, sección 2). El intento se cuenta antes de validar:
   * la entrada vacía suma uno (dec. 35), y una IP bloqueada no entra ni con credenciales
   * válidas. `iniciarSesion` lo descuenta, con la misma clave, si el login es exitoso.
   *
   * Los mensajes que ve el cliente los fija `formatError` según el código (dec. 30 y 33).
   */
  login: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<UsuarioSesion> => {
    const bloqueado = await sesion.registrarIntento(claveIntentos(ctx.req));
    if (bloqueado) {
      throw new GraphQLError('Límite de intentos superado.', {
        extensions: { code: 'TOO_MANY_REQUESTS' },
      });
    }

    const credenciales = validar(esquemaLogin, args);

    const usuario = await sesion.iniciarSesion(ctx.req, ctx.res, credenciales);
    if (!usuario) {
      throw new GraphQLError('Credenciales inválidas.', {
        extensions: { code: 'UNAUTHENTICATED' },
      });
    }
    return usuario;
  },

  /** Cierra la sesión en el servidor y borra la cookie. Sin sesión, también devuelve `true`. */
  logout: (_padre: unknown, _args: unknown, ctx: Contexto): boolean => {
    sesion.cerrarSesion(ctx.req, ctx.res);
    return true;
  },
};
