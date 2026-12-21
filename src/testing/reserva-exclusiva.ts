export interface DestinoCanonico {
  readonly instancia: string;
  readonly base: string;
}

export interface RutaTesting {
  readonly host: string;
  readonly puerto?: number;
}

interface Observador {
  readonly id: string;
  readonly acceso: 'lectura' | 'escritura';
}

interface TopologiaLocal {
  readonly servicio: string;
  readonly ambito: string;
}

interface TopologiaDocker {
  readonly daemon: string;
  readonly proyecto: string;
  readonly contenedor: string;
  readonly red: string;
  readonly volumen: string;
  readonly miembros: readonly string[];
  readonly observadores: readonly Observador[];
}

interface PerfilBase {
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
}

export type PerfilTesting = PerfilBase & (
  | ({ readonly tipo: 'local' } & TopologiaLocal)
  | ({ readonly tipo: 'docker' } & TopologiaDocker)
);

interface EvidenciaBase {
  readonly destino: DestinoCanonico;
  readonly ruta: RutaTesting;
  readonly esquemaPreparado: boolean;
  readonly accesoRestringidoVigente: boolean;
}

export type InventarioLocal = Partial<EvidenciaBase & TopologiaLocal & {
  readonly accesoExternoObservable: boolean;
}>;

export type InventarioDocker = Partial<EvidenciaBase & TopologiaDocker & {
  readonly contenedorDestinoEfectivo: string;
  readonly postgresPublicado: boolean;
  readonly appPreexistenteActiva: boolean;
  readonly compartidoConDesarrollo: boolean;
}>;
