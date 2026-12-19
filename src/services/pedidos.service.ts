import type { PoolClient } from 'pg';
import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import { esEstadoPedidoPersistido, type EstadoPedidoPersistido } from '../estadosPedido';
import type { OrdenPedido } from '../graphql/generated/types';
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
  const { rows } = await conexion.query<Producto>(
    'SELECT * FROM productos WHERE activo = true AND id = ANY($1::int[])',
    [ids]
  );
  if (rows.length !== ids.length) return null;

  const productos = new Map(rows.map(p => [p.id, { ...p, precio: calcularPrecio(p) }]));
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

export interface PedidoConDetalle {
  pedido: PedidoConItems;
  items: Array<{
    producto: Producto;
    cantidad: number;
    subtotal: number;
  }>;
}

const SQL_LISTADO_PEDIDOS_BASE = `SELECT * FROM pedidos
  WHERE ($1::text IS NULL OR mesa = $1)
    AND ($2::text IS NULL OR estado = $2)`;
const SQL_LISTADO_PEDIDOS_ASC = SQL_LISTADO_PEDIDOS_BASE + ' ORDER BY id ASC LIMIT $3';
const SQL_LISTADO_PEDIDOS_DESC = SQL_LISTADO_PEDIDOS_BASE + ' ORDER BY id DESC LIMIT $3';

/** Listado común de GraphQL. El listado REST conserva su contrato sin límite. */
export async function listarPedidos({ mesaId, estado, limit, orden }: FiltrosListadoPedidos) {
  const sql = orden === 'ASC' ? SQL_LISTADO_PEDIDOS_ASC : SQL_LISTADO_PEDIDOS_DESC;
  const { rows } = await db.query<Pedido>(
    sql,
    [mesaId?.toString() ?? null, estado ?? null, limit]
  );
  return completarPedidos(rows);
}

async function completarPedidos(
  pedidos: Pedido[], conexion: Pick<typeof db, 'query'> = db
): Promise<PedidoConDetalle[]> {
  if (pedidos.length === 0) return [];

  const idsPedidos = pedidos.map(pedido => pedido.id);
  const { rows: lineas } = await conexion.query<PedidoItem>(
    `SELECT * FROM pedido_items
      WHERE pedido_id = ANY($1::int[])
      ORDER BY pedido_id, id`,
    [idsPedidos]
  );
  const idsProductos = [...new Set(lineas.map(linea => linea.producto_id))];
  const productos = idsProductos.length === 0
    ? []
    : (await conexion.query<Producto>(
      'SELECT * FROM productos WHERE id = ANY($1::int[])',
      [idsProductos]
    )).rows;
  const productosPorId = new Map(productos.map(producto => [producto.id, producto]));
  const lineasPorPedido = new Map<number, PedidoConDetalle['items']>();
  const lineasOriginales = new Map<number, PedidoItem[]>();

  for (const linea of lineas) {
    const producto = productosPorId.get(linea.producto_id);
    if (!producto) throw new Error('Falta el producto de un ítem del pedido.');
    const items = lineasPorPedido.get(linea.pedido_id) ?? [];
    items.push({
      producto,
      cantidad: linea.cantidad,
      subtotal: Number(linea.precio_unitario) * linea.cantidad,
    });
    lineasPorPedido.set(linea.pedido_id, items);
    const originales = lineasOriginales.get(linea.pedido_id) ?? [];
    originales.push(linea);
    lineasOriginales.set(linea.pedido_id, originales);
  }

  return pedidos.map(pedido => ({
    pedido: { ...pedido, items: lineasOriginales.get(pedido.id) ?? [] },
    items: lineasPorPedido.get(pedido.id) ?? [],
  }));
}

/** Los productos pueden haberse desactivado o cambiado de precio desde la compra. */
export async function obtenerDetalle(id: number) {
  const { rows } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = rows[0];
  if (!pedido) return null;
  const [detalle] = await completarPedidos([pedido]);
  return detalle ?? null;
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
): Promise<PedidoConDetalle | null> {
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
      return detalle;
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
