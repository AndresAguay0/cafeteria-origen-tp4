import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('CA-2 y CA-3: sin acreditación local la entrada pública solo ejecuta Vitest aislado', () => {
  const raiz = process.cwd();
  const temporal = mkdtempSync(join(raiz, '.origen-funcional-local-'));
  try {
    cpSync(join(raiz, 'scripts'), join(temporal, 'scripts'), { recursive: true });
    const manifiesto = readFileSync(join(raiz, 'package.json'), 'utf8');
    writeFileSync(join(temporal, 'package.json'), manifiesto);
    const { scripts } = JSON.parse(manifiesto) as { scripts: Record<string, string> };
    const [ejecutable, ...argumentos] = scripts.test.split(/\s+/);
    expect(ejecutable).toBe('node');

    const npmSimulado = join(temporal, 'npm-simulado.cjs');
    writeFileSync(npmSimulado, `
      require('node:fs').appendFileSync('ejecuciones.txt', process.argv[3] + '\\n');
    `);
    const env = Object.fromEntries(Object.entries(process.env).filter(([clave]) =>
      !/^(DB_|PG|DATABASE_URL|NODE_OPTIONS|DOTENV_|ORIGEN_|npm_)/i.test(clave),
    ));
    const resultado = spawnSync(process.execPath, argumentos, {
      cwd: temporal,
      env: { ...env, NODE_ENV: 'test', npm_execpath: npmSimulado },
      encoding: 'utf8',
      timeout: 20_000,
    });

    expect(resultado.error).toBeUndefined();
    expect(resultado.signal).toBeNull();
    const ejecuciones = readFileSync(join(temporal, 'ejecuciones.txt'), 'utf8').trim().split('\n');
    expect({ codigo: resultado.status, ejecuciones }).toEqual({
      codigo: 1,
      ejecuciones: ['test:vitest'],
    });
  } finally {
    if (resolve(temporal).startsWith(join(raiz, '.origen-funcional-local-'))) {
      rmSync(temporal, { force: true, recursive: true });
    }
  }
}, 25_000);
