import DataLoader from 'dataloader';

import { calcularPrecio } from '../catalogo';
import type { EstadoPedidoPersistido } from '../estadosPedido';
import * as catalogo from '../services/catalogo.service';
import * as pedidos from '../services/pedidos.service';
import type { ProductoConPrecio } from '../tipos';

export interface ClavePedidosMesa {
  numero: number;
  estado?: EstadoPedidoPersistido | null;
  limit?: number | null;
}

type ListaMesa = Awaited<ReturnType<typeof pedidos.listarPedidos>>;
interface ClaveMesaNormalizada {
  numero: number;
  estado: EstadoPedidoPersistido | null;
  limit: number;
}

export interface CargadoresPedidos {
  itemsPorPedido: DataLoader<number, pedidos.LineaPedidoGuardada[]>;
  productoHistorico: DataLoader<number, ProductoConPrecio>;
  pedidosPorMesa: DataLoader<ClavePedidosMesa, ListaMesa, string>;
}

function normalizarClaveMesa({ numero, estado, limit }: ClavePedidosMesa): ClaveMesaNormalizada {
  return { numero, estado: estado ?? null, limit: limit ?? 50 };
}

function serializarClaveMesa(clave: ClavePedidosMesa): string {
  return JSON.stringify(normalizarClaveMesa(clave));
}

/** Crea cachés independientes para la solicitud GraphQL actual. */
export function crearCargadoresPedidos(): CargadoresPedidos {
  return {
    itemsPorPedido: new DataLoader(async ids => {
      const itemsPorPedido = await pedidos.obtenerItemsPorPedidos(ids);
      return ids.map(id => itemsPorPedido.get(id) ?? []);
    }),
    productoHistorico: new DataLoader<number, ProductoConPrecio>(async ids => {
      const productos = await catalogo.obtenerPorIds(ids);
      return ids.map(id => {
        const producto = productos.get(id);
        if (!producto) return new Error('Falta el producto de un ítem del pedido.');
        return { ...producto, precio: calcularPrecio(producto) };
      });
    }),
    pedidosPorMesa: new DataLoader<ClavePedidosMesa, ListaMesa, string>(
      claves => Promise.all(claves.map(async clave => {
        const normalizada = normalizarClaveMesa(clave);
        const filtros: pedidos.FiltrosListadoPedidos = {
          mesaId: normalizada.numero,
          limit: normalizada.limit,
        };
        if (normalizada.estado !== null) filtros.estado = normalizada.estado;
        return pedidos.listarPedidos(filtros);
      })),
      { cacheKeyFn: serializarClaveMesa }
    ),
  };
}
