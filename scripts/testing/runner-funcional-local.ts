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
import { ejecutarConReserva, type PuertosReserva, type SolicitudReserva } from './reserva-exclusiva';
import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
import { capacidadesSeleccionPiloto, seleccionPedidosDocker } from './supervisor-piloto-docker';
import { crearPuertosPostgresControlLocal } from './transporte-postgres-sesion-control';
import { identificarProcesoLocal, vigilarArbolLocal } from './vigilancia-local';

const seleccionPedidos = [seleccionPedidosDocker.archivo];
const propositos = ['vigencia', 'escuchar', 'preparacion', 'peticion', 'persistencia', 'limpieza'];
type Custodia = Awaited<ReturnType<typeof abrirCustodiaLocal>>;
type LanzarHistorico = (argumentos: string[]) => Promise<{ success: boolean }>;

interface EjecucionLocal {
  readonly proceso: IdentidadProceso;
  readonly fin: Promise<boolean>;
  readonly backends: readonly IdentidadBackend[];
  readonly drenaje: Omit<PuertosDrenaje, 'inspeccionarCatalogo' | 'sesion'>;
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
        const cierre = await crearSupervisorCierre(puertos.registro).drenar({
          marca, hijo: proceso.proceso, descendientes: [], backends: proceso.backends,
        }, 22000, {
          ...proceso.drenaje,
          supervisorPerdido: AbortSignal.any([proceso.drenaje.supervisorPerdido, control.perdida]),
          async inspeccionarCatalogo() {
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
  return puertos.historico(['--import', 'tsx', '--test', '--test-concurrency=1',
    '--test-skip-pattern=^Pedidos reservados$', ...archivos]);
}

async function iniciarPedidos(
  marca: MarcaPersistente, sesion: SesionControlVerificable, custodia: Custodia, entorno: NodeJS.ProcessEnv,
  registro: RegistroCierreReserva,
): Promise<EjecucionLocal> {
  await custodia.verificar();
  sesion.perdida.throwIfAborted();
  const grupo = await vigilarArbolLocal(entorno);
  let proceso: ChildProcess;
  try {
    grupo.perdida.throwIfAborted();
    sesion.perdida.throwIfAborted();
    proceso = fork(join(__dirname, 'participante-pedidos-local.ts'), [], {
      execArgv: ['--import', 'tsx'], env: entorno, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
  } catch (error) {
    await grupo.confirmar();
    throw error;
  }
  const perdido = new AbortController();
  let terminado = false;
  let completado = false;
  let registrado = false;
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
  perdida.addEventListener('abort', interrumpir, { once: true });
  if (perdida.aborted) interrumpir();
  let observacion: Promise<void> | undefined;
  const vigilancia = setInterval(() => {
    observacion ??= custodia.verificar().catch(() => perdido.abort()).finally(() => { observacion = undefined; });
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
    const identidad = await identificarProcesoLocal(proceso.pid, entorno);
    const solicitud: SolicitudParticipante = {
      ejecucion: marca.ejecucion, destino: marca.destino, modo: 'test', proceso: identidad,
      seleccion: seleccionPedidos, capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker),
    };
    const canal = { etiqueta: String(identidad.pid), desconexion: perdida };
    proceso.on('message', (peticion: unknown) => {
      turno = turno.then(async () => {
        if (!objeto(peticion) || peticion.id !== ++ultimo || typeof peticion.proposito !== 'string' ||
            !proceso.connected || perdida.aborted || completado || !custodia.vigenteAhora()) throw new Error('Canal local revocado.');
        const vigente = await registro.leer(marca.destino);
        const propia = vigente?.ejecucion === marca.ejecucion && vigente.revision === marca.revision;
        const observados = propia ? await sesion.backendsParticipante?.(`origen-reserva-${marca.ejecucion}`) : undefined;
        const autorizado = observados && custodia.vigenteAhora() && !perdida.aborted && (peticion.proposito === 'acreditar' && !registrado
          ? acreditarParticipante({ marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal } },
            canal, solicitud, { estado: () => terminado ? 'terminado' : 'activo', registrar() { registrado = true; } }).aceptada
          : registrado && (propositos.includes(peticion.proposito) || peticion.proposito === 'completado'));
        if (!autorizado) throw new Error('Operación del participante local denegada.');
        for (const backend of observados) {
          if (!backends.some(({ pid, inicio }) => pid === backend.pid && inicio === backend.inicio)) backends.push(backend);
        }
        if (peticion.proposito === 'completado') completado = true;
        proceso.send({ id: peticion.id, autorizado: true }, error => { if (error) perdido.abort(); });
      }).catch(() => perdido.abort());
    });
    proceso.send({ tipo: 'ejecutar', solicitud, perfil: custodia.perfil, inventario: custodia.inventario }, error => {
      if (error) perdido.abort();
    });
    const plazo = new AbortController();
    const resultado = Promise.race([fin, esperar(90000, false, { ref: false, signal: plazo.signal })]).finally(() => plazo.abort());
    return {
      proceso: identidad, fin: resultado, cerrar, backends,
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
  } catch (error) {
    await cerrar();
    throw error;
  }
}

export async function ejecutarFuncionalLocal(archivos: string[], entorno: NodeJS.ProcessEnv, lanzar: LanzarHistorico): Promise<boolean> {
  const custodia = await abrirCustodiaLocal(entorno);
  const { perfil } = custodia;
  const reservado: NodeJS.ProcessEnv = {
    NODE_ENV: 'test', DB_HOST: perfil.ruta.host, DB_PORT: String(perfil.ruta.puerto),
    DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: entorno.DB_PASSWORD,
    SESSION_SECRET: entorno.SESSION_SECRET, SystemRoot: entorno.SystemRoot,
    TEMP: entorno.TEMP, TMP: entorno.TMP, USERPROFILE: entorno.USERPROFILE, PATH: entorno.PATH,
  };
  const explicito = Object.fromEntries(Object.entries(reservado).filter(([, valor]) => valor !== undefined));
  const password = explicito.DB_PASSWORD;
  if (!password || password.trim() !== password || !explicito.SESSION_SECRET ||
      ['NODE_ENV', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER'].some(clave => entorno[clave] !== explicito[clave]) ||
      process.execArgv.join(' ') !== '--import tsx') return false;

  const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(custodia.registro), randomUUID);
  const ejecucion = randomUUID();
  const salida = await ejecutarEntrada({
    recorrido: 'reservado', entorno: explicito, heredado: entorno, seleccion: seleccionPedidos, precargas: ['tsx'],
  }, { entornoReservado: explicito, seleccionReservada: seleccionPedidos, precargasPermitidas: ['tsx'] }, async () => {
    const exito = await ejecutarBateriaFuncionalLocal(archivos, { ejecucion, perfil, ruta: perfil.ruta }, {
      registro,
      async inventarioLocal() { await custodia.verificar(); return custodia.inventario; },
      conectarControl: () => conectarSesionControl({ destino: perfil.destino, ruta: perfil.ruta, usuario: 'origen_test_app', password },
        crearPuertosPostgresControlLocal(perfil, custodia.inventario)),
      iniciarPedidos: (marca, sesion) => iniciarPedidos(marca, sesion, custodia, explicito, registro),
      async historico(argumentos) {
        // La fase delegada usa la misma barrera de admisión para excluir otras corridas en el destino.
        const delegacion = randomUUID();
        await custodia.verificar();
        if (!await registro.intentarCrear(perfil.destino, delegacion)) return false;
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
