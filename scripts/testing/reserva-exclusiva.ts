import type {
  DestinoCanonico, InventarioDocker, InventarioLocal, PerfilTesting, RutaTesting,
} from '../../src/testing/reserva-exclusiva';
import {
  entradaCoincide, evidenciaDockerCoincide, evidenciaLocalCoincide, identificadorExplicito,
} from '../../src/testing/reserva-exclusiva';

export interface SolicitudReserva {
  readonly ejecucion: string;
  readonly ruta: RutaTesting;
  readonly perfil: PerfilTesting;
}

export interface RegistroReserva {
  // Creación exclusiva por instancia y base, sin reemplazo ni caducidad implícitos.
  intentarCrear(destino: DestinoCanonico, ejecucion: string): Promise<boolean>;
  retirarPropia(destino: DestinoCanonico, ejecucion: string): Promise<boolean>;
}

export interface SesionControl {
  // La comprobación de destino, rol y privilegios corresponde a esta misma sesión.
  validarDestino(destino: DestinoCanonico): Promise<boolean>;
  intentarBloqueo(clave: readonly [number, number]): Promise<boolean>;
  liberarBloqueo(): Promise<void>;
  cerrar(): Promise<void>;
}

export interface PuertosReserva {
  inventarioLocal(ruta: RutaTesting): Promise<InventarioLocal>;
  inventarioDocker(ruta: RutaTesting): Promise<InventarioDocker>;
  readonly registro: RegistroReserva;
  // Abre únicamente la sesión dedicada de control de solo lectura.
  conectarControl(ruta: RutaTesting, destino: DestinoCanonico): Promise<SesionControl>;
  ejecutarSuite(): Promise<void>;
}

export type ResultadoReserva = { readonly admitida: true } | {
  readonly admitida: false;
  readonly etapa: 'perfil' | 'registro' | 'control' | 'bloqueo';
};

// Misma clave de sesión que scripts/e2e/bloqueo.ts, sin cargar su adaptador.
const claveCoordinacion = [0x454245, 1] as const;

async function acreditarPerfil(solicitud: SolicitudReserva, puertos: PuertosReserva): Promise<boolean> {
  const { perfil, ruta, ejecucion } = solicitud;
  if (!identificadorExplicito(ejecucion) || !entradaCoincide(perfil, ruta)) return false;

  return perfil.tipo === 'local'
    ? evidenciaLocalCoincide(perfil, await puertos.inventarioLocal(ruta))
    : evidenciaDockerCoincide(perfil, await puertos.inventarioDocker(ruta));
}

export async function acreditarSesionReserva(
  sesion: SesionControl,
  destino: DestinoCanonico,
): Promise<'control' | 'bloqueo' | undefined> {
  let etapa: 'control' | 'bloqueo' = 'control';
  try {
    if (await sesion.validarDestino(destino) !== true) return etapa;
    etapa = 'bloqueo';
    if (await sesion.intentarBloqueo(claveCoordinacion) !== true) return etapa;
    return undefined;
  } catch {
    return etapa;
  }
}

export async function ejecutarConReserva(
  solicitud: SolicitudReserva,
  puertos: PuertosReserva,
): Promise<ResultadoReserva> {
  let sesion: SesionControl;
  let etapa: 'perfil' | 'registro' | 'control' = 'perfil';
  const { ejecucion, ruta, perfil } = solicitud;
  let destino: DestinoCanonico;

  try {
    if (!await acreditarPerfil(solicitud, puertos)) return { admitida: false, etapa };

    etapa = 'registro';
    destino = { instancia: perfil.destino.instancia, base: perfil.destino.base };
    if (await puertos.registro.intentarCrear(destino, ejecucion) !== true) {
      return { admitida: false, etapa };
    }

    etapa = 'control';
    sesion = await puertos.conectarControl(ruta, destino);
  } catch {
    return { admitida: false, etapa };
  }

  const rechazo = await acreditarSesionReserva(sesion, destino);
  if (rechazo !== undefined) {
    try {
      await sesion.cerrar();
    } catch {
      // El cierre fallido deja retenida la marca propia.
    }
    return { admitida: false, etapa: rechazo };
  }

  // El fin del callback no acredita el drenaje. La marca y la sesión quedan retenidas
  // hasta que el supervisor de cierre pueda comprobar el estado de todos los recursos.
  try {
    await puertos.ejecutarSuite();
  } catch {
    throw new Error('Falló la ejecución de la suite. La reserva queda retenida.');
  }
  return { admitida: true };
}
