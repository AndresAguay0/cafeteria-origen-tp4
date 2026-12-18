import type { TipoProducto } from '../tipos';

/** Valores del enum `TipoProducto` del esquema GraphQL. */
export type TipoProductoGraphQL = 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';

/**
 * Traducción de los valores guardados en la base a los del enum (dec. 11). No alcanza con
 * pasar a mayúsculas: `espresso` y `EXPRESO` se escriben distinto.
 */
const TIPOS_GRAPHQL: Record<TipoProducto, TipoProductoGraphQL> = {
  espresso: 'EXPRESO',
  filtrado: 'FILTRADO',
  pasteleria: 'PASTELERIA',
};

/** Indica si el valor guardado en la base es uno de los tipos conocidos. */
function esTipoProducto(tipo: string): tipo is TipoProducto {
  return Object.hasOwn(TIPOS_GRAPHQL, tipo);
}

/**
 * Valor del enum para el tipo guardado en la base. La base no valida `tipo`: con un valor
 * desconocido lanza un error, que el cliente recibe como INTERNAL_SERVER_ERROR (design,
 * Risks).
 */
export function tipoAGraphQL(tipo: string): TipoProductoGraphQL {
  if (!esTipoProducto(tipo)) {
    throw new Error(`Tipo de producto desconocido: ${tipo}`);
  }
  return TIPOS_GRAPHQL[tipo];
}
