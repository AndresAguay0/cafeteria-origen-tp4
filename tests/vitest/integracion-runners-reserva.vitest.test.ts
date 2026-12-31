import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function ejecutar(
  variante: 'completa' | 'incompleta' | 'duplicada' | 'incompatible',
) {
  const raiz = process.cwd();


  const temporal = mkdtempSync(
    join(raiz, '.origen-runners-'),
  );

  try {
    const paquete = JSON.parse(
      readFileSync(join(raiz, 'package.json'), 'utf8'),
    ) as { scripts: Record<string, string> };

    const inventario = JSON.parse(
      readFileSync(
        join(
          raiz,
          'tests/vitest/fixtures/approved-node-selections.json',
        ),
        'utf8',
      ),
    ) as { functional: string[] };

    const archivo = inventario.functional[0];
    const comando = paquete.scripts['test:node'];

    expect(comando.split(/\s+/)).toContain(archivo);

    if (variante === 'incompleta') {
      paquete.scripts['test:node'] =
        comando.replace(` ${archivo}`, '');
    }

    if (variante === 'duplicada') {
      paquete.scripts['test:node'] =
        `${comando} ${archivo}`;
    }

    if (variante === 'incompatible') {
      paquete.scripts['test:node'] = comando.replace(' ' + archivo, ' tests/seleccion-ajena.test.ts');
    }

    writeFileSync(
      join(temporal, 'package.json'),
      JSON.stringify(paquete),
    );

    cpSync(
      join(raiz, 'scripts'),
      join(temporal, 'scripts'),
      { recursive: true },
    );

    const npmSimulado = join(temporal, 'npm-simulado.cjs');

    writeFileSync(
      npmSimulado,
      `
      const { appendFileSync } = require('node:fs');
      appendFileSync(
        'ejecuciones.txt',
        process.argv[3] + '\\n',
      );
      `,
    );

    const entorno: NodeJS.ProcessEnv = {};

    for (const [clave, valor] of Object.entries(process.env)) {
      if (/^npm_/i.test(clave)) continue;
      if (!/^(DB_|PG|DATABASE_URL|NODE_OPTIONS|DOTENV_)/i.test(clave)) {
        entorno[clave] = valor;
      }
    }

    entorno.npm_execpath = npmSimulado;
    entorno.NODE_ENV = 'test';

    const resultado = spawnSync(
      process.execPath,
      [
        '--import',
        'tsx',
        'scripts/test-aggregate.ts',
        'test:node',
      ],
      {
        cwd: temporal,
        env: entorno,
        encoding: 'utf8',
        timeout: 30000,
      },
    );

    expect(resultado.error).toBeUndefined();
    expect(resultado.signal).toBeNull();

    const marcas = join(temporal, 'ejecuciones.txt');
    if (resultado.status !== 0 && !existsSync(marcas)) {
      throw new Error(resultado.stderr || resultado.stdout);
    }

    return {
      codigo: resultado.status,
      ejecuciones: existsSync(marcas)
        ? readFileSync(marcas, 'utf8')
          .trim().split('\n').sort()
        : [],
    };
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
}

describe('CA-1: selección funcional completa y sin duplicaciones', () => {
  it('conserva una selección completa', () => {
    expect(ejecutar('completa')).toEqual({
      codigo: 0,
      ejecuciones: ['test:node', 'test:vitest'],
    });
  }, 35000);

  it.each(['incompleta', 'duplicada', 'incompatible'] as const)(
    'rechaza una selección %s sin ejecutar Node',
    variante => {
      expect(ejecutar(variante)).toEqual({
        codigo: 1,
        ejecuciones: ['test:vitest'],
      });
    },
    35000,
  );
});
