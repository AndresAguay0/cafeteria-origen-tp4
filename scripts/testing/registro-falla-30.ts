import { resolve } from 'node:path';
import type { PuertosOperaciones } from '../../src/testing/operaciones-reserva';
import type { CasoSeguridad, ResultadoCasoSeguridad } from './admision-seguridad';
import type { SeleccionCalificada } from './bootstrap-reserva';

export const archivoFalla30 = 'tests/seguridad-graphql.test.ts';
export const bloqueFalla30 = 'Seguridad · Falla 30 en crearPedido';
const cambio = 'verificacion-autorizacion-campos';
const capacidad = 'autorizacion';
const identidad = { archivo: archivoFalla30, bloque: bloqueFalla30, cambio, capacidad } as const;
type CasoFisico = CasoSeguridad & { readonly titulo: string; readonly numero: number };

function caso(criterio: string, titulo: string, numero: number): CasoFisico {
  return Object.freeze({ ...identidad, criterio, titulo, numero, tipo: 'caso' });
}

function personal(criterio: string, titulo: string, numero: number): CasoFisico[] {
  return [
    Object.freeze({ ...identidad, criterio, titulo, numero, tipo: 'padre' }),
    ...(['MOZO', 'BARISTA', 'ADMIN'] as const).map((rol, indice) =>
      Object.freeze({ ...identidad, criterio, titulo: criterio + ': ' + rol, numero: indice + 1, tipo: 'subcaso' as const, rol })),
  ];
}

export const casosFalla30 = Object.freeze([
  caso('CA-24', 'CA-24: oculta Pedido.cliente sin sesión', 1),
  caso('CA-25', 'CA-25: oculta el alias de Pedido.cliente a CLIENTE', 2),
  ...personal('CA-26', 'CA-26: muestra Pedido.cliente al personal', 3),
  caso('CA-27', 'CA-27: deniega Mesa.pedidos sin sesión', 4),
  caso('CA-28', 'CA-28: deniega el alias de Mesa.pedidos a CLIENTE', 5),
  ...personal('CA-29', 'CA-29: permite Mesa.pedidos al personal', 6),
]);

export function inventarioFalla30(seleccion?: SeleccionCalificada): readonly CasoSeguridad[] | undefined {
  if (seleccion?.archivo !== archivoFalla30 || seleccion.bloque !== bloqueFalla30 ||
      seleccion.cambio !== cambio || seleccion.capacidades.length !== 1 || seleccion.capacidades[0] !== capacidad) return;
  return Object.freeze(casosFalla30.map(({ titulo: _, numero: __, ...registro }) => Object.freeze(registro)));
}

export interface EventoFalla30 {
  readonly type: 'test:start' | 'test:pass' | 'test:fail';
  readonly file?: string;
  readonly name: string;
  readonly nesting: number;
  readonly testNumber?: number;
  readonly suite?: boolean;
  readonly skip?: boolean | string;
  readonly todo?: boolean | string;
}

type RegistroEvento = { titulo: string; nivel: number; numero: number; caso?: CasoFisico; fin: boolean };

function secuencia(): RegistroEvento[] {
  const suite = { titulo: bloqueFalla30, nivel: 0, numero: 1 };
  const registros: RegistroEvento[] = [{ ...suite, fin: false }];
  let padre: CasoFisico | undefined;
  for (const caso of casosFalla30) {
    if (caso.tipo !== 'subcaso' && padre) {
      registros.push({ titulo: padre.titulo, nivel: 1, numero: padre.numero, caso: padre, fin: true });
      padre = undefined;
    }
    const entrada = { titulo: caso.titulo, nivel: caso.tipo === 'subcaso' ? 2 : 1, numero: caso.numero, caso };
    registros.push({ ...entrada, fin: false });
    if (caso.tipo === 'padre') padre = caso;
    else registros.push({ ...entrada, fin: true });
  }
  if (padre) registros.push({ titulo: padre.titulo, nivel: 1, numero: padre.numero, caso: padre, fin: true });
  registros.push({ ...suite, fin: true });
  return registros;
}

export function observarFalla30(
  raiz: string, eventos: readonly EventoFalla30[],
  registrar?: (resultados: readonly ResultadoCasoSeguridad[]) => void,
): ResultadoCasoSeguridad[] | undefined {
  const esperados = secuencia();
  if (eventos.length !== esperados.length) return;
  const resultados: ResultadoCasoSeguridad[] = [];
  const archivo = resolve(raiz, archivoFalla30);
  let falloDelBloque = false;
  for (const [indice, evento] of eventos.entries()) {
    const esperado = esperados[indice];
    if (!evento.file || resolve(evento.file) !== archivo || evento.name !== esperado.titulo ||
        evento.nesting !== esperado.nivel || evento.skip || evento.todo ||
        (evento.type !== 'test:start') !== esperado.fin) return;
    if (!esperado.fin) continue;
    if (evento.testNumber !== esperado.numero || Boolean(evento.suite) !== (esperado.nivel === 0)) return;
    if (esperado.caso) {
      const { titulo: _, numero: __, ...caso } = esperado.caso;
      resultados.push({ caso, resultado: evento.type === 'test:pass' ? 'aprobado' : 'fallido' });
    } else falloDelBloque = evento.type === 'test:fail';
  }
  registrar?.(resultados);
  if (falloDelBloque && resultados.every(r => r.resultado === 'aprobado')) return;
  return resultados;
}

type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
export function leerRetencionFalla30(motivo: unknown): MotivoRetencion | undefined {
  if (motivo === 'escritura-incierta' || motivo === 'propiedad-dudosa' ||
      motivo === 'limpieza-pendiente' || motivo === 'cierre') return motivo;
}
