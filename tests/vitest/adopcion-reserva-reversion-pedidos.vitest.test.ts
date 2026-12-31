import { expect, it } from 'vitest';
import type { QueryResult, QueryResultRow } from 'pg';
import { acreditarParticipante, type SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import { crearPoolReservado, type ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';

type EvidenciaTransporte =
  | { estado: 'rechazo-sql-confirmado'; transaccion: 'abortada' }
  | { estado: 'envio-incierto' };

async function ejecutar(evidencia: EvidenciaTransporte, perder = false, fallaReversion = false) {
  const desconexion = new AbortController();
  const canal = { etiqueta: 'ipc-pedidos', desconexion: desconexion.signal };
  const destino = { instancia: 'destino-aislado', base: 'origen_test' };
  const ruta = { host: '127.0.0.1', puerto: 5432 };
  const solicitud: SolicitudParticipante = {
    ejecucion: 'pedidos-aislados', destino, modo: 'test', proceso: { pid: 42, inicio: '60' },
    seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer'],
  };
  const catalogo: EstadoPrivilegiosTesting = {
    database: destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
    superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
    heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
  };
  // Evidencia emitida por el doble del transporte, sin inferir el resultado
  // a partir del mensaje, el código SQLSTATE ni el texto de la consulta.
  const errorDelete = Object.assign(new Error('Fallo original del DELETE'), { evidencia });
  const errorRollback = Object.assign(new Error('Fallo original del ROLLBACK'), {
    evidencia: { estado: 'envio-incierto' } satisfies EvidenciaTransporte,
  });
  const envios: { cliente: number; sql: string }[] = [];
  const autorizaciones: string[] = [];
  const descartes: boolean[] = [];
  const retenciones: string[] = [];
  let adquisiciones = 0;
  let registrado = false;
  let bloqueoVigente = true;

  const pool = crearPoolReservado({
    proposito: 'limpieza',
    contexto: { ejecucion: solicitud.ejecucion, participante: '42', destino, ruta,
      usuario: catalogo.username!, capacidades: ['limpieza'] },
    async acreditarParticipante() {
      return acreditarParticipante({
        marcaPropia: true, bloqueoVigente, asignado: { ...solicitud, canal },
      }, canal, solicitud, {
        estado: () => 'activo',
        registrar() { registrado = true; },
      }).aceptada;
    },
    puertos: {
      sesion: {
        perdida: desconexion.signal,
        async comprobar({ proposito }) {
          autorizaciones.push(proposito);
          return registrado && bloqueoVigente ? 'vigente' : 'denegado';
        },
        invalidar() { bloqueoVigente = false; desconexion.abort('actividad'); },
      },
      retenerBarrera(motivo) { retenciones.push(motivo); },
      diagnosticar() {},
    },
    async adquirir(): Promise<ClienteProveedorReservado> {
      const cliente = ++adquisiciones;
      return {
        async identificar() { return { destino, ruta }; },
        async consultarCatalogo() { return { rows: [catalogo] }; },
        async query<Fila extends QueryResultRow>(sql: string): Promise<QueryResult<Fila>> {
          envios.push({ cliente, sql });
          if (sql === 'DELETE FROM pedidos WHERE id = $1') {
            if (perder) { bloqueoVigente = false; desconexion.abort('bloqueo'); }
            throw errorDelete;
          }
          if (sql === 'ROLLBACK' && fallaReversion) throw errorRollback;
          return { rows: [], rowCount: null, fields: [], command: sql, oid: 0 };
        },
        liberar(descartar) { descartes.push(descartar); },
      };
    },
  });
  const cliente = await pool.connect();
  const errores: unknown[] = [];
  try {
    await cliente.query('BEGIN');
    await cliente.query('DELETE FROM pedidos WHERE id = $1', [101]);
  } catch (error) {
    errores.push(error);
    try { await cliente.query('ROLLBACK'); }
    catch (reversion) { errores.push(reversion); }
  } finally {
    cliente.release();
    await pool.end();
  }
  return { envios, autorizaciones, retenciones, descartes, errores, errorDelete, errorRollback, adquisiciones };
}

const confirmado = { estado: 'rechazo-sql-confirmado', transaccion: 'abortada' } as const;
const incierto = { estado: 'envio-incierto' } as const;
const sqlInicial = ['BEGIN', 'DELETE FROM pedidos WHERE id = $1'];

it('CA-9/CA-AD-2: un rechazo SQL confirmado permite ROLLBACK acreditado en el mismo cliente', async () => {
  const r = await ejecutar(confirmado);
  expect.soft(r.errores).toEqual([r.errorDelete]);
  expect.soft(r.envios.map(({ sql }) => sql)).toEqual([...sqlInicial, 'ROLLBACK']);
  expect.soft(r.envios.map(({ cliente }) => cliente)).toEqual([1, 1, 1]);
  expect.soft(r.autorizaciones).toEqual(['limpieza', 'limpieza', 'limpieza']);
  expect.soft(r.adquisiciones).toBe(1);
  expect.soft(r.descartes).toEqual([false]);
  expect.soft(r.retenciones).toEqual([]);
});

it.each([
  { nombre: 'envío incierto', evidencia: incierto, perder: false },
  { nombre: 'rechazo confirmado con pérdida de garantías', evidencia: confirmado, perder: true },
])('CA-9/CA-AD-3: $nombre descarta y retiene sin ROLLBACK ni COMMIT', async ({ evidencia, perder }) => {
  const r = await ejecutar(evidencia, perder);
  expect(r.envios.map(({ sql }) => sql)).toEqual(sqlInicial);
  expect(r.adquisiciones).toBe(1);
  expect(r.descartes).toEqual([true]);
  expect(r.retenciones).toContain('escritura-incierta');
});

it('CA-9/CA-AD-3: preserva el error original de un envío incierto como causa', async () => {
  const r = await ejecutar(incierto);
  expect(r.errores[0]).toEqual(expect.objectContaining({ cause: r.errorDelete }));
});

it('CA-9/CA-AD-3: conserva por separado el rechazo confirmado y el fallo incierto de ROLLBACK', async () => {
  const r = await ejecutar(confirmado, false, true);
  expect.soft(r.errores).toEqual([r.errorDelete, expect.objectContaining({ cause: r.errorRollback })]);
  expect.soft(r.envios.map(({ sql }) => sql)).toEqual([...sqlInicial, 'ROLLBACK']);
  expect.soft(r.envios.every(({ cliente }) => cliente === 1)).toBe(true);
  expect.soft(r.descartes).toEqual([true]);
  expect.soft(r.retenciones).toContain('escritura-incierta');
});
