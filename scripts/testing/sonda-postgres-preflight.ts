import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { SondaPreflightPiloto } from './preflight-piloto-docker';

export interface CredencialesSondaPreflight {
  readonly usuario?: string;
  readonly password?: string;
}

export interface ConfiguracionClienteSondaPreflight {
  readonly direccion: string;
  readonly puerto: number;
  readonly base: string;
  readonly usuario: 'origen_test_app';
  readonly password: string;
  readonly dedicada: true;
  readonly soloLectura: true;
  readonly ssl: false;
}

export interface ClienteSondaPreflight {
  conectar(): Promise<void>;
  observarSesion(): Promise<{
    readonly direccion?: string;
    readonly puerto?: number;
    readonly base?: string;
    readonly usuario?: string;
    readonly soloLectura?: boolean;
  } | undefined>;
  leerCatalogo(): Promise<{
    readonly esquemaVerificado?: boolean;
    readonly catalogoVacio?: boolean;
  } | undefined>;
  cerrar(): Promise<'confirmado' | 'incierto'>;
}

export interface PuertosSondaPostgresPreflight {
  crearCliente(configuracion: ConfiguracionClienteSondaPreflight): ClienteSondaPreflight;
}

export function abrirSondaPostgresPreflight(
  inventario: Readonly<InventarioDocker>,
  credenciales: CredencialesSondaPreflight,
  puertos: PuertosSondaPostgresPreflight,
): Promise<SondaPreflightPiloto> {
  void inventario;
  void credenciales;
  void puertos;
  return Promise.reject(new Error('La sonda PostgreSQL del preflight no está implementada.'));
}
