import type {
  DestinoCanonico, InventarioDocker, InventarioLocal, PerfilTesting, RutaTesting,
} from '../../src/testing/reserva-exclusiva';

export interface SolicitudReserva {
  readonly ejecucion: string;
  readonly ruta: RutaTesting;
  readonly perfil: PerfilTesting;
}

export interface RegistroReserva {
  intentarCrear(destino: DestinoCanonico, ejecucion: string): Promise<boolean>;
  retirarPropia(destino: DestinoCanonico, ejecucion: string): Promise<boolean>;
}

export interface SesionControl {
  validarDestino(destino: DestinoCanonico): Promise<boolean>;
  intentarBloqueo(clave: readonly [number, number]): Promise<boolean>;
  liberarBloqueo(): Promise<void>;
  cerrar(): Promise<void>;
}

export interface PuertosReserva {
  inventarioLocal(ruta: RutaTesting): Promise<InventarioLocal>;
  inventarioDocker(ruta: RutaTesting): Promise<InventarioDocker>;
  readonly registro: RegistroReserva;
  conectarControl(ruta: RutaTesting, destino: DestinoCanonico): Promise<SesionControl>;
  ejecutarSuite(): Promise<void>;
}

export type ResultadoReserva = { readonly admitida: true } | {
  readonly admitida: false;
  readonly etapa: 'perfil' | 'registro' | 'control' | 'bloqueo';
};

export async function ejecutarConReserva(
  _solicitud: SolicitudReserva,
  _puertos: PuertosReserva,
): Promise<ResultadoReserva> {
  throw new Error('RED de reserva exclusiva: admisión aún sin implementar.');
}
