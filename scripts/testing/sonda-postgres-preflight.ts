import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { SondaPreflightPiloto } from './preflight-piloto-docker';
import { isIP } from 'node:net';
import { Client } from 'pg';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';

export interface CredencialesSondaPreflight {
  readonly usuario?: string;
  readonly password?: string;
}

export interface ConfiguracionClienteSondaPreflight {
  readonly direccion: string;
  readonly puerto: number;
  readonly base: string;
  readonly usuario: 'origen_test_app';
  readonly password: string;
  readonly dedicada: true;
  readonly soloLectura: true;
  readonly ssl: false;
}

export interface ClienteSondaPreflight {
  conectar(): Promise<void>;
  observarSesion(): Promise<{
    readonly direccion?: string;
    readonly puerto?: number;
    readonly base?: string;
    readonly usuario?: string;
    readonly soloLectura?: boolean;
  } | undefined>;
  leerCatalogo(): Promise<{
    readonly esquemaVerificado?: boolean;
    readonly catalogoVacio?: boolean;
  } | undefined>;
  cerrar(): Promise<'confirmado' | 'incierto'>;
}

export interface PuertosSondaPostgresPreflight {
  crearCliente(configuracion: ConfiguracionClienteSondaPreflight): ClienteSondaPreflight;
}

export function crearPuertosPgSondaPreflight(): PuertosSondaPostgresPreflight {
  return {
    crearCliente(configuracion) {
      const { direccion, puerto, base, usuario, password } = configuracion;
      const fallo = () => new Error('No se pudo acreditar el transporte PostgreSQL de la sonda.');
      if (!isIP(direccion) || puerto !== 5432 || base !== 'origen_test' ||
        usuario !== 'origen_test_app' || !identificadorExplicito(password) ||
        configuracion.dedicada !== true || configuracion.soloLectura !== true ||
        configuracion.ssl !== false) throw fallo();

      let cliente: Client;
      try {
        cliente = new Client({
          host: direccion, port: puerto, database: base, user: usuario, password,
          options: '-c default_transaction_read_only=on',
          ssl: false, connectionTimeoutMillis: 5000, query_timeout: 5000,
        });
      } catch { throw fallo(); }

      let iniciada = false;
      let activa = false;
      let perdida = false;
      let acreditada = false;
      let consultando = false;
      let cierre: Promise<'confirmado' | 'incierto'> | undefined;
      const invalidar = () => { perdida = true; acreditada = false; };
      cliente.on('error', invalidar);
      cliente.on('end', invalidar);

      function exigirActiva() {
        if (!activa || perdida || cierre) throw fallo();
      }
      async function consultar(sql: string, parametros?: unknown[]) {
        exigirActiva();
        const { rows } = await cliente.query<Record<string, unknown>>(sql, parametros);
        exigirActiva();
        return rows;
      }
      async function observar<T>(operacion: () => Promise<T>): Promise<T> {
        exigirActiva();
        if (consultando) throw fallo();
        consultando = true;
        try { return await operacion(); }
        catch { invalidar(); throw fallo(); }
        finally { consultando = false; }
      }

      return {
        async conectar() {
          if (iniciada || perdida || cierre) throw fallo();
          iniciada = true;
          try {
            await cliente.connect();
            activa = true;
            await consultar('BEGIN READ ONLY');
          } catch { invalidar(); throw fallo(); }
        },
        observarSesion() {
          return observar(async () => {
            acreditada = false;
            const filas = await consultar(`
              SELECT pg_catalog.host(pg_catalog.inet_server_addr()) AS direccion,
                     pg_catalog.inet_server_port() AS puerto,
                     pg_catalog.current_database() AS base,
                     current_user AS usuario, session_user AS "usuarioSesion",
                     pg_catalog.current_setting('transaction_read_only') = 'on' AS "soloLectura"
            `);
            const fila = filas[0];
            if (filas.length !== 1 || !fila || fila.direccion !== direccion || fila.puerto !== puerto ||
              fila.base !== base || fila.usuario !== usuario || fila.usuarioSesion !== usuario ||
              fila.soloLectura !== true) throw fallo();
            acreditada = true;
            return { direccion, puerto, base, usuario, soloLectura: fila.soloLectura };
          });
        },
        leerCatalogo() {
          return observar(async () => {
            if (!acreditada) throw fallo();
            const tablas = ['usuarios', 'productos', 'pedidos', 'pedido_items', 'comentarios'];
            const relaciones = await consultar(`
              SELECT n.nspname AS esquema, c.relname AS tabla
              FROM pg_catalog.pg_class c
              JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
              WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname::text = ANY($1::text[])
            `, [tablas]);
            const observadas = new Set(relaciones.map(fila => fila.esquema === 'public' ? fila.tabla : undefined));
            if (relaciones.length !== tablas.length || !tablas.every(tabla => observadas.has(tabla))) throw fallo();
            const filas = await consultar('SELECT NOT EXISTS (SELECT 1 FROM public.productos) AS "catalogoVacio"');
            if (filas.length !== 1 || filas[0]?.catalogoVacio !== true) throw fallo();
            return { esquemaVerificado: true, catalogoVacio: true };
          });
        },
        cerrar() {
          activa = false;
          cierre ??= Promise.resolve().then(() => cliente.end()).then(
            () => 'confirmado' as const,
            () => 'incierto' as const,
          );
          return cierre;
        },
      };
    },
  };
}

export function abrirSondaPostgresPreflight(
  inventario: Readonly<InventarioDocker>,
  credenciales: CredencialesSondaPreflight,
  puertos: PuertosSondaPostgresPreflight,
): Promise<SondaPreflightPiloto> {
  const rechazar = () => new Error('No se pudo acreditar la sonda PostgreSQL del preflight.');
  const destino = inventario.destino;
  const ruta = inventario.ruta;
  const puerto = ruta?.puerto;
  const direccion = inventario.direccionPostgres;
  const miembrosValidos = Array.isArray(inventario.miembros) &&
    inventario.miembros.length > 0 && inventario.miembros.every(identificadorExplicito) &&
    new Set(inventario.miembros).size === inventario.miembros.length &&
    identificadorExplicito(inventario.contenedor) && inventario.miembros.includes(inventario.contenedor);
  const inventarioValido = identificadorExplicito(destino?.instancia) && identificadorExplicito(destino.base) &&
    identificadorExplicito(ruta?.host) && puerto === 5432 && identificadorExplicito(direccion) &&
    isIP(direccion) !== 0 && inventario.postgresPublicado === false &&
    inventario.compartidoConDesarrollo === false && inventario.appPreexistenteActiva === false &&
    inventario.esquemaPreparado === true && inventario.accesoRestringidoVigente === true &&
    identificadorExplicito(inventario.daemon) && identificadorExplicito(inventario.proyecto) &&
    inventario.contenedorDestinoEfectivo === inventario.contenedor &&
    identificadorExplicito(inventario.red) && identificadorExplicito(inventario.volumen) && miembrosValidos &&
    Array.isArray(inventario.observadores) && inventario.observadores.every(observador =>
      observador?.acceso === 'lectura' && identificadorExplicito(observador.id));
  const credencialesValidas = credenciales?.usuario === 'origen_test_app' &&
    typeof credenciales.password === 'string' && credenciales.password.length > 0 &&
    credenciales.password.trim() === credenciales.password;
  if (!inventarioValido || !credencialesValidas) return Promise.reject(rechazar());

  let cliente: ClienteSondaPreflight;
  try {
    cliente = puertos.crearCliente({
      direccion,
      puerto,
      base: destino.base,
      usuario: 'origen_test_app',
      password: credenciales.password,
      dedicada: true,
      soloLectura: true,
      ssl: false,
    });
  } catch {
    return Promise.reject(rechazar());
  }

  return (async () => {
    let conectado = false;
    let cerrada = false;
    let cierre: Promise<'confirmado' | 'incierto'> | undefined;
    let sesionAcreditada = false;
    async function cerrar(): Promise<'confirmado' | 'incierto'> {
      if (!cierre) {
        cerrada = true;
        cierre = Promise.resolve().then(() => cliente.cerrar()).catch(() => 'incierto');
      }
      const resultado = await cierre;
      if (resultado !== 'confirmado') throw rechazar();
      return 'confirmado';
    }
    try {
      await cliente.conectar();
      conectado = true;
    } catch {
      try { await cerrar(); } catch { /* El error exterior conserva diagnóstico genérico. */ }
      throw rechazar();
    }

    return {
      async observarSesion() {
        if (!conectado || cerrada) throw rechazar();
        try {
          const observada = await cliente.observarSesion();
          sesionAcreditada = observada?.direccion === direccion && observada.puerto === puerto &&
            observada.base === destino.base && observada.usuario === 'origen_test_app' && observada.soloLectura === true;
          return observada;
        } catch {
          sesionAcreditada = false;
          try { await cerrar(); } catch { /* El fallo se comunica sin datos del transporte. */ }
          throw rechazar();
        }
      },
      async leerCatalogo() {
        if (!conectado || cerrada || !sesionAcreditada) throw rechazar();
        try {
          const evidencia = await cliente.leerCatalogo();
          if (evidencia?.esquemaVerificado !== true || evidencia.catalogoVacio !== true) {
            sesionAcreditada = false;
            try { await cerrar(); } catch { /* El preflight rechazará el estado incierto. */ }
            throw rechazar();
          }
          return { esquemaVerificado: true, catalogoVacio: true };
        } catch {
          sesionAcreditada = false;
          try { await cerrar(); } catch { /* El error exterior es genérico. */ }
          throw rechazar();
        }
      },
      cerrar,
    };
  })();
}
