import type { UsuarioSesion } from '../../tipos';

/**
 * Tipo `Usuario`. El padre es el usuario de la sesión (`UsuarioSesion`): `id` y `nombre`
 * se llaman igual en el esquema y se resuelven solos.
 */
export const Usuario = {
  usuario: (padre: UsuarioSesion): string => padre.username,

  /** La base guarda el rol en minúsculas; el enum `Rol` del esquema va en mayúsculas. */
  rol: (padre: UsuarioSesion): string => padre.rol.toUpperCase(),
};
