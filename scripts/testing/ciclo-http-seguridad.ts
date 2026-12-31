import { AsyncLocalStorage } from 'node:async_hooks';
import { vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
import type { Sesion } from '../../src/tipos';
import type { HttpCasoSeguridad, PuertosAdmisionSeguridad } from './admision-seguridad';
import type { ControlArchivosTp4, RespuestaImagenTp4 } from './confinamiento-imagenes-tp4';

interface VinculoHttpCaso {
  ejecutar(caso: () => Promise<void>): Promise<void>;
  comprobarVigencia(): void;
  drenar(limpiarDependencias: boolean): Promise<void>;
  registrarFallo(): void;
  terminar(): void;
}

interface ReservaCaso {
  readonly perdida?: AbortSignal;
  alRevocar(): void;
}

type VincularCaso = (
  username: string, sesiones: ReadonlyMap<string, Sesion>, reserva?: ReservaCaso,
) => VinculoHttpCaso;

const vincularCasoActivo = new AsyncLocalStorage<VincularCaso>();
const archivosCasoActivo = new AsyncLocalStorage<NonNullable<ReturnType<ControlArchivosTp4['vincular']>>>();
// La identidad del puerto solo se reclama una vez, incluso entre admisiones concurrentes.
const puertosAsignados = new WeakSet<HttpCasoSeguridad>();

export function vincularHttpCasoSeguridad(
  username: string, sesiones: ReadonlyMap<string, Sesion>, reserva?: ReservaCaso,
): VinculoHttpCaso | undefined {
  return vincularCasoActivo.getStore()?.(username, sesiones, reserva);
}

function exigirArchivosCaso() {
  const archivos = archivosCasoActivo.getStore();
  if (!archivos) throw new Error('Falta el árbol acreditado para el caso de imágenes TP4.');
  return archivos;
}

export async function observarIntentoImagenTp4<T extends RespuestaImagenTp4>(enviar: () => Promise<T>) {
  return exigirArchivosCaso().observar(enviar);
}

export function inventariarImagenesTp4() {
  return exigirArchivosCaso().inventariar();
}

export async function confirmarDrenaje(
  vigencia: AbortSignal,
  confirmarSolicitudes: HttpCasoSeguridad['confirmarFinSolicitudes'],
  confirmarTrabajo: HttpCasoSeguridad['confirmarFinTrabajoAsociado'],
): Promise<void> {
  const error = new Error('No se pudo confirmar el drenaje HTTP del caso.');
  let cancelar!: () => void;
  const cancelacion = new Promise<never>((_, rechazar) => { cancelar = () => rechazar(error); });
  async function confirmar(observar: typeof confirmarSolicitudes) {
    if (await observar() !== 'confirmado') throw error;
  }

  vigencia.throwIfAborted();
  vigencia.addEventListener('abort', cancelar, { once: true });
  try {
    await Promise.race([cancelacion, Promise.all([confirmar(confirmarSolicitudes), confirmar(confirmarTrabajo)])]);
    vigencia.throwIfAborted();
  } finally {
    vigencia.removeEventListener('abort', cancelar);
  }
}

export async function conCicloHttpSeguridad<T>(
  abrirCasoHttp: PuertosAdmisionSeguridad['abrirCasoHttp'],
  vigenciaAdmision: AbortSignal,
  cargarSuite: () => Promise<T>,
  archivos?: ControlArchivosTp4,
  falloDrenaje?: () => void,
): Promise<T> {
  const ambito = new AbortController();
  const vigencia = AbortSignal.any([vigenciaAdmision, ambito.signal]);
  const casosActivos = new Set<string>();
  let fallo = false;

  const vincular: VincularCaso = (username, sesiones, reserva) => {
    const rechazo = new Error('No se acreditó el puerto HTTP y su almacén de sesiones para el caso reservado.');
    try {
      vigencia.throwIfAborted();
      if (fallo || !reserva || casosActivos.has(username)) throw rechazo;
      const finCaso = new AbortController();
      const ambitoActual = vigenciaHttpReservada.getStore() ?? vigencia;
      const perdidaCaso = AbortSignal.any([ambitoActual, finCaso.signal, ...(reserva.perdida ? [reserva.perdida] : [])]);
      perdidaCaso.throwIfAborted();
      const puerto = abrirCasoHttp?.(username);
      if (!puerto || puertosAsignados.has(puerto)) throw rechazo;
      puertosAsignados.add(puerto);
      if (puerto.almacenSesiones !== sesiones) throw rechazo;
      puerto.vincularVigencia?.(perdidaCaso);
      const cerrarPuerto = puerto.cerrarAdmision.bind(puerto);
      const confirmarSolicitudes = puerto.confirmarFinSolicitudes.bind(puerto);
      const confirmarTrabajo = puerto.confirmarFinTrabajoAsociado.bind(puerto);
      const limpiar = puerto.limpiarDependencias.bind(puerto);
      let cierreIntentado = false;
      let errorCierre: Error | undefined;
      const cerrarAdmision = () => {
        if (cierreIntentado) return;
        cierreIntentado = true;
        try {
          cerrarPuerto();
        } catch (causa) {
          errorCierre = new Error('Falló el cierre de admisión HTTP del caso.', { cause: causa });
        }
      };
      const alRevocar = () => vigenciaHttpReservada.run(perdidaCaso, () => {
        fallo = true;
        cerrarAdmision();
        reserva.alRevocar();
      });
      if (perdidaCaso.aborted) {
        alRevocar();
        throw rechazo;
      }
      const archivosCaso = archivos?.vincular(perdidaCaso);
      perdidaCaso.addEventListener('abort', alRevocar, { once: true });
      casosActivos.add(username);

      return {
        ejecutar(caso) {
          return vigenciaHttpReservada.run(perdidaCaso, () =>
            archivosCaso ? archivosCasoActivo.run(archivosCaso, caso) : caso());
        },
        comprobarVigencia() {
          if (perdidaCaso.aborted) throw rechazo;
        },
        async drenar(limpiarDependencias) {
          cerrarAdmision();
          if (errorCierre) {
            fallo = true;
            falloDrenaje?.();
            throw errorCierre;
          }
          try {
            await confirmarDrenaje(perdidaCaso, confirmarSolicitudes, confirmarTrabajo);
          } catch (causa) {
            fallo = true;
            falloDrenaje?.();
            throw new Error('No se pudo confirmar el drenaje HTTP del caso.', { cause: causa });
          }
          archivosCaso?.limpiar();
          if (!limpiarDependencias) return;
          perdidaCaso.throwIfAborted();
          await limpiar();
          perdidaCaso.throwIfAborted();
        },
        registrarFallo() { fallo = true; },
        terminar() {
          perdidaCaso.removeEventListener('abort', alRevocar);
          finCaso.abort();
          casosActivos.delete(username);
        },
      };
    } catch {
      fallo = true;
      throw rechazo;
    }
  };

  try {
    const resultado = await vigenciaHttpReservada.run(vigencia, () => vincularCasoActivo.run(vincular, cargarSuite));
    if (fallo || casosActivos.size || vigencia.aborted) throw new Error('El ciclo HTTP reservado no quedó acreditado.');
    return resultado;
  } finally {
    ambito.abort();
  }
}
