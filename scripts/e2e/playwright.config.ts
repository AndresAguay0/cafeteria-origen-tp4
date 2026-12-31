import { resolve } from 'node:path';
import { descubrimiento } from './descubrimiento';
import { origenLocal } from './validacion';

const { E2E_ARCHIVO, E2E_ORIGEN, E2E_LISTADO, E2E_WS } = process.env;
if (!E2E_ARCHIVO || !/^[a-z0-9-]+\.e2e\.ts$/.test(E2E_ARCHIVO) || !E2E_ORIGEN ||
    !origenLocal(E2E_ORIGEN) || (E2E_LISTADO !== '1' && !E2E_WS?.startsWith('ws://127.0.0.1:'))) {
  throw new Error('Configuración E2E inválida.');
}
export default {
  ...descubrimiento,
  testDir: resolve(__dirname, '../../tests/e2e'),
  testMatch: '**/' + E2E_ARCHIVO,
  forbidOnly: true,
  reporter: [[resolve(__dirname, 'reporte.ts')]],
  use: {
    ...descubrimiento.use,
    baseURL: E2E_ORIGEN,
    connectOptions: E2E_WS ? { wsEndpoint: E2E_WS } : undefined,
    acceptDownloads: false,
  },
};
