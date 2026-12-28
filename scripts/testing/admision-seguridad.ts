import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';
import type { ConfirmacionCierre } from './cierre-reserva';
import type { ArbolImagenesTp4Acreditado } from './confinamiento-imagenes-tp4';
import type { Sesion } from '../../src/tipos';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
import { archivoFalla30, bloqueFalla30, inventarioFalla30 } from './registro-falla-30';
import { archivoCa31, cambioTp4, inventarioSeguridadCa31, inventarioSeguridadTp4 } from './registro-seguridad-tp4';

type IdentidadCriterio = Pick<SeleccionCalificada, 'cambio' | 'archivo' | 'bloque'> & {
  readonly capacidad: string;
  readonly criterio: string;
};

export type CasoSeguridad = IdentidadCriterio & (
  | { readonly tipo: 'caso' | 'padre' }
  | { readonly tipo: 'subcaso'; readonly rol: 'MOZO' | 'BARISTA' | 'ADMIN' }
);

export interface AlcanceSeguridad {
  readonly participante: SolicitudParticipante;
  readonly inventario: readonly CasoSeguridad[];
}

export interface EvidenciaGrafoSeguridad {
  readonly alcance: AlcanceSeguridad;
  readonly modulos: readonly string[];
  readonly actividadNoReservada: readonly (
    'hook-historico' | 'preparacion-global' | 'limpieza-global' | 'solo-dobles'
  )[];
}

export type AcreditacionEscuchaSeguridad =
  | { readonly autorizada: true; readonly alcance: AlcanceSeguridad }
  | { readonly autorizada: false };

export interface ResultadoCasoSeguridad {
  readonly caso: CasoSeguridad;
  readonly resultado: 'aprobado' | 'fallido' | 'skip' | 'todo';
  readonly evidencias?: readonly ['CA-69'];
}

export type ObservarResultadosSeguridad = (
  alcance: AlcanceSeguridad, vigencia: AbortSignal,
) => Promise<readonly ResultadoCasoSeguridad[] | undefined>;

export interface HttpCasoSeguridad {
  readonly almacenSesiones: ReadonlyMap<string, Sesion>;
  vincularVigencia?(vigencia: AbortSignal): void;
  cerrarAdmision(): void;
  // El transporte devuelve «incierto» cuando pierde la posibilidad de observar el fin del trabajo del servidor.
  confirmarFinSolicitudes(): Promise<ConfirmacionCierre>;
  confirmarFinTrabajoAsociado(): Promise<ConfirmacionCierre>;
  limpiarDependencias(): Promise<void>;
}

export interface DobleConexionTp4 {
  spawn(...argumentos: unknown[]): unknown;
  trabajosPendientes(): readonly Promise<void>[];
}

export interface PuertosAdmisionSeguridad {
  readonly inventario: readonly CasoSeguridad[];
  readonly modulosAutorizados: readonly string[];
  acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
  acreditarRecursos?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<ConfirmacionCierre>;
  acreditarArbolImagenesTp4?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<ArbolImagenesTp4Acreditado | undefined>;
  cargarDobleConexionTp4?(): Promise<DobleConexionTp4>;
  escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
  abrirCasoHttp?(username: string): HttpCasoSeguridad;
  confirmarFinCasos?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<ConfirmacionCierre>;
}

interface ContratoSeguridad {
  readonly cambio: string;
  readonly criterios: Readonly<Record<string, readonly string[]>>;
}

// Identidades lógicas. El registro físico de Node se acredita por separado.
export const archivoRecorridoSeguridadE = 'scripts/testing/recorrido-seguridad-e.ts';
export const capacidadesRecorridoSeguridadE = Object.freeze(['leer', 'preparar', 'escuchar'] as const);

export interface AutorizacionRecorridoSeguridadE {
  readonly seleccion: SeleccionCalificada;
  readonly vigenteHasta: string;
}

export function leerAutorizacionRecorridoSeguridadE(
  seleccion: unknown, vigenteHasta: unknown,
): AutorizacionRecorridoSeguridadE | undefined {
  if (typeof vigenteHasta !== 'string' || !(Date.parse(vigenteHasta) > Date.now()) ||
      !seleccion || typeof seleccion !== 'object' || Array.isArray(seleccion) || Object.keys(seleccion).length !== 6) return;
  const { cambio, archivo, bloque, capacidades, revision, perfil } = seleccion as Partial<SeleccionCalificada>;
  if (cambio !== 'adopcion-reserva-seguridad' || archivo !== archivoRecorridoSeguridadE ||
      !identificadorExplicito(bloque) || !identificadorExplicito(revision) || !identificadorExplicito(perfil) ||
      !Array.isArray(capacidades) || capacidades.length !== 1 || capacidades[0] !== 'sesion-cookies') return;
  return Object.freeze({
    seleccion: Object.freeze({ cambio, archivo, bloque, revision, perfil, capacidades: Object.freeze(['sesion-cookies']) }),
    vigenteHasta,
  });
}

export function inventarioRecorridoSeguridadE(seleccion?: SeleccionCalificada): readonly CasoSeguridad[] | undefined {
  if (seleccion?.archivo !== archivoRecorridoSeguridadE || seleccion.cambio !== 'adopcion-reserva-seguridad' ||
      seleccion.capacidades.length !== 1 || seleccion.capacidades[0] !== 'sesion-cookies') return;
  const { archivo, cambio, bloque } = seleccion;
  return Object.freeze([Object.freeze({ archivo, cambio, bloque, capacidad: 'sesion-cookies', criterio: 'CA-24', tipo: 'caso' as const })]);
}

export function inventarioSeguridadDocker(seleccion?: SeleccionCalificada): readonly CasoSeguridad[] | undefined {
  return inventarioFalla30(seleccion) ?? inventarioSeguridadTp4(seleccion) ?? inventarioRecorridoSeguridadE(seleccion);
}

export function inventarioSeguridadPiloto(seleccion?: SeleccionCalificada): readonly CasoSeguridad[] | undefined {
  return inventarioSeguridadCa31(seleccion) ?? inventarioSeguridadDocker(seleccion);
}

export function leerConstanciaFalla30(seleccion: unknown, vigenteHasta: unknown): AutorizacionRecorridoSeguridadE | undefined {
  if (typeof vigenteHasta !== 'string' || !(Date.parse(vigenteHasta) > Date.now()) ||
      !seleccion || typeof seleccion !== 'object' || Array.isArray(seleccion) || Object.keys(seleccion).length !== 6) return;
  const { cambio, archivo, bloque, capacidades, revision, perfil } = seleccion as Partial<SeleccionCalificada>;
  if (cambio !== 'verificacion-autorizacion-campos' || archivo !== archivoFalla30 || bloque !== bloqueFalla30 ||
      typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision) || !identificadorExplicito(perfil) ||
      !Array.isArray(capacidades) || capacidades.length !== 1 || capacidades[0] !== 'autorizacion') return;
  return Object.freeze({
    seleccion: Object.freeze({ cambio, archivo, bloque, revision, perfil, capacidades: Object.freeze(['autorizacion']) }),
    vigenteHasta,
  });
}

export function leerConstanciaSeguridadTp4(seleccion: unknown, vigenteHasta: unknown): AutorizacionRecorridoSeguridadE | undefined {
  return leerConstanciaSeleccion(seleccion, vigenteHasta, inventarioSeguridadTp4);
}

export function leerConstanciaSeguridadCa31(seleccion: unknown, vigenteHasta: unknown): AutorizacionRecorridoSeguridadE | undefined {
  return leerConstanciaSeleccion(seleccion, vigenteHasta, inventarioSeguridadCa31);
}

function leerConstanciaSeleccion(seleccion: unknown, vigenteHasta: unknown,
  inventario: (seleccion: SeleccionCalificada) => readonly CasoSeguridad[] | undefined,
): AutorizacionRecorridoSeguridadE | undefined {
  if (typeof vigenteHasta !== 'string' || !(Date.parse(vigenteHasta) > Date.now()) ||
      !seleccion || typeof seleccion !== 'object' || Array.isArray(seleccion) || Object.keys(seleccion).length !== 6) return;
  const candidata = seleccion as SeleccionCalificada;
  if (typeof candidata.revision !== 'string' || !/^[a-f0-9]{40}$/.test(candidata.revision) ||
      !identificadorExplicito(candidata.perfil) || !inventario(candidata)) return;
  return Object.freeze({
    seleccion: Object.freeze({ ...candidata, capacidades: Object.freeze([...candidata.capacidades]) }), vigenteHasta,
  });
}

export function capacidadesPilotoSeguridad(seleccion: SeleccionCalificada) {
  return inventarioSeguridadTp4(seleccion)?.[0].capacidad === 'sesion-cookies'
    ? ['escuchar'] as const : capacidadesRecorridoSeguridadE;
}

const contratos = new Map<string, ContratoSeguridad>([
  ['tests/reservados/seguridad-csrf-ca31.test.ts', {
    cambio: 'migracion-csrf-token-graphql', criterios: { 'imagenes-ruta': ['CA-31'] },
  }],
  [archivoRecorridoSeguridadE, { cambio: 'adopcion-reserva-seguridad', criterios: { 'sesion-cookies': ['CA-24'] } }],
  ['tests/seguridad-graphql.test.ts', {
    cambio: 'verificacion-autorizacion-campos', criterios: { autorizacion: ['CA-24', 'CA-25', 'CA-27', 'CA-28'] },
  }],
  ['tests/seguridad.test.ts', {
    cambio: 'adaptacion-tests-tp4-csrf-graphql', criterios: {
      sesion: ['CA-66', 'CA-67', 'CA-70', 'CA-71'], 'crear-pedido': ['CA-72'],
      'imagenes-ruta': ['CA-73', 'CA-74'], administracion: ['CA-75', 'CA-76'],
    },
  }],
  ['tests/seguridad-sesion-cookies.test.ts', {
    cambio: 'adaptacion-tests-tp4-csrf-graphql', criterios: { 'sesion-cookies': ['CA-1', 'CA-2', 'CA-3'] },
  }],
]);

export function esArchivoSeguridad(archivo: string): boolean {
  return contratos.has(archivo);
}

export function contratoCubreSeleccion(seleccion: SeleccionCalificada): boolean {
  if (seleccion.archivo === archivoCa31) return !!inventarioSeguridadCa31(seleccion);
  const contrato = contratos.get(seleccion.archivo);
  return contrato?.cambio === seleccion.cambio &&
    seleccion.capacidades.every(capacidad => Object.hasOwn(contrato.criterios, capacidad));
}

function claveCaso(capacidad: string, criterio: string, tipo: CasoSeguridad['tipo'], rol?: string): string {
  return JSON.stringify([capacidad, criterio, tipo, rol]);
}

export function copiarInventarioAutorizado(
  seleccion: SeleccionCalificada, inventario: readonly CasoSeguridad[],
): readonly CasoSeguridad[] | undefined {
  const contrato = contratos.get(seleccion.archivo);
  if (!contrato || !contratoCubreSeleccion(seleccion) || !Array.isArray(inventario) || inventario.length === 0) return;
  const tp4 = inventarioSeguridadTp4(seleccion);
  if (tp4 && !mismoInventarioSeguridad(tp4, inventario)) return;

  const requeridos = new Set(seleccion.capacidades.flatMap(capacidad =>
    contrato.criterios[capacidad].map(ca => claveCaso(capacidad, ca, 'caso'))));
  if (seleccion.cambio === 'verificacion-autorizacion-campos') {
    for (const ca of ['CA-26', 'CA-29']) {
      requeridos.add(claveCaso('autorizacion', ca, 'padre'));
      for (const rol of ['MOZO', 'BARISTA', 'ADMIN']) requeridos.add(claveCaso('autorizacion', ca, 'subcaso', rol));
    }
  }
  const vistos = new Set<string>();
  const ca69Opcional = !tp4 && seleccion.cambio === cambioTp4 && seleccion.capacidades.includes('sesion');
  const copia: CasoSeguridad[] = [];
  for (const caso of inventario as readonly CasoSeguridad[]) {
    if (!caso) return;
    const { cambio, archivo, bloque, capacidad, criterio, tipo } = caso;
    if (cambio !== seleccion.cambio || archivo !== seleccion.archivo || bloque !== seleccion.bloque ||
        typeof capacidad !== 'string' || typeof criterio !== 'string') return;
    const rol = 'rol' in caso ? caso.rol : undefined;
    if (tipo === 'subcaso' ? rol !== 'MOZO' && rol !== 'BARISTA' && rol !== 'ADMIN' :
      (tipo !== 'caso' && tipo !== 'padre') || rol !== undefined) return;
    const clave = claveCaso(capacidad, criterio, tipo, rol);
    if (vistos.has(clave) || (!requeridos.delete(clave) && !(ca69Opcional && clave === claveCaso('sesion', 'CA-69', 'caso')))) return;
    vistos.add(clave);
    const identidad = { cambio, archivo, bloque, capacidad, criterio };
    copia.push(Object.freeze(tipo === 'subcaso' ? { ...identidad, tipo, rol: caso.rol } : { ...identidad, tipo }));
  }
  return requeridos.size === 0 ? Object.freeze(copia) : undefined;
}

function retirarCaso(pendientes: CasoSeguridad[], observado: CasoSeguridad): CasoSeguridad | undefined {
  if (!observado || typeof observado !== 'object') return;
  const { cambio, archivo, bloque, capacidad, criterio, tipo } = observado;
  const rol = 'rol' in observado ? observado.rol : undefined;
  const indice = pendientes.findIndex(caso =>
    caso.cambio === cambio && caso.archivo === archivo && caso.bloque === bloque && caso.capacidad === capacidad &&
    caso.criterio === criterio && caso.tipo === tipo && (caso.tipo === 'subcaso' ? caso.rol : undefined) === rol);
  if (indice < 0) return;
  return pendientes.splice(indice, 1)[0];
}

export function mismoInventarioSeguridad(esperado: readonly CasoSeguridad[], observado: readonly CasoSeguridad[]): boolean {
  if (!Array.isArray(observado) || esperado.length !== observado.length) return false;
  const pendientes = [...esperado];
  for (const caso of observado) {
    if (!retirarCaso(pendientes, caso)) return false;
  }
  return pendientes.length === 0;
}

export function copiarResultadosAprobados(
  inventario: readonly CasoSeguridad[], observados: readonly ResultadoCasoSeguridad[] | undefined,
): readonly ResultadoCasoSeguridad[] | undefined {
  const copia = copiarResultadosSeguridad(inventario, observados);
  if (copia?.every(observado => observado.resultado === 'aprobado')) return copia;
}

export function copiarResultadosSeguridad(
  inventario: readonly CasoSeguridad[], observados: readonly ResultadoCasoSeguridad[] | undefined,
): readonly ResultadoCasoSeguridad[] | undefined {
  if (!Array.isArray(observados) || inventario.length !== observados.length) return;
  const pendientes = [...inventario];
  const resultados: ResultadoCasoSeguridad[] = [];
  for (const observado of observados) {
    const resultado = observado?.resultado;
    if (resultado !== 'aprobado' && resultado !== 'fallido' && resultado !== 'skip' && resultado !== 'todo') return;
    const caso = retirarCaso(pendientes, observado.caso);
    if (!caso) return;
    // El consumidor de CA-71 exige la traza HTTP protegida antes de aprobar.
    const evidencias = caso.cambio === cambioTp4 && caso.bloque === 'Seguridad · Token CSRF GraphQL reservado' &&
      caso.capacidad === 'sesion' && caso.criterio === 'CA-71' &&
      resultado === 'aprobado' ? Object.freeze(['CA-69'] as const) : undefined;
    resultados.push(Object.freeze({ caso, resultado, ...(evidencias && { evidencias }) }));
  }
  return pendientes.length === 0 ? Object.freeze(resultados) : undefined;
}
