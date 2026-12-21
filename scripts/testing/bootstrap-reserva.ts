import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';

export type EntornoExplicito = Readonly<Record<string, string | undefined>>;
export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';

export interface IdentidadProceso {
  readonly pid: number;
  readonly inicio: string;
}

export interface IdentidadCanal {
  readonly etiqueta: string;
}

export interface SolicitudParticipante {
  readonly ejecucion: string;
  readonly destino: DestinoCanonico;
  readonly proceso: IdentidadProceso;
  readonly modo: 'test';
  readonly seleccion: readonly string[];
  readonly capacidades: readonly CapacidadParticipante[];
}

export interface ParticipanteAsignado extends SolicitudParticipante {
  readonly canal: IdentidadCanal;
}

export interface ReservaParticipantes {
  readonly marcaPropia: boolean;
  readonly bloqueoVigente: boolean;
  readonly asignado: ParticipanteAsignado;
}

export interface RegistroParticipantes {
  estado(proceso: IdentidadProceso): 'activo' | 'terminado' | 'desconocido';
  registrar(solicitud: SolicitudParticipante): void;
}

export type Acreditacion =
  | { readonly aceptada: true; readonly participante: SolicitudParticipante }
  | { readonly aceptada: false };

export interface CanalParticipante {
  readonly desconexion: AbortSignal;
  solicitar(solicitud: SolicitudParticipante): Promise<Acreditacion>;
}

export interface EntradaParticipante {
  readonly solicitud: SolicitudParticipante;
  readonly entorno: EntornoExplicito;
  readonly referenciaCopiada?: SolicitudParticipante;
}

export interface EfectosBootstrap {
  readonly canal?: CanalParticipante;
  instalarGuarda(participante: SolicitudParticipante): Promise<void>;
  cargarSuite(seleccion: readonly string[]): Promise<void>;
}

export interface EntradaRunner {
  readonly recorrido: 'reservado' | 'historico' | 'aislado';
  readonly entorno: EntornoExplicito;
  readonly heredado: EntornoExplicito;
  readonly seleccion: readonly string[];
  readonly precargas: readonly string[];
}

export interface PoliticaEntrada {
  readonly seleccionReservada: readonly string[];
  readonly entornoReservado: EntornoExplicito;
  readonly precargasPermitidas: readonly string[];
}

export interface Lanzamiento {
  readonly recorrido: EntradaRunner['recorrido'];
  readonly entorno: EntornoExplicito;
  readonly seleccion: readonly string[];
  readonly precargas: readonly string[];
}

export type SalidaBootstrap = { readonly codigoSalida: 0 } | { readonly codigoSalida: 1 };

export function acreditarParticipante(
  _reserva: ReservaParticipantes,
  _canalObservado: IdentidadCanal,
  _solicitud: SolicitudParticipante,
  _registro: RegistroParticipantes,
): Acreditacion {
  throw new Error('RED de bootstrap: acreditación aún sin implementar.');
}

export async function arrancarParticipante(
  _entrada: EntradaParticipante,
  _efectos: EfectosBootstrap,
): Promise<SalidaBootstrap> {
  throw new Error('RED de bootstrap: arranque del participante aún sin implementar.');
}

export async function ejecutarEntrada(
  _entrada: EntradaRunner,
  _politica: PoliticaEntrada,
  _lanzar: (configuracion: Lanzamiento) => Promise<SalidaBootstrap>,
): Promise<SalidaBootstrap> {
  throw new Error('RED de bootstrap: entrada del runner aún sin implementar.');
}
