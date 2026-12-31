import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const [, , comando, suite] = process.argv;
if (comando === 'node-local' || suite === 'test:node:todo') {
  assert.equal(comando, suite === 'test:node:todo' ? 'run' : 'node-local');
  assert.equal(process.env.DB_CA14, 'sintetica');
  assert.equal(process.env.DB_HOST, 'invalido.invalid');
  assert.equal(process.env.NODE_ENV, comando === 'node-local' ? 'test' : 'development');
  console.log('CA14_NODE_OK');
} else {
  assert.equal(comando, 'run');
  assert.equal(suite, 'test:vitest');
  assert.equal(process.env.NODE_ENV, 'test');
  assert.ok(!Object.keys(process.env).some(k => k.startsWith('DB_')));
  process.chdir(fileURLToPath(new URL('../../../', import.meta.url)));
  const { startVitest } = await import('vitest/node');
  await startVitest(['tests/vitest/base-testing-entornos.vitest.test.ts'], {
    run: true, reporters: ['verbose'], testNamePattern: 'CA-14: guard',
  }, { envFile: false });
}
