import type { ClienteTesting } from './aislamiento';
import type { DestinoCanonico, RutaTesting } from './reserva-exclusiva';

export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
export type MotivoPerdida = 'canal' | 'bloqueo' | 'destino' | 'privilegios' | 'frontera' | 'actividad';

export interface OperacionReservada {
  readonly proposito: PropositoOperacion;
  readonly sql: string;
  readonly parametros: readonly unknown[];
  readonly tokenReset?: string;
}

export interface EvidenciaConexion {
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
}

// El catálogo y el despacho pertenecen al mismo cliente efectivo.
export interface ConexionReservada extends Pick<ClienteTesting, 'query'> {
  identificar(): Promise<EvidenciaConexion | undefined>;
  enviar(operacion: OperacionReservada): Promise<void>;
  devolver(descartar: boolean): Promise<void>;
}

export interface FuenteConexionReservada {
  readonly via: 'pool-directo' | 'prestamo' | 'directa';
  adquirir(): Promise<ConexionReservada>;
}

export interface ContextoOperaciones {
  readonly ejecucion: string;
  readonly participante: string;
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
  readonly usuario: string;
  readonly capacidades: readonly PropositoOperacion[];
}

export interface SesionOperaciones {
  readonly perdida: AbortSignal;
  comprobar(solicitud: {
    readonly contexto: ContextoOperaciones;
    readonly cliente: ConexionReservada;
    readonly proposito: PropositoOperacion;
  }): Promise<'vigente' | 'no-registrado' | 'denegado'>;
  invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void;
}

export interface IdentidadRecurso {
  readonly id: string;
  readonly propietario: string;
}

export interface LimpiezaReservada {
  readonly esperado: IdentidadRecurso;
  identificar(): Promise<readonly IdentidadRecurso[]>;
  readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
  readonly fuente: FuenteConexionReservada;
}

type CausaCaso = 'caso' | 'reserva-perdida' | 'propiedad-dudosa' | 'escritura-incierta' | 'cierre';

export interface InformeCasoReservado {
  readonly codigoSalida: 0 | 1;
  // Uso interno. El puerto de diagnóstico solo recibe códigos.
  readonly causas: readonly { readonly etapa: CausaCaso; readonly error?: unknown }[];
}

export interface PuertosOperaciones {
  readonly sesion: SesionOperaciones;
  retenerBarrera(motivo: 'escritura-incierta' | 'propiedad-dudosa' | 'cierre'): void;
  diagnosticar(etapa: CausaCaso | 'conexion-incompatible'): void;
}

export type ResultadoOperacion =
  | { readonly estado: 'confirmada' }
  | { readonly estado: 'rechazada'; readonly motivo: 'conexion' | 'capacidad' | 'no-registrado' | 'reserva' }
  | { readonly estado: 'incierta' };

export interface GuardaOperacionesReservadas {
  ejecutar(operacion: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion>;
  terminarCaso(caso: {
    readonly errorOriginal?: unknown;
    readonly limpieza?: LimpiezaReservada;
  }): Promise<InformeCasoReservado>;
}

export function crearGuardaOperaciones(
  _contexto: ContextoOperaciones,
  _puertos: PuertosOperaciones,
): GuardaOperacionesReservadas {
  return {
    async ejecutar() { throw new Error('RED de reserva: guarda de operaciones aún sin implementar.'); },
    async terminarCaso() { throw new Error('RED de reserva: cierre del caso aún sin implementar.'); },
  };
}
