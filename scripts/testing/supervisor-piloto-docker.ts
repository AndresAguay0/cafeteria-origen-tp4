import type { PerfilTesting, RutaTesting } from '../../src/testing/reserva-exclusiva';
import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
import type { EntradaParticipante, EfectosBootstrap, SalidaBootstrap, SolicitudParticipante } from './bootstrap-reserva';
import type { RegistroReserva } from './reserva-exclusiva';
import type { SesionControlVerificable } from './sesion-control';

type PerfilDocker = Extract<PerfilTesting, { readonly tipo: 'docker' }>;

export interface ContextoPilotoDocker {
  readonly marca: MarcaPersistente;
  readonly sesion: SesionControlVerificable;
  readonly solicitud: SolicitudParticipante;
}

export interface PuertosSupervisorPilotoDocker {
  inspeccionar(perfil: PerfilDocker): Promise<import('../../src/testing/reserva-exclusiva').InventarioDocker>;
  readonly registro: RegistroReserva & RegistroCierreReserva;
  conectarControl(
    perfil: PerfilDocker,
    inventario: import('../../src/testing/reserva-exclusiva').InventarioDocker,
  ): Promise<SesionControlVerificable>;
  participante(contexto: ContextoPilotoDocker): {
    readonly entrada: EntradaParticipante;
    readonly efectos: EfectosBootstrap;
  };
  recorrido(contexto: ContextoPilotoDocker): ControlRecorrido;
  drenaje(contexto: ContextoPilotoDocker): PuertosDrenaje;
  readonly cierre: SupervisorCierreReserva;
}

export interface SolicitudPilotoDocker {
  readonly ejecucion: string;
  readonly perfil: PerfilDocker;
  readonly ruta: RutaTesting;
  readonly solicitud: SolicitudParticipante;
  readonly plazoCierreMs: number;
}

export interface ResultadoPilotoDocker {
  readonly admitida: boolean;
  readonly bootstrap?: SalidaBootstrap;
  readonly cierre?: ResultadoCierre;
  readonly etapa?: 'perfil' | 'registro' | 'control' | 'bloqueo' | 'bootstrap' | 'cierre';
}

// Punto de composición aislado: los adaptadores operativos se entregan por puertos.
// El esqueleto permanece no operativo hasta completar la fase GREEN.
export async function ejecutarPilotoDocker(
  _solicitud: SolicitudPilotoDocker,
  _puertos: PuertosSupervisorPilotoDocker,
): Promise<ResultadoPilotoDocker> {
  throw new Error('La composición del supervisor piloto Docker aún no está implementada.');
}
