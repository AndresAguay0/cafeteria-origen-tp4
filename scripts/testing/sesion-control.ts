import type { DestinoCanonico, RutaTesting } from '../../src/testing/reserva-exclusiva';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
import { verificarPrivilegiosTesting, type EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { SesionControl } from './reserva-exclusiva';

export interface DestinoSesionControl {
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
  readonly usuario: string;
  // Se entrega explícitamente desde la configuración autorizada; nunca se deriva del entorno del proceso.
  readonly password: string;
}

export interface ConfiguracionConexionControl extends DestinoSesionControl {
  readonly dedicada: true;
  readonly options: '-c default_transaction_read_only=on';
}

export interface IdentidadBackendControl {
  readonly pid: number;
  readonly inicio: string;
}

export interface ClienteSesionControl {
  // El transporte es dedicado a esta sesión y nunca se reconecta ni troca de cliente.
  connect(): Promise<void>;
  // Evidencia del destino efectivo de este transporte, sin usar solo lo que se pidió al abrirlo.
  identificarDestino(): Promise<Pick<DestinoSesionControl, 'destino' | 'ruta'> | undefined>;
  query(sql: string, parametros?: readonly unknown[]): Promise<{ readonly rows: readonly unknown[] }>;
  on(evento: 'error' | 'end', listener: () => void): void;
  // El puerto resuelve solo después de confirmar el cierre de esta conexión dedicada.
  end(): Promise<void>;
}

export interface PuertosSesionControl {
  crearCliente(configuracion: ConfiguracionConexionControl): ClienteSesionControl;
  programarVerificacion(verificar: () => Promise<void>): () => void;
}

export interface SesionControlVerificable extends SesionControl {
  sinOtrosBackends?(): Promise<boolean>;
  backendsParticipante?(aplicacion: string): Promise<readonly IdentidadBackendControl[] | undefined>;
  readonly perdida: AbortSignal;
  identidadBackend(): IdentidadBackendControl | undefined;
  verificarBloqueo(): Promise<void>;
}

// Protocolo de scripts/e2e/bloqueo.ts. La clave de dos enteros está acotada a la base.
const clavePlaywright = Object.freeze([0x454245, 1] as const);
const identificarBackend = `
  SELECT pg_backend_pid() AS pid, backend_start::text AS inicio,
         current_setting('transaction_read_only') = 'on' AS lectura,
         current_setting('default_transaction_read_only') = 'on' AS "lecturaPorDefecto"
  FROM pg_catalog.pg_stat_activity WHERE pid = pg_backend_pid()`;

const comprobarBloqueo = `
  SELECT pg_backend_pid() AS pid, backend_start::text AS inicio,
         EXISTS (
           SELECT 1 FROM pg_catalog.pg_locks
           WHERE locktype = 'advisory' AND pid = pg_backend_pid()
             AND classid = $1::oid AND objid = $2::oid AND objsubid = 2
             AND mode = 'ExclusiveLock' AND granted
         ) AS propio
  FROM pg_catalog.pg_stat_activity WHERE pid = pg_backend_pid()`;

function filaUnica(filas: readonly unknown[]): Record<string, unknown> {
  const fila = filas[0];
  if (filas.length !== 1 || !fila || typeof fila !== 'object' || Array.isArray(fila)) {
    throw new Error('La respuesta de la sesión de control no es concluyente.');
  }
  return fila as Record<string, unknown>;
}

function leerIdentidad(fila: Record<string, unknown>): IdentidadBackendControl {
  const { pid, inicio } = fila;
  if (typeof pid !== 'number' || !Number.isSafeInteger(pid) || pid <= 0 ||
      !identificadorExplicito(inicio) || !Number.isFinite(Date.parse(inicio))) {
    throw new Error('No se pudo identificar el backend de control.');
  }
  return Object.freeze({ pid, inicio });
}

function esEstadoPrivilegios(fila: Record<string, unknown>): fila is Record<string, unknown> & EstadoPrivilegiosTesting {
  return ['database', 'username', 'session_username'].every(campo => fila[campo] === null || typeof fila[campo] === 'string') &&
    ['superuser', 'createdb', 'createrole', 'replication', 'bypassrls', 'heredaPrivilegiosIncompatibles',
      'grantsFueraDeTesting'].every(campo => typeof fila[campo] === 'boolean');
}

function mismoDestino(esperado: DestinoCanonico, observado?: DestinoCanonico): boolean {
  return observado?.instancia === esperado.instancia && observado.base === esperado.base;
}

export async function conectarSesionControl(
  solicitado: DestinoSesionControl,
  puertos: PuertosSesionControl,
): Promise<SesionControlVerificable> {
  const destino = Object.freeze({ ...solicitado.destino });
  const ruta = Object.freeze({ ...solicitado.ruta });
  const { usuario, password } = solicitado;
  const { puerto } = ruta;
  if (!identificadorExplicito(destino.instancia) || !identificadorExplicito(destino.base) ||
      !identificadorExplicito(usuario) || !identificadorExplicito(ruta.host) ||
      typeof puerto !== 'number' || !Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error('El destino de control requiere una configuración explícita.');
  }

  const cliente = puertos.crearCliente({ destino, ruta, usuario, password, dedicada: true, options: '-c default_transaction_read_only=on' });
  const perdida = new AbortController();
  let identidad: IdentidadBackendControl | undefined;
  let bloqueoPropio = false;
  let bloqueoLiberado = false;
  let transicion = false;
  let cierre: Promise<void> | undefined;
  let cerrando = false;
  let cancelarVigilancia: (() => void) | undefined;
  let verificacionPendiente: Promise<void> | undefined;

  function detenerVigilancia(): void {
    const cancelar = cancelarVigilancia;
    cancelarVigilancia = undefined;
    cancelar?.();
  }

  function invalidar(): void {
    if (perdida.signal.aborted) return;
    bloqueoPropio = false;
    perdida.abort();
    try { detenerVigilancia(); } catch { /* La señal ya impide continuar la vigilancia. */ }
  }

  function exigirActiva(): void {
    if (cerrando || perdida.signal.aborted) throw new Error('La sesión de control ya no está disponible.');
  }

  function iniciarTransicion(): void {
    exigirActiva();
    if (transicion) throw new Error('Hay otra operación de control en curso.');
    transicion = true;
  }

  async function consultar(sql: string, parametros?: readonly unknown[]): Promise<Record<string, unknown>> {
    exigirActiva();
    const { rows } = await cliente.query(sql, parametros);
    exigirActiva();
    return filaUnica(rows);
  }

  async function exigirBloqueoPropio(): Promise<void> {
    const fila = await consultar(comprobarBloqueo, clavePlaywright);
    const observado = leerIdentidad(fila);
    if (fila.propio !== true || observado.pid !== identidad?.pid || observado.inicio !== identidad.inicio) {
      throw new Error('El backend acreditado ya no posee el bloqueo de control.');
    }
  }

  async function verificarBloqueo(): Promise<void> {
    exigirActiva();
    if (!bloqueoPropio || transicion) throw new Error('No hay un bloqueo propio verificable.');
    verificacionPendiente ??= exigirBloqueoPropio().catch(() => {
      if (!cerrando) invalidar();
      throw new Error('No se pudo confirmar la propiedad del bloqueo de control.');
    }).finally(() => { verificacionPendiente = undefined; });
    await verificacionPendiente;
    exigirActiva();
  }

  function cerrar(): Promise<void> {
    if (!cierre) {
      cerrando = true;
      cierre = Promise.resolve().then(() => {
        try { detenerVigilancia(); } catch { /* El cierre del transporte sigue siendo necesario. */ }
        return cliente.end();
      }).catch(() => {
        invalidar();
        throw new Error('No se pudo confirmar el cierre de la sesión de control.');
      });
    }
    return cierre;
  }

  try {
    cliente.on('error', invalidar);
    cliente.on('end', () => { if (!cerrando) invalidar(); });
    await cliente.connect();
    exigirActiva();
  } catch {
    invalidar();
    try { await cerrar(); } catch { /* La apertura sigue sin estar acreditada. */ }
    throw new Error('No se pudo abrir la sesión de control.');
  }

  return {
    perdida: perdida.signal,
    identidadBackend: () => identidad,
    async sinOtrosBackends() {
      await verificarBloqueo();
      const fila = await consultar(`
        SELECT NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_stat_activity
          WHERE datname = current_database() AND pid <> pg_backend_pid()
        ) AS vacio`);
      await verificarBloqueo();
      return fila.vacio === true;
    },
    async backendsParticipante(aplicacion) {
      await verificarBloqueo();
      const { rows } = await cliente.query(`
        SELECT pid, backend_start::text AS inicio,
          (application_name = $1 AND usename = current_user) AS propio
        FROM pg_catalog.pg_stat_activity
        WHERE datname = current_database() AND pid <> pg_backend_pid()`, [aplicacion]);
      await verificarBloqueo();
      const backends: IdentidadBackendControl[] = [];
      for (const observada of rows) {
        const fila = filaUnica([observada]);
        if (fila.propio !== true) return undefined;
        backends.push(leerIdentidad(fila));
      }
      return backends;
    },
    async validarDestino(esperado) {
      iniciarTransicion();
      try {
        if (!mismoDestino(destino, esperado) || bloqueoPropio || bloqueoLiberado) return false;
        const efectivo = await cliente.identificarDestino();
        exigirActiva();
        if (!mismoDestino(destino, efectivo?.destino) || efectivo?.ruta?.host !== ruta.host || efectivo.ruta.puerto !== puerto) {
          invalidar();
          return false;
        }

        const fila = await consultar(identificarBackend);
        const observado = leerIdentidad(fila);
        if (fila.lectura !== true || fila.lecturaPorDefecto !== true ||
            (identidad && (observado.pid !== identidad.pid || observado.inicio !== identidad.inicio))) {
          invalidar();
          return false;
        }
        await verificarPrivilegiosTesting({
          async query(sql, parametros) {
            const estado = await consultar(sql, parametros);
            if (!esEstadoPrivilegios(estado)) throw new Error('Los privilegios de control no son concluyentes.');
            return { rows: [estado] };
          },
          release() { throw new Error('La sesión dedicada se cierra por su propio transporte.'); },
        }, destino.base, usuario);
        exigirActiva();
        identidad = observado;
        return true;
      } catch {
        invalidar();
        return false;
      } finally {
        transicion = false;
      }
    },
    async intentarBloqueo(clave) {
      if (clave.length !== 2 || clave[0] !== clavePlaywright[0] || clave[1] !== clavePlaywright[1]) {
        throw new Error('La clave de coordinación no está autorizada.');
      }
      iniciarTransicion();
      try {
        if (!identidad || bloqueoPropio || bloqueoLiberado) throw new Error('La sesión no puede adquirir el bloqueo.');
        try {
          const fila = await consultar('SELECT pg_try_advisory_lock($1::int, $2::int) AS adquirido', clavePlaywright);
          if (fila.adquirido === false) return false;
          if (fila.adquirido !== true) throw new Error('La adquisición no es concluyente.');
          await exigirBloqueoPropio();
          exigirActiva();
          bloqueoPropio = true;
          const cancelar = puertos.programarVerificacion(async () => {
            if (transicion || !bloqueoPropio || perdida.signal.aborted || cerrando) return;
            try { await verificarBloqueo(); } catch { /* La verificación ya revocó la sesión. */ }
          });
          if (perdida.signal.aborted || cerrando) cancelar();
          else cancelarVigilancia = cancelar;
          exigirActiva();
          return true;
        } catch {
          invalidar();
          throw new Error('No se pudo confirmar la adquisición del bloqueo de control.');
        }
      } finally {
        transicion = false;
      }
    },
    verificarBloqueo,
    async liberarBloqueo() {
      iniciarTransicion();
      try {
        if (!bloqueoPropio) throw new Error('No hay un bloqueo propio para liberar.');
        try {
          detenerVigilancia();
          await verificacionPendiente;
          await exigirBloqueoPropio();
          const fila = await consultar('SELECT pg_advisory_unlock($1::int, $2::int) AS liberado', clavePlaywright);
          exigirActiva();
          if (fila.liberado !== true) throw new Error('La liberación no es concluyente.');
          bloqueoPropio = false;
          bloqueoLiberado = true;
        } catch {
          invalidar();
          throw new Error('No se pudo confirmar la liberación del bloqueo de control.');
        }
      } finally {
        transicion = false;
      }
    },
    cerrar,
  };
}
