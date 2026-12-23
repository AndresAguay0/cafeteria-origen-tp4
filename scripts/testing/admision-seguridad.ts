import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';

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
}

export type ObservarResultadosSeguridad = (
  alcance: AlcanceSeguridad, vigencia: AbortSignal,
) => Promise<readonly ResultadoCasoSeguridad[] | undefined>;

export interface PuertosAdmisionSeguridad {
  readonly inventario: readonly CasoSeguridad[];
  readonly modulosAutorizados: readonly string[];
  acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
  escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
}

interface ContratoSeguridad {
  readonly cambio: string;
  readonly criterios: Readonly<Record<string, readonly string[]>>;
}

// Identidades lógicas. El registro físico de Node se acredita por separado.
const contratos = new Map<string, ContratoSeguridad>([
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

  const requeridos = new Set(seleccion.capacidades.flatMap(capacidad =>
    contrato.criterios[capacidad].map(ca => claveCaso(capacidad, ca, 'caso'))));
  if (seleccion.cambio === 'verificacion-autorizacion-campos') {
    for (const ca of ['CA-26', 'CA-29']) {
      requeridos.add(claveCaso('autorizacion', ca, 'padre'));
      for (const rol of ['MOZO', 'BARISTA', 'ADMIN']) requeridos.add(claveCaso('autorizacion', ca, 'subcaso', rol));
    }
  }
  const aplicableCa69 = seleccion.archivo === 'tests/seguridad.test.ts' && seleccion.capacidades.includes('sesion');
  const vistos = new Set<string>();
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
    if (vistos.has(clave) || (!requeridos.delete(clave) && !(aplicableCa69 && clave === claveCaso('sesion', 'CA-69', 'caso')))) return;
    vistos.add(clave);
    const identidad = { cambio, archivo, bloque, capacidad, criterio };
    copia.push(Object.freeze(tipo === 'subcaso' ? { ...identidad, tipo, rol: caso.rol } : { ...identidad, tipo }));
  }
  return requeridos.size === 0 ? Object.freeze(copia) : undefined;
}

export function mismoInventarioSeguridad(esperado: readonly CasoSeguridad[], observado: readonly CasoSeguridad[]): boolean {
  const clave = (caso: CasoSeguridad) => claveCaso(caso.capacidad, caso.criterio, caso.tipo, caso.tipo === 'subcaso' ? caso.rol : undefined);
  const observadas = new Set(observado.map(clave));
  return esperado.length === observadas.size && esperado.every(caso => observadas.has(clave(caso)));
}
