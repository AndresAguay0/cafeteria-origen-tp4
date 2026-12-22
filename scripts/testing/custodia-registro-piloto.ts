import type { CustodiaRegistroPiloto } from './preflight-piloto-docker';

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
  void directorio;
  void proyecto;
  void puertos;
  return async () => {
    throw new Error('No se pudo acreditar la custodia del registro del piloto.');
  };
}
