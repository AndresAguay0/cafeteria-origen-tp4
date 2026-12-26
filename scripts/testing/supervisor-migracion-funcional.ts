import type { IdentidadProceso } from './bootstrap-reserva';
import type { IdentidadBackend, MarcaPersistente, PuertosDrenaje, RegistroCierreReserva } from './cierre-reserva';
import type { PuertosReserva, SolicitudReserva } from './reserva-exclusiva';
import type { SesionControlVerificable } from './sesion-control';
import type { ResultadoMigracion } from '../../tests/migracion-funcional-recorrido';

export const ambitoMigracionFuncional = 'migracion-tests-funcionales-tp4';

interface EjecucionMigracionLocal {
  readonly proceso: IdentidadProceso;
  readonly backends: readonly IdentidadBackend[];
  readonly fin: Promise<readonly ResultadoMigracion[] | undefined>;
  readonly drenaje: Omit<PuertosDrenaje, 'inspeccionarCatalogo' | 'sesion'>;
  verificarCustodia(): Promise<void>;
  cerrar(): Promise<void>;
}

export interface PuertosSupervisionMigracion {
  readonly registro: PuertosReserva['registro'] & RegistroCierreReserva;
  inventarioLocal: PuertosReserva['inventarioLocal'];
  conectarControl(): Promise<SesionControlVerificable>;
  iniciar(marca: MarcaPersistente, control: SesionControlVerificable): Promise<EjecucionMigracionLocal>;
}

export async function supervisarMigracionFuncional(
  _archivos: readonly string[], _solicitud: SolicitudReserva, _puertos: PuertosSupervisionMigracion,
) {
  return false;
}
