import assert from 'node:assert/strict';
import { lookup } from 'node:dns/promises';
import { isIPv4 } from 'node:net';
import { join, resolve } from 'node:path';
import type { TestContext } from 'node:test';
import { Worker } from 'node:worker_threads';
import { validarEntornoTesting } from '../src/testing/arranque';

const servidor = join(__dirname, 'seguridad-graphql.test.ts');
const limites = join(__dirname, 'seguridad-limites-consulta.test.ts');
export const erroresEnDesarrollo: readonly string[] = [
  'CA-17: un error de validación no sugiere nombres del esquema',
  'CA-12: ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos',
  'CA-22: devuelve solo el mensaje fijo y el código permitido',
];
const introspeccion = [
  'CA-12: la consulta estándar de introspección pasa los dos límites',
  'CA-13: agregar introspección no evita los límites',
];

export function seleccionar(archivo: string, titulo: unknown) {
  const casos = archivo === servidor ? erroresEnDesarrollo : archivo === limites ? introspeccion : [];
  assert(typeof titulo === 'string' && casos.includes(titulo), 'Selección de seguridad inválida');
  const suite = archivo === servidor ? 'Seguridad · GraphQL' : 'Seguridad · Límites de consulta';
  return { archivo, suite, titulo };
}

export function verificarEntrada(archivo: string, env = process.env) {
  assert(env.NODE_ENV === 'test' || env.NODE_ENV === 'development', 'Entorno inesperado');
  if (env.ESCENARIO_GRAPHQL !== undefined) {
    seleccionar(archivo, env.ESCENARIO_GRAPHQL);
    assert(env.NODE_ENV === 'development' && env.NODE_TEST_CONTEXT === 'child-v8' &&
      resolve(process.argv[1]) === archivo, 'Delegación inválida');
  }
}

const clavesServidor = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'SESSION_SECRET'];
let destino: NodeJS.ProcessEnv | undefined;

// CA-5, la red exclusiva y los privilegios los acredita E antes de la entrada
// directa. Esta comparación detecta cambios dentro de esa misma ejecución.
export function comprobarDireccion(env: NodeJS.ProcessEnv, direcciones: string[]) {
  const [ip] = direcciones;
  assert(direcciones.length === 1 && isIPv4(ip), 'Destino ambiguo');
  if (env.DB_HOST === 'db-test') {
    assert(!/^(0|127)\./.test(ip), 'Dirección Docker inválida');
  } else {
    assert(ip === '127.0.0.1', 'Dirección local inválida');
  }
  if (env.ESCENARIO_GRAPHQL !== undefined) {
    assert(env.DIRECCION_DELEGADA === ip, 'Cambió el destino delegado');
  }
  return ip;
}

export async function verificarDestino(env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV === 'test') validarEntornoTesting(env);
  const { DB_HOST, DB_PORT } = env;
  assert(env.DB_NAME === 'origen_test' && env.DB_USER === 'origen_test_app', 'Base o rol incorrectos');
  if (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test' ||
      Object.keys(env).some(k => /^(PG|NODE_PG|DATABASE_URL|NODE_PATH|DOTENV_CONFIG|TSX_TSCONFIG_PATH)/i.test(k)) ||
      env.NODE_OPTIONS || process.execArgv.some((a, i, args) =>
        /^(--require|-r|--env-file|--(experimental-)?loader|--import=)/.test(a) ||
        (a === '--import' && args[i + 1] !== 'tsx')) ||
      Object.keys(require.cache).some(k => /[\\/](src[\\/](app|config|db)\.ts$|pg(-pool)?[\\/])/.test(k))) {
    throw new Error('Configuración de seguridad no acreditada');
  }
  if (DB_HOST === '127.0.0.1') {
    assert(DB_PORT && /^[1-9]\d{0,4}$/.test(DB_PORT) &&
      Number(DB_PORT) <= 65535, 'Puerto local sin acreditar');
  } else {
    assert(DB_HOST === 'db-test' && DB_PORT === '5432', 'Destino Docker sin acreditar');
  }
  assert(env.DB_PASSWORD?.trim() && env.SESSION_SECRET?.trim(), 'Faltan secretos de testing');
  const ips = DB_HOST === '127.0.0.1' ? [DB_HOST] :
    (await lookup(DB_HOST, { all: true })).map(d => d.address);
  return comprobarDireccion(env, ips);
}

export async function conservarDestino() {
  const entrada = Object.fromEntries(clavesServidor.map(k => [k, process.env[k]]));
  const modo = process.env.NODE_ENV;
  const ip = await verificarDestino(process.env);
  assert(modo === process.env.NODE_ENV && clavesServidor.every(k => entrada[k] === process.env[k]),
    'Cambió el destino de testing');
  destino = { ...entrada, NODE_ENV: modo, DIRECCION_DELEGADA: ip };
}

export function destinoConservado() {
  assert(destino && destino.NODE_ENV === process.env.NODE_ENV &&
    clavesServidor.every(k => destino?.[k] === process.env[k]), 'Destino de testing no conservado');
  return destino.DIRECCION_DELEGADA;
}

function entornoHijo(archivo: string, titulo: string) {
  const env: NodeJS.ProcessEnv = { NODE_ENV: 'development', ESCENARIO_GRAPHQL: titulo, TSX_DISABLE_CACHE: '1' };
  const claves = ['SystemRoot', 'TEMP', 'TMP', 'USERNAME', 'USERPROFILE'];
  if (archivo === servidor) {
    env.DIRECCION_DELEGADA = destinoConservado();
    claves.push(...clavesServidor);
  }
  for (const clave of claves) {
    if (process.env[clave] !== undefined) env[clave] = process.env[clave];
  }
  return env;
}

async function delegar(archivo: string, titulo: string, signal: AbortSignal) {
  const pedido = seleccionar(archivo, titulo);
  assert(process.env.NODE_ENV === 'test' && process.env.ESCENARIO_GRAPHQL === undefined,
    'No se permite volver a delegar');
  signal.throwIfAborted();
  const worker = new Worker(require.resolve('./ejecutar-desarrollo.cjs'), {
    env: entornoHijo(archivo, titulo), execArgv: [], workerData: pedido,
  });
  await esperarResultado(worker, titulo, signal);
}

export async function esperarResultado(worker: Worker, titulo: string, signal: AbortSignal, plazo = 30000) {
  const cancelar = AbortSignal.any([signal, AbortSignal.timeout(plazo)]);
  let limite: NodeJS.Timeout | undefined;
  let detener: () => void;
  const recibidos: { titulo: string; fallo: string | null }[] = [];
  let fallo = false;
  const salida = new Promise<number>((fin, rechazar) => {
    worker.on('message', resultado => recibidos.push(resultado));
    worker.once('error', () => { fallo = true; });
    worker.once('exit', fin);
    detener = () => {
      worker.postMessage('cancelar');
      limite = setTimeout(() => {
        void worker.terminate();
        rechazar(new Error('No se pudo confirmar el cierre del proceso delegado'));
      }, 3000);
    };
    cancelar.addEventListener('abort', detener, { once: true });
    if (cancelar.aborted) detener();
  });
  try {
    const codigo = await salida;
    assert(!fallo && codigo === 0 && recibidos.length === 1 && recibidos[0]?.titulo === titulo,
      'Resultado de desarrollo ausente o inválido');
    cancelar.throwIfAborted();
    if (recibidos[0].fallo !== null) throw new Error('Falló el escenario por ' + recibidos[0].fallo);
  } finally {
    clearTimeout(limite);
    cancelar.removeEventListener('abort', detener!);
  }
}

export function enDesarrollo(archivo: string, cuerpo: () => Promise<void>) {
  return async (t: TestContext) => {
    const { suite } = seleccionar(archivo, t.name);
    assert.equal(t.fullName, suite + ' > ' + t.name);
    const modo = process.env.NODE_ENV;
    try {
      if (modo === 'test') {
        await delegar(archivo, t.name, t.signal);
        t.diagnostic('Delegación verificada en development para ' + t.name);
      } else {
        assert.equal(modo, 'development');
        const seleccionado = process.env.ESCENARIO_GRAPHQL;
        assert(seleccionado === undefined || seleccionado === t.name);
        await cuerpo();
        t.diagnostic('development ' + t.name);
      }
    } finally {
      assert.equal(process.env.NODE_ENV, modo);
    }
  };
}
