import { listarPedidos } from '../../services/pedidos.service';
import type { Contexto } from '../contexto';
import type { Mesa as MesaGraphQL, MesaPedidosArgs } from '../generated/types';
import { requerirRol } from '../seguridad';
import type { DependenciasPedidos } from './dependenciasPedidos';
import { delegarListado } from './pedido';

export function crearResolversMesa({ listarPedidos }: Pick<DependenciasPedidos, 'listarPedidos'>) {
  return {
    pedidos(mesa: Pick<MesaGraphQL, 'numero'>, { estado, limit }: MesaPedidosArgs, ctx: Contexto) {
      requerirRol(ctx, 'BARISTA', 'MOZO', 'ADMIN');
      return delegarListado(listarPedidos, { mesaId: mesa.numero, estado, limit });
    },
  };
}

export const Mesa = crearResolversMesa({ listarPedidos });
