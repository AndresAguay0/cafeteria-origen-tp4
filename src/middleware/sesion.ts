/**
 * Gestión de sesiones.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Gestión de sesiones insegura (Autenticación insegura)
 * -----------------------------------------------------------------------------
 * 1. El identificador de sesión es un contador incremental (`sesion_1`,
 *    `sesion_2`, ...): es PREDECIBLE y adivinable. Un atacante puede recorrer
 *    los valores y usurpar la sesión de otro usuario (fijación de sesión).
 * 2. La cookie se emite SIN `httpOnly` (JavaScript puede leerla), SIN `secure`
 *    (viaja en texto plano por HTTP) y SIN `sameSite` (el navegador la manda
 *    también en peticiones desde otros sitios → facilita CSRF).
 * 3. Las sesiones NO expiran nunca.
 * 4. Al iniciar sesión no se regenera el identificador.
 * 5. El cierre de sesión sólo borra la cookie del cliente: la sesión sigue
 *    viva en el servidor.
 *
 * Corrección: usar crypto.randomUUID() (o crypto.randomBytes -> hex) para el
 * id, con expiración por inactividad y absoluta, cookie con
 * { httpOnly: true, secure: true, sameSite: 'lax' }, regeneración del id tras
 * el login y borrado de la sesión en el servidor al hacer logout.
 * -----------------------------------------------------------------------------
 */

import type { Request, Response } from 'express';

import type { Sesion, UsuarioSesion } from '../tipos';

import crypto from "crypto";

export const sesiones = new Map<string, Sesion>();
const DURACION_SESION_MS = 30 * 60 * 1000;

/**
 * Lee las cookies de la petición (parser mínimo, sin dependencias).
 *
 * Una cookie mal codificada (por ejemplo `x=%`) se ignora y las demás se leen igual: puede
 * ser ajena a la app y no tiene que afectar la sesión (dec. 47).
 */
export function leerCookies(req: Request): Record<string, string> {
  const cookies: Record<string, string> = {};
  const header = req.headers.cookie;
  if (!header) return cookies;
  for (const parte of header.split(';')) {
    const separador = parte.indexOf('=');
    if (separador < 0) continue;
    const nombre = parte.slice(0, separador).trim();
    const valor = parte.slice(separador + 1).trim();
    if (!nombre) continue;
    try {
      cookies[nombre] = decodeURIComponent(valor);
    } catch (err) {
      // Solo se ignora el error de decodificación. Cualquier otro sigue su curso.
      if (!(err instanceof URIError)) throw err;
    }
  }
  return cookies;
}

/** Crea una sesión nueva para el usuario y setea la cookie. */
/** Crea una sesión nueva para el usuario y setea la cookie. */
export function crearSesion(
  req: Request,
  res: Response,
  usuario: UsuarioSesion
): string {
  // Si la petición trae una sesión anterior, se borra: su cookie deja de servir (dec. 32).
  destruirSesion(req);

  // Genera un identificador aleatorio criptográficamente seguro.
  const id = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(32).toString("hex");
  
  sesiones.set(id, {
    usuario,
    csrfToken,
    creadaEn: Date.now(),
    expiraEn: Date.now() + DURACION_SESION_MS,
  });

  // Conserva las opciones de seguridad existentes.
  res.cookie('sid', id, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  return id;
}

/** Devuelve la sesión de la petición, si existe. */
export function obtenerSesion(req: Request): Sesion | null {
  const cookies = leerCookies(req);
  const id = cookies.sid;

  if (!id) return null;

  const sesion = sesiones.get(id);

  if (!sesion) return null;

  if (sesion.expiraEn !== null && Date.now() >= sesion.expiraEn) {
    sesiones.delete(id);
    return null;
  }

  return sesion;
}

/** Cierra la sesión en el servidor (debería llamarse en el logout). */
export function destruirSesion(req: Request): void {
  const cookies = leerCookies(req);
  const id = cookies.sid;
  if (id) sesiones.delete(id);
}

/** Cierra todas las sesiones de un usuario, por ejemplo al cambiarle el rol (dec. 44). */
export function cerrarSesionesDe(usuarioId: number): void {
  for (const [sid, sesion] of sesiones) {
    if (sesion.usuario.id === usuarioId) sesiones.delete(sid);
  }
}
