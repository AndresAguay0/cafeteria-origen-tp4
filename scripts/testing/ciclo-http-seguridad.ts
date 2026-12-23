import { AsyncLocalStorage } from 'node:async_hooks';
import type { Sesion } from '../../src/tipos';
import type { HttpCasoSeguridad, PuertosAdmisionSeguridad } from './admision-seguridad';

interface VinculoHttpCaso {
  comprobarVigencia(): void;
  drenar(limpiarDependencias: boolean): Promise<void>;
  terminar(): void;
}

type VincularCaso = (
  username: string, sesiones: ReadonlyMap<string, Sesion>, tieneProveedorReservado: boolean,
) => VinculoHttpCaso;

const vincularCasoActivo = new AsyncLocalStorage<VincularCaso>();
// La identidad del puerto solo se reclama una vez, incluso entre admisiones concurrentes.
const puertosAsignados = new WeakSet<HttpCasoSeguridad>();

export function vincularHttpCasoSeguridad(
  username: string, sesiones: ReadonlyMap<string, Sesion>, tieneProveedorReservado: boolean,
): VinculoHttpCaso | undefined {
  return vincularCasoActivo.getStore()?.(username, sesiones, tieneProveedorReservado);
}

async function confirmarDrenaje(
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
): Promise<T> {
  const ambito = new AbortController();
  const vigencia = AbortSignal.any([vigenciaAdmision, ambito.signal]);
  const casosActivos = new Set<string>();
  let fallo = false;

  const vincular: VincularCaso = (username, sesiones, tieneProveedorReservado) => {
    const rechazo = new Error('No se acreditó el puerto HTTP y su almacén de sesiones para el caso reservado.');
    try {
      vigencia.throwIfAborted();
      if (!tieneProveedorReservado || casosActivos.has(username)) throw rechazo;
      const puerto = abrirCasoHttp?.(username);
      if (!puerto || puertosAsignados.has(puerto)) throw rechazo;
      puertosAsignados.add(puerto);
      if (puerto.almacenSesiones !== sesiones) throw rechazo;
      const cerrarAdmision = puerto.cerrarAdmision.bind(puerto);
      const confirmarSolicitudes = puerto.confirmarFinSolicitudes.bind(puerto);
      const confirmarTrabajo = puerto.confirmarFinTrabajoAsociado.bind(puerto);
      const limpiar = puerto.limpiarDependencias.bind(puerto);
      vigencia.throwIfAborted();
      casosActivos.add(username);

      return {
        comprobarVigencia() {
          if (vigencia.aborted) throw rechazo;
        },
        async drenar(limpiarDependencias) {
          try {
            await cerrarAdmision();
            await confirmarDrenaje(vigencia, confirmarSolicitudes, confirmarTrabajo);
          } catch {
            fallo = true;
            throw new Error('No se pudo confirmar el drenaje HTTP del caso.');
          }
          if (!limpiarDependencias) return;
          try {
            vigencia.throwIfAborted();
            await limpiar();
            vigencia.throwIfAborted();
          } catch {
            fallo = true;
            throw new Error('Falló la limpieza de dependencias del caso HTTP.');
          }
        },
        terminar() { casosActivos.delete(username); },
      };
    } catch {
      fallo = true;
      throw rechazo;
    }
  };

  try {
    const resultado = await vincularCasoActivo.run(vincular, cargarSuite);
    if (fallo || casosActivos.size || vigencia.aborted) throw new Error('El ciclo HTTP reservado no quedó acreditado.');
    return resultado;
  } finally {
    ambito.abort();
  }
}
