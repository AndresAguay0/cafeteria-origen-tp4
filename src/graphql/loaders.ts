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

type ListaMesa = pedidos.PedidoLeido[];
type LeerCabeceras = () => Promise<pedidos.PedidoLeido[]>;
interface ClaveMesaNormalizada {
  numero: number;
  estado: EstadoPedidoPersistido | null;
  limit: number;
}

export interface CargadoresPedidos {
  leerListadoRaiz(lectura: LeerCabeceras): ReturnType<LeerCabeceras>;
  itemsPorPedido: DataLoader<number, pedidos.LineaPedidoGuardada[]>;
  productoHistorico: DataLoader<number, ProductoConPrecio>;
  pedidosPorMesa: DataLoader<ClavePedidosMesa, ListaMesa, string>;
  invalidarPedidosPorMesa(mesa: string | null, estado: EstadoPedidoPersistido, anterior?: EstadoPedidoPersistido): void;
}

function normalizarClaveMesa({ numero, estado, limit }: ClavePedidosMesa): ClaveMesaNormalizada {
  return { numero, estado: estado ?? null, limit: limit ?? 50 };
}

function prefijoLista(numero: number, estado: EstadoPedidoPersistido | null): string {
  return `${numero}:${estado ?? ''}:`;
}

function serializarClaveMesa(clave: ClavePedidosMesa): string {
  const { numero, estado, limit } = normalizarClaveMesa(clave);
  return prefijoLista(numero, estado) + limit;
}

async function cargarPedidosPorMesa(claves: readonly ClavePedidosMesa[]) {
  const grupos = new Map<string, {
    estado: EstadoPedidoPersistido | null;
    limit: number;
    porMesa: Map<number, ListaMesa>;
  }>();

  // Cada posición conserva su lista, incluso si el filtro no encuentra pedidos.
  const listas = claves.map(clave => {
    const { numero, estado, limit } = normalizarClaveMesa(clave);
    const filtro = JSON.stringify([estado, limit]);
    let grupo = grupos.get(filtro);
    if (!grupo) {
      grupo = { estado, limit, porMesa: new Map() };
      grupos.set(filtro, grupo);
    }
    const lista = grupo.porMesa.get(numero) ?? [];
    grupo.porMesa.set(numero, lista);
    return lista;
  });

  await Promise.all([...grupos.values()].map(async ({ estado, limit, porMesa }) => {
    const filas = await pedidos.listarPedidos({ mesas: [...porMesa.keys()], estado, limit });
    for (const fila of filas) {
      porMesa.get(Number(fila.pedido.mesa))?.push(fila);
    }
  }));
  return listas;
}

/** Crea cachés independientes para la solicitud GraphQL actual. */
export function crearCargadoresPedidos(): CargadoresPedidos {
  const cacheMesas = new Map<string, Promise<ListaMesa>>();
  // Resolver juntas las cabeceras de una tanda para que sus relaciones se carguen en el mismo turno.
  // Cada lectura conserva sus filtros y su resultado, incluido un posible error.
  const cabeceras = new DataLoader<LeerCabeceras, PromiseSettledResult<pedidos.PedidoLeido[]>>(
    lecturas => Promise.allSettled(lecturas.map(async leer => leer())),
    { cache: false },
  );
  return {
    async leerListadoRaiz(lectura) {
      const resultado = await cabeceras.load(lectura);
      if (resultado.status === 'rejected') throw resultado.reason;
      return resultado.value;
    },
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
      cargarPedidosPorMesa, { cacheKeyFn: serializarClaveMesa, cacheMap: cacheMesas }
    ),
    invalidarPedidosPorMesa(mesa, estado, anterior) {
      if (mesa === null) return;
      const numero = Number(mesa);
      const prefijos = [prefijoLista(numero, null), prefijoLista(numero, estado)];
      if (anterior !== undefined) prefijos.push(prefijoLista(numero, anterior));
      // Retirar las entradas de todos los límites sin alterar las listas ya entregadas.
      for (const clave of cacheMesas.keys()) {
        if (prefijos.some(prefijo => clave.startsWith(prefijo))) cacheMesas.delete(clave);
      }
    },
  };
}
