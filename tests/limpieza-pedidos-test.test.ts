import { test, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import * as db from '../src/db';
import { prepararBase, productoFuncionalPorNombre } from './helpers';

/**
 * Change limpieza-pedidos-test: tests/pedidos.test.ts y tests/reportes.test.ts
 * tienen que dejar `pedidos` y `pedido_items` como las encontraron.
 *
 * Cada suite corre en un proceso hijo (design.md, punto 5). Antes y después se
 * toma una foto de los ids de las dos tablas y se comparan.
 */

const RAIZ = resolve(__dirname, '..');
const SUITE_PEDIDOS = 'tests/pedidos.test.ts';
const SUITE_REPORTES = 'tests/reportes.test.ts';
const CASOS_HISTORICOS_PEDIDOS = 5;
const CASOS_HISTORICOS_REPORTES = 8;
const TIEMPO_MAXIMO_MS = 120_000;

interface FotoIds {
  pedidos: number[];
  items: number[];
}

interface Corrida {
  codigo: number | null;
  salida: string;
}

interface FilaPedido {
  id: number;
  mesa: string | null;
  cliente: string | null;
  estado: string;
  total: string;
  creado_en: Date | null;
}

interface FilaItem {
  id: number;
  pedido_id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: string;
}

async function fotoIds(): Promise<FotoIds> {
  const pedidos = await db.query<{ id: number }>('SELECT id FROM pedidos ORDER BY id');
  const items = await db.query<{ id: number }>('SELECT id FROM pedido_items ORDER BY id');
  return {
    pedidos: pedidos.rows.map((fila) => fila.id),
    items: items.rows.map((fila) => fila.id),
  };
}

/** Ids de `a` que no están en `b`. */
function faltanEn(a: number[], b: number[]): number[] {
  const enB = new Set(b);
  return a.filter((id) => !enB.has(id));
}

/** Las dos fotos tienen exactamente los mismos ids, en las dos tablas. */
function assertMismosIds(antes: FotoIds, despues: FotoIds): void {
  assert.deepEqual(
    {
      pedidosNuevos: faltanEn(despues.pedidos, antes.pedidos),
      itemsNuevos: faltanEn(despues.items, antes.items),
      pedidosFaltantes: faltanEn(antes.pedidos, despues.pedidos),
      itemsFaltantes: faltanEn(antes.items, despues.items),
    },
    { pedidosNuevos: [], itemsNuevos: [], pedidosFaltantes: [], itemsFaltantes: [] }
  );
}

/**
 * Ejecuta una suite en un proceso hijo con el entorno heredado, sin
 * NODE_TEST_CONTEXT: si el hijo la hereda, `node --test` no ejecuta la suite y
 * termina con código 0 (design.md, punto 5).
 */
function correrSuite(archivo: string): Promise<Corrida> {
  const entornoHijo = { ...process.env };
  delete entornoHijo.NODE_TEST_CONTEXT;
  const argumentos = ['--import', 'tsx', '--test', '--test-reporter=tap'];
  if (archivo === SUITE_PEDIDOS) {
    // CA-19 y CA-20 se ejecutan en el participante acreditado del runner.
    argumentos.push('--test-skip-pattern=^Pedidos reservados$');
  }
  argumentos.push(archivo);
  return new Promise((resolver) => {
    execFile(
      process.execPath,
      argumentos,
      {
        cwd: RAIZ,
        env: entornoHijo,
        encoding: 'utf8',
        timeout: TIEMPO_MAXIMO_MS,
        maxBuffer: 10 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        let codigo: number | null = 0;
        if (error) codigo = typeof error.code === 'number' ? error.code : null;
        resolver({ codigo, salida: `${stdout}\n${stderr}` });
      }
    );
  });
}

const CONTADORES_TAP = {
  tests: /^# tests (\d+)$/m,
  fail: /^# fail (\d+)$/m,
  pass: /^# pass (\d+)$/m,
};

/** Valor de un contador del resumen TAP del hijo, o null si no aparece. */
function contadorTap(salida: string, nombre: keyof typeof CONTADORES_TAP): number | null {
  const coincidencia = CONTADORES_TAP[nombre].exec(salida);
  return coincidencia ? Number(coincidencia[1]) : null;
}

/** La suite hija terminó con código 0, ejecutó al menos un test y no tuvo fallos. */
function assertSuiteEnVerde(archivo: string, corrida: Corrida): void {
  const detalle = corrida.salida.slice(-4000);
  assert.equal(
    corrida.codigo,
    0,
    `${archivo} no terminó en verde (código ${corrida.codigo}):\n${detalle}`
  );
  const tests = contadorTap(corrida.salida, 'tests');
  assert.ok(
    tests !== null && tests > 0,
    `${archivo} no ejecutó ningún test (# tests: ${tests ?? 'ausente'}):\n${detalle}`
  );
  const fallos = contadorTap(corrida.salida, 'fail');
  assert.equal(
    fallos,
    0,
    `${archivo} informó fallos (# fail: ${fallos ?? 'ausente'}):\n${detalle}`
  );
  const esperados = archivo === SUITE_PEDIDOS ? CASOS_HISTORICOS_PEDIDOS : CASOS_HISTORICOS_REPORTES;
  const aprobados = contadorTap(corrida.salida, 'pass');
  assert.equal(
    aprobados,
    esperados,
    `${archivo} ejecutó ${aprobados ?? 'un número desconocido'} de los ${esperados} casos históricos con éxito:\n${detalle}`
  );
}

async function filasDe(ids: number[]): Promise<{ pedidos: FilaPedido[]; items: FilaItem[] }> {
  const pedidos = await db.query<FilaPedido>(
    `SELECT id, mesa, cliente, estado, total, creado_en
       FROM pedidos WHERE id = ANY($1::int[]) ORDER BY id`,
    [ids]
  );
  const items = await db.query<FilaItem>(
    `SELECT id, pedido_id, producto_id, cantidad, precio_unitario
       FROM pedido_items WHERE pedido_id = ANY($1::int[]) ORDER BY id`,
    [ids]
  );
  return { pedidos: pedidos.rows, items: items.rows };
}

describe('Limpieza de pedidos de prueba', () => {
  before(async () => {
    await prepararBase();
  });

  test('CA-1: pedidos.test.ts no deja pedidos nuevos', async () => {
    const antes = await fotoIds();
    assertSuiteEnVerde(SUITE_PEDIDOS, await correrSuite(SUITE_PEDIDOS));
    assertMismosIds(antes, await fotoIds());
  });

  test('CA-2: reportes.test.ts no deja pedidos nuevos', async () => {
    const antes = await fotoIds();
    assertSuiteEnVerde(SUITE_REPORTES, await correrSuite(SUITE_REPORTES));
    assertMismosIds(antes, await fotoIds());
  });

  test('CA-3: conserva un pedido previo con los mismos datos que uno de prueba', async (t) => {
    const producto = await productoFuncionalPorNombre('Espresso Pocillo Colombia');
    const previos: number[] = [];
    t.after(async () => {
      if (previos.length === 0) return;
      await db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [previos]);
    });

    for (const { cliente, mesa } of [
      { cliente: 'Ana', mesa: '3' },
      { cliente: 'Test', mesa: '9' },
    ]) {
      const { rows } = await db.query<{ id: number }>(
        `INSERT INTO pedidos (mesa, cliente, estado, total)
         VALUES ($1, $2, 'abierto', $3) RETURNING id`,
        [mesa, cliente, producto.precio]
      );
      const id = rows[0].id;
      previos.push(id);
      await db.query(
        `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, 1, $3)`,
        [id, producto.id, producto.precio]
      );
    }

    const antes = await filasDe(previos);
    assert.equal(antes.pedidos.length, 2);
    assert.equal(antes.items.length, 2);

    for (const archivo of [SUITE_PEDIDOS, SUITE_REPORTES]) {
      assertSuiteEnVerde(archivo, await correrSuite(archivo));
    }

    assert.deepEqual(await filasDe(previos), antes);
  });
});
