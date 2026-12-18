import type { ResolversGraphQL } from '../servidor';
import { Mesa } from './mesa';
import { Mutation } from './mutation';
import { Pedido } from './pedido';
import { Query } from './query';
import { CantidadPorTipo, Facturacion, ProductoMasVendido } from './reporte';
import { Resena } from './resena';
import { Usuario } from './usuario';

/** Resolvers de la app real. Los usa src/app.ts cuando no recibe otros por opciones. */
export const resolvers: ResolversGraphQL = {
  Query,
  Mutation,
  Mesa,
  Pedido,
  Resena,
  Usuario,
  Facturacion,
  CantidadPorTipo,
  ProductoMasVendido,
};
