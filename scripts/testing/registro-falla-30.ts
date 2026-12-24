import type { PuertosOperaciones } from '../../src/testing/operaciones-reserva';
import type { CasoSeguridad, ResultadoCasoSeguridad } from './admision-seguridad';
import type { SeleccionCalificada } from './bootstrap-reserva';
import { observarRegistroSeguridad, type EventoSeguridadNode } from './registro-seguridad-node';

export type { EventoSeguridadNode as EventoFalla30 } from './registro-seguridad-node';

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

const registro = {
  archivo: archivoFalla30, bloque: bloqueFalla30,
  casos: casosFalla30.map(({ titulo, numero, ...caso }) => ({ titulo, numero, caso: Object.freeze(caso) })),
};

export function inventarioFalla30(seleccion?: SeleccionCalificada): readonly CasoSeguridad[] | undefined {
  if (seleccion?.archivo !== archivoFalla30 || seleccion.bloque !== bloqueFalla30 ||
      seleccion.cambio !== cambio || seleccion.capacidades.length !== 1 || seleccion.capacidades[0] !== capacidad) return;
  return Object.freeze(registro.casos.map(({ caso }) => caso));
}

export function observarFalla30(
  raiz: string, eventos: readonly EventoSeguridadNode[],
  registrar?: (resultados: readonly ResultadoCasoSeguridad[]) => void,
): ResultadoCasoSeguridad[] | undefined {
  return observarRegistroSeguridad(raiz, registro, eventos, registrar);
}

type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
export function leerRetencionFalla30(motivo: unknown): MotivoRetencion | undefined {
  if (motivo === 'escritura-incierta' || motivo === 'propiedad-dudosa' ||
      motivo === 'limpieza-pendiente' || motivo === 'cierre') return motivo;
}
