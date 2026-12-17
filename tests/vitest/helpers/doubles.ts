import type { Mock } from 'vitest';

import type { Contexto } from '../../../src/graphql/contexto';

export function crearMockFuncion<F extends (...args: never[]) => unknown>(): Mock<F> {
  throw new Error('CA9_HELPER_NOT_IMPLEMENTED');
}

export interface ContextoMockOptions {
  usuario?: Contexto['usuario'];
  configurarReq?: (req: Contexto['req']) => void;
  configurarRes?: (res: Contexto['res']) => void;
}

export function crearContextoMock(opciones?: ContextoMockOptions): Contexto {
  void opciones;
  throw new Error('CA9_HELPER_NOT_IMPLEMENTED');
}

export function crearMockFetch(): Mock<typeof fetch> {
  throw new Error('CA9_HELPER_NOT_IMPLEMENTED');
}
