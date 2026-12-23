import type { Sesion } from '../../src/tipos';
import type { HttpCasoSeguridad } from './admision-seguridad';
import type { ConfirmacionCierre } from './cierre-reserva';

export type IdentidadCasoHttp =
  | { readonly tipo: 'usuario-exclusivo'; readonly username: string }
  | { readonly tipo: 'sesion-sintetica'; readonly sid: string }
  | { readonly tipo: 'anonimo' };

export interface PuertosTransporteHttpSeguridad<Peticion, Cliente> {
  readonly almacenSesiones: ReadonlyMap<string, Sesion>;
  escuchar(
    direccion: { readonly host: '127.0.0.1'; readonly puerto: 0 },
    atender: (peticion: Peticion) => Promise<void>,
  ): Promise<{ readonly origen: URL; cerrar(): Promise<ConfirmacionCierre> }>;
  crearCliente(origen: URL): Cliente;
  atender(peticion: Peticion, registrarTrabajo: (trabajo: Promise<unknown>) => void): Promise<void>;
}

export interface CasoTransporteHttp<Cliente> extends HttpCasoSeguridad {
  readonly cliente: Cliente;
  cerrarListener(): Promise<ConfirmacionCierre>;
}

export async function abrirCasoTransporteHttpSeguridad<Peticion, Cliente>(
  _identidad: IdentidadCasoHttp,
  _vigencia: AbortSignal,
  _puertos: PuertosTransporteHttpSeguridad<Peticion, Cliente>,
  _limpiarDependencias: () => Promise<void>,
): Promise<CasoTransporteHttp<Cliente> | undefined> {
  // El contrato queda cerrado hasta implementar la integración.
  return undefined;
}
