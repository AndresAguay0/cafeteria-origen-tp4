import { spawnSync } from 'node:child_process';
import {
  existsSync,
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { Client, Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';

interface ChildResult {
  error: Error | undefined;
  signal: NodeJS.Signals | null;
  status: number | null;
  output: string;
}

const workspaces: string[] = [];

function npmCliPath(projectRoot: string): string {
  const inheritedPath = process.env.npm_execpath;
  if (inheritedPath) return inheritedPath;
  return join(projectRoot, 'node_modules', 'npm', 'bin', 'npm-cli.js');
}

function isolatedEnvironment(markerRoot: string): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith('DB_')) environment[name] = value;
  }
  environment.NODE_ENV = 'test';
  environment.CA10_MARKER_ROOT = markerRoot;
  return environment;
}

function childFixtureSource(mode: 'success' | 'failure'): string {
  const expectedFirstTest =
    mode === 'success'
      ? "it('mutates state and succeeds', () => {"
      : "it('mutates state and fails intentionally', () => {";
  const intentionalFailure =
    mode === 'failure'
      ? "writeFileSync(join(process.env.CA10_MARKER_ROOT, 'intentional.txt'), 'CA10_INTENTIONAL_FAILURE');\n  throw new Error('CA10_INTENTIONAL_FAILURE');"
      : '';

  return [
    "// @vitest-environment jsdom",
    "import { writeFileSync } from 'node:fs';",
    "import { join } from 'node:path';",
    "import { expect, it, vi } from 'vitest';",
    "const target = { run: () => 'original' };",
    "const initialFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');",
    "const initialConsultar = Object.getOwnPropertyDescriptor(globalThis, 'consultar');",
    "const initialGlobal = Object.getOwnPropertyDescriptor(globalThis, 'CA10_TEMP_GLOBAL');",
    'const functionMock = vi.fn();',
    'const fixedTime = 946684800000;',
    'function sameDescriptor(actual, expected) {',
    '  if (actual === undefined || expected === undefined) return actual === expected;',
    '  return actual.configurable === expected.configurable && actual.enumerable === expected.enumerable && actual.writable === expected.writable && actual.value === expected.value && actual.get === expected.get && actual.set === expected.set;',
    '}',
    "localStorage.setItem('ca10-existing', 'baseline');",
    expectedFirstTest,
    '  expect(initialConsultar).toBeUndefined();',
    "  vi.spyOn(target, 'run').mockReturnValue('mutated');",
    "  functionMock.mockImplementation(() => 'mutated');",
    '  vi.useFakeTimers();',
    '  vi.setSystemTime(new Date(fixedTime));',
    "  Object.defineProperty(globalThis, 'fetch', { configurable: true, enumerable: false, writable: true, value: vi.fn().mockResolvedValue(new Response('stubbed')) });",
    "  Object.defineProperty(globalThis, 'consultar', { configurable: true, enumerable: false, writable: true, value: 'mutated' });",
    "  vi.stubGlobal('CA10_TEMP_GLOBAL', 'mutated');",
    "  localStorage.setItem('ca10-existing', 'mutated');",
    "  localStorage.setItem('ca10-new', 'leaked');",
    "  expect(target.run()).toBe('mutated');",
    "  expect(functionMock()).toBe('mutated');",
    "  writeFileSync(join(process.env.CA10_MARKER_ROOT, 'mutation.txt'), 'CA10_MUTATION_DONE');",
    `  ${intentionalFailure}`,
    '});',
    "it('starts with all previous state restored', () => {",
    '  const leaks = [];',
    "  if (target.run() !== 'original' || vi.isMockFunction(target.run)) leaks.push('spy');",
    "  if (functionMock.mock.calls.length !== 0 || functionMock() !== undefined) leaks.push('function-mock');",
    '  if (vi.isFakeTimers() || Date.now() === fixedTime) leaks.push(\'timers\');',
    "  const currentFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');",
    '  if (!sameDescriptor(currentFetch, initialFetch)) leaks.push(\'fetch-descriptor\');',
    "  const currentConsultar = Object.getOwnPropertyDescriptor(globalThis, 'consultar');",
    '  if (!sameDescriptor(currentConsultar, initialConsultar)) leaks.push(\'consultar-descriptor\');',
    "  const currentGlobal = Object.getOwnPropertyDescriptor(globalThis, 'CA10_TEMP_GLOBAL');",
    '  if (!sameDescriptor(currentGlobal, initialGlobal)) leaks.push(\'stubbed-global\');',
    "  if (localStorage.getItem('ca10-existing') !== 'baseline' || localStorage.getItem('ca10-new') !== null) leaks.push('localStorage');",
    "  if (leaks.length > 0) writeFileSync(join(process.env.CA10_MARKER_ROOT, 'leaks.txt'), leaks.join(','));",
    "  expect(leaks, 'CA10_LEAK_DETECTED').toEqual([]);",
    "  writeFileSync(join(process.env.CA10_MARKER_ROOT, 'restored.txt'), 'CA10_RESTORED');",
    '});',
    '',
  ].join('\n');
}

function createFixtureProject(mode: 'success' | 'failure'): { root: string; markerRoot: string } {
  const projectRoot = resolve(process.cwd());
  const cacheRoot = join(projectRoot, 'node_modules', '.cache');
  mkdirSync(cacheRoot, { recursive: true });
  const workspace = mkdtempSync(join(cacheRoot, 'origen-ca10-'));
  workspaces.push(workspace);

  writeFileSync(join(workspace, 'package.json'), readFileSync(join(projectRoot, 'package.json'), 'utf8'));
  symlinkSync(join(projectRoot, 'node_modules'), join(workspace, 'node_modules'), 'junction');
  cpInfrastructure(projectRoot, workspace);

  const fixtureRoot = join(workspace, 'tests', 'vitest');
  mkdirSync(fixtureRoot, { recursive: true });
  writeFileSync(join(fixtureRoot, 'ca-10-state.vitest.test.js'), childFixtureSource(mode));
  const markerRoot = join(workspace, 'markers');
  mkdirSync(markerRoot);
  return { root: workspace, markerRoot };
}

function cpInfrastructure(projectRoot: string, workspace: string): void {
  cpSync(join(projectRoot, 'scripts'), join(workspace, 'scripts'), { recursive: true });
  writeFileSync(
    join(workspace, 'vitest.config.ts'),
    readFileSync(join(projectRoot, 'vitest.config.ts'), 'utf8')
  );
}

function runFixture(project: { root: string; markerRoot: string }): ChildResult {
  const result = spawnSync(
    process.execPath,
    [npmCliPath(resolve(process.cwd())), 'run', 'test:vitest'],
    {
      cwd: project.root,
      encoding: 'utf8',
      env: isolatedEnvironment(project.markerRoot),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 90_000,
    }
  );
  return {
    error: result.error,
    signal: result.signal,
    status: result.status,
    output: stripVTControlCharacters(`${result.stdout ?? ''}${result.stderr ?? ''}`),
  };
}

function removeFixtureProject(workspace: string): void {
  const dependencyJunction = join(workspace, 'node_modules');
  if (existsSync(dependencyJunction) && lstatSync(dependencyJunction).isSymbolicLink()) {
    unlinkSync(dependencyJunction);
  }
  if (existsSync(dependencyJunction)) {
    throw new Error(`No se eliminó el junction temporal: ${dependencyJunction}`);
  }
  rmSync(workspace, { recursive: true, force: true });
}

afterEach(() => {
  for (const workspace of workspaces.splice(0)) removeFixtureProject(workspace);
});

describe('CA-10 y CA-13: estado restaurado entre tests', () => {
  it('restaura mocks, timers, fetch, globals y localStorage tras un test exitoso', () => {
    const fixture = createFixtureProject('success');
    const result = runFixture(fixture);

    expect.soft(result.error, result.output).toBeUndefined();
    expect.soft(result.signal, result.output).toBeNull();
    expect.soft(typeof result.status).toBe('number');
    expect.soft(result.status, result.output).toBe(0);
    expect.soft(existsSync(join(fixture.markerRoot, 'mutation.txt'))).toBe(true);
    const restoredMarker = join(fixture.markerRoot, 'restored.txt');
    const restorationCompleted = existsSync(restoredMarker);
    expect.soft(restorationCompleted).toBe(true);
    if (restorationCompleted) expect.soft(readFileSync(restoredMarker, 'utf8')).toBe('CA10_RESTORED');
    expect.soft(existsSync(join(fixture.markerRoot, 'leaks.txt'))).toBe(false);
    expect.soft(result.output).toMatch(/Tests\s+2 passed\s+\(2\)/);
  }, 100_000);

  it('restaura el estado después de un fallo intencional y distingue fugas adicionales', () => {
    const fixture = createFixtureProject('failure');
    const result = runFixture(fixture);

    expect.soft(result.error, result.output).toBeUndefined();
    expect.soft(result.signal, result.output).toBeNull();
    expect.soft(typeof result.status).toBe('number');
    expect.soft(result.status, result.output).not.toBe(0);
    const intentionalMarker = join(fixture.markerRoot, 'intentional.txt');
    const intentionalMarkerExists = existsSync(intentionalMarker);
    expect.soft(intentionalMarkerExists).toBe(true);
    if (intentionalMarkerExists) {
      expect.soft(readFileSync(intentionalMarker, 'utf8')).toBe('CA10_INTENTIONAL_FAILURE');
    }
    expect.soft(existsSync(join(fixture.markerRoot, 'mutation.txt'))).toBe(true);
    const restoredMarker = join(fixture.markerRoot, 'restored.txt');
    const restorationCompleted = existsSync(restoredMarker);
    expect.soft(restorationCompleted).toBe(true);
    if (restorationCompleted) expect.soft(readFileSync(restoredMarker, 'utf8')).toBe('CA10_RESTORED');
    expect.soft(result.output).toContain('CA10_INTENTIONAL_FAILURE');
    expect.soft(existsSync(join(fixture.markerRoot, 'leaks.txt'))).toBe(false);
    expect.soft(result.output).not.toContain('CA10_LEAK_DETECTED');
    expect.soft(result.output).toMatch(/Tests\s+1 failed\s+\|\s+1 passed\s+\(2\)/);
  }, 100_000);

  it('mantiene el guard de pg tras restaurar y resetear mocks sin conectar el Client de seguridad', async () => {
    class NoNetworkClient extends Client {
      override connect(): Promise<Client> {
        return Promise.reject(new Error('CA10_CLIENT_SENTINEL'));
      }
    }

    const pools = [new Pool({ Client: NoNetworkClient }), new Pool({ Client: NoNetworkClient })];
    try {
      vi.restoreAllMocks();
      await expect(pools[0].query('SELECT 1')).rejects.toThrow(
        'CA-8: las consultas a PostgreSQL están deshabilitadas en las suites Vitest.'
      );

      vi.resetAllMocks();
      await expect(pools[1].query('SELECT 1')).rejects.toThrow(
        'CA-8: las consultas a PostgreSQL están deshabilitadas en las suites Vitest.'
      );
    } finally {
      await Promise.all(pools.map((pool) => pool.end()));
    }
  });
});
