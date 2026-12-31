import { basename } from 'node:path';
import { expect, it, vi } from 'vitest';
import configuracionVitest from '../../vitest.config';

it('CA-14: Vitest instala la guarda de PostgreSQL antes del setup de estado', () => {
  const test = configuracionVitest.test;
  const archivos = [test?.setupFiles ?? []].flat().map(archivo => basename(archivo));
  const guarda = archivos.indexOf('vitest-pg-guard.ts');
  const restauracion = archivos.indexOf('vitest-state-setup.ts');
  expect(test?.sequence?.setupFiles).toBe('list');
  expect(guarda).toBeGreaterThanOrEqual(0);
  expect(restauracion).toBeGreaterThan(guarda);
});

it('CA-14: la guarda de Vitest no debe exponer el constructor directo de pg.Client', async () => {
  const protegido = await import('pg');
  const original = await vi.importActual<typeof import('pg')>('pg');

  // La comparación detecta la fuga sin construir ni consultar por el cliente original.
  expect(protegido.Pool, 'Pool debe seguir protegido por el setup').not.toBe(original.Pool);
  expect(protegido.Client, 'Client quedó accesible por fuera de la guarda de Pool').not.toBe(original.Client);
});
