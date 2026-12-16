import * as db from '../db';
import type { Numerico, Variedad, ErrorHttp } from '../tipos';

export interface Facturacion {
  facturado: Numerico;
  pedidos: Numerico;
}

export interface ProductoMasVendido {
  id: number;
  nombre: string;
  tipo: string;
  unidades: Numerico;
}

export interface VentaPorVariedad {
  variedad: string | null;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

/** Filtros de `reportePorOrigen`, ya validados. Uno omitido o `null` no limita. */
export interface FiltrosReporteOrigen {
  origen?: Variedad | null;
  /** Primer día del período, `AAAA-MM-DD`, en hora de Argentina. */
  desde?: string | null;
  /** Último día del período, incluido completo. */
  hasta?: string | null;
}

/** Ventas de un producto, con los nombres del tipo `ReporteOrigen` del esquema GraphQL. */
export interface FilaReporteOrigen {
  variedad: Variedad;
  producto: string;
  unidades: number;
  facturado: number;
}

/** Zona en la que se interpretan las fechas de los reportes (dec. 46). */
const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

// Creé una whitelist de variedades para la verificación
const VARIEDADES_PERMITIDAS: ReadonlySet<Variedad> = new Set([
  "Brasil",
  "Colombia",
  "Etiopía",
]);

/**
 * Servicio de reportes.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * El reporte de ventas por origen concatena el origen recibido en la consulta.
 * Es el punto ideal para observar un UNION: el atacante puede elegir qué
 * columnas devuelve la consulta y terminar leyendo tablas que la app
 * nunca debería exponer (por ejemplo, la tabla de usuarios).
 *
 * Corrección: parametrizar la consulta y validar el origen contra una lista
 * blanca (Brasil / Colombia / Etiopía).
 * -----------------------------------------------------------------------------
 */

/** Facturación total: suma de los totales de todos los pedidos. */
export async function facturacion(): Promise<Facturacion> {
  const { rows } = await db.query<Facturacion>(
    'SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos FROM pedidos'
  );
  return rows[0];
}

/** Cantidad vendida por producto, agrupada por tipo. */
export async function cantidadVendidaPorTipo(): Promise<Record<string, number>> {
  const { rows } = await db.query<{ tipo: string; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.tipo
      ORDER BY unidades DESC`
  );
  const resultado: Record<string, number> = {};
  for (const fila of rows) {
    resultado[fila.tipo] = Number(fila.unidades);
  }
  return resultado;
}

/** Producto más vendido. */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC
      LIMIT 1`
  );
  return rows[0] || null;
}

/** Ventas por origen (variedad). */
export async function ventasPorVariedad(variedad: string): Promise<VentaPorVariedad[]> {
  // FALLA: inyección SQL — el origen se concatena en el texto de la consulta.
  // El HAVING está al final a propósito: es donde un payload UNION clásico
  // ("Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--") cierra la
  // consulta original y agrega la segunda, que lee otra tabla.

  // Si no se envía la variedad retorno []
  if (!variedad) {
    return [];
  }

  // Si la ingresada no está en la whitelist tira error
  if (!VARIEDADES_PERMITIDAS.has(variedad as Variedad)) {
    const error: ErrorHttp = new Error("Variedad no permitida");
    error.status = 400;
    throw error;
  }

  const sql = `
    SELECT pr.variedad, pr.nombre, SUM(pi.cantidad) AS unidades,
           SUM(pi.cantidad * pi.precio_unitario) AS total
      FROM pedido_items pi
      JOIN productos pr ON pr.id = pi.producto_id
     GROUP BY pr.variedad, pr.nombre
    HAVING pr.variedad = $1`;

  const { rows } = await db.query<VentaPorVariedad>(sql, [variedad]);
  return rows;
}

/**
 * Ventas por producto con variedad, para GraphQL (design de `administracion`, sección 4).
 * Suman los pedidos de cualquier estado, también los cancelados (dec. 46).
 *
 * El período va desde el comienzo de `desde` hasta el comienzo del día siguiente a `hasta`,
 * sin incluirlo. PostgreSQL devuelve las sumas como texto: se convierten a número.
 */
export async function reportePorOrigen({
  origen,
  desde,
  hasta,
}: FiltrosReporteOrigen): Promise<FilaReporteOrigen[]> {
  const { rows } = await db.query<{
    variedad: Variedad;
    producto: string;
    unidades: Numerico;
    facturado: Numerico;
  }>(
    `SELECT pr.variedad, pr.nombre AS producto,
            SUM(pi.cantidad) AS unidades,
            ROUND(SUM(pi.cantidad * pi.precio_unitario)) AS facturado
       FROM pedido_items pi
       JOIN pedidos p ON p.id = pi.pedido_id
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pr.variedad IS NOT NULL
        AND ($1::text IS NULL OR pr.variedad = $1)
        AND ($2::date IS NULL OR p.creado_en >= ($2::date::timestamp AT TIME ZONE $4))
        AND ($3::date IS NULL OR p.creado_en < (($3::date + 1)::timestamp AT TIME ZONE $4))
      GROUP BY pr.id, pr.variedad, pr.nombre
      ORDER BY pr.variedad, pr.nombre`,
    [origen ?? null, desde ?? null, hasta ?? null, ZONA_HORARIA]
  );
  return rows.map((fila) => ({
    variedad: fila.variedad,
    producto: fila.producto,
    unidades: Number(fila.unidades),
    facturado: Number(fila.facturado),
  }));
}

/** Ticket promedio por pedido. */
export async function ticketPromedio(): Promise<{ promedio: Numerico }> {
  const { rows } = await db.query<{ promedio: Numerico }>(
    'SELECT COALESCE(AVG(total), 0) AS promedio FROM pedidos'
  );
  return rows[0];
}
