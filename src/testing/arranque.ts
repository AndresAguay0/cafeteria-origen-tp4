import { verificarPrivilegiosTesting, formatoToken, type ClienteTesting } from './aislamiento';

export interface EntornoTesting {
  readonly [nombre: string]: string | undefined;
}

export interface DependenciasArranqueTesting {
  adquirirCliente(): Promise<ClienteTesting>;
  inicializarBase?(): Promise<void>;
  escribir?(): Promise<void>;
  escuchar(token: string, host: string, claves: ClavesSeed): void | Promise<void>;
}

export interface ClavesSeed {
  readonly cliente: string;
  readonly barista: string;
}

export async function arrancarServidorTesting(
  entorno: EntornoTesting,
  dependencias: DependenciasArranqueTesting
): Promise<void> {
  const { NODE_ENV, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, SESSION_SECRET,
    TEST_RESET_TOKEN, TEST_CLIENT_PASSWORD, TEST_BARISTA_PASSWORD } = entorno;
  if (
    NODE_ENV !== 'test' || (DB_HOST !== '127.0.0.1' && DB_HOST !== 'db-test') ||
    !DB_PORT || !/^\d+$/.test(DB_PORT) || Number(DB_PORT) < 1 || Number(DB_PORT) > 65535 ||
    DB_NAME !== 'origen_test' || DB_USER !== 'origen_test_app' ||
    !DB_PASSWORD?.trim() || !SESSION_SECRET?.trim() || !TEST_CLIENT_PASSWORD?.trim() ||
    !TEST_BARISTA_PASSWORD?.trim() || !TEST_RESET_TOKEN || !formatoToken.test(TEST_RESET_TOKEN) ||
    SESSION_SECRET === TEST_RESET_TOKEN
  ) {
    throw new Error('Configuración de pruebas inválida.');
  }

  try {
    const cliente = await dependencias.adquirirCliente();
    try {
      await verificarPrivilegiosTesting(cliente, DB_NAME, DB_USER);
    } finally {
      cliente.release();
    }
  } catch {
    throw new Error('No se pudo verificar el entorno de pruebas.');
  }
  await dependencias.escuchar(TEST_RESET_TOKEN, DB_HOST, {
    cliente: TEST_CLIENT_PASSWORD,
    barista: TEST_BARISTA_PASSWORD,
  });
}
