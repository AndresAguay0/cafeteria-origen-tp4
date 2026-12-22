import { randomUUID } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
import { crearSupervisorCierre } from './cierre-reserva';
import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
import { inspeccionarDockerHost, type PuertosInspeccionDockerHost } from './inspeccion-docker-host';
import { crearPreflightPilotoDocker, type PuertosPreflightPilotoDocker } from './preflight-piloto-docker';
import { crearRegistroPersistente } from './registro-persistente';
import {
  ejecutarPilotoDocker, type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
} from './supervisor-piloto-docker';

export const seleccionPilotoDocker = Object.freeze({
  archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
  caso: 'devuelve variedades distintas con descripción',
} as const);

type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
  Pick<PuertosPreflightPilotoDocker, 'abrirSonda'>;

export interface PuertosEntradaPilotoDocker {
  // La autoridad del host acredita la novedad de los recursos y liga estos puertos al proceso de control observado.
  aprovisionar(proyecto: string, seleccion: typeof seleccionPilotoDocker): Promise<{
    readonly solicitud: SolicitudPilotoDocker;
    readonly idControl: string;
    readonly inspeccion: PuertosInspeccionDockerHost;
    readonly control: ControlPiloto;
    // Debe comprobar identidades propias antes de aplicar el descarte.
    descartarPropio(): Promise<'confirmado' | 'incierto'>;
  }>;
}

export async function ejecutarEntradaPilotoDocker(
  rutas: { readonly checkout: string; readonly directorioProyecto: string; readonly directorioRegistro: string },
  puertos: PuertosEntradaPilotoDocker,
): Promise<ResultadoPilotoDocker> {
  const seleccion = seleccionPilotoDocker;
  const { checkout, directorioProyecto, directorioRegistro } = rutas;
  const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado de catalogo-variedades.');

  const proyecto = `piloto-${randomUUID()}`;
  const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(directorioRegistro), randomUUID);
  const { solicitud, idControl, inspeccion, control, descartarPropio } =
    await puertos.aprovisionar(proyecto, seleccion).catch(() => {
      throw new Error('No se pudo acreditar el aprovisionamiento del proyecto piloto.');
    });
  if (solicitud.perfil.proyecto !== proyecto ||
    solicitud.perfil.miembros.length !== 2 || !solicitud.perfil.miembros.includes(solicitud.perfil.contenedor) ||
    idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
    solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
    solicitud.solicitud.capacidades.length !== 1 || solicitud.solicitud.capacidades[0] !== 'leer') {
    throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
  }

  const resultado = await ejecutarPilotoDocker(solicitud, {
    inspeccionar: perfil => inspeccionarDockerHost(perfil, idControl, inspeccion),
    preflight: (perfil, ejecucion, inventario) => crearPreflightPilotoDocker(directorioRegistro, {
      observarCustodia: crearCustodiaRegistroHostLinux({
        directorio: directorioRegistro, checkout, directorioProyecto, inventario,
      }, inspeccion.docker),
      abrirSonda: control.abrirSonda,
    })(perfil, ejecucion, inventario),
    registro,
    cierre: crearSupervisorCierre(registro),
    conectarControl: control.conectarControl,
    participante: control.participante,
    recorrido: control.recorrido,
    drenaje: control.drenaje,
  });
  if (resultado.admitida && resultado.bootstrap?.codigoSalida === 0 && resultado.cierre?.estado === 'liberada') {
    if (await descartarPropio().catch(() => 'incierto') !== 'confirmado') {
      throw new Error('El descarte del proyecto piloto no pudo confirmarse.');
    }
  }
  return resultado;
}
