import { createHash } from 'node:crypto';
import type { SeleccionCalificada } from './bootstrap-reserva';
import { registroSeguridadCa31, registroSeguridadTp4 } from './registro-seguridad-tp4';

// El manifiesto fija las fuentes y sus dependencias de ejecución revisadas.
// Cada selección incorpora sus propias huellas revisadas para retirada-rest.
// Un cambio de fuente sigue rechazando la selección hasta su nueva acreditación.
const manifiesto = require('./grafo-seguridad-tp4.json') as {
  readonly fuentes: Readonly<Record<string, string>>;
  readonly fuentesCa31: Readonly<Record<string, string>>;
  readonly fuentesTp4: Readonly<Record<string, string>>;
  readonly compartidos: readonly string[];
  readonly persistentes: readonly string[];
  readonly recursos: Readonly<Record<string, readonly string[]>>;
  readonly ca31: readonly string[];
};
const rutaManifiesto = 'scripts/testing/grafo-seguridad-tp4.json';
const fuentesCa31 = Object.freeze({ ...manifiesto.fuentes, ...manifiesto.fuentesCa31 });
const fuentesTp4 = Object.freeze({ ...manifiesto.fuentes, ...manifiesto.fuentesTp4 });

export function modulosSeguridadCa31(seleccion: SeleccionCalificada): readonly string[] | undefined {
  if (!registroSeguridadCa31(seleccion)) return;
  return [seleccion.archivo, ...manifiesto.compartidos, ...manifiesto.persistentes,
    ...manifiesto.recursos['imagenes-ruta'], ...manifiesto.ca31].sort();
}

export async function acreditarGrafoCa31(
  seleccion: SeleccionCalificada, leer: (ruta: string) => Promise<string>, vigencia: AbortSignal,
) {
  const modulos = modulosSeguridadCa31(seleccion);
  // El manifiesto está fijado por la revisión del checkout que autoriza el piloto.
  if (!modulos) return;
  return cotejarFuentes(modulos, fuentesCa31, leer, vigencia);
}

export function modulosSeguridadTp4(seleccion: SeleccionCalificada): readonly string[] | undefined {
  const registro = registroSeguridadTp4(seleccion);
  if (!registro) return;
  const capacidad = registro.casos[0].caso.capacidad;
  return [registro.archivo, ...manifiesto.compartidos,
    ...(capacidad === 'sesion-cookies' ? [] : manifiesto.persistentes), ...(manifiesto.recursos[capacidad] ?? [])].sort();
}

export async function acreditarGrafoTp4(
  seleccion: SeleccionCalificada, leer: (ruta: string) => Promise<string>, vigencia: AbortSignal,
) {
  const modulos = modulosSeguridadTp4(seleccion);
  if (!modulos) return;
  return cotejarFuentes(modulos, fuentesTp4, leer, vigencia);
}

async function cotejarFuentes(
  modulos: readonly string[], fuentes: Readonly<Record<string, string>>,
  leer: (ruta: string) => Promise<string>, vigencia: AbortSignal,
) {
  if (new Set(modulos).size !== modulos.length || modulos.some(ruta =>
    /\.(?:ts|json|graphql)$/.test(ruta) && ruta !== rutaManifiesto && !Object.hasOwn(fuentes, ruta))) return;
  try {
    for (const ruta of modulos) {
      if (!Object.hasOwn(fuentes, ruta)) continue;
      vigencia.throwIfAborted();
      const fuente = (await leer(ruta)).replace(/\r\n/g, '\n');
      if (createHash('sha256').update(fuente).digest('hex') !== fuentes[ruta]) return;
    }
    if (!vigencia.aborted) return Object.freeze(modulos);
  } catch {
    return;
  }
}
