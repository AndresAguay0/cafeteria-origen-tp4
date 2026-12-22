import type { DestinoCanonico, RutaTesting } from '../../src/testing/reserva-exclusiva';
import type { SesionControl } from './reserva-exclusiva';

export interface DestinoSesionControl {
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
  readonly usuario: string;
}

export interface ConfiguracionConexionControl extends DestinoSesionControl {
  readonly dedicada: true;
  readonly options: '-c default_transaction_read_only=on';
}

export interface IdentidadBackendControl {
  readonly pid: number;
  readonly inicio: string;
}

export interface ClienteSesionControl {
  connect(): Promise<void>;
  // Evidencia del destino efectivo de este transporte, sin usar solo lo que se pidió al abrirlo.
  identificarDestino(): Promise<Pick<DestinoSesionControl, 'destino' | 'ruta'> | undefined>;
  query(sql: string, parametros?: readonly unknown[]): Promise<{ readonly rows: readonly unknown[] }>;
  on(evento: 'error' | 'end', listener: () => void): void;
  // El puerto resuelve solo después de confirmar el cierre de esta conexión dedicada.
  end(): Promise<void>;
}

export interface PuertosSesionControl {
  crearCliente(configuracion: ConfiguracionConexionControl): ClienteSesionControl;
  programarVerificacion(verificar: () => Promise<void>): () => void;
}

export interface SesionControlVerificable extends SesionControl {
  readonly perdida: AbortSignal;
  identidadBackend(): IdentidadBackendControl | undefined;
  verificarBloqueo(): Promise<void>;
}

export async function conectarSesionControl(
  _destino: DestinoSesionControl,
  _puertos: PuertosSesionControl,
): Promise<SesionControlVerificable> {
  throw new Error('RED de reserva: adaptador de sesión de control aún sin implementar.');
}
