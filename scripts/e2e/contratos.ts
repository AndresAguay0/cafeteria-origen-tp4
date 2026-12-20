export type Etapa = 'resetear' | 'sembrar';
export interface Resultado {
  salida: number;
  etapa?: string;
  codigo?: string;
}

export interface Control {
  entorno: NodeJS.ProcessEnv;
  puertoAutorizado: number;
  origen: string;
  conectar(): Promise<{
    validar(): Promise<boolean>;
    bloquear(): Promise<boolean>;
    liberar(): Promise<void>;
    cerrar(): Promise<void>;
  }>;
  iniciar(): Promise<{ listo: Promise<boolean>; cerrar(): Promise<void> }>;
  plazoMs: number;
  consultar: typeof fetch;
  navegador(env: NodeJS.ProcessEnv, args: string[]): Promise<{
    ejecutar(signal: AbortSignal): Promise<number>;
    cerrar(): Promise<void>;
  }>;
  signal: AbortSignal;
}

export interface Caso<T> {
  origen: string;
  token: string;
  enviar: typeof fetch;
  contexto(): Promise<T & { cerrar(): Promise<void> }>;
  recorrer(contexto: T): Promise<void>;
}
