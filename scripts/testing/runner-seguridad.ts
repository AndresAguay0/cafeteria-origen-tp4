import { readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { ResultadoCasoSeguridad } from './admision-seguridad';
import type { SeleccionCalificada } from './bootstrap-reserva';
import { archivoFalla30, bloqueFalla30 } from './registro-falla-30';
import { cambioTp4, registrosTp4 } from './registro-seguridad-tp4';

// Títulos físicos trasladados en los dos archivos históricos. Node mantiene su registro
// y hooks para los casos del complemento, y omite únicamente estos ocho cuerpos.
const trasladados: Readonly<Record<string, readonly string[]>> = require('./exclusiones-seguridad-aprobadas.json');

export const inventarioHistoricoSeguridad: readonly string[] = Object.freeze(require('./inventario-seguridad-aprobado.json'));
const opcionesNode = ['--test', '--test-concurrency=1'] as const;
const seleccionFalla30 = { cambio: 'verificacion-autorizacion-campos', archivo: archivoFalla30,
  bloque: bloqueFalla30, capacidad: 'autorizacion' } as const;
export const seleccionesReservadas = [...registrosTp4.map(({ archivo, bloque, capacidad }) => ({ cambio: cambioTp4, archivo, bloque, capacidad })),
  seleccionFalla30];

export const entradaHistoricaSeguridad = 'scripts/testing/runner-seguridad.ts';
const identidadHistorica = {
  cambio: 'integracion-runners-reserva', archivo: entradaHistoricaSeguridad,
  bloque: 'complemento histórico de seguridad', capacidades: ['historico'],
} as const;

export function esHistoricoSeguridad(seleccion?: SeleccionCalificada): boolean {
  if (!seleccion) return false;
  const { revision, perfil, ...identidad } = seleccion;
  return /^[a-f0-9]{40}$/.test(revision) && typeof perfil === 'string' && !!perfil.trim() &&
    isDeepStrictEqual(identidad, identidadHistorica);
}

export function leerConstanciaHistoricoSeguridad(seleccion: unknown, vigenteHasta: unknown): Autorizacion | undefined {
  if (typeof vigenteHasta !== 'string' || !(Date.parse(vigenteHasta) > Date.now()) ||
      !seleccion || typeof seleccion !== 'object' || Array.isArray(seleccion) ||
      !esHistoricoSeguridad(seleccion as SeleccionCalificada)) return;
  const { perfil, revision } = seleccion as SeleccionCalificada;
  return Object.freeze({ seleccion: Object.freeze({ ...identidadHistorica, revision, perfil }), vigenteHasta });
}

export function argumentosHistoricosSeguridad(opciones: readonly string[] = []): string[] {
  const excluir = Object.values(trasladados).flat().map(titulo => titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return ['--import', 'tsx', ...opcionesNode, `--test-skip-pattern=^(?:${excluir})$`, ...opciones, ...inventarioHistoricoSeguridad];
}

export function coincideEntradaSeguridad(argumentos: readonly string[]): boolean {
  const esperados = [...opcionesNode, ...inventarioHistoricoSeguridad];
  return esperados.length === argumentos.length && esperados.every((esperado, indice) => esperado === argumentos[indice]);
}

type Autorizacion = { readonly seleccion: SeleccionCalificada; readonly vigenteHasta: string };
export interface PuertosRunnerSeguridad {
  readonly revision: string;
  readonly autorizaciones: readonly Autorizacion[];
  ejecutarReservado(autorizacion: Autorizacion): Promise<{
    readonly codigoSalida: 0 | 1; readonly cierre: 'liberada' | 'retenida';
    readonly resultados?: readonly ResultadoCasoSeguridad[];
  }>;
  acreditarHistorico(archivos: readonly string[]): Promise<boolean>;
  ejecutarHistorico(argumentos: readonly string[]): Promise<{ readonly codigoSalida: 0 | 1; readonly cierre: 'confirmado' | 'incierto' }>;
}

export async function ejecutarRunnerSeguridad(puertos?: PuertosRunnerSeguridad): Promise<boolean> {
  if (!puertos) {
    if (!process.env.ORIGEN_RESERVA_SEGURIDAD_DOCKER || !process.env.ORIGEN_REGISTRO_RESERVA_DOCKER) return false;
    return (await import('./runner-seguridad-docker')).ejecutarBateriaSeguridadDocker(process.env);
  }
  if (!/^[a-f0-9]{40}$/.test(puertos.revision) || puertos.autorizaciones.length !== seleccionesReservadas.length) return false;
  const vigentes = (autorizacion: Autorizacion) => Date.parse(autorizacion.vigenteHasta) > Date.now();
  const recibidas = puertos.autorizaciones.map(({ seleccion, vigenteHasta }) => Object.freeze({
    vigenteHasta, seleccion: Object.freeze({ ...seleccion, capacidades: Object.freeze([...seleccion.capacidades]) }),
  }));
  const autorizaciones = seleccionesReservadas.map(({ cambio, archivo, bloque, capacidad }) => recibidas.find(({ seleccion }) =>
    seleccion.cambio === cambio && seleccion.archivo === archivo && seleccion.bloque === bloque &&
    seleccion.revision === puertos.revision && seleccion.perfil.trim() !== '' &&
    seleccion.capacidades.length === 1 && seleccion.capacidades[0] === capacidad));
  if (!autorizaciones.every((autorizacion): autorizacion is Autorizacion => !!autorizacion && vigentes(autorizacion))) return false;

  try {
    const archivos = inventarioHistoricoSeguridad;
    if (new Set(archivos).size !== archivos.length || !seleccionesReservadas.every(({ archivo }) => archivos.includes(archivo))) return false;
    // Los grafos fijan también las ramas históricas de sus archivos de entrada.
    const { acreditarGrafoTp4 } = await import('./grafo-seguridad-tp4');
    const { acreditarFuentesFalla30 } = await import('./grafo-falla-30');
    const { copiarResultadosAprobados, inventarioSeguridadDocker } = await import('./admision-seguridad');
    const vigencia = new AbortController().signal;
    const raiz = await realpath(join(__dirname, '../..'));
    const leerFuente = async (archivo: string) => {
      const ruta = join(raiz, archivo);
      if (await realpath(ruta) !== ruta) throw new Error('Fuente de seguridad fuera del checkout.');
      return readFile(ruta, 'utf8');
    };
    const fuentes = new Set<string>();
    for (const autorizacion of autorizaciones) {
      if (fuentes.has(autorizacion.seleccion.archivo)) continue;
      const grafo = autorizacion.seleccion.cambio === seleccionFalla30.cambio
        ? await acreditarFuentesFalla30(leerFuente, vigencia)
        : await acreditarGrafoTp4(autorizacion.seleccion, leerFuente, vigencia);
      if (!grafo) return false;
      fuentes.add(autorizacion.seleccion.archivo);
    }
    if (!await puertos.acreditarHistorico(archivos)) return false;

    for (const autorizacion of autorizaciones) {
      if (!vigentes(autorizacion)) return false;
      const inventario = inventarioSeguridadDocker(autorizacion.seleccion);
      if (!inventario) return false;
      const salida = await puertos.ejecutarReservado(autorizacion);
      if (salida.codigoSalida !== 0 || salida.cierre !== 'liberada' || !copiarResultadosAprobados(inventario, salida.resultados)) return false;
    }
    if (!await puertos.acreditarHistorico(archivos)) return false;
    const historico = await puertos.ejecutarHistorico(argumentosHistoricosSeguridad());
    return historico.codigoSalida === 0 && historico.cierre === 'confirmado';
  } catch {
    return false;
  }
}
