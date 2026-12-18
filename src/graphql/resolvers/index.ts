import type { ResolversGraphQL } from '../servidor';
import { Mutation } from './mutation';
import { Query } from './query';
import { CantidadPorTipo, Facturacion, ProductoMasVendido } from './reporte';
import { Resena } from './resena';
import { Usuario } from './usuario';

/** Resolvers de la app real. Los usa src/app.ts cuando no recibe otros por opciones. */
export const resolvers: ResolversGraphQL = {
  Query,
  Mutation,
  Resena,
  Usuario,
  Facturacion,
  CantidadPorTipo,
  ProductoMasVendido,
};
