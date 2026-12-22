import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { SondaPreflightPiloto } from './preflight-piloto-docker';
import { isIP } from 'node:net';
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
    crearCliente() {
      throw new Error('No se pudo crear el transporte PostgreSQL de la sonda.');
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
