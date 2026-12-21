import { fork, type ChildProcess } from 'node:child_process';
import { request } from 'node:http';
import { connect, type Socket } from 'node:net';
import { join } from 'node:path';
import { z } from 'zod';

const escucha = z.object({ listo: z.literal(true), pid: z.number(), puerto: z.number() });
const conexion = z.object({ conexion: z.number() });

// Un POST por socket. Ni redirecciones ni reconexiones automáticas hacia otro listener.
function conectarPropio(hijo: ChildProcess, puerto: number, signal: AbortSignal): Promise<Socket> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port: puerto, signal });
    const confirmados = new Set<number>();
    function limpiar() {
      hijo.off('message', recibir);
      socket.off('close', fallar);
    }
    function fallar() { limpiar(); reject(new Error()); }
    function comprobar() {
      if (socket.localPort && confirmados.has(socket.localPort) && !socket.connecting) {
        limpiar();
        resolve(socket);
      }
    }
    function recibir(mensaje: unknown) {
      const dato = conexion.safeParse(mensaje);
      if (dato.success) confirmados.add(dato.data.conexion);
      comprobar();
    }
    hijo.on('message', recibir);
    socket.once('connect', comprobar);
    socket.once('close', fallar);
    socket.on('error', fallar);
  });
}

async function post(hijo: ChildProcess, solicitud: Request, signal: AbortSignal) {
  const url = new URL(solicitud.url);
  const cuerpo = await solicitud.text();
  const socket = await conectarPropio(hijo, Number(url.port), signal);
  try {
    signal.throwIfAborted();
    return await new Promise<Response>((resolve, reject) => {
      const req = request(url, {
        method: 'POST', signal, createConnection: () => socket,
        headers: Object.fromEntries(solicitud.headers),
      }, res => {
        const datos: Buffer[] = [];
        let total = 0;
        res.on('data', (bloque: Buffer) => {
          total += bloque.length;
          if (total > 65536) res.destroy(new Error());
          else datos.push(bloque);
        });
        res.once('error', reject);
        res.once('end', () => {
          const status = res.statusCode ?? 500;
          if (status < 200 || status > 599 || (status >= 300 && status < 400)) return reject(new Error());
          resolve(new Response(status === 204 || status === 205 ? null : Buffer.concat(datos), { status }));
        });
      });
      req.once('error', reject);
      req.end(cuerpo);
    });
  } finally { socket.destroy(); }
}

export function iniciarServidor(origen: string, env: NodeJS.ProcessEnv) {
  const puerto = Number(new URL(origen).port);
  const hijo = fork(join(__dirname, 'servidor-hijo.ts'), [], {
    execArgv: ['--import', 'tsx'], env: { ...env, PORT: String(puerto) },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  const caida = new AbortController();
  let cerrando = false;
  let limpio = false;
  const fallo = () => { if (!cerrando) caida.abort(); };
  hijo.on('error', fallo);
  hijo.on('disconnect', fallo);
  const fin = new Promise<void>(resolve => {
    hijo.once('close', codigo => {
      limpio = codigo === 0;
      fallo();
      resolve();
    });
  });
  const listo = new Promise<boolean>(resolve => {
    hijo.once('message', mensaje => {
      const dato = escucha.safeParse(mensaje);
      resolve(dato.success && dato.data.pid === hijo.pid && dato.data.puerto === puerto);
    });
    void fin.then(() => resolve(false));
  });
  const enviar: typeof fetch = async (url, init) => {
    const solicitud = new Request(url, init);
    if (solicitud.url !== origen + '/graphql' || solicitud.method !== 'POST' ||
        solicitud.redirect !== 'error' || solicitud.credentials !== 'omit' || cerrando ||
        !await listo) throw new Error();
    return post(hijo, solicitud, AbortSignal.any([
      solicitud.signal, caida.signal, AbortSignal.timeout(15000),
    ]));
  };
  return {
    origen, listo, caida: caida.signal, fin, enviar,
    async cerrar() {
      cerrando = true;
      const limite = setTimeout(() => hijo.kill('SIGKILL'), 5000);
      try {
        if (hijo.connected) {
          try { hijo.send('cerrar'); } catch { hijo.kill('SIGKILL'); }
        }
        await fin;
        if (!limpio) throw new Error();
      } finally { clearTimeout(limite); }
    },
  };
}
