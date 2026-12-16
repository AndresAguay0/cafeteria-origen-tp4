import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface PackageManifest {
  scripts?: Record<string, string>;
}

const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as PackageManifest;
const scripts = manifest.scripts ?? {};

const approvedSelections: Record<string, string[]> = {
  test: [
    'tests/productos.test.ts',
    'tests/pedidos.test.ts',
    'tests/auth.test.ts',
    'tests/reportes.test.ts',
    'tests/autorizacion.test.ts',
    'tests/servidor-graphql.test.ts',
    'tests/sesion.test.ts',
  ],
  'test:seguridad': [
    'tests/seguridad.test.ts',
    'tests/seguridad-login.test.ts',
    'tests/seguridad-fuerza-bruta.test.ts',
    'tests/seguridad-graphql.test.ts',
    'tests/seguridad-sesion-graphql.test.ts',
    'tests/seguridad-sesion-limite.test.ts',
  ],
  'test:todo': ['tests/*.test.ts'],
};

function environmentWithoutDatabase(markerPath: string): NodeJS.ProcessEnv {
  const environment = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('DB_'))
  ) as NodeJS.ProcessEnv;
  environment.NODE_ENV = 'test';
  environment.CA2_MARKER = markerPath;
  return environment;
}

function selectedFiles(command: string): string[] {
  const marker = '--test-concurrency=1';
  const markerIndex = command.indexOf(marker);
  if (markerIndex < 0) return [];

  const selection = command.slice(markerIndex + marker.length);
  return (selection.match(/"[^"]+"|'[^']+'|\S+/g) ?? []).map((token) =>
    token.replace(/^['"]|['"]$/g, '')
  );
}

function nodeRunnerCommand(preferredName: string, identifyingPath: string): string {
  const preferred = scripts[preferredName];
  if (preferred?.includes('--test')) return preferred;

  // CA-2 reads the explicit Node child selection after npm test becomes an aggregator.
  const extracted = Object.entries(scripts).find(
    ([name, command]) =>
      name !== 'test' &&
      name !== 'test:todo' &&
      name !== 'test:seguridad' &&
      name !== 'test:vitest' &&
      command.includes('--test') &&
      command.includes(identifyingPath)
  );
  return extracted?.[1] ?? '';
}

function verifyNodeSelection(preferredName: string): void {
  const approved = approvedSelections[preferredName];
  const identifyingPath = preferredName === 'test'
    ? 'tests/productos.test.ts'
    : preferredName === 'test:seguridad'
      ? 'tests/seguridad.test.ts'
      : 'tests/*.test.ts';
  const command = nodeRunnerCommand(preferredName, identifyingPath);
  const selected = selectedFiles(command);
  const workspace = mkdtempSync(join(tmpdir(), 'origen-ca2-'));
  const markerPath = join(workspace, 'executed.txt');
  const vitestMarker = join(workspace, 'vitest.marker');
  const nestedMarker = join(workspace, 'nested.marker');
  const fixtureArguments: string[] = [];
  const expectedRuns: string[] = [];
  const projectRoot = resolve(process.cwd());

  try {
    expect(command).toContain('--test');
    expect(selected).toEqual(approved);

    for (const selection of approved) {
      if (selection.includes('*')) {
        const fixturePattern = selection.replace(/\.test\.ts$/, '.test.mjs');
        for (const name of ['origen-a.test.mjs', 'origen-b.test.mjs']) {
          const relativePath = `tests/${name}`;
          const absolutePath = join(workspace, relativePath);
          mkdirSync(join(absolutePath, '..'), { recursive: true });
          writeNodeFixture(absolutePath, relativePath);
          expectedRuns.push(`node:${relativePath}`);
        }
        fixtureArguments.push(fixturePattern);
      } else {
        const fixturePath = selection.replace(/\.test\.ts$/, '.test.mjs');
        const absolutePath = join(workspace, fixturePath);
        mkdirSync(join(absolutePath, '..'), { recursive: true });
        writeNodeFixture(absolutePath, fixturePath);
        fixtureArguments.push(fixturePath);
        expectedRuns.push(`node:${fixturePath}`);
      }
    }

    const nestedPath = join(workspace, 'tests', 'nested', 'hidden.test.mjs');
    mkdirSync(join(nestedPath, '..'), { recursive: true });
    writeFileSync(
      nestedPath,
      `import { test } from 'node:test';\n` +
        `import { writeFileSync } from 'node:fs';\n` +
        `test('CA2 nested sentinel', () => writeFileSync(${JSON.stringify(nestedMarker)}, 'nested'));\n`
    );

    const vitestPath = join(workspace, 'tests', 'vitest', 'ca2-unselected.vitest.test.mjs');
    mkdirSync(join(vitestPath, '..'), { recursive: true });
    writeFileSync(
      vitestPath,
      `import { test } from 'node:test';\n` +
        `import { writeFileSync } from 'node:fs';\n` +
        `test('CA2 Vitest sentinel', () => writeFileSync(${JSON.stringify(vitestMarker)}, 'vitest'));\n`
    );

    const result = spawnSync(
      process.execPath,
      ['--test', '--test-concurrency=1', ...fixtureArguments],
      {
        cwd: workspace,
        encoding: 'utf8',
        env: environmentWithoutDatabase(markerPath),
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 30_000,
      }
    );

    expect(result.error, `${result.stdout}\n${result.stderr}`).toBeUndefined();
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    const executed = readFileSync(markerPath, 'utf8').trim().split('\n').sort();
    expect(executed).toEqual(expectedRuns.sort());
    expect(existsSync(vitestMarker)).toBe(false);
    expect(existsSync(nestedMarker)).toBe(false);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

function writeNodeFixture(path: string, label: string): void {
  writeFileSync(
    path,
    `import { test } from 'node:test';\n` +
      `import { appendFileSync } from 'node:fs';\n` +
      `test(${JSON.stringify(label)}, () => appendFileSync(process.env.CA2_MARKER, ${JSON.stringify(`node:${label}\n`)}));\n`
  );
}

describe('CA-2: el Node Test Runner conserva las selecciones aprobadas y excluye Vitest', () => {
  it('conserva los siete archivos Node de npm test, separado del futuro agregador', () => {
    verifyNodeSelection('test');
  }, 35_000);

  it('conserva los seis archivos Node de test:seguridad', () => {
    verifyNodeSelection('test:seguridad');
  }, 35_000);

  it('conserva el patrón raíz de test:todo y excluye los subdirectorios', () => {
    verifyNodeSelection('test:todo');
  }, 35_000);
});
