import { isIP } from 'node:net';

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
  readonly direccionPostgres: string;
}>;

export function identificadorExplicito(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.trim() === valor;
}

function mismaRuta(autorizada: RutaTesting, efectiva?: RutaTesting): boolean {
  return efectiva?.host === autorizada.host && efectiva?.puerto === autorizada.puerto;
}

export function entradaCoincide(perfil: PerfilTesting, ruta: RutaTesting): boolean {
  const { puerto } = ruta;
  if (!identificadorExplicito(ruta.host) || typeof puerto !== 'number' ||
    !Number.isInteger(puerto) || puerto < 1 || puerto > 65535 ||
    !identificadorExplicito(perfil.destino.instancia) || !identificadorExplicito(perfil.destino.base) ||
    !mismaRuta(ruta, perfil.ruta)) return false;

  switch (perfil.tipo) {
    case 'local': return ruta.host === '127.0.0.1';
    case 'docker': return puerto === 5432;
    default: return false;
  }
}

function evidenciaComunCoincide(perfil: PerfilBase, evidencia: Partial<EvidenciaBase>): boolean {
  return evidencia?.destino?.instancia === perfil.destino.instancia &&
    evidencia.destino.base === perfil.destino.base && mismaRuta(perfil.ruta, evidencia.ruta) &&
    evidencia.esquemaPreparado === true && evidencia.accesoRestringidoVigente === true;
}

export function evidenciaLocalCoincide(perfil: PerfilBase & TopologiaLocal, evidencia: InventarioLocal): boolean {
  return evidenciaComunCoincide(perfil, evidencia) &&
    identificadorExplicito(perfil.servicio) && evidencia.servicio === perfil.servicio &&
    identificadorExplicito(perfil.ambito) && evidencia.ambito === perfil.ambito &&
    evidencia.accesoExternoObservable === false;
}

function mismosIds(autorizados: readonly string[], efectivos: readonly string[]): boolean {
  const ids = new Set(autorizados);
  return autorizados.length === efectivos.length && ids.size === autorizados.length &&
    new Set(efectivos).size === efectivos.length &&
    [...efectivos].every(id => identificadorExplicito(id) && ids.has(id));
}

function idsObservadoresDeLectura(observadores: readonly Observador[] | undefined): string[] | undefined {
  if (!Array.isArray(observadores)) return undefined;
  const ids: string[] = [];
  for (const observador of observadores) {
    if (observador?.acceso !== 'lectura' || !identificadorExplicito(observador.id)) return undefined;
    ids.push(observador.id);
  }
  return ids;
}

export function evidenciaDockerCoincide(perfil: PerfilBase & TopologiaDocker, evidencia: InventarioDocker): boolean {
  if (!evidenciaComunCoincide(perfil, evidencia) ||
    typeof evidencia.direccionPostgres !== 'string' ||
    isIP(evidencia.direccionPostgres) === 0 ||
    evidencia.postgresPublicado !== false || evidencia.appPreexistenteActiva !== false ||
    evidencia.compartidoConDesarrollo !== false || evidencia.contenedorDestinoEfectivo !== perfil.contenedor) {
    return false;
  }

  const campos = ['daemon', 'proyecto', 'contenedor', 'red', 'volumen'] as const;
  if (!campos.every(campo => identificadorExplicito(perfil[campo]) && evidencia[campo] === perfil[campo]) ||
    !Array.isArray(perfil.miembros) || !Array.isArray(evidencia.miembros) ||
    !perfil.miembros.includes(perfil.contenedor) || !mismosIds(perfil.miembros, evidencia.miembros)) {
    return false;
  }

  const autorizados = idsObservadoresDeLectura(perfil.observadores);
  const efectivos = idsObservadoresDeLectura(evidencia.observadores);
  return autorizados !== undefined && efectivos !== undefined && mismosIds(autorizados, efectivos);
}
