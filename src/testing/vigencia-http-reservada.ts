import { AsyncLocalStorage } from 'node:async_hooks';

// Las continuaciones conservan la señal del ámbito en que se iniciaron.
export const vigenciaHttpReservada = new AsyncLocalStorage<AbortSignal>();

const origenes = ['observador-http', 'consumidor', 'fixture', 'proveedor', 'participante'] as const;
const etapas = ['apertura', 'peticion', 'drenaje', 'preparacion', 'limpieza', 'cierre'] as const;
const categorias = ['asercion', 'operacion-fallida', 'respuesta-incompleta', 'apollo-no-observado', 'apollo-fallido',
  'reserva-perdida', 'no-confirmado', 'propiedad-dudosa', 'escritura-incierta', 'sin-detalle'] as const;
const variantes = ['vigente', 'ausente', 'destruida', 'con espacio', 'login-repetido', 'sesion-graphql', 'pedidos-anonimos'] as const;

export interface CausaRetencionTp4 {
  readonly origen: typeof origenes[number];
  readonly etapa: typeof etapas[number];
  readonly categoria: typeof categorias[number];
}

interface FalloReservaTp4 extends CausaRetencionTp4 {
  readonly criterio?: string;
  readonly variante?: typeof variantes[number];
}

export interface DiagnosticoRetencionTp4 {
  readonly primeraRetencion: FalloReservaTp4;
  readonly falloInicial?: FalloReservaTp4;
  readonly posteriores: readonly FalloReservaTp4[];
}

export const maxFallosRetencionTp4 = 16;

interface AmbitoDiagnostico {
  readonly criterio?: string;
  readonly variante?: typeof variantes[number];
  readonly fallos: FalloReservaTp4[];
  readonly reportar: (fallo: FalloReservaTp4) => void;
  readonly retencion: { emitida: boolean };
  readonly causaRetencion?: CausaRetencionTp4;
}

export const diagnosticoReservaTp4 = new AsyncLocalStorage<AmbitoDiagnostico>();

export function conCasoDiagnosticoTp4<T>(criterio: string, ejecutar: () => T): T {
  const ambito = diagnosticoReservaTp4.getStore();
  return ambito ? diagnosticoReservaTp4.run({ ...ambito, criterio, fallos: [] }, ejecutar) : ejecutar();
}

export function conVarianteDiagnosticoTp4<T>(variante: NonNullable<AmbitoDiagnostico['variante']>, ejecutar: () => T): T {
  const ambito = diagnosticoReservaTp4.getStore();
  return ambito ? diagnosticoReservaTp4.run({ ...ambito, variante }, ejecutar) : ejecutar();
}

function identificarFallo({ origen, etapa, categoria }: CausaRetencionTp4, ambito?: AmbitoDiagnostico): FalloReservaTp4 {
  return { origen, etapa, categoria, ...(ambito?.criterio && { criterio: ambito.criterio }), ...(ambito?.variante && { variante: ambito.variante }) };
}

export function anotarFalloReservaTp4(causa: CausaRetencionTp4): void {
  const ambito = diagnosticoReservaTp4.getStore();
  if (!ambito || ambito.fallos.length >= maxFallosRetencionTp4) return;
  const fallo = identificarFallo(causa, ambito);
  ambito.fallos.push(fallo);
  ambito.reportar(fallo);
}

export function conCausaRetencionTp4(causa: CausaRetencionTp4, retener: () => void): void {
  const ambito = diagnosticoReservaTp4.getStore();
  if (ambito?.retencion.emitida && ['drenaje', 'limpieza', 'cierre'].includes(causa.etapa)) anotarFalloReservaTp4(causa);
  if (ambito) diagnosticoReservaTp4.run({ ...ambito, causaRetencion: causa }, retener);
  else retener();
}

export function diagnosticarRetencionTp4(predeterminada: CausaRetencionTp4): DiagnosticoRetencionTp4 {
  const ambito = diagnosticoReservaTp4.getStore();
  if (ambito) ambito.retencion.emitida = true;
  const [falloInicial, ...posteriores] = ambito?.fallos ?? [];
  return { primeraRetencion: identificarFallo(ambito?.causaRetencion ?? predeterminada, ambito), falloInicial, posteriores };
}

function esValor<T extends string>(opciones: readonly T[], valor: unknown): valor is T {
  return typeof valor === 'string' && opciones.some(opcion => opcion === valor);
}

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function copiarFallo(valor: unknown, criterios: readonly string[]): FalloReservaTp4 | undefined {
  if (!esRegistro(valor)) return;
  const { criterio, variante, origen, etapa, categoria } = valor;
  if (!esValor(origenes, origen) || !esValor(etapas, etapa) || !esValor(categorias, categoria) ||
      (criterio !== undefined && !esValor(criterios, criterio)) ||
      (variante !== undefined && (criterio === undefined || !esValor(variantes, variante)))) return;
  return { origen, etapa, categoria, ...(criterio && { criterio }), ...(variante && { variante }) };
}

export function copiarFallosRetencionTp4(valor: unknown, criterios: readonly string[]): FalloReservaTp4[] {
  if (!Array.isArray(valor)) return [];
  return valor.slice(0, maxFallosRetencionTp4).flatMap(entrada => {
    const fallo = copiarFallo(entrada, criterios);
    return fallo ? [fallo] : [];
  });
}

export function copiarDiagnosticoRetencionTp4(valor: unknown, criterios: readonly string[]): DiagnosticoRetencionTp4 | undefined {
  if (!esRegistro(valor)) return;
  const primeraRetencion = copiarFallo(valor.primeraRetencion, criterios);
  if (!primeraRetencion) return;
  const falloInicial = copiarFallo(valor.falloInicial, criterios);
  return { primeraRetencion, ...(falloInicial && { falloInicial }), posteriores: copiarFallosRetencionTp4(valor.posteriores, criterios) };
}
