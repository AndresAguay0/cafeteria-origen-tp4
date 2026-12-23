import type { PoolClient, QueryResultRow } from 'pg';
import type { RechazoSqlConfirmado } from '../../src/testing/operaciones-reserva';

const esperaProtocoloMs = 5000;

export async function consultarPostgresReservado<Fila extends QueryResultRow>(
  cliente: PoolClient, sql: string, parametros: readonly unknown[], perdida: AbortSignal,
) {
  const conexion = cliente.connection;
  let rechazoServidor: unknown;
  let interrumpida = false;
  let resolverEstado!: (abortada: boolean) => void;
  const estado = new Promise<boolean>(resolve => { resolverEstado = resolve; });
  const registrarRechazo = (error: unknown) => { rechazoServidor = error; };
  const recibirEstado = (mensaje: { status?: string }) => {
    resolverEstado(rechazoServidor !== undefined && mensaje.status === 'E');
  };
  const interrumpir = () => {
    interrumpida = true;
    resolverEstado(false);
  };
  let reloj: ReturnType<typeof setTimeout> | undefined;

  // pg rechaza la promesa al procesar ErrorResponse. ReadyForQuery puede
  // llegar después y es el que acredita el estado de esta misma conexión.
  conexion.once('errorMessage', registrarRechazo);
  conexion.once('readyForQuery', recibirEstado);
  cliente.once('error', interrumpir);
  cliente.once('end', interrumpir);
  perdida.addEventListener('abort', interrumpir, { once: true });
  try {
    return await cliente.query<Fila>(sql, [...parametros]);
  } catch (error) {
    if (error instanceof Error && error === rechazoServidor && !perdida.aborted && !interrumpida) {
      reloj = setTimeout(interrumpir, esperaProtocoloMs);
      if (await estado && !perdida.aborted && !interrumpida && Object.isExtensible(error)) {
        const evidencia = {
          estado: 'rechazo-sql-confirmado', transaccion: 'abortada',
        } satisfies Omit<RechazoSqlConfirmado, 'error'>;
        Object.defineProperty(error, 'evidencia', { value: evidencia });
      }
    }
    throw error;
  } finally {
    clearTimeout(reloj);
    conexion.removeListener('errorMessage', registrarRechazo);
    conexion.removeListener('readyForQuery', recibirEstado);
    cliente.removeListener('error', interrumpir);
    cliente.removeListener('end', interrumpir);
    perdida.removeEventListener('abort', interrumpir);
  }
}
