import { verificarPrivilegiosTesting, type ClienteTesting } from './aislamiento';
import type { DestinoCanonico, RutaTesting } from './reserva-exclusiva';
import { identificadorExplicito } from './reserva-exclusiva';
import { conCausaRetencionTp4, type CausaRetencionTp4 } from './vigencia-http-reservada';

export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
export type MotivoPerdida = 'canal' | 'bloqueo' | 'destino' | 'privilegios' | 'frontera' | 'actividad';

export interface OperacionReservada {
  readonly proposito: PropositoOperacion;
  readonly sql: string;
  readonly parametros: readonly unknown[];
  readonly tokenReset?: string;
}

export interface EvidenciaConexion {
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
}

export type RechazoSqlConfirmado = {
  readonly estado: 'rechazo-sql-confirmado';
  readonly transaccion: 'abortada';
  readonly error: unknown;
};

// El catálogo y el despacho pertenecen al mismo cliente efectivo.
export interface ConexionReservada extends Pick<ClienteTesting, 'query'> {
  identificar(): Promise<EvidenciaConexion | undefined>;
  // Resolver significa que el cliente recibió una confirmación concluyente.
  enviar(operacion: OperacionReservada): Promise<void | RechazoSqlConfirmado>;
  devolver(descartar: boolean): Promise<void>;
}

export interface FuenteConexionReservada {
  readonly via: 'pool-directo' | 'prestamo' | 'directa';
  adquirir(): Promise<ConexionReservada>;
}

export interface ContextoOperaciones {
  readonly ejecucion: string;
  readonly participante: string;
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
  readonly usuario: string;
  readonly capacidades: readonly PropositoOperacion[];
}

export interface SesionOperaciones {
  readonly perdida: AbortSignal;
  comprobar(solicitud: {
    readonly contexto: ContextoOperaciones;
    readonly cliente: ConexionReservada;
    readonly proposito: PropositoOperacion;
  }): Promise<'vigente' | 'no-registrado' | 'denegado'>;
  invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void;
}

export interface IdentidadRecurso {
  readonly id: string;
  readonly propietario: string;
}

export interface LimpiezaReservada {
  readonly esperado: IdentidadRecurso;
  // Un adaptador operativo debe hacer esta lectura por acceso acreditado de la guarda,
  // usando un cliente registrado. Este puerto no habilita conexiones por fuera de ella.
  identificar(): Promise<readonly IdentidadRecurso[]>;
  readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
  readonly fuente: FuenteConexionReservada;
}

type MotivoRetencion = 'escritura-incierta' | 'propiedad-dudosa' | 'limpieza-pendiente' | 'cierre';
type CausaCaso = 'caso' | 'reserva-perdida' | 'conexion-incompatible' | MotivoRetencion;
type Causa = { readonly etapa: CausaCaso; readonly error?: unknown };

export interface InformeCasoReservado {
  readonly codigoSalida: 0 | 1;
  // Uso interno. El puerto de diagnóstico solo recibe códigos.
  readonly causas: readonly { readonly etapa: CausaCaso; readonly error?: unknown }[];
}

export interface PuertosOperaciones {
  readonly sesion: SesionOperaciones;
  retenerBarrera(motivo: MotivoRetencion): void;
  diagnosticar(etapa: CausaCaso): void;
}

export type ResultadoOperacion =
  | { readonly estado: 'confirmada' }
  | RechazoSqlConfirmado
  | { readonly estado: 'rechazada'; readonly motivo: 'conexion' | 'capacidad' | 'no-registrado' | 'reserva' }
  | { readonly estado: 'incierta' };

export interface GuardaOperacionesReservadas {
  ejecutar(operacion: OperacionReservada, fuente: FuenteConexionReservada, ambito?: AbortSignal): Promise<ResultadoOperacion>;
  terminarCaso(caso: {
    readonly errorOriginal?: unknown;
    readonly limpieza?: LimpiezaReservada;
  }): Promise<InformeCasoReservado>;
}

function coincideConexion(contexto: ContextoOperaciones, evidencia: EvidenciaConexion | undefined): boolean {
  const { destino, ruta } = contexto;
  return identificadorExplicito(destino.instancia) && identificadorExplicito(destino.base) &&
    identificadorExplicito(ruta.host) && typeof ruta.puerto === 'number' &&
    Number.isInteger(ruta.puerto) && ruta.puerto > 0 && ruta.puerto <= 65535 &&
    evidencia?.destino?.instancia === destino.instancia && evidencia.destino.base === destino.base &&
    evidencia.ruta?.host === ruta.host && evidencia.ruta.puerto === ruta.puerto;
}

function motivoObservable(razon: unknown): MotivoPerdida {
  switch (razon) {
    case 'canal': case 'bloqueo': case 'destino': case 'privilegios': case 'frontera': case 'actividad':
      return razon;
    default:
      return 'actividad';
  }
}

type ResultadoEnvio = { readonly confirmado: true; readonly rechazo?: RechazoSqlConfirmado } |
  { readonly confirmado: false; readonly error?: unknown };

async function esperarEnvio(
  cliente: ConexionReservada, operacion: OperacionReservada, perdida: AbortSignal,
): Promise<ResultadoEnvio> {
  let turno: NodeJS.Immediate | undefined;
  let sinRespuesta: () => void = () => undefined;
  const desconexion = new Promise<ResultadoEnvio>(resolve => {
    // Conserva un error del transporte que llega junto con la señal. Si el transporte
    // sigue pendiente, la pérdida basta para dejar de esperar una confirmación.
    sinRespuesta = () => { turno = setImmediate(() => resolve({ confirmado: false })); };
  });
  perdida.addEventListener('abort', sinRespuesta, { once: true });
  try {
    const envio = cliente.enviar(operacion).then<ResultadoEnvio, ResultadoEnvio>(
      rechazo => ({ confirmado: true, rechazo: rechazo || undefined }), error => ({ confirmado: false, error }),
    );
    return await Promise.race([envio, desconexion]);
  } catch (error) {
    return { confirmado: false, error };
  } finally {
    perdida.removeEventListener('abort', sinRespuesta);
    if (turno !== undefined) clearImmediate(turno);
  }
}

export function crearGuardaOperaciones(
  acreditado: ContextoOperaciones,
  puertos: PuertosOperaciones,
): GuardaOperacionesReservadas {
  const contexto: ContextoOperaciones = Object.freeze({
    ...acreditado,
    destino: Object.freeze({ ...acreditado.destino }),
    ruta: Object.freeze({ ...acreditado.ruta }),
    capacidades: Object.freeze([...acreditado.capacidades]),
  });
  const { sesion } = puertos;
  const { perdida } = sesion;
  const rechazoReserva = { estado: 'rechazada', motivo: 'reserva' } as const;
  const fallosReserva: Causa[] = [];
  const fallosEscritura: Causa[] = [];
  const fallosCierre: Causa[] = [];
  let invalidada = false;
  let perdidaObservada = false;
  let barreraRetenida = false;
  const pendientesDeReversion = new WeakSet<ConexionReservada>();

  function invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
    if (invalidada) return;
    invalidada = true;
    try {
      sesion.invalidar(motivo);
    } catch (error) {
      fallosReserva.push({ etapa: 'reserva-perdida', error });
    }
  }

  function vigente(envioIncierto = false): boolean {
    if (perdida.aborted && !perdidaObservada) {
      perdidaObservada = true;
      if (!envioIncierto) fallosReserva.push({ etapa: 'reserva-perdida' });
      invalidar(motivoObservable(perdida.reason));
    }
    return !invalidada;
  }

  function retener(motivo: MotivoRetencion, etapa: CausaRetencionTp4['etapa'] = 'limpieza'): void {
    if (barreraRetenida) return;
    try {
      conCausaRetencionTp4({ origen: 'proveedor', etapa: motivo === 'cierre' ? 'cierre' : etapa,
        categoria: motivo === 'cierre' || motivo === 'limpieza-pendiente' ? 'no-confirmado' : motivo },
      () => puertos.retenerBarrera(motivo));
      barreraRetenida = true;
    } catch (error) {
      fallosCierre.push({ etapa: 'cierre', error });
    }
  }

  function diagnosticar(etapa: CausaCaso): void {
    try {
      puertos.diagnosticar(etapa);
    } catch {
      // El diagnóstico no altera la decisión ni reemplaza las causas originales.
    }
  }

  function conexionIncompatible(error?: unknown): ResultadoOperacion {
    if (!vigente()) {
      if (error !== undefined) fallosReserva.push({ etapa: 'reserva-perdida', error });
      return rechazoReserva;
    }
    fallosReserva.push({ etapa: 'conexion-incompatible', error });
    invalidar('conexion-incompatible');
    diagnosticar('conexion-incompatible');
    return { estado: 'rechazada', motivo: 'conexion' };
  }

  async function ejecutar(
    solicitada: OperacionReservada, fuente: FuenteConexionReservada, ambito?: AbortSignal,
  ): Promise<ResultadoOperacion> {
    const vigenteOperacion = () => vigente() && !ambito?.aborted;
    if (!vigenteOperacion()) return rechazoReserva;
    const operacion = Object.freeze({ ...solicitada, parametros: Object.freeze([...solicitada.parametros]) });
    if (!contexto.capacidades.includes(operacion.proposito)) return { estado: 'rechazada', motivo: 'capacidad' };

    let cliente: ConexionReservada;
    try {
      cliente = await fuente.adquirir();
    } catch (error) {
      return ambito?.aborted ? rechazoReserva : conexionIncompatible(error);
    }

    let descartar = true;
    const reversion = pendientesDeReversion.has(cliente);
    try {
      if (reversion && (operacion.proposito !== 'limpieza' || operacion.sql.trim().toUpperCase() !== 'ROLLBACK' ||
          operacion.parametros.length !== 0)) {
        descartar = false;
        return { estado: 'rechazada', motivo: 'capacidad' };
      }
      if (!vigenteOperacion()) return rechazoReserva;
      try {
        // En una transacción abortada el catálogo no admite consultas. La
        // excepción se limita a revertir el mismo cliente ya verificado.
        if (!reversion) {
          const evidencia = await cliente.identificar();
          if (!vigenteOperacion()) return rechazoReserva;
          if (!coincideConexion(contexto, evidencia)) return conexionIncompatible();
          await verificarPrivilegiosTesting({
            query: (sql, parametros) => cliente.query(sql, parametros),
            release() { throw new Error('La devolución corresponde a la guarda de reserva.'); },
          }, contexto.destino.base, contexto.usuario);
        }
      } catch (error) {
        return ambito?.aborted ? rechazoReserva : conexionIncompatible(error);
      }

      if (!vigenteOperacion()) return rechazoReserva;
      try {
        const autorizacion = await sesion.comprobar({ contexto, cliente, proposito: operacion.proposito });
        if (!vigenteOperacion()) return rechazoReserva;
        if (autorizacion === 'no-registrado') return { estado: 'rechazada', motivo: 'no-registrado' };
        if (autorizacion === 'denegado') return { estado: 'rechazada', motivo: 'capacidad' };
        if (autorizacion !== 'vigente') throw new Error('Resultado de autorización indeterminado.');
      } catch (error) {
        if (ambito?.aborted) return rechazoReserva;
        vigente();
        fallosReserva.push({ etapa: 'reserva-perdida', error });
        invalidar('actividad');
        return rechazoReserva;
      }

      const perdidaEnvio = ambito ? AbortSignal.any([perdida, ambito]) : perdida;
      const envio = await esperarEnvio(cliente, operacion, perdidaEnvio);
      if (envio.confirmado && envio.rechazo && !reversion && fuente.via === 'prestamo' &&
          operacion.proposito === 'limpieza' && vigenteOperacion()) {
        pendientesDeReversion.add(cliente);
        descartar = false;
        return envio.rechazo;
      }
      if (!envio.confirmado || envio.rechazo || (reversion && perdidaEnvio.aborted)) {
        const causa = envio.confirmado ? envio.rechazo?.error : envio.error;
        fallosEscritura.push({ etapa: 'escritura-incierta', error: causa });
        vigente(true);
        invalidar('actividad');
        const { proposito } = operacion;
        retener('escritura-incierta', proposito === 'preparacion' || proposito === 'limpieza' ? proposito : 'peticion');
        return { estado: 'incierta' };
      }
      if (reversion) pendientesDeReversion.delete(cliente);
      descartar = !vigenteOperacion();
      return { estado: 'confirmada' };
    } finally {
      if (reversion && descartar) {
        invalidar('actividad');
        retener('escritura-incierta');
      }
      try {
        await cliente.devolver(descartar);
      } catch (error) {
        fallosCierre.push({ etapa: 'cierre', error });
        invalidar('actividad');
        retener('cierre');
      }
    }
  }

  async function resolverLimpieza(plan: LimpiezaReservada): Promise<void> {
    if (!vigente()) {
      retener('limpieza-pendiente');
      return;
    }
    let observados: readonly IdentidadRecurso[];
    try {
      observados = await plan.identificar();
    } catch (error) {
      vigente();
      fallosEscritura.push({ etapa: 'propiedad-dudosa', error });
      retener('propiedad-dudosa');
      return;
    }
    if (!vigente()) {
      retener('limpieza-pendiente');
      return;
    }
    if (!Array.isArray(observados) || observados.length !== 1 || !identificadorExplicito(plan.esperado.id) ||
        plan.esperado.propietario !== contexto.ejecucion ||
        observados[0]?.id !== plan.esperado.id || observados[0]?.propietario !== plan.esperado.propietario) {
      fallosEscritura.push({ etapa: 'propiedad-dudosa' });
      retener('propiedad-dudosa');
      return;
    }

    const resultado = await ejecutar(plan.operacion, plan.fuente);
    if (resultado.estado === 'rechazada') {
      if (resultado.motivo !== 'reserva') fallosEscritura.push({ etapa: 'limpieza-pendiente' });
      retener('limpieza-pendiente');
    }
  }

  return {
    ejecutar,
    async terminarCaso({ errorOriginal, limpieza }) {
      vigente();
      if (limpieza) await resolverLimpieza(limpieza);
      vigente();
      const causas: Causa[] = errorOriginal === undefined ? [] : [{ etapa: 'caso', error: errorOriginal }];
      causas.push(...fallosReserva, ...fallosEscritura, ...fallosCierre);
      for (const { etapa } of causas) {
        if (etapa !== 'conexion-incompatible') diagnosticar(etapa);
      }
      return { codigoSalida: causas.length === 0 ? 0 : 1, causas };
    },
  };
}
