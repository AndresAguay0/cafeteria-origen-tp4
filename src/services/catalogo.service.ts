import * as db from '../db';
import { NOTAS_ORIGEN, calcularPrecio } from '../catalogo';
import type { DatosProducto, Producto, ProductoConPrecio, TipoProducto } from '../tipos';
import { ErrorConflicto, ErrorDatosInvalidos } from './errores';

/** Filtros del menú, tal como llegan en la query string. */
export interface FiltrosCatalogo {
  tipo?: string;
  variedad?: string;
  q?: string;
}

/**
 * Datos que llegan al crear o editar, por el REST o por GraphQL, todavía sin validar: el service
 * aplica las reglas de la dec. 55. `variedad` es texto y `descripcion` admite `null` (CA-12).
 */
export type DatosProductoEntrada = Partial<Omit<DatosProducto, 'variedad' | 'descripcion'>> & {
  variedad?: string | null;
  descripcion?: string | null;
  activo?: boolean;
};

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/** Código de PostgreSQL para una violación de `UNIQUE`. */
const PG_VIOLACION_UNIQUE = '23505';

/** Máximo de `precio_base` y `precio_por_gramo`: enteros que entran en `NUMERIC(10, 2)` (dec. 55). */
const PRECIO_MAXIMO = 99_999_999;

/** Máximo de `gramos`: el de `INTEGER` (dec. 55). */
const GRAMOS_MAXIMO = 2_147_483_647;

const TIPOS: readonly TipoProducto[] = ['espresso', 'filtrado', 'pasteleria'];

const VARIEDADES: readonly string[] = Object.keys(NOTAS_ORIGEN);

// Mensajes fijos: el REST los muestra tal cual, así que nunca repiten la entrada.
const MENSAJE_NOMBRE_INVALIDO = 'El nombre del producto no es válido.';
const MENSAJE_PRECIO_INVALIDO = 'El precio no es válido.';
const MENSAJE_GRAMOS_INVALIDOS = 'Los gramos no son válidos.';
const MENSAJE_TIPO_INVALIDO = 'El tipo no es válido.';
const MENSAJE_VARIEDAD_INVALIDA = 'La variedad no es válida.';
const MENSAJE_ACTIVO_INVALIDO = 'El estado del producto no es válido.';
const MENSAJE_SIN_CAMBIOS = 'No hay cambios para guardar.';
const MENSAJE_NOMBRE_REPETIDO = 'Ya existe un producto con ese nombre.';

/**
 * Columnas que puede cambiar `actualizar`. El `SET` se arma solo con estos nombres fijos, nunca
 * con claves que mande el usuario; los valores van siempre como parámetros.
 */
const COLUMNAS_EDITABLES = [
  'nombre',
  'tipo',
  'variedad',
  'tamano',
  'gramos',
  'precio_base',
  'precio_por_gramo',
  'descripcion',
  'activo',
] as const;

/** Indica si el valor es un entero entre `minimo` y `maximo`, los dos incluidos. */
function esEnteroEnRango(valor: unknown, minimo: number, maximo: number): boolean {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= minimo && valor <= maximo;
}

/**
 * Aplica las reglas de la dec. 55 a los campos presentes y devuelve una copia con el nombre
 * recortado. Un campo en `undefined` cuenta como omitido y no se revisa. Si un campo no cumple,
 * lanza `ErrorDatosInvalidos` con un mensaje fijo.
 *
 * Los valores se revisan como `unknown`, porque por el REST llegan sin tipo.
 */
function aplicarReglas(datos: DatosProductoEntrada): DatosProductoEntrada {
  const resultado: DatosProductoEntrada = { ...datos };

  if (datos.nombre !== undefined) {
    const nombre: unknown = datos.nombre;
    if (typeof nombre !== 'string' || nombre.trim() === '') {
      throw new ErrorDatosInvalidos(MENSAJE_NOMBRE_INVALIDO);
    }
    resultado.nombre = nombre.trim();
  }

  if (datos.tipo !== undefined && !TIPOS.includes(datos.tipo)) {
    throw new ErrorDatosInvalidos(MENSAJE_TIPO_INVALIDO);
  }

  if (datos.precio_base !== undefined && !esEnteroEnRango(datos.precio_base, 1, PRECIO_MAXIMO)) {
    throw new ErrorDatosInvalidos(MENSAJE_PRECIO_INVALIDO);
  }

  if (
    datos.precio_por_gramo !== undefined &&
    !esEnteroEnRango(datos.precio_por_gramo, 0, PRECIO_MAXIMO)
  ) {
    throw new ErrorDatosInvalidos(MENSAJE_PRECIO_INVALIDO);
  }

  if (
    datos.gramos !== undefined &&
    datos.gramos !== null &&
    !esEnteroEnRango(datos.gramos, 0, GRAMOS_MAXIMO)
  ) {
    throw new ErrorDatosInvalidos(MENSAJE_GRAMOS_INVALIDOS);
  }

  if (datos.variedad !== undefined && datos.variedad !== null) {
    const variedad: unknown = datos.variedad;
    if (typeof variedad !== 'string' || !VARIEDADES.includes(variedad)) {
      throw new ErrorDatosInvalidos(MENSAJE_VARIEDAD_INVALIDA);
    }
  }

  if (datos.activo !== undefined && typeof datos.activo !== 'boolean') {
    throw new ErrorDatosInvalidos(MENSAJE_ACTIVO_INVALIDO);
  }

  return resultado;
}

/**
 * Lanza `ErrorConflicto` si otro producto ya usa el nombre, sin distinguir mayúsculas
 * (dec. 55). Al actualizar, `idPropio` excluye al propio producto.
 */
async function controlarNombreRepetido(nombre: string, idPropio?: number): Promise<void> {
  const { rows } =
    idPropio === undefined
      ? await db.query('SELECT 1 FROM productos WHERE lower(nombre) = lower($1) LIMIT 1', [nombre])
      : await db.query(
          'SELECT 1 FROM productos WHERE lower(nombre) = lower($1) AND id <> $2 LIMIT 1',
          [nombre, idPropio]
        );
  if (rows.length > 0) throw new ErrorConflicto(MENSAJE_NOMBRE_REPETIDO);
}

/** Indica si el error es una violación de `UNIQUE` de PostgreSQL. */
function esViolacionUnique(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === PG_VIOLACION_UNIQUE
  );
}

/**
 * Servicio de catálogo.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * Los filtros del catálogo (tipo, variedad, búsqueda) se concatenan en el
 * texto SQL. Un valor con comillas rompe la consulta y permite modificar su
 * lógica: ampliar el conjunto de resultados, leer otras tablas mediante UNION
 * o incluso borrar datos.
 *
 * Corrección: consultas parametrizadas con $1, $2, ... y listas blancas
 * (validar que `tipo` sea uno de los valores conocidos antes de usarlo).
 * -----------------------------------------------------------------------------
 */

/** Lista productos aplicando los filtros del menú. */
export async function listar(
  filtros: FiltrosCatalogo = {},
  { precioMax, limit }: { precioMax?: number; limit?: number } = {}
): Promise<ProductoConPrecio[]> {
  const { tipo, variedad, q } = filtros;

  let sql = 'SELECT * FROM productos WHERE activo = true';
  const parametros: unknown[] = [];

  if (tipo) {
    parametros.push(tipo);
    sql += ` AND tipo = $${parametros.length}`;
  }

  if (variedad) {
    parametros.push(variedad);
    sql += ` AND variedad = $${parametros.length}`;
  }

  if (q) {
    parametros.push(`%${q}%`);
    sql += ` AND (nombre ILIKE $${parametros.length} OR descripcion ILIKE $${parametros.length})`;
  }

  if (precioMax !== undefined) {
    parametros.push(precioMax);
    sql += ` AND COALESCE(gramos, 0) * precio_por_gramo + precio_base <= $${parametros.length}`;
  }

  sql += ' ORDER BY tipo, variedad NULLS FIRST, id';

  if (limit !== undefined) {
    parametros.push(limit);
    sql += ` LIMIT $${parametros.length}`;
  }

  const { rows } = await db.query<Producto>(sql, parametros);

  return rows.map((p) => ({
    ...p,
    precio: calcularPrecio(p),
  }));
}

/** Por defecto incluye inactivos para conservar el comportamiento REST. */
export async function obtener(
  id: Id,
  { soloActivos = false }: { soloActivos?: boolean } = {}
): Promise<ProductoConPrecio | null> {
  const idNumero = Number(id);

  if (!Number.isSafeInteger(idNumero) || idNumero <= 0) {
    return null;
  }

  let sql = 'SELECT * FROM productos WHERE id = $1';
  if (soloActivos) sql += ' AND activo = true';
  const { rows } = await db.query<Producto>(sql, [idNumero]);

  if (!rows[0]) return null;

  return {
    ...rows[0],
    precio: calcularPrecio(rows[0]),
  };
}

/** Lectura por lote para pedidos históricos y validación de productos al crear. */
export async function obtenerPorIds(
  ids: readonly number[],
  { soloActivos = false, conexion = db }: {
    soloActivos?: boolean;
    conexion?: Pick<typeof db, 'query'>;
  } = {}
): Promise<Map<number, Producto>> {
  if (ids.length === 0) return new Map();

  const sql = soloActivos
    ? 'SELECT * FROM productos WHERE activo = true AND id = ANY($1::int[])'
    : 'SELECT * FROM productos WHERE id = ANY($1::int[])';
  const { rows } = await conexion.query<Producto>(sql, [[...new Set(ids)]]);
  return new Map(rows.map(producto => [producto.id, producto]));
}

/**
 * Crea un producto nuevo con las reglas de la dec. 55. `nombre`, `tipo`, `precio_base` y
 * `precio_por_gramo` son obligatorios. `activo` se guarda si viene; si no, queda en `true`.
 *
 * - Datos fuera de regla: `ErrorDatosInvalidos` (400 en el REST, BAD_USER_INPUT por GraphQL).
 * - Nombre repetido, sin distinguir mayúsculas: `ErrorConflicto` (409 en el REST,
 *   BAD_USER_INPUT por GraphQL). Un `23505` de la base, por una carrera con el mismo nombre
 *   exacto, también se traduce a `ErrorConflicto`.
 */
export async function crear(datos: DatosProductoEntrada): Promise<Producto> {
  const limpios = aplicarReglas(datos);
  if (limpios.nombre === undefined) throw new ErrorDatosInvalidos(MENSAJE_NOMBRE_INVALIDO);
  if (limpios.tipo === undefined) throw new ErrorDatosInvalidos(MENSAJE_TIPO_INVALIDO);
  if (limpios.precio_base === undefined || limpios.precio_por_gramo === undefined) {
    throw new ErrorDatosInvalidos(MENSAJE_PRECIO_INVALIDO);
  }

  await controlarNombreRepetido(limpios.nombre);

  try {
    const { rows } = await db.query<Producto>(
      `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        limpios.nombre,
        limpios.tipo,
        limpios.variedad ?? null,
        limpios.tamano || null,
        limpios.gramos ?? null,
        limpios.precio_base,
        limpios.precio_por_gramo,
        limpios.descripcion || '',
        limpios.activo !== false,
      ]
    );
    return rows[0];
  } catch (error) {
    if (esViolacionUnique(error)) throw new ErrorConflicto(MENSAJE_NOMBRE_REPETIDO);
    throw error;
  }
}

/**
 * Actualiza solo los campos presentes de un producto, con las reglas de la dec. 55. Los campos
 * omitidos (o en `undefined`) no cambian, `activo` incluido. Las claves que no son columnas
 * editables se descartan. Devuelve `null` si el id no existe.
 *
 * - Sin ningún campo editable: `ErrorDatosInvalidos` ("sin cambios").
 * - Datos fuera de regla: `ErrorDatosInvalidos`.
 * - Nombre de otro producto, sin distinguir mayúsculas: `ErrorConflicto`. El propio producto no
 *   cuenta, así que puede cambiar solo sus mayúsculas. Un `23505` también se traduce.
 */
export async function actualizar(id: Id, datos: DatosProductoEntrada): Promise<Producto | null> {
  const presentes = COLUMNAS_EDITABLES.filter((columna) => datos[columna] !== undefined);
  if (presentes.length === 0) throw new ErrorDatosInvalidos(MENSAJE_SIN_CAMBIOS);

  const filtrados = Object.fromEntries(
    presentes.map((columna) => [columna, datos[columna]])
  ) as DatosProductoEntrada;
  const limpios = aplicarReglas(filtrados);
  const idNumero = Number(id);

  if (limpios.nombre !== undefined) await controlarNombreRepetido(limpios.nombre, idNumero);

  const asignaciones = presentes.map((columna, i) => `${columna} = $${i + 1}`);
  const valores: unknown[] = presentes.map((columna) => limpios[columna]);
  valores.push(idNumero);

  try {
    const { rows } = await db.query<Producto>(
      `UPDATE productos SET ${asignaciones.join(', ')} WHERE id = $${valores.length} RETURNING *`,
      valores
    );
    return rows[0] || null;
  } catch (error) {
    if (esViolacionUnique(error)) throw new ErrorConflicto(MENSAJE_NOMBRE_REPETIDO);
    throw error;
  }
}

/** Elimina (desactiva) un producto. */
export async function eliminar(id: Id): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    'UPDATE productos SET activo = false WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}

/** Lista las variedades disponibles en el catálogo. */
export async function variedades(): Promise<string[]> {
  const { rows } = await db.query<{ variedad: string }>(
    "SELECT DISTINCT variedad FROM productos WHERE variedad IS NOT NULL ORDER BY variedad"
  );
  return rows.map((r) => r.variedad);
}
