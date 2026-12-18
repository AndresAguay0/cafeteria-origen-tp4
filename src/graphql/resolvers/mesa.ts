import type { Contexto } from '../contexto';
import type { Mesa as MesaGraphQL, MesaPedidosArgs } from '../generated/types';
import { requerirRol } from '../seguridad';

export const Mesa = {
  pedidos(mesa: MesaGraphQL, _: MesaPedidosArgs, ctx: Contexto) {
    requerirRol(ctx, 'BARISTA', 'MOZO', 'ADMIN');
    // La creación no carga el historial de la mesa.
    return mesa.pedidos;
  },
};
