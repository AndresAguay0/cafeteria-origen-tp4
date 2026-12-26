import {
  arrancarParticipante, type EfectosBootstrap, type EntradaParticipante,
} from '../scripts/testing/bootstrap-reserva';
import type { InstalacionProveedorReservado } from '../src/testing/proveedor-conexiones-reservadas';
import type { DatosProducto } from '../src/tipos';

type ProductoReferencia = DatosProducto & { id: number; activo: boolean };

export interface ReferenciaMigracionFuncional {
  readonly previo: readonly ProductoReferencia[];
  readonly catalogo: readonly ProductoReferencia[];
  readonly mesas: readonly number[];
}

interface PuertosMigracionFuncional extends Pick<EfectosBootstrap, 'canal' | 'instalarGuarda'> {
  readonly proveedor: Omit<InstalacionProveedorReservado, 'proposito'>;
  readonly mesasRequeridas: readonly number[];
  verificarMesa(numero: number): Promise<void>;
  cargarSuite(seleccion: readonly string[], referencia?: ReferenciaMigracionFuncional): Promise<void>;
}

export function arrancarMigracionFuncionalReservada(entrada: EntradaParticipante, puertos: PuertosMigracionFuncional) {
  // Punto de entrada para la regresión RED. Por ahora delega en el comportamiento existente.
  const { canal, instalarGuarda, cargarSuite } = puertos;
  return arrancarParticipante(entrada, { canal, instalarGuarda, cargarSuite });
}
