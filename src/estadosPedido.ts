import type { EstadoPedido } from './graphql/generated/types';

const estados = {
  PENDIENTE: 'abierto',
  EN_PREPARACION: 'preparando',
  LISTO: 'listo',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
} as const satisfies Record<EstadoPedido, string>;

export type EstadoPedidoPersistido = (typeof estados)[EstadoPedido];

export const nombresEstadoPedido = Object.keys(estados) as EstadoPedido[];

const estadoGraphQL = new Map<string, EstadoPedido>(
  nombresEstadoPedido.map(estado => [estados[estado], estado])
);

export function esEstadoPedidoPersistido(estado: string): estado is EstadoPedidoPersistido {
  return estadoGraphQL.has(estado);
}

export function estadoPedidoABase(estado: EstadoPedido): EstadoPedidoPersistido {
  return estados[estado];
}

export function estadoPedidoDesdeBase(estado: string): EstadoPedido | undefined {
  return estadoGraphQL.get(estado);
}
