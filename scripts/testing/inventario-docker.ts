import type { DestinoCanonico, InventarioDocker, RutaTesting } from '../../src/testing/reserva-exclusiva';

interface RecursoDockerObservado {
  readonly id: string;
  readonly daemon: string;
  readonly proyecto: string;
}

// Proyección de la inspección del host. No contiene el entorno de los contenedores.
export interface InspeccionDockerTesting {
  readonly daemon?: string;
  readonly postgres?: RecursoDockerObservado & {
    readonly destino: DestinoCanonico;
    readonly volumenDatos: string;
    readonly puertosPublicados?: readonly number[];
  };
  readonly red?: RecursoDockerObservado & {
    readonly privada: boolean;
    readonly compartidaConDesarrollo: boolean;
    readonly miembros: readonly string[];
  };
  readonly volumen?: RecursoDockerObservado & {
    readonly compartidoConDesarrollo: boolean;
  };
  readonly observadores?: readonly {
    readonly id: string;
    readonly acceso: 'lectura' | 'escritura' | 'desconocido';
  }[];
  readonly resolucion?: {
    readonly ruta: RutaTesting;
    readonly daemon: string;
    readonly red: string;
    readonly contenedores: readonly string[];
  };
  readonly frontera?: {
    readonly esquemaPreparado: boolean;
    readonly accesoRestringidoVigente: boolean;
    readonly appPreexistenteActiva: boolean;
  };
}

// Los datos que no se pueden acreditar quedan ausentes para que el supervisor los rechace.
export function adaptarInventarioDocker(_ruta: RutaTesting, _inspeccion: InspeccionDockerTesting): InventarioDocker {
  throw new Error('RED de reserva: adaptación del inventario Docker aún sin implementar.');
}
