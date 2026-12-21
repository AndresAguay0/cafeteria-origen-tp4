export type Etapa = 'resetear' | 'sembrar';
export interface Resultado {
  salida: number;
  etapa?: string;
  codigo?: string;
  bloqueoOperativo?: boolean;
}

export interface Control {
  entorno: NodeJS.ProcessEnv;
  puertoAutorizado: number;
  origen: string;
  conectar(): Promise<{
    perdida?: AbortSignal;
    validar(): Promise<boolean>;
    bloquear(): Promise<boolean>;
    liberar(): Promise<void>;
    cerrar(): Promise<void>;
  }>;
  iniciar(): Promise<{
    listo: Promise<boolean>;
    origen?: string;
    caida?: AbortSignal;
    fin?: Promise<void>;
    cerrar(): Promise<void>;
  }>;
  plazoMs: number;
  consultar: typeof fetch;
  navegador(env: NodeJS.ProcessEnv, args: string[]): Promise<{
    fin?: Promise<void>;
    ejecutar(signal: AbortSignal): Promise<number>;
    cerrar(): Promise<void>;
  }>;
  signal: AbortSignal;
}

export interface Caso<T> {
  origenVerificado?: string;
  signal?: AbortSignal;
  origen: string;
  token: string;
  enviar: typeof fetch;
  contexto(): Promise<T & { cerrar(): Promise<void> }>;
  recorrer(contexto: T): Promise<void>;
}

// La entrada puede estar incompleta en JS. El lanzador valida cada recurso antes de usarlo.
export type Contexto = { cerrar(): Promise<void> };
export interface Seleccion<T extends Contexto> {
  origen?: string;
  contexto(signal: AbortSignal): Promise<T>;
  recorrer(contexto: T, signal: AbortSignal): Promise<void>;
}
export type Entrada<T extends Contexto> = Omit<Control, 'navegador'> & {
  casos?: readonly Seleccion<T>[];
  enviar?: typeof fetch;
  registrarResultado?(resultado: Resultado): void;
  navegador(env: NodeJS.ProcessEnv, args: string[]): Promise<{
    caida?: AbortSignal;
    fin?: Promise<void>;
    cerrar(): Promise<void>;
  }>;
};
