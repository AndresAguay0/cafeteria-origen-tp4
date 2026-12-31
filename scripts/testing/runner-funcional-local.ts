import { fork } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { acreditarParticipante, ejecutarEntrada, type IdentidadProceso, type SolicitudParticipante } from './bootstrap-reserva';
import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
import { crearSupervisorCierre, type IdentidadBackend, type MarcaPersistente, type RegistroCierreReserva, type PuertosDrenaje } from './cierre-reserva';
import { abrirCustodiaLocal, objeto } from './custodia-postgres-local';
import { crearRegistroPersistente } from './registro-persistente';
import { acreditarSesionReserva, ejecutarConReserva, type PuertosReserva, type SolicitudReserva } from './reserva-exclusiva';
import { argumentosHistoricos } from './seleccion-funcional';
import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
import { capacidadesSeleccionPiloto, seleccionPedidosDocker } from './supervisor-piloto-docker';
import { crearPuertosPostgresControlLocal } from './transporte-postgres-sesion-control';
import { identificarProcesoLocal, vigilarArbolLocal } from './vigilancia-local';
import { abrirAmbitoLinux } from './vigilancia-local-linux';
import { ambitoMigracionFuncional, archivoMigracionFuncional, capacidadesMigracionFuncional } from '../../tests/adopcion-reserva-migracion-funcional-tp4';
import { resultadosMigracionCompletos, titulosMigracion, type ResultadoMigracion } from '../../tests/migracion-funcional-recorrido';
import { supervisarMigracionFuncional } from './supervisor-migracion-funcional';
import { copiarFallosRetencionTp4, maxFallosRetencionTp4 } from '../../src/testing/vigencia-http-reservada';

const criteriosMigracion = titulosMigracion.map(titulo => titulo.split(':', 1)[0]);

export function crearRegistroDiagnosticoMigracion(diagnosticar: (mensaje: string) => void) {
  let cantidad = 0;
  return (causa: unknown, escuchaAutorizada: boolean) => {
    if (cantidad >= maxFallosRetencionTp4) return;
    const [fallo] = copiarFallosRetencionTp4([causa], escuchaAutorizada ? criteriosMigracion : []);
    if (!fallo || fallo.variante) return;
    const orden = cantidad++ === 0 ? 'primera causa' : 'fallo posterior';
    diagnosticar(`Migración funcional · ${orden} · ${fallo.criterio ?? 'selección'} · ${fallo.origen} · ${fallo.etapa} · ${fallo.categoria}`);
  };
}

const seleccionPedidos = [seleccionPedidosDocker.archivo];
const propositos = ['vigencia', 'escuchar', 'preparacion', 'peticion', 'persistencia', 'limpieza'];
const propositosDiagnosticoMigracion = [...propositos, 'acreditar', 'completado', 'resultado-migracion'];
type Custodia = Awaited<ReturnType<typeof abrirCustodiaLocal>>;
type LanzarHistorico = (argumentos: string[]) => Promise<{ success: boolean }>;
type AmbitoLinux = Awaited<ReturnType<typeof abrirAmbitoLinux>>;

interface EjecucionLocal {
  readonly proceso: IdentidadProceso;
  readonly fin: Promise<boolean>;
  readonly backends: readonly IdentidadBackend[];
  readonly drenaje: Omit<PuertosDrenaje, 'inspeccionarCatalogo' | 'sesion'>;
  verificarCustodia?(): Promise<void>;
  cerrar(): Promise<void>;
}

interface PuertosFuncionalLocal {
  readonly registro: PuertosReserva['registro'] & RegistroCierreReserva;
  inventarioLocal: PuertosReserva['inventarioLocal'];
  conectarControl(): Promise<SesionControlVerificable>;
  iniciarPedidos(marca: MarcaPersistente, sesion: SesionControlVerificable): Promise<EjecucionLocal>;
  historico(argumentos: string[]): Promise<boolean>;
  diagnosticar(mensaje: string): void;
}

export async function ejecutarBateriaFuncionalLocal(
  archivos: readonly string[], solicitud: SolicitudReserva, puertos: PuertosFuncionalLocal,
): Promise<boolean> {
  if (solicitud.perfil.tipo !== 'local' || archivos.filter(archivo => archivo === seleccionPedidos[0]).length !== 1 ||
      new Set(archivos).size !== archivos.length) return false;
  let sesion: SesionControlVerificable | undefined;
  let recorrido: EjecucionLocal | undefined;
  let liberada = false;
  try {
    const resultado = await ejecutarConReserva(solicitud, {
      inventarioLocal: puertos.inventarioLocal,
      async inventarioDocker() { throw new Error('La batería requiere un perfil local.'); },
      registro: puertos.registro,
      async conectarControl() { return sesion = await puertos.conectarControl(); },
      async ejecutarSuite() {
        const control = sesion;
        const marca = await puertos.registro.leer(solicitud.perfil.destino);
        if (!marca || marca.ejecucion !== solicitud.ejecucion || !control || control.perdida.aborted ||
            !await control.sinOtrosBackends?.()) throw new Error('No se acreditó la sesión ni el ámbito exclusivo de pedidos.');
        const proceso = recorrido = await puertos.iniciarPedidos(marca, control);
        const exitoso = await proceso.fin;
        const cierre = await crearSupervisorCierre({
          ...puertos.registro,
          async retirarSiCoincide(actual, cancelacion) {
            await proceso.verificarCustodia?.();
            return puertos.registro.retirarSiCoincide(actual, cancelacion);
          },
        }).drenar({
          marca, hijo: proceso.proceso, descendientes: [], backends: proceso.backends,
        }, 22000, {
          ...proceso.drenaje,
          supervisorPerdido: AbortSignal.any([proceso.drenaje.supervisorPerdido, control.perdida]),
          async inspeccionarCatalogo() {
            await proceso.verificarCustodia?.();
            const vacio = await control.sinOtrosBackends?.();
            return { activos: [], visibilidad: vacio ? 'completa' : 'parcial', actividad: exitoso && vacio ? 'ninguna' : 'desconocida' };
          },
          sesion: {
            bloqueoPerdido: control.perdida,
            async liberarBloqueo() { await control.liberarBloqueo(); return 'confirmado'; },
            async cerrar() { await control.cerrar(); return 'confirmado'; },
          },
        });
        liberada = cierre.estado === 'liberada';
        if (!exitoso) puertos.diagnosticar('Falló la selección reservada CA-19 y CA-20 de pedidos.');
        if (!liberada) puertos.diagnosticar('No se confirmó la liberación del destino local.');
      },
    });
    if (!resultado.admitida) {
      puertos.diagnosticar(`La admisión local se rechazó en la etapa ${resultado.etapa}.`);
      return false;
    }
  } catch {
    puertos.diagnosticar('Se interrumpió el recorrido reservado de pedidos.');
    return false;
  } finally {
    if (!liberada) {
      try { await recorrido?.cerrar(); } catch { puertos.diagnosticar('Cierre del participante sin confirmar.'); }
      try { await sesion?.cerrar(); } catch { puertos.diagnosticar('Cierre de la sesión de control sin confirmar.'); }
    }
  }
  if (!liberada) return false;
  return puertos.historico(argumentosHistoricos(archivos));
}

async function iniciarParticipanteLocal(
  marca: MarcaPersistente, sesion: SesionControlVerificable, custodia: Custodia, entorno: NodeJS.ProcessEnv,
  registro: RegistroCierreReserva, linux: AmbitoLinux | undefined, migracion: boolean,
) {
  await custodia.verificar();
  sesion.perdida.throwIfAborted();
  const grupo = linux ?? await vigilarArbolLocal(entorno);
  let proceso: ChildProcess;
  try {
    grupo.perdida.throwIfAborted();
    sesion.perdida.throwIfAborted();
    const entrada = migracion ? 'participante-migracion-funcional-local.ts' : 'participante-pedidos-local.ts';
    proceso = fork(join(__dirname, entrada), [], {
      execArgv: ['--import', 'tsx'], env: entorno, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      ...linux?.opcionesFork,
    });
  } catch (error) {
    await grupo.confirmar();
    throw error;
  }
  const perdido = new AbortController();
  let terminado = false;
  let completado = false;
  let registrado = false;
  let autorizoEscucha = false;
  const resultadosMigracion: ResultadoMigracion[] = [];
  const registrarDiagnostico = crearRegistroDiagnosticoMigracion(mensaje => console.error(mensaje));
  const backends: IdentidadBackend[] = [];
  let ultimo = 0;
  let turno = Promise.resolve();
  let confirmacionArbol: Promise<boolean> | undefined;
  const fin = new Promise<boolean>(resolve => {
    proceso.once('close', (codigo, senal) => {
      terminado = true;
      resolve(codigo === 0 && senal === null && completado && !perdido.signal.aborted);
    });
    proceso.on('error', () => perdido.abort());
    proceso.once('disconnect', () => { if (!completado) perdido.abort(); });
  });
  const perdida = AbortSignal.any([perdido.signal, sesion.perdida, grupo.perdida]);
  const interrumpir = () => { if (proceso.connected) proceso.disconnect(); };
  const revocar = () => {
    if (migracion && !terminado && (sesion.perdida.aborted || grupo.perdida.aborted)) {
      registrarDiagnostico({ origen: 'participante', etapa: 'cierre', categoria: 'reserva-perdida' }, autorizoEscucha);
    }
    interrumpir();
    if (linux && !terminado) {
      proceso.kill('SIGKILL');
      void linux.confirmar(true);
    }
  };
  perdida.addEventListener('abort', revocar, { once: true });
  if (perdida.aborted) revocar();
  let observacion: Promise<void> | undefined;
  const vigilancia = setInterval(() => {
    observacion ??= custodia.verificar().catch(() => {
      if (migracion && !terminado && !perdida.aborted) {
        registrarDiagnostico({ origen: 'participante', etapa: 'cierre', categoria: 'reserva-perdida' }, autorizoEscucha);
      }
      perdido.abort();
    }).finally(() => { observacion = undefined; });
  }, 1500);
  async function cerrarArbol() {
    clearInterval(vigilancia);
    await observacion;
    return confirmacionArbol ??= grupo.confirmar();
  }
  async function cerrar() {
    interrumpir();
    if (!terminado) proceso.kill();
    await cerrarArbol();
  }
  try {
    if (!proceso.pid || !proceso.connected) throw new Error('No se pudo lanzar el participante local.');
    const identidad = linux ? await linux.admitir(proceso) : await identificarProcesoLocal(proceso.pid, entorno);
    const solicitud: SolicitudParticipante = {
      ejecucion: marca.ejecucion, destino: marca.destino, modo: 'test', proceso: identidad,
      seleccion: migracion ? [archivoMigracionFuncional] : seleccionPedidos,
      capacidades: migracion ? capacidadesMigracionFuncional : capacidadesSeleccionPiloto(seleccionPedidosDocker),
    };
    const canal = { etiqueta: String(identidad.pid), desconexion: perdida };
    proceso.on('message', (peticion: unknown) => {
      if (migracion && objeto(peticion) && peticion.proposito === 'diagnostico-migracion') {
        // Solo observación del hijo asignado. No responde ni modifica la autorización o el cierre.
        if (!terminado && !completado) registrarDiagnostico(peticion.causa, autorizoEscucha);
        return;
      }
      let etapa = 'canal';
      turno = turno.then(async () => {
        if (!objeto(peticion) || peticion.id !== ++ultimo || typeof peticion.proposito !== 'string' ||
            !proceso.connected || perdida.aborted || completado || !custodia.vigenteAhora()) throw new Error('Canal local revocado.');
        etapa = 'ambito-linux';
        await linux?.verificar();
        etapa = 'marca';
        const vigente = await registro.leer(marca.destino);
        const propia = vigente?.ejecucion === marca.ejecucion && vigente.revision === marca.revision;
        if (propia) etapa = 'backends';
        const observados = propia ? await sesion.backendsParticipante?.(`origen-reserva-${marca.ejecucion}`) : undefined;
        if (observados) etapa = 'autorizacion';
        const autorizado = observados && custodia.vigenteAhora() && !perdida.aborted && (peticion.proposito === 'acreditar' && !registrado
          ? acreditarParticipante({ marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal } },
            canal, solicitud, { estado: () => terminado ? 'terminado' : 'activo', registrar() { registrado = true; } }).aceptada
          : registrado && (propositos.includes(peticion.proposito) || peticion.proposito === 'completado' ||
            migracion && autorizoEscucha && peticion.proposito === 'resultado-migracion'));
        if (!autorizado) throw new Error('Operación del participante local denegada.');
        for (const backend of observados) {
          if (!backends.some(({ pid, inicio }) => pid === backend.pid && inicio === backend.inicio)) backends.push(backend);
        }
        if (peticion.proposito === 'escuchar') autorizoEscucha = true;
        if (peticion.proposito === 'resultado-migracion') {
          etapa = 'resultado';
          const resultado = peticion.resultadoMigracion;
          const esperado = titulosMigracion[resultadosMigracion.length];
          if (!esperado || !objeto(resultado) || resultado.nombre !== esperado || resultado.nivel !== 0 ||
              typeof resultado.aprobado !== 'boolean' || typeof resultado.omitido !== 'boolean') {
            throw new Error('Resultado de Node fuera del inventario funcional reservado.');
          }
          resultadosMigracion.push({ nombre: esperado, nivel: 0, aprobado: resultado.aprobado, omitido: resultado.omitido });
          const estado = resultado.omitido ? 'omitido' : resultado.aprobado ? 'aprobado' : 'fallido';
          console.log(`${esperado} · ${estado}`);
        }
        if (peticion.proposito === 'completado') {
          etapa = 'cierre';
          if (migracion && !resultadosMigracionCompletos(resultadosMigracion)) throw new Error('Faltan resultados funcionales acreditados.');
          completado = true;
        }
        etapa = 'respuesta';
        proceso.send({ id: peticion.id, autorizado: true }, error => { if (error) perdido.abort(); });
      }).catch(() => {
        if (migracion && !terminado && !perdida.aborted) {
          const recibido = objeto(peticion) ? peticion.proposito : undefined;
          const proposito = typeof recibido === 'string' && propositosDiagnosticoMigracion.includes(recibido) ? recibido : 'desconocido';
          const ultimoResultado = criteriosMigracion[resultadosMigracion.length - 1] ?? 'ninguno';
          try {
            console.error(`Migración funcional · rechazo IPC · ${etapa} · ${proposito} · último resultado ${ultimoResultado}`);
          } catch { /* Un fallo del diagnóstico no impide revocar. */ }
        }
        perdido.abort();
      });
    });
    proceso.send({ tipo: 'ejecutar', solicitud, perfil: custodia.perfil, inventario: custodia.inventario }, error => {
      if (error) perdido.abort();
    });
    const plazo = new AbortController();
    const resultado = Promise.race([fin, esperar(90000, false, { ref: false, signal: plazo.signal })]).finally(() => plazo.abort());
    const recorrido: EjecucionLocal = {
      proceso: identidad, fin: resultado, cerrar, backends,
      verificarCustodia: linux ? () => custodia.verificar() : undefined,
      drenaje: {
        supervisorPerdido: perdida,
        reloj: { programar(ms, vencer) { const reloj = setTimeout(vencer, ms); return () => clearTimeout(reloj); } },
        async bloquearTrabajo() { interrumpir(); return 'confirmado'; },
        async cerrarHijo() { return await resultado ? identidad : undefined; },
        async cerrarArbol() {
          const confirmado = await cerrarArbol();
          return { raiz: identidad, cobertura: confirmado ? 'completa' : 'incompleta', cerrados: confirmado ? [identidad] : [], pendientes: [] };
        },
        async cerrarListeners() { return await resultado ? 'confirmado' : 'incierto'; },
        async cerrarPools() { return await resultado ? 'confirmado' : 'incierto'; },
        async cerrarConexiones() { return await resultado ? 'confirmado' : 'incierto'; },
      },
    };
    return { ...recorrido,
      finMigracion: resultado.then(exito => exito && migracion ? [...resultadosMigracion] : undefined) };
  } catch (error) {
    await cerrar();
    throw error;
  }
}

export async function ejecutarFuncionalLocal(archivos: string[], entorno: NodeJS.ProcessEnv, lanzar: LanzarHistorico): Promise<boolean> {
  return ejecutarLocal(archivos, entorno, lanzar);
}

export async function ejecutarMigracionFuncionalLocal(entorno: NodeJS.ProcessEnv): Promise<boolean> {
  if (entorno.NODE_ENV !== 'test' || !entorno.ORIGEN_RESERVA_LOCAL) return false;
  return ejecutarLocal([archivoMigracionFuncional], entorno);
}

async function ejecutarLocal(archivos: string[], entorno: NodeJS.ProcessEnv, lanzar?: LanzarHistorico): Promise<boolean> {
  const migracion = lanzar === undefined;
  const seleccionReservada = migracion ? [archivoMigracionFuncional] : seleccionPedidos;
  const custodia = migracion
    ? await abrirCustodiaLocal(entorno, ambitoMigracionFuncional)
    : await abrirCustodiaLocal(entorno);
  const { perfil } = custodia;
  const reservado: NodeJS.ProcessEnv = {
    NODE_ENV: 'test', DB_HOST: perfil.ruta.host, DB_PORT: String(perfil.ruta.puerto),
    DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: entorno.DB_PASSWORD,
    SESSION_SECRET: entorno.SESSION_SECRET,
    ...(migracion ? {
      TEST_RESET_TOKEN: entorno.TEST_RESET_TOKEN,
      TEST_CLIENT_PASSWORD: entorno.TEST_CLIENT_PASSWORD,
      TEST_BARISTA_PASSWORD: entorno.TEST_BARISTA_PASSWORD,
    } : {}),
    ...(custodia.sistema === 'linux' ? { PATH: '/usr/bin:/bin' } : {
      SystemRoot: entorno.SystemRoot, TEMP: entorno.TEMP, TMP: entorno.TMP, USERPROFILE: entorno.USERPROFILE, PATH: entorno.PATH,
    }),
  };
  const explicito = Object.fromEntries(Object.entries(reservado).filter(([, valor]) => valor !== undefined));
  const password = explicito.DB_PASSWORD;
  if (!password || password.trim() !== password || !explicito.SESSION_SECRET ||
      ['NODE_ENV', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER'].some(clave => entorno[clave] !== explicito[clave]) ||
      process.execArgv.join(' ') !== '--import tsx') return false;

  const ambitos: AmbitoLinux[] = [];
  async function preparar(tramo: 'reservado' | 'historico') {
    if (custodia.sistema !== 'linux') return undefined;
    const ambito = await abrirAmbitoLinux(tramo, custodia.participante);
    let cierre: Promise<boolean> | undefined;
    const supervisado = { ...ambito, confirmar: (forzar = false) => {
      if (forzar && cierre) return ambito.confirmar(true);
      return cierre ??= ambito.confirmar(forzar);
    } };
    ambitos.push(supervisado);
    return supervisado;
  }
  try {
    const pedidosLinux = await preparar('reservado');
    const historicoLinux = migracion ? undefined : await preparar('historico');
    return await ejecutar(password, pedidosLinux, historicoLinux);
  } catch (error) {
    if (custodia.sistema !== 'linux') throw error;
    console.error('Falló la acreditación, ejecución o supervisión local Linux.');
    return false;
  } finally {
    await Promise.all(ambitos.map(ambito => ambito.confirmar()));
  }

  async function ejecutar(password: string, pedidosLinux?: AmbitoLinux, historicoLinux?: AmbitoLinux) {
    const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(custodia.registro), randomUUID);
    const ejecucion = randomUUID();
    const conectar = () => conectarSesionControl({ destino: perfil.destino, ruta: perfil.ruta, usuario: 'origen_test_app', password },
      crearPuertosPostgresControlLocal(perfil, custodia.inventario));
    const heredado = { ...entorno };
    // En Linux el PATH de npm pertenece al supervisor. Los participantes reciben el PATH explícito.
    if (custodia.sistema === 'linux') delete heredado.PATH;
    const salida = await ejecutarEntrada({
      recorrido: 'reservado', entorno: explicito, heredado, seleccion: seleccionReservada, precargas: ['tsx'],
    }, { entornoReservado: explicito, seleccionReservada, precargasPermitidas: ['tsx'] }, async () => {
      if (!lanzar) {
        const exito = await supervisarMigracionFuncional(archivos, { ejecucion, perfil, ruta: perfil.ruta }, {
          registro,
          async inventarioLocal() {
            await custodia.verificar();
            await pedidosLinux?.verificar();
            return custodia.inventario;
          },
          async conectarControl() {
            await custodia.verificar();
            await pedidosLinux?.verificar();
            return conectar();
          },
          async iniciar(marca, sesion) {
            const hijo = await iniciarParticipanteLocal(marca, sesion, custodia, explicito, registro, pedidosLinux, true);
            return { ...hijo, fin: hijo.finMigracion, verificarCustodia: () => custodia.verificar() };
          },
        });
        return exito ? { codigoSalida: 0 } : { codigoSalida: 1 };
      }
      const exito = await ejecutarBateriaFuncionalLocal(archivos, { ejecucion, perfil, ruta: perfil.ruta }, {
        registro,
        async inventarioLocal() {
          await custodia.verificar();
          await Promise.all([pedidosLinux?.verificar(), historicoLinux?.verificar()]);
          return custodia.inventario;
        },
        async conectarControl() {
          if (pedidosLinux && historicoLinux) {
            await custodia.verificar();
            await Promise.all([pedidosLinux.verificar(), historicoLinux.verificar()]);
          }
          return conectar();
        },
        iniciarPedidos: (marca, sesion) => iniciarParticipanteLocal(marca, sesion, custodia, explicito, registro, pedidosLinux, false),
        async historico(argumentos) {
          // La fase delegada usa la misma barrera de admisión para excluir otras corridas en el destino.
          const delegacion = randomUUID();
          await custodia.verificar();
          await historicoLinux?.verificar();
          if (!await registro.intentarCrear(perfil.destino, delegacion)) return false;
          if (historicoLinux) {
            const marca = await registro.leer(perfil.destino);
            if (!marca || marca.ejecucion !== delegacion) return false;
            const revision = marca.revision;
            const perdida = new AbortController();
            async function verificar() {
              await custodia.verificar();
              const actual = await registro.leer(perfil.destino);
              if (actual?.revision !== revision || actual.ejecucion !== delegacion) throw new Error('Cambió la marca histórica.');
            }
            let observacion: Promise<void> | undefined;
            const reloj = setInterval(() => {
              observacion ??= verificar().catch(() => perdida.abort()).finally(() => { observacion = undefined; });
            }, 1500);
            let exito = false;
            try {
              await verificar();
              perdida.signal.throwIfAborted();
              exito = await historicoLinux.ejecutar(argumentos, explicito, perdida.signal);
            } finally {
              clearInterval(reloj);
              await observacion;
              const cierre = await historicoLinux.confirmar();
              exito = exito && cierre && !perdida.signal.aborted;
            }
            if (!exito) return false;
            await verificar();
            const control = await conectar();
            const cancelacion = AbortSignal.any([historicoLinux.perdida, perdida.signal, control.perdida]);
            try {
              if (await acreditarSesionReserva(control, perfil.destino) || !await control.sinOtrosBackends?.()) {
                throw new Error('No se confirmó la ausencia de backends del tramo histórico.');
              }
              cancelacion.throwIfAborted();
              await control.liberarBloqueo();
            } finally {
              await control.cerrar();
            }
            await verificar();
            return registro.retirarSiCoincide(marca, cancelacion);
          }
          const grupo = await vigilarArbolLocal(entorno);
          let resultado: { success: boolean };
          try { resultado = await lanzar(argumentos); }
          finally { if (!await grupo.confirmar()) throw new Error('No se confirmó el cierre de la delegación histórica.'); }
          if (!resultado.success || grupo.perdida.aborted || !await registro.retirarPropia(perfil.destino, delegacion)) {
            console.error('La delegación histórica falló o su marca quedó sin liberar.');
            return false;
          }
          return true;
        },
        diagnosticar: mensaje => console.error(mensaje),
      });
      return exito ? { codigoSalida: 0 } : { codigoSalida: 1 };
    });
    if (salida.codigoSalida !== 0) console.error('La activación funcional local no se completó.');
    return salida.codigoSalida === 0;
  }
}
