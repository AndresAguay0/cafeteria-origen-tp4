import * as db from "../db";
import { cerrarSesionesDe } from "../middleware/sesion";
import type { Rol, Usuario, UsuarioSinClave } from "../tipos";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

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
 * Autentica a un usuario comparando usuario y contraseña.
 * Devuelve el usuario o null.
 */
export async function autenticar(
  username: string,
  password: string,
): Promise<Usuario | null> {
  const usuario = await buscarPorUsername(username);
  if (!usuario || !usuario.password) {
    return null;
  }

  const coincide = await bcrypt.compare(password, usuario.password);
  if (!coincide) {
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
 * Actualiza un usuario.
 * FALLA — Asignación masiva / escalada de privilegios: se actualiza el rol
 * sin verificar que quien llama tenga permiso para hacerlo.
 */
export async function actualizar(
  id: number | string,
  cambios: Partial<Usuario>,
): Promise<UsuarioSinClave | null> {
  const datos: Partial<Usuario> = { ...cambios };
  if (datos.password !== undefined) {
    datos.password = await bcrypt.hash(datos.password, SALT_ROUNDS);
  }

  const campos: string[] = [];
  const valores: unknown[] = [];
  let i = 1;
  for (const [campo, valor] of Object.entries(datos)) {
    campos.push(`${campo} = $${i}`);
    valores.push(valor);
    i += 1;
  }
  if (campos.length === 0) return null;
  valores.push(id);
  const { rows } = await db.query<UsuarioSinClave>(
    `UPDATE usuarios SET ${campos.join(', ')} WHERE id = $${i}
     RETURNING id, username, rol, nombre, creado_en`,
    valores,
  );
  return rows[0] || null;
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

/** Cambia la contraseña de un usuario (se guarda el hash de bcrypt). */
export async function cambiarPassword(
  id: number,
  nuevaPassword: string,
): Promise<UsuarioSinClave | null> {
  const hash = await bcrypt.hash(nuevaPassword, SALT_ROUNDS);
  const { rows } = await db.query<UsuarioSinClave>(
    `UPDATE usuarios SET password = $1 WHERE id = $2
     RETURNING id, username, rol, nombre, creado_en`,
    [hash, id],
  );
  return rows[0] || null;
}
