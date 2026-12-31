import { resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
import { observarRegistroSeguridad, type EventoSeguridadNode } from '../../scripts/testing/registro-seguridad-node';
import type { CasoSeguridad } from '../../scripts/testing/admision-seguridad';

const raiz = process.cwd();
const archivo = 'tests/fixture-registro-simulado.ts';
const bloque = 'Bloque simulado';
const identidad = { cambio: 'cambio-simulado', capacidad: 'capacidad-simulada', archivo, bloque };
const primero: CasoSeguridad = { ...identidad, criterio: 'CA-1', tipo: 'caso' };
const segundo: CasoSeguridad = { ...identidad, criterio: 'CA-2', tipo: 'caso' };
const registro = [
  { caso: primero, titulo: 'CA-1: primera variante aprobada en el inventario', numero: 1 },
  { caso: segundo, titulo: 'CA-2: segunda variante aprobada en el inventario', numero: 2 },
];

function eventos(): EventoSeguridadNode[] {
  const file = resolve(raiz, archivo);
  return [
    { type: 'test:start', file, name: bloque, nesting: 0 },
    ...registro.flatMap<EventoSeguridadNode>(({ titulo, numero }) => [
      { type: 'test:start', file, name: titulo, nesting: 1 },
      { type: numero === 1 ? 'test:pass' : 'test:fail', file, name: titulo, nesting: 1, testNumber: numero },
    ]),
    { type: 'test:fail', file, name: bloque, nesting: 0, testNumber: 1, suite: true },
  ];
}

it('CA-18/CA-25: coteja los resultados de casos directos con el registro físico entregado', () => {
  const publicar = vi.fn();

  expect(observarRegistroSeguridad(raiz, { archivo, bloque, casos: registro }, eventos(), publicar)).toEqual([
    { caso: primero, resultado: 'aprobado' }, { caso: segundo, resultado: 'fallido' },
  ]);
  expect(publicar).toHaveBeenCalledOnce();
});

it('CA-18/CA-25: rechaza omisiones, actividad extra, casos homónimos y resultados omitidos', () => {
  const original = eventos();
  const publicar = vi.fn();
  const variantes = [
    original.slice(0, -1),
    [...original, original[1]],
    original.map((evento, i) => i === 1 ? { ...evento, name: 'CA-1: otro título' } : evento),
    original.map((evento, i) => i === 2 ? { ...evento, skip: true } : evento),
    original.map((evento, i) => i === 3 ? { ...evento, file: resolve(raiz, 'tests/otra-fixture.ts') } : evento),
  ];

  for (const observados of variantes) {
    expect(observarRegistroSeguridad(raiz, { archivo, bloque, casos: registro }, observados, publicar)).toBeUndefined();
  }
  expect(publicar).not.toHaveBeenCalled();
});
