import { spawnSync } from 'node:child_process';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';

type Caso = (contexto: { after(cierre: () => Promise<void>): void }) => Promise<void>;
type LanzarHijo = (
  ejecutable: string,
  argumentos: string[],
  opciones: { env: NodeJS.ProcessEnv },
  callback: (error: Error | null, stdout: string, stderr: string) => void,
) => void;

const dobles = vi.hoisted(() => ({
  casos: new Map<string, Caso>(),
  execFile: vi.fn<LanzarHijo>(),
  query: vi.fn<(sql: string, parametros?: unknown[]) => Promise<{ rows: object[] }>>(),
}));

vi.mock('node:test', () => ({
  before() {},
  describe(_nombre: string, registrar: () => void) { registrar(); },
  test(nombre: string, ejecutar: Caso) {
    dobles.casos.set(nombre, ejecutar);
  },
}));
vi.mock('node:child_process', async importar => ({
  ...await importar<typeof import('node:child_process')>(),
  execFile: dobles.execFile,
}));
vi.mock('../../src/db', () => ({ query: dobles.query }));
vi.mock('../helpers', () => ({
  prepararBase: vi.fn(),
  productoFuncionalPorNombre: async () => ({ id: '1', precio: 5740 }),
}));

beforeAll(async () => {
  await import('../limpieza-pedidos-test.test');
});

const pedidos = 'tests/pedidos.test.ts';
const reportes = 'tests/reportes.test.ts';
const ca1 = 'CA-1: pedidos.test.ts no deja pedidos nuevos';
const ca2 = 'CA-2: reportes.test.ts no deja pedidos nuevos';
const ca3 = 'CA-3: conserva un pedido previo con los mismos datos que uno de prueba';

function simularHijos(cantidadPedidos = 5, cantidadReportes = 8) {
  const resultados: { archivo: string; salida: string }[] = [];
  dobles.execFile.mockImplementation((_ejecutable, argumentos, opciones, callback) => {
    const archivo = argumentos.at(-1);
    if (archivo !== pedidos && archivo !== reportes) {
      throw new Error('Delegación inesperada.');
    }
    expect(opciones.env.NODE_TEST_CONTEXT).toBeUndefined();
    const filtros = argumentos.filter(argumento => /^--test-(name|skip)-pattern=/.test(argumento));
    const entrada = archivo === pedidos ? `
      const { before, describe, test } = require('node:test');
      describe('Pedidos', () => {
        for (let i = 1; i <= ${cantidadPedidos}; i++) test('Caso histórico ' + i, () => {});
      });
      if (${cantidadPedidos === 5}) {
        describe('Pedidos reservados', () => {
          before(() => { throw Error('No se pudo acreditar la exclusividad de pedidos.'); });
          test('CA-19', () => {});
          test('CA-20', () => {});
        });
      }
    ` : `
      const { test } = require('node:test');
      for (let i = 1; i <= ${cantidadReportes}; i++) test('Caso histórico de reportes ' + i, () => {});
    `;
    if (archivo === reportes) expect(filtros).toEqual([]);
    const entorno = { ...process.env };
    delete entorno.NODE_TEST_CONTEXT;
    const hijo = spawnSync(process.execPath, ['--test-reporter=tap', ...filtros], {
      input: entrada, env: entorno, encoding: 'utf8', timeout: 8000,
    });
    expect(hijo.error).toBeUndefined();
    const error = hijo.status === 0 ? null : Object.assign(new Error('Falló el hijo.'), { code: hijo.status });
    resultados.push({ archivo, salida: hijo.stdout });
    callback(error, hijo.stdout, hijo.stderr);
  });
  return resultados;
}

async function ejecutarCaso(nombre: string) {
  const caso = dobles.casos.get(nombre);
  if (!caso) throw new Error(`Caso ausente: ${nombre}`);
  const cierres: (() => Promise<void>)[] = [];
  try {
    await caso({ after: cierre => cierres.push(cierre) });
  } finally {
    for (const cierre of cierres) await cierre();
  }
}

beforeEach(() => {
  const filas: object[] = [];
  const items: object[] = [];
  dobles.query.mockReset().mockImplementation(async (sql, parametros) => {
    if (sql.startsWith('INSERT INTO pedidos')) {
      const fila = { id: filas.length + 1, mesa: parametros?.[0], cliente: parametros?.[1] };
      filas.push(fila);
      return { rows: [fila] };
    }
    if (sql.startsWith('INSERT INTO pedido_items')) {
      items.push({ id: items.length + 1, pedido_id: parametros?.[0] });
      return { rows: [] };
    }
    if (sql.startsWith('SELECT')) return { rows: sql.includes('FROM pedido_items') ? [...items] : [...filas] };
    if (sql.startsWith('DELETE FROM pedidos')) return { rows: [] };
    throw new Error(`Consulta inesperada: ${sql}`);
  });
});

it.each([
  [ca1, [pedidos]],
  [ca2, [reportes]],
  [ca3, [pedidos, reportes]],
])('%s delega los casos completos de su recorrido', async (nombre, archivos) => {
  const resultados = simularHijos();
  await ejecutarCaso(nombre);
  expect(resultados.map(resultado => resultado.archivo)).toEqual(archivos);
  for (const { archivo, salida } of resultados) {
    expect(salida).toMatch(archivo === pedidos ? /^# pass 5$/m : /^# pass 8$/m);
    expect(salida).not.toMatch(/CA-19|CA-20/);
  }
  if (nombre === ca3) {
    expect(dobles.query).toHaveBeenLastCalledWith('DELETE FROM pedidos WHERE id = ANY($1::int[])', [[1, 2]]);
  }
});

it('CA-11: rechaza una ejecución histórica de pedidos que omite un caso', async () => {
  simularHijos(4);
  await expect(ejecutarCaso(ca1)).rejects.toThrow(/ejecutó 4 de los 5 casos históricos/);
});

it('CA-11: rechaza una ejecución histórica de reportes que omite un caso', async () => {
  simularHijos(5, 7);
  await expect(ejecutarCaso(ca2)).rejects.toThrow(/ejecutó 7 de los 8 casos históricos/);
});
