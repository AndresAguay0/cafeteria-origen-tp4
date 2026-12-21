import { GraphQLError } from 'graphql';
import { z } from 'zod';

import { estadoPedidoABase } from '../../estadosPedido';
import { claveIntentos } from '../../middleware/limiteLogin';
import * as catalogo from '../../services/catalogo.service';
import type { DatosProductoEntrada } from '../../services/catalogo.service';
import * as comentarios from '../../services/comentarios.service';
import * as conexion from '../../services/conexion.service';
import * as pedidos from '../../services/pedidos.service';
import * as sesion from '../../services/sesion.service';
import * as usuarios from '../../services/usuarios.service';
import type { Comentario, Usuario, UsuarioSesion, UsuarioSinClave } from '../../tipos';
import type { Contexto } from '../contexto';
import type { MutationCambiarEstadoPedidoArgs, MutationCrearPedidoArgs, Pedido, Producto } from '../generated/types';
import { pedidoAGraphQL } from './pedido';
import { productoAGraphQL, productoGuardadoAGraphQL, tipoCatalogo } from './producto';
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

const esquemaTipoProducto = z.enum(['EXPRESO', 'FILTRADO', 'PASTELERIA']);

/**
 * Alta de producto (design de `administracion-productos`, sección 1). Zod valida la forma; las
 * reglas de contenido de la dec. 55 las aplica el service. `activo` en `null` cuenta como
 * omitido: el producto queda activo.
 */
const esquemaCrearProducto = z.object({
  input: z.object({
    tipo: esquemaTipoProducto,
    nombre: z.string(),
    tamanio: z.string().nullish(),
    gramosCafe: z.number().int().nullish(),
    variedad: z.string().nullish(),
    precioBase: z.number().int(),
    precioPorGramo: z.number().int(),
    descripcion: z.string().nullish(),
    activo: z.boolean().nullish(),
  }),
});

/**
 * Edición parcial de un producto (design de `administracion-productos`, sección 1). Un campo
 * omitido no cambia. `tipo`, `nombre`, `precioBase`, `precioPorGramo` y `activo` en `null` son
 * entrada inválida; los demás admiten `null`. Tiene que venir al menos un campo.
 */
const esquemaActualizarProducto = z.object({
  id: esquemaId,
  input: z
    .object({
      tipo: esquemaTipoProducto.optional(),
      nombre: z.string().optional(),
      tamanio: z.string().nullable().optional(),
      gramosCafe: z.number().int().nullable().optional(),
      variedad: z.string().nullable().optional(),
      precioBase: z.number().int().optional(),
      precioPorGramo: z.number().int().optional(),
      descripcion: z.string().nullable().optional(),
      activo: z.boolean().optional(),
    })
    .refine((input) => Object.values(input).some((valor) => valor !== undefined)),
});

const esquemaEliminarProducto = z.object({ id: esquemaId });

/** Campos de producto ya validados por Zod, con los nombres del esquema GraphQL. */
interface EntradaProducto {
  tipo?: z.infer<typeof esquemaTipoProducto>;
  nombre?: string;
  tamanio?: string | null;
  gramosCafe?: number | null;
  variedad?: string | null;
  precioBase?: number;
  precioPorGramo?: number;
  descripcion?: string | null;
  activo?: boolean | null;
}

/**
 * Nombres del esquema → columnas del service, solo para los campos presentes. `tipo` se traduce
 * con `tipoCatalogo` (dec. 11). `activo` en `null` se descarta.
 */
function aDatosProducto(input: EntradaProducto): DatosProductoEntrada {
  const datos: DatosProductoEntrada = {};
  if (input.tipo !== undefined) datos.tipo = tipoCatalogo[input.tipo];
  if (input.nombre !== undefined) datos.nombre = input.nombre;
  if (input.tamanio !== undefined) datos.tamano = input.tamanio;
  if (input.gramosCafe !== undefined) datos.gramos = input.gramosCafe;
  if (input.variedad !== undefined) datos.variedad = input.variedad;
  if (input.precioBase !== undefined) datos.precio_base = input.precioBase;
  if (input.precioPorGramo !== undefined) datos.precio_por_gramo = input.precioPorGramo;
  if (input.descripcion !== undefined) datos.descripcion = input.descripcion;
  if (input.activo !== undefined && input.activo !== null) datos.activo = input.activo;
  return datos;
}

/** Comparación exacta con la lista blanca, sin recortar ni pasar a minúsculas (dec. 43). */
const esquemaProbarConexion = z.object({ host: z.enum(conexion.SERVIDORES_PERMITIDOS) });

export const Mutation = {
  async cambiarEstadoPedido(_: unknown, args: MutationCambiarEstadoPedidoArgs, ctx: Contexto) {
    requerirRol(ctx, 'BARISTA', 'ADMIN');
    const id = validar(esquemaId, args.id);
    const estado = estadoPedidoABase(args.estado);
    const cambio = await traducirDatosInvalidos(() => pedidos.cambiarEstadoDesdeGraphQL(id, estado));
    if (!cambio) {
      throw new GraphQLError('Pedido no encontrado.', { extensions: { code: 'NOT_FOUND' } });
    }
    ctx.loaders.invalidarPedidosPorMesa(cambio.pedido.mesa, estado, cambio.estadoAnterior);
    return pedidoAGraphQL(cambio);
  },

  async crearPedido(_: unknown, { input }: MutationCrearPedidoArgs, ctx: Contexto): Promise<Pedido> {
    const datos = validar(esquemaPedido, input);
    const resultado = await pedidos.crearDesdeGraphQL(datos);
    if (!resultado) {
      throw new GraphQLError('Pedido inválido.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const { pedido } = resultado;
    if (pedido.estado !== 'abierto') throw new Error('Estado inicial inesperado.');
    ctx.loaders.invalidarPedidosPorMesa(pedido.mesa, pedido.estado);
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
   * Crea un producto. Solo ADMIN; el rol se controla antes de validar. El service aplica las
   * reglas de la dec. 55 y el nombre único; sus rechazos llegan como BAD_USER_INPUT.
   */
  crearProducto: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<Producto> => {
    requerirRol(ctx, 'ADMIN');
    const { input } = validar(esquemaCrearProducto, args);

    const producto = await traducirDatosInvalidos(() => catalogo.crear(aDatosProducto(input)));
    return productoGuardadoAGraphQL(producto);
  },

  /**
   * Edita solo los campos enviados de un producto. Solo ADMIN; el rol se controla antes de
   * validar. Un id inexistente responde NOT_FOUND.
   */
  actualizarProducto: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<Producto> => {
    requerirRol(ctx, 'ADMIN');
    const { id, input } = validar(esquemaActualizarProducto, args);

    const producto = await traducirDatosInvalidos(() =>
      catalogo.actualizar(id, aDatosProducto(input))
    );
    if (!producto) {
      throw new GraphQLError('Producto no encontrado.', {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    return productoGuardadoAGraphQL(producto);
  },

  /**
   * Da de baja un producto (baja lógica). Solo ADMIN; el rol se controla antes de validar. Sobre
   * un producto inactivo devuelve `true` sin cambiar nada (CA-18). Un id inexistente responde
   * NOT_FOUND.
   */
  eliminarProducto: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<boolean> => {
    requerirRol(ctx, 'ADMIN');
    const { id } = validar(esquemaEliminarProducto, args);

    const producto = await catalogo.eliminar(id);
    if (!producto) {
      throw new GraphQLError('Producto no encontrado.', {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    return true;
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
