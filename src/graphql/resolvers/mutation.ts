import { GraphQLError } from 'graphql';
import { z } from 'zod';

import { claveIntentos } from '../../middleware/limiteLogin';
import * as comentarios from '../../services/comentarios.service';
import * as conexion from '../../services/conexion.service';
import * as pedidos from '../../services/pedidos.service';
import * as sesion from '../../services/sesion.service';
import * as usuarios from '../../services/usuarios.service';
import type { Comentario, Usuario, UsuarioSesion, UsuarioSinClave } from '../../tipos';
import type { Contexto } from '../contexto';
import type { MutationCrearPedidoArgs, Pedido } from '../generated/types';
import { productoAGraphQL } from './producto';
import { normalizarRol, requerirRol, requerirSesion } from '../seguridad';
import { traducirDatosInvalidos, validar } from '../validacion';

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

/** Máximo de una columna `integer` de PostgreSQL, el tipo de los id de las tablas. */
const ID_MAXIMO = 2147483647;

/**
 * Id de una fila. El tipo `ID` llega como texto. Se aceptan solo dígitos, porque `Number`
 * también convierte textos como `1e1` o uno vacío.
 */
const esquemaId = z
  .string()
  .regex(/^[0-9]+$/)
  .transform(Number)
  .pipe(z.number().min(1).max(ID_MAXIMO));

const esquemaEliminarResena = z.object({ id: esquemaId });

const MESA_MAXIMA = 20;

const esquemaPedido = z.object({
  mesaId: z.number().int().min(1).max(MESA_MAXIMA).nullish(),
  cliente: z.string().max(100)
    .refine(nombre => nombre.trim().length > 0 && !nombre.includes('\u0000'))
    .nullish(),
  items: z.array(z.object({
    productoId: esquemaId,
    cantidad: z.number().int().min(1).max(20),
  })).min(1).max(20),
});

const esquemaCambiarRol = z.object({
  usuarioId: esquemaId,
  rol: z.enum(['ADMIN', 'BARISTA', 'MOZO', 'CLIENTE']),
});

/** La regla de contraseña (dec. 54) la aplica el service; acá solo se exige texto. */
const esquemaCambiarMiContrasena = z.object({ nueva: z.string() });

/**
 * Edición de un usuario (design de `administracion-usuarios`, sección 1). Un campo omitido
 * no cambia; `usuario` y `contrasena` en `null` son entrada inválida; `nombre` admite `null`.
 * Tiene que venir al menos un campo. Las reglas de contenido las aplica el service.
 */
const esquemaActualizarUsuario = z.object({
  id: esquemaId,
  input: z
    .object({
      usuario: z.string().optional(),
      nombre: z.string().nullable().optional(),
      contrasena: z.string().optional(),
    })
    .refine(
      (input) =>
        input.usuario !== undefined || input.nombre !== undefined || input.contrasena !== undefined
    ),
});

/** Comparación exacta con la lista blanca, sin recortar ni pasar a minúsculas (dec. 43). */
const esquemaProbarConexion = z.object({ host: z.enum(conexion.SERVIDORES_PERMITIDOS) });

export const Mutation = {
  async crearPedido(_: unknown, { input }: MutationCrearPedidoArgs): Promise<Pedido> {
    const datos = validar(esquemaPedido, input);
    const resultado = await pedidos.crearDesdeGraphQL(datos);
    if (!resultado) {
      throw new GraphQLError('Pedido inválido.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const { pedido } = resultado;
    if (pedido.estado !== 'abierto') throw new Error('Estado inicial inesperado.');
    const total = Number(pedido.total);
    return {
      id: String(pedido.id),
      creadoEn: pedido.creado_en.toISOString(),
      estado: 'PENDIENTE',
      mesa: pedido.mesa === null ? null : { numero: Number(pedido.mesa), pedidos: [] },
      cliente: pedido.cliente,
      total,
      items: resultado.items.map(({ producto, cantidad, subtotal }) => ({
        producto: productoAGraphQL(producto),
        cantidad,
        subtotal,
      })),
    };
  },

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
   * Cambia la contraseña del usuario de la sesión, con cualquier rol (dec. 29). La sesión se
   * controla antes de validar. El service aplica la regla (dec. 54) y, después de guardar,
   * cierra todas las sesiones del usuario, incluida la de esta petición: la respuesta llega
   * igual. Si el usuario de la sesión ya no existe en la base, responde UNAUTHENTICATED.
   */
  cambiarMiContrasena: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<UsuarioSinClave> => {
    const usuario = requerirSesion(ctx);
    const { nueva } = validar(esquemaCambiarMiContrasena, args);

    const actualizado = await traducirDatosInvalidos(() =>
      usuarios.cambiarPassword(usuario.id, nueva)
    );
    if (!actualizado) {
      throw new GraphQLError('Sesión no válida.', {
        extensions: { code: 'UNAUTHENTICATED' },
      });
    }
    return actualizado;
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

  /**
   * Cambia el rol de otro usuario (design de `administracion`, sección 2). Solo ADMIN, y
   * nadie puede cambiarse el propio (dec. 26). El service cierra las sesiones del usuario
   * afectado después de guardar (dec. 44): un rechazo no cierra ninguna.
   */
  cambiarRol: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<UsuarioSinClave> => {
    const admin = requerirRol(ctx, 'ADMIN');
    const { usuarioId, rol } = validar(esquemaCambiarRol, args);

    if (usuarioId === admin.id) {
      throw new GraphQLError('No se puede cambiar el propio rol.', {
        extensions: { code: 'FORBIDDEN' },
      });
    }

    const usuario = await usuarios.cambiarRol(usuarioId, normalizarRol(rol));
    if (!usuario) {
      throw new GraphQLError('Usuario no encontrado.', {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    return usuario;
  },

  /**
   * Edita `usuario`, `nombre` o `contrasena` de un usuario (design de
   * `administracion-usuarios`, sección 1). Solo ADMIN, también sobre sí mismo. El rol se
   * controla antes de validar. El rol del usuario no cambia por acá: lo rechaza el esquema.
   * El service aplica las reglas y cierra las sesiones del usuario después de guardar.
   */
  actualizarUsuario: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<UsuarioSinClave> => {
    requerirRol(ctx, 'ADMIN');
    const { id, input } = validar(esquemaActualizarUsuario, args);

    // Nombres del esquema → columnas del service, solo para los campos presentes.
    const cambios: Partial<Usuario> = {};
    if (input.usuario !== undefined) cambios.username = input.usuario;
    if (input.nombre !== undefined) cambios.nombre = input.nombre;
    if (input.contrasena !== undefined) cambios.password = input.contrasena;

    const usuario = await traducirDatosInvalidos(() => usuarios.actualizar(id, cambios));
    if (!usuario) {
      throw new GraphQLError('Usuario no encontrado.', {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    return usuario;
  },

  /**
   * Hace ping a un host de la lista blanca. Solo ADMIN. Si el host no responde no es un error
   * de GraphQL: el motivo va en `error` de `ResultadoPing` (dec. 8).
   */
  probarConexion: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<conexion.ResultadoPing> => {
    requerirRol(ctx, 'ADMIN');
    const { host } = validar(esquemaProbarConexion, args);
    return conexion.probarConexion(host);
  },
};
