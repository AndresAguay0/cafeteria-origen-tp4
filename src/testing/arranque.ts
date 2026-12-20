import type { ClienteTesting } from './aislamiento';

export interface EntornoTesting {
  readonly [nombre: string]: string | undefined;
}

export interface DependenciasArranqueTesting {
  adquirirCliente(): Promise<ClienteTesting>;
  inicializarBase(): Promise<void>;
  escribir(): Promise<void>;
  escuchar(): void;
}

/** Contrato TDD: validar entorno antes de inicializar, escribir o escuchar. */
export async function arrancarServidorTesting(
  _entorno: EntornoTesting,
  _dependencias: DependenciasArranqueTesting
): Promise<void> {
  throw new Error('CA_BASE_TESTING_ARRANQUE_NOT_IMPLEMENTADO');
}
