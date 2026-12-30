import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface PackageManifest {
  scripts?: Record<string, string>;
}

interface ApprovedNodeSelections {
  functional: string[];
  security: string[];
  root: string[];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function readApprovedSelections(projectRoot: string): ApprovedNodeSelections {
  const referencePath = join(
    projectRoot,
    'tests',
    'vitest',
    'fixtures',
    'approved-node-selections.json'
  );
  const parsed: unknown = JSON.parse(readFileSync(referencePath, 'utf8'));
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('functional' in parsed) ||
    !isStringArray(parsed.functional) ||
    !('security' in parsed) ||
    !isStringArray(parsed.security) ||
    !('root' in parsed) ||
    !isStringArray(parsed.root)
  ) {
    throw new Error(`Referencia de selecciones Node inválida: ${referencePath}`);
  }
  return {
    functional: parsed.functional,
    security: parsed.security,
    root: parsed.root,
  };
}

function environmentWithoutDatabase(markerPath: string): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith('DB_')) environment[name] = value;
  }
  environment.NODE_ENV = 'test';
  environment.CA2_MARKER = markerPath;
  return environment;
}

function parseSelection(command: string): { files: string[]; options: string[] } {
  const marker = '--test-concurrency=1';
  const markerIndex = command.indexOf(marker);
  if (markerIndex < 0) return { files: [], options: [] };

  const selection = command.slice(markerIndex + marker.length);
  const tokens = (selection.match(/(?:[^"'\s]+|"[^"]*"|'[^']*')+/g) ?? [])
    .map(token => token.replace(/"([^"]*)"|'([^']*)'/g, (_, double, single) => double ?? single));
  return {
    files: tokens.filter(token => !token.startsWith('--')),
    options: tokens.filter(token => token.startsWith('--')),
  };
}

function actualRootInventory(projectRoot: string): string[] {
  return readdirSync(join(projectRoot, 'tests'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.test.ts'))
    .map((entry) => `tests/${entry.name}`)
    .sort();
}

function commandForSelection(
  scripts: Record<string, string>,
  scriptName: 'test:node' | 'test:seguridad' | 'test:node:todo'
): string {
  return scripts[scriptName] ?? '';
}

function writeNodeFixture(path: string, label: string): void {
  writeFileSync(
    path,
    `import { test } from 'node:test';\n` +
      `import { appendFileSync } from 'node:fs';\n` +
      `test(${JSON.stringify(label)}, () => appendFileSync(process.env.CA2_MARKER ?? '', ${JSON.stringify(`node:${label}\n`)}));\n`
  );
}

function verifyNodeSelection(
  scriptName: 'test:node' | 'test:seguridad' | 'test:node:todo'
): void {
  const projectRoot = resolve(process.cwd());
  const reference = readApprovedSelections(projectRoot);
  const manifest = JSON.parse(
    readFileSync(join(projectRoot, 'package.json'), 'utf8')
  ) as PackageManifest;
  const scripts = manifest.scripts ?? {};
  const command = commandForSelection(scripts, scriptName);
  const { files: selected, options } = parseSelection(command);
  expect(options).toEqual(scriptName === 'test:node:todo' ? ['--test-skip-pattern=^Pedidos reservados$'] : []);
  const expectedSelection =
    scriptName === 'test:node'
      ? reference.functional
      : scriptName === 'test:seguridad'
        ? reference.security
        : ['tests/*.test.ts'];
  const rootInventory = actualRootInventory(projectRoot);

  expect(rootInventory).toEqual([...reference.root].sort());
  expect(command).toContain('--test');
  expect([...selected].sort()).toEqual([...expectedSelection].sort());

  const workspace = mkdtempSync(join(tmpdir(), 'origen-ca2-'));
  const markerPath = join(workspace, 'executed.txt');
  const vitestMarker = join(workspace, 'vitest.marker');
  const nestedMarker = join(workspace, 'nested.marker');
  const fixtureArguments: string[] = [];
  const expectedRuns: string[] = [];

  try {
    const isRootPattern = scriptName === 'test:node:todo';
    const selectedReference = isRootPattern
      ? reference.root
      : scriptName === 'test:node'
        ? reference.functional
        : reference.security;

    for (const selection of selectedReference) {
      const fixturePath = selection.replace(/\.test\.ts$/, '.test.mjs');
      const absolutePath = join(workspace, fixturePath);
      mkdirSync(join(absolutePath, '..'), { recursive: true });
      writeNodeFixture(absolutePath, fixturePath);
      expectedRuns.push(`node:${fixturePath}`);
      if (!isRootPattern) fixtureArguments.push(fixturePath);
    }

    if (isRootPattern) fixtureArguments.push('tests/*.test.mjs');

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
      ['--test', '--test-concurrency=1', ...options, ...fixtureArguments],
      {
        cwd: workspace,
        encoding: 'utf8',
        env: environmentWithoutDatabase(markerPath),
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 30_000,
      }
    );

    expect(result.error, `${result.stdout}\n${result.stderr}`).toBeUndefined();
    expect(result.signal, `${result.stdout}\n${result.stderr}`).toBeNull();
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    expect(existsSync(markerPath)).toBe(true);
    if (!existsSync(markerPath)) return;
    const executed = readFileSync(markerPath, 'utf8').trim().split('\n').sort();
    expect(executed).toEqual(expectedRuns.sort());
    expect(existsSync(vitestMarker)).toBe(false);
    expect(existsSync(nestedMarker)).toBe(false);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

describe('CA-2: Node conserva las selecciones aprobadas', () => {
  it('compara la selección funcional explícita con la referencia independiente', () => {
    verifyNodeSelection('test:node');
  }, 35_000);

  it('compara la selección de seguridad explícita con la referencia independiente', () => {
    verifyNodeSelection('test:seguridad');
  }, 35_000);

  it('verifica el patrón raíz de test:todo contra el inventario y excluye subdirectorios', () => {
    verifyNodeSelection('test:node:todo');
  }, 35_000);
});
