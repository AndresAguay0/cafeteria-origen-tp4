const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { createContext, runInContext } = require('node:vm');
const { format } = require('node:util');

const raiz = path.resolve(__dirname, '../..');
const archivo = nombre => readFileSync(path.join(raiz, nombre), 'utf8');
const comando = JSON.parse(archivo('package.json')).scripts['test:e2e'];
const marca = () => randomBytes(32).toString('hex');
const datos = {
  NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '55432', DB_NAME: 'origen_test',
  DB_USER: 'origen_test_app', PORT: '45001', TEST_RESET_TOKEN: marca(),
  DB_PASSWORD: marca(), SESSION_SECRET: marca(), TEST_CLIENT_PASSWORD: marca(),
  TEST_BARISTA_PASSWORD: marca(),
};
const reservaSimulada = { puerto: 55432, archivos: ['inexistente.e2e.ts'] };
const codigo = new Map();

// El proceso, el disco de la aplicación y los adaptadores externos son virtuales.
// Compilar la entrada indicada por npm y sus dependencias locales sin arrancar tsx.
async function probar(env, etapa, reserva, args = []) {
  assert.equal(comando, 'node --import tsx scripts/e2e/comando.ts');
  const entrada = comando.split(' ').at(-1);
  const intentos = [];
  const mensajes = [];
  const bloquear = nombre => () => { intentos.push(nombre); throw new Error('Acceso prohibido'); };
  const archivoEnv = Object.entries(datos).map(([k, v]) => k + '=' + v).join('\n');
  const disco = {
    readFileSync(ruta) {
      intentos.push('lectura');
      if (path.basename(ruta) === '.env') return archivoEnv;
      throw new Error();
    },
    mkdtempSync: () => '/virtual/propio',
    lstatSync: ruta => ruta === '/virtual/propio' ? { ino: 1n, dev: 1n, isDirectory: () => true } : undefined,
    rmSync: ruta => { if (ruta !== '/virtual/propio') bloquear('limpieza')(); },
  };
  const proceso = {
    env: { ...env }, argv: ['node', entrada, ...args], on() {},
    loadEnvFile: bloquear('loadEnvFile'), exitCode: -1,
  };
  const contexto = createContext({
    process: proceso, AbortController, AbortSignal, Buffer, fetch: bloquear('fetch'),
    console: { error: (...valores) => mensajes.push(format(...valores)) },
  });
  const modulos = new Map();
  const permitidos = new Map([
    ['node:fs', disco], ['node:os', { tmpdir: () => '/virtual' }], ['node:path', path],
    ['node:child_process', { spawn: bloquear('spawn'), fork: bloquear('fork') }],
    ['node:crypto', require('node:crypto')], ['graphql', require('graphql')], ['zod', require('zod')],
  ]);
  function cargar(nombre) {
    if (nombre === 'scripts/e2e/reserva.ts' && reserva) return { reserva };
    if (!/^(scripts\/e2e\/(comando|reserva|validacion|lanzador|controlador|playwright)|src\/testing\/(arranque|aislamiento))\.ts$/.test(nombre)) {
      return bloquear(nombre)();
    }
    if (modulos.has(nombre)) return modulos.get(nombre).exports;
    const modulo = { exports: {} };
    modulos.set(nombre, modulo);
    function importar(id) {
      if (permitidos.has(id)) return permitidos.get(id);
      if (!id.startsWith('.')) return bloquear(id)();
      return cargar(path.posix.join(path.posix.dirname(nombre), id + '.ts'));
    }
    importar.main = modulos.get(entrada);
    if (!codigo.has(nombre)) codigo.set(nombre, ts.transpileModule(archivo(nombre), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText);
    runInContext('(function(require,module,exports,__dirname){' + codigo.get(nombre) + '\n})',
      contexto, { filename: nombre })(importar, modulo, modulo.exports, path.dirname(nombre));
    return modulo.exports;
  }
  cargar(entrada);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(intentos, []);
  assert.equal(proceso.exitCode, 1);
  assert.ok(JSON.stringify(proceso.env) === JSON.stringify(env));
  assert.ok(mensajes.length === 1 && mensajes[0] === 'E2E falló en ' + etapa + '.');
}

test('CA-2 CA-9: la entrada no completa el entorno desde .env', () => probar({}, 'configuracion'));
test('CA-1: sin reserva aprobada no carga los adaptadores', () => probar(datos, 'reserva'));
for (const [clave, valor] of [
  ['NODE_ENV', 'development'], ['DB_NAME', 'origen'], ['DB_HOST', 'db-test'],
  ['DB_USER', 'postgres'], ['DB_PORT', '5432'], ['PORT', '0'], ['PGOPTIONS', marca()],
  ['TEST_RESET_TOKEN', ''], ['SESSION_SECRET', datos.TEST_RESET_TOKEN],
  ['TEST_BARISTA_PASSWORD', ''], ['TEST_CLIENT_PASSWORD', ''], ['DB_PASSWORD', ''],
]) {
  test('CA-2: rechazo previo a efectos para ' + clave, () =>
    probar({ ...datos, [clave]: valor }, 'configuracion', reservaSimulada));
}
test('CA-1: sin selección no se inicia Playwright', () =>
  probar(datos, 'seleccion', { ...reservaSimulada, archivos: [] }));
test('CA-1: un archivo ausente impide la conexión', () => probar(datos, 'seleccion', reservaSimulada));
test('CA-1: no se puede ampliar la selección por argumentos', () =>
  probar(datos, 'seleccion', reservaSimulada, ['--config', 'otro']));
