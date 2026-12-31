import type { Control } from './contratos';
import { validarEntornoTesting } from '../../src/testing/arranque';

export function origenLocal(origen: string): boolean {
  const puerto = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})$/.exec(origen)?.[1];
  return puerto !== undefined && Number(puerto) <= 65535;
}

export function tokenValido(token: string): boolean {
  return typeof token === 'string' && /^[a-f0-9]{64}$/i.test(token);
}

export function configuracionValida({ entorno: env, puertoAutorizado, origen, plazoMs }:
  Pick<Control, 'entorno' | 'puertoAutorizado' | 'origen' | 'plazoMs'>): boolean {
  try { validarEntornoTesting(env); } catch { return false; }
  const secretos = [env.DB_PASSWORD, env.SESSION_SECRET, env.TEST_CLIENT_PASSWORD, env.TEST_BARISTA_PASSWORD];
  return env.NODE_ENV === 'test' && env.DB_HOST === '127.0.0.1'
    && Number.isInteger(puertoAutorizado) && puertoAutorizado > 0 && puertoAutorizado <= 65535
    && env.DB_PORT === String(puertoAutorizado)
    && env.DB_NAME === 'origen_test' && env.DB_USER === 'origen_test_app'
    && tokenValido(env.TEST_RESET_TOKEN ?? '')
    && secretos.every(valor => valor?.trim() && valor !== env.TEST_RESET_TOKEN)
    && origenLocal(origen) && Number.isInteger(plazoMs) && plazoMs > 0 && plazoMs <= 2147483647;
}
