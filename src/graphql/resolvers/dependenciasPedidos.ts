import type { listarPedidos, obtenerDetalle } from '../../services/pedidos.service';

export type PedidoConDetalle = NonNullable<Awaited<ReturnType<typeof obtenerDetalle>>>;

export type { FiltrosListadoPedidos } from '../../services/pedidos.service';
export type ListarPedidos = typeof listarPedidos;

export interface DependenciasPedidos {
  obtenerDetalle: typeof obtenerDetalle;
  listarPedidos: ListarPedidos;
}
