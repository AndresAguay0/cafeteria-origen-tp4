import type { Readable, Writable } from 'node:stream';
import { randomBytes } from 'node:crypto';
import { platform } from 'node:process';
import { fork, spawn, type ChildProcess } from 'node:child_process';
import { lstat, mkdtemp, readFile, readdir, realpath, rmdir } from 'node:fs/promises';
import { lookup } from 'node:dns/promises';
import { admiteMigracionFuncional } from '../../tests/adopcion-reserva-migracion-funcional-tp4';
import type { ResultadoMigracion } from '../../tests/migracion-funcional-recorrido';
import { setTimeout as esperar } from 'node:timers/promises';
import { stop as detenerEsbuild } from 'esbuild';
import { identificadorExplicito, type InventarioDocker } from '../../src/testing/reserva-exclusiva';
import {
  copiarDiagnosticoRetencionTp4, copiarFallosRetencionTp4, diagnosticarRetencionTp4, diagnosticoReservaTp4,
  maxFallosRetencionTp4, type CausaRetencionTp4, type DiagnosticoRetencionTp4,
} from '../../src/testing/vigencia-http-reservada';
import {
  acreditarParticipante, coincideParticipante, coincidePlanSeguridadAutorizado, copiarPlanParticipante, type CanalParticipante,
  type EntradaParticipante, type IdentidadProceso, type SalidaBootstrap, type SolicitudParticipante,
} from './bootstrap-reserva';
import {
  copiarResultadosAprobados, copiarResultadosSeguridad, inventarioSeguridadPiloto, mismoInventarioSeguridad,
  leerAutorizacionRecorridoSeguridadE, leerConstanciaFalla30, leerConstanciaSeguridadCa31, leerConstanciaSeguridadTp4,
  capacidadesPilotoSeguridad, type AlcanceSeguridad, type ResultadoCasoSeguridad,
} from './admision-seguridad';
import { inventarioFalla30, leerRetencionFalla30 } from './registro-falla-30';
import { cambioCa31, cambioTp4, inventarioParticipanteSeguridadTp4 } from './registro-seguridad-tp4';
import type { RecursosSeguridadTp4 } from './participante-seguridad-tp4';
import {
  capacidadesSeleccionPiloto, coincideSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker,
  type SolicitudPilotoDocker,
} from './supervisor-piloto-docker';
import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
import { abrirSondaPostgresPreflight, crearPuertosPgSondaPreflight } from './sonda-postgres-preflight';
import { crearPuertosPostgresSesionControl } from './transporte-postgres-sesion-control';
import { argumentosHistoricosSeguridad, esHistoricoSeguridad, leerConstanciaHistoricoSeguridad } from './runner-seguridad';

const maxMensaje = 32 * 1024;
const clave = [0x454245, 1] as const;
const argumentoHijoSeguridadE = '--participante-seguridad-e';

function fallo(): Error {
  return new Error('El canal del control piloto no pudo confirmarse.');
}

export function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export async function* mensajesPiloto(entrada: Readable): AsyncGenerator<unknown> {
  entrada.setEncoding('utf8');
  let pendiente = '';
  for await (const fragmento of entrada) {
    if (typeof fragmento !== 'string') throw fallo();
    const lineas = fragmento.split('\n');
    for (let i = 0; i < lineas.length; i++) {
      pendiente += lineas[i];
      if (Buffer.byteLength(pendiente) > maxMensaje) throw fallo();
      if (i === lineas.length - 1) break;
      yield JSON.parse(pendiente) as unknown;
      pendiente = '';
    }
  }
  if (pendiente !== '') throw fallo();
}

export function escribirPiloto(salida: Writable, mensaje: object): Promise<void> {
  const texto = JSON.stringify(mensaje);
  if (Buffer.byteLength(texto) > maxMensaje) return Promise.reject(fallo());
  return new Promise((resolve, reject) => salida.write(texto + '\n', error => error ? reject(fallo()) : resolve()));
}

async function identidadLinux(pid: number): Promise<IdentidadProceso> {
  const stat = await readFile(`/proc/${pid}/stat`, 'utf8');
  const campos = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
  if (!stat.startsWith(`${pid} (`) || !/^\d+$/.test(campos[19]) || campos[0] === 'Z') throw fallo();
  return { pid, inicio: campos[19] };
}

const propositos = ['preparacion', 'peticion', 'persistencia', 'limpieza'];

interface IpcHijoPiloto {
  readonly pid: number;
  readonly env: NodeJS.ProcessEnv;
  on(evento: 'message', recibir: (mensaje: unknown) => void): void;
  once(evento: 'message', recibir: (mensaje: unknown) => void): void;
  once(evento: 'disconnect', recibir: () => void): void;
  send?(mensaje: object, confirmar: (error: Error | null) => void): void;
}

type InstalacionHijoPiloto = Parameters<typeof import('./caso-piloto-catalogo').ejecutarParticipanteCatalogoPostgres>[4];

interface RecorridoPedidosLocalHijo {
  readonly migracionFuncional?: true;
  identificar(pid: number): Promise<IdentidadProceso>;
  ejecutar(entrada: EntradaParticipante, canal: CanalParticipante, configuracion: Record<string, unknown>,
    instalacion: InstalacionHijoPiloto, autorizarEscucha: () => Promise<boolean>,
    registrarMigracion: (resultado: ResultadoMigracion) => Promise<void>,
    diagnosticarMigracion: (causa: CausaRetencionTp4) => void): Promise<void>;
}

interface RecorridoSeguridadHijo {
  readonly planAutorizado: SolicitudPilotoDocker['solicitud'];
  // El registro local compone el bootstrap y los transportes. Su salida exitosa incluye el cierre del recorrido.
  ejecutar(
    entrada: EntradaParticipante, canal: CanalParticipante, inventario: Readonly<InventarioDocker>,
    instalacion: InstalacionHijoPiloto,
  ): Promise<SalidaBootstrap>;
}

export async function ejecutarHijoPiloto(
  proceso: IpcHijoPiloto = process,
  recorridoSeguridad?: RecorridoSeguridadHijo,
  usarRegistroDelControl = false,
  pedidosLocal?: RecorridoPedidosLocalHijo,
  recursosTp4?: RecursosSeguridadTp4,
) {
  if (!proceso.send) throw fallo();
  let planAutorizado = recorridoSeguridad && copiarPlanParticipante(recorridoSeguridad.planAutorizado);
  let ejecutarSeguridad = recorridoSeguridad?.ejecutar.bind(recorridoSeguridad);
  const perdido = new AbortController();
  const enviar = (mensaje: object) => proceso.send?.(mensaje, error => { if (error) perdido.abort(); });
  proceso.once('disconnect', () => perdido.abort());
  const configuracion = await new Promise<unknown>((resolve, reject) => {
    proceso.once('message', resolve);
    perdido.signal.addEventListener('abort', () => reject(fallo()), { once: true });
  });
  if (!objeto(configuracion) || configuracion.tipo !== 'ejecutar' || !objeto(configuracion.solicitud) ||
      !objeto(configuracion.inventario)) throw fallo();
  const recibida = configuracion.solicitud as unknown as SolicitudParticipante;
  const inventario: InventarioDocker = configuracion.inventario;
  const identidad = await (pedidosLocal ? pedidosLocal.identificar(proceso.pid) : identidadLinux(proceso.pid));
  const ruta = inventario.ruta;
  if (perdido.signal.aborted || recibida.proceso?.pid !== identidad.pid || recibida.proceso.inicio !== identidad.inicio ||
      !ruta || !proceso.env.DB_PASSWORD) throw fallo();
  if (usarRegistroDelControl) {
    const registro = configuracion.registroSeguridad;
    if (planAutorizado || !objeto(registro) || !objeto(registro.planAutorizado) ||
        (!inventarioSeguridadPiloto(recibida.seleccionCalificada) && !esHistoricoSeguridad(recibida.seleccionCalificada))) throw fallo();
    const { proceso: _, ...planRecibido } = recibida;
    const autorizado = registro.planAutorizado as unknown as SolicitudPilotoDocker['solicitud'];
    if (!coincidePlanSeguridadAutorizado(autorizado, planRecibido)) throw fallo();
    planAutorizado = copiarPlanParticipante(autorizado);
    ejecutarSeguridad = async (entrada, canal, observado, instalacion) => {
      if (inventarioParticipanteSeguridadTp4(entrada.solicitud.seleccionCalificada)) {
        if (!recursosTp4 && proceso !== process) return { codigoSalida: 1 };
        const { ejecutarParticipanteSeguridadTp4Postgres } = await import('./participante-seguridad-tp4');
        if (recursosTp4) return ejecutarParticipanteSeguridadTp4Postgres(entrada, canal, observado, instalacion, recursosTp4);
        let arbol: string | undefined;
        let identidad: Awaited<ReturnType<typeof lstat>> | undefined;
        const vigente = async (alcance: AlcanceSeguridad, signal: AbortSignal) =>
          !signal.aborted && coincideParticipante(entrada.solicitud, alcance.participante, planAutorizado) &&
          await autorizar('vigencia') && !signal.aborted;
        try {
          return await ejecutarParticipanteSeguridadTp4Postgres(entrada, canal, observado, instalacion, {
            async acreditarRecursos(alcance, signal) {
              return !process.env.UPLOADS_DIR && await vigente(alcance, signal) ? 'confirmado' : 'incierto';
            },
            async acreditarArbolImagenesTp4(alcance, signal) {
              if (arbol || !await vigente(alcance, signal)) return;
              arbol = await mkdtemp('/tmp/origen-imagenes-tp4-');
              identidad = await lstat(arbol);
              if (!identidad.isDirectory() || identidad.uid !== process.getuid?.() ||
                  (identidad.mode & 0o777) !== 0o700 || await realpath(arbol) !== arbol ||
                  !await vigente(alcance, signal)) return;
              return { raizCanonica: arbol, retenerBarrera: instalacion.puertos.retenerBarrera };
            },
          });
        } finally {
          if (arbol) {
            try {
              const actual = await lstat(arbol);
              if (!identidad || !actual.isDirectory() || actual.ino !== identidad.ino ||
                  actual.dev !== identidad.dev || actual.uid !== identidad.uid || canal.desconexion.aborted) throw fallo();
              await rmdir(arbol);
            } catch (error) {
              instalacion.puertos.retenerBarrera('cierre');
              throw error;
            }
          }
        }
      }
      if (inventarioFalla30(entrada.solicitud.seleccionCalificada)) {
        const { ejecutarParticipanteFalla30Postgres } = await import('./participante-falla-30');
        return ejecutarParticipanteFalla30Postgres(entrada, canal, observado, instalacion);
      }
      const { ejecutarRecorridoSeguridadEPostgres } = await import('./recorrido-seguridad-e');
      return ejecutarRecorridoSeguridadEPostgres(entrada, canal, observado, instalacion);
    };
  }

  let solicitud = recibida;
  if (recibida.seleccionCalificada !== undefined) {
    const { proceso: _, ...planRecibido } = recibida;
    if (!planAutorizado || !ejecutarSeguridad || !coincidePlanSeguridadAutorizado(planAutorizado, planRecibido) ||
        proceso.env.NODE_ENV !== 'test' || proceso.env.DB_NAME !== planAutorizado.destino.base ||
        inventario.proyecto !== planAutorizado.ejecucion ||
        inventario.destino?.instancia !== planAutorizado.destino.instancia ||
        inventario.destino.base !== planAutorizado.destino.base) throw fallo();
    solicitud = Object.freeze({ ...planAutorizado, proceso: Object.freeze(identidad) });
    if (!coincideParticipante(solicitud, recibida, planAutorizado)) throw fallo();
  }

  const pendientes = new Map<number, (valido: boolean) => void>();
  let id = 0;
  proceso.on('message', (mensaje: unknown) => {
    if (!objeto(mensaje) || typeof mensaje.id !== 'number' || !pendientes.has(mensaje.id)) {
      perdido.abort();
      return;
    }
    pendientes.get(mensaje.id)?.(mensaje.autorizado === true);
    pendientes.delete(mensaje.id);
  });
  perdido.signal.addEventListener('abort', () => {
    for (const responder of pendientes.values()) responder(false);
    pendientes.clear();
  }, { once: true });
  function autorizar(proposito: string, resultados?: readonly ResultadoCasoSeguridad[], resultadoMigracion?: ResultadoMigracion) {
    if (perdido.signal.aborted) return Promise.resolve(false);
    const correlacion = ++id;
    return new Promise<boolean>(resolve => {
      const reloj = setTimeout(() => perdido.abort(), 5000);
      pendientes.set(correlacion, valido => { clearTimeout(reloj); resolve(valido); });
      enviar({ id: correlacion, proposito, ...(resultados ? { resultados } : {}), ...(resultadoMigracion ? { resultadoMigracion } : {}) });
    });
  }
  const entrada = { solicitud, entorno: proceso.env };
  const tp4 = inventarioParticipanteSeguridadTp4(solicitud.seleccionCalificada);
  const inventarioEstricto = inventarioFalla30(solicitud.seleccionCalificada) ?? tp4;
  let retencionEnviada = false;
  let posterioresEnviados = 0;
  const canal = {
    desconexion: perdido.signal,
    async solicitar() {
      return await autorizar('acreditar') ? { aceptada: true as const, participante: solicitud } : { aceptada: false as const };
    },
  };
  const instalacion: InstalacionHijoPiloto = {
    contexto: {
      ejecucion: solicitud.ejecucion, participante: String(proceso.pid),
      destino: solicitud.destino, ruta, usuario: 'origen_test_app',
    },
    acreditarParticipante: () => autorizar('vigencia'),
    puertos: {
      sesion: {
        perdida: perdido.signal,
        invalidar: () => perdido.abort(),
        async comprobar({ proposito }) { return await autorizar(proposito) ? 'vigente' : 'denegado'; },
      },
      retenerBarrera(motivo) {
        if (pedidosLocal?.migracionFuncional) {
          const { primeraRetencion } = diagnosticarRetencionTp4({
            origen: 'participante', etapa: motivo === 'cierre' ? 'cierre' : 'limpieza', categoria: 'no-confirmado',
          });
          diagnosticoReservaTp4.getStore()?.reportar(primeraRetencion);
        }
        if (inventarioEstricto && !retencionEnviada) {
          retencionEnviada = true;
          const diagnostico = tp4 && diagnosticarRetencionTp4({
            origen: 'participante', etapa: motivo === 'cierre' ? 'cierre' : 'limpieza', categoria: 'sin-detalle',
          });
          enviar({ id: ++id, proposito: 'retener', motivo, ...(diagnostico && { diagnostico }) });
        }
        perdido.abort();
      },
      diagnosticar() { /* El resultado fallido se devuelve sin SQL, filas ni secretos. */ },
    },
  };
  if (pedidosLocal) {
    const coincide = pedidosLocal.migracionFuncional
      ? proceso.env.NODE_ENV === 'test' && !solicitud.seleccionCalificada && Array.isArray(solicitud.seleccion) &&
        Array.isArray(solicitud.capacidades) && admiteMigracionFuncional(solicitud.seleccion, solicitud.capacidades)
      : coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades, solicitud.seleccionCalificada);
    if (!coincide) throw fallo();
    await pedidosLocal.ejecutar(entrada, canal, configuracion, instalacion, () => autorizar('escuchar'), async resultado => {
      if (!pedidosLocal.migracionFuncional || !await autorizar('resultado-migracion', undefined, resultado)) throw fallo();
    }, causa => {
      // El envío se encola antes de la retención y su entrega no condiciona el cierre.
      if (pedidosLocal.migracionFuncional) proceso.send?.({ proposito: 'diagnostico-migracion', causa }, () => {});
    });
    if (!await autorizar('completado')) throw fallo();
  } else if (planAutorizado && esHistoricoSeguridad(solicitud.seleccionCalificada)) {
    if (proceso !== process || !usarRegistroDelControl || !await autorizar('acreditar') || perdido.signal.aborted) throw fallo();
    const exito = await new Promise<boolean>(resolver => {
      const hijo = spawn(process.execPath, argumentosHistoricosSeguridad(['--test-reporter=./scripts/testing/reporte-historico-docker.ts']), {
        env: proceso.env, signal: perdido.signal, stdio: 'ignore',
      });
      hijo.once('error', () => resolver(false));
      hijo.once('close', (codigo, senal) => resolver(codigo === 0 && senal === null));
    });
    if (!exito || !await autorizar('completado')) throw fallo();
  } else if (solicitud.seleccionCalificada && planAutorizado && ejecutarSeguridad) {
    let acreditado = false;
    let escuchaSolicitada = false;
    let escuchaAutorizada: { readonly alcance: AlcanceSeguridad; readonly vigencia: AbortSignal } | undefined;
    const canalSeguridad: CanalParticipante = {
      desconexion: perdido.signal,
      async solicitar(presentada) {
        if (acreditado || !coincideParticipante(solicitud, presentada, planAutorizado)) return { aceptada: false };
        acreditado = await autorizar('acreditar') && !perdido.signal.aborted;
        return acreditado ? { aceptada: true, participante: solicitud } : { aceptada: false };
      },
      async solicitarEscuchaPrivada(alcance, vigencia) {
        if (!acreditado || escuchaSolicitada || vigencia.aborted || perdido.signal.aborted ||
            !coincideParticipante(solicitud, alcance.participante, planAutorizado) ||
            !Array.isArray(alcance.inventario) || !alcance.inventario.length ||
            (inventarioEstricto && !mismoInventarioSeguridad(inventarioEstricto, alcance.inventario))) return { autorizada: false };
        escuchaSolicitada = true;
        const inventario = Object.freeze(alcance.inventario.map(caso => Object.freeze({ ...caso })));
        if (!await autorizar('escuchar') || vigencia.aborted || perdido.signal.aborted) return { autorizada: false };
        const autorizado = Object.freeze({ participante: solicitud, inventario });
        escuchaAutorizada = { alcance: autorizado, vigencia };
        return { autorizada: true, alcance: autorizado };
      },
    };
    const ejecutar = () => ejecutarSeguridad(entrada, canalSeguridad, inventario, instalacion);
    const salida = await (tp4 ? diagnosticoReservaTp4.run({
      fallos: [], retencion: { emitida: false },
      reportar(falloObservado) {
        if (retencionEnviada && posterioresEnviados < maxFallosRetencionTp4 &&
            ['drenaje', 'limpieza', 'cierre'].includes(falloObservado.etapa)) {
          posterioresEnviados++;
          enviar({ id: ++id, proposito: 'diagnostico-retencion', posteriores: [falloObservado] });
        }
      },
    }, ejecutar) : ejecutar());
    if (inventarioEstricto && salida.codigoSalida === 1 && escuchaAutorizada && !perdido.signal.aborted) {
      const observados = copiarResultadosSeguridad(inventarioEstricto, salida.resultados);
      if (observados) await autorizar('observar', observados);
    }
    if (salida.codigoSalida !== 0 || perdido.signal.aborted || !escuchaAutorizada || escuchaAutorizada.vigencia.aborted) throw fallo();
    const resultados = copiarResultadosAprobados(escuchaAutorizada.alcance.inventario, salida.resultados);
    if (!resultados || !await autorizar('completado', resultados) || escuchaAutorizada.vigencia.aborted) throw fallo();
  } else if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
    const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
    await ejecutarParticipantePedidosPostgres(entrada, canal, inventario, proceso.env.DB_PASSWORD, instalacion,
      () => autorizar('escuchar'));
    if (!await autorizar('completado')) throw fallo();
  } else if (coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
    const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
    await ejecutarParticipanteCatalogoPostgres(entrada, canal, inventario, proceso.env.DB_PASSWORD, instalacion);
  } else throw fallo();
  if (perdido.signal.aborted) throw fallo();
}

// La entrada procede del proceso del host unido a stdin mediante Docker. El
// servicio no escucha en la red y no acepta comandos SQL ni credenciales por RPC.
export async function servirControlPiloto(
  entrada: Readable, salida: Writable, entorno: NodeJS.ProcessEnv,
  planSeguridadAutorizado?: SolicitudPilotoDocker['solicitud'],
): Promise<void> {
  const passwordExplicita = entorno.DB_PASSWORD;
  if (entorno.NODE_ENV !== 'test' || entorno.DB_USER !== 'origen_test_app' ||
    entorno.DB_NAME !== 'origen_test' || entorno.DB_PORT !== '5432' || entorno.DB_HOST !== 'db-test' ||
    !passwordExplicita || passwordExplicita.trim() !== passwordExplicita) throw fallo();
  const password: string = passwordExplicita;
  let planSeguridad = planSeguridadAutorizado && copiarPlanParticipante(planSeguridadAutorizado);
  // Este perfil aún carece de constancia operativa y de los recursos acreditados de TP4.
  const cambioPlan = planSeguridad?.seleccionCalificada?.cambio;
  if (cambioPlan === cambioTp4 || cambioPlan === cambioCa31) throw fallo();
  const constancia: unknown = entorno.PILOTO_AUTORIZACION_E ? JSON.parse(entorno.PILOTO_AUTORIZACION_E) : undefined;
  const autorizacionSeguridad = objeto(constancia)
    ? leerConstanciaFalla30(constancia.seleccion, constancia.vigenteHasta) ??
      leerConstanciaSeguridadCa31(constancia.seleccion, constancia.vigenteHasta) ??
      leerConstanciaSeguridadTp4(constancia.seleccion, constancia.vigenteHasta) ??
      leerConstanciaHistoricoSeguridad(constancia.seleccion, constancia.vigenteHasta) ??
      leerAutorizacionRecorridoSeguridadE(constancia.seleccion, constancia.vigenteHasta)
    : undefined;
  if (entorno.PILOTO_AUTORIZACION_E && (!autorizacionSeguridad || planSeguridad)) throw fallo();
  const historico = esHistoricoSeguridad(autorizacionSeguridad?.seleccion);
  const custodiaVigente = () => !autorizacionSeguridad || Date.parse(autorizacionSeguridad.vigenteHasta) > Date.now();

  let sesion: SesionControlVerificable | undefined;
  let sondeado: string | undefined;
  let inventarioAcreditado: InventarioDocker | undefined;
  let siguiente = 1;
  let cerrado = false;
  let hijo: ChildProcess | undefined;
  let salidaHijo: Promise<{ exitoso: boolean }> | undefined;
  let finHijo: Awaited<typeof salidaHijo>;
  let solicitudHijo: SolicitudParticipante | undefined;
  let ejecutando = false;
  let trabajoBloqueado = false;
  let trabajoCompletado = false;
  let retencion: ReturnType<typeof leerRetencionFalla30>;
  let diagnostico: DiagnosticoRetencionTp4 | undefined;
  let turnoHijo = Promise.resolve();
  let registroSeguridad: { readonly planAutorizado: SolicitudPilotoDocker['solicitud'] } | undefined;
  let resultadosHijo: readonly ResultadoCasoSeguridad[] | undefined;
  let resultadosSinCierre: readonly ResultadoCasoSeguridad[] | undefined;
  let requiereFinExplicito = false;
  let drenajeConfirmado = false;
  let catalogoVacio = false;
  async function verificarRutaHistorica() {
    if (!historico) return;
    const ips = new Set((await lookup('db-test', { all: true })).map(({ address }) => address));
    if (ips.size !== 1 || !inventarioAcreditado?.direccionPostgres || !ips.has(inventarioAcreditado.direccionPostgres)) throw fallo();
  }
  async function atender(mensaje: Record<string, unknown>): Promise<object> {
    if (mensaje.tipo === 'inicio') {
      if (siguiente !== 2 || platform !== 'linux' || !custodiaVigente()) throw fallo();
      const presentado = mensaje.planSeguridadAutorizado;
      if (autorizacionSeguridad) {
        if (!objeto(presentado) || !identificadorExplicito(presentado.ejecucion) ||
            !objeto(presentado.destino) || !identificadorExplicito(presentado.destino.instancia) ||
            presentado.destino.base !== 'origen_test') throw fallo();
        const { seleccion } = autorizacionSeguridad;
        const esperado = copiarPlanParticipante({
          ejecucion: presentado.ejecucion, modo: 'test',
          destino: { instancia: presentado.destino.instancia, base: presentado.destino.base },
          seleccion: [seleccion.archivo], capacidades: capacidadesPilotoSeguridad(seleccion), seleccionCalificada: seleccion,
        });
        if (!coincidePlanSeguridadAutorizado(esperado, presentado)) throw fallo();
        planSeguridad = esperado;
      } else if (presentado !== undefined && !coincidePlanSeguridadAutorizado(planSeguridad, presentado)) throw fallo();
      return { listo: true };
    }
    if (siguiente <= 2 || (cerrado && mensaje.tipo !== 'salir')) throw fallo();
    if (mensaje.tipo !== 'cerrar' && mensaje.tipo !== 'salir' && !custodiaVigente()) throw fallo();
    const inventario: InventarioDocker | undefined = objeto(mensaje.inventario) ? mensaje.inventario : undefined;
    switch (mensaje.tipo) {
      case 'salir':
        if (sesion) await sesion.cerrar();
        sesion = undefined;
        return { fin: true };
      case 'resolver':
        if ((!historico && sondeado) || sesion) throw fallo();
        return { ips: [...new Set((await lookup('db-test', { all: true, family: 4 })).map(({ address }) => address))] };
      case 'sonda': {
        if (!inventario || sesion || (sondeado && (!historico || sondeado !== JSON.stringify(inventario)))) throw fallo();
        const sonda = await abrirSondaPostgresPreflight(inventario, { usuario: 'origen_test_app', password }, crearPuertosPgSondaPreflight());
        let resultado;
        try {
          const observada = await sonda.observarSesion();
          const catalogo = await sonda.leerCatalogo();
          if (!observada || catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
          resultado = { observada, catalogo };
        } finally {
          if (await sonda.cerrar() !== 'confirmado') throw fallo();
        }
        sondeado = JSON.stringify(inventario);
        return resultado;
      }
      case 'abrir': {
        if (!inventario?.destino || !inventario.ruta || !sondeado ||
          sesion || JSON.stringify(inventario) !== sondeado ||
          inventario.ruta.host !== entorno.DB_HOST || inventario.destino.base !== entorno.DB_NAME) throw fallo();
        sesion = await conectarSesionControl({
          destino: inventario.destino, ruta: inventario.ruta, usuario: 'origen_test_app', password,
        }, crearPuertosPostgresSesionControl(inventario));
        inventarioAcreditado = inventario;
        return { valido: await sesion.validarDestino(inventario.destino), backend: sesion.identidadBackend() };
      }
      case 'bloquear':
        if (!sesion) throw fallo();
        return { propio: await sesion.intentarBloqueo(clave) };
      case 'vigilar':
        if (!sesion) throw fallo();
        await sesion.verificarBloqueo();
        await verificarRutaHistorica();
        return { vigente: !sesion.perdida.aborted };
      case 'lanzar': {
        if (!sesion || hijo || !inventarioAcreditado?.destino || !objeto(mensaje.plan) ||
            !objeto(mensaje.marca) || !objeto(mensaje.marca.destino) ||
            mensaje.marca.ejecucion !== mensaje.plan.ejecucion ||
            typeof mensaje.marca.revision !== 'string' || !mensaje.marca.revision.trim() ||
            mensaje.marca.destino.instancia !== inventarioAcreditado.destino.instancia ||
            mensaje.marca.destino.base !== inventarioAcreditado.destino.base ||
            !objeto(mensaje.plan.destino) || typeof mensaje.plan.ejecucion !== 'string' ||
            mensaje.plan.ejecucion !== inventarioAcreditado.proyecto || mensaje.plan.modo !== 'test' ||
            mensaje.plan.destino.instancia !== inventarioAcreditado.destino.instancia ||
            mensaje.plan.destino.base !== inventarioAcreditado.destino.base) throw fallo();
        const { seleccion: archivos, capacidades, seleccionCalificada } = mensaje.plan;
        const pedidos = coincideSeleccionPiloto(seleccionPedidosDocker, archivos, capacidades, seleccionCalificada);
        const seguridad = planSeguridad && coincidePlanSeguridadAutorizado(planSeguridad, mensaje.plan)
          ? planSeguridad : undefined;
        if (autorizacionSeguridad && !seguridad) throw fallo();
        if (!seguridad && !pedidos && !coincideSeleccionPiloto(seleccionPilotoDocker, archivos, capacidades, seleccionCalificada)) throw fallo();
        requiereFinExplicito = pedidos || seguridad !== undefined;
        registroSeguridad = seguridad && { planAutorizado: seguridad };
        const seleccion = pedidos ? seleccionPedidosDocker : seleccionPilotoDocker;
        await sesion.verificarBloqueo();
        const control = sesion;
        const proceso = fork(__filename, [seguridad ? argumentoHijoSeguridadE : '--participante'], {
          execArgv: ['--import', 'tsx'],
          env: {
            NODE_ENV: 'test', DB_HOST: entorno.DB_HOST, DB_PORT: entorno.DB_PORT,
            DB_NAME: entorno.DB_NAME, DB_USER: entorno.DB_USER, DB_PASSWORD: password,
            // La fixture comparte la guarda de entorno de testing. Estos valores solo viven en el hijo de E.
            ...(seguridad && (autorizacionSeguridad || inventarioFalla30(seguridad.seleccionCalificada)) && {
              SESSION_SECRET: randomBytes(32).toString('hex'),
              TEST_RESET_TOKEN: randomBytes(32).toString('hex'),
              TEST_CLIENT_PASSWORD: randomBytes(32).toString('hex'),
              TEST_BARISTA_PASSWORD: randomBytes(32).toString('hex'),
            }),
          },
          stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        });
        hijo = proceso;
        const desconexion = new AbortController();
        salidaHijo = new Promise(resolve => {
          let salida: { codigo: number | null; senal: NodeJS.Signals | null } | undefined;
          const registrarFin = (codigo: number | null, senal: NodeJS.Signals | null) => {
            if (finHijo) return;
            finHijo = {
              exitoso: ejecutando && !trabajoBloqueado && (!requiereFinExplicito || trabajoCompletado) &&
                codigo === 0 && senal === null,
            };
            resolve(finHijo);
          };
          // No hay pipes de stdio del participante. Si cerramos IPC desde el padre,
          // Node puede omitir close aunque ya haya emitido disconnect y exit.
          proceso.on('error', () => {
            trabajoBloqueado = true;
            if (!proceso.pid) registrarFin(null, null);
          });
          proceso.once('exit', (codigo, senal) => {
            salida = { codigo, senal };
            if (desconexion.signal.aborted) registrarFin(codigo, senal);
          });
          proceso.once('disconnect', () => {
            desconexion.abort();
            if (salida) registrarFin(salida.codigo, salida.senal);
          });
          proceso.once('close', registrarFin);
        });
        control.perdida.addEventListener('abort', () => {
          trabajoBloqueado = true;
          if (proceso.connected) proceso.disconnect();
        }, { once: true });
        if (!proceso.pid || !proceso.connected) throw fallo();
        const identidad = await identidadLinux(proceso.pid);
        const solicitud: SolicitudParticipante = seguridad ? { ...seguridad, proceso: identidad } : {
          ejecucion: mensaje.plan.ejecucion, destino: inventarioAcreditado.destino, modo: 'test',
          proceso: identidad, seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
        };
        solicitudHijo = solicitud;
        const canal = { etiqueta: String(proceso.pid), desconexion: desconexion.signal };
        let registrado = false;
        let ultimo = 0;
        const criteriosTp4 = inventarioParticipanteSeguridadTp4(seguridad?.seleccionCalificada)?.map(caso => caso.criterio) ?? [];
        proceso.on('message', (peticion: unknown) => {
          turnoHijo = turnoHijo.then(async () => {
            if (!objeto(peticion) || peticion.id !== ++ultimo || typeof peticion.proposito !== 'string') throw fallo();
            const proposito = peticion.proposito;
            if (proposito === 'retener') {
              if (!registrado || !(inventarioFalla30(seguridad?.seleccionCalificada) ?? inventarioParticipanteSeguridadTp4(seguridad?.seleccionCalificada))) throw fallo();
              const motivo = leerRetencionFalla30(peticion.motivo);
              if (!motivo) throw fallo();
              if (retencion) return;
              retencion = motivo;
              trabajoBloqueado = true;
              if (!diagnostico && criteriosTp4.length) diagnostico = copiarDiagnosticoRetencionTp4(peticion.diagnostico, criteriosTp4);
              return;
            }
            if (proposito === 'diagnostico-retencion' && registrado && retencion && diagnostico) {
              // La evidencia posterior solo actualiza el diagnóstico del trabajo bloqueado.
              const posteriores = copiarFallosRetencionTp4(peticion.posteriores, criteriosTp4);
              diagnostico = { ...diagnostico, posteriores: [...diagnostico.posteriores, ...posteriores].slice(0, maxFallosRetencionTp4) };
              return;
            }
            let autorizado = false;
            if (!trabajoBloqueado && !trabajoCompletado && ejecutando && proceso.connected) {
              const actual = await identidadLinux(identidad.pid);
              await control.verificarBloqueo();
              if (actual.inicio === identidad.inicio && proceso.connected && !trabajoBloqueado && !control.perdida.aborted &&
                  custodiaVigente()) {
                if (proposito === 'acreditar' && !registrado) {
                  autorizado = acreditarParticipante({
                    marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
                  }, canal, solicitud, {
                    estado: () => 'activo',
                    registrar() { registrado = true; },
                  }, seguridad).aceptada;
                } else if (proposito === 'completado') {
                  const inventarioE = inventarioSeguridadPiloto(seguridad?.seleccionCalificada);
                  if (inventarioE) resultadosHijo = copiarResultadosAprobados(inventarioE, Array.isArray(peticion.resultados)
                    ? peticion.resultados : undefined);
                  autorizado = trabajoCompletado = requiereFinExplicito && registrado && !resultadosSinCierre && (!inventarioE || !!resultadosHijo);
                } else if (proposito === 'observar') {
                  const inventarioEstricto = inventarioFalla30(seguridad?.seleccionCalificada) ?? inventarioParticipanteSeguridadTp4(seguridad?.seleccionCalificada);
                  if (registrado && inventarioEstricto && !resultadosSinCierre && Array.isArray(peticion.resultados)) {
                    resultadosSinCierre = copiarResultadosSeguridad(inventarioEstricto, peticion.resultados);
                    autorizado = !!resultadosSinCierre;
                  }
                } else {
                  autorizado = registrado && (proposito === 'vigencia' || (seguridad
                    ? proposito === 'escuchar' && seguridad.capacidades.includes('escuchar') ||
                      proposito === 'peticion' && seguridad.capacidades.includes('escuchar') && seguridad.capacidades.includes('leer') ||
                      proposito === 'persistencia' && seguridad.capacidades.includes('leer') ||
                      (proposito === 'preparacion' || proposito === 'limpieza') && seguridad.capacidades.includes('preparar')
                    : propositos.includes(proposito) || (pedidos && proposito === 'escuchar')));
                }
              }
            }
            if (proceso.connected) proceso.send({ id: peticion.id, autorizado }, error => {
              if (error) trabajoBloqueado = true;
            });
          }).catch(() => {
            trabajoBloqueado = true;
            if (proceso.connected) proceso.disconnect();
          });
        });
        return { proceso: identidad };
      }
      case 'ejecutar':
        if (!sesion || !hijo?.connected || !solicitudHijo || ejecutando || trabajoBloqueado) throw fallo();
        await sesion.verificarBloqueo();
        await verificarRutaHistorica();
        ejecutando = true;
        await new Promise<void>((resolve, reject) => hijo?.send(
          { tipo: 'ejecutar', solicitud: solicitudHijo, inventario: inventarioAcreditado, ...(registroSeguridad && { registroSeguridad }) },
          error => error ? reject(fallo()) : resolve(),
        ));
        return { iniciado: true };
      case 'estado': {
        const cambioHijo = solicitudHijo?.seleccionCalificada?.cambio;
        if (finHijo && (cambioHijo === cambioTp4 || cambioHijo === cambioCa31)) await turnoHijo;
        return {
          ...(requiereFinExplicito && { completado: trabajoCompletado }),
          ...(trabajoCompletado && resultadosHijo && { resultados: resultadosHijo }),
          ...(resultadosSinCierre && { resultadosSinCierre }),
          ...(retencion && { retencion }),
          ...(diagnostico && { diagnostico }),
          terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true,
        };
      }
      case 'drenar': {
        const exitoObservado = !trabajoBloqueado && finHijo?.exitoso === true;
        trabajoBloqueado = true;
        if (!hijo || !solicitudHijo || !salidaHijo) throw fallo();
        if (hijo.connected) hijo.disconnect();
        drenajeConfirmado = false;
        const reloj = new AbortController();
        try {
          // El RPC del host vence a los 15 segundos. Un hijo que no sale deja
          // el drenaje incierto y permite al controlador atender la salida.
          await Promise.race([salidaHijo, esperar(5000, undefined, { signal: reloj.signal, ref: false })]);
        } finally {
          reloj.abort();
        }
        if (exitoObservado && !sesion?.perdida.aborted) {
          // tsx puede dejar vivo el servicio esbuild del propio control.
          // Su API pide la parada, pero la salida se comprueba en /proc.
          await detenerEsbuild();
          const limite = performance.now() + 500;
          for (;;) {
            const procesos = (await readdir('/proc')).filter(
              nombre => /^[0-9]+$/.test(nombre) && nombre !== String(process.pid),
            );
            let otros = false;
            for (const pid of procesos) {
              try {
                const stat = await readFile('/proc/' + pid + '/stat', 'utf8');
                const cierre = stat.lastIndexOf(')');
                const campos = stat.slice(cierre + 2).split(' ');
                const identidadValida = [
                  stat.startsWith(pid + ' ('),
                  cierre >= pid.length + 2,
                  stat[cierre + 1] === ' ',
                  /^[0-9]+$/.test(campos[19]),
                ].every(Boolean);
                // Solo un zombie identificado se considera terminado.
                if (!identidadValida) {
                  otros = true;
                  break;
                }
                if (campos[0] !== 'Z') {
                  otros = true;
                  break;
                }
              } catch {
                otros = true;
                break;
              }
            }
            if (!otros) {
              drenajeConfirmado = true;
              break;
            }
            if (performance.now() >= limite) break;
            await esperar(25);
          }
        }
        return { confirmado: drenajeConfirmado, proceso: solicitudHijo.proceso };
      }
      case 'catalogo':
        if (!sesion || !drenajeConfirmado) throw fallo();
        catalogoVacio = await sesion.sinOtrosBackends?.() === true;
        return { vacio: catalogoVacio };
      case 'liberar':
        if (!sesion || (hijo && (!drenajeConfirmado || !catalogoVacio))) throw fallo();
        await sesion.liberarBloqueo();
        return { liberado: true };
      case 'cerrar':
        if (!sesion) throw fallo();
        await sesion.cerrar();
        sesion = undefined;
        cerrado = true;
        return { cerrado: true };
      default: throw fallo();
    }
  }
  try {
    for await (const mensaje of mensajesPiloto(entrada)) {
      if (!objeto(mensaje) || mensaje.id !== siguiente++) throw fallo();
      try {
        const resultado = await atender(mensaje);
        await escribirPiloto(salida, { id: mensaje.id, ok: true, resultado });
        if (mensaje.tipo === 'salir') break;
      } catch {
        await escribirPiloto(salida, { id: mensaje.id, ok: false });
        throw fallo();
      }
    }
  } finally {
    if (hijo?.connected) hijo.disconnect();
    if (hijo && !finHijo && hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGTERM');
    if (sesion) await sesion.cerrar().catch(() => { throw fallo(); });
  }
}

if (require.main === module) {
  const seguridadE = process.argv[2] === argumentoHijoSeguridadE;
  const participante = seguridadE || process.argv[2] === '--participante';
  void (participante ? ejecutarHijoPiloto(process, undefined, seguridadE) : servirControlPiloto(process.stdin, process.stdout, process.env)).catch(() => {
    process.stderr.write('No se pudo mantener el control piloto.\n');
    process.exitCode = 1;
  }).finally(() => {
    if (participante && process.connected) process.disconnect();
    process.stdin.destroy();
  });
}
