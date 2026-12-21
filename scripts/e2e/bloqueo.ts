import { Client } from 'pg';
import { verificarPrivilegiosTesting } from '../../src/testing/aislamiento';
import { validarEntornoTesting } from '../../src/testing/arranque';

// El espacio de claves de dos enteros está acotado a la base actual.
const clave = [0x454245, 1];
const comprobar = `
  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_locks
    WHERE locktype = 'advisory' AND pid = pg_backend_pid()
      AND classid = $1::oid AND objid = $2::oid AND objsubid = 2
      AND mode = 'ExclusiveLock' AND granted
  ) AS propio`;

export async function conectar(env: NodeJS.ProcessEnv) {
  const { host, usuario, database } = validarEntornoTesting(env);
  const cliente = new Client({
    host, port: Number(env.DB_PORT), user: usuario, database, password: env.DB_PASSWORD,
    ssl: false, connectionTimeoutMillis: 5000, query_timeout: 5000,
  });
  const perdida = new AbortController();
  let cerrando = false;
  const perder = () => { if (!cerrando) perdida.abort(); };
  cliente.on('error', perder);
  cliente.on('end', perder);
  try { await cliente.connect(); } catch (error) {
    await cliente.end();
    throw error;
  }

  let reloj: NodeJS.Timeout | undefined;
  let pendiente: Promise<void> | undefined;
  async function verificar() {
    perdida.signal.throwIfAborted();
    const { rows } = await cliente.query<{ propio: boolean }>(comprobar, clave);
    if (rows[0]?.propio !== true) {
      perder();
      throw new Error();
    }
  }
  return {
    perdida: perdida.signal,
    async validar() {
      await verificarPrivilegiosTesting({
        query: (sql, parametros) => cliente.query(sql, parametros && [...parametros]),
        // El cliente dedicado nunca se devuelve a un pool.
        release() { throw new Error(); },
      }, database, usuario);
      return true;
    },
    async bloquear() {
      const { rows } = await cliente.query<{ adquirido: boolean }>(
        'SELECT pg_try_advisory_lock($1::int, $2::int) AS adquirido', clave);
      if (rows[0]?.adquirido !== true) return false;
      reloj = setInterval(() => {
        if (!pendiente && !perdida.signal.aborted) {
          pendiente = verificar().catch(perder).finally(() => { pendiente = undefined; });
        }
      }, 1000);
      return true;
    },
    verificar,
    async liberar() {
      clearInterval(reloj);
      await pendiente;
      const { rows } = await cliente.query<{ liberado: boolean }>(
        'SELECT pg_advisory_unlock($1::int, $2::int) AS liberado', clave);
      if (rows[0]?.liberado !== true) throw new Error();
    },
    async cerrar() {
      clearInterval(reloj);
      cerrando = true;
      await cliente.end();
    },
  };
}
