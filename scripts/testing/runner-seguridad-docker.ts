import { posix } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { leerConstanciaFalla30, leerConstanciaSeguridadTp4 } from './admision-seguridad';
import {
  abrirDocumentoCustodiaPiloto, ejecutarDesdeWsl, opcionFalla30Bateria, opcionHistoricoSeguridad, opcionTp4,
  SeguridadSinCierre,
} from './entrada-piloto-docker';
import {
  argumentosHistoricosSeguridad, ejecutarRunnerSeguridad, inventarioHistoricoSeguridad,
  leerConstanciaHistoricoSeguridad, seleccionesReservadas,
} from './runner-seguridad';
import type { ResultadoPilotoDocker } from './supervisor-piloto-docker';

export async function ejecutarBateriaSeguridadDocker(entorno: NodeJS.ProcessEnv): Promise<boolean> {
  const directorio = entorno.ORIGEN_RESERVA_SEGURIDAD_DOCKER;
  const registro = entorno.ORIGEN_REGISTRO_RESERVA_DOCKER;
  if (!directorio || !registro || !directorio.startsWith('/') || entorno.NODE_OPTIONS ||
      entorno.NODE_TEST_CONTEXT || entorno.ORIGEN_RESERVA_LOCAL) return false;

  try {
    async function leer(nombre: string) {
      const ruta = posix.join(directorio!, nombre + '.json');
      const archivo = await abrirDocumentoCustodiaPiloto(ruta, registro!);
      const documento = await archivo.leerAutoridad();
      const datos: Record<string, unknown> = JSON.parse(documento);
      const { contexto, daemonId, endpoint, uidSocket, gidSocket, referencia, alcance, custodios } = datos;
      if (![contexto, daemonId, endpoint, referencia].every(dato => typeof dato === 'string' && dato.trim()) ||
          alcance !== 'custodia-daemon-y-credenciales' || !Number.isSafeInteger(uidSocket) || !Number.isSafeInteger(gidSocket) ||
          !Array.isArray(custodios) || !custodios.length || !custodios.every(dato => typeof dato === 'string' && dato.trim())) {
        throw new Error('Constancia de custodia incompleta.');
      }
      return { ruta, documento, datos, frontera: { contexto, daemonId, endpoint, uidSocket, gidSocket } };
    }

    const historico = await leer('historico');
    const autoridadHistorica = leerConstanciaHistoricoSeguridad(historico.datos.seleccion, historico.datos.vigenteHasta);
    if (!autoridadHistorica) return false;
    const { revision, perfil } = autoridadHistorica.seleccion;
    const reservas = await Promise.all(seleccionesReservadas.map(async (esperada) => {
      const { capacidad } = esperada;
      const archivo = await leer(capacidad);
      const leerConstancia = capacidad === 'autorizacion' ? leerConstanciaFalla30 : leerConstanciaSeguridadTp4;
      const autorizacion = leerConstancia(archivo.datos.seleccion, archivo.datos.vigenteHasta);
      if (!autorizacion || autorizacion.seleccion.perfil !== perfil ||
          autorizacion.seleccion.capacidades[0] !== capacidad ||
          !isDeepStrictEqual(archivo.frontera, historico.frontera)) throw new Error('La selección no pertenece al perfil acreditado.');
      return { ...archivo, autorizacion, opcion: capacidad === 'autorizacion' ? opcionFalla30Bateria : opcionTp4 };
    }));

    let confirmarPreparacion!: (revalidar?: () => Promise<boolean>) => void;
    let decidirDespacho!: (ejecutar: boolean) => void;
    const preparado = new Promise<(() => Promise<boolean>) | undefined>(resolver => { confirmarPreparacion = resolver; });
    const despacho = new Promise<boolean>(resolver => { decidirDespacho = resolver; });
    let recorrido: Promise<ResultadoPilotoDocker | undefined> | undefined;
    let acreditaciones = 0;

    try {
      return await ejecutarRunnerSeguridad({
        revision, autorizaciones: reservas.map(({ autorizacion }) => autorizacion),
        async acreditarHistorico(archivos) {
          if (!isDeepStrictEqual(archivos, inventarioHistoricoSeguridad)) return false;
          recorrido ??= ejecutarDesdeWsl(historico.ruta, registro, opcionHistoricoSeguridad, async revalidar => {
            confirmarPreparacion(revalidar);
            return despacho;
          }, historico.documento).catch(() => undefined).finally(() => confirmarPreparacion());
          const revalidar = await preparado;
          return !!revalidar && ++acreditaciones <= 2 && (acreditaciones === 1 || await revalidar());
        },
        async ejecutarReservado(autorizacion) {
          const reserva = reservas.find(({ autorizacion: candidata }) => isDeepStrictEqual(candidata, autorizacion));
          if (!reserva || acreditaciones !== 1) return { codigoSalida: 1, cierre: 'retenida' };
          const seleccion = autorizacion.seleccion;
          try {
            const resultado = await ejecutarDesdeWsl(reserva.ruta, registro, reserva.opcion, undefined, reserva.documento);
            const codigoSalida = resultado.admitida ? resultado.bootstrap?.codigoSalida ?? 1 : 1;
            const cierre = resultado.cierre?.estado ?? 'retenida';
            const resultados = resultado.bootstrap?.resultados;
            console.log(JSON.stringify({ seleccion, modo: 'test', codigoSalida, cierre, resultados, etapa: resultado.etapa }));
            return { codigoSalida, cierre, resultados };
          } catch (error) {
            const detalle = error instanceof SeguridadSinCierre
              ? { retencion: error.retencion, resultadosSinCierre: error.resultados, diagnostico: error.diagnostico } : {};
            console.error(JSON.stringify({ seleccion, modo: 'test', codigoSalida: 1, cierre: 'incierto', ...detalle }));
            return { codigoSalida: 1, cierre: 'retenida' };
          }
        },
        async ejecutarHistorico(argumentos) {
          if (acreditaciones !== 2 || !isDeepStrictEqual(argumentos, argumentosHistoricosSeguridad())) {
            return { codigoSalida: 1, cierre: 'incierto' };
          }
          decidirDespacho(true);
          const resultado = await recorrido;
          const codigoSalida = resultado?.admitida ? resultado.bootstrap?.codigoSalida ?? 1 : 1;
          const cierre = resultado?.cierre?.estado === 'liberada' ? 'confirmado' : 'incierto';
          console.log(JSON.stringify({ seleccion: autoridadHistorica.seleccion, modo: 'test', codigoSalida, cierre,
            archivos: inventarioHistoricoSeguridad.length, etapa: resultado?.etapa }));
          return { codigoSalida, cierre };
        },
      });
    } finally {
      decidirDespacho(false);
      await recorrido;
    }
  } catch {
    return false;
  }
}
