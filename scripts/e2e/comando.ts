import { lstatSync, mkdirSync, mkdtempSync, rmdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validarEntornoTesting } from '../../src/testing/arranque';
import type { Resultado } from './contratos';
import { FinNoConfirmado, lanzar } from './lanzador';
import { reserva } from './reserva';
import { configuracionValida } from './validacion';

function temporal() {
  const ruta = mkdtempSync(join(tmpdir(), 'origen-e2e-'));
  const identidad = lstatSync(ruta, { bigint: true });
  return {
    ruta,
    async cerrar() {
      const actual = lstatSync(ruta, { bigint: true });
      if (!actual.isDirectory() || actual.ino !== identidad.ino || actual.dev !== identidad.dev) throw new Error();
      rmSync(ruta, { recursive: true, maxRetries: 3 });
    },
  };
}

// Exclusión local adicional si muere el controlador y PostgreSQL suelta la sesión.
// Una ejecución posterior nunca borra la marca que encontró al arrancar.
function reservarEjecucion() {
  const ruta = resolve(__dirname, '../../.e2e-en-curso');
  mkdirSync(ruta);
  const propia = lstatSync(ruta, { bigint: true });
  return () => {
    const actual = lstatSync(ruta, { bigint: true });
    if (!actual.isDirectory() || actual.ino !== propia.ino || actual.dev !== propia.dev) throw new Error();
    rmdirSync(ruta);
  };
}

export function sistema(ruta: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { TEMP: ruta, TMP: ruta, TMPDIR: ruta, NODE_ENV: 'test' };
  for (const clave of ['SystemRoot', 'PATH', 'ComSpec', 'PATHEXT', 'USERPROFILE', 'LOCALAPPDATA', 'HOME']) {
    if (process.env[clave]) env[clave] = process.env[clave];
  }
  return env;
}

export function datosServidor(env: NodeJS.ProcessEnv) {
  const datos: NodeJS.ProcessEnv = {};
  for (const clave of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'SESSION_SECRET',
    'TEST_RESET_TOKEN', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) datos[clave] = env[clave];
  return datos;
}

export async function ejecutar(args: string[], signal: AbortSignal): Promise<Resultado> {
  const env = process.env;
  const entornoServidor: NodeJS.ProcessEnv = { ...datosServidor(env), NODE_ENV: env.NODE_ENV };
  try { validarEntornoTesting(entornoServidor); } catch { return { salida: 1, etapa: 'configuracion' }; }
  if (!reserva) return { salida: 1, etapa: 'reserva' };
  const autorizados = reserva.archivos;
  const seleccion = args.length ? args : autorizados;
  if (!seleccion.length || new Set(seleccion).size !== seleccion.length ||
      seleccion.some(nombre => !autorizados.includes(nombre) || !/^[a-z0-9-]+\.e2e\.ts$/.test(nombre))) {
    return { salida: 1, etapa: 'seleccion' };
  }
  const origen = 'http://127.0.0.1:' + (env.PORT ?? '');
  const configuracion = {
    entorno: entornoServidor,
    puertoAutorizado: reserva.puerto, origen, plazoMs: 15000,
  };
  if (!configuracionValida(configuracion) || Number(env.PORT) === configuracion.puertoAutorizado ||
      Object.keys(env).some(k => /^PG/i.test(k))) return { salida: 1, etapa: 'configuracion' };

  signal.throwIfAborted();
  const base = resolve(__dirname, '../../tests/e2e');
  if (!lstatSync(base, { throwIfNoEntry: false })?.isDirectory() ||
      !seleccion.every(archivo => lstatSync(join(base, archivo), { throwIfNoEntry: false })?.isFile())) {
    return { salida: 1, etapa: 'seleccion' };
  }
  let levantarMarca: () => void;
  try { levantarMarca = reservarEjecucion(); } catch {
    return { salida: 1, bloqueoOperativo: true, etapa: 'bloqueo operativo local (.e2e-en-curso)' };
  }
  let resultado: Resultado = { salida: 1, etapa: 'seleccion' };
  let salida: ReturnType<typeof temporal> | undefined;
  try {
    const directorio = temporal();
    salida = directorio;
    const entorno = sistema(directorio.ruta);
    const { abrirNavegador, ejecutarPlaywright } = await import('./playwright');
    for (const archivo of seleccion) {
      await ejecutarPlaywright(archivo, origen, entorno, signal);
    }
    const { conectar } = await import('./bloqueo');
    const { iniciarServidor } = await import('./servidor');
    let bloqueo: Awaited<ReturnType<typeof conectar>>;
    let servidor: ReturnType<typeof iniciarServidor>;
    let navegador: Awaited<ReturnType<typeof abrirNavegador>>;
    const casos = seleccion.map(archivo => ({
      origen,
      async contexto() { return temporal(); },
      async recorrer(contexto: ReturnType<typeof temporal>, activa: AbortSignal) {
        const trabajador = sistema(contexto.ruta);
        if (archivo === 'barra.e2e.ts') {
          trabajador.TEST_BARISTA_PASSWORD = configuracion.entorno.TEST_BARISTA_PASSWORD;
        }
        await ejecutarPlaywright(archivo, origen, trabajador, activa, navegador.servidor);
      },
    }));
    resultado = await lanzar({
      ...configuracion, signal, casos,
      async conectar() {
        bloqueo = await conectar(configuracion.entorno);
        return bloqueo;
      },
      async iniciar() {
        servidor = iniciarServidor(origen, { ...entorno, ...datosServidor(configuracion.entorno) });
        return servidor;
      },
      consultar: (url, init) => servidor.enviar(url, init),
      async enviar(url, init) {
        await bloqueo.verificar();
        return servidor.enviar(url, init);
      },
      async navegador() {
        navegador = await abrirNavegador(entorno, directorio.ruta);
        return navegador;
      },
    });
  } catch (error) {
    const etapa = signal.aborted ? 'interrupcion' : 'seleccion';
    resultado = error instanceof FinNoConfirmado
      ? { salida: 1, bloqueoOperativo: true, etapa: etapa + ' + cierre sin confirmar (listado) + bloqueo operativo' }
      : { salida: 1, etapa };
  }
  if (resultado.bloqueoOperativo) return resultado;
  try { await salida?.cerrar(); levantarMarca(); } catch {
    return { ...resultado, salida: 1, bloqueoOperativo: true,
      etapa: [resultado.etapa, 'fallo de cierre (salida) + bloqueo operativo local'].filter(Boolean).join(' + ') };
  }
  return resultado;
}

if (require.main === module) {
  const cancelacion = new AbortController();
  const cancelar = () => cancelacion.abort();
  for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(senal, cancelar);
  void ejecutar(process.argv.slice(2), cancelacion.signal).then(resultado => {
    process.exitCode = resultado.salida;
    if (resultado.salida !== 0) {
      console.error('E2E falló en %s%s.', resultado.etapa,
        resultado.codigo ? ' (' + resultado.codigo + ')' : '');
    }
  }).catch(() => {
    console.error('No se pudo completar la ejecución E2E.');
    process.exitCode = 1;
  });
}
