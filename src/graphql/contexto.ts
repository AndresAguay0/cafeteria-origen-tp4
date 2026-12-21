import type { Request, Response } from 'express';

import { obtenerSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';
import { crearCargadoresPedidos, type CargadoresPedidos } from './loaders';

/**
 * Contexto GraphQL de cada request (design.md, decisión 1).
 *
 * Se arma una vez por request con la sesión de la cookie. Los resolvers leen
 * el usuario desde acá y nunca leen cookies.
 */
export interface Contexto {
  usuario: UsuarioSesion | null;
  csrfToken: string | null;
  req: Request;
  res: Response;
  loaders: CargadoresPedidos;
}

/** Argumentos que `expressMiddleware` le pasa a la función de contexto. */
export interface ArgumentosContexto {
  req: Request;
  res: Response;
}

export async function crearContexto({ req, res }: ArgumentosContexto): Promise<Contexto> {
  const sesion = obtenerSesion(req);
  return {
    usuario: sesion?.usuario ?? null,
    csrfToken: sesion?.csrfToken ?? null,
    req,
    res,
    loaders: crearCargadoresPedidos(),
  };
}
