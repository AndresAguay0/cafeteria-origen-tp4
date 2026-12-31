import { NOTAS_ORIGEN, calcularPrecio } from '../../catalogo';
import type { Producto as ProductoGuardado, ProductoConPrecio, TipoProducto } from '../../tipos';
import type { Producto, TipoProducto as TipoGraphQL } from '../generated/types';
import { tipoAGraphQL } from '../tipoProducto';

export const tipoCatalogo: Record<TipoGraphQL, TipoProducto> = {
  EXPRESO: 'espresso',
  FILTRADO: 'filtrado',
  PASTELERIA: 'pasteleria',
};

export function productoAGraphQL(p: ProductoConPrecio): Producto {
  return {
    id: String(p.id),
    nombre: p.nombre,
    descripcion: p.descripcion,
    tipo: tipoAGraphQL(p.tipo),
    tamanio: p.tamano,
    gramosCafe: p.gramos,
    precioBase: Number(p.precio_base),
    precioPorGramo: Number(p.precio_por_gramo),
    precio: p.precio,
    variedad: p.variedad === null
      ? null
      : { nombre: p.variedad, descripcion: NOTAS_ORIGEN[p.variedad] },
  };
}

/**
 * Producto tal como lo devuelve el service al crear o editar, ya convertido para GraphQL: le
 * agrega `precio` con `calcularPrecio` (design, sección 1). Así el service no cambia lo que
 * devuelve al REST.
 */
export function productoGuardadoAGraphQL(p: ProductoGuardado): Producto {
  return productoAGraphQL({ ...p, precio: calcularPrecio(p) });
}
