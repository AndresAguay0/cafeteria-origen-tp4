import type { Request, Response } from 'express';

import { almacenIntentos, claveIntentos, LIMITE_INTENTOS } from '../middleware/limiteLogin';
import { crearSesion, destruirSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';
import * as usuarios from './usuarios.service';

/**
 * Inicio y cierre de sesión para GraphQL (design de `sesion`, secciones 2 a 4).
 *
 * No conoce GraphQL: devuelve resultados, y el resolver los convierte en errores con su
 * código. Usa la misma cookie, el mismo almacén de sesiones y el mismo contador de
 * intentos que el REST.
 */

/** Credenciales del login, ya validadas. */
export interface Credenciales {
  usuario: string;
  contrasena: string;
}

/**
 * Suma un intento de login para la clave y devuelve `true` si superó el límite. Se llama
 * antes de validar y de autenticar: así cuentan también las entradas vacías (dec. 35), y
 * una IP bloqueada no entra ni con credenciales válidas.
 */
export async function registrarIntento(clave: string): Promise<boolean> {
  const { totalHits } = await almacenIntentos.increment(clave);
  return totalHits > LIMITE_INTENTOS;
}

/**
 * Autentica al usuario y crea su sesión. Devuelve `null` si las credenciales no son
 * válidas, sin distinguir el motivo (dec. 33).
 *
 * Si el login es exitoso, descuenta el intento que sumó `registrarIntento`: los logins
 * exitosos no cuentan para el límite.
 */
export async function iniciarSesion(
  req: Request,
  res: Response,
  { usuario, contrasena }: Credenciales
): Promise<UsuarioSesion | null> {
  const encontrado = await usuarios.autenticar(usuario, contrasena);
  if (!encontrado) return null;

  // Solo estos campos: la fila de la base trae también el hash de la contraseña.
  const usuarioSesion: UsuarioSesion = {
    id: encontrado.id,
    username: encontrado.username,
    rol: encontrado.rol,
    nombre: encontrado.nombre,
  };
  crearSesion(req, res, usuarioSesion);
  await almacenIntentos.decrement(claveIntentos(req));
  return usuarioSesion;
}

/** Borra la sesión del servidor y la cookie `sid`. Sin sesión, no falla. */
export function cerrarSesion(req: Request, res: Response): void {
  destruirSesion(req);
  res.clearCookie('sid', { path: '/' });
}
