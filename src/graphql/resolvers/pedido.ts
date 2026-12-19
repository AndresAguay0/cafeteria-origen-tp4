import { z } from 'zod';
import type { Pedido as FilaPedido } from '../../tipos';
import { validar } from '../validacion';
import type { Contexto } from '../contexto';
import type { EstadoPedido, Mesa, Pedido as PedidoGraphQL, QueryPedidosArgs } from '../generated/types';
import { tieneRol } from '../seguridad';
import type { FiltrosListadoPedidos, ListarPedidos, PedidoConDetalle } from './dependenciasPedidos';
import { productoGuardadoAGraphQL } from './producto';

const estados: Record<EstadoPedido, NonNullable<FiltrosListadoPedidos['estado']>> = {
  PENDIENTE: 'abierto',
  EN_PREPARACION: 'preparando',
  LISTO: 'listo',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
};

const estadoGraphQL = new Map<string, EstadoPedido>();
const nombresEstado = Object.keys(estados) as EstadoPedido[];
for (const estado of nombresEstado) {
  estadoGraphQL.set(estados[estado], estado);
}

export function estadoPedidoABase(estado: EstadoPedido) {
  return estados[estado];
}

// El historial se resuelve por separado en Mesa.pedidos, previa autorización.
type PedidoAdaptado = Omit<PedidoGraphQL, 'mesa'> & { mesa: Pick<Mesa, 'numero'> | null };

function cabeceraAGraphQL(pedido: FilaPedido): Omit<PedidoAdaptado, 'items'> {
  const estado = estadoGraphQL.get(pedido.estado);
  if (!estado) throw new Error('Estado de pedido desconocido.');
  return {
    id: String(pedido.id),
    estado,
    creadoEn: pedido.creado_en.toISOString(),
    mesa: pedido.mesa === null ? null : { numero: Number(pedido.mesa) },
    cliente: pedido.cliente,
    total: Number(pedido.total),
  };
}

export function pedidoAGraphQL({ pedido, items }: PedidoConDetalle): PedidoAdaptado {
  return {
    ...cabeceraAGraphQL(pedido),
    items: items.map(({ producto, cantidad, subtotal }) => ({
      producto: productoGuardadoAGraphQL(producto),
      cantidad,
      subtotal,
    })),
  };
}

const esquemaListado = z.object({
  mesaId: z.number().int().min(1).max(20).nullish(),
  estado: z.enum(nombresEstado).nullish(),
  limit: z.number().int().min(1).max(100).nullish().transform(valor => valor ?? 50),
  orden: z.enum(['ASC', 'DESC']).optional(),
});

export async function delegarListado(listarPedidos: ListarPedidos, args: QueryPedidosArgs) {
  const { mesaId, estado, limit, orden } = validar(esquemaListado, args);
  const filtros: FiltrosListadoPedidos = { limit };
  if (mesaId != null) filtros.mesaId = mesaId;
  if (estado != null) filtros.estado = estadoPedidoABase(estado);
  if (orden !== undefined) filtros.orden = orden;
  const pedidos = await listarPedidos(filtros);
  return pedidos.map(pedidoAGraphQL);
}

export const Pedido = {
  cliente(padre: Pick<PedidoGraphQL, 'cliente'>, _: unknown, ctx: Contexto): string | null {
    return tieneRol(ctx, 'BARISTA', 'MOZO', 'ADMIN') ? padre.cliente ?? null : null;
  },
};
