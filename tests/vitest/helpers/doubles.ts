import type { Mock } from 'vitest';
import { vi } from 'vitest';

import type { Contexto } from '../../../src/graphql/contexto';
import { crearCargadoresPedidos } from '../../../src/graphql/loaders';
import express from 'express';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

export function crearMockFuncion<F extends (...args: never[]) => unknown>(): Mock<F>;
export function crearMockFuncion() {
  return vi.fn(() => {
    throw new Error('CA9_MOCK_NOT_CONFIGURED');
  });
}

export interface ContextoMockOptions {
  usuario?: Contexto['usuario'];
  configurarReq?: (req: Contexto['req']) => void;
  configurarRes?: (res: Contexto['res']) => void;
}

export function crearContextoMock(opciones?: ContextoMockOptions): Contexto {
  let contextoCapturado: Pick<Contexto, 'req' | 'res'> | undefined;
  const app = express();
  app.use((req, res) => {
    contextoCapturado = { req, res };
  });

  const req = new IncomingMessage(new Socket());
  req.url = '/';
  req.method = 'GET';
  const res = new ServerResponse(req);
  app(req, res);

  if (!contextoCapturado) {
    throw new Error('Express no capturó el contexto del request de prueba.');
  }

  opciones?.configurarReq?.(contextoCapturado.req);
  opciones?.configurarRes?.(contextoCapturado.res);
  return {
    usuario: opciones?.usuario ?? null,
    csrfToken: contextoCapturado.req.sesion?.csrfToken ?? null,
    req: contextoCapturado.req,
    res: contextoCapturado.res,
    loaders: crearCargadoresPedidos(),
  };
}

export function crearMockFetch(): Mock<typeof fetch> {
  return vi.fn<typeof fetch>(() =>
    Promise.reject(new Error('CA9_FETCH_NOT_CONFIGURED'))
  );
}
