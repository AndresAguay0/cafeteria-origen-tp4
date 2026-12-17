import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface ProcessResult {
  error: Error | undefined;
  markerPath: string;
  output: string;
  signal: NodeJS.Signals | null;
  status: number | null;
  timedOut: boolean;
}

function environmentWithoutDatabase(): NodeJS.ProcessEnv {
  const environment = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('DB_'))
  ) as NodeJS.ProcessEnv;
  environment.NODE_ENV = 'test';
  return environment;
}

function withFixture(fixtureName: string, verify: (result: ProcessResult) => void): void {
  const projectRoot = resolve(process.cwd());
  const temporaryParent = join(projectRoot, 'node_modules', '.cache');
  mkdirSync(temporaryParent, { recursive: true });
  const workspace = mkdtempSync(join(temporaryParent, 'origen-ca5-'));

  try {
    const fixtures = join(workspace, 'tests');
    const configPath = join(workspace, 'vitest.config.mjs');
    const markerPath = join(workspace, `${fixtureName}.marker`);
    const npmCliPath = process.env.npm_execpath;
    if (!npmCliPath) throw new Error('CA-5 requiere ejecutarse desde npm para localizar npm-cli.js.');

    mkdirSync(fixtures, { recursive: true });
    writeFileSync(join(workspace, 'package.json'), '{"private":true}\n');
    writeFileSync(
      configPath,
      "export default { test: { include: ['tests/**/*.vitest.test.mjs'], globals: true } };\n"
    );
    writeFileSync(
      join(fixtures, `${fixtureName}.vitest.test.mjs`),
      fixtureName === 'success'
        ? `import { writeFileSync } from 'node:fs';\n` +
            `test('CA5 successful fixture', () => writeFileSync(${JSON.stringify(markerPath)}, 'success\\n', { flag: 'a' }));\n`
        : `import { writeFileSync } from 'node:fs';\n` +
            `test('CA5 failing fixture', () => { writeFileSync(${JSON.stringify(markerPath)}, 'failure\\n', { flag: 'a' }); throw new Error('CA5_INTENTIONAL_FAILURE'); });\n`
    );

    const environment = environmentWithoutDatabase();
    environment.npm_config_cache = join(workspace, '.npm-cache');
    const result = spawnSync(
      process.execPath,
      [
        npmCliPath,
        'run',
        'test:vitest',
        '--',
        '--root',
        workspace,
        '--config',
        configPath,
        '--reporter=verbose',
        `tests/${fixtureName}.vitest.test.mjs`,
      ],
      {
        cwd: projectRoot,
        encoding: 'utf8',
        env: environment,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 30_000,
      }
    );

    verify({
      error: result.error,
      markerPath,
      output: `${result.stdout}\n${result.stderr}`,
      signal: result.signal,
      status: result.status,
      timedOut:
        result.error !== undefined &&
        'code' in result.error &&
        result.error.code === 'ETIMEDOUT',
    });
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

function expectNormalExit(result: ProcessResult): void {
  expect(result.timedOut).toBe(false);
  expect(result.error, result.output).toBeUndefined();
  expect(result.signal, result.output).toBeNull();
  expect(typeof result.status).toBe('number');
}

describe('CA-5: test:vitest corre una vez sin watch y propaga su estado', () => {
  it('finaliza sin entrada interactiva y propaga éxito tras ejecutar un solo fixture', () => {
    withFixture('success', (result) => {
      expectNormalExit(result);
      expect(result.status, result.output).toBe(0);
      expect(existsSync(result.markerPath)).toBe(true);
      expect(readFileSync(result.markerPath, 'utf8')).toBe('success\n');
    });
  }, 35_000);

  it('propaga el fallo del fixture y finaliza después de una sola corrida', () => {
    withFixture('failure', (result) => {
      expectNormalExit(result);
      expect(result.status).toBe(1);
      expect(result.output).toContain('CA5_INTENTIONAL_FAILURE');
      expect(readFileSync(result.markerPath, 'utf8')).toBe('failure\n');
    });
  }, 35_000);
});
