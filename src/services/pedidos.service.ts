import type { PoolClient } from 'pg';
import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import { esEstadoPedidoPersistido, type EstadoPedidoPersistido } from '../estadosPedido';
import type { OrdenPedido } from '../graphql/generated/types';
import { obtenerPorIds } from './catalogo.service';
import { ErrorDatosInvalidos } from './errores';
import type {
  Pedido,
  PedidoConItems,
  PedidoItem,
  Producto,
  ErrorHttp,
} from '../tipos';
/** Un renglón del pedido, tal como llega en el cuerpo de la petición. */
export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

/** Pedido nuevo, tal como llega en el cuerpo de la petición. */
export interface NuevoPedido {
  mesa: string;
  cliente: string;
  items: ItemPedido[];
}

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de pedidos.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Validación de entrada débil o insuficiente (OWASP A04:2021)
 * -----------------------------------------------------------------------------
 * No se valida nada de lo que llega en el cuerpo de la petición:
 *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
 *    cero, un número decimal o un texto.
 *  - No hay un máximo de items ni de cantidad (DoS / facturas absurdas).
 *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
 *  - Si el productoId no existe, la excepción sube y se filtra el stack.
 *
 * La corrección es validar TIPO (entero), RANGO (1..N), LONGITUD y FORMATO
 * de cada campo en el servidor, usando listas blancas.
 * -----------------------------------------------------------------------------
 */

/**
 * Crea un pedido a partir de una lista de items { productoId, cantidad }.
 * Total = suma de calcularPrecio(producto) x cantidad
 */
export async function crear({
  mesa,
  cliente,
  items,
}: NuevoPedido): Promise<PedidoConItems | null> {

  // Genera un error HTTP 400 para las entradas inválidas.
  const errorValidacion = (mensaje: string): ErrorHttp => {
    const error = new Error(mensaje) as ErrorHttp;
    error.status = 400;
    return error;
  };

  // Validar los datos generales del pedido.
  if (
    typeof mesa !== 'string' ||
    mesa.trim().length === 0 ||
    mesa.length > 20
  ) {
    throw errorValidacion('La mesa no es válida.');
  }

  if (
    typeof cliente !== 'string' ||
    cliente.trim().length === 0 ||
    cliente.length > 100
  ) {
    throw errorValidacion('El nombre del cliente no es válido.');
  }

  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 20
  ) {
    throw errorValidacion(
      'El pedido debe tener entre 1 y 20 productos.'
    );
  }

  // Validar todos los items antes de consultar o modificar la base.
  for (const item of items) {
    if (
      !item ||
      !Number.isSafeInteger(item.productoId) ||
      item.productoId <= 0
    ) {
      throw errorValidacion(
        'El identificador del producto no es válido.'
      );
    }

    if (
      !Number.isSafeInteger(item.cantidad) ||
      item.cantidad < 1 ||
      item.cantidad > 100
    ) {
      throw errorValidacion(
        'La cantidad debe ser un entero entre 1 y 100.'
      );
    }
  }

  const filas: ItemConPrecio[] = [];

  for (const item of items) {
    const producto = await buscarProducto(item.productoId);

    if (!producto) {
      throw errorValidacion(
        'El producto solicitado no existe.'
      );
    }

    const precioUnitario = calcularPrecio(producto);

    filas.push({
      productoId: producto.id,
      cantidad: item.cantidad,
      precioUnitario,
    });
  }

  const pedido = await guardarPedido(db.pool, mesa, cliente, filas);
  return obtenerConItems(pedido.id);
}

const ID_MAXIMO_POSTGRES = 2_147_483_647;

/** Creación pública por GraphQL. La entrada REST conserva sus propias reglas. */
export async function crearDesdeGraphQL({ items, mesaId, cliente }: {
  items: ItemPedido[];
  mesaId?: number | null;
  cliente?: string | null;
}) {
  if (items.length < 1 || items.length > 20) return null;
  if (items.some(({ productoId, cantidad }) =>
    !Number.isInteger(productoId) || productoId < 1 || productoId > ID_MAXIMO_POSTGRES ||
    !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20
  )) return null;

  const mesa = mesaId == null ? null : String(mesaId);
  const conexion = await db.pool.connect();
  let descartar = false;
  try {
    await conexion.query('BEGIN');
    let confirmado = false;
    try {
      const resultado = await crearEnTransaccion(conexion, items, mesa, cliente ?? null);
      if (!resultado) return null;
      await conexion.query('COMMIT');
      confirmado = true;
      return resultado;
    } finally {
      // También se revierte el rechazo por un producto ausente o inactivo.
      if (!confirmado) await conexion.query('ROLLBACK');
    }
  } catch (error) {
    descartar = true;
    throw error;
  } finally {
    conexion.release(descartar);
  }
}

async function crearEnTransaccion(
  conexion: PoolClient,
  items: ItemPedido[],
  mesa: string | null,
  cliente: string | null
) {
  const ids = [...new Set(items.map(item => item.productoId))];
  const activos = await obtenerPorIds(ids, { soloActivos: true, conexion });
  if (activos.size !== ids.length) return null;

  const productos = new Map([...activos.values()].map(p => [p.id, { ...p, precio: calcularPrecio(p) }]));
  // Solo la lectura deduplica IDs. Cada renglón conserva su posición y cantidad.
  const filas = [];
  for (const item of items) {
    const producto = productos.get(item.productoId);
    if (!producto) return null;
    filas.push({
      ...item,
      producto,
      precioUnitario: producto.precio,
      subtotal: producto.precio * item.cantidad,
    });
  }

  const pedido = await guardarPedido(conexion, mesa, cliente, filas);
  return { pedido, items: filas };
}

interface ItemConPrecio extends ItemPedido {
  precioUnitario: number;
}

async function guardarPedido(
  conexion: Pick<PoolClient, 'query'>,
  mesa: string | null,
  cliente: string | null,
  filas: ItemConPrecio[]
): Promise<Pedido> {
  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0
  );

  const { rows } = await conexion.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total)
     VALUES ($1, $2, 'abierto', $3)
     RETURNING *`,
    [mesa, cliente, total]
  );

  const pedido = rows[0];

  for (const fila of filas) {
    await conexion.query(
      `INSERT INTO pedido_items
       (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [
        pedido.id,
        fila.productoId,
        fila.cantidad,
        fila.precioUnitario,
      ]
    );
  }

  return pedido;
}



/** Busca un producto por id (helper interno). */
async function buscarProducto(
  productoId: number
): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    'SELECT * FROM productos WHERE id = $1',
    [productoId]
  );

  return rows[0] || null;
}

/** Lista pedidos (con filtro opcional por mesa). */
export async function listar(mesa?: string): Promise<Pedido[]> {
  // FALLA: inyección SQL en el filtro de mesa.
  let sql = 'SELECT * FROM pedidos';
  const parametros: string[] = [];

  if (mesa) {
    sql += ' WHERE mesa = $1';
    parametros.push(mesa);
  }

  sql += ' ORDER BY id DESC';

  const { rows } = await db.query<Pedido>(sql, parametros);
  return rows;
}

export type { EstadoPedidoPersistido } from '../estadosPedido';

export interface FiltrosListadoPedidos {
  mesaId?: number;
  estado?: EstadoPedidoPersistido;
  limit: number;
  orden?: OrdenPedido;
}

export type LineaPedidoGuardada = Omit<PedidoItem, 'producto_nombre'>;

export interface PedidoConDetalle {
  pedido: Pedido & { items: LineaPedidoGuardada[] };
  items: Array<{
    producto: Producto;
    cantidad: number;
    subtotal: number;
  }>;
}

export type PedidoLeido = { pedido: Pedido } | PedidoConDetalle;

interface FiltrosPorMesas {
  mesas: readonly number[];
  estado: EstadoPedidoPersistido | null;
  limit: number;
}

const SQL_PEDIDOS_POR_ESTADO = 'FROM pedidos WHERE ($2::text IS NULL OR estado = $2)';
const SQL_LISTADO_PEDIDOS_BASE = 'SELECT * ' + SQL_PEDIDOS_POR_ESTADO + ' AND ($1::text IS NULL OR mesa = $1)';
const SQL_LISTADO_PEDIDOS_ASC = SQL_LISTADO_PEDIDOS_BASE + ' ORDER BY id ASC LIMIT $3';
const SQL_LISTADO_PEDIDOS_DESC = SQL_LISTADO_PEDIDOS_BASE + ' ORDER BY id DESC LIMIT $3';
const SQL_LISTADO_POR_MESAS = [
  'SELECT id, mesa, cliente, estado, total, creado_en FROM (',
  '  SELECT *, row_number() OVER (PARTITION BY mesa ORDER BY id DESC) AS posicion',
  SQL_PEDIDOS_POR_ESTADO,
  '  AND mesa = ANY($1::text[])',
  ') AS filtrados WHERE posicion <= $3 ORDER BY id DESC',
].join(' ');

/** GraphQL resuelve las relaciones solo si se seleccionan. El límite raíz es global. */
export async function listarPedidos(filtros: FiltrosListadoPedidos | FiltrosPorMesas): Promise<PedidoLeido[]> {
  let sql: string;
  let mesas: string[] | string | null;
  if ('mesas' in filtros) {
    if (!filtros.mesas.length) return [];
    sql = SQL_LISTADO_POR_MESAS;
    mesas = [...new Set(filtros.mesas)].map(String);
  } else {
    sql = filtros.orden === 'ASC' ? SQL_LISTADO_PEDIDOS_ASC : SQL_LISTADO_PEDIDOS_DESC;
    mesas = filtros.mesaId?.toString() ?? null;
  }
  const { rows } = await db.query<Pedido>(sql, [mesas, filtros.estado ?? null, filtros.limit]);
  return rows.map(pedido => ({ pedido }));
}

export async function obtenerItemsPorPedidos(
  ids: readonly number[], conexion: Pick<typeof db, 'query'> = db
): Promise<Map<number, LineaPedidoGuardada[]>> {
  const itemsPorPedido = new Map<number, LineaPedidoGuardada[]>();
  if (ids.length === 0) return itemsPorPedido;

  const { rows: lineas } = await conexion.query<LineaPedidoGuardada>(
    `SELECT * FROM pedido_items
      WHERE pedido_id = ANY($1::int[])
      ORDER BY pedido_id, id`,
    [[...new Set(ids)]]
  );

  for (const linea of lineas) {
    const items = itemsPorPedido.get(linea.pedido_id) ?? [];
    items.push(linea);
    itemsPorPedido.set(linea.pedido_id, items);
  }
  return itemsPorPedido;
}

export function importesLinea({ cantidad, precio_unitario }: LineaPedidoGuardada) {
  return { cantidad, subtotal: Number(precio_unitario) * cantidad };
}

async function completarPedidos(
  pedidos: Pedido[], conexion: Pick<typeof db, 'query'> = db
): Promise<PedidoConDetalle[]> {
  if (pedidos.length === 0) return [];

  const itemsPorPedido = await obtenerItemsPorPedidos(pedidos.map(pedido => pedido.id), conexion);
  const idsProductos = [...itemsPorPedido.values()].flatMap(items => items.map(linea => linea.producto_id));
  const productos = await obtenerPorIds(idsProductos, { conexion });

  return pedidos.map(pedido => {
    const lineas = itemsPorPedido.get(pedido.id) ?? [];
    const items = lineas.map(linea => {
      const producto = productos.get(linea.producto_id);
      if (!producto) throw new Error('Falta el producto de un ítem del pedido.');
      return { producto, ...importesLinea(linea) };
    });
    return { pedido: { ...pedido, items: lineas }, items };
  });
}

/** La cabecera basta para resolver el pedido si no se seleccionan sus ítems. */
export async function obtenerDetalle(id: number): Promise<PedidoLeido | null> {
  const { rows } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = rows[0];
  return pedido ? { pedido } : null;
}

/** Devuelve un pedido con sus items. */
export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1
      ORDER BY pi.id`,
    [id]
  );

  return { ...pedido, items };
}

const transicionesPermitidas: Record<EstadoPedidoPersistido, readonly EstadoPedidoPersistido[]> = {
  abierto: ['preparando', 'cancelado'],
  preparando: ['listo'],
  listo: ['entregado'],
  entregado: [],
  cancelado: [],
};

export async function cambiarEstadoDesdeGraphQL(
  id: number,
  estado: EstadoPedidoPersistido
): Promise<(PedidoConDetalle & { estadoAnterior?: EstadoPedidoPersistido }) | null> {
  const conexion = await db.pool.connect();
  let reutilizable = false;
  try {
    // Al obtener el bloqueo tras una espera, PostgreSQL entrega la versión vigente de la fila.
    await conexion.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    try {
      const { rows: [pedido] } = await conexion.query<Pedido>(
        'SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]
      );
      if (!pedido) return null;
      if (!esEstadoPedidoPersistido(pedido.estado) || !transicionesPermitidas[pedido.estado].includes(estado)) {
        throw new ErrorDatosInvalidos('La transición de estado no está permitida.');
      }

      const { rows: [actualizado] } = await conexion.query<Pedido>(
        'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *', [estado, id]
      );
      if (!actualizado) throw new Error('No se pudo actualizar el pedido bloqueado.');
      const [detalle] = await completarPedidos([actualizado], conexion);
      await conexion.query('COMMIT');
      reutilizable = true;
      return { ...detalle, estadoAnterior: pedido.estado };
    } finally {
      if (!reutilizable) {
        await conexion.query('ROLLBACK');
        reutilizable = true;
      }
    }
  } finally {
    conexion.release(!reutilizable);
  }
}

/** Cambia el estado de un pedido. */
export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estado, id]
  );
  return rows[0] || null;
}
