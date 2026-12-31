import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { validarEntornoTesting } from '../../src/testing/arranque';
import { descubrimiento } from '../../scripts/e2e/descubrimiento';
import { entorno } from './integracion';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

test('CA-9: no persiste un archivo centinela generado en la salida de un caso aislado', () => {
  const raiz = mkdtempSync(resolve('.evidencia-'));
  try {
    const dir = join(raiz, 'tests', 'e2e');
    mkdirSync(dir, { recursive: true });
    const config = join(raiz, 'playwright.config.cjs');
    writeFileSync(config, 'module.exports = ' + JSON.stringify({
      ...descubrimiento, outputDir: join(raiz, 'salida'),
    }));
    // Sin fixtures de página, contexto ni navegador. La marca no contiene credenciales.
    writeFileSync(join(dir, 'marca.e2e.ts'), [
      "const { test } = require('@playwright/test');",
      "const { writeFileSync } = require('node:fs');",
      "test('CA-9: evidencia', async ({}, info) => {",
      "  writeFileSync(info.outputPath('centinela.txt'), process.env.MARCA);",
      "  writeFileSync('ejecutado', 'ok');",
      "});",
    ].join('\n'));
    const resultado = spawnSync(process.execPath, [
      require.resolve('@playwright/test/cli'), 'test', '--config', config,
    ], { cwd: raiz, timeout: 30000, encoding: 'utf8', env: {
      SystemRoot: process.env.SystemRoot, PATH: process.env.PATH,
      TEMP: process.env.TEMP, TMP: process.env.TMP, MARCA: randomUUID(),
    } });
    assert.ifError(resultado.error);
    assert.equal(resultado.status, 0, resultado.stderr);
    assert.equal(readFileSync(join(raiz, 'ejecutado'), 'utf8'), 'ok');
    const archivos = readdirSync(raiz, { recursive: true, encoding: 'utf8' });
    assert.ok(!archivos.some(ruta => ruta.endsWith('centinela.txt')));
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

for (const escritura of ['0', '1']) {
  test('CA-1: test:db solo selecciona integración con escritura=' + escritura, () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    assert.equal(scripts['test:db'], 'node --import tsx scripts/test-db.ts');
    const codigo = ts.transpileModule(readFileSync('scripts/test-db.ts', 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const llamadas: string[][] = [];
    const proceso = { env: { ...entorno(), TEST_BASE_TESTING_RESET_SEED: escritura }, exitCode: -1 };
    // Ningún import del runner puede cargar pg, iniciar procesos o leer el entorno real.
    runInNewContext(codigo, {
      exports: {}, process: proceso,
      require(nombre: string) {
        if (nombre === '../src/testing/arranque') return { validarEntornoTesting };
        assert.equal(nombre, 'node:child_process');
        return { spawnSync(_: unknown, args: string[]) {
          llamadas.push([...args]);
          return { status: 0 };
        } };
      },
    });
    assert.equal(proceso.exitCode, 0);
    const suites = escritura === '1' ? ['privileges', 'reset-seed'] : ['privileges'];
    assert.deepEqual(llamadas, suites.map(suite => ['--import', 'tsx', '--test',
      'tests/integration/base-testing-' + suite + '.integration.test.ts']));
  });
}

test('CA-9: Playwright no conserva evidencia sensible ni precarga estado', () => {
  const { use, reporter, preserveOutput } = descubrimiento;
  assert.equal(reporter, 'null');
  assert.equal(use?.trace, 'off');
  assert.equal(use?.video, 'off');
  assert.equal(use?.screenshot, 'off');
  assert.equal(use?.storageState, undefined);
  assert.equal(use?.extraHTTPHeaders, undefined);
  assert.equal(use?.contextOptions?.recordHar, undefined);
  assert.equal(use?.contextOptions?.recordVideo, undefined);
  assert.equal(preserveOutput, 'never');
});
