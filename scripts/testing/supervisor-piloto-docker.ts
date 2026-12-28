import { entradaCoincide, evidenciaDockerCoincide, identificadorExplicito, type InventarioDocker, type PerfilTesting, type RutaTesting } from '../../src/testing/reserva-exclusiva';
import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
import { arrancarParticipante, coincidePlanSeguridadAutorizado, copiarPlanParticipante, type EntornoExplicito, type IdentidadProceso, type EfectosBootstrap, type SalidaBootstrap, type SolicitudParticipante } from './bootstrap-reserva';
import { copiarResultadosAprobados, inventarioSeguridadPiloto } from './admision-seguridad';
import { cambioCa31, cambioTp4 } from './registro-seguridad-tp4';
import { esHistoricoSeguridad } from './runner-seguridad';
import type { RegistroReserva } from './reserva-exclusiva';
import type { SesionControlVerificable } from './sesion-control';

type PerfilDocker = Extract<PerfilTesting, { readonly tipo: 'docker' }>;
type PlanParticipantePiloto = Omit<SolicitudParticipante, 'proceso'>;

export const seleccionPilotoDocker = Object.freeze({
  archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
  caso: 'CA-1: devuelve variedades distintas con descripción',
} as const);

export const opcionPedidosDocker = '--pedidos-ca19-ca20';
export const seleccionPedidosDocker = Object.freeze({
  archivo: 'tests/pedidos.test.ts',
  caso: 'CA-19 y CA-20 de pedidos',
} as const);
type SeleccionPiloto = typeof seleccionPilotoDocker | typeof seleccionPedidosDocker;
const capacidadesCatalogo = Object.freeze(['leer'] as const);
const capacidadesPedidos = Object.freeze(['leer', 'preparar', 'escuchar'] as const);

export function resolverSeleccionPiloto(opcion?: string): SeleccionPiloto {
  if (opcion === undefined) return seleccionPilotoDocker;
  if (opcion === opcionPedidosDocker) return seleccionPedidosDocker;
  throw new Error('La selección del piloto no está autorizada.');
}

export function capacidadesSeleccionPiloto(seleccion: SeleccionPiloto) {
  return seleccion === seleccionPedidosDocker ? capacidadesPedidos : capacidadesCatalogo;
}

export function coincideSeleccionPiloto(
  seleccion: SeleccionPiloto, archivos: unknown, capacidades: unknown, calificada?: unknown,
): boolean {
  const esperadas = capacidadesSeleccionPiloto(seleccion);
  return calificada === undefined && Array.isArray(archivos) && archivos.length === 1 && archivos[0] === seleccion.archivo &&
    Array.isArray(capacidades) && capacidades.length === esperadas.length &&
    esperadas.every((capacidad, indice) => capacidades[indice] === capacidad);
}

export interface EvidenciaPreflightDocker {
  readonly proyecto: string;
  readonly identidades: {
    readonly postgres: string;
    readonly control: string;
    readonly red: string;
    readonly volumen: string;
  };
  readonly registroHost: {
    readonly custodiaAcreditada: boolean;
    readonly filesystemLocal: boolean;
    readonly permisosPrivados: boolean;
  };
  readonly esquemaVerificado: boolean;
  readonly catalogoVacio: boolean;
}

interface ReservaPilotoDocker {
  readonly marca: MarcaPersistente;
  readonly sesion: SesionControlVerificable;
}

export interface ContextoPilotoDocker extends ReservaPilotoDocker {
  readonly solicitud: SolicitudParticipante;
}

export interface PuertosSupervisorPilotoDocker {
  // Observa el proyecto que ya aprovisionó el host, sin abrir conexiones PostgreSQL.
  inspeccionar(perfil: PerfilDocker): Promise<InventarioDocker>;
  // Acredita sobre el inventario inspeccionado. Las sondas de solo lectura
  // usan ese destino y cierran antes de devolver evidencia.
  preflight(
    perfil: PerfilDocker,
    ejecucion: string,
    inventarioAcreditado: Readonly<InventarioDocker>,
  ): Promise<EvidenciaPreflightDocker>;
  readonly registro: RegistroReserva & RegistroCierreReserva;
  conectarControl(
    perfil: PerfilDocker,
    inventario: InventarioDocker,
  ): Promise<SesionControlVerificable>;
  // Si el lanzamiento falla antes de devolver la identidad, este puerto conserva
  // el handle y se ocupa de detener el proceso. El supervisor conserva la marca.
  participante(contexto: ReservaPilotoDocker & { readonly solicitud: PlanParticipantePiloto }): {
    readonly proceso: IdentidadProceso;
    readonly entorno: EntornoExplicito;
    readonly efectos: EfectosBootstrap;
  } | Promise<{
    readonly proceso: IdentidadProceso;
    readonly entorno: EntornoExplicito;
    readonly efectos: EfectosBootstrap;
  }>;
  recorrido(contexto: ContextoPilotoDocker): ControlRecorrido;
  drenaje(contexto: ContextoPilotoDocker): PuertosDrenaje;
  readonly cierre: SupervisorCierreReserva;
}

export interface SolicitudPilotoDocker {
  readonly ejecucion: string;
  readonly perfil: PerfilDocker;
  readonly ruta: RutaTesting;
  readonly solicitud: PlanParticipantePiloto;
  readonly plazoCierreMs: number;
}

export interface ResultadoPilotoDocker {
  readonly admitida: boolean;
  readonly bootstrap?: SalidaBootstrap;
  readonly cierre?: ResultadoCierre;
  readonly etapa?: 'perfil' | 'registro' | 'control' | 'bloqueo' | 'bootstrap' | 'cierre';
}

// El host aprovisiona el proyecto antes de entrar en el supervisor.
export async function ejecutarPilotoDocker(
  solicitud: SolicitudPilotoDocker,
  puertos: PuertosSupervisorPilotoDocker,
  opcion?: string,
  planSeguridadAutorizado?: PlanParticipantePiloto,
  autoridadOperativa = false,
): Promise<ResultadoPilotoDocker> {
  const { ejecucion, perfil, ruta, plazoCierreMs, solicitud: plan } = solicitud;
  const planE = planSeguridadAutorizado && copiarPlanParticipante(planSeguridadAutorizado);
  const autorizado = planE && opcion === undefined && coincidePlanSeguridadAutorizado(planE, plan) ? planE : undefined;
  const historico = autoridadOperativa && esHistoricoSeguridad(autorizado?.seleccionCalificada);
  const cambio = plan.seleccionCalificada?.cambio;
  if (!autoridadOperativa && (cambio === cambioTp4 || cambio === cambioCa31)) return { admitida: false, etapa: 'perfil' };
  const inventarioE = inventarioSeguridadPiloto(autorizado?.seleccionCalificada);
  if (planE && !inventarioE && !historico) return { admitida: false, etapa: 'perfil' };
  const seleccionAprobada = inventarioE || historico ? undefined : resolverSeleccionPiloto(opcion);
  const rutaSuite = seleccionAprobada?.archivo ?? plan.seleccion[0];
  if (!identificadorExplicito(ejecucion) || !entradaCoincide(perfil, ruta) ||
    plan.ejecucion !== ejecucion || plan.modo !== 'test' || 'proceso' in plan ||
    plan.destino.instancia !== perfil.destino.instancia ||
    plan.destino.base !== perfil.destino.base ||
    (seleccionAprobada && !coincideSeleccionPiloto(seleccionAprobada, plan.seleccion, plan.capacidades, plan.seleccionCalificada))) {
    return { admitida: false, etapa: 'perfil' };
  }
  const asignacion = copiarPlanParticipante(plan);

  let inventario: InventarioDocker;
  try {
    inventario = await puertos.inspeccionar(perfil);
  } catch {
    return { admitida: false, etapa: 'perfil' };
  }

  if (!evidenciaDockerCoincide(perfil, inventario)) {
    return { admitida: false, etapa: 'perfil' };
  }

  let preflight: EvidenciaPreflightDocker;
  try {
    preflight = await puertos.preflight(perfil, ejecucion, inventario);
  } catch {
    return { admitida: false, etapa: 'perfil' };
  }

  if (!preflight) {
    return { admitida: false, etapa: 'perfil' };
  }

  const identidades = preflight.identidades;
  const recursos = identidades && [
    identidades.postgres,
    identidades.control,
    identidades.red,
    identidades.volumen,
  ];

  const controles = perfil.miembros.filter(miembro =>
    miembro !== perfil.contenedor &&
    !perfil.observadores.some(o => o.id === miembro)
  );

  if (!identificadorExplicito(preflight.proyecto) ||
    !recursos ||
    !recursos.every(identificadorExplicito) ||
    new Set(recursos).size !== recursos.length ||
    preflight.registroHost?.custodiaAcreditada !== true ||
    preflight.registroHost.filesystemLocal !== true ||
    preflight.registroHost.permisosPrivados !== true ||
    preflight.esquemaVerificado !== true ||
    preflight.catalogoVacio !== true ||
    inventario.proyecto !== preflight.proyecto ||
    inventario.contenedor !== identidades.postgres ||
    inventario.red !== identidades.red ||
    inventario.volumen !== identidades.volumen ||
    controles.length !== 1 ||
    identidades.control !== controles[0]) {
    return { admitida: false, etapa: 'perfil' };
  }

  let marca: MarcaPersistente;
  try {
    if (await puertos.registro.intentarCrear(perfil.destino, ejecucion) !== true) {
      return { admitida: false, etapa: 'registro' };
    }
    const propia = await puertos.registro.leer(perfil.destino);
    if (!propia || propia.ejecucion !== ejecucion ||
      propia.destino.instancia !== perfil.destino.instancia || propia.destino.base !== perfil.destino.base ||
      !identificadorExplicito(propia.revision)) return { admitida: false, etapa: 'registro' };
    marca = propia;
  } catch {
    return { admitida: false, etapa: 'registro' };
  }

  let sesion: SesionControlVerificable;
  try {
    sesion = await puertos.conectarControl(perfil, inventario);
    if (sesion.perdida.aborted || await sesion.validarDestino(perfil.destino) !== true) {
      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
      return { admitida: false, etapa: 'control' };
    }
    if (await sesion.intentarBloqueo([0x454245, 1]) !== true || sesion.perdida.aborted) {
      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
      return { admitida: false, etapa: 'bloqueo' };
    }
    await sesion.verificarBloqueo();
    if (sesion.perdida.aborted) return { admitida: false, etapa: 'bloqueo' };
  } catch {
    return { admitida: false, etapa: 'control' };
  }

  let configurado: Awaited<ReturnType<PuertosSupervisorPilotoDocker['participante']>>;
  let proceso: IdentidadProceso;
  try {
    if (sesion.perdida.aborted) throw new Error('La reserva se perdió antes de lanzar el participante.');
    configurado = await puertos.participante(Object.freeze({ marca, sesion, solicitud: asignacion }));
    proceso = Object.freeze({ ...configurado.proceso });
    if (!Number.isSafeInteger(proceso.pid) || proceso.pid <= 0 || !identificadorExplicito(proceso.inicio)) {
      throw new Error('No se pudo identificar el participante lanzado.');
    }
  } catch (error: unknown) {
    try { await sesion.cerrar(); } catch { /* La marca persiste sin evidencia de cierre. */ }
    throw error;
  }
  const contexto: ContextoPilotoDocker = Object.freeze({
    marca, sesion, solicitud: Object.freeze({ ...asignacion, proceso }),
  });
  let bootstrap: SalidaBootstrap;
  let falloSuite: unknown;
  let huboFalloSuite = false;
  try {
    const canal = configurado.efectos.canal;
    const efectos: EfectosBootstrap = {
      ...(canal ? { canal: { ...canal, desconexion: AbortSignal.any([canal.desconexion, sesion.perdida]) } } : {}),
      async instalarGuarda(participante) {
        if (sesion.perdida.aborted) throw new Error('La reserva se perdió antes de instalar la guarda.');
        await sesion.verificarBloqueo();
        await configurado.efectos.instalarGuarda(participante);
        if (sesion.perdida.aborted) throw new Error('La reserva se perdió durante la instalación de la guarda.');
      },
      async cargarSuite(seleccion) {
        if (sesion.perdida.aborted) throw new Error('La reserva se perdió antes de cargar la suite.');
        await sesion.verificarBloqueo();
        if (seleccion.length !== 1 || seleccion[0] !== rutaSuite) {
          throw new Error('La selección del piloto no está autorizada.');
        }
        try {
          const resultados = await configurado.efectos.cargarSuite(seleccion);
          if (sesion.perdida.aborted) throw new Error('La reserva se perdió durante la ejecución de la suite.');
          return resultados;
        } catch (error: unknown) {
          falloSuite = error;
          huboFalloSuite = true;
          throw error;
        }
      },
    };
    const entrada = { entorno: configurado.entorno, solicitud: contexto.solicitud };
    if (historico) {
      await efectos.cargarSuite(asignacion.seleccion);
      bootstrap = { codigoSalida: 0 };
    } else if (inventarioE) {
      // El hijo ya realizó el bootstrap acreditado. El host valida el resultado remoto antes del cierre.
      const observados = await efectos.cargarSuite(asignacion.seleccion);
      const resultados = copiarResultadosAprobados(inventarioE, observados ?? undefined);
      if (!resultados) throw new Error('No se acreditaron los resultados individuales del recorrido reservado.');
      bootstrap = { codigoSalida: 0, resultados };
    } else {
      bootstrap = await arrancarParticipante(entrada, efectos);
    }
  } catch (error: unknown) {
    falloSuite = error;
    huboFalloSuite = true;
    bootstrap = { codigoSalida: 1 };
  }

  let cierre: ResultadoCierre = { estado: 'retenida' };
  try {
    const recorrido = puertos.recorrido(contexto);
    if (recorrido.hijo.pid !== proceso.pid || recorrido.hijo.inicio !== proceso.inicio ||
      recorrido.marca.ejecucion !== marca.ejecucion || recorrido.marca.revision !== marca.revision ||
      recorrido.marca.destino.instancia !== marca.destino.instancia || recorrido.marca.destino.base !== marca.destino.base) {
      return { admitida: false, bootstrap, cierre, etapa: 'cierre' };
    }
    const recursos = puertos.drenaje(contexto);
    const senalCierre = AbortSignal.any([recursos.supervisorPerdido, sesion.perdida]);
    const drenaje: PuertosDrenaje = {
      ...recursos,
      supervisorPerdido: senalCierre,
      async inspeccionarCatalogo(marcaInspeccionada) {
        const catalogo = await recursos.inspeccionarCatalogo(marcaInspeccionada);
        if (!huboFalloSuite) return catalogo;
        return { ...catalogo, actividad: 'inesperada' };
      },
      sesion: {
        bloqueoPerdido: AbortSignal.any([recursos.sesion.bloqueoPerdido, sesion.perdida]),
        async liberarBloqueo(cancelacion) {
          if (cancelacion?.aborted || sesion.perdida.aborted) return 'incierto';
          await sesion.liberarBloqueo();
          return 'confirmado';
        },
        async cerrar(cancelacion) {
          if (cancelacion?.aborted || sesion.perdida.aborted) return 'incierto';
          await sesion.cerrar();
          return 'confirmado';
        },
      },
    };
    cierre = await puertos.cierre.drenar(recorrido, plazoCierreMs, drenaje);
    if (huboFalloSuite) {
      cierre = { estado: 'retenida' };
    }
  } catch {
    cierre = { estado: 'retenida' };
  }

  if (huboFalloSuite) throw falloSuite;
  if (bootstrap.codigoSalida !== 0) return { admitida: false, bootstrap, cierre, etapa: 'bootstrap' };
  return {
    admitida: cierre.estado === 'liberada', bootstrap, cierre,
    ...(cierre.estado === 'retenida' ? { etapa: 'cierre' as const } : {})
  };
}
