'use strict';

/*
Desde la raíz, con Node oficial 22.22.2 y las dependencias del proyecto.
En una PowerShell temporal, indicar la ruta del ejecutable verificado. Antes de
arrancar Node quitar las precargas heredadas. No usar --env-file ni npm.

  $node = Read-Host 'Ruta de node.exe 22.22.2'
  Remove-Item Env:NODE_OPTIONS,Env:NODE_PATH -ErrorAction SilentlyContinue
  & $node tests/comprobar-aislamiento.cjs
  & $node tests/comprobar-aislamiento.cjs seleccion
  & $node tests/comprobar-aislamiento.cjs completo

Sin argumentos solo se usan dobles. Cada modo protegido repite primero los
experimentos. El supervisor arranca los hijos con lista blanca de entorno,
perfil temporal, secretos efímeros y sin heredar configuración de tsx o dotenv.
Revisar nuevamente el grafo si cambia la carga de configuración o el driver.
El supervisor comprueba el TAP, el PID, las señales y la salida conjuntamente.

Las baterías ordinarias npm test y npm run test:seguridad requieren primero
la base dedicada autorizada por la decisión 56. No precargar este auxiliar en
ellas. La suite instala su bloqueo en su propio proceso mediante el primer
import. Las demás suites mantienen el acceso que les corresponda.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
const suite = 'tests/seguridad-limites-consulta.test.ts';
const auxiliar = 'tests/aislar-pg.cjs';
const precarga = ['--require', './' + auxiliar];
const runner = ['--import', 'tsx', '--test', '--test-concurrency=1', '--test-reporter=tap'];
const modo = process.argv[2];
assert.equal(process.version, 'v22.22.2');
assert(!process.execArgv.length && !process.env.NODE_OPTIONS && !process.env.NODE_PATH);
assert(process.argv.length <= 3 && [undefined, 'seleccion', 'completo'].includes(modo));

// Bajo la raíz para resolver tsx instalado. Ningún archivo temporal entra en tests/*.
const tmp = fs.mkdtempSync(path.join(raiz, '.aislamiento-'));
try {
  const env = {
    NODE_ENV: 'development', TSX_DISABLE_CACHE: '1',
    HOME: tmp, USERPROFILE: tmp, USERNAME: 'prueba', TEMP: tmp, TMP: tmp, TMPDIR: tmp,
    DOTENV_CONFIG_PATH: path.join(tmp, 'sin-entorno'),
    DB_HOST: 'invalido.invalid', DB_PORT: '1', DB_NAME: 'inerte', DB_USER: 'inerte',
    DB_PASSWORD: randomUUID(), SESSION_SECRET: randomUUID(),
    PATH: path.dirname(process.execPath),
  };
  if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot;
  probarDobles(env);
  if (modo) verificarSuite(env);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
}

function ejecutar(env, cwd, args) {
  const r = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 60000 });
  if (r.error) throw r.error;
  assert.equal(r.signal, null);
  const salida = r.stdout + r.stderr;
  const marcas = [...salida.matchAll(/\[pg\] (\w+) pid=(\d+) intentos=(\d+)/g)];
  return { salida, codigo: r.status, marcas };
}

function comprobarSenales(r, fases) {
  assert.deepEqual(r.marcas.map(m => m[1] + ':' + m[3]), fases, r.salida);
  assert.equal(new Set(r.marcas.map(m => m[2])).size, 1, r.salida);
  return r.marcas[0][2];
}

function limpio(r, cantidad) {
  assert.equal(r.codigo, 0, r.salida);
  const pid = comprobarSenales(r, ['instalado:0', 'cierre:0']);
  for (const [clave, valor] of Object.entries({
    tests: cantidad, pass: cantidad, fail: 0, cancelled: 0, skipped: 0, todo: 0,
  })) assert.match(r.salida, new RegExp('^# ' + clave + ' ' + valor + '\\s*$', 'm'));
  return pid;
}

function probarDobles(env) {
  function escribir(nombre, contenido) {
    const ruta = path.join(tmp, nombre);
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, contenido);
  }
  escribir(auxiliar, fs.readFileSync(path.join(raiz, auxiliar)));
  escribir('node_modules/pg-pool/index.js', "module.exports = class Pool { connect(){console.log('DELEGADO')} query(){console.log('DELEGADO')} }");
  escribir('node_modules/pg/index.js', [
    "const Base = require('pg-pool');",
    "class Client { connect(){console.log('DELEGADO')} query(){console.log('DELEGADO')} }",
    "module.exports = { Pool: class BoundPool extends Base {}, Client };",
  ].join('\n'));
  escribir('src/db.ts', "console.log('DB_INERTE'); module.exports = new (require('pg').Pool)()");
  escribir('src/app.ts', "console.log('APP_INERTE'); require('./db.ts'); exports.crearApp = () => {};");
  escribir('tests/otra.test.ts', [
    "import {test} from 'node:test';",
    "test('otra', () => { console.log('LIBRE', process.pid); new (require('pg').Pool)().query() });",
  ].join('\n'));

  // Reproducir el bloque de carga de la suite en el árbol temporal.
  const fuente = fs.readFileSync(path.join(raiz, suite), 'utf8').replaceAll('\r\n', '\n');
  assert(fuente.startsWith("import './aislar-pg.cjs';"));
  const inicio = fuente.indexOf('const verificarAislamiento:');
  const fin = fuente.indexOf('\n\n', inicio);
  assert(inicio > 0 && fin > inicio);
  const carga = fuente.slice(inicio, fin);
  assert(!fuente.slice(0, inicio).includes('../src/app'));
  assert(carga.indexOf('verificarAislamiento();') >= 0 &&
    carga.indexOf('verificarAislamiento();') < carga.indexOf("require('../src/app')"));
  const caso = [
    "import './aislar-pg.cjs';",
    "import {test,after} from 'node:test';",
    carga,
    "test('inerte', () => {});",
  ].join('\n') + '\n';
  function correr(args, codigo = caso) {
    escribir(suite, codigo);
    return ejecutar(env, tmp, args);
  }
  const protegido = [...precarga, ...runner, suite];
  escribir('orden.cjs', "console.log('ANTES_TSX', process.pid)");
  const orden = correr([...precarga, '--import', './orden.cjs', ...runner, suite]);
  const ejecutor = limpio(orden, 1);
  assert.match(orden.salida, new RegExp('\\[pg\\] instalado[^]*ANTES_TSX ' + ejecutor + '[^]*APP_INERTE'));
  assert.doesNotMatch(orden.salida, /DELEGADO/);
  console.log('OK precarga anterior a tsx y app', ejecutor);
  for (const pre of [true, false]) {
    const r = correr([...(pre ? precarga : []), ...runner, suite, 'tests/otra.test.ts']);
    const pid = limpio(r, 2);
    const otro = r.salida.match(/LIBRE (\d+)/)?.[1];
    assert(otro && otro !== pid);
    assert.equal(r.salida.match(/DELEGADO/g)?.length, 1);
    assert.match(r.salida, /\[pg\] instalado[^]*APP_INERTE[^]*DB_INERTE[^]*\[pg\] cierre/);
    console.log('OK precarga=%s protegido=%s libre=%s', pre, pid, otro);
  }

  for (const clase of ['Pool', 'Client', 'Propietario']) {
    for (const metodo of ['connect', 'query']) {
      const receptor = clase === 'Propietario'
        ? "Object.getPrototypeOf(require('pg').Pool.prototype)"
        : "new (require('pg')." + clase + ')()';
      const intento = "() => { try { " + receptor + '.' + metodo +
        "() } catch { console.log('CAPTURADO') } }";
      for (const fase of ['import', 'after', 'exit']) {
        const accion = fase === 'import' ? '(' + intento + ')()'
          : fase === 'after' ? 'after(' + intento + ')' : "process.on('exit'," + intento + ')';
        const r = correr(protegido, caso + accion);
        assert.equal(r.codigo, 1, r.salida);
        assert.match(r.salida, /CAPTURADO/);
        assert.doesNotMatch(r.salida, /DELEGADO/);
        const pid = comprobarSenales(r, fase === 'exit'
          ? ['instalado:0', 'cierre:0', 'bloqueado:1']
          : ['instalado:0', 'bloqueado:1', 'fallo:1']);
        console.log('OK rechazo', clase, metodo, fase, pid, 'salida', r.codigo);
      }
    }
  }

  function rechazo(nombre, r, motivo) {
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, motivo);
    assert.doesNotMatch(r.salida, /DELEGADO|APP_INERTE|DB_INERTE|\[pg\]/);
    console.log('OK rechazo', nombre);
  }
  for (const modulo of ['pg', 'pg-pool']) {
    rechazo('tardío ' + modulo, correr([...runner, suite],
      "require('" + modulo + "'); require('./aislar-pg.cjs');"), /Aislamiento tard/);
  }
  escribir('envoltorio.cjs', "require('./" + suite + "')");
  const motivo = /proceso independiente de node:test/;
  rechazo('directo', correr(['--import', 'tsx', suite]), motivo);
  for (const pre of [true, false]) {
    rechazo('envoltorio precarga=' + pre,
      correr([...(pre ? precarga : []), '--import', 'tsx', 'envoltorio.cjs']), motivo);
  }
  escribir('worker.cjs', "const { Worker } = require('node:worker_threads'); new Worker(\"require('./tests/aislar-pg.cjs')()\", {eval:true})");
  rechazo('worker', correr([...precarga, 'worker.cjs']), motivo);
}

function verificarSuite(env) {
  const seleccion = modo === 'seleccion';
  const filtro = seleccion ? ['--test-name-pattern=CA-(10|11|1[6-9]|20):'] : [];
  const r = ejecutar(env, raiz, [...precarga, ...runner, ...filtro, suite]);
  console.log(r.salida);
  const pid = limpio(r, seleccion ? 12 : 26);
  assert.match(r.salida, /^# suites 1\s*$/m);
  const criterios = [...r.salida.matchAll(/^\s*ok \d+ - CA-(\d+):/gm)].map(m => Number(m[1]));
  const esperados = [10, 11, 16, 16, 16, 16, 17, 18, 19, 19, 19, 20];
  assert.deepEqual(criterios, seleccion ? esperados : [1,2,3,4,5,6,7,8,9,...esperados,12,13,14,15]);
  console.log('OK suite protegida', modo, pid, 'salida', r.codigo);
}
