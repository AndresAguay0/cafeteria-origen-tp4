import { execFile, spawn } from 'node:child_process';
import { join } from 'node:path';
import type { BrowserServer } from '@playwright/test';
import { FinNoConfirmado } from './lanzador';

// El controlador se incorpora al Job ANTES de crear procesos. Los hijos ya
// existentes (servidor, supervisor y procesos ajenos) no se incorporan.
async function vigilar() {
  const { SystemRoot, TEMP, TMP, USERPROFILE, PATH } = process.env;
  if (process.platform !== 'win32' || !SystemRoot) throw new Error('Supervisión no disponible');
  const programa = join(SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const hijo = execFile(programa, [
    '-NoProfile', '-NonInteractive', '-File', join(__dirname, 'grupo.ps1'),
    '-Controlador', String(process.pid),
  ], { windowsHide: true, env: { SystemRoot, TEMP, TMP, USERPROFILE, PATH } });
  let respuesta = '';
  const perdido = new AbortController();
  let cerrando = false;
  const fin = new Promise<boolean>(resolve => {
    hijo.once('close', codigo => {
      if (!cerrando) perdido.abort();
      resolve(codigo === 0 && respuesta.trim() === 'LISTO\nCONFIRMADO');
    });
  });
  hijo.on('error', () => perdido.abort());
  hijo.stdin?.on('error', () => perdido.abort());
  const listo = new Promise<boolean>(resolve => {
    hijo.stdout?.setEncoding('utf8').on('data', (texto: string) => {
      respuesta += texto.replaceAll('\r', '');
      if (respuesta.includes('\n')) resolve(respuesta === 'LISTO\n');
    });
    void fin.then(() => resolve(false));
  });
  const plazo = setTimeout(() => hijo.kill(), 15000);
  try {
    if (!await listo || perdido.signal.aborted) {
      hijo.stdin?.end();
      await fin;
      throw new Error('Supervisión no disponible');
    }
  } finally { clearTimeout(plazo); }
  return {
    perdida: perdido.signal,
    async confirmar() {
      cerrando = true;
      hijo.stdin?.end('CERRAR\n');
      // Un plazo vencido no autoriza destruir el único observador del árbol.
      const aviso = setTimeout(() => {
        console.error('Bloqueo operativo E2E. Se sigue esperando la confirmación del cierre. No iniciar otra ejecución.');
      }, 8000);
      try {
        if (!await fin || perdido.signal.aborted) throw new FinNoConfirmado();
      } finally { clearTimeout(aviso); }
    },
  };
}

export async function abrirNavegador(env: NodeJS.ProcessEnv, directorio: string) {
  const { chromium } = await import('@playwright/test');
  const grupo = await vigilar();
  let servidor: BrowserServer;
  try {
    servidor = await chromium.launchServer({
      host: '127.0.0.1', headless: true, env, artifactsDir: directorio,
      handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, timeout: 30000,
    });
  } catch (error) {
    await grupo.confirmar();
    throw error;
  }
  const proceso = servidor.process();
  const caida = new AbortController();
  let cerrando = false;
  let iniciarDrenaje!: () => void;
  const fin = new Promise<void>(resolve => {
    iniciarDrenaje = resolve;
    function terminar() {
      if (!cerrando) caida.abort();
      resolve();
    }
    if (proceso.exitCode !== null || proceso.signalCode !== null) terminar();
    else proceso.once('close', terminar);
  }).then(() => grupo.confirmar());
  // La salida inesperada puede preceder a la llamada del lanzador a detener.
  void fin.catch(() => { if (!cerrando) caida.abort(); });
  return {
    servidor, fin, caida: AbortSignal.any([caida.signal, grupo.perdida]),
    async cerrar() {
      cerrando = true;
      let forzado = false;
      // El plazo solo inicia la comprobación del Job. Nunca certifica la salida.
      const limite = setTimeout(() => {
        if (proceso.exitCode === null && proceso.signalCode === null) {
          forzado = true;
          void servidor.kill().catch(() => proceso.kill());
        }
        iniciarDrenaje();
      }, 5000);
      try {
        await Promise.race([servidor.close(), fin]);
      } catch {
        if (proceso.exitCode === null && proceso.signalCode === null) {
          await Promise.race([servidor.kill(), fin]);
        }
        throw new Error();
      } finally {
        try { await fin; } finally { clearTimeout(limite); }
      }
      if (forzado) throw new Error('Cierre forzado del navegador');
    },
  };
}

// Un único archivo con un único test por proceso. El fixture estándar de Playwright
// crea y destruye su BrowserContext dentro del trabajador, después de preparar.
export async function ejecutarPlaywright(archivo: string, origen: string, env: NodeJS.ProcessEnv,
  signal: AbortSignal, servidor?: BrowserServer) {
  signal.throwIfAborted();
  // El listado precede a abrirNavegador. Durante los casos ya rige su Job.
  if (servidor) return ejecutarCLI(archivo, origen, env, signal, servidor);
  const grupo = await vigilar();
  try {
    await ejecutarCLI(archivo, origen, env, AbortSignal.any([signal, grupo.perdida]));
  } finally { await grupo.confirmar(); }
}

async function ejecutarCLI(archivo: string, origen: string, env: NodeJS.ProcessEnv,
  signal: AbortSignal, servidor?: BrowserServer) {
  signal.throwIfAborted();
  const listado = !servidor;
  const proceso = spawn(process.execPath, [
    require.resolve('@playwright/test/cli'), 'test', '--config', join(__dirname, 'playwright.config.ts'),
    ...(listado ? ['--list'] : []),
  ], {
    stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, shell: false,
    env: { ...env, E2E_ARCHIVO: archivo, E2E_ORIGEN: origen,
      E2E_LISTADO: listado ? '1' : '0', E2E_WS: servidor?.wsEndpoint() },
  });
  let salida = '';
  let error = false;
  proceso.stdout.setEncoding('utf8');
  proceso.stdout.on('data', (texto: string) => { salida = (salida + texto).slice(0, 32); });
  proceso.on('error', () => { error = true; });
  const fin = new Promise<number | null>(resolve => proceso.once('close', resolve));
  let forzar: NodeJS.Timeout | undefined;
  const cancelar = () => {
    if (forzar) return;
    error = true;
    proceso.kill('SIGTERM');
    forzar = setTimeout(() => {
      if (proceso.exitCode === null && proceso.signalCode === null) proceso.kill('SIGKILL');
      // Un descendiente puede conservar el extremo de escritura tras salir el CLI.
      // La comprobación del Job sigue siendo obligatoria aunque se cierre el pipe.
      proceso.stdout.destroy();
    }, 5000);
  };
  const limite = setTimeout(cancelar, listado ? 30000 : 90000);
  signal.addEventListener('abort', cancelar, { once: true });
  try {
    const codigo = await fin;
    if (codigo !== 0 || error || salida.trim() !== 'E2E_OK') throw new Error();
  } finally {
    clearTimeout(limite);
    clearTimeout(forzar);
    signal.removeEventListener('abort', cancelar);
  }
}
