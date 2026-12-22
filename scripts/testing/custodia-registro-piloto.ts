import type { CustodiaRegistroPiloto } from './preflight-piloto-docker';
import { posix } from 'node:path';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { TransporteComandosDocker } from './inspeccion-docker-host';
import type { PuertosPreflightPilotoDocker } from './preflight-piloto-docker';

export function crearCustodiaRegistroHostLinux(
  _configuracion: {
    readonly directorio: string;
    readonly checkout: string;
    readonly directorioProyecto: string;
    readonly inventario: Readonly<InventarioDocker>;
  },
  _docker: TransporteComandosDocker,
): PuertosPreflightPilotoDocker['observarCustodia'] {
  return async () => {
    throw new Error('No se pudo observar la custodia del registro en el host Linux.');
  };
}

function rutaAbsolutaCanonica(ruta: string): boolean {
  return ruta.startsWith('/') && !ruta.includes('\\') &&
    posix.normalize(ruta) === ruta && ruta.split('/').every(segmento => segmento !== '..');
}

function rutasSeSolapan(primera: string, segunda: string): boolean {
  const a = primera.endsWith('/') ? primera : `${primera}/`;
  const b = segunda.endsWith('/') ? segunda : `${segunda}/`;
  return primera === segunda || a.startsWith(b) || b.startsWith(a);
}

export interface EvidenciaDirectorioRegistro {
  readonly sistema?: string;
  readonly uidEfectivo?: number;
  readonly rutaSolicitada?: string;
  readonly rutaReal?: string;
  readonly existe?: boolean;
  readonly esDirectorio?: boolean;
  readonly tieneEnlacesSimbolicos?: boolean;
  readonly filesystem?: 'local' | 'remoto' | 'desconocido';
  readonly propietarioUid?: number;
  readonly modo?: number;
  readonly fueraDelCheckout?: boolean;
  readonly ajenoAlProyecto?: boolean;
}

export interface EvidenciaMontajesProyecto {
  readonly inventarioCompleto?: boolean;
  readonly rutasHostMontadas?: readonly string[];
}

export interface PuertosCustodiaRegistroLinux {
  inspeccionarDirectorio(ruta: string): Promise<EvidenciaDirectorioRegistro | undefined>;
  observarMontajesProyecto(proyecto: string): Promise<EvidenciaMontajesProyecto | undefined>;
}

export function crearObservadorCustodiaRegistroLinux(
  directorio: string,
  proyecto: string,
  puertos: PuertosCustodiaRegistroLinux,
): (ruta: string) => Promise<CustodiaRegistroPiloto | undefined> {
  return async ruta => {
    const rechazar = (): never => { throw new Error('No se pudo acreditar la custodia del registro del piloto.'); };
    if (!rutaAbsolutaCanonica(directorio) || ruta !== directorio ||
      typeof proyecto !== 'string' || proyecto.length === 0 || proyecto.trim() !== proyecto) rechazar();

    let evidencia: EvidenciaDirectorioRegistro | undefined;
    try {
      evidencia = await puertos.inspeccionarDirectorio(directorio);
    } catch {
      rechazar();
    }
    if (!evidencia) return rechazar();
    if (evidencia.sistema !== 'linux' ||
      !Number.isSafeInteger(evidencia.uidEfectivo) || evidencia.uidEfectivo! < 0 ||
      evidencia.rutaSolicitada !== directorio || evidencia.rutaReal !== directorio ||
      evidencia.existe !== true || evidencia.esDirectorio !== true ||
      evidencia.tieneEnlacesSimbolicos !== false || evidencia.filesystem !== 'local' ||
      evidencia.propietarioUid !== evidencia.uidEfectivo || evidencia.modo !== 0o700 ||
      evidencia.fueraDelCheckout !== true || evidencia.ajenoAlProyecto !== true) rechazar();

    let montajes: EvidenciaMontajesProyecto | undefined;
    try {
      montajes = await puertos.observarMontajesProyecto(proyecto);
    } catch {
      rechazar();
    }
    if (!montajes || montajes.inventarioCompleto !== true || !Array.isArray(montajes.rutasHostMontadas) ||
      montajes.rutasHostMontadas.some(montada => !rutaAbsolutaCanonica(montada) || rutasSeSolapan(directorio, montada))) {
      rechazar();
    }

    return {
      sistema: 'linux',
      filesystem: 'local',
      esDirectorio: true,
      rutaReal: directorio,
      propietarioUid: evidencia.propietarioUid,
      uidSupervisor: evidencia.uidEfectivo,
      modo: 0o700,
      fueraDelCheckout: true,
      ajenoAlProyecto: true,
      expuestoAContenedores: false,
    };
  };
}
