import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, ['--eval', `
    const { registerHooks } = require('node:module');
    const { readFileSync } = require('node:fs');
    const ts = require('typescript');
    require.extensions['.ts'] = (modulo, archivo) => {
      const { outputText } = ts.transpileModule(readFileSync(archivo, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      });
      modulo._compile(outputText, archivo);
    };
    registerHooks({
      load(url, context, next) {
        return url.endsWith('.ts') ? { format: 'commonjs', shortCircuit: true } : next(url, context);
      },
    });
    require('./tests/vitest/fixtures/pedidos-runner.ts');
  `], { timeout: 10_000 });
  expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
});
