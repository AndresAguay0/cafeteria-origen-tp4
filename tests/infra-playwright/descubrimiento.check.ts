import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { descubrimiento } from '../../scripts/e2e/descubrimiento';

function listar(cli: string, args: string[]) {
  const proceso = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8', timeout: 30000,
    env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH,
      TEMP: process.env.TEMP, TMP: process.env.TMP, NODE_ENV: 'test' },
  });
  assert.ifError(proceso.error);
  assert.equal(proceso.status, 0, proceso.stderr);
  return proceso.stdout.replaceAll('\\', '/');
}

test('CA-1: Node conserva las listas explícitas y el glob de primer nivel', () => {
  const { scripts }: { scripts: Record<string, string> } = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const nombre of ['test:node', 'test:seguridad']) {
    const rutas = scripts[nombre].split(/\s+/).filter(arg => arg.startsWith('tests/'));
    assert.ok(rutas.length);
    for (const ruta of rutas) assert.match(ruta, /^tests\/[\w-]+\.test\.ts$/);
  }
  assert.match(scripts['test:node:todo'], /"tests\/\*\.test\.ts"$/);
});

for (const runner of ['Vitest', 'Playwright']) {
  test('CA-1: listado exclusivo de ' + runner + ' sobre archivos señuelo', () => {
    const raiz = mkdtempSync(resolve('.descubrimiento-'));
    try {
      const e2e = ['cliente.e2e.ts', 'barra.e2e.ts'];
      const otros = ['node.test.ts', 'vitest/uno.vitest.test.ts', 'integracion/db.test.ts'];
      for (const ruta of [...otros, ...e2e.map(nombre => 'e2e/' + nombre)]) {
        const archivo = join(raiz, 'tests', ruta);
        mkdirSync(dirname(archivo), { recursive: true });
        // Todos son listables por Playwright si el filtro deja pasar un intruso.
        writeFileSync(archivo, "require('@playwright/test').test('CA-1: marca', () => {});");
      }
      if (runner === 'Vitest') {
        const lista = listar(resolve('node_modules/vitest/vitest.mjs'),
          ['list', '--filesOnly', '--root', raiz, '--config', resolve('vitest.config.ts')]);
        assert.match(lista, /uno\.vitest\.test\.ts/);
        assert.doesNotMatch(lista, /\.e2e\.ts|node\.test|db\.test/);
      } else {
        const config = join(raiz, 'playwright.config.cjs');
        writeFileSync(config, 'module.exports = ' + JSON.stringify(descubrimiento));
        const lista = listar(require.resolve('@playwright/test/cli'),
          ['test', '--list', '--reporter=list', '--config', config]);
        const nombres = lista.split('\n').filter(linea => linea.includes('CA-1: marca'))
          .map(linea => linea.match(/[\w.-]+\.ts:/)?.[0].slice(0, -1));
        assert.deepEqual(nombres.sort(), e2e.sort());
      }
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
}
