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
for (const estado of Object.keys(estados) as EstadoPedido[]) {
  estadoGraphQL.set(estados[estado], estado);
}

// El historial se resuelve por separado en Mesa.pedidos, previa autorización.
type PedidoAdaptado = Omit<PedidoGraphQL, 'mesa'> & { mesa: Pick<Mesa, 'numero'> | null };

export function pedidoAGraphQL({ pedido, items }: PedidoConDetalle): PedidoAdaptado {
  const estado = estadoGraphQL.get(pedido.estado);
  if (!estado) throw new Error('Estado de pedido desconocido.');
  return {
    id: String(pedido.id),
    estado,
    creadoEn: pedido.creado_en.toISOString(),
    mesa: pedido.mesa === null ? null : { numero: Number(pedido.mesa) },
    cliente: pedido.cliente,
    total: Number(pedido.total),
    items: items.map(({ producto, cantidad, subtotal }) => ({
      producto: productoGuardadoAGraphQL(producto),
      cantidad,
      subtotal,
    })),
  };
}

export async function delegarListado(
  listarPedidos: ListarPedidos | undefined,
  { mesaId, estado, limit }: QueryPedidosArgs
): Promise<PedidoAdaptado[]> {
  // Dependencia opcional hasta conectar el servicio real de gestión.
  if (!listarPedidos) throw new Error('El listado de pedidos no está configurado.');
  const filtros: FiltrosListadoPedidos = { limit: limit ?? 50 };
  if (mesaId != null) filtros.mesaId = mesaId;
  if (estado != null) filtros.estado = estados[estado];
  const detalles = await listarPedidos(filtros);
  return detalles.map(pedidoAGraphQL);
}

export const Pedido = {
  cliente(padre: Pick<PedidoGraphQL, 'cliente'>, _: unknown, ctx: Contexto): string | null {
    return tieneRol(ctx, 'BARISTA', 'MOZO', 'ADMIN') ? padre.cliente ?? null : null;
  },
};
