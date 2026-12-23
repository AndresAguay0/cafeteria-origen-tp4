import type { Sesion } from '../../src/tipos';
import type { conUsuarioExclusivo } from '../../tests/usuario-exclusivo';
import type { EntradaParticipante, CanalParticipante, SalidaBootstrap, SolicitudParticipante } from './bootstrap-reserva';
import type { CasoTransporteHttp } from './transporte-http-seguridad';

interface ClienteRecorridoE {
  post(ruta: string): { send(datos: { username: string; password: string }): PromiseLike<unknown> };
}

export interface PuertosRecorridoSeguridadE {
  readonly canal: CanalParticipante;
  instalarProveedor(participante: SolicitudParticipante): Promise<void>;
  cargarAplicacion(): Promise<{
    readonly almacenSesiones: ReadonlyMap<string, Sesion>;
    abrirCasoHttp(username: string, vigencia: AbortSignal): Promise<CasoTransporteHttp<ClienteRecorridoE>>;
  }>;
  conUsuarioExclusivo: typeof conUsuarioExclusivo;
}

export async function ejecutarRecorridoSeguridadE(
  _entrada: EntradaParticipante, _puertos: PuertosRecorridoSeguridadE,
): Promise<SalidaBootstrap> {
  return { codigoSalida: 1 };
}
