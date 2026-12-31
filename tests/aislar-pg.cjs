'use strict';

const assert = require('node:assert/strict');
const { writeSync } = require('node:fs');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { isMainThread } = require('node:worker_threads');

const archivo = resolve(__dirname, 'seguridad-limites-consulta.test.ts');
const objetivo = isMainThread && process.argv[1] && resolve(process.argv[1]) === archivo;

// Una precarga ajena puede dejar este módulo en caché antes de entrar en la suite.
// En ese caso la llamada explícita de la suite debe fallar, incluso en un worker.
module.exports = function sinAislamiento() {
  throw new Error('La suite necesita un proceso independiente de node:test');
};

// La precarga también llega al supervisor y a los workers del cargador.
if (objetivo && process.env.NODE_TEST_CONTEXT === 'child-v8') {
  module.exports = instalar();
}

function instalar() {
  const db = resolve(__dirname, '../src/db.ts');
  const desdeDb = createRequire(db);
  const ruta = desdeDb.resolve('pg');
  assert(!process.env.NODE_PG_FORCE_NATIVE);
  assert(!Object.keys(require.cache).some(nombre => /[\\/]pg[\\/]lib[\\/]/.test(nombre)),
    'Aislamiento tardío del controlador');
  for (const nombre of [db, resolve(__dirname, '../src/app.ts'), ruta, desdeDb.resolve('pg-pool')]) {
    assert(!require.cache[nombre], 'Aislamiento tardío: ' + nombre);
  }

  const pg = desdeDb('pg');
  const { Pool, Client } = pg;
  const controles = [];
  const instalados = new Set();
  let intentos = 0;
  function informar(fase) {
    writeSync(2, '[pg] ' + fase + ' pid=' + process.pid + ' intentos=' + intentos + '\n');
  }

  for (const Clase of [Pool, Client]) {
    for (const metodo of ['connect', 'query']) {
      const impedir = () => {
        intentos++;
        process.exitCode = 1;
        informar('bloqueado');
        throw new Error('Acceso a PostgreSQL prohibido');
      };
      // BoundPool hereda de pg-pool. Sellar también el prototipo propietario.
      let base = Clase.prototype;
      while (!Object.hasOwn(base, metodo)) base = Object.getPrototypeOf(base);
      assert.equal(typeof base[metodo], 'function');
      const bloquear = instalados.has(base[metodo]) ? base[metodo] : impedir;
      instalados.add(bloquear);
      for (const proto of new Set([base, Clase.prototype])) {
        const descriptor = { value: bloquear, writable: false, configurable: false, enumerable: false };
        Object.defineProperty(proto, metodo, descriptor);
        controles.push(() => assert.deepEqual(Object.getOwnPropertyDescriptor(proto, metodo), descriptor));
      }
    }
  }

  function verificar() {
    assert(isMainThread && process.env.NODE_TEST_CONTEXT === 'child-v8' &&
      process.argv[1] && resolve(process.argv[1]) === archivo, 'Proceso de prueba inesperado');
    assert.equal(desdeDb('pg'), pg);
    assert.equal(pg.Pool, Pool);
    assert.equal(pg.Client, Client);
    for (const comprobar of controles) comprobar();
    assert.equal(intentos, 0);
  }

  process.on('exit', () => {
    try {
      verificar();
      informar('cierre');
    } catch {
      process.exitCode = 1;
      informar('fallo');
    }
  });
  verificar();
  const { before, afterEach, after } = require('node:test');
  before(verificar);
  afterEach(verificar);
  after(verificar);
  informar('instalado');
  return verificar;
}
