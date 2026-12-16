import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function environmentWithoutDatabase(): NodeJS.ProcessEnv {
  const environment = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('DB_'))
  ) as NodeJS.ProcessEnv;
  environment.NODE_ENV = 'test';
  return environment;
}

describe('CA-1: Vitest ejecuta sus fixtures .ts y .js y excluye node:test', () => {
  it('aplica la configuración real de infraestructura sobre una raíz aislada', () => {
    const projectRoot = resolve(process.cwd());
    const temporaryParent = join(projectRoot, 'node_modules', '.cache');
    mkdirSync(temporaryParent, { recursive: true });
    const workspace = mkdtempSync(join(temporaryParent, 'origen-ca1-'));
    const vitestFixtures = join(workspace, 'tests', 'vitest');
    const nodeFixtures = join(workspace, 'tests', 'node');
    const vitestTsMarker = join(workspace, 'vitest-ts.marker');
    const vitestJsMarker = join(workspace, 'vitest-js.marker');
    const nodeMarker = join(workspace, 'node.marker');
    const vitestCli = join(projectRoot, 'node_modules', 'vitest', 'vitest.mjs');
    const realConfigPath = join(projectRoot, 'vitest.config.ts');

    try {
      mkdirSync(vitestFixtures, { recursive: true });
      mkdirSync(nodeFixtures, { recursive: true });
      writeFileSync(join(workspace, 'package.json'), '{"type":"module"}\n');
      writeFileSync(
        join(vitestFixtures, 'selected.vitest.test.ts'),
        `import { writeFileSync } from 'node:fs';\n` +
          `import { test } from 'vitest';\n` +
          `test('CA1 TypeScript fixture', () => writeFileSync(${JSON.stringify(vitestTsMarker)}, 'vitest-ts'));\n`
      );
      writeFileSync(
        join(vitestFixtures, 'selected.vitest.test.js'),
        `import { writeFileSync } from 'node:fs';\n` +
          `import { test } from 'vitest';\n` +
          `test('CA1 JavaScript fixture', () => writeFileSync(${JSON.stringify(vitestJsMarker)}, 'vitest-js'));\n`
      );
      writeFileSync(
        join(nodeFixtures, 'excluded.test.ts'),
        `import { test } from 'node:test';\n` +
          `import { writeFileSync } from 'node:fs';\n` +
          `test('CA1 Node fixture', () => writeFileSync(${JSON.stringify(nodeMarker)}, 'node'));\n`
      );

      const args = [vitestCli, 'run', '--root', workspace];
      if (existsSync(realConfigPath)) args.push('--config', realConfigPath);
      const result = spawnSync(process.execPath, args, {
        cwd: projectRoot,
        encoding: 'utf8',
        env: environmentWithoutDatabase(),
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 30_000,
      });

      expect(result.error, `${result.stdout}\n${result.stderr}`).toBeUndefined();
      expect(existsSync(vitestTsMarker)).toBe(true);
      expect(existsSync(vitestJsMarker)).toBe(true);
      expect(existsSync(nodeMarker)).toBe(false);
      expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  }, 35_000);
});
