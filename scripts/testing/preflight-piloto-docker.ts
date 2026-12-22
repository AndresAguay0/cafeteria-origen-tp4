import {
  entradaCoincide,
  evidenciaDockerCoincide,
  identificadorExplicito,
  type DestinoCanonico,
  type InventarioDocker,
  type RutaTesting,
} from '../../src/testing/reserva-exclusiva';
import type { PuertosSupervisorPilotoDocker } from './supervisor-piloto-docker';

export interface CustodiaRegistroPiloto {
  readonly sistema?: string;
  readonly filesystem?: 'local' | 'remoto' | 'desconocido';
  readonly esDirectorio?: boolean;
  readonly rutaReal?: string;
  readonly propietarioUid?: number;
  readonly uidSupervisor?: number;
  readonly modo?: number;
  readonly fueraDelCheckout?: boolean;
  readonly ajenoAlProyecto?: boolean;
  readonly expuestoAContenedores?: boolean;
}

export interface SondaPreflightPiloto {
  observarSesion(): Promise<{
    readonly direccion?: string;
    readonly puerto?: number;
    readonly base?: string;
    readonly soloLectura?: boolean;
  } | undefined>;
  leerCatalogo(): Promise<{
    readonly esquemaVerificado?: boolean;
    readonly catalogoVacio?: boolean;
  } | undefined>;
  cerrar(): Promise<'confirmado' | 'incierto'>;
}

export interface PuertosPreflightPilotoDocker {
  observarCustodia(directorio: string): Promise<CustodiaRegistroPiloto | undefined>;
  abrirSonda(configuracion: {
    readonly inventario: Readonly<InventarioDocker>;
    readonly destino: DestinoCanonico;
    readonly ruta: RutaTesting;
    readonly direccionPostgres: string;
    readonly soloLectura: true;
  }): Promise<SondaPreflightPiloto>;
}

// Esqueleto RED del adaptador que se entregará al puerto existente del supervisor.
export function crearPreflightPilotoDocker(
  directorioRegistro: string,
  puertos: PuertosPreflightPilotoDocker,
): PuertosSupervisorPilotoDocker['preflight'] {
  return async (perfil, ejecucion, inventarioAcreditado) => {
    const errorPreflight = () => new Error('No se pudo acreditar el preflight del piloto Docker.');
    const directorioAbsoluto = directorioRegistro.startsWith('/') &&
      !directorioRegistro.includes('\\') &&
      directorioRegistro.split('/').every(segmento => segmento !== '..');
    if (!directorioAbsoluto || perfil.tipo !== 'docker' || !identificadorExplicito(ejecucion) ||
      !entradaCoincide(perfil, perfil.ruta) || !evidenciaDockerCoincide(perfil, inventarioAcreditado)) {
      throw errorPreflight();
    }

    let custodia: CustodiaRegistroPiloto | undefined;
    try {
      custodia = await puertos.observarCustodia(directorioRegistro);
    } catch {
      throw errorPreflight();
    }
    if (!custodia || custodia.sistema !== 'linux' || custodia.filesystem !== 'local' ||
      custodia.esDirectorio !== true || custodia.rutaReal !== directorioRegistro ||
      !Number.isSafeInteger(custodia.propietarioUid) || custodia.propietarioUid! < 0 ||
      custodia.uidSupervisor !== custodia.propietarioUid || custodia.modo !== 0o700 ||
      custodia.fueraDelCheckout !== true || custodia.ajenoAlProyecto !== true ||
      custodia.expuestoAContenedores !== false) {
      throw errorPreflight();
    }

    const controles = perfil.miembros.filter(miembro => miembro !== perfil.contenedor &&
      !perfil.observadores.some(observador => observador.id === miembro));
    if (controles.length !== 1 || !identificadorExplicito(controles[0])) throw errorPreflight();

    let sonda: SondaPreflightPiloto | undefined;
    let fallo = false;
    let resultado: { readonly esquemaVerificado: true; readonly catalogoVacio: true } | undefined;
    try {
      sonda = await puertos.abrirSonda({
        inventario: inventarioAcreditado,
        destino: perfil.destino,
        ruta: perfil.ruta,
        direccionPostgres: inventarioAcreditado.direccionPostgres!,
        soloLectura: true,
      });
      const sesion = await sonda.observarSesion();
      if (!sesion || sesion.direccion !== inventarioAcreditado.direccionPostgres ||
        sesion.puerto !== perfil.ruta.puerto || sesion.base !== perfil.destino.base ||
        sesion.soloLectura !== true) {
        fallo = true;
      } else {
        const catalogo = await sonda.leerCatalogo();
        if (catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) fallo = true;
        else resultado = { esquemaVerificado: true, catalogoVacio: true };
      }
    } catch {
      fallo = true;
    }

    let cierreConfirmado = false;
    if (sonda) {
      try {
        cierreConfirmado = await sonda.cerrar() === 'confirmado';
      } catch {
        cierreConfirmado = false;
      }
    }
    if (fallo || !resultado || !cierreConfirmado) throw errorPreflight();

    return {
      proyecto: perfil.proyecto,
      identidades: { postgres: perfil.contenedor, control: controles[0], red: perfil.red, volumen: perfil.volumen },
      registroHost: { custodiaAcreditada: true, filesystemLocal: true, permisosPrivados: true },
      ...resultado,
    };
  };
}
