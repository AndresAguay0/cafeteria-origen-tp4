import { randomUUID } from 'node:crypto';
import { lstat, open, realpath, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { release } from 'node:os';
import { getuid, platform } from 'node:process';
import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
import { crearSupervisorCierre } from './cierre-reserva';
import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
import { formatosInspeccionDocker, inspeccionarDockerHost, type PuertosInspeccionDockerHost } from './inspeccion-docker-host';
import { crearPreflightPilotoDocker, type PuertosPreflightPilotoDocker } from './preflight-piloto-docker';
import { crearRegistroPersistente } from './registro-persistente';
import { BloqueoOperativoFalla30, crearProyectoComposePiloto, crearTransporteComandosDocker, formatoEndpointContexto } from './transporte-comandos-docker';
import { escribirPiloto, mensajesPiloto, objeto } from './control-piloto-docker';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { SesionControlVerificable } from './sesion-control';
import { coincideParticipante, coincidePlanSeguridadAutorizado, copiarPlanParticipante, type IdentidadProceso } from './bootstrap-reserva';
import {
  archivoRecorridoSeguridadE, capacidadesRecorridoSeguridadE, copiarResultadosAprobados, copiarResultadosSeguridad,
  inventarioSeguridadDocker,
  leerAutorizacionRecorridoSeguridadE, leerConstanciaFalla30, type AutorizacionRecorridoSeguridadE, type ResultadoCasoSeguridad,
} from './admision-seguridad';
import type { MarcaPersistente } from './cierre-reserva';
import { archivoFalla30, inventarioFalla30, leerRetencionFalla30 } from './registro-falla-30';
import { setTimeout as esperar } from 'node:timers/promises';
import {
  ejecutarPilotoDocker, seleccionPilotoDocker, seleccionPedidosDocker, resolverSeleccionPiloto, opcionPedidosDocker,
  capacidadesSeleccionPiloto, coincideSeleccionPiloto,
  type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
} from './supervisor-piloto-docker';

export { seleccionPilotoDocker };

type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
  Pick<PuertosPreflightPilotoDocker, 'abrirSonda'>;

const opcionSeguridadE = '--seguridad-e';
const opcionFalla30 = '--falla-30';
const seleccionPilotoE = Object.freeze({ archivo: archivoRecorridoSeguridadE, caso: 'Recorrido controlado de seguridad de E' });
const seleccionPilotoFalla30 = Object.freeze({ archivo: archivoFalla30, caso: 'Verificación de autorización de campos' });
type SeleccionEntradaPiloto = ReturnType<typeof resolverSeleccionPiloto> | typeof seleccionPilotoE | typeof seleccionPilotoFalla30;

class Falla30SinCierre extends Error {
  constructor(
    readonly retencion?: ReturnType<typeof leerRetencionFalla30>,
    readonly resultados?: readonly ResultadoCasoSeguridad[],
  ) {
    super(retencion ? 'Cierre de falla 30 retenido (' + retencion + ').' : 'Falla 30 terminó sin cierre acreditado.');
  }
}

export async function conectarCanalControlPiloto(proceso: Pick<ChildProcessWithoutNullStreams, 'stdin' | 'stdout' | 'stderr'> & {
  once(evento: 'error', listener: (error: Error) => void): void;
  once(evento: 'close', listener: (codigo: number | null, senal: NodeJS.Signals | null) => void): void;
  unref?(): void;
}, confirmarCierre?: () => Promise<boolean>, comprobarAutoridad?: () => Promise<void>,
comprobarMarca?: (marca: MarcaPersistente) => Promise<boolean>,
planSeguridadAutorizado?: SolicitudPilotoDocker['solicitud']): Promise<
  ControlPiloto & { cerrarCanal(): Promise<void>; resolverDbTest(): Promise<readonly string[]> }
> {
  const perder = new AbortController();
  const fallo = () => new Error('El canal del control piloto no pudo confirmarse.');
  let turno = Promise.resolve();
  let id = 0;
  let finalizando = false;
  let cierre: Promise<void> | undefined;
  let responder: ((valor: unknown) => void) | undefined;
  let participante: IdentidadProceso | undefined;
  let marcaConCustodia: MarcaPersistente | undefined;
  const planSeguridad = planSeguridadAutorizado && copiarPlanParticipante(planSeguridadAutorizado);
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
      if (tipo !== 'cerrar' && tipo !== 'salir') {
        try {
          await comprobarAutoridad?.();
          if (marcaConCustodia && await comprobarMarca?.(marcaConCustodia) !== true) throw fallo();
        } catch { perder.abort(); proceso.stdin.destroy(); throw fallo(); }
      }
      if (tipo === 'salir') finalizando = true;
      const correlacion = ++id;
      const espera = new Promise<unknown>(resolver => { responder = resolver; });
      const vencimiento = AbortSignal.timeout(15_000);
      const interrupcion = AbortSignal.any([perder.signal, vencimiento]);
      const interrumpir = () => responder?.(undefined);
      interrupcion.addEventListener('abort', interrumpir, { once: true });
      try {
        if (interrupcion.aborted) throw fallo();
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
      if (!perder.signal.aborted) {
        try { if ((await pedir('salir')).fin !== true) perder.abort(); }
        catch { perder.abort(); }
      }
      proceso.stdin.end();
      const plazo = AbortSignal.timeout(10_000);
      const confirmacion = await Promise.race([terminado, new Promise<boolean>(resolve => {
        plazo.addEventListener('abort', () => resolve(false), { once: true });
      })]);
      if (!confirmacion || perder.signal.aborted) { abandonarCanal(); throw fallo(); }
    })();
    return cierre;
  }

  function abandonarCanal() {
    perder.abort();
    // El adjunto local puede seguir vivo. Desvincularlo no confirma el cierre
    // remoto ni habilita la liberación de la marca.
    proceso.stdin.destroy();
    proceso.stdout.destroy();
    proceso.stderr.destroy();
    proceso.unref?.();
  }

  try {
    if ((await pedir('inicio', planSeguridad ? { planSeguridadAutorizado: planSeguridad } : {})).listo !== true) throw fallo();
  } catch {
    abandonarCanal();
    throw fallo();
  }
  return {
    cerrarCanal,
    async resolverDbTest() {
      const { ips } = await pedir('resolver');
      if (!Array.isArray(ips) || !ips.every((ip): ip is string => typeof ip === 'string')) throw fallo();
      return ips;
    },
    async participante({ solicitud, sesion, marca }) {
      const { seleccion, capacidades, seleccionCalificada } = solicitud;
      const pedidos = coincideSeleccionPiloto(seleccionPedidosDocker, seleccion, capacidades, seleccionCalificada);
      const seguridad = coincidePlanSeguridadAutorizado(planSeguridad, solicitud);
      if (!seguridad && !pedidos && !coincideSeleccionPiloto(seleccionPilotoDocker, seleccion, capacidades, seleccionCalificada)) throw fallo();
      const plan = copiarPlanParticipante(solicitud);
      if (seguridad && (marca.ejecucion !== plan.ejecucion || marca.destino.instancia !== plan.destino.instancia ||
          marca.destino.base !== plan.destino.base)) throw fallo();
      if (comprobarMarca && !await comprobarMarca(marca)) throw fallo();
      if (pedidos || seguridad) {
        if (!comprobarMarca || !comprobarAutoridad) throw fallo();
        marcaConCustodia = Object.freeze({ ...marca, destino: Object.freeze({ ...marca.destino }) });
      }
      const respuesta = await pedir('lanzar', { plan, marca: marcaConCustodia ?? marca });
      const identidad = respuesta.proceso;
      if (!objeto(identidad) || typeof identidad.pid !== 'number' || !Number.isSafeInteger(identidad.pid) ||
          identidad.pid <= 0 || typeof identidad.inicio !== 'string' || !/^\d+$/.test(identidad.inicio)) throw fallo();
      const procesoAsignado = Object.freeze({ pid: identidad.pid, inicio: identidad.inicio });
      participante = procesoAsignado;
      const asignada = Object.freeze({ ...plan, proceso: procesoAsignado });
      const vigencia = AbortSignal.any([perder.signal, sesion.perdida]);
      return {
        proceso: procesoAsignado,
        entorno: { NODE_ENV: 'test', DB_NAME: asignada.destino.base },
        efectos: {
          canal: {
            desconexion: vigencia,
            async solicitar(presentada) {
              if (vigencia.aborted || !coincideParticipante(asignada, presentada, seguridad ? planSeguridad : undefined)) {
                return { aceptada: false };
              }
              await sesion.verificarBloqueo();
              return vigencia.aborted ? { aceptada: false } : { aceptada: true, participante: asignada };
            },
          },
          async instalarGuarda() { await sesion.verificarBloqueo(); },
          async cargarSuite(seleccion) {
            if (vigencia.aborted || seleccion.length !== 1 || seleccion[0] !== asignada.seleccion[0] ||
                (await pedir('ejecutar')).iniciado !== true) throw fallo();
            const plazo = AbortSignal.any([vigencia, AbortSignal.timeout(60_000)]);
            while (!plazo.aborted) {
              const estado = await pedir('estado');
              if (estado.terminado === true) {
                const inventarioFalla = seguridad && inventarioFalla30(asignada.seleccionCalificada);
                const cierreEnDisputa = inventarioFalla && (estado.retencion !== undefined || estado.resultadosSinCierre !== undefined);
                if (!cierreEnDisputa && estado.exitoso === true && (!seguridad || estado.completado === true)) {
                  const inventarioE = seguridad && inventarioSeguridadDocker(asignada.seleccionCalificada);
                  if (!inventarioE) return;
                  const resultados = copiarResultadosAprobados(inventarioE, Array.isArray(estado.resultados) ? estado.resultados : undefined);
                  if (resultados) return resultados;
                }
                if (inventarioFalla) {
                  const retencion = leerRetencionFalla30(estado.retencion);
                  const observados = estado.resultadosSinCierre ?? (estado.completado === true ? estado.resultados : undefined);
                  const resultados = copiarResultadosSeguridad(inventarioFalla, Array.isArray(observados) ? observados : undefined);
                  throw new Falla30SinCierre(retencion, resultados);
                }
                if (seguridad) throw new Error('No se confirmó la finalización del participante reservado de seguridad.');
                throw new Error(pedidos
                  ? 'Falló la selección CA-19 y CA-20 en el participante.'
                  : 'Falló el caso CA-1 de catálogo en el participante.');
              }
              await esperar(200, undefined, { signal: plazo });
            }
            throw fallo();
          },
        },
      };
    },
    recorrido({ marca, solicitud }) {
      if (!participante || participante.pid !== solicitud.proceso.pid || participante.inicio !== solicitud.proceso.inicio) throw fallo();
      // La revisión de la marca identifica esta adquisición. La selección conserva la revisión aprobada en la constancia.
      if (solicitud.seleccionCalificada &&
          (!marcaConCustodia || marcaConCustodia.ejecucion !== marca.ejecucion || marcaConCustodia.revision !== marca.revision ||
            marcaConCustodia.destino.instancia !== marca.destino.instancia || marcaConCustodia.destino.base !== marca.destino.base ||
            !coincidePlanSeguridadAutorizado(planSeguridad, copiarPlanParticipante(solicitud)))) throw fallo();
      return { marca, hijo: participante, descendientes: [], backends: [] };
    },
    drenaje({ solicitud, sesion }) {
      let evidencia: Promise<boolean> | undefined;
      function confirmar() {
        evidencia ??= pedir('drenar').then(resultado =>
          resultado.confirmado === true && objeto(resultado.proceso) &&
          resultado.proceso.pid === solicitud.proceso.pid && resultado.proceso.inicio === solicitud.proceso.inicio);
        return evidencia;
      }
      const cerrar = async () => await confirmar() ? 'confirmado' as const : 'incierto' as const;
      return {
        supervisorPerdido: perder.signal,
        reloj: {
          programar(plazo, vencer) {
            const reloj = setTimeout(vencer, plazo);
            return () => clearTimeout(reloj);
          },
        },
        bloquearTrabajo: cerrar,
        cerrarListeners: cerrar,
        cerrarPools: cerrar,
        cerrarConexiones: cerrar,
        async cerrarHijo() { return await confirmar() ? solicitud.proceso : undefined; },
        async cerrarArbol() {
          const confirmado = await confirmar();
          return {
            raiz: solicitud.proceso, cobertura: confirmado ? 'completa' : 'incompleta',
            cerrados: confirmado ? [solicitud.proceso] : [], pendientes: confirmado ? [] : [solicitud.proceso],
          };
        },
        async inspeccionarCatalogo() {
          return (await pedir('catalogo')).vacio === true
            ? { visibilidad: 'completa', actividad: 'ninguna', activos: [] }
            : { visibilidad: 'parcial', actividad: 'inesperada', activos: [] };
        },
        sesion: {
          bloqueoPerdido: sesion.perdida,
          async liberarBloqueo() { await sesion.liberarBloqueo(); return 'confirmado'; },
          async cerrar() { await sesion.cerrar(); return 'confirmado'; },
        },
      };
    },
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
            if (confirmarCierre && await confirmarCierre() !== true) throw fallo();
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
    seleccion: SeleccionEntradaPiloto,
  ): Promise<{
    readonly solicitud: SolicitudPilotoDocker;
    readonly inspeccion: PuertosInspeccionDockerHost;
  }>;
}

export async function ejecutarEntradaPilotoDocker(
  rutas: {
    readonly checkout: string; readonly directorioProyecto: string; readonly directorioRegistro: string;
    readonly contexto: string; readonly daemonId: string;
  },
  puertos: PuertosEntradaPilotoDocker,
  opcion?: string,
  autorizacionSeguridadE?: AutorizacionRecorridoSeguridadE,
): Promise<ResultadoPilotoDocker> {
  const esFalla30 = opcion === opcionFalla30;
  const esSeguridad = opcion === opcionSeguridadE || esFalla30;
  const leerConstancia = esFalla30 ? leerConstanciaFalla30 : leerAutorizacionRecorridoSeguridadE;
  const autorizacionE = esSeguridad && leerConstancia(
    autorizacionSeguridadE?.seleccion, autorizacionSeguridadE?.vigenteHasta,
  );
  if (esSeguridad ? !autorizacionE : autorizacionSeguridadE !== undefined) {
    throw new Error('La constancia no corresponde a la selección solicitada.');
  }
  const seleccionAnterior = esSeguridad ? undefined : resolverSeleccionPiloto(opcion);
  const seleccion = seleccionAnterior ?? (esFalla30 ? seleccionPilotoFalla30 : seleccionPilotoE);
  const { checkout, directorioProyecto, directorioRegistro } = rutas;
  const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado.');
  async function exigirAutoridad() {
    if (await puertos.autorizarDaemon(rutas.contexto, rutas.daemonId).catch(() => false) !== true) {
      throw new Error('Falta acreditar la autoridad Docker del piloto.');
    }
  }
  await exigirAutoridad();

  const proyecto = `piloto-${randomUUID()}`;
  const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(directorioRegistro), randomUUID);
  const creado = await crearProyectoComposePiloto({
    proyecto, checkout, contexto: rutas.contexto, daemonId: rutas.daemonId,
    ...(autorizacionE && { autorizacionSeguridadE: autorizacionE }),
  });
  const { control: idControl, contenedor, red, volumen } = creado.recursos;
  const planE = autorizacionE ? copiarPlanParticipante({
    ejecucion: proyecto, modo: 'test', destino: { instancia: JSON.stringify([rutas.daemonId, volumen]), base: 'origen_test' },
    seleccion: [seleccion.archivo], capacidades: capacidadesRecorridoSeguridadE, seleccionCalificada: autorizacionE.seleccion,
  }) : undefined;
  const { solicitud, inspeccion } =
    await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
      throw new Error('No se pudo acreditar el aprovisionamiento del proyecto piloto.');
    });
  if (solicitud.perfil.proyecto !== proyecto || solicitud.perfil.daemon !== rutas.daemonId ||
    solicitud.perfil.contenedor !== contenedor || solicitud.perfil.red !== red || solicitud.perfil.volumen !== volumen ||
    solicitud.perfil.miembros.length !== 2 || !solicitud.perfil.miembros.includes(solicitud.perfil.contenedor) ||
    idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
    (planE && (!coincidePlanSeguridadAutorizado(planE, solicitud.solicitud) ||
      solicitud.perfil.destino.instancia !== planE.destino.instancia || solicitud.perfil.destino.base !== planE.destino.base)) ||
    (seleccionAnterior && !coincideSeleccionPiloto(seleccionAnterior, solicitud.solicitud.seleccion, solicitud.solicitud.capacidades,
      solicitud.solicitud.seleccionCalificada))) {
    throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
  }

  await exigirAutoridad();
  const canal = await conectarCanalControlPiloto(
    await creado.iniciarControl(), creado.confirmarControlCerrado, exigirAutoridad,
    async marca => {
      const actual = await registro.leer(marca.destino);
      return actual?.ejecucion === marca.ejecucion && actual.revision === marca.revision &&
        actual.destino.instancia === marca.destino.instancia && actual.destino.base === marca.destino.base;
    },
    planE,
  );
  let resultado: ResultadoPilotoDocker;
  try {
    resultado = await ejecutarPilotoDocker(solicitud, {
      inspeccionar: perfil => inspeccionarDockerHost(perfil, idControl, {
        ...inspeccion, resolverDbTest: canal.resolverDbTest,
      }),
      preflight: (perfil, ejecucion, inventario) => crearPreflightPilotoDocker(directorioRegistro, {
        observarCustodia: crearCustodiaRegistroHostLinux({
          directorio: directorioRegistro, checkout, directorioProyecto, inventario,
        }, inspeccion.docker),
        abrirSonda: canal.abrirSonda,
      })(perfil, ejecucion, inventario),
      registro,
      cierre: crearSupervisorCierre(registro),
      conectarControl: canal.conectarControl,
      participante: canal.participante,
      recorrido: canal.recorrido,
      drenaje: canal.drenaje,
    }, planE ? undefined : opcion, planE);
  } catch (error: unknown) {
    await canal.cerrarCanal().catch(() => undefined);
    throw error;
  }
  try {
    await canal.cerrarCanal();
    if (await creado.confirmarControlCerrado() !== true) {
      throw new Error('El cierre del contenedor de control no pudo confirmarse.');
    }
  } catch (error: unknown) {
    if (esFalla30) throw new Falla30SinCierre(undefined, resultado.bootstrap?.resultados);
    throw error;
  }
  if (resultado.admitida && resultado.bootstrap?.codigoSalida === 0 && resultado.cierre?.estado === 'liberada') {
    await exigirAutoridad();
    if (await creado.descartarPropio(resultado.cierre).catch(() => 'incierto') !== 'confirmado') {
      throw new Error('El descarte del proyecto piloto no pudo confirmarse.');
    }
  }
  return resultado;
}

export async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string, opcion?: string): Promise<ResultadoPilotoDocker> {
  const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
  if (platform !== 'linux' || !/microsoft.*wsl2/i.test(release()) ||
    getuid?.() === 0 || !isAbsolute(autoridad) || !isAbsolute(directorioRegistro)) throw fallo();
  const checkout = await realpath(process.cwd());
  const directorioProyecto = resolve(checkout, 'docker/testing');
  if (resolve(autoridad).startsWith(checkout + '/') || resolve(autoridad) === checkout) throw fallo();
  async function leerAutoridad() {
    if (await realpath(autoridad) !== autoridad) throw fallo();
    const archivo = await open(autoridad, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const estado = await archivo.stat();
      if (!estado.isFile() || estado.uid !== getuid?.() ||
          (estado.mode & 0o777) !== 0o600 || estado.size <= 0 || estado.size > 8192) throw fallo();
      return await archivo.readFile('utf8');
    } finally { await archivo.close(); }
  }

  const documento = await leerAutoridad();
  const aprobado: unknown = JSON.parse(documento);
  if (!objeto(aprobado) || typeof aprobado.contexto !== 'string' || typeof aprobado.daemonId !== 'string' ||
      typeof aprobado.endpoint !== 'string' || !aprobado.endpoint.startsWith('unix:///') ||
      typeof aprobado.vigenteHasta !== 'string' || !Number.isSafeInteger(aprobado.uidSocket) ||
      !Number.isSafeInteger(aprobado.gidSocket) ||
      typeof aprobado.referencia !== 'string' || !aprobado.referencia.trim() ||
      aprobado.alcance !== 'custodia-daemon-y-credenciales' ||
      (opcion === opcionPedidosDocker && aprobado.seleccion !== 'CA-19,CA-20') ||
      (opcion === undefined && aprobado.seleccion !== undefined) ||
      !Array.isArray(aprobado.custodios) || aprobado.custodios.length === 0 ||
      !aprobado.custodios.every(nombre => typeof nombre === 'string' && nombre.trim().length > 0)) throw fallo();
  const { contexto, daemonId, endpoint, vigenteHasta, uidSocket, gidSocket } = aprobado;
  const leerConstancia = opcion === opcionFalla30 ? leerConstanciaFalla30
    : opcion === opcionSeguridadE ? leerAutorizacionRecorridoSeguridadE : undefined;
  const autorizacionSeguridad = leerConstancia?.(aprobado.seleccion, vigenteHasta);
  if (leerConstancia && !autorizacionSeguridad) throw fallo();
  const dockerAutoridad = crearTransporteComandosDocker({ contexto, daemonId });
  async function autorizarDaemon(contextoActual: string, daemonActual: string) {
    if (contexto !== contextoActual || daemonId !== daemonActual || !(Date.parse(vigenteHasta) > Date.now()) ||
        await leerAutoridad() !== documento) return false;
    const contextoEfectivo = await dockerAutoridad.ejecutar(['context', 'inspect', contexto, '--format', formatoEndpointContexto]);
    if (JSON.parse(contextoEfectivo.stdout) !== endpoint) return false;
    const socket = await stat(endpoint.slice('unix://'.length));
    if (!socket.isSocket() || socket.uid !== uidSocket || socket.gid !== gidSocket ||
        (socket.mode & 0o007) !== 0) return false;
    const daemon = await dockerAutoridad.ejecutar(['info', '--format', '{{json .ID}}']);
    return JSON.parse(daemon.stdout) === daemonId;
  }

  return ejecutarEntradaPilotoDocker({ checkout, directorioProyecto, directorioRegistro, contexto, daemonId }, {
    autorizarDaemon,
    async conectarProyecto(proyecto, { recursos }, seleccion) {
      const { contenedor, control, red, volumen } = recursos;
      const destino = { instancia: JSON.stringify([daemonId, volumen]), base: 'origen_test' };
      const ruta = { host: 'db-test', puerto: 5432 };
      const miembros = [contenedor, control];
      const docker = crearTransporteComandosDocker({ contexto, daemonId, recursos: { ...recursos, ruta } });
      return {
        solicitud: {
          ejecucion: proyecto, ruta, plazoCierreMs: 30_000,
          perfil: { tipo: 'docker', destino, ruta, proyecto, daemon: daemonId, contenedor, red, volumen, miembros, observadores: [] },
          solicitud: {
            ejecucion: proyecto, destino, modo: 'test',
            seleccion: [seleccion.archivo],
            capacidades: seleccion.archivo === archivoRecorridoSeguridadE || seleccion.archivo === archivoFalla30
              ? capacidadesRecorridoSeguridadE : capacidadesSeleccionPiloto(seleccion),
            ...(autorizacionSeguridad && { seleccionCalificada: autorizacionSeguridad.seleccion }),
          },
        },
        inspeccion: {
          docker,
          async observarFrontera(recursosObservados) {
            if (recursosObservados.daemon !== daemonId || recursosObservados.proyecto !== proyecto ||
              recursosObservados.contenedor !== contenedor || recursosObservados.control !== control ||
              recursosObservados.red !== red || recursosObservados.volumen !== volumen ||
              !await autorizarDaemon(contexto, daemonId)) throw fallo();
            const sinAdiciones = (valor: unknown) => valor === null || (Array.isArray(valor) && valor.length === 0);
            for (const id of miembros) {
              const respuesta = await docker.ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.frontera, id]);
              const datos: unknown = JSON.parse(respuesta.stdout);
              if (!objeto(datos) || datos.Id !== id || datos.Privileged !== false || datos.PidMode !== '' ||
                datos.IpcMode !== 'private' || !sinAdiciones(datos.CapAdd) || !sinAdiciones(datos.Devices) ||
                !sinAdiciones(datos.SecurityOpt)) throw fallo();
            }
            const observarCustodia = crearCustodiaRegistroHostLinux({
              directorio: directorioRegistro, checkout, directorioProyecto,
              inventario: { daemon: daemonId, proyecto, contenedor, volumen, miembros },
            }, docker);
            if ((await observarCustodia(directorioRegistro))?.expuestoAContenedores !== false) throw fallo();
            // El arranque del control espera que termine la inicialización.
            // El preflight comprueba el DDL y el catálogo con el rol dedicado.
            return { destino, observadores: [], frontera: {
              esquemaPreparado: true, accesoRestringidoVigente: true, appPreexistenteActiva: false,
            } };
          },
        },
      };
    },
  }, opcion, autorizacionSeguridad);
}

export async function ejecutarCliPiloto(argumentos: readonly string[]): Promise<0 | 1> {
  const [autoridad, registro, opcion, ...sobrantes] = argumentos;
  if (!autoridad || !registro || sobrantes.length ||
      (opcion !== undefined && opcion !== opcionPedidosDocker && opcion !== opcionSeguridadE && opcion !== opcionFalla30)) {
    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20 | --seguridad-e | --falla-30]');
    return 1;
  }
  try {
    const resultado = await ejecutarDesdeWsl(autoridad, registro, opcion);
    if (opcion === opcionFalla30) {
      const codigoSalida = resultado.admitida && resultado.cierre?.estado === 'liberada' && resultado.bootstrap?.codigoSalida === 0 ? 0 : 1;
      const informe = JSON.stringify({ ...resultado, codigoSalida });
      if (codigoSalida === 0) console.log(informe);
      else console.error(informe);
      return codigoSalida;
    }
    if (resultado.admitida) {
      if (opcion === opcionSeguridadE) console.log(JSON.stringify(resultado));
      else console.log(resolverSeleccionPiloto(opcion).caso);
      return 0;
    }
    console.error('El piloto no pudo completar la reserva. Revisar la etapa:', resultado.etapa ?? 'desconocida');
    return 1;
  } catch (error: unknown) {
    if (opcion === opcionFalla30 && error instanceof Falla30SinCierre) {
      console.error(JSON.stringify({
        admitida: false, codigoSalida: 1, etapa: 'cierre',
        mensaje: error.message, retencion: error.retencion, resultadosSinCierre: error.resultados,
      }));
    } else if (opcion === opcionFalla30 && error instanceof BloqueoOperativoFalla30) {
      console.error(error.message);
    } else {
      console.error('El piloto no pudo confirmar el recorrido. Revisar la custodia y las reservas persistentes.');
    }
    return 1;
  }
}

if (require.main === module) {
  void ejecutarCliPiloto(process.argv.slice(2)).then(codigo => { process.exitCode = codigo; });
}
