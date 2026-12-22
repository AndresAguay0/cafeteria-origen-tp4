import type { InventarioDocker, PerfilTesting } from '../../src/testing/reserva-exclusiva';
import type { InspeccionDockerTesting } from './inventario-docker';

export interface TransporteComandosDocker {
  ejecutar(argumentos: readonly string[]): Promise<{
    readonly codigo: number;
    readonly stdout: string;
    readonly stderr: string;
  }>;
}

type PerfilDocker = Extract<PerfilTesting, { tipo: 'docker' }>;

export interface PuertosInspeccionDockerHost {
  readonly docker: TransporteComandosDocker;
  // Evidencia vigente atribuida a los recursos observados. Docker no acredita el esquema,
  // la identidad canónica de la base ni los permisos efectivos de un observador.
  observarFrontera(recursos: {
    readonly daemon: string;
    readonly proyecto: string;
    readonly contenedor: string;
    readonly red: string;
    readonly volumen: string;
    readonly control: string;
  }): Promise<Pick<InspeccionDockerTesting, 'frontera' | 'observadores'> & {
    readonly destino?: PerfilDocker['destino'];
  }>;
}

export async function inspeccionarDockerHost(
  _perfil: PerfilDocker,
  _control: string,
  _puertos: PuertosInspeccionDockerHost,
): Promise<InventarioDocker> {
  // La fase GREEN convertirá las observaciones en InspeccionDockerTesting y
  // delegará su proyección a adaptarInventarioDocker.
  throw new Error('La inspección Docker del supervisor está pendiente de implementación.');
}
