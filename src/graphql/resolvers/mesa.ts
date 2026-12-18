import type { DependenciasPedidos } from './dependenciasPedidos';
import type { Contexto } from '../contexto';
import type { Mesa as MesaGraphQL, MesaPedidosArgs } from '../generated/types';
import { requerirRol } from '../seguridad';

export function crearResolversMesa(_dependencias: Pick<DependenciasPedidos, 'listarPedidos'>) {
  return {
    pedidos(mesa: MesaGraphQL, _: MesaPedidosArgs, ctx: Contexto) {
      requerirRol(ctx, 'BARISTA', 'MOZO', 'ADMIN');
      // La creación no carga el historial de la mesa.
      return mesa.pedidos;
    },
  };
}

export const Mesa = crearResolversMesa({});
