import type { DestinoCanonico, InventarioDocker, RutaTesting } from '../../src/testing/reserva-exclusiva';
import type { PuertosSupervisorPilotoDocker } from './supervisor-piloto-docker';

export interface CustodiaRegistroPiloto {
  readonly sistema?: string;
  readonly filesystem?: 'local' | 'remoto' | 'desconocido';
  readonly esDirectorio?: boolean;
  readonly rutaReal?: string;
  readonly propietarioUid?: number;
  readonly uidSupervisor?: number;
  readonly modo?: number;
  readonly fueraDelCheckout?: boolean;
  readonly ajenoAlProyecto?: boolean;
  readonly expuestoAContenedores?: boolean;
}

export interface SondaPreflightPiloto {
  observarSesion(): Promise<{
    readonly direccion?: string;
    readonly puerto?: number;
    readonly base?: string;
    readonly soloLectura?: boolean;
  } | undefined>;
  leerCatalogo(): Promise<{
    readonly esquemaVerificado?: boolean;
    readonly catalogoVacio?: boolean;
  } | undefined>;
  cerrar(): Promise<'confirmado' | 'incierto'>;
}

export interface PuertosPreflightPilotoDocker {
  observarCustodia(directorio: string): Promise<CustodiaRegistroPiloto | undefined>;
  abrirSonda(configuracion: {
    readonly inventario: Readonly<InventarioDocker>;
    readonly destino: DestinoCanonico;
    readonly ruta: RutaTesting;
    readonly direccionPostgres: string;
    readonly soloLectura: true;
  }): Promise<SondaPreflightPiloto>;
}

// Esqueleto RED del adaptador que se entregará al puerto existente del supervisor.
export function crearPreflightPilotoDocker(
  _directorioRegistro: string,
  _puertos: PuertosPreflightPilotoDocker,
): PuertosSupervisorPilotoDocker['preflight'] {
  return async () => {
    throw new Error('El preflight operativo del piloto Docker no está implementado.');
  };
}
