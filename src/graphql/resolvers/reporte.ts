import type {
  Facturacion as FilaFacturacion,
  ProductoMasVendido as FilaMasVendido,
} from '../../services/reportes.service';
import { tipoAGraphQL, type TipoProductoGraphQL } from '../tipoProducto';

/** Fila de `cantidadVendidaPorTipo`, con el tipo como está guardado en la base. */
export interface FilaCantidadPorTipo {
  tipo: string;
  unidades: number;
}

/*
 * Tipos de los reportes (design, secciones 1 y 4). PostgreSQL devuelve las sumas y los
 * conteos como texto: acá se pasan a número. Los importes se redondean al entero más cercano
 * (dec. 53), porque el esquema los declara `Int`. El service no los convierte, porque el
 * REST los sigue mandando como texto.
 */

/** Tipo `Facturacion`. */
export const Facturacion = {
  facturado: (padre: FilaFacturacion): number => Math.round(Number(padre.facturado)),
  pedidos: (padre: FilaFacturacion): number => Number(padre.pedidos),
};

/** Tipo `CantidadPorTipo`. `unidades` ya llega como número y se resuelve solo. */
export const CantidadPorTipo = {
  tipo: (padre: FilaCantidadPorTipo): TipoProductoGraphQL => tipoAGraphQL(padre.tipo),
};

/** Tipo `ProductoMasVendido`. `id` y `nombre` se resuelven solos. */
export const ProductoMasVendido = {
  tipo: (padre: FilaMasVendido): TipoProductoGraphQL => tipoAGraphQL(padre.tipo),
  unidades: (padre: FilaMasVendido): number => Number(padre.unidades),
};
