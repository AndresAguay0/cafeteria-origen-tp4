'use strict';

// Casos inertes para probar el transporte de resultados de node:test.
const { describe, test, after } = require('node:test');
const assert = require('node:assert/strict');
const { writeFileSync } = require('node:fs');
const modo = process.env.CASO;
if (modo === 'arranque') {
  writeFileSync(process.env.MARCA, modo);
  throw new Error('Arranque fallido');
}
if (modo === 'otra') test('Control Hoja (1)', () => {});
describe('Control', () => {
  const titulo = modo === 'ausente' ? 'Otra hoja' : 'Hoja (1)';
  const completar = t => t.diagnostic('development ' + titulo);
  test(titulo, { skip: modo === 'skip', todo: modo === 'todo' }, async t => {
    assert.equal(process.env.NODE_ENV, 'development');
    if (modo === 'aserción') assert.fail('Aserción del cuerpo');
    if (modo === 'señal') {
      writeFileSync(process.env.MARCA, modo);
      process.kill(process.pid, 'SIGTERM');
    }
    if (modo === 'espera') {
      process.on('SIGTERM', () => {});
      writeFileSync(process.env.MARCA, String(process.pid));
      await new Promise(fin => setTimeout(fin, 60000));
    }
    if (modo !== 'sin cuerpo') completar(t);
    if (modo === 'doble') completar(t);
  });
  if (modo === 'duplicada') test(titulo, completar);
  if (modo === 'hook') after(() => assert.fail('Falló el cierre de la suite'));
  if (modo === 'cierre') after(() => process.exit(0));
  if (modo === 'salida') after(() => { process.exitCode = 1; });
});
