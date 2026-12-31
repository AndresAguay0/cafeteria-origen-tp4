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

export function validarEntornoTesting(entorno: EntornoTesting) {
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
  return {
    database: DB_NAME, usuario: DB_USER, host: DB_HOST, token: TEST_RESET_TOKEN,
    claves: { cliente: TEST_CLIENT_PASSWORD, barista: TEST_BARISTA_PASSWORD },
  };
}

export async function arrancarServidorTesting(
  entorno: EntornoTesting,
  dependencias: DependenciasArranqueTesting
): Promise<void> {
  const { database, usuario, host, token, claves } = validarEntornoTesting(entorno);
  try {
    const cliente = await dependencias.adquirirCliente();
    try {
      await verificarPrivilegiosTesting(cliente, database, usuario);
    } finally {
      cliente.release();
    }
  } catch {
    throw new Error('No se pudo verificar el entorno de pruebas.');
  }
  await dependencias.escuchar(token, host, claves);
}
