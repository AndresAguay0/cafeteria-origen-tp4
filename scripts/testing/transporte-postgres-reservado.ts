import { isIP } from 'node:net';
import { entradaCoincide, evidenciaLocalCoincide, type InventarioDocker, type InventarioLocal, type PerfilTesting } from '../../src/testing/reserva-exclusiva';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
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

// Se ejecuta dentro del participante, con inventario y canal proporcionados por
// el supervisor. La única fachada que ve db.ts es la del proveedor reservado.
export async function conTransportePostgresReservado(
  inventario: Readonly<InventarioDocker>,
  password: string,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir'>,
  ejecutar: (instalacion: Omit<InstalacionProveedorReservado, 'proposito'>) => Promise<void>,
): Promise<void> {
  const { contexto, puertos } = instalacion;
  const direccion = inventario.direccionPostgres;
  if (process.env.NODE_ENV !== 'test' || typeof direccion !== 'string' || !isIP(direccion) ||
    !password || password.trim() !== password || contexto.usuario !== 'origen_test_app' ||
    contexto.destino.base !== 'origen_test' || contexto.destino.base !== inventario.destino?.base ||
    contexto.destino.instancia !== inventario.destino.instancia || contexto.ruta.host !== inventario.ruta?.host ||
    contexto.ruta.puerto !== 5432 || inventario.ruta.puerto !== contexto.ruta.puerto ||
    inventario.accesoRestringidoVigente !== true || inventario.postgresPublicado !== false ||
    inventario.compartidoConDesarrollo !== false || inventario.esquemaPreparado !== true) {
    throw new Error('El destino PostgreSQL del participante no está acreditado.');
  }
  return conPoolAcreditado(direccion, 5432, password, instalacion, ejecutar);
}

export async function conTransportePostgresLocal(
  perfil: Extract<PerfilTesting, { tipo: 'local' }>, inventario: InventarioLocal, password: string,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir'>,
  ejecutar: (instalacion: Omit<InstalacionProveedorReservado, 'proposito'>) => Promise<void>,
): Promise<void> {
  const { contexto } = instalacion;
  const { puerto } = contexto.ruta;
  if (process.env.NODE_ENV !== 'test' || contexto.usuario !== 'origen_test_app' ||
      contexto.destino.base !== 'origen_test' || contexto.destino.base !== perfil.destino.base ||
      contexto.destino.instancia !== perfil.destino.instancia || !password || password.trim() !== password ||
      puerto === undefined || !entradaCoincide(perfil, contexto.ruta) || !evidenciaLocalCoincide(perfil, inventario)) {
    throw new Error('El destino PostgreSQL local del participante no está acreditado.');
  }
  return conPoolAcreditado(contexto.ruta.host, puerto, password, instalacion, ejecutar, `origen-reserva-${contexto.ejecucion}`);
}

async function conPoolAcreditado(
  direccion: string, puerto: number, password: string,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir'>,
  ejecutar: (instalacion: Omit<InstalacionProveedorReservado, 'proposito'>) => Promise<void>,
  aplicacion?: string,
): Promise<void> {
  const { contexto, puertos } = instalacion;
  let transporte: Pool | undefined;
  async function obtenerTransporte() {
    const { Pool: PoolPg } = await import('pg');
    puertos.sesion.perdida.throwIfAborted();
    if (!transporte) {
      transporte = new PoolPg({
        host: direccion, port: puerto, database: contexto.destino.base, user: contexto.usuario,
        password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
        ...(aplicacion ? { application_name: aplicacion } : {}),
      });
      transporte.on('error', () => puertos.sesion.invalidar('actividad'));
    }
    return transporte;
  }
  const errores: unknown[] = [];
  try {
    await ejecutar({
      ...instalacion,
      async adquirir() {
        const transporte = await obtenerTransporte();
        puertos.sesion.perdida.throwIfAborted();
        const cliente = await transporte.connect();
        return {
          async identificar() {
            const resultado = await cliente.query<{ ip: string; puerto: number; base: string }>(
              'SELECT host(inet_server_addr()) AS ip, inet_server_port() AS puerto, current_database() AS base',
            );
            const fila = resultado.rows[0];
            if (resultado.rows.length !== 1 || !fila || fila.ip !== direccion ||
              fila.puerto !== contexto.ruta.puerto || fila.base !== contexto.destino.base) return undefined;
            return { destino: contexto.destino, ruta: contexto.ruta };
          },
          consultarCatalogo(sql, parametros) {
            return cliente.query<EstadoPrivilegiosTesting>(sql, parametros ? [...parametros] : undefined);
          },
          query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
            return consultarPostgresReservado<Fila>(cliente, sql, parametros, puertos.sesion.perdida);
          },
          liberar(descartar) { cliente.release(descartar); },
        };
      },
    });
  } catch (error: unknown) { errores.push(error); }
  try { await transporte?.end(); } catch (error: unknown) {
    errores.push(error);
    try { puertos.retenerBarrera('cierre'); } catch (retencion: unknown) { errores.push(retencion); }
  }
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, 'Fallaron el participante y el drenaje de PostgreSQL.');
}
