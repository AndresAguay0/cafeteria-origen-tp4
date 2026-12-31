import { Client } from 'pg';
import { entradaCoincide, evidenciaLocalCoincide, type DestinoCanonico, type InventarioDocker, type InventarioLocal, type PerfilTesting, type RutaTesting } from '../../src/testing/reserva-exclusiva';
import type { ClienteSesionControl, ConfiguracionConexionControl, PuertosSesionControl } from './sesion-control';
import { isIP } from 'node:net';

const intervaloVigilanciaMs = 1000;

function evidenciaDockerCompleta(inventario: InventarioDocker): boolean {
  return typeof inventario.direccionPostgres === 'string' &&
    isIP(inventario.direccionPostgres) !== 0 &&
    typeof inventario.destino?.instancia === 'string' &&
    inventario.destino.instancia.length > 0 &&
    typeof inventario.destino.base === 'string' && inventario.destino.base.length > 0 &&
    typeof inventario.ruta?.host === 'string' && inventario.ruta.host.length > 0 &&
    inventario.ruta.puerto === 5432 && inventario.postgresPublicado === false &&
    inventario.compartidoConDesarrollo === false && inventario.esquemaPreparado === true &&
    inventario.accesoRestringidoVigente === true && inventario.appPreexistenteActiva === false &&
    typeof inventario.daemon === 'string' && inventario.daemon.length > 0 &&
    typeof inventario.proyecto === 'string' && inventario.proyecto.length > 0 &&
    typeof inventario.contenedor === 'string' && inventario.contenedorDestinoEfectivo === inventario.contenedor &&
    typeof inventario.red === 'string' && typeof inventario.volumen === 'string' &&
    Array.isArray(inventario.miembros) && inventario.miembros.includes(inventario.contenedor) &&
    Array.isArray(inventario.observadores) && inventario.observadores.every(observador => observador.acceso === 'lectura');
}

function leerDestinoEfectivo(filas: readonly unknown[], destino: DestinoCanonico, ruta: RutaTesting, direccion: string) {
  if (filas.length !== 1) return undefined;
  const fila = filas[0];
  if (fila === null || typeof fila !== 'object' || Array.isArray(fila)) return undefined;
  const evidencia = fila as Record<string, unknown>;
  if (
    evidencia.host !== direccion ||
    evidencia.puerto !== ruta.puerto ||
    evidencia.base !== destino.base
  ) return undefined;
  return {
    destino: { instancia: destino.instancia, base: destino.base },
    ruta: { host: ruta.host, puerto: ruta.puerto },
  };
}

function exigirConfiguracionCompatible(configuracion: ConfiguracionConexionControl, inventario: InventarioDocker): void {
  const destino = inventario.destino;
  const ruta = inventario.ruta;
  if (!evidenciaDockerCompleta(inventario) || configuracion.dedicada !== true ||
    configuracion.options !== '-c default_transaction_read_only=on' ||
    !destino || !ruta || configuracion.destino.instancia !== destino.instancia ||
    configuracion.destino.base !== destino.base ||
    configuracion.ruta.host !== ruta.host || configuracion.ruta.puerto !== ruta.puerto ||
    configuracion.usuario !== 'origen_test_app' ||
    typeof configuracion.password !== 'string' || configuracion.password.length === 0) {
    throw new Error('La sesión de control no coincide con la evidencia Docker autorizada.');
  }
}

export function crearPuertosPostgresSesionControl(inventario: InventarioDocker): PuertosSesionControl {
  return puertosControl(configuracion => {
    exigirConfiguracionCompatible(configuracion, inventario);
    if (!inventario.direccionPostgres) throw new Error('Falta la dirección de control acreditada.');
    return inventario.direccionPostgres;
  });
}

export function crearPuertosPostgresControlLocal(
  perfil: Extract<PerfilTesting, { tipo: 'local' }>, inventario: InventarioLocal,
): PuertosSesionControl {
  return puertosControl(configuracion => {
    if (!entradaCoincide(perfil, configuracion.ruta) || !evidenciaLocalCoincide(perfil, inventario) ||
        configuracion.destino.instancia !== perfil.destino.instancia || configuracion.destino.base !== 'origen_test' ||
        perfil.destino.base !== 'origen_test' || configuracion.usuario !== 'origen_test_app' ||
        configuracion.dedicada !== true || configuracion.options !== '-c default_transaction_read_only=on' ||
        !configuracion.password || configuracion.password.trim() !== configuracion.password) {
      throw new Error('La sesión de control no coincide con la evidencia local autorizada.');
    }
    return configuracion.ruta.host;
  });
}

function puertosControl(comprobar: (configuracion: ConfiguracionConexionControl) => string): PuertosSesionControl {
  return {
    crearCliente(configuracion): ClienteSesionControl {
      const direccion = comprobar(configuracion);
      const cliente = new Client({
        host: configuracion.ruta.host,
        port: configuracion.ruta.puerto,
        database: configuracion.destino.base,
        user: configuracion.usuario,
        password: configuracion.password,
        options: configuracion.options,
        ssl: false,
        connectionTimeoutMillis: 5000,
        query_timeout: 5000,
      });
      let apertura: Promise<void> | undefined;
      let cierre: Promise<void> | undefined;
      let conectado = false;
      let cerrando = false;

      return {
        connect() {
          if (cierre || cerrando) return Promise.reject(new Error('El transporte de control ya está cerrado.'));
          apertura ??= cliente.connect().then(() => { conectado = true; });
          return apertura;
        },
        async identificarDestino() {
          if (!conectado || cerrando) return undefined;
          try {
            const { rows } = await cliente.query(
              'SELECT host(inet_server_addr()) AS host, inet_server_port() AS puerto, current_database() AS base',
            );
            if (cerrando) return undefined;
            return leerDestinoEfectivo(rows, configuracion.destino, configuracion.ruta, direccion);
          } catch {
            return undefined;
          }
        },
        async query(sql, parametros) {
          if (!conectado || cerrando) throw new Error('El transporte de control no está disponible.');
          const resultado = await cliente.query(sql, parametros === undefined ? undefined : [...parametros]);
          return { rows: resultado.rows };
        },
        on(evento, listener) { cliente.on(evento, listener); },
        end() {
          if (!cierre) {
            cerrando = true;
            cierre = cliente.end().then(() => undefined);
          }
          return cierre;
        },
      };
    },
    programarVerificacion(verificar) {
      let activa = true;
      let pendiente = false;
      const reloj = setInterval(() => {
        if (!activa || pendiente) return;
        pendiente = true;
        void verificar().catch(() => undefined).finally(() => { pendiente = false; });
      }, intervaloVigilanciaMs);
      return () => {
        if (!activa) return;
        activa = false;
        clearInterval(reloj);
      };
    },
  };
}
