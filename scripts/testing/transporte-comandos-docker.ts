import type { TransporteComandosDocker } from './inspeccion-docker-host';

export interface ConfiguracionTransporteDocker {
  readonly contexto: string;
  readonly daemonId: string;
  readonly timeoutMs?: number;
  readonly maxSalidaBytes?: number;
  readonly cancelacion?: AbortSignal;
}

export function crearTransporteComandosDocker(
  _configuracion: ConfiguracionTransporteDocker,
): TransporteComandosDocker {
  throw new Error('El transporte de comandos Docker no está implementado.');
}
