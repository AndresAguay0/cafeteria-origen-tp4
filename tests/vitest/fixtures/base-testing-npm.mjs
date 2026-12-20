import assert from 'node:assert/strict';

const [, , comando, suite] = process.argv;
assert.equal(comando, 'run');
if (suite === process.env.CA14_SUITE) {
  // Verificar el entorno del otro hijo sin arrancar la suite que usa PostgreSQL.
  assert.equal(process.env.DB_CA14, 'sintetica');
  console.log('CA14_NODE_OK');
} else {
  assert.equal(suite, 'test:vitest');
  assert.equal(process.env.NODE_ENV, 'test');
  assert.ok(!Object.keys(process.env).some(k => k.startsWith('DB_')));
  process.argv.splice(2, 2, 'run', 'tests/vitest/base-testing-entornos.vitest.test.ts',
    '--reporter=verbose', '-t', 'CA-14: guard');
  await import(new URL('./vitest.mjs', import.meta.resolve('vitest/package.json')));
}
