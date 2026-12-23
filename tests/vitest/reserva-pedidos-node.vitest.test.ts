import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

const fixture = `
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
  `;

it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, ['--eval', fixture], { timeout: 10_000 });
  expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
});

it('CA-19/CA-20: tras los casos y el hook de cierre, el participante termina sin que el supervisor desconecte el IPC', async () => {
  const hijo = spawn(process.execPath, ['--eval', fixture], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  const salida = once(hijo, 'exit');
  const cierre = once(hijo, 'close');
  let stderr = '';
  let stdout = '';
  hijo.stderr?.setEncoding('utf8').on('data', fragmento => { stderr += fragmento; });
  hijo.stdout?.setEncoding('utf8').on('data', fragmento => { stdout += fragmento; });
  try {
    const etapa = await Promise.race([
      once(hijo, 'message'), salida,
      once(AbortSignal.timeout(4000), 'abort').then(() => ['sin evidencia de los casos']),
    ]);
    expect(etapa[0], stderr).toEqual(expect.objectContaining({
      casos: ['CA-19', 'sin mesa', 'sin cliente'],
    }));
    const [codigo, senal] = await Promise.race([
      salida,
      once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo con el IPC conectado']),
    ]);
    expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([0, null]);
    await cierre;
    expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
  } finally {
    if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill();
    await cierre;
  }
}, 7000);
