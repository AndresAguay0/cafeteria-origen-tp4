import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';

test('CA-9: dos invocaciones usan salidas exclusivas y respetan los archivos ajenos', () => {
  const raiz = mkdtempSync(resolve('.salida-e2e-'));
  try {
    // Playwright busca el package.json más cercano para elegir su salida por defecto.
    // Encerrar incluso ese fallback en el señuelo, sin imponer outputDir desde el test.
    writeFileSync(join(raiz, 'package.json'), '{}');
    const dir = join(raiz, 'tests', 'e2e');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(raiz, 'playwright.config.ts'), [
      "import { descubrimiento } from '../scripts/e2e/descubrimiento';",
      "import { relative, resolve, isAbsolute } from 'node:path';",
      "const ruta = relative(process.cwd(), resolve(descubrimiento.outputDir ?? 'test-results'));",
      "if (!ruta || ruta.startsWith('..') || isAbsolute(ruta)) throw Error('Salida fuera del recinto');",
      "export default descubrimiento;",
    ].join('\n'));
    writeFileSync(join(dir, 'salida.e2e.ts'), [
      "import { test } from '@playwright/test';",
      "import { writeFileSync } from 'node:fs';",
      "test('CA-9: observar salida efectiva', async ({}, info) => {",
      "  writeFileSync(info.outputPath('propio.txt'), 'propio');",
      "  writeFileSync(process.env.REGISTRO!, info.project.outputDir);",
      "});",
    ].join('\n'));

    function proteger(directorio: string, nombre: string) {
      mkdirSync(directorio, { recursive: true });
      const archivo = join(directorio, nombre);
      writeFileSync(archivo, randomUUID(), { flag: 'wx' });
      const leer = () => {
        if (!existsSync(archivo)) return null;
        const { ino, mtimeNs } = statSync(archivo, { bigint: true });
        return { ino, mtimeNs, contenido: readFileSync(archivo, 'utf8') };
      };
      const inicial = leer();
      assert.ok(inicial);
      return () => {
        const actual = leer();
        return actual?.ino === inicial.ino && actual.mtimeNs === inicial.mtimeNs &&
          actual.contenido === inicial.contenido;
      };
    }

    function ejecutar() {
      const registro = join(raiz, randomUUID());
      const proceso = spawnSync(process.execPath, [
        require.resolve('@playwright/test/cli'), 'test', '--config', 'playwright.config.ts',
      ], { cwd: raiz, encoding: 'utf8', timeout: 30000, env: {
        SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, REGISTRO: registro,
        TEMP: raiz, TMP: raiz, TMPDIR: raiz,
      } });
      assert.ifError(proceso.error);
      assert.equal(proceso.status, 0, proceso.stderr);
      const salida = readFileSync(registro, 'utf8');
      assert.ok(resolve(salida).startsWith(raiz + sep));
      return salida;
    }

    const comun = join(raiz, 'test-results');
    const ajeno = proteger(comun, 'ajeno.txt');
    const registro = proteger(comun, '.last-run.json');
    const vecino = proteger(join(raiz, 'otra-ejecucion'), 'propio.txt');
    const primera = ejecutar();
    const anterior = proteger(primera, 'anterior.txt');
    const segunda = ejecutar();
    const separadas = (a: string, b: string) => relative(a, b).startsWith('..' + sep);
    assert.deepEqual({
      separadas: separadas(primera, segunda) && separadas(segunda, primera),
      fueraDeSalidaComun: [primera, segunda].every(ruta => separadas(comun, ruta)),
      ajeno: ajeno(), registro: registro(), vecino: vecino(), anterior: anterior(),
    }, { separadas: true, fueraDeSalidaComun: true, ajeno: true, registro: true, vecino: true, anterior: true });
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});
