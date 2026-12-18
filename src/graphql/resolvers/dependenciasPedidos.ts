import type { FiltrosListadoPedidos, PedidoConDetalle, listarPedidos, obtenerDetalle } from '../../services/pedidos.service';

export type { FiltrosListadoPedidos, PedidoConDetalle };
export type ListarPedidos = (filtros: FiltrosListadoPedidos) => Promise<PedidoConDetalle[]>;

export interface DependenciasPedidos {
  obtenerDetalle: typeof obtenerDetalle;
  listarPedidos: ListarPedidos;
}
