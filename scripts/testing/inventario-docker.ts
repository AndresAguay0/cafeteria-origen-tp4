import type { DestinoCanonico, InventarioDocker, RutaTesting } from '../../src/testing/reserva-exclusiva';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
import { isIP } from 'node:net';

interface RecursoDockerObservado {
  readonly id: string;
  readonly daemon: string;
  readonly proyecto: string;
}

// Proyección de la inspección del host. No contiene el entorno de los contenedores.
export interface InspeccionDockerTesting {
  readonly daemon?: string;
  readonly postgres?: RecursoDockerObservado & {
    readonly direccionPostgres?: string;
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
    readonly direccionPostgres?: string;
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

function recursoEnProyecto(
  recurso: RecursoDockerObservado | undefined, daemon: string, proyecto: string,
): recurso is RecursoDockerObservado {
  return identificadorExplicito(recurso?.id) && recurso.daemon === daemon && recurso.proyecto === proyecto;
}

function esPuerto(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= 65535;
}

function idsSinAmbiguedad(ids: readonly string[]): boolean {
  return Array.isArray(ids) && [...ids].every(identificadorExplicito) && new Set(ids).size === ids.length;
}

function inventariarObservadores(observados: InspeccionDockerTesting['observadores']): InventarioDocker['observadores'] {
  if (!Array.isArray(observados)) return undefined;
  const observadores: NonNullable<InventarioDocker['observadores']>[number][] = [];
  for (const observado of observados) {
    if (!identificadorExplicito(observado?.id) || (observado.acceso !== 'lectura' && observado.acceso !== 'escritura')) {
      return undefined;
    }
    observadores.push({ id: observado.id, acceso: observado.acceso });
  }
  return idsSinAmbiguedad(observadores.map(({ id }) => id)) ? observadores : undefined;
}

// Los datos que no se pueden acreditar quedan ausentes para que el supervisor los rechace.
export function adaptarInventarioDocker(ruta: RutaTesting, inspeccion: InspeccionDockerTesting): InventarioDocker {
  const { daemon, postgres, red, volumen, resolucion, frontera } = inspeccion;
  if (!identificadorExplicito(daemon) || !identificadorExplicito(postgres?.proyecto) ||
    !recursoEnProyecto(postgres, daemon, postgres.proyecto) ||
    !recursoEnProyecto(red, daemon, postgres.proyecto) || !recursoEnProyecto(volumen, daemon, postgres.proyecto) ||
    postgres.volumenDatos !== volumen.id || red.privada !== true ||
    typeof red.compartidaConDesarrollo !== 'boolean' || typeof volumen.compartidoConDesarrollo !== 'boolean' ||
    !idsSinAmbiguedad(red.miembros) || !red.miembros.includes(postgres.id)) return {};

  if (!identificadorExplicito(postgres.destino?.instancia) || !identificadorExplicito(postgres.destino.base) ||
    !identificadorExplicito(ruta.host) || ruta.puerto !== 5432 || resolucion?.ruta?.host !== ruta.host ||
    resolucion.ruta.puerto !== ruta.puerto || resolucion.daemon !== daemon || resolucion.red !== red.id ||
    !Array.isArray(resolucion.contenedores) || resolucion.contenedores.length !== 1 ||
    resolucion.contenedores[0] !== postgres.id) return {};
  if (
    typeof postgres.direccionPostgres !== 'string' ||
    isIP(postgres.direccionPostgres) === 0 ||
    resolucion.direccionPostgres !== postgres.direccionPostgres
  ) return {};
  if (!Array.isArray(postgres.puertosPublicados) || ![...postgres.puertosPublicados].every(esPuerto) ||
    typeof frontera?.esquemaPreparado !== 'boolean' || typeof frontera.accesoRestringidoVigente !== 'boolean' ||
    typeof frontera.appPreexistenteActiva !== 'boolean') return {};

  const observadores = inventariarObservadores(inspeccion.observadores);
  if (!observadores) return {};

  // Proyectar campos explícitos evita trasladar datos ajenos al contrato de admisión.
  return {
    destino: { instancia: postgres.destino.instancia, base: postgres.destino.base },
    ruta: { host: resolucion.ruta.host, puerto: resolucion.ruta.puerto },
    daemon, proyecto: postgres.proyecto, contenedor: postgres.id,
    red: red.id, volumen: volumen.id, miembros: [...red.miembros], observadores,
    contenedorDestinoEfectivo: resolucion.contenedores[0],
    direccionPostgres: postgres.direccionPostgres,
    postgresPublicado: postgres.puertosPublicados.length !== 0,
    compartidoConDesarrollo: red.compartidaConDesarrollo || volumen.compartidoConDesarrollo,
    esquemaPreparado: frontera.esquemaPreparado, accesoRestringidoVigente: frontera.accesoRestringidoVigente,
    appPreexistenteActiva: frontera.appPreexistenteActiva,
  };
}
