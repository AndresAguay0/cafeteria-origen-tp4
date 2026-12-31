import type { DependenciasPedidos } from './dependenciasPedidos';
import { z } from 'zod';

import { NOTAS_ORIGEN } from '../../catalogo';
import * as catalogo from '../../services/catalogo.service';
import * as comentarios from '../../services/comentarios.service';
import { listarPedidos, obtenerDetalle } from '../../services/pedidos.service';
import * as reportes from '../../services/reportes.service';
import * as usuarios from '../../services/usuarios.service';
import type { Comentario, UsuarioSesion, UsuarioSinClave } from '../../tipos';
import type { Contexto } from '../contexto';
import type {
  Producto,
  QueryPedidoArgs,
  QueryPedidosArgs,
  QueryProductoArgs,
  QueryProductosArgs,
  QueryResolvers,
  Variedad,
} from '../generated/types';
import { delegarListado, pedidoAGraphQL } from './pedido';
import { productoAGraphQL, tipoCatalogo } from './producto';
import { requerirRol } from '../seguridad';
import { validar } from '../validacion';
import type { FilaCantidadPorTipo } from './reporte';

/** Límite de las colecciones (dec. 9). */
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAXIMO = 100;

/** Máximo de un ID SERIAL de PostgreSQL. */
const ID_SERIAL_MAXIMO = 2_147_483_647;

/**
 * El valor por defecto del esquema GraphQL cubre solo el argumento omitido. Un `null`
 * explícito llega al resolver, y acá se trata igual que la omisión.
 */
const esquemaLimite = z.object({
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

/** Extremos del período de los reportes (dec. 46 y 53). Uno omitido o `null` no limita. */
const camposPeriodo = {
  desde: esquemaFecha.nullish(),
  hasta: esquemaFecha.nullish(),
};

/** Con los dos extremos, `desde` no puede ser posterior a `hasta`. */
function periodoOrdenado({ desde, hasta }: reportes.Periodo): boolean {
  return !desde || !hasta || desde <= hasta;
}

/** Período de `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. */
const esquemaPeriodo = z.object(camposPeriodo).refine(periodoOrdenado);

/** Filtros de `reportePorOrigen` (dec. 10 y 46). Uno omitido o `null` no limita. */
const esquemaReportePorOrigen = z
  .object({
    origen: z.enum(['Brasil', 'Colombia', 'Etiopía']).nullish(),
    ...camposPeriodo,
  })
  .refine(periodoOrdenado);

function tieneNotaDeOrigen(nombre: string): nombre is keyof typeof NOTAS_ORIGEN {
  return Object.hasOwn(NOTAS_ORIGEN, nombre);
}

export function crearResolversQuery({ obtenerDetalle, listarPedidos }: DependenciasPedidos) {
  return {
    ...otrasConsultas,
    pedidos(_: unknown, args: QueryPedidosArgs, ctx: Contexto) {
      requerirRol(ctx, 'BARISTA', 'MOZO', 'ADMIN');
      return delegarListado(
        filtros => ctx.loaders.leerListadoRaiz(() => listarPedidos(filtros)),
        { ...args, orden: args.orden ?? 'DESC' },
      );
    },

    async pedido(_: unknown, { id }: QueryPedidoArgs) {
      if (!/^[0-9]+$/.test(id)) return null;
      const numero = Number(id);
      if (numero < 1 || numero > ID_SERIAL_MAXIMO) return null;

      const detalle = await obtenerDetalle(numero);
      return detalle ? pedidoAGraphQL(detalle) : null;
    },
  };
}

const otrasConsultas = {
  async productos(_: unknown, args: QueryProductosArgs): Promise<Producto[]> {
    const { limit } = validar(esquemaLimite, args);
    const { filtro } = args;
    const filas = await catalogo.listar(
      {
        tipo: filtro?.tipo == null ? undefined : tipoCatalogo[filtro.tipo],
        variedad: filtro?.origen ?? undefined,
        q: filtro?.texto ?? undefined,
      },
      { precioMax: filtro?.precioMax ?? undefined, limit }
    );
    return filas.map(productoAGraphQL);
  },

  async producto(_: unknown, { id }: QueryProductoArgs): Promise<Producto | null> {
    const idNumero = Number(id);
    if (!Number.isInteger(idNumero) || idNumero < 1 || idNumero > ID_SERIAL_MAXIMO) {
      return null;
    }

    const fila = await catalogo.obtener(idNumero, { soloActivos: true });
    return fila ? productoAGraphQL(fila) : null;
  },

  variedades: (async (): Promise<Variedad[]> => {
    const nombres = await catalogo.variedades();
    return nombres.map((nombre) => {
      if (!tieneNotaDeOrigen(nombre)) {
        throw new Error('El catálogo contiene una variedad sin nota de origen.');
      }
      return { nombre, descripcion: NOTAS_ORIGEN[nombre] };
    });
  }) satisfies NonNullable<QueryResolvers['variedades']>,

  /** Usuario de la sesión, o `null` si no hay sesión, venció o no existe (dec. 6). */
  yo: (_padre: unknown, _args: unknown, ctx: Contexto): UsuarioSesion | null => ctx.usuario,
  csrfToken: (_padre: unknown, _args: unknown, ctx: Contexto): string | null => ctx.csrfToken,

  /** Reseñas de la más nueva a la más vieja. Es pública: no controla la sesión. */
  resenas: async (_padre: unknown, args: unknown): Promise<Comentario[]> => {
    const { limit } = validar(esquemaLimite, args);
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

  /** Facturación y cantidad de pedidos del período (dec. 53). Solo ADMIN. */
  facturacion: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<reportes.Facturacion> => {
    requerirRol(ctx, 'ADMIN');
    const periodo = validar(esquemaPeriodo, args);
    return reportes.facturacion(periodo);
  },

  /** Unidades vendidas por tipo, en el orden del service. Solo ADMIN. */
  cantidadVendidaPorTipo: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<FilaCantidadPorTipo[]> => {
    requerirRol(ctx, 'ADMIN');
    const periodo = validar(esquemaPeriodo, args);
    const porTipo = await reportes.cantidadVendidaPorTipo(periodo);
    return Object.entries(porTipo).map(([tipo, unidades]) => ({ tipo, unidades }));
  },

  /** Producto con más unidades vendidas, o `null` si no hay ventas. Solo ADMIN. */
  masVendido: async (
    _padre: unknown,
    args: unknown,
    ctx: Contexto
  ): Promise<reportes.ProductoMasVendido | null> => {
    requerirRol(ctx, 'ADMIN');
    const periodo = validar(esquemaPeriodo, args);
    return reportes.masVendido(periodo);
  },

  /** Promedio por pedido, redondeado al entero más cercano (dec. 53). Solo ADMIN. */
  ticketPromedio: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<number> => {
    requerirRol(ctx, 'ADMIN');
    const periodo = validar(esquemaPeriodo, args);
    const { promedio } = await reportes.ticketPromedio(periodo);
    return Math.round(Number(promedio));
  },
};

export const Query = crearResolversQuery({ obtenerDetalle, listarPedidos });
