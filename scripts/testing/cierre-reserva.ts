import type { IdentidadProceso } from './bootstrap-reserva';
import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';

export interface MarcaPersistente {
  readonly destino: DestinoCanonico;
  readonly ejecucion: string;
  readonly revision: string;
}

export interface RegistroCierreReserva {
  leer(destino: DestinoCanonico): Promise<MarcaPersistente | undefined>;
  // Compara la marca completa y retira en una sola operación, sin afectar a un reemplazo.
  retirarSiCoincide(esperada: MarcaPersistente): Promise<boolean>;
}

export interface IdentidadBackend {
  readonly pid: number;
  readonly inicio: string;
}

export interface ControlRecorrido {
  readonly marca: MarcaPersistente;
  readonly hijo: IdentidadProceso;
  readonly descendientes: readonly IdentidadProceso[];
  readonly backends: readonly IdentidadBackend[];
}

export type ConfirmacionCierre = 'confirmado' | 'incierto';

export interface EvidenciaArbol {
  readonly raiz: IdentidadProceso;
  readonly cobertura: 'completa' | 'incompleta';
  readonly cerrados: readonly IdentidadProceso[];
  readonly pendientes: readonly IdentidadProceso[];
}

export interface CatalogoCierre {
  readonly visibilidad: 'completa' | 'parcial';
  // La sesión de control propia se verifica por separado.
  readonly activos: readonly IdentidadBackend[];
  readonly actividad: 'ninguna' | 'inesperada' | 'desconocida';
}

export interface RelojDrenaje {
  programar(plazoMs: number, vencer: () => void): () => void;
}

export interface PuertosDrenaje {
  readonly supervisorPerdido: AbortSignal;
  readonly reloj: RelojDrenaje;
  bloquearTrabajo(): Promise<ConfirmacionCierre>;
  cerrarHijo(): Promise<IdentidadProceso | undefined>;
  cerrarArbol(): Promise<EvidenciaArbol>;
  cerrarListeners(): Promise<ConfirmacionCierre>;
  cerrarPools(): Promise<ConfirmacionCierre>;
  cerrarConexiones(): Promise<ConfirmacionCierre>;
  inspeccionarCatalogo(marca: MarcaPersistente): Promise<CatalogoCierre>;
  readonly sesion: {
    readonly bloqueoPerdido: AbortSignal;
    liberarBloqueo(): Promise<ConfirmacionCierre>;
    cerrar(): Promise<ConfirmacionCierre>;
  };
}

export interface SolicitudRecuperacion {
  readonly marca: MarcaPersistente;
  readonly orden: string;
}

export type EvidenciaRecuperacion =
  | { readonly tipo: 'destino-descartado'; readonly marca: MarcaPersistente; readonly descarte: ConfirmacionCierre }
  | {
    readonly tipo: 'recursos-cerrados';
    readonly marca: MarcaPersistente;
    readonly ceseRecursos: ConfirmacionCierre;
    readonly cierreSesion: ConfirmacionCierre;
    readonly residuos: 'resueltos' | 'pendientes';
    readonly catalogo: CatalogoCierre;
  };

export interface PuertosRecuperacion {
  // La orden aportada no autoriza por sí sola: la comprueba la autoridad inyectada.
  autorizar(solicitud: SolicitudRecuperacion): Promise<boolean>;
  verificar(solicitud: SolicitudRecuperacion): Promise<EvidenciaRecuperacion | undefined>;
}

export type ResultadoCierre = { readonly estado: 'liberada' | 'retenida' };

export interface SupervisorCierreReserva {
  drenar(recorrido: ControlRecorrido, plazoMs: number, puertos: PuertosDrenaje): Promise<ResultadoCierre>;
  recuperar(solicitud: SolicitudRecuperacion, puertos: PuertosRecuperacion): Promise<ResultadoCierre>;
}

export function crearSupervisorCierre(_registro: RegistroCierreReserva): SupervisorCierreReserva {
  return {
    async drenar() { throw new Error('RED de reserva: drenaje aún sin implementar.'); },
    async recuperar() { throw new Error('RED de reserva: recuperación aún sin implementar.'); },
  };
}
