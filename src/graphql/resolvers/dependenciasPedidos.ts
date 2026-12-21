import type { FiltrosListadoPedidos, PedidoConDetalle, PedidoLeido, obtenerDetalle } from '../../services/pedidos.service';

export type { FiltrosListadoPedidos, PedidoConDetalle };
export type ListarPedidos = (filtros: FiltrosListadoPedidos) => Promise<PedidoLeido[]>;

export interface DependenciasPedidos {
  obtenerDetalle: typeof obtenerDetalle;
  listarPedidos: ListarPedidos;
}
