import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { setTimeout as esperar } from 'node:timers/promises';
import { conectar } from '../../scripts/e2e/bloqueo';
import { datosServidor, sistema } from '../../scripts/e2e/comando';
import { disponible, detener } from '../../scripts/e2e/lanzador';
import { iniciarServidor } from '../../scripts/e2e/servidor';
import { configuracionValida } from '../../scripts/e2e/validacion';
import { reserva } from '../../scripts/e2e/reserva';

const origen = 'http://127.0.0.1:45001';
const plazoMs = 15000;
const cancelacion = new AbortController();
const supervisor = createInterface({ input: process.stdin });
type Conexion = Awaited<ReturnType<typeof conectar>>;
let etapa = 'configuracion';

function exigir(ok: boolean): asserts ok {
  if (!ok) throw new Error();
}

// El supervisor comprueba el Job de Windows antes de conectar y al terminar el hijo.
function confirmar(marca: 'BASE' | 'DRENAJE') {
  return new Promise<void>((resolve, reject) => {
    const limite = setTimeout(() => {
      supervisor.off('line', recibir);
      reject(new Error());
    }, 15000);
    function recibir(linea: string) {
      clearTimeout(limite);
      if (linea === 'OK') resolve();
      else reject(new Error());
    }
    supervisor.once('line', recibir);
    console.log(marca);
  });
}

async function conConexion<T>(accion: (conexion: Conexion, pid: number) => Promise<T>) {
  cancelacion.signal.throwIfAborted();
  const conexion = await conectar(process.env);
  try {
    exigir(await conexion.validar());
    const { pid, lectura } = await conexion.estado();
    exigir(lectura && Number.isInteger(pid) && pid > 0);
    return await accion(conexion, pid);
  } finally {
    await conexion.cerrar();
  }
}

async function soloTitular(conexion: Conexion, pid: number) {
  // El backend puede tardar un instante en desaparecer tras el cierre del socket.
  for (let intento = 0; intento < 30; intento++) {
    const estado = await conexion.estado();
    exigir(estado.pid === pid && estado.lectura);
    if (estado.otras === 0) return;
    await esperar(100);
  }
  throw new Error();
}

async function probarServidor(titular: Conexion, pid: number) {
  etapa = 'arranque';
  const nombreServidor = 'lectura-e2e-' + randomUUID();
  const servidor = iniciarServidor(origen, {
    ...sistema(tmpdir()), ...datosServidor(process.env),
    PGAPPNAME: nombreServidor,
    PGOPTIONS: '-c default_transaction_read_only=on',
  });
  const signal = AbortSignal.any([cancelacion.signal, titular.perdida, servidor.caida]);
  let solicitudes = 0;
  try {
    exigir(servidor.origen === origen);
    const consultar: typeof fetch = async (url, init) => {
      // disponible solo llega aquí tras la confirmación por IPC del PID y puerto.
      const req = new Request(url, init);
      solicitudes++;
      exigir(solicitudes === 1 && req.url === origen + '/graphql' && req.method === 'POST');
      exigir(req.credentials === 'omit' && req.redirect === 'error' &&
        Array.from(req.headers.keys()).join() === 'content-type' &&
        req.headers.get('content-type') === 'application/json');
      exigir(await req.text() === JSON.stringify({ query: 'query { yo { __typename } }' }));
      await titular.verificar();
      // La única sesión adicional debe ser la que verificó el arranque del hijo.
      const estado = await titular.estado(nombreServidor);
      exigir(estado.otras === 1 && estado.servidor === 1);
      signal.throwIfAborted();
      console.log('IPC');
      etapa = 'sonda';
      return servidor.enviar(url, init);
    };
    exigir(await disponible({ consultar, plazoMs }, origen, servidor.listo, signal));
    exigir(solicitudes === 1 && !signal.aborted);
    console.log('YO');
    await titular.verificar();
  } finally {
    try {
      await detener(servidor);
    } catch {
      etapa = 'cierre-servidor';
      throw new Error();
    } finally {
      try { await confirmar('DRENAJE'); } catch {
        etapa = 'descendientes';
        throw new Error();
      }
    }
    try {
      await soloTitular(titular, pid);
      await titular.verificar();
    } catch {
      etapa = 'cierre-servidor';
      throw new Error();
    }
  }
  console.log('CIERRE');
}

async function comprobar() {
  exigir(process.platform === 'win32' && process.argv.length === 3 &&
    process.argv[2] === '--solo-lectura' && !reserva);
  exigir(!Object.keys(process.env).some(k => /^PG/i.test(k)) &&
    configuracionValida({ entorno: process.env, puertoAutorizado: 5432, origen, plazoMs }));
  etapa = 'supervisor';
  await confirmar('BASE');
  etapa = 'identidad';
  await conConexion(async (primera, pid) => {
    exigir((await primera.estado()).otras === 0);
    etapa = 'bloqueo';
    exigir(await primera.bloquear());
    try {
      await primera.verificar();
      console.log('TITULAR');
      etapa = 'exclusion';
      await conConexion(async (segunda, otroPid) => {
        exigir(otroPid !== pid);
        const inicio = performance.now();
        const adquirido = await segunda.bloquear();
        const ms = performance.now() - inicio;
        if (adquirido) {
          await segunda.liberar();
          throw new Error();
        }
        exigir(ms < 1000);
        await primera.verificar();
        console.log('RECHAZO ' + Math.ceil(ms));
      });
      await soloTitular(primera, pid);
      cancelacion.signal.throwIfAborted();
      await primera.verificar();
      await probarServidor(primera, pid);
    } finally {
      try { await primera.liberar(); } catch {
        etapa = 'liberacion';
        throw new Error();
      }
    }

    // La primera sesión sigue viva. La tercera debe poder tomar el bloqueo ahora.
    etapa = 'readquisicion';
    await conConexion(async (tercera, nuevoPid) => {
      exigir(nuevoPid !== pid && await tercera.bloquear());
      try { await tercera.verificar(); } finally { await tercera.liberar(); }
    });
    await soloTitular(primera, pid);
    exigir(!primera.perdida.aborted);
    console.log('READQUISICION');
    etapa = 'desconexion';
  });
  cancelacion.signal.throwIfAborted();
  console.log('FIN');
}

for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(senal, () => cancelacion.abort());
}
supervisor.on('close', () => cancelacion.abort());
void comprobar().catch(() => {
  console.log('FALLO ' + etapa);
  process.exitCode = 1;
}).finally(() => supervisor.close());
