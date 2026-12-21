import { z } from 'zod';
import { estadoPedidoABase, estadoPedidoDesdeBase, nombresEstadoPedido } from '../../estadosPedido';
import { importesLinea, type PedidoLeido } from '../../services/pedidos.service';
import type { Pedido as FilaPedido } from '../../tipos';
import { validar } from '../validacion';
import type { Contexto } from '../contexto';
import type { ItemPedido as ItemGraphQL, Mesa, Pedido as PedidoGraphQL, QueryPedidosArgs } from '../generated/types';
import { tieneRol } from '../seguridad';
import type { FiltrosListadoPedidos, ListarPedidos } from './dependenciasPedidos';
import { productoAGraphQL, productoGuardadoAGraphQL } from './producto';

// El historial se resuelve por separado en Mesa.pedidos, previa autorización.
type PedidoAdaptado = Omit<PedidoGraphQL, 'mesa' | 'items'> & {
  mesa: Pick<Mesa, 'numero'> | null;
  items?: ItemGraphQL[];
};

function cabeceraAGraphQL(pedido: FilaPedido): Omit<PedidoAdaptado, 'items'> {
  const estado = estadoPedidoDesdeBase(pedido.estado);
  if (!estado) throw new Error('Estado de pedido desconocido.');
  return {
    id: String(pedido.id),
    estado,
    creadoEn: pedido.creado_en.toISOString(),
    mesa: pedido.mesa === null ? null : { numero: Number(pedido.mesa) },
    cliente: pedido.cliente,
    total: Number(pedido.total),
  };
}

export function pedidoAGraphQL(lectura: PedidoLeido): PedidoAdaptado {
  const cabecera = cabeceraAGraphQL(lectura.pedido);
  if (!('items' in lectura)) return cabecera;
  return {
    ...cabecera,
    items: lectura.items.map(({ producto, cantidad, subtotal }) => ({
      producto: productoGuardadoAGraphQL(producto),
      cantidad,
      subtotal,
    })),
  };
}

const esquemaListado = z.object({
  mesaId: z.number().int().min(1).max(20).nullish(),
  estado: z.enum(nombresEstadoPedido).nullish(),
  limit: z.number().int().min(1).max(100).nullish().transform(valor => valor ?? 50),
  orden: z.enum(['ASC', 'DESC']).optional(),
});

export async function delegarListado(listarPedidos: ListarPedidos, args: QueryPedidosArgs) {
  const { mesaId, estado, limit, orden } = validar(esquemaListado, args);
  const filtros: FiltrosListadoPedidos = { limit };
  if (mesaId != null) filtros.mesaId = mesaId;
  if (estado != null) filtros.estado = estadoPedidoABase(estado);
  if (orden !== undefined) filtros.orden = orden;
  const pedidos = await listarPedidos(filtros);
  return pedidos.map(pedidoAGraphQL);
}

export const Pedido = {
  mesa(padre: Pick<PedidoAdaptado, 'mesa'>): PedidoAdaptado['mesa'] {
    return padre.mesa;
  },

  async items(padre: Pick<PedidoAdaptado, 'id' | 'items'>, _: unknown, ctx: Contexto) {
    if (padre.items) return padre.items;
    const lineas = await ctx.loaders.itemsPorPedido.load(Number(padre.id));
    return lineas.map(linea => ({
      ...importesLinea(linea),
      // GraphQL invoca esta función solo si se seleccionó ItemPedido.producto.
      producto: async () => productoAGraphQL(await ctx.loaders.productoHistorico.load(linea.producto_id)),
    }));
  },

  cliente(padre: Pick<PedidoGraphQL, 'cliente'>, _: unknown, ctx: Contexto): string | null {
    return tieneRol(ctx, 'BARISTA', 'MOZO', 'ADMIN') ? padre.cliente ?? null : null;
  },
};
