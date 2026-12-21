import { spawnSync } from 'node:child_process';
import { validarEntornoTesting } from '../src/testing/arranque';

function ejecutar(suite: 'privileges' | 'reset-seed'): boolean {
  const lectura = suite === 'privileges';
  const resultado = spawnSync(process.execPath, [
    '--import', 'tsx', '--test', 'tests/integration/base-testing-' + suite + '.integration.test.ts',
  ], {
    shell: false,
    stdio: 'inherit',
    env: {
      ...process.env,
      TEST_BASE_TESTING_INTEGRATION: lectura ? '1' : '0',
      TEST_BASE_TESTING_RESET_SEED: lectura ? '0' : '1',
    },
  });
  return resultado.status === 0;
}

function main(): number {
  const escritura = process.env.TEST_BASE_TESTING_RESET_SEED ?? '0';
  try {
    validarEntornoTesting(process.env);
    if (escritura !== '0' && escritura !== '1') throw new Error();
  } catch {
    console.error('Configuración de testing inválida. Revisá docs/base-testing.md.');
    return 1;
  }

  if (!ejecutar('privileges')) return 1;
  if (escritura === '1') return ejecutar('reset-seed') ? 0 : 1;
  console.log('Solo lectura. Reset y seed desactivados.');
  return 0;
}

process.exitCode = main();
