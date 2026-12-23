import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';

type IdentidadCriterio = Pick<SeleccionCalificada, 'cambio' | 'archivo' | 'bloque'> & {
  readonly capacidad: string;
  readonly criterio: string;
};

export type CasoSeguridad = IdentidadCriterio & (
  | { readonly tipo: 'caso' | 'padre' }
  | { readonly tipo: 'subcaso'; readonly rol: 'MOZO' | 'BARISTA' | 'ADMIN' }
);

export interface AlcanceSeguridad {
  readonly participante: SolicitudParticipante;
  readonly inventario: readonly CasoSeguridad[];
}

export interface EvidenciaGrafoSeguridad {
  readonly alcance: AlcanceSeguridad;
  readonly modulos: readonly string[];
  readonly actividadNoReservada: readonly (
    'hook-historico' | 'preparacion-global' | 'limpieza-global' | 'solo-dobles'
  )[];
}

export type AcreditacionEscuchaSeguridad =
  | { readonly autorizada: true; readonly alcance: AlcanceSeguridad }
  | { readonly autorizada: false };

export interface ResultadoCasoSeguridad {
  readonly caso: CasoSeguridad;
  readonly resultado: 'aprobado' | 'fallido' | 'skip' | 'todo';
}

export interface PuertosAdmisionSeguridad {
  readonly inventario: readonly CasoSeguridad[];
  readonly modulosAutorizados: readonly string[];
  acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
  escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
}
