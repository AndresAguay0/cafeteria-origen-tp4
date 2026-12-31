import type { Contexto } from '../contexto';
import type { Mesa as MesaGraphQL, MesaPedidosArgs } from '../generated/types';
import { requerirRol } from '../seguridad';
import type { ListarPedidos } from './dependenciasPedidos';
import { delegarListado } from './pedido';

export function crearResolversMesa({ listarPedidos }: { listarPedidos?: ListarPedidos } = {}) {
  return {
    pedidos(mesa: Pick<MesaGraphQL, 'numero'>, { estado, limit }: MesaPedidosArgs, ctx: Contexto) {
      requerirRol(ctx, 'BARISTA', 'MOZO', 'ADMIN');
      const listar: ListarPedidos = listarPedidos ?? (filtros => ctx.loaders.pedidosPorMesa.load({
        numero: mesa.numero, estado: filtros.estado, limit: filtros.limit,
      }));
      return delegarListado(listar, { mesaId: mesa.numero, estado, limit });
    },
  };
}

export const Mesa = crearResolversMesa();
