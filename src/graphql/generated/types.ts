import type { GraphQLResolveInfo } from 'graphql';
import type { Contexto } from '../contexto';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type ActualizarProductoInput = {
  activo?: InputMaybe<Scalars['Boolean']['input']>;
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramosCafe?: InputMaybe<Scalars['Int']['input']>;
  nombre?: InputMaybe<Scalars['String']['input']>;
  precioBase?: InputMaybe<Scalars['Int']['input']>;
  precioPorGramo?: InputMaybe<Scalars['Int']['input']>;
  tamanio?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
  variedad?: InputMaybe<Scalars['String']['input']>;
};

export type ActualizarUsuarioInput = {
  contrasena?: InputMaybe<Scalars['String']['input']>;
  nombre?: InputMaybe<Scalars['String']['input']>;
  usuario?: InputMaybe<Scalars['String']['input']>;
};

export type CantidadPorTipo = {
  __typename?: 'CantidadPorTipo';
  tipo: TipoProducto;
  unidades: Scalars['Int']['output'];
};

export type EstadoPedido =
  | 'CANCELADO'
  | 'ENTREGADO'
  | 'EN_PREPARACION'
  | 'LISTO'
  | 'PENDIENTE';

export type Facturacion = {
  __typename?: 'Facturacion';
  facturado: Scalars['Int']['output'];
  pedidos: Scalars['Int']['output'];
};

export type FiltroProductos = {
  origen?: InputMaybe<Scalars['String']['input']>;
  precioMax?: InputMaybe<Scalars['Int']['input']>;
  texto?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
};

export type ItemPedido = {
  __typename?: 'ItemPedido';
  cantidad: Scalars['Int']['output'];
  producto: Producto;
  subtotal: Scalars['Int']['output'];
};

export type ItemPedidoInput = {
  cantidad: Scalars['Int']['input'];
  productoId: Scalars['ID']['input'];
};

export type Mesa = {
  __typename?: 'Mesa';
  numero: Scalars['Int']['output'];
  pedidos: Array<Pedido>;
};


export type MesaPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limit?: InputMaybe<Scalars['Int']['input']>;
};

export type Mutation = {
  __typename?: 'Mutation';
  actualizarProducto: Producto;
  actualizarUsuario: Usuario;
  cambiarEstadoPedido: Pedido;
  cambiarMiContrasena: Usuario;
  cambiarRol: Usuario;
  crearPedido: Pedido;
  crearProducto: Producto;
  crearResena: Resena;
  eliminarProducto: Scalars['Boolean']['output'];
  eliminarResena: Scalars['Boolean']['output'];
  login: Usuario;
  logout: Scalars['Boolean']['output'];
  probarConexion: ResultadoPing;
};


export type MutationActualizarProductoArgs = {
  id: Scalars['ID']['input'];
  input: ActualizarProductoInput;
};


export type MutationActualizarUsuarioArgs = {
  id: Scalars['ID']['input'];
  input: ActualizarUsuarioInput;
};


export type MutationCambiarEstadoPedidoArgs = {
  estado: EstadoPedido;
  id: Scalars['ID']['input'];
};


export type MutationCambiarMiContrasenaArgs = {
  nueva: Scalars['String']['input'];
};


export type MutationCambiarRolArgs = {
  rol: Rol;
  usuarioId: Scalars['ID']['input'];
};


export type MutationCrearPedidoArgs = {
  input: NuevoPedidoInput;
};


export type MutationCrearProductoArgs = {
  input: NuevoProductoInput;
};


export type MutationCrearResenaArgs = {
  puntaje: Scalars['Int']['input'];
  texto: Scalars['String']['input'];
};


export type MutationEliminarProductoArgs = {
  id: Scalars['ID']['input'];
};


export type MutationEliminarResenaArgs = {
  id: Scalars['ID']['input'];
};


export type MutationLoginArgs = {
  contrasena: Scalars['String']['input'];
  usuario: Scalars['String']['input'];
};


export type MutationProbarConexionArgs = {
  host: Scalars['String']['input'];
};

export type NuevoPedidoInput = {
  cliente?: InputMaybe<Scalars['String']['input']>;
  items: Array<ItemPedidoInput>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
};

export type NuevoProductoInput = {
  activo?: InputMaybe<Scalars['Boolean']['input']>;
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramosCafe?: InputMaybe<Scalars['Int']['input']>;
  nombre: Scalars['String']['input'];
  precioBase: Scalars['Int']['input'];
  precioPorGramo: Scalars['Int']['input'];
  tamanio?: InputMaybe<Scalars['String']['input']>;
  tipo: TipoProducto;
  variedad?: InputMaybe<Scalars['String']['input']>;
};

export type OrdenPedido =
  | 'ASC'
  | 'DESC';

export type Pedido = {
  __typename?: 'Pedido';
  cliente?: Maybe<Scalars['String']['output']>;
  creadoEn: Scalars['String']['output'];
  estado: EstadoPedido;
  id: Scalars['ID']['output'];
  items: Array<ItemPedido>;
  mesa?: Maybe<Mesa>;
  total: Scalars['Int']['output'];
};

export type Producto = {
  __typename?: 'Producto';
  descripcion?: Maybe<Scalars['String']['output']>;
  gramosCafe?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  precio: Scalars['Int']['output'];
  precioBase: Scalars['Int']['output'];
  precioPorGramo: Scalars['Int']['output'];
  tamanio?: Maybe<Scalars['String']['output']>;
  tipo: TipoProducto;
  variedad?: Maybe<Variedad>;
};

export type ProductoMasVendido = {
  __typename?: 'ProductoMasVendido';
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  tipo: TipoProducto;
  unidades: Scalars['Int']['output'];
};

export type Query = {
  __typename?: 'Query';
  cantidadVendidaPorTipo: Array<CantidadPorTipo>;
  csrfToken?: Maybe<Scalars['String']['output']>;
  facturacion: Facturacion;
  masVendido?: Maybe<ProductoMasVendido>;
  pedido?: Maybe<Pedido>;
  pedidos: Array<Pedido>;
  producto?: Maybe<Producto>;
  productos: Array<Producto>;
  reportePorOrigen: Array<ReporteOrigen>;
  resenas: Array<Resena>;
  ticketPromedio: Scalars['Int']['output'];
  usuarios: Array<Usuario>;
  variedades: Array<Variedad>;
  yo?: Maybe<Usuario>;
};


export type QueryCantidadVendidaPorTipoArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};


export type QueryFacturacionArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};


export type QueryMasVendidoArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};


export type QueryPedidoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
  orden?: InputMaybe<OrdenPedido>;
};


export type QueryProductoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryProductosArgs = {
  filtro?: InputMaybe<FiltroProductos>;
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryReportePorOrigenArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
  origen?: InputMaybe<Scalars['String']['input']>;
};


export type QueryResenasArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryTicketPromedioArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};

export type ReporteOrigen = {
  __typename?: 'ReporteOrigen';
  facturado: Scalars['Int']['output'];
  producto: Scalars['String']['output'];
  unidades: Scalars['Int']['output'];
  variedad: Scalars['String']['output'];
};

export type Resena = {
  __typename?: 'Resena';
  autor: Scalars['String']['output'];
  creadaEn: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  puntaje: Scalars['Int']['output'];
  texto: Scalars['String']['output'];
};

export type ResultadoPing = {
  __typename?: 'ResultadoPing';
  comando: Scalars['String']['output'];
  error?: Maybe<Scalars['String']['output']>;
  salida?: Maybe<Scalars['String']['output']>;
};

export type Rol =
  | 'ADMIN'
  | 'BARISTA'
  | 'CLIENTE'
  | 'MOZO';

export type TipoProducto =
  | 'EXPRESO'
  | 'FILTRADO'
  | 'PASTELERIA';

export type Usuario = {
  __typename?: 'Usuario';
  id: Scalars['ID']['output'];
  nombre?: Maybe<Scalars['String']['output']>;
  rol: Rol;
  usuario: Scalars['String']['output'];
};

export type Variedad = {
  __typename?: 'Variedad';
  descripcion: Scalars['String']['output'];
  nombre: Scalars['String']['output'];
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  ActualizarProductoInput: ActualizarProductoInput;
  ActualizarUsuarioInput: ActualizarUsuarioInput;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  CantidadPorTipo: ResolverTypeWrapper<CantidadPorTipo>;
  EstadoPedido: EstadoPedido;
  Facturacion: ResolverTypeWrapper<Facturacion>;
  FiltroProductos: FiltroProductos;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPedido: ResolverTypeWrapper<ItemPedido>;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: ResolverTypeWrapper<Mesa>;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  NuevoPedidoInput: NuevoPedidoInput;
  NuevoProductoInput: NuevoProductoInput;
  OrdenPedido: OrdenPedido;
  Pedido: ResolverTypeWrapper<Pedido>;
  Producto: ResolverTypeWrapper<Producto>;
  ProductoMasVendido: ResolverTypeWrapper<ProductoMasVendido>;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  ReporteOrigen: ResolverTypeWrapper<ReporteOrigen>;
  Resena: ResolverTypeWrapper<Resena>;
  ResultadoPing: ResolverTypeWrapper<ResultadoPing>;
  Rol: Rol;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TipoProducto: TipoProducto;
  Usuario: ResolverTypeWrapper<Usuario>;
  Variedad: ResolverTypeWrapper<Variedad>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  ActualizarProductoInput: ActualizarProductoInput;
  ActualizarUsuarioInput: ActualizarUsuarioInput;
  Boolean: Scalars['Boolean']['output'];
  CantidadPorTipo: CantidadPorTipo;
  Facturacion: Facturacion;
  FiltroProductos: FiltroProductos;
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  ItemPedido: ItemPedido;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: Mesa;
  Mutation: Record<PropertyKey, never>;
  NuevoPedidoInput: NuevoPedidoInput;
  NuevoProductoInput: NuevoProductoInput;
  Pedido: Pedido;
  Producto: Producto;
  ProductoMasVendido: ProductoMasVendido;
  Query: Record<PropertyKey, never>;
  ReporteOrigen: ReporteOrigen;
  Resena: Resena;
  ResultadoPing: ResultadoPing;
  String: Scalars['String']['output'];
  Usuario: Usuario;
  Variedad: Variedad;
};

export type CantidadPorTipoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['CantidadPorTipo'] = ResolversParentTypes['CantidadPorTipo']> = {
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type FacturacionResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Facturacion'] = ResolversParentTypes['Facturacion']> = {
  facturado?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pedidos?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type ItemPedidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ItemPedido'] = ResolversParentTypes['ItemPedido']> = {
  cantidad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  producto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType>;
  subtotal?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type MesaResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Mesa'] = ResolversParentTypes['Mesa']> = {
  numero?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<MesaPedidosArgs, 'limit'>>;
};

export type MutationResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  actualizarProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationActualizarProductoArgs, 'id' | 'input'>>;
  actualizarUsuario?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationActualizarUsuarioArgs, 'id' | 'input'>>;
  cambiarEstadoPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCambiarEstadoPedidoArgs, 'estado' | 'id'>>;
  cambiarMiContrasena?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationCambiarMiContrasenaArgs, 'nueva'>>;
  cambiarRol?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationCambiarRolArgs, 'rol' | 'usuarioId'>>;
  crearPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCrearPedidoArgs, 'input'>>;
  crearProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationCrearProductoArgs, 'input'>>;
  crearResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, RequireFields<MutationCrearResenaArgs, 'puntaje' | 'texto'>>;
  eliminarProducto?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationEliminarProductoArgs, 'id'>>;
  eliminarResena?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationEliminarResenaArgs, 'id'>>;
  login?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'contrasena' | 'usuario'>>;
  logout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  probarConexion?: Resolver<ResolversTypes['ResultadoPing'], ParentType, ContextType, RequireFields<MutationProbarConexionArgs, 'host'>>;
};

export type PedidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Pedido'] = ResolversParentTypes['Pedido']> = {
  cliente?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['EstadoPedido'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemPedido']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['Mesa']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type ProductoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Producto'] = ResolversParentTypes['Producto']> = {
  descripcion?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  gramosCafe?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precio?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  precioBase?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  precioPorGramo?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  tamanio?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['Variedad']>, ParentType, ContextType>;
};

export type ProductoMasVendidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ProductoMasVendido'] = ResolversParentTypes['ProductoMasVendido']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type QueryResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  cantidadVendidaPorTipo?: Resolver<Array<ResolversTypes['CantidadPorTipo']>, ParentType, ContextType, Partial<QueryCantidadVendidaPorTipoArgs>>;
  csrfToken?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  facturacion?: Resolver<ResolversTypes['Facturacion'], ParentType, ContextType, Partial<QueryFacturacionArgs>>;
  masVendido?: Resolver<Maybe<ResolversTypes['ProductoMasVendido']>, ParentType, ContextType, Partial<QueryMasVendidoArgs>>;
  pedido?: Resolver<Maybe<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<QueryPedidoArgs, 'id'>>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<QueryPedidosArgs, 'limit' | 'orden'>>;
  producto?: Resolver<Maybe<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductoArgs, 'id'>>;
  productos?: Resolver<Array<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductosArgs, 'limit'>>;
  reportePorOrigen?: Resolver<Array<ResolversTypes['ReporteOrigen']>, ParentType, ContextType, Partial<QueryReportePorOrigenArgs>>;
  resenas?: Resolver<Array<ResolversTypes['Resena']>, ParentType, ContextType, RequireFields<QueryResenasArgs, 'limit'>>;
  ticketPromedio?: Resolver<ResolversTypes['Int'], ParentType, ContextType, Partial<QueryTicketPromedioArgs>>;
  usuarios?: Resolver<Array<ResolversTypes['Usuario']>, ParentType, ContextType>;
  variedades?: Resolver<Array<ResolversTypes['Variedad']>, ParentType, ContextType>;
  yo?: Resolver<Maybe<ResolversTypes['Usuario']>, ParentType, ContextType>;
};

export type ReporteOrigenResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ReporteOrigen'] = ResolversParentTypes['ReporteOrigen']> = {
  facturado?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  producto?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  variedad?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type ResenaResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Resena'] = ResolversParentTypes['Resena']> = {
  autor?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  creadaEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  puntaje?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  texto?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type ResultadoPingResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ResultadoPing'] = ResolversParentTypes['ResultadoPing']> = {
  comando?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  error?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  salida?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type UsuarioResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Usuario'] = ResolversParentTypes['Usuario']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  rol?: Resolver<ResolversTypes['Rol'], ParentType, ContextType>;
  usuario?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type VariedadResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Variedad'] = ResolversParentTypes['Variedad']> = {
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type Resolvers<ContextType = Contexto> = {
  CantidadPorTipo?: CantidadPorTipoResolvers<ContextType>;
  Facturacion?: FacturacionResolvers<ContextType>;
  ItemPedido?: ItemPedidoResolvers<ContextType>;
  Mesa?: MesaResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Pedido?: PedidoResolvers<ContextType>;
  Producto?: ProductoResolvers<ContextType>;
  ProductoMasVendido?: ProductoMasVendidoResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReporteOrigen?: ReporteOrigenResolvers<ContextType>;
  Resena?: ResenaResolvers<ContextType>;
  ResultadoPing?: ResultadoPingResolvers<ContextType>;
  Usuario?: UsuarioResolvers<ContextType>;
  Variedad?: VariedadResolvers<ContextType>;
};

