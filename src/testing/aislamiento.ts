export interface EstadoPrivilegiosTesting {
  readonly database: string | null;
  readonly username: string | null;
  readonly session_username: string | null;
  readonly superuser: boolean;
  readonly createdb: boolean;
  readonly createrole: boolean;
  readonly replication: boolean;
  readonly bypassrls: boolean;
  readonly heredaPrivilegiosIncompatibles: boolean;
  readonly grantsFueraDeTesting: boolean;
}

export interface ClienteTesting {
  query(sql: string, values?: readonly unknown[]): Promise<{
    readonly rows: readonly EstadoPrivilegiosTesting[];
  }>;
  release(): void;
}

export interface DependenciasOperacionTesting {
  readonly token: string | undefined;
  readonly tokenEsperado: string;
  readonly databaseEsperada: string;
  readonly usernameEsperado: string;
  adquirirCliente(): Promise<ClienteTesting>;
  escribir(cliente: ClienteTesting): Promise<void>;
}

/** Centinela rojo: validación identidad, privilegios y transacción pendientes. */
export async function ejecutarOperacionTesting(
  _dependencias: DependenciasOperacionTesting
): Promise<void> {
  throw new Error('CA_BASE_TESTING_OPERACION_NOT_IMPLEMENTADA');
}

/** Contrato TDD para validar una instantánea consultada por el cliente recibido. */
export async function verificarPrivilegiosTesting(
  _cliente: ClienteTesting,
  _databaseEsperada: string,
  _usernameEsperado: string
): Promise<void> {
  throw new Error('CA_BASE_TESTING_PRIVILEGIOS_NOT_IMPLEMENTADOS');
}
