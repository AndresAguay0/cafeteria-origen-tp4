import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { PoolClient, PoolConfig } from 'pg';
import { pool } from '../src/db';
import { validarEntornoTesting } from '../src/testing/arranque';
import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
import type { Rol } from '../src/tipos';

type Identidad = { id: number; username: string };
type UsuarioExclusivo = Readonly<Identidad & { password: string }>;

async function conConexionVerificada(operacion: (cliente: PoolClient) => Promise<void>) {
  const { host, database, usuario } = validarEntornoTesting(process.env);
  const port = Number(process.env.DB_PORT);
  function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' | 'database' | 'user'>) {
    if (destino.host !== host || destino.port !== port ||
        destino.database !== database || destino.user !== usuario) {
      throw new Error('Destino de pruebas no autorizado.');
    }
  }

  comprobarDestino(pool.options);
  const cliente = await pool.connect();
  let descartar = true;
  try {
    comprobarDestino(cliente);
    await verificarPrivilegiosTesting(cliente, database, usuario);
    await operacion(cliente);
    descartar = false;
  } finally {
    cliente.release(descartar);
  }
}

// Los errores de PostgreSQL pueden incluir la fila completa en detail.
function errorDeFixture(error: unknown, etapa: string): unknown {
  return error instanceof Error && ('code' in error || 'detail' in error)
    ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
    : error;
}

/** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
export async function conUsuarioExclusivo(
  rol: Rol,
  caso: (usuario: UsuarioExclusivo) => Promise<void>,
  opciones?: Readonly<{ uuid: string }>
): Promise<void> {
  let username: string;

  if (opciones === undefined) {
    username = 'fx_' + randomBytes(14).toString('hex');
  } else {
    const formatoUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

    if (
      typeof opciones !== 'object' ||
      opciones === null ||
      Array.isArray(opciones) ||
      typeof opciones.uuid !== 'string' ||
      opciones.uuid.length !== 36 ||
      !formatoUuid.test(opciones.uuid)
    ) {
      throw new Error('UUID externo de prueba inválido.');
    }

    username = 'fx_' + opciones.uuid;
  }

  if (username.length > 39) {
    throw new Error('Longitud de la marca de prueba inválida.');
  }
  const password = randomBytes(24).toString('base64url');
  const hash = await bcrypt.hash(password, 12);
  const errores: unknown[] = [];
  let id: number | undefined;
  let altaIntentada = false;

  async function crear(cliente: PoolClient) {
    const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
    if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');

    altaIntentada = true;
    const alta = await cliente.query<{ id: number }>(
      `INSERT INTO usuarios (username, password, rol, nombre)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [username, hash, rol, 'Usuario de prueba']
    );
    if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id)) {
      throw new Error('Alta sin identificador inequívoco.');
    }
    id = alta.rows[0].id;
  }

  async function limpiar(cliente: PoolClient) {
    // Si se perdió la respuesta, el hash con sal propia distingue el alta de una
    // inserción concurrente. Nunca se recupera por nombre solamente.
    const { rows } = await cliente.query<Identidad>(
      'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
      [username, hash]
    );
    const propia = rows[0];
    if (rows.length !== 1 || !Number.isSafeInteger(propia.id) ||
        propia.username !== username || (id !== undefined && propia.id !== id)) {
      throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
    }
    const baja = await cliente.query(
      'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3',
      [propia.id, username, hash]
    );
    const residuos = await cliente.query(
      'SELECT id FROM usuarios WHERE id = $1 OR username = $2', [propia.id, username]
    );
    if (baja.rowCount !== 1 || residuos.rows.length) {
      throw new Error('No se confirmó la eliminación del usuario de prueba.');
    }
  }

  try {
    try {
      await conConexionVerificada(crear);
    } catch (error) {
      // Una violación de unicidad confirma que el INSERT no creó una fila.
      if (error instanceof Error && 'code' in error && error.code === '23505') {
        altaIntentada = false;
      }
      errores.push(errorDeFixture(error, 'alta'));
    }
    if (id !== undefined && !errores.length) await caso({ id, username, password });
  } catch (error) {
    errores.push(error);
  } finally {
    if (altaIntentada) {
      try {
        await conConexionVerificada(limpiar);
      } catch (error) {
        errores.push(errorDeFixture(error, 'limpieza'));
      }
    }
  }
  if (errores.length === 1) throw errores[0];
  if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
}
