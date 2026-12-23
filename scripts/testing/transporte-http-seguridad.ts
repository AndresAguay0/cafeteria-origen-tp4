import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
import { vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
import type { Sesion } from '../../src/tipos';
import type { HttpCasoSeguridad } from './admision-seguridad';
import type { ConfirmacionCierre } from './cierre-reserva';

export type IdentidadCasoHttp =
  | { readonly tipo: 'usuario-exclusivo'; readonly username: string }
  | { readonly tipo: 'sesion-sintetica'; readonly sid: string }
  | { readonly tipo: 'anonimo' };

export interface PuertosTransporteHttpSeguridad<Peticion, Cliente> {
  readonly almacenSesiones: ReadonlyMap<string, Sesion>;
  escuchar(
    direccion: { readonly host: '127.0.0.1'; readonly puerto: 0 },
    atender: (peticion: Peticion) => Promise<void>,
  ): Promise<{ readonly origen: URL; cerrar(): Promise<ConfirmacionCierre> }>;
  crearCliente(origen: URL): Cliente;
  // La promesa termina con el handler. Este registra antes de salir todo trabajo asociado que pueda continuar.
  atender(peticion: Peticion, registrarTrabajo: (trabajo: Promise<unknown>) => void): Promise<void>;
}

export interface CasoTransporteHttp<Cliente> extends HttpCasoSeguridad {
  readonly cliente: Cliente;
  cerrarListener(): Promise<ConfirmacionCierre>;
}

export async function abrirCasoTransporteHttpSeguridad<Peticion, Cliente>(
  identidad: IdentidadCasoHttp,
  vigenciaReserva: AbortSignal,
  puertos: PuertosTransporteHttpSeguridad<Peticion, Cliente>,
  limpiarDependencias: () => Promise<void>,
): Promise<CasoTransporteHttp<Cliente> | undefined> {
  const { almacenSesiones } = puertos;
  const ambito = new AbortController();
  const vigenciaActual = vigenciaHttpReservada.getStore();
  const vigencia = AbortSignal.any([vigenciaReserva, ambito.signal, ...(vigenciaActual ? [vigenciaActual] : [])]);
  const solicitudes = new Set<Promise<void>>();
  const trabajos = new Set<Promise<void>>();
  let admisionAbierta = false;
  let trabajoIncierto = false;
  let cierre: Promise<ConfirmacionCierre> | undefined;

  if (vigencia.aborted || (identidad.tipo === 'usuario-exclusivo' && !identificadorExplicito(identidad.username))) return;
  const sesionPropia = identidad.tipo === 'sesion-sintetica' ? almacenSesiones.get(identidad.sid) : undefined;
  if (identidad.tipo === 'sesion-sintetica' && !sesionPropia) return;

  async function atender(peticion: Peticion): Promise<void> {
    if (!admisionAbierta || vigencia.aborted) throw new Error('La admisión HTTP del caso está cerrada.');
    let registroAbierto = true;
    // Registrar la solicitud antes de entrar al handler, incluso si este retorna enseguida.
    const solicitud = vigenciaHttpReservada.run(vigencia, () => Promise.resolve().then(async () => {
      try {
        vigencia.throwIfAborted();
        await puertos.atender(peticion, trabajo => {
          if (!registroAbierto) trabajoIncierto = true;
          const observado = trabajo.then(() => undefined, () => { trabajoIncierto = true; });
          trabajos.add(observado);
          void observado.then(() => trabajos.delete(observado));
        });
      } finally {
        registroAbierto = false;
      }
    }));
    solicitudes.add(solicitud);
    try { await solicitud; }
    finally { solicitudes.delete(solicitud); }
  }

  const listener = await puertos.escuchar({ host: '127.0.0.1', puerto: 0 }, atender);
  function cerrarAdmision(): void {
    admisionAbierta = false;
  }
  function cerrarListener(): Promise<ConfirmacionCierre> {
    cerrarAdmision();
    cierre ??= Promise.resolve().then(() => listener.cerrar());
    return cierre;
  }
  async function confirmarFinSolicitudes(): Promise<ConfirmacionCierre> {
    if (admisionAbierta || vigencia.aborted) return 'incierto';
    await Promise.allSettled(solicitudes);
    return vigencia.aborted ? 'incierto' : 'confirmado';
  }

  const { origen } = listener;
  try {
    if (vigencia.aborted || origen.protocol !== 'http:' || origen.hostname !== '127.0.0.1' ||
        !origen.port || Number(origen.port) <= 0 || origen.username || origen.password ||
        origen.pathname !== '/' || origen.search || origen.hash ||
        (identidad.tipo === 'sesion-sintetica' && almacenSesiones.get(identidad.sid) !== sesionPropia)) {
      throw new Error('No se acreditó la escucha HTTP privada del caso.');
    }
    const cliente = puertos.crearCliente(origen);
    vigencia.throwIfAborted();
    admisionAbierta = true;
    return {
      almacenSesiones, cliente, cerrarAdmision, cerrarListener, confirmarFinSolicitudes, limpiarDependencias,
      vincularVigencia(vigenciaCaso) {
        const revocar = () => {
          cerrarAdmision();
          ambito.abort(vigenciaCaso.reason);
        };
        if (vigenciaCaso.aborted) revocar();
        else vigenciaCaso.addEventListener('abort', revocar, { once: true });
      },
      async confirmarFinTrabajoAsociado() {
        if (await confirmarFinSolicitudes() !== 'confirmado') return 'incierto';
        await Promise.all(trabajos);
        return vigencia.aborted || trabajoIncierto ? 'incierto' : 'confirmado';
      },
    };
  } catch (original) {
    try {
      if (await cerrarListener() !== 'confirmado') throw new Error('No se confirmó el cierre del listener HTTP.');
    } catch (cierreIncierto) {
      throw new AggregateError([original, cierreIncierto], 'Fallaron la apertura HTTP y su cierre.');
    }
    throw original;
  }
}
