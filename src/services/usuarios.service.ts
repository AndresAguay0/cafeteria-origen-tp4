import { randomBytes } from "node:crypto";
import * as db from "../db";
import { cerrarSesionesDe } from "../middleware/sesion";
import type { Rol, Usuario, UsuarioSinClave } from "../tipos";
import { ErrorDatosInvalidos } from "./errores";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

/**
 * Hash contra el que `autenticar` compara cuando el usuario no existe o no tiene contraseña
 * guardada, para que todo login haga el mismo trabajo (falla 17). Se calcula una sola vez, al
 * cargar el módulo, sobre un valor aleatorio que no se guarda en ningún lado, y con el mismo
 * costo que los hashes que guarda la app.
 */
const HASH_FICTICIO: string = bcrypt.hashSync(randomBytes(32).toString("hex"), SALT_ROUNDS);

/** Límites de la contraseña en bytes UTF-8: bcrypt usa solo los primeros 72 (dec. 54). */
const CLAVE_MIN_BYTES = 8;
const CLAVE_MAX_BYTES = 72;

/** Mensaje del REST para cualquier contraseña que no cumple la regla. Es fijo: no repite la entrada. */
const MENSAJE_CLAVE_INVALIDA = "La contraseña nueva no cumple los requisitos.";

/** Mensajes del REST para los rechazos de `actualizar`. Son fijos: no repiten la entrada. */
const MENSAJE_SIN_CAMBIOS = "No hay cambios para guardar.";
const MENSAJE_USUARIO_INVALIDO = "El usuario no es válido.";
const MENSAJE_NOMBRE_INVALIDO = "El nombre no es válido.";
const MENSAJE_USUARIO_REPETIDO = "Ya existe un usuario con ese nombre de usuario.";

/** Código de PostgreSQL para una violación de UNIQUE (en `usuarios`, solo `username`). */
const PG_VIOLACION_UNIQUE = "23505";

/** Columnas que puede cambiar `actualizar`. Los nombres salen de acá, nunca de la entrada. */
type ColumnaEditable = "username" | "nombre" | "rol" | "password";

/**
 * Servicio de usuarios.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * La consulta del login concatena el usuario y la contraseña directamente
 * dentro del texto SQL. El motor de PostgreSQL interpreta las comillas y los
 * operadores que venga en la entrada, de modo que la condición se puede
 * reescribir por completo y devolver una fila válida sin conocer la clave.
 *
 * Además:
 *  - La contraseña se compara en texto plano (almacenamiento inseguro).
 *  - El mensaje de error distingue "usuario inexistente" de "contraseña
 *    incorrecta" (enumeración de usuarios).
 *  - No hay límite de intentos (fuerza bruta).
 *
 * Corrección: consultas parametrizadas (`WHERE username = $1 AND password = $2`
 * con bcrypt.compare), mensaje genérico de error, y rate limiting + bloqueo
 * temporal en el endpoint de login.
 * -----------------------------------------------------------------------------
 */

/** Busca un usuario por nombre de usuario exacto (query parametrizada). */
export async function buscarPorUsername(
  username: string,
): Promise<Usuario | null> {
  const { rows } = await db.query<Usuario>(
    "SELECT * FROM usuarios WHERE username = $1",
    [username],
  );
  return rows[0] || null;
}

/**
 * Autentica a un usuario comparando usuario y contraseña. Devuelve el usuario o null.
 *
 * Siempre ejecuta exactamente un `bcrypt.compare`, exista o no el usuario (falla 17): si no
 * existe o su contraseña guardada está vacía, compara contra `HASH_FICTICIO`. Así el tiempo de
 * respuesta no indica qué usuarios existen. Devuelve el usuario solo si existe, tiene contraseña
 * guardada y `compare` dio `true`: el rechazo no depende solo del resultado de `compare`.
 */
export async function autenticar(
  username: string,
  password: string,
): Promise<Usuario | null> {
  const usuario = await buscarPorUsername(username);
  const tieneClave = usuario !== null && usuario.password !== "";
  const hash = tieneClave ? usuario.password : HASH_FICTICIO;

  const coincide = await bcrypt.compare(password, hash);
  if (!tieneClave || !coincide) {
    return null;
  }

  return usuario;
}

/** Lista todos los usuarios (para el panel de administración). */
export async function listar(): Promise<UsuarioSinClave[]> {
  const { rows } = await db.query<UsuarioSinClave>(
    "SELECT id, username, rol, nombre, creado_en FROM usuarios ORDER BY id",
  );
  return rows;
}

/**
 * Actualiza un usuario. La usan el REST (`PUT /api/admin/usuarios/:id`), `actualizarUsuario`
 * y `cambiarRol`. Devuelve el usuario sin el hash, o null si no existe.
 *
 * - Solo toma `username`, `nombre`, `rol` y `password`; cualquier otra clave se descarta.
 *   Una clave en `undefined` cuenta como omitida.
 * - Sin ningún cambio: `ErrorDatosInvalidos`.
 * - `username` tiene que ser texto no vacío; `null` o vacío: `ErrorDatosInvalidos`.
 * - `nombre` `null` o vacío se guarda como `null`; si no es texto ni `null`: `ErrorDatosInvalidos`.
 * - `password` pasa por la regla de la dec. 54 con el `username` que va a quedar guardado.
 * - Un `username` repetido (23505) se traduce a `ErrorDatosInvalidos`, sin el detalle de la base.
 * - Después de guardar, si cambió `username`, `nombre` o `password`, cierra todas las sesiones
 *   del usuario (dec. 54). Un cambio solo de `rol` no: `cambiarRol` las cierra por su cuenta
 *   (dec. 44). Un rechazo no cierra ninguna.
 *
 * El `SET` se arma con nombres de columna fijos; los valores van siempre como parámetros.
 */
export async function actualizar(
  id: number | string,
  cambios: Partial<Usuario>,
): Promise<UsuarioSinClave | null> {
  const { username, nombre, rol, password } = cambios;
  const columnas: [ColumnaEditable, unknown][] = [];

  if (username !== undefined) {
    if (typeof username !== "string" || username === "") {
      throw new ErrorDatosInvalidos(MENSAJE_USUARIO_INVALIDO);
    }
    columnas.push(["username", username]);
  }
  if (nombre !== undefined) {
    if (nombre !== null && typeof nombre !== "string") {
      throw new ErrorDatosInvalidos(MENSAJE_NOMBRE_INVALIDO);
    }
    columnas.push(["nombre", nombre === null || nombre === "" ? null : nombre]);
  }
  if (rol !== undefined) {
    columnas.push(["rol", rol]);
  }
  if (columnas.length === 0 && password === undefined) {
    throw new ErrorDatosInvalidos(MENSAJE_SIN_CAMBIOS);
  }

  if (password !== undefined) {
    const { rows: actuales } = await db.query<Pick<Usuario, "username" | "password">>(
      "SELECT username, password FROM usuarios WHERE id = $1",
      [id],
    );
    const actual = actuales[0];
    if (!actual) return null;
    await validarContrasenaNueva(password, username ?? actual.username, actual.password);
    columnas.push(["password", await bcrypt.hash(password, SALT_ROUNDS)]);
  }

  const asignaciones = columnas.map(([columna], i) => `${columna} = $${i + 1}`);
  const valores = [...columnas.map(([, valor]) => valor), id];
  let filas: UsuarioSinClave[];
  try {
    ({ rows: filas } = await db.query<UsuarioSinClave>(
      `UPDATE usuarios SET ${asignaciones.join(", ")} WHERE id = $${valores.length}
       RETURNING id, username, rol, nombre, creado_en`,
      valores,
    ));
  } catch (err) {
    if ((err as { code?: unknown }).code === PG_VIOLACION_UNIQUE) {
      throw new ErrorDatosInvalidos(MENSAJE_USUARIO_REPETIDO);
    }
    throw err;
  }

  const usuario = filas[0] || null;
  const cierraSesiones = username !== undefined || nombre !== undefined || password !== undefined;
  if (usuario && cierraSesiones) cerrarSesionesDe(usuario.id);
  return usuario;
}

/**
 * Cambia el rol de un usuario y cierra todas sus sesiones, porque cada una guarda una copia
 * del rol (dec. 44). Se cierran solo después de guardar: si el usuario no existe, devuelve
 * null, y si la base falla, lanza el error. En los dos casos no se cierra ninguna.
 */
export async function cambiarRol(
  id: number,
  rol: Rol,
): Promise<UsuarioSinClave | null> {
  const usuario = await actualizar(id, { rol });
  if (usuario) cerrarSesionesDe(usuario.id);
  return usuario;
}

/**
 * Regla de contraseña de la dec. 54. Si la contraseña nueva no cumple, lanza
 * `ErrorDatosInvalidos` con un único mensaje fijo, sin decir qué control falló.
 *
 * `username` es el usuario que va a quedar guardado y `hashActual`, el hash guardado hoy.
 * Los controles 1 a 3 van antes que el 4, para no gastar un `bcrypt.compare` en una
 * contraseña que ya no cumple. La contraseña no se recorta ni se normaliza.
 *
 * Recibe `unknown` porque el REST la toma del cuerpo sin tipo: algo que no es texto
 * se rechaza igual que una contraseña inválida, en vez de terminar en un error 500.
 */
async function validarContrasenaNueva(
  nueva: unknown,
  username: string,
  hashActual: string,
): Promise<void> {
  const rechazar = (): never => {
    throw new ErrorDatosInvalidos(MENSAJE_CLAVE_INVALIDA);
  };
  if (typeof nueva !== "string") rechazar();
  const clave = nueva as string;

  // 1. Longitud en bytes UTF-8, no en caracteres.
  const bytes = Buffer.byteLength(clave, "utf8");
  if (bytes < CLAVE_MIN_BYTES || bytes > CLAVE_MAX_BYTES) rechazar();
  // 2. Al menos una letra de cualquier alfabeto y un dígito.
  if (!/\p{L}/u.test(clave) || !/[0-9]/.test(clave)) rechazar();
  // 3. Distinta del usuario, sin distinguir mayúsculas.
  if (clave.toLowerCase() === username.toLowerCase()) rechazar();
  // 4. Distinta de la actual.
  if (await bcrypt.compare(clave, hashActual)) rechazar();
}

/**
 * Cambia la contraseña de un usuario y cierra todas sus sesiones, también la de la petición
 * (dec. 54). Devuelve null si el usuario no existe.
 *
 * Si la contraseña no cumple la regla, lanza `ErrorDatosInvalidos` sin guardar nada. Las
 * sesiones se cierran solo después de guardar: un rechazo o un error de la base no cierra
 * ninguna.
 */
export async function cambiarPassword(
  id: number,
  nuevaPassword: string,
): Promise<UsuarioSinClave | null> {
  const { rows: actuales } = await db.query<Pick<Usuario, "username" | "password">>(
    "SELECT username, password FROM usuarios WHERE id = $1",
    [id],
  );
  const actual = actuales[0];
  if (!actual) return null;

  await validarContrasenaNueva(nuevaPassword, actual.username, actual.password);

  const hash = await bcrypt.hash(nuevaPassword, SALT_ROUNDS);
  const { rows } = await db.query<UsuarioSinClave>(
    `UPDATE usuarios SET password = $1 WHERE id = $2
     RETURNING id, username, rol, nombre, creado_en`,
    [hash, id],
  );
  const usuario = rows[0] || null;
  if (usuario) cerrarSesionesDe(usuario.id);
  return usuario;
}
