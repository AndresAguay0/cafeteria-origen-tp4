import { EventEmitter } from 'node:events';
import type { Pool, QueryResult, QueryResultRow } from 'pg';
import { crearGuardaOperaciones } from './operaciones-reserva';
import type {
  ConexionReservada, ContextoOperaciones, EvidenciaConexion, FuenteConexionReservada,
  MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones, RechazoSqlConfirmado,
} from './operaciones-reserva';
import type { EstadoPrivilegiosTesting } from './aislamiento';

// Puerto interno. El cliente efectivo no se entrega al consumidor de db.ts.
export interface ClienteProveedorReservado {
  identificar(): Promise<EvidenciaConexion | undefined>;
  consultarCatalogo(sql: string, parametros?: readonly unknown[]): Promise<{
    readonly rows: readonly EstadoPrivilegiosTesting[];
  }>;
  query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]): Promise<QueryResult<Fila>>;
  liberar(descartar: boolean): void;
}

// Evidencia reservada al adaptador del cliente efectivo. Un error sin ella
// sigue siendo incierto, aunque incluya un SQLSTATE.
function rechazoConfirmado(error: unknown): RechazoSqlConfirmado | undefined {
  if (!(error instanceof Error) || !('evidencia' in error)) return undefined;
  const evidencia = error.evidencia;
  if (typeof evidencia === 'object' && evidencia !== null &&
    'estado' in evidencia && evidencia.estado === 'rechazo-sql-confirmado' &&
    'transaccion' in evidencia && evidencia.transaccion === 'abortada') {
    return { estado: 'rechazo-sql-confirmado', transaccion: 'abortada', error };
  }
}

export interface InstalacionProveedorReservado {
  readonly contexto: ContextoOperaciones;
  readonly puertos: PuertosOperaciones;
  // El bootstrap fija el propósito de esta entrada. El proveedor no lo deduce del SQL.
  readonly proposito: PropositoOperacion;
  // Confirmación del participante por el canal activo del bootstrap.
  acreditarParticipante(contexto: ContextoOperaciones): Promise<boolean>;
  adquirir(): Promise<ClienteProveedorReservado>;
}

let proveedor: Pool | undefined;
let rutaFijada = false;

export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
  if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
  proveedor = crearPoolReservado(instalacion);
}

export function fijarProveedorReservado(): Pool | undefined {
  rutaFijada = true;
  return proveedor;
}

export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
  const { puertos, proposito } = instalacion;
  const contexto: ContextoOperaciones = Object.freeze({
    ...instalacion.contexto,
    destino: Object.freeze({ ...instalacion.contexto.destino }),
    ruta: Object.freeze({ ...instalacion.contexto.ruta }),
    capacidades: Object.freeze([...instalacion.contexto.capacidades]),
  });
  const sesion = puertos.sesion;
  const revocacion = new AbortController();
  const perdida = AbortSignal.any([sesion.perdida, revocacion.signal]);
  const prestamos = new Set<{ cerrar(): Promise<void> }>();
  let cerrado = false;

  function revocar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
    if (revocacion.signal.aborted) return;
    revocacion.abort(motivo);
    sesion.invalidar(motivo);
  }

  const guarda = crearGuardaOperaciones(contexto, {
    sesion: {
      perdida,
      comprobar: solicitud => sesion.comprobar(solicitud),
      invalidar: revocar,
    },
    retenerBarrera: motivo => puertos.retenerBarrera(motivo),
    diagnosticar: codigo => puertos.diagnosticar(codigo),
  });

  function exigirVigencia(): void {
    if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
  }

  async function acreditar(): Promise<void> {
    exigirVigencia();
    let acreditado: boolean;
    try {
      acreditado = await instalacion.acreditarParticipante(contexto);
    } catch {
      acreditado = false;
    }
    if (acreditado !== true) {
      try { revocar('canal'); } catch { /* La revocación local ya está registrada. */ }
      throw new Error('No se pudo acreditar el participante de pruebas.');
    }
    exigirVigencia();
    if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
  }

  async function adquirir(via: FuenteConexionReservada['via']) {
    await acreditar();
    exigirVigencia();
    let efectivo: ClienteProveedorReservado;
    try {
      efectivo = await instalacion.adquirir();
    } catch {
      try { revocar('conexion-incompatible'); } catch { /* El proveedor sigue revocado. */ }
      throw new Error('No se pudo adquirir una conexión reservada.');
    }

    let envio: ((operacion: OperacionReservada) => Promise<void | RechazoSqlConfirmado>) | undefined;
    let turno = Promise.resolve();
    let activa = false;
    let cierreSolicitado = false;
    let descartarAlCerrar = false;
    let liberada = false;
    let requiereReversion = false;

    function liberarUnaVez(descartar: boolean): void {
      if (liberada) return;
      liberada = true;
      prestamos.delete(control);
      if (requiereReversion) {
        try {
          revocar('actividad');
          puertos.retenerBarrera('escritura-incierta');
        }
        finally { efectivo.liberar(true); }
        return;
      }
      efectivo.liberar(descartar || descartarAlCerrar || perdida.aborted);
    }

    function liberarDesdeFachada(): void {
      try {
        liberarUnaVez(false);
      } catch {
        try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
        try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
        throw new Error('No se pudo devolver la conexión reservada.');
      }
    }

    function solicitarLiberacion(error?: boolean | Error): void {
      cierreSolicitado = true;
      descartarAlCerrar ||= !!error;
      if (!activa) liberarDesdeFachada();
    }

    const control = {
      async cerrar() {
        solicitarLiberacion(true);
        await turno;
      },
    };

    const adaptado: ConexionReservada = {
      identificar: () => efectivo.identificar(),
      query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
      async enviar(operacion) {
        if (!envio) throw new Error('No hay una operación reservada activa.');
        return envio(operacion);
      },
      async devolver(descartar) {
        if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
      },
    };

    function query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
      if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
        return Promise.reject(new Error('La conexión reservada requiere SQL y parámetros mediante promesas.'));
      }
      const valores = [...parametros];
      // No se entrelaza el catálogo de una consulta con el envío de otra del mismo préstamo.
      const pendiente = turno.then(async () => {
        if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
        activa = true;
        try {
          if (via !== 'pool-directo') await acreditar();
          exigirVigencia();
          let resultado: QueryResult<Fila> | undefined;
          let causa: unknown;
          envio = async operacion => {
            try { resultado = await efectivo.query<Fila>(operacion.sql, operacion.parametros); }
            catch (error) {
              causa = error;
              const rechazo = rechazoConfirmado(error);
              if (rechazo) return rechazo;
              throw error;
            }
          };
          const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
            via,
            async adquirir() { return adaptado; },
          });
          if (estado.estado === 'rechazo-sql-confirmado') {
            requiereReversion = true;
            throw estado.error;
          }
          if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operación reservada.', { cause: causa });
          if (estado.estado !== 'confirmada' || resultado === undefined) throw new Error('La operación reservada fue rechazada.');
          requiereReversion = false;
          return resultado;
        } finally {
          envio = undefined;
          activa = false;
          if (!liberada && (via === 'pool-directo' || cierreSolicitado || perdida.aborted)) {
            descartarAlCerrar ||= perdida.aborted;
            liberarDesdeFachada();
          }
        }
      });
      turno = pendiente.then(() => undefined, () => undefined);
      return pendiente;
    }

    prestamos.add(control);
    if (cerrado || perdida.aborted) {
      solicitarLiberacion(true);
      exigirVigencia();
    }
    return Object.freeze({ query, release: solicitarLiberacion });
  }

  const fachada = Object.assign(new EventEmitter(), {
    async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
      if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
        throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
      }
      const valores = [...parametros];
      const prestado = await adquirir('pool-directo');
      return prestado.query<Fila>(sql, valores);
    },
    async connect() {
      if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
      return adquirir('prestamo');
    },
    async end() {
      cerrado = true;
      await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
    },
  });

  // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
  // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
  return fachada as unknown as Pool;
}
