import { randomUUID } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
import { crearSupervisorCierre } from './cierre-reserva';
import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
import { inspeccionarDockerHost, type PuertosInspeccionDockerHost } from './inspeccion-docker-host';
import { crearPreflightPilotoDocker, type PuertosPreflightPilotoDocker } from './preflight-piloto-docker';
import { crearRegistroPersistente } from './registro-persistente';
import { crearProyectoComposePiloto } from './transporte-comandos-docker';
import { escribirPiloto, mensajesPiloto, objeto } from './control-piloto-docker';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { SesionControlVerificable } from './sesion-control';
import {
  ejecutarPilotoDocker, type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
} from './supervisor-piloto-docker';

export const seleccionPilotoDocker = Object.freeze({
  archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
  caso: 'devuelve variedades distintas con descripción',
} as const);

type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
  Pick<PuertosPreflightPilotoDocker, 'abrirSonda'>;

export async function conectarCanalControlPiloto(proceso: Pick<ChildProcessWithoutNullStreams, 'stdin' | 'stdout' | 'stderr'> & {
  once(evento: 'error', listener: (error: Error) => void): void;
  once(evento: 'close', listener: (codigo: number | null, senal: NodeJS.Signals | null) => void): void;
}): Promise<
  Pick<ControlPiloto, 'abrirSonda' | 'conectarControl'> & { cerrarCanal(): Promise<void> }
> {
  const perder = new AbortController();
  const fallo = () => new Error('El canal del control piloto no pudo confirmarse.');
  let turno = Promise.resolve();
  let id = 0;
  let finalizando = false;
  let cierre: Promise<void> | undefined;
  let responder: ((valor: unknown) => void) | undefined;
  const terminado = new Promise<boolean>(resolver => {
    proceso.once('error', () => { perder.abort(); resolver(false); });
    proceso.once('close', (codigo, senal) => {
      if (!finalizando || codigo !== 0 || senal !== null) perder.abort();
      resolver(codigo === 0 && senal === null);
    });
  });
  proceso.stdin.on('error', () => perder.abort());
  proceso.stderr.resume();
  void (async () => {
    for await (const respuesta of mensajesPiloto(proceso.stdout)) {
      if (!responder) throw fallo();
      const resolver = responder;
      responder = undefined;
      resolver(respuesta);
    }
    if (!finalizando) perder.abort();
  })().catch(() => perder.abort());

  function pedir(tipo: string, datos: object = {}) {
    const promesa = turno.then(async () => {
      if (perder.signal.aborted || finalizando) throw fallo();
      const correlacion = ++id;
      const espera = new Promise<unknown>(resolver => { responder = resolver; });
      const vencimiento = AbortSignal.timeout(15_000);
      const interrupcion = AbortSignal.any([perder.signal, vencimiento]);
      const interrumpir = () => responder?.(undefined);
      interrupcion.addEventListener('abort', interrumpir, { once: true });
      try {
        const recibida = await Promise.race([
          escribirPiloto(proceso.stdin, { ...datos, id: correlacion, tipo }).then(() => espera),
          espera,
        ]);
        if (interrupcion.aborted || !objeto(recibida) || recibida.id !== correlacion ||
          recibida.ok !== true || !objeto(recibida.resultado)) throw fallo();
        return recibida.resultado;
      } catch {
        perder.abort();
        proceso.stdin.destroy();
        throw fallo();
      } finally {
        responder = undefined;
        interrupcion.removeEventListener('abort', interrumpir);
      }
    });
    turno = promesa.then(() => undefined, () => undefined);
    return promesa;
  }

  function cerrarCanal() {
    cierre ??= (async () => {
      finalizando = true;
      proceso.stdin.end();
      const plazo = AbortSignal.timeout(10_000);
      const confirmacion = await Promise.race([terminado, new Promise<boolean>(resolve => {
        plazo.addEventListener('abort', () => resolve(false), { once: true });
      })]);
      if (!confirmacion || perder.signal.aborted) { perder.abort(); throw fallo(); }
    })();
    return cierre;
  }

  if ((await pedir('inicio')).listo !== true) { proceso.stdin.destroy(); throw fallo(); }
  return {
    cerrarCanal,
    async abrirSonda({ inventario }) {
      const resultado = await pedir('sonda', { inventario });
      const { observada, catalogo } = resultado;
      if (!objeto(observada) || typeof observada.direccion !== 'string' ||
        typeof observada.puerto !== 'number' || typeof observada.base !== 'string' ||
        observada.soloLectura !== true || !objeto(catalogo) ||
        catalogo.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
      const evidencia = { direccion: observada.direccion, puerto: observada.puerto, base: observada.base, soloLectura: true };
      return {
        async observarSesion() { return evidencia; },
        async leerCatalogo() { return { esquemaVerificado: true, catalogoVacio: true }; },
        // Una respuesta positiva de la sonda solo se emite tras confirmar su cierre.
        async cerrar() { return 'confirmado'; },
      };
    },
    async conectarControl(_perfil, inventario): Promise<SesionControlVerificable> {
      const apertura = await pedir('abrir', { inventario });
      const backend = apertura.backend;
      if (apertura.valido !== true || !objeto(backend) || typeof backend.pid !== 'number' ||
        !Number.isSafeInteger(backend.pid) || backend.pid <= 0 || typeof backend.inicio !== 'string') throw fallo();
      const identidad = { pid: backend.pid, inicio: backend.inicio };
      let vigilancia: ReturnType<typeof setInterval> | undefined;
      let comprobando = false;
      let cierreSesion: Promise<void> | undefined;
      const detener = () => { clearInterval(vigilancia); vigilancia = undefined; };
      perder.signal.addEventListener('abort', detener, { once: true });
      async function verificarBloqueo() {
        if ((await pedir('vigilar')).vigente !== true) { perder.abort(); throw fallo(); }
      }
      return {
        perdida: perder.signal,
        identidadBackend: () => perder.signal.aborted ? undefined : identidad,
        async validarDestino(destino) {
          return !perder.signal.aborted && destino.instancia === inventario.destino?.instancia &&
            destino.base === inventario.destino.base;
        },
        async intentarBloqueo(clave) {
          if (clave[0] !== 0x454245 || clave[1] !== 1 || vigilancia) return false;
          if ((await pedir('bloquear')).propio !== true) return false;
          vigilancia = setInterval(() => {
            if (comprobando) return;
            comprobando = true;
            void verificarBloqueo().catch(() => perder.abort()).finally(() => { comprobando = false; });
          }, 1000);
          vigilancia.unref();
          return true;
        },
        verificarBloqueo,
        async liberarBloqueo() {
          detener();
          if ((await pedir('liberar')).liberado !== true) throw fallo();
        },
        cerrar() {
          detener();
          cierreSesion ??= (async () => {
            if ((await pedir('cerrar')).cerrado !== true) throw fallo();
            await cerrarCanal();
          })();
          return cierreSesion;
        },
      };
    },
  };
}

export interface PuertosEntradaPilotoDocker {
  autorizarDaemon(contexto: string, daemonId: string): Promise<boolean>;
  // El host liga el canal y sus observaciones a los recursos que acaba de crear.
  conectarProyecto(
    proyecto: string,
    creado: Pick<Awaited<ReturnType<typeof crearProyectoComposePiloto>>, 'recursos' | 'passwordTesting'>,
    seleccion: typeof seleccionPilotoDocker,
  ): Promise<{
    readonly solicitud: SolicitudPilotoDocker;
    readonly inspeccion: PuertosInspeccionDockerHost;
    readonly control: Pick<ControlPiloto, 'participante' | 'recorrido' | 'drenaje'>;
  }>;
}

export async function ejecutarEntradaPilotoDocker(
  rutas: {
    readonly checkout: string; readonly directorioProyecto: string; readonly directorioRegistro: string;
    readonly contexto: string; readonly daemonId: string;
  },
  puertos: PuertosEntradaPilotoDocker,
): Promise<ResultadoPilotoDocker> {
  const seleccion = seleccionPilotoDocker;
  const { checkout, directorioProyecto, directorioRegistro } = rutas;
  const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado de catalogo-variedades.');
  async function exigirAutoridad() {
    if (await puertos.autorizarDaemon(rutas.contexto, rutas.daemonId).catch(() => false) !== true) {
      throw new Error('Falta acreditar la autoridad Docker del piloto.');
    }
  }
  await exigirAutoridad();

  const proyecto = `piloto-${randomUUID()}`;
  const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(directorioRegistro), randomUUID);
  const creado = await crearProyectoComposePiloto({ proyecto, checkout, contexto: rutas.contexto, daemonId: rutas.daemonId });
  const { control: idControl, contenedor, red, volumen } = creado.recursos;
  const { solicitud, inspeccion, control } =
    await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
      throw new Error('No se pudo acreditar el aprovisionamiento del proyecto piloto.');
    });
  if (solicitud.perfil.proyecto !== proyecto || solicitud.perfil.daemon !== rutas.daemonId ||
    solicitud.perfil.contenedor !== contenedor || solicitud.perfil.red !== red || solicitud.perfil.volumen !== volumen ||
    solicitud.perfil.miembros.length !== 2 || !solicitud.perfil.miembros.includes(solicitud.perfil.contenedor) ||
    idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
    solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
    solicitud.solicitud.capacidades.length !== 1 || solicitud.solicitud.capacidades[0] !== 'leer') {
    throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
  }

  await exigirAutoridad();
  const canal = await conectarCanalControlPiloto(await creado.iniciarControl());
  let resultado: ResultadoPilotoDocker;
  try {
    resultado = await ejecutarPilotoDocker(solicitud, {
      inspeccionar: perfil => inspeccionarDockerHost(perfil, idControl, inspeccion),
      preflight: (perfil, ejecucion, inventario) => crearPreflightPilotoDocker(directorioRegistro, {
        observarCustodia: crearCustodiaRegistroHostLinux({
          directorio: directorioRegistro, checkout, directorioProyecto, inventario,
        }, inspeccion.docker),
        abrirSonda: canal.abrirSonda,
      })(perfil, ejecucion, inventario),
      registro,
      cierre: crearSupervisorCierre(registro),
      conectarControl: canal.conectarControl,
      participante: control.participante,
      recorrido: control.recorrido,
      drenaje: control.drenaje,
    });
  } catch (error: unknown) {
    await canal.cerrarCanal().catch(() => undefined);
    throw error;
  }
  await canal.cerrarCanal();
  if (await creado.confirmarControlCerrado() !== true) {
    throw new Error('El cierre del contenedor de control no pudo confirmarse.');
  }
  if (resultado.admitida && resultado.bootstrap?.codigoSalida === 0 && resultado.cierre?.estado === 'liberada') {
    await exigirAutoridad();
    if (await creado.descartarPropio(resultado.cierre).catch(() => 'incierto') !== 'confirmado') {
      throw new Error('El descarte del proyecto piloto no pudo confirmarse.');
    }
  }
  return resultado;
}
