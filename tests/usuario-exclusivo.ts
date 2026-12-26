import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { PoolClient, PoolConfig } from 'pg';
import { pool } from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import { validarEntornoTesting } from '../src/testing/arranque';
import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
import { conCausaRetencionTp4 } from '../src/testing/vigencia-http-reservada';
import type { Rol } from '../src/tipos';
import { vincularHttpCasoSeguridad } from '../scripts/testing/ciclo-http-seguridad';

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
function errorDeFixture(error: unknown, etapa: string, reservado: boolean): unknown {
  const revisadas = new Set<Error>();
  let causa = error;
  while (causa instanceof Error && !revisadas.has(causa)) {
    if ('code' in causa || 'detail' in causa) return new Error(`Falló la operación de ${etapa} del usuario de prueba.`);
    if (!reservado) break;
    revisadas.add(causa);
    causa = causa.cause;
  }
  return error;
}

/** En seguridad reservada el puerto drena HTTP y retira las dependencias antes de la baja de la fixture. */
export async function conUsuarioExclusivo(
  rol: Rol,
  caso: (usuario: UsuarioExclusivo) => Promise<void>,
  opciones?: Readonly<{ uuid: string }>,
  falloPreparacion?: () => void,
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
  const reserva = obtenerAccesoFixtureUsuario(pool);
  const errores: unknown[] = [];
  const erroresRetencion: Error[] = [];
  let id: number | undefined;
  let altaIntentada = false;
  let altaSinIdentidad = false;
  let casoIniciado = false;
  let retencionSolicitada = false;
  let motivoLimpieza: 'limpieza-pendiente' | 'propiedad-dudosa' = 'limpieza-pendiente';
  const cicloHttp = vincularHttpCasoSeguridad(username, sesiones, reserva && {
    perdida: reserva.perdida,
    alRevocar() {
      if (id !== undefined) retener(motivoLimpieza);
    },
  });

  async function ejecutarFase(
    finalidad: 'preparacion' | 'limpieza', operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
  ) {
    if (!reserva) return conConexionVerificada(operar);
    const { host, database, usuario } = validarEntornoTesting(process.env);
    await reserva.conConsultas(finalidad, { host, database, usuario, port: Number(process.env.DB_PORT) }, operar);
  }

  function retener(motivo: 'escritura-incierta' | typeof motivoLimpieza) {
    if (!reserva || retencionSolicitada) return;
    retencionSolicitada = true;
    try {
      conCausaRetencionTp4({
        origen: 'fixture',
        etapa: motivo === 'escritura-incierta' ? 'preparacion' : 'limpieza',
        categoria: motivo === 'limpieza-pendiente' ? 'no-confirmado' : motivo,
      }, () => reserva.retener(motivo));
    } catch {
      retencionSolicitada = false;
      erroresRetencion.push(new Error('No se pudo confirmar la retención de la reserva de pruebas.'));
    }
  }

  async function crear(cliente: ConexionFixtureUsuario) {
    const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
    if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');

    altaIntentada = true;
    const alta = await cliente.query<{ id: number }>(
      `INSERT INTO usuarios (username, password, rol, nombre)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [username, hash, rol, 'Usuario de prueba']
    );
    if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0]?.id)) {
      altaSinIdentidad = true;
      throw new Error('Alta sin identificador inequívoco.');
    }
    id = alta.rows[0].id;
  }

  function retirarSesionesPropias(propia: Identidad) {
    const propias: string[] = [];
    // Revisar el almacén completo antes de tocar una sesión.
    for (const [sid, { usuario }] of sesiones) {
      const coincideId = usuario.id === propia.id;
      const coincideUsername = usuario.username === propia.username;
      if (coincideId !== coincideUsername) {
        motivoLimpieza = 'propiedad-dudosa';
        throw new Error('No se pudo confirmar la propiedad de una sesión del usuario de prueba.');
      }
      if (coincideId && coincideUsername) propias.push(sid);
    }

    for (const sid of propias) {
      if (!sesiones.delete(sid)) {
        throw new Error('No se confirmó la retirada de una sesión del usuario de prueba.');
      }
    }
    for (const { usuario } of sesiones.values()) {
      if (usuario.id === propia.id || usuario.username === propia.username) {
        throw new Error('Quedaron sesiones del usuario de prueba después de la limpieza.');
      }
    }
  }

  async function limpiar(cliente: ConexionFixtureUsuario) {
    // En la recuperación histórica el hash con sal propia distingue el alta de una inserción concurrente.
    const { rows } = await cliente.query<Identidad>(
      'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
      [username, hash]
    );
    const propia = rows[0];
    cicloHttp?.comprobarVigencia();
    if (rows.length !== 1 || !propia || !Number.isSafeInteger(propia.id) ||
        propia.username !== username || (id !== undefined && propia.id !== id)) {
      motivoLimpieza = 'propiedad-dudosa';
      throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
    }
    if (reserva) retirarSesionesPropias(propia);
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

  async function ejecutarCaso() {
    try {
      try {
        await ejecutarFase('preparacion', crear);
      } catch (error) {
        falloPreparacion?.();
        cicloHttp?.registrarFallo();
        // Una violación de unicidad confirma que el INSERT no creó una fila.
        if (!reserva && error instanceof Error && 'code' in error && error.code === '23505') {
          altaIntentada = false;
        }
        errores.push(errorDeFixture(error, 'alta', reserva !== undefined));
        if (altaSinIdentidad) retener('escritura-incierta');
      }
      if (id !== undefined && !errores.length) {
        cicloHttp?.comprobarVigencia();
        casoIniciado = true;
        await caso({ id, username, password });
      }
    } catch (error) {
      errores.push(error);
    } finally {
      try {
        if (cicloHttp) {
          await cicloHttp.drenar(casoIniciado);
          cicloHttp.comprobarVigencia();
        }
        if (reserva ? id !== undefined : altaIntentada) {
          await ejecutarFase('limpieza', limpiar);
        }
      } catch (error) {
        cicloHttp?.registrarFallo();
        errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
        retener(motivoLimpieza);
      } finally {
        cicloHttp?.terminar();
      }
    }
    errores.push(...erroresRetencion);
    if (errores.length === 1) throw errores[0];
    if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
  }

  return cicloHttp ? cicloHttp.ejecutar(ejecutarCaso) : ejecutarCaso();
}
