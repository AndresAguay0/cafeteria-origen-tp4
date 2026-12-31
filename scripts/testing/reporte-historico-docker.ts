import type { TestEvent } from 'node:test/reporters';

const { resolve } = require('node:path') as typeof import('node:path');
const { tap } = require('node:test/reporters') as typeof import('node:test/reporters');

async function* verificarCasos(eventos: AsyncGenerator<TestEvent, void>): AsyncGenerator<TestEvent, void> {
  const seleccion = process.argv.slice(1).map(archivo => resolve(archivo));
  const aprobadosPorArchivo = new Map(seleccion.map(archivo => [archivo, 0]));
  const seguridad = seleccion[0] === resolve('tests/seguridad.test.ts');
  const inventario: readonly string[] = seguridad ? require('./inventario-seguridad-aprobado.json') : [];
  const exclusiones: Readonly<Record<string, readonly string[]>> = seguridad ? require('./exclusiones-seguridad-aprobadas.json') : {};
  const omisiones = new Set(Object.entries(exclusiones).flatMap(([archivo, titulos]) =>
    titulos.map(titulo => JSON.stringify([resolve(archivo), titulo]))));
  const [archivoConConteoFijo, cantidad] = seguridad
    ? [resolve('tests/seguridad-graphql.test.ts'), 25] : [resolve('tests/pedidos.test.ts'), 5];
  const casosConConteoFijo = new Set<string>();
  let integro = aprobadosPorArchivo.size === seleccion.length && (!seguridad || seleccion.length === inventario.length &&
    inventario.every((archivo, indice) => seleccion[indice] === resolve(archivo)));
  for await (const evento of eventos) {
    if (evento.type === 'test:pass') {
      const { details, file, name, skip, todo } = evento.data;
      const trasladado = file && omisiones.has(JSON.stringify([resolve(file), name]));
      if (todo || (skip ? !trasladado : trasladado)) integro = false;
      if (details.type !== 'suite' && file && !skip && !todo) {
        const archivo = resolve(file);
        if (archivo === archivoConConteoFijo) {
          // Un título repetido no acredita otro caso del inventario de este archivo.
          if (casosConConteoFijo.has(name)) integro = false;
          casosConConteoFijo.add(name);
        }
        const aprobados = aprobadosPorArchivo.get(archivo);
        if (aprobados !== undefined) aprobadosPorArchivo.set(archivo, aprobados + 1);
      }
    }
    yield evento;
  }
  if (!integro || casosConConteoFijo.size !== cantidad ||
      [...aprobadosPorArchivo.values()].includes(0)) {
    console.error('El complemento histórico quedó incompleto o incluyó casos omitidos.');
    process.exitCode = 1;
  }
}

module.exports = async function* reportar(eventos: AsyncGenerator<TestEvent, void>) {
  yield* tap(verificarCasos(eventos));
};
