import type { Contexto } from '../contexto';
import type { Pedido as PedidoGraphQL } from '../generated/types';
import { tieneRol } from '../seguridad';

export const Pedido = {
  cliente(padre: Pick<PedidoGraphQL, 'cliente'>, _: unknown, ctx: Contexto): string | null {
    return tieneRol(ctx, 'BARISTA', 'MOZO', 'ADMIN') ? padre.cliente ?? null : null;
  },
};
