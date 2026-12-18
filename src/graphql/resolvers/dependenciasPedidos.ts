import type { obtenerDetalle } from '../../services/pedidos.service';

export type PedidoConDetalle = NonNullable<Awaited<ReturnType<typeof obtenerDetalle>>>;

export interface FiltrosListadoPedidos {
  mesaId?: number;
  estado?: 'abierto' | 'preparando' | 'listo' | 'entregado' | 'cancelado';
  limit: number;
}

export type ListarPedidos = (filtros: FiltrosListadoPedidos) => Promise<PedidoConDetalle[]>;

export interface DependenciasPedidos {
  obtenerDetalle: typeof obtenerDetalle;
  listarPedidos?: ListarPedidos;
}
