import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
import { posix } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { conCicloHttpSeguridad } from './ciclo-http-seguridad';
import type { ConfirmacionCierre } from './cierre-reserva';
import type { ControlArchivosTp4 } from './confinamiento-imagenes-tp4';
import {
  contratoCubreSeleccion, copiarInventarioAutorizado, copiarResultadosAprobados, esArchivoSeguridad, mismoInventarioSeguridad,
} from './admision-seguridad';
import type {
  AcreditacionEscuchaSeguridad, AlcanceSeguridad, EvidenciaGrafoSeguridad, ObservarResultadosSeguridad, PuertosAdmisionSeguridad,
  ResultadoCasoSeguridad,
} from './admision-seguridad';

export type EntornoExplicito = Readonly<Record<string, string | undefined>>;
export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';

export interface IdentidadProceso {
  readonly pid: number;
  readonly inicio: string;
}

export interface IdentidadCanal {
  readonly etiqueta: string;
  // El supervisor recibe esta identidad del transporte, no del mensaje del participante.
  readonly desconexion?: AbortSignal;
}

export interface SeleccionCalificada {
  readonly cambio: string;
  readonly capacidades: readonly string[];
  readonly archivo: string;
  readonly bloque: string;
  readonly revision: string;
  readonly perfil: string;
}

export interface SolicitudParticipante {
  readonly ejecucion: string;
  readonly destino: DestinoCanonico;
  readonly proceso: IdentidadProceso;
  readonly modo: 'test';
  readonly seleccion: readonly string[];
  readonly capacidades: readonly CapacidadParticipante[];
  readonly seleccionCalificada?: SeleccionCalificada;
}

export interface ParticipanteAsignado extends SolicitudParticipante {
  readonly canal: IdentidadCanal;
}

export interface ReservaParticipantes {
  readonly marcaPropia: boolean;
  readonly bloqueoVigente: boolean;
  readonly asignado: ParticipanteAsignado;
}

export interface RegistroParticipantes {
  estado(proceso: IdentidadProceso): 'activo' | 'terminado' | 'desconocido';
  registrar(solicitud: SolicitudParticipante): void;
}

export type Acreditacion =
  | { readonly aceptada: true; readonly participante: SolicitudParticipante }
  | { readonly aceptada: false };

export interface CanalParticipante {
  readonly desconexion: AbortSignal;
  solicitar(solicitud: SolicitudParticipante): Promise<Acreditacion>;
  solicitarEscuchaPrivada?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<AcreditacionEscuchaSeguridad>;
}

export interface EntradaParticipante {
  readonly solicitud: SolicitudParticipante;
  readonly entorno: EntornoExplicito;
  readonly referenciaCopiada?: SolicitudParticipante;
}

export interface EfectosBootstrap {
  readonly canal?: CanalParticipante;
  readonly admisionSeguridad?: PuertosAdmisionSeguridad;
  instalarGuarda(participante: SolicitudParticipante): Promise<void>;
  cargarSuite(seleccion: readonly string[]): Promise<void | readonly ResultadoCasoSeguridad[]>;
}

export interface EntradaRunner {
  readonly recorrido: 'reservado' | 'historico' | 'aislado';
  readonly entorno: EntornoExplicito;
  readonly heredado: EntornoExplicito;
  readonly seleccion: readonly string[];
  readonly precargas: readonly string[];
  readonly seleccionCalificada?: SeleccionCalificada;
}

export interface PoliticaEntrada {
  readonly seleccionReservada: readonly string[];
  readonly entornoReservado: EntornoExplicito;
  readonly precargasPermitidas: readonly string[];
  readonly seleccionCalificada?: SeleccionCalificada;
}

export interface Lanzamiento {
  readonly recorrido: EntradaRunner['recorrido'];
  readonly entorno: EntornoExplicito;
  readonly seleccion: readonly string[];
  readonly precargas: readonly string[];
  readonly seleccionCalificada?: SeleccionCalificada;
}

export type SalidaBootstrap =
  | { readonly codigoSalida: 0; readonly resultados?: readonly ResultadoCasoSeguridad[] }
  | { readonly codigoSalida: 1; readonly resultados?: readonly ResultadoCasoSeguridad[] };

const configuracionDeCarga = /^(?:NODE_OPTIONS|NODE_PATH|DOTENV_.*|TSX_TSCONFIG_PATH)$/i;
const configuracionDeDestino = /^(?:NODE_ENV|DB_.*|PG.*|DATABASE_URL)$/i;

function listaExplicita(valores: readonly string[]): boolean {
  return Array.isArray(valores) && new Set(valores).size === valores.length &&
    [...valores].every(identificadorExplicito);
}

function mismaSeleccion(esperada: readonly string[], recibida: readonly string[]): boolean {
  return esperada.length === recibida.length && esperada.every((ruta, indice) => ruta === recibida[indice]);
}

function formaSeleccionCalificada(archivos: readonly string[], seleccion: SeleccionCalificada): boolean {
  return archivos.length === 1 && archivos[0] === seleccion.archivo &&
    identificadorExplicito(seleccion.cambio) && identificadorExplicito(seleccion.bloque) && identificadorExplicito(seleccion.revision) &&
    identificadorExplicito(seleccion.perfil) && listaExplicita(seleccion.capacidades) &&
    seleccion.capacidades.length > 0;
}

function seleccionCalificadaValida(archivos: readonly string[], seleccion?: SeleccionCalificada): boolean {
  if (seleccion === undefined) return !archivos.some(archivo =>
    esArchivoSeguridad(posix.normalize(archivo.replaceAll('\\', '/')).toLowerCase()));
  return !!seleccion && formaSeleccionCalificada(archivos, seleccion) && contratoCubreSeleccion(seleccion);
}

// El plan aprobado proviene de la autoridad local del canal, fuera de los mensajes IPC.
export function coincidePlanSeguridadAutorizado(
  aprobado: Omit<SolicitudParticipante, 'proceso'> | undefined, recibido: unknown,
): boolean {
  const seleccion = aprobado?.seleccionCalificada;
  return !!aprobado && !!seleccion && formaSeleccionCalificada(aprobado.seleccion, seleccion) && isDeepStrictEqual(aprobado, recibido);
}

function mismaSeleccionCalificada(esperada?: SeleccionCalificada, recibida?: SeleccionCalificada): boolean {
  if (!esperada || !recibida) return esperada === recibida;
  return esperada.cambio === recibida.cambio && esperada.archivo === recibida.archivo &&
    esperada.bloque === recibida.bloque && esperada.revision === recibida.revision && esperada.perfil === recibida.perfil &&
    mismaSeleccion(esperada.capacidades, recibida.capacidades);
}

function copiarSeleccionCalificada(seleccion: SeleccionCalificada): SeleccionCalificada {
  const { cambio, capacidades, archivo, bloque, revision, perfil } = seleccion;
  return Object.freeze({ cambio, capacidades: Object.freeze([...capacidades]), archivo, bloque, revision, perfil });
}

function participanteValido(
  participante: SolicitudParticipante, planSeguridadAutorizado?: Omit<SolicitudParticipante, 'proceso'>,
): boolean {
  return participante?.modo === 'test' && identificadorExplicito(participante.ejecucion) &&
    identificadorExplicito(participante.destino?.instancia) && identificadorExplicito(participante.destino.base) &&
    Number.isSafeInteger(participante.proceso?.pid) && participante.proceso.pid > 0 &&
    identificadorExplicito(participante.proceso.inicio) && listaExplicita(participante.seleccion) &&
    participante.seleccion.length > 0 && listaExplicita(participante.capacidades) &&
    participante.capacidades.length > 0 && participante.capacidades.every(capacidad =>
      capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar') &&
    (seleccionCalificadaValida(participante.seleccion, participante.seleccionCalificada) ||
      (!!planSeguridadAutorizado && coincidePlanSeguridadAutorizado(planSeguridadAutorizado, copiarPlanParticipante(participante))));
}

export function coincideParticipante(
  esperado: SolicitudParticipante, recibido: SolicitudParticipante, planSeguridadAutorizado?: Omit<SolicitudParticipante, 'proceso'>,
): boolean {
  return participanteValido(recibido, planSeguridadAutorizado) && esperado.ejecucion === recibido.ejecucion &&
    esperado.modo === recibido.modo && esperado.destino.instancia === recibido.destino.instancia &&
    esperado.destino.base === recibido.destino.base && esperado.proceso.pid === recibido.proceso.pid &&
    esperado.proceso.inicio === recibido.proceso.inicio && mismaSeleccion(esperado.seleccion, recibido.seleccion) &&
    mismaSeleccionCalificada(esperado.seleccionCalificada, recibido.seleccionCalificada) &&
    esperado.capacidades.length === recibido.capacidades.length &&
    esperado.capacidades.every(capacidad => recibido.capacidades.includes(capacidad));
}

export function copiarPlanParticipante(solicitud: Omit<SolicitudParticipante, 'proceso'>): Omit<SolicitudParticipante, 'proceso'> {
  const calificada = solicitud.seleccionCalificada;
  return Object.freeze({
    ejecucion: solicitud.ejecucion,
    destino: Object.freeze({ instancia: solicitud.destino.instancia, base: solicitud.destino.base }),
    modo: solicitud.modo,
    seleccion: Object.freeze([...solicitud.seleccion]),
    capacidades: Object.freeze([...solicitud.capacidades]),
    ...(calificada ? { seleccionCalificada: copiarSeleccionCalificada(calificada) } : {}),
  });
}

function copiarParticipante(solicitud: SolicitudParticipante): SolicitudParticipante {
  const { pid, inicio } = solicitud.proceso;
  return Object.freeze({ ...copiarPlanParticipante(solicitud), proceso: Object.freeze({ pid, inicio }) });
}

export function acreditarParticipante(
  reserva: ReservaParticipantes,
  canalObservado: IdentidadCanal,
  solicitud: SolicitudParticipante,
  registro: RegistroParticipantes,
  planSeguridadAutorizado?: Omit<SolicitudParticipante, 'proceso'>,
): Acreditacion {
  try {
    const { asignado } = reserva;
    if (reserva.marcaPropia !== true || reserva.bloqueoVigente !== true ||
        !canalObservado || canalObservado !== asignado.canal || canalObservado.desconexion?.aborted ||
        !participanteValido(asignado, planSeguridadAutorizado) ||
        !coincideParticipante(asignado, solicitud, planSeguridadAutorizado)) {
      return { aceptada: false };
    }
    const participante = copiarParticipante(solicitud);
    if (registro.estado(participante.proceso) !== 'activo' || canalObservado.desconexion?.aborted) {
      return { aceptada: false };
    }
    registro.registrar(participante);
    return canalObservado.desconexion?.aborted ? { aceptada: false } : { aceptada: true, participante };
  } catch {
    return { aceptada: false };
  }
}

async function esperarAcreditacion(
  canal: CanalParticipante,
  desconexion: AbortSignal,
  solicitud: SolicitudParticipante,
): Promise<Acreditacion> {
  if (desconexion.aborted) return { aceptada: false };

  let cancelar: () => void = () => undefined;
  const alDesconectar = new Promise<Acreditacion>(resolve => {
    cancelar = () => resolve({ aceptada: false });
  });
  desconexion.addEventListener('abort', cancelar, { once: true });
  try {
    return await Promise.race([alDesconectar, canal.solicitar(solicitud)]);
  } finally {
    desconexion.removeEventListener('abort', cancelar);
  }
}

interface AcreditacionArranqueSeguridad {
  readonly tipo: 'seguridad';
  readonly evidencia: EvidenciaGrafoSeguridad;
  readonly vigencia: AbortSignal;
  readonly solicitarEscucha?: CanalParticipante['solicitarEscuchaPrivada'];
  readonly acreditarRecursos?: PuertosAdmisionSeguridad['acreditarRecursos'];
  readonly acreditarArbolImagenesTp4?: PuertosAdmisionSeguridad['acreditarArbolImagenesTp4'];
  readonly cargarDobleConexionTp4?: PuertosAdmisionSeguridad['cargarDobleConexionTp4'];
  readonly escucharPrivado?: PuertosAdmisionSeguridad['escucharPrivado'];
  readonly abrirCasoHttp?: PuertosAdmisionSeguridad['abrirCasoHttp'];
  readonly confirmarFinCasos?: PuertosAdmisionSeguridad['confirmarFinCasos'];
}

type AcreditacionArranque =
  | { readonly tipo: 'piloto'; readonly participante: SolicitudParticipante; readonly vigencia: AbortSignal }
  | AcreditacionArranqueSeguridad;

async function acreditarArranque(
  entrada: EntradaParticipante,
  { canal, admisionSeguridad }: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad'>,
): Promise<AcreditacionArranque | undefined> {
  const { entorno, solicitud } = entrada;
  if (!canal) return;
  const { desconexion } = canal;
  if (desconexion.aborted || entorno.NODE_ENV !== 'test' ||
      !participanteValido(solicitud) || entorno.DB_NAME !== solicitud.destino.base ||
      Object.keys(entorno).some(clave => configuracionDeCarga.test(clave))) return;

  const participante = copiarParticipante(solicitud);
  const seleccion = participante.seleccionCalificada;
  if (admisionSeguridad && (!Array.isArray(admisionSeguridad.inventario) || !Array.isArray(admisionSeguridad.modulosAutorizados))) return;
  const inventario = admisionSeguridad && Object.freeze(admisionSeguridad.inventario.map(caso => Object.freeze({ ...caso })));
  const modulos = admisionSeguridad && Object.freeze([...admisionSeguridad.modulosAutorizados]);
  const acreditarGrafo = admisionSeguridad?.acreditarGrafo?.bind(admisionSeguridad);
  const acreditarRecursos = admisionSeguridad?.acreditarRecursos?.bind(admisionSeguridad);
  const acreditarArbolImagenesTp4 = admisionSeguridad?.acreditarArbolImagenesTp4?.bind(admisionSeguridad);
  const cargarDobleConexionTp4 = admisionSeguridad?.cargarDobleConexionTp4?.bind(admisionSeguridad);
  const escucharPrivado = admisionSeguridad?.escucharPrivado?.bind(admisionSeguridad);
  const abrirCasoHttp = admisionSeguridad?.abrirCasoHttp?.bind(admisionSeguridad);
  const confirmarFinCasos = admisionSeguridad?.confirmarFinCasos?.bind(admisionSeguridad);
  const solicitarEscucha = canal.solicitarEscuchaPrivada?.bind(canal);
  const respuesta = await esperarAcreditacion(canal, desconexion, participante);
  if (desconexion.aborted || respuesta?.aceptada !== true ||
      !coincideParticipante(participante, respuesta.participante)) return;

  if (!seleccion) return admisionSeguridad ? undefined : { tipo: 'piloto', participante, vigencia: desconexion };
  if (!inventario || !modulos || !listaExplicita(modulos) || modulos.length === 0) return;
  const alcance = Object.freeze({ participante, inventario });
  const evidencia = await acreditarGrafo?.(alcance, desconexion);
  const declarado = evidencia?.alcance;
  if (desconexion.aborted || !evidencia || !declarado || !coincideParticipante(participante, declarado.participante) ||
      !Array.isArray(evidencia.actividadNoReservada) || evidencia.actividadNoReservada.length !== 0) return;

  const observados = evidencia.modulos;
  if (!listaExplicita(observados) || observados.length !== modulos.length || modulos.some(modulo => !observados.includes(modulo))) return;
  const autorizados = copiarInventarioAutorizado(seleccion, inventario);
  const observadosEnGrafo = copiarInventarioAutorizado(seleccion, declarado.inventario);
  if (!autorizados || !observadosEnGrafo || !mismoInventarioSeguridad(autorizados, observadosEnGrafo) || desconexion.aborted) return;

  return {
    tipo: 'seguridad', vigencia: desconexion, solicitarEscucha, acreditarRecursos, acreditarArbolImagenesTp4, cargarDobleConexionTp4,
    escucharPrivado, abrirCasoHttp, confirmarFinCasos,
    evidencia: Object.freeze({
      alcance: Object.freeze({ participante, inventario: autorizados }), modulos, actividadNoReservada: Object.freeze([]),
    }),
  };
}

// Acredita únicamente el grafo. El permiso de escucha y la ejecución pertenecen a etapas posteriores.
export async function acreditarGrafoParticipante(
  entrada: EntradaParticipante,
  efectos: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad'>,
): Promise<EvidenciaGrafoSeguridad | undefined> {
  try {
    const arranque = await acreditarArranque(entrada, efectos);
    return arranque?.tipo === 'seguridad' && !arranque.vigencia.aborted ? arranque.evidencia : undefined;
  } catch {
    return undefined;
  }
}

interface AdmisionSeguridadAcreditada {
  readonly evidencia: EvidenciaGrafoSeguridad;
  archivosTp4(): ControlArchivosTp4 | undefined;
  habilitarEscuchaPrivada(): Promise<boolean>;
  observarResultados(observar: ObservarResultadosSeguridad): Promise<SalidaBootstrap>;
  cerrar(salida: SalidaBootstrap): Promise<SalidaBootstrap>;
}

function continuarAdmisionSeguridad(
  {
    evidencia, vigencia, solicitarEscucha, acreditarRecursos, acreditarArbolImagenesTp4, cargarDobleConexionTp4,
    escucharPrivado, abrirCasoHttp, confirmarFinCasos,
  }: AcreditacionArranqueSeguridad,
  efectos: Pick<EfectosBootstrap, 'instalarGuarda'>,
): AdmisionSeguridadAcreditada {
  const { alcance } = evidencia;
  const { participante, inventario } = alcance;
  const instalarGuarda = efectos.instalarGuarda.bind(efectos);
  const requiereDobleConexion = inventario.some(caso => caso.capacidad === 'administracion');
  const requiereArbolImagenes = inventario.some(caso => caso.capacidad === 'imagenes-ruta');
  const requiereRecursos = requiereDobleConexion || requiereArbolImagenes;
  let iniciada = false;
  let escuchaHabilitada = false;
  let cerrarPrecarga: ((fin: ConfirmacionCierre) => ConfirmacionCierre) | undefined;
  let archivos: ControlArchivosTp4 | undefined;

  return Object.freeze({
    evidencia,
    archivosTp4: () => archivos,
    async habilitarEscuchaPrivada() {
      if (iniciada || vigencia.aborted || !escucharPrivado) return false;
      iniciada = true;
      try {
        if (requiereDobleConexion && (!cargarDobleConexionTp4 || !acreditarRecursos || !abrirCasoHttp || !confirmarFinCasos ||
            participante.seleccionCalificada?.capacidades.length !== 1)) return false;
        await instalarGuarda(participante);
        if (vigencia.aborted || !solicitarEscucha) return false;

        if (acreditarRecursos) {
          if (await acreditarRecursos(alcance, vigencia) !== 'confirmado' || vigencia.aborted) return false;
        } else if (requiereRecursos) return false;

        if (requiereDobleConexion && cargarDobleConexionTp4) {
          const { precargarSpawnConexionTp4 } = await import('./precarga-conexion-tp4');
          cerrarPrecarga = await precargarSpawnConexionTp4(participante.proceso.pid, vigencia, cargarDobleConexionTp4);
          if (!cerrarPrecarga || vigencia.aborted) return false;
        }
        if (requiereArbolImagenes) {
          if (!acreditarArbolImagenesTp4 || !confirmarFinCasos || !abrirCasoHttp ||
              participante.seleccionCalificada?.capacidades.length !== 1) return false;
          const { precargarArchivosTp4 } = await import('./confinamiento-imagenes-tp4');
          const arbol = await acreditarArbolImagenesTp4(alcance, vigencia);
          if (!arbol) return false;
          archivos = precargarArchivosTp4(participante.proceso.pid, vigencia, arbol);
        }

        const permiso = await solicitarEscucha(alcance, vigencia);
        if (vigencia.aborted || permiso?.autorizada !== true) return false;
        const autorizado = permiso.alcance;
        if (!autorizado || !coincideParticipante(participante, autorizado.participante) ||
            !mismoInventarioSeguridad(inventario, autorizado.inventario)) return false;

        if (vigencia.aborted) return false;
        await escucharPrivado(alcance);
        escuchaHabilitada = true;
        return !vigencia.aborted;
      } catch {
        return false;
      }
    },
    async observarResultados(observar: ObservarResultadosSeguridad): Promise<SalidaBootstrap> {
      try {
        if (vigencia.aborted) return { codigoSalida: 1 };
        const observados = await observar(alcance, vigencia);
        if (vigencia.aborted) return { codigoSalida: 1 };
        const resultados = copiarResultadosAprobados(inventario, observados);
        return resultados && !vigencia.aborted ? { codigoSalida: 0, resultados } : { codigoSalida: 1 };
      } catch {
        return { codigoSalida: 1 };
      }
    },
    async cerrar(salida: SalidaBootstrap): Promise<SalidaBootstrap> {
      // La precarga se cierra aunque la suite haya fallado o la escucha haya sido denegada.
      const requiereConfirmacion = archivos || cerrarPrecarga ||
        (escuchaHabilitada && participante.seleccionCalificada?.cambio === 'adaptacion-tests-tp4-csrf-graphql' && confirmarFinCasos) ||
        (salida.codigoSalida === 0 && (acreditarRecursos || confirmarFinCasos));
      if (!requiereConfirmacion) return vigencia.aborted ? { codigoSalida: 1 } : salida;

      let fin: ConfirmacionCierre = 'incierto';
      try {
        if (!vigencia.aborted) fin = await confirmarFinCasos?.(alcance, vigencia) ?? 'incierto';
      } finally {
        if (cerrarPrecarga) fin = cerrarPrecarga(fin);
        if (archivos) fin = archivos.cerrar(fin);
      }
      return vigencia.aborted || fin !== 'confirmado' ? { codigoSalida: 1 } : salida;
    },
  });
}

// Continuación ligada al mismo canal que acreditó el grafo, sin despachar la suite.
// La observación independiente solo valida resultados aislados. El arranque integral los toma de su propia carga.
export async function prepararAdmisionSeguridad(
  entrada: EntradaParticipante,
  efectos: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad' | 'instalarGuarda'>,
): Promise<AdmisionSeguridadAcreditada | undefined> {
  try {
    const arranque = await acreditarArranque(entrada, efectos);
    if (arranque?.tipo !== 'seguridad' || arranque.vigencia.aborted) return;
    return continuarAdmisionSeguridad(arranque, efectos);
  } catch {
    return undefined;
  }
}

export async function arrancarParticipante(
  entrada: EntradaParticipante,
  efectos: EfectosBootstrap,
): Promise<SalidaBootstrap> {
  try {
    const arranque = await acreditarArranque(entrada, efectos);
    if (!arranque || arranque.vigencia.aborted) return { codigoSalida: 1 };
    if (arranque.tipo === 'seguridad') {
      const admision = continuarAdmisionSeguridad(arranque, efectos);
      if (!await admision.habilitarEscuchaPrivada() || arranque.vigencia.aborted) {
        return await admision.cerrar({ codigoSalida: 1 });
      }
      const salida = await admision.observarResultados(async ({ participante }) =>
        (await conCicloHttpSeguridad(arranque.abrirCasoHttp, arranque.vigencia, () =>
          efectos.cargarSuite(participante.seleccion), admision.archivosTp4())) ?? undefined);
      return await admision.cerrar(salida);
    }
    const { participante, vigencia } = arranque;
    await efectos.instalarGuarda(participante);
    // La guarda también puede ceder el control mientras se instala.
    if (vigencia.aborted) return { codigoSalida: 1 };
    await efectos.cargarSuite(participante.seleccion);
    return { codigoSalida: vigencia.aborted ? 1 : 0 };
  } catch {
    return { codigoSalida: 1 };
  }
}

function configuracionReservadaValida(entrada: EntradaRunner, politica: PoliticaEntrada): boolean {
  const { entorno, heredado, seleccion, precargas } = entrada;
  const aprobado = politica.entornoReservado;
  if (entorno.NODE_ENV !== 'test' || !identificadorExplicito(entorno.DB_NAME) ||
      !listaExplicita(seleccion) || seleccion.length === 0 || !listaExplicita(politica.seleccionReservada) ||
      !mismaSeleccion(politica.seleccionReservada, seleccion) || !listaExplicita(precargas) ||
      !seleccionCalificadaValida(seleccion, entrada.seleccionCalificada) ||
      !mismaSeleccionCalificada(politica.seleccionCalificada, entrada.seleccionCalificada) ||
      !listaExplicita(politica.precargasPermitidas) ||
      !precargas.every(precarga => politica.precargasPermitidas.includes(precarga))) return false;

  const clavesAprobadas = Object.keys(aprobado);
  if (Object.keys(entorno).length !== clavesAprobadas.length || !clavesAprobadas.every(clave =>
    Object.hasOwn(entorno, clave) && typeof aprobado[clave] === 'string' && entorno[clave] === aprobado[clave] &&
    !configuracionDeCarga.test(clave))) return false;

  return Object.entries(heredado).every(([clave, valor]) => {
    if (valor === undefined) return true;
    if (configuracionDeCarga.test(clave)) return false;
    const claveAprobada = clavesAprobadas.find(nombre => nombre.toUpperCase() === clave.toUpperCase());
    if (claveAprobada !== undefined) return claveAprobada === clave && valor === aprobado[claveAprobada];
    return !configuracionDeDestino.test(clave);
  });
}

export async function ejecutarEntrada(
  entrada: EntradaRunner,
  politica: PoliticaEntrada,
  lanzar: (configuracion: Lanzamiento) => Promise<SalidaBootstrap>,
): Promise<SalidaBootstrap> {
  try {
    const { recorrido, entorno, seleccion, precargas, seleccionCalificada } = entrada;
    switch (recorrido) {
      case 'reservado': {
        if (!Array.isArray(seleccion) || !Array.isArray(precargas) ||
            (seleccionCalificada !== undefined && (!seleccionCalificada || !Array.isArray(seleccionCalificada.capacidades)))) {
          return { codigoSalida: 1 };
        }
        const configuracion: Lanzamiento = Object.freeze({
          recorrido,
          entorno: Object.freeze({ ...entorno }),
          seleccion: Object.freeze([...seleccion]),
          precargas: Object.freeze([...precargas]),
          ...(seleccionCalificada ? { seleccionCalificada: copiarSeleccionCalificada(seleccionCalificada) } : {}),
        });
        if (!configuracionReservadaValida({ ...configuracion, heredado: entrada.heredado }, politica)) return { codigoSalida: 1 };
        return await lanzar(configuracion);
      }
      case 'historico':
      case 'aislado':
        if (seleccionCalificada !== undefined) return { codigoSalida: 1 };
        return await lanzar({ recorrido, entorno: { ...entorno }, seleccion: [...seleccion], precargas: [...precargas] });
      default:
        return { codigoSalida: 1 };
    }
  } catch {
    return { codigoSalida: 1 };
  }
}
