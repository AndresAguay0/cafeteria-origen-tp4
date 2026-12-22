import { lstat, realpath, statfs } from 'node:fs/promises';
import { posix } from 'node:path';
import { geteuid, platform } from 'node:process';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import { formatosInspeccionDocker, type TransporteComandosDocker } from './inspeccion-docker-host';
import type { CustodiaRegistroPiloto, PuertosPreflightPilotoDocker } from './preflight-piloto-docker';

export function crearCustodiaRegistroHostLinux(
  configuracion: {
    readonly directorio: string;
    readonly checkout: string;
    readonly directorioProyecto: string;
    readonly inventario: Readonly<InventarioDocker>;
  },
  docker: TransporteComandosDocker,
): PuertosPreflightPilotoDocker['observarCustodia'] {
  const { directorio, checkout, directorioProyecto, inventario } = configuracion;
  const { daemon, proyecto, miembros, contenedor, volumen } = inventario;
  const fallo = () => new Error('No se pudo observar la custodia del registro en el host Linux.');
  async function ejecutar(argumentos: readonly string[]): Promise<string> {
    const respuesta = await docker.ejecutar(argumentos);
    if (respuesta.codigo !== 0 || respuesta.stderr.trim() !== '') throw fallo();
    return respuesta.stdout;
  }
  return async ruta => {
    if (platform !== 'linux' || typeof geteuid !== 'function' || ruta !== directorio ||
      ![directorio, checkout, directorioProyecto].every(rutaAbsolutaCanonica) ||
      !proyecto || !miembros?.length || new Set(miembros).size !== miembros.length ||
      !miembros.every(id => /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(id))) throw fallo();
    const obtenerUidEfectivo = geteuid;
    const perfilConVolumen = contenedor !== undefined || volumen !== undefined;
    if (perfilConVolumen && (!daemon || !contenedor || !volumen ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(volumen) ||
      miembros.length !== 2 || !miembros.includes(contenedor))) throw fallo();

    return crearObservadorCustodiaRegistroLinux(directorio, proyecto, {
      async inspeccionarDirectorio() {
        const uidEfectivo = obtenerUidEfectivo();
        if (!Number.isSafeInteger(uidEfectivo) || uidEfectivo < 0 || directorio === '/') throw fallo();
        let componente = '/';
        for (const segmento of directorio.slice(1).split('/').slice(0, -1)) {
          componente = posix.join(componente, segmento);
          const estado = await lstat(componente);
          if (estado.isSymbolicLink() || !estado.isDirectory() ||
            (estado.uid !== 0 && estado.uid !== uidEfectivo) || (estado.mode & 0o022) !== 0) throw fallo();
        }
        const estado = await lstat(directorio);
        const rutaReal = await realpath(directorio);
        const [checkoutReal, proyectoReal] = await Promise.all([realpath(checkout), realpath(directorioProyecto)]);
        if (![checkoutReal, proyectoReal].every(rutaAbsolutaCanonica)) throw fallo();
        const filesystem = await statfs(directorio);
        return {
          sistema: platform, uidEfectivo, rutaSolicitada: directorio, rutaReal,
          existe: true, esDirectorio: estado.isDirectory(),
          tieneEnlacesSimbolicos: estado.isSymbolicLink(),
          filesystem: filesystem.type === 0xef53 ? 'local' : 'desconocido',
          propietarioUid: estado.uid, modo: estado.mode & 0o7777,
          fueraDelCheckout: !rutasSeSolapan(rutaReal, checkoutReal),
          ajenoAlProyecto: !rutasSeSolapan(rutaReal, proyectoReal),
        };
      },
      async observarMontajesProyecto() {
        if (perfilConVolumen &&
          JSON.parse(await ejecutar(['info', '--format', '{{json .ID}}'])) !== daemon) throw fallo();
        for (const id of miembros) {
          const observado: unknown = JSON.parse(await ejecutar([
            'container', 'inspect', '--format', formatosInspeccionDocker.montajesCustodia, id,
          ]));
          if (!esObjeto(observado) || observado.Id !== id ||
            observado.Proyecto !== proyecto || !Array.isArray(observado.Montajes)) throw fallo();
          if (perfilConVolumen && id === contenedor) {
            const montaje: unknown = observado.Montajes[0];
            if (observado.Montajes.length !== 1 || !esObjeto(montaje) ||
              montaje.Type !== 'volume' || montaje.Name !== volumen ||
              montaje.Destination !== '/var/lib/postgresql/data') throw fallo();
          } else if (observado.Montajes.length !== 0) {
            throw fallo();
          }
        }
        if (perfilConVolumen && volumen) {
          const datos: unknown = JSON.parse(await ejecutar([
            'volume', 'inspect', '--format', formatosInspeccionDocker.volumenCustodia, volumen,
          ]));
          if (!esObjeto(datos) || datos.Name !== volumen || datos.Proyecto !== proyecto ||
            datos.Clave !== 'datos_piloto' || datos.Driver !== 'local' || datos.Scope !== 'local' ||
            !(datos.Options === null || (esObjeto(datos.Options) && Object.keys(datos.Options).length === 0))) {
            throw fallo();
          }
          const usuarios = await ejecutar([
            'container', 'ls', '--all', '--no-trunc', '--filter', `volume=${volumen}`, '--format', '{{.ID}}',
          ]);
          if (usuarios.trim() !== contenedor) throw fallo();
        }
        return { inventarioCompleto: true, rutasHostMontadas: [] };
      },
    })(ruta);
  };
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function rutaAbsolutaCanonica(ruta: string): boolean {
  return ruta.startsWith('/') && !/[\\\0\r\n]/.test(ruta) && (ruta === '/' || !ruta.endsWith('/')) &&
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
