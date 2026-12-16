import { GraphQLError } from 'graphql';
import { z } from 'zod';

import { claveIntentos } from '../../middleware/limiteLogin';
import * as comentarios from '../../services/comentarios.service';
import * as sesion from '../../services/sesion.service';
import type { Comentario, UsuarioSesion } from '../../tipos';
import type { Contexto } from '../contexto';
import { requerirRol, requerirSesion } from '../seguridad';
import { validar } from '../validacion';

const esquemaLogin = z.object({
  usuario: z.string().min(1),
  contrasena: z.string().min(1),
});

/**
 * Reseña nueva (dec. 24 y 42). `max` cuenta puntos de código Unicode y todo lo enviado,
 * también los espacios de los extremos. El texto no se recorta: se guarda tal cual.
 * PostgreSQL no puede guardar el carácter nulo.
 */
const esquemaResena = z.object({
  texto: z
    .string()
    .max(500)
    .refine((texto) => texto.trim().length > 0)
    .refine((texto) => !texto.includes('\u0000')),
  puntaje: z.number().int().min(1).max(5),
});

/** Máximo de una columna `integer` de PostgreSQL, el tipo de `comentarios.id`. */
const ID_MAXIMO = 2147483647;

/**
 * El tipo `ID` llega como texto. Se aceptan solo dígitos, porque `Number` también convierte
 * textos como `1e1` o uno vacío.
 */
const esquemaEliminarResena = z.object({
  id: z
    .string()
    .regex(/^[0-9]+$/)
    .transform(Number)
    .pipe(z.number().min(1).max(ID_MAXIMO)),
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

  /**
   * Publica una reseña a nombre del usuario de la sesión, con cualquier rol (dec. 21). La
   * sesión se controla antes de validar: sin sesión, responde UNAUTHENTICATED también con
   * datos inválidos.
   */
  crearResena: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<Comentario> => {
    const usuario = requerirSesion(ctx);
    const datos = validar(esquemaResena, args);
    return comentarios.publicarResena(usuario, datos);
  },

  /**
   * Borra una reseña. Solo ADMIN. El rol se controla antes de validar: sin permiso, la
   * respuesta es la misma con un id inválido o inexistente.
   */
  eliminarResena: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<boolean> => {
    requerirRol(ctx, 'ADMIN');
    const { id } = validar(esquemaEliminarResena, args);

    const eliminada = await comentarios.eliminar(id);
    if (!eliminada) {
      throw new GraphQLError('Reseña no encontrada.', {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    return true;
  },
};
