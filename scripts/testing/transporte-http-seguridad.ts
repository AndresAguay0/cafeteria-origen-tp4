import type { IncomingMessage, RequestListener, Server, ServerResponse } from 'node:http';
import type supertest from 'supertest';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
import { diagnosticoReservaTp4, vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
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
  atender(peticion: Peticion, registrarTrabajo: (trabajo: Promise<unknown>) => void, cuerpoGraphqlEsperado?: object): Promise<void>;
}

export interface CasoTransporteHttp<Cliente> extends HttpCasoSeguridad {
  readonly cliente: Cliente;
  cerrarListener(): Promise<ConfirmacionCierre>;
}

export interface PuertosSupertestSeguridad {
  readonly almacenSesiones: ReadonlyMap<string, Sesion>;
  crearServidor(atender: RequestListener): Server;
  crearAgente(destino: Server | string): ReturnType<typeof supertest.agent>;
  atender(req: IncomingMessage, res: ServerResponse, registrarTrabajo: (trabajo: Promise<unknown>) => void): Promise<void>;
}

export async function abrirCasoSupertestSeguridad(
  identidad: IdentidadCasoHttp,
  vigencia: AbortSignal,
  puertos: PuertosSupertestSeguridad,
  limpiarDependencias: () => Promise<void>,
): Promise<CasoTransporteHttp<ReturnType<typeof supertest.agent>> | undefined> {
  const perdidaListener = new AbortController();
  return abrirCasoTransporteHttpSeguridad<{ req: IncomingMessage; res: ServerResponse }, ReturnType<typeof supertest.agent>>(
    identidad, AbortSignal.any([vigencia, perdidaListener.signal]), {
      almacenSesiones: puertos.almacenSesiones,
      crearCliente: origen => puertos.crearAgente(origen.origin),
      atender: ({ req, res }, registrarTrabajo) => puertos.atender(req, res, registrarTrabajo),
      escuchar: crearEscuchaHttpSeguridad(puertos.crearServidor.bind(puertos), () => perdidaListener.abort()),
    }, limpiarDependencias,
  );
}

export function crearEscuchaHttpSeguridad(
  crearServidor: PuertosSupertestSeguridad['crearServidor'], perderListener: () => void,
): PuertosTransporteHttpSeguridad<{ req: IncomingMessage; res: ServerResponse }, unknown>['escuchar'] {
  return async ({ host, puerto }, atender) => {
    const servidor = crearServidor((req, res) => {
      void atender({ req, res }).catch(() => { res.destroy(); });
    });
    servidor.on('error', perderListener);

    function cerrar(): Promise<ConfirmacionCierre> {
      return new Promise(resolve => {
        servidor.close(error => {
          if (!error) servidor.removeListener('error', perderListener);
          resolve(error ? 'incierto' : 'confirmado');
        });
      });
    }

    try {
      await new Promise<void>((resolve, reject) => {
        function terminar(error?: Error) {
          servidor.removeListener('listening', escuchando);
          servidor.removeListener('error', terminar);
          servidor.removeListener('close', cierreTemprano);
          if (error) reject(error);
          else resolve();
        }
        const escuchando = () => terminar();
        const cierreTemprano = () => terminar(new Error('El listener HTTP se cerró durante la apertura.'));
        servidor.once('listening', escuchando);
        servidor.once('error', terminar);
        servidor.once('close', cierreTemprano);
        try { servidor.listen(puerto, host); }
        catch { cierreTemprano(); }
      });
      const direccion = servidor.address();
      if (!direccion || typeof direccion === 'string' || direccion.address !== host || direccion.port <= 0) {
        throw new Error('El listener HTTP no confirmó su dirección privada.');
      }
      return { origen: new URL(`http://${host}:${direccion.port}`), cerrar };
    } catch (original) {
      try {
        if (servidor.listening && await cerrar() !== 'confirmado') {
          throw new Error('No se confirmó el cierre del listener HTTP.');
        }
      } catch (errorCierre) {
        throw new AggregateError([original, errorCierre], 'Fallaron la apertura del listener y su cierre.');
      }
      servidor.removeListener('error', perderListener);
      throw original;
    }
  };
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
    let trabajoRegistrado = false;
    // Registrar la solicitud antes de entrar al handler, incluso si este retorna enseguida.
    const solicitud = vigenciaHttpReservada.run(vigencia, () => Promise.resolve().then(async () => {
      try {
        vigencia.throwIfAborted();
        await puertos.atender(peticion, trabajo => {
          if (!registroAbierto) trabajoIncierto = true;
          trabajoRegistrado = true;
          const observado = trabajo.then(() => undefined, () => { trabajoIncierto = true; });
          trabajos.add(observado);
          void observado.then(() => trabajos.delete(observado));
        });
      } catch (error) {
        // Una respuesta perdida puede dejar trabajo observable por separado.
        if (!trabajoRegistrado) trabajoIncierto = true;
        throw error;
      } finally {
        registroAbierto = false;
      }
    }));
    solicitudes.add(solicitud);
    try { await solicitud; }
    finally { solicitudes.delete(solicitud); }
  }

  const diagnostico = diagnosticoReservaTp4.getStore();
  const listener = await puertos.escuchar({ host: '127.0.0.1', puerto: 0 },
    diagnostico ? peticion => diagnosticoReservaTp4.run(diagnostico, atender, peticion) : atender);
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
