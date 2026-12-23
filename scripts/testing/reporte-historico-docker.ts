import type { TestEvent } from 'node:test/reporters';

const { resolve } = require('node:path') as typeof import('node:path');
const { tap } = require('node:test/reporters') as typeof import('node:test/reporters');

async function* verificarCasos(eventos: AsyncGenerator<TestEvent, void>): AsyncGenerator<TestEvent, void> {
  const aprobadosPorArchivo = new Map(process.argv.slice(1).map(archivo => [resolve(archivo), 0]));
  const pedidos = resolve('tests/pedidos.test.ts');
  let integro = true;
  for await (const evento of eventos) {
    if (evento.type === 'test:pass') {
      const { details, file, skip, todo } = evento.data;
      if (skip || todo) integro = false;
      if (details.type !== 'suite' && file && !skip && !todo) {
        const archivo = resolve(file);
        const aprobados = aprobadosPorArchivo.get(archivo);
        if (aprobados !== undefined) aprobadosPorArchivo.set(archivo, aprobados + 1);
      }
    }
    yield evento;
  }
  if (!integro || aprobadosPorArchivo.get(pedidos) !== 5 || [...aprobadosPorArchivo.values()].includes(0)) {
    console.error('El complemento histórico quedó incompleto o incluyó casos omitidos.');
    process.exitCode = 1;
  }
}

module.exports = async function* reportar(eventos: AsyncGenerator<TestEvent, void>) {
  yield* tap(verificarCasos(eventos));
};
