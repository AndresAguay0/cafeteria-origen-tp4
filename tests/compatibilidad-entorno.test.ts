import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { seleccionar, verificarEntrada, verificarDestino, comprobarDireccion, esperarResultado } from './entorno-seguridad';

const limites = join(__dirname, 'seguridad-limites-consulta.test.ts');
const titulo = 'CA-13: agregar introspección no evita los límites';

test('servidor CA-29, CA-31 y límites CA-21, CA-23: selección exacta, sin reentrada', () => {
  assert.equal(seleccionar(limites, titulo).titulo, titulo);
  for (const valor of [undefined, '', 'CA-13', titulo + '|' + titulo, [titulo], [titulo, titulo]]) {
    assert.throws(() => seleccionar(limites, valor));
  }
  assert.throws(() => seleccionar(join(__dirname, 'seguridad-graphql.test.ts'), titulo));
  assert.throws(() => verificarEntrada(limites, { NODE_ENV: 'test', ESCENARIO_GRAPHQL: titulo }));
  assert.throws(() => verificarEntrada(limites, { NODE_ENV: 'development', ESCENARIO_GRAPHQL: '' }));
});

test('servidor CA-32: bloquea configuración incompleta o ajena antes de cargar la app', async () => {
  const app = require.resolve('../src/app');
  const db = require.resolve('../src/db');
  assert(!require.cache[app] && !require.cache[db]);
  const base = { NODE_ENV: 'development', DB_NAME: 'origen_test', DB_USER: 'origen_test_app',
    DB_HOST: 'db-test', DB_PORT: '5432' };
  await assert.rejects(verificarDestino({ ...base, DB_USER: 'otro' }), /Base o rol/);
  await assert.rejects(verificarDestino({ ...base, DB_NAME: 'otra' }), /Base o rol/);
  await assert.rejects(verificarDestino({ ...base, PGHOST: 'externo' }), /no acreditada/);
  await assert.rejects(verificarDestino(base), /Faltan secretos/);
  await assert.rejects(verificarDestino({ ...base, DB_HOST: 'db' }), /Destino Docker/);
  await assert.rejects(verificarDestino({ ...base, DB_PORT: '5433' }), /Destino Docker/);
  for (const DB_PORT of [undefined, '', '0', '65536', '5432x']) {
    await assert.rejects(verificarDestino({ ...base, DB_HOST: '127.0.0.1', DB_PORT }), /Puerto local/);
  }
  const ip = '192.0.2.1';
  const delegado = { ...base, ESCENARIO_GRAPHQL: titulo, DIRECCION_DELEGADA: ip };
  assert.equal(comprobarDireccion(delegado, [ip]), ip);
  assert.throws(() => comprobarDireccion(delegado, [ip, ip]), /ambiguo/);
  assert.throws(() => comprobarDireccion(delegado, ['127.0.0.1']), /Docker/);
  assert.throws(() => comprobarDireccion(delegado, ['192.0.2.2']), /Cambió/);
  assert.throws(() => comprobarDireccion({ ...delegado, DIRECCION_DELEGADA: undefined }, [ip]), /Cambió/);
  await assert.rejects(verificarDestino({ NODE_ENV: 'test' }));
  assert(!require.cache[app] && !require.cache[db]);
});

const hoja = 'Hoja (1)';
function ejecutar(modo: string, signal: AbortSignal, marca = '', plazo = 30000) {
  const env: NodeJS.ProcessEnv = { NODE_ENV: 'development', CASO: modo, MARCA: marca, TSX_DISABLE_CACHE: '1' };
  for (const k of ['SystemRoot', 'TEMP', 'TMP', 'USERNAME', 'USERPROFILE']) {
    if (process.env[k]) env[k] = process.env[k];
  }
  const worker = new Worker(require.resolve('./ejecutar-desarrollo.cjs'), {
    env, execArgv: [],
    workerData: { archivo: require.resolve('./casos-delegacion.cjs'), suite: 'Control', titulo: hoja },
  });
  return esperarResultado(worker, hoja, signal, plazo);
}

test('servidor CA-31 y límites CA-23: solo vale una hoja completa y exitosa', async t => {
  const modo = process.env.NODE_ENV;
  const dir = mkdtempSync(join(tmpdir(), 'graphql-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  await ejecutar('control', t.signal);
  // En Windows SIGTERM propio termina con código 1 y señal nula. La marca
  // del fixture distingue ese camino de un fallo previo al inicio de la hoja.
  const interrupcion = 'interrupción antes del resultado';
  const rechazos = {
    ausente: 'sin coincidencias', 'sin cuerpo': 'confirmación ausente', skip: 'omitida',
    todo: 'pendiente', doble: 'confirmación duplicada', duplicada: 'duplicación',
    otra: 'otra hoja', arranque: interrupcion, aserción: 'prueba', hook: 'hook',
    señal: process.platform === 'win32' ? interrupcion : 'señal', cierre: 'cierre', salida: 'salida',
  };
  for (const [caso, causa] of Object.entries(rechazos)) {
    const marca = join(dir, caso);
    await assert.rejects(ejecutar(caso, t.signal, marca), { message: 'Falló el escenario por ' + causa }, caso);
    if (caso === 'arranque' || caso === 'señal') assert.equal(readFileSync(marca, 'utf8'), caso);
    assert.equal(process.env.NODE_ENV, modo);
  }
});

test('servidor CA-31 y límites CA-23: cancelación y plazo esperan el cierre del proceso', async () => {
  const modo = process.env.NODE_ENV;
  const dir = mkdtempSync(join(tmpdir(), 'graphql-'));
  try {
    for (const causa of ['AbortError', 'TimeoutError']) {
      const marca = join(dir, causa);
      const control = new AbortController();
      const inicio = performance.now();
      const resultado = assert.rejects(ejecutar('espera', control.signal, marca, 4000), { name: causa });
      for (let i = 0; i < 150 && !existsSync(marca); i++) await esperar(20);
      assert(existsSync(marca), 'El proceso no inició la espera');
      const pid = Number(readFileSync(marca, 'utf8'));
      assert(Number.isSafeInteger(pid) && pid > 0 && process.kill(pid, 0));
      const activo = performance.now();
      if (causa === 'AbortError') control.abort();
      await resultado;
      const fin = performance.now();
      if (causa === 'TimeoutError') assert(fin - inicio >= 3900 && fin - inicio < 7500);
      else assert(fin - activo < 3500);
      assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
      assert.equal(process.env.NODE_ENV, modo);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
