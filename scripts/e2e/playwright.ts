import { spawn } from 'node:child_process';
import { join } from 'node:path';
import type { BrowserServer } from '@playwright/test';

export async function abrirNavegador(env: NodeJS.ProcessEnv, directorio: string) {
  const { chromium } = await import('@playwright/test');
  const servidor = await chromium.launchServer({
    host: '127.0.0.1', headless: true, env, artifactsDir: directorio,
    handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, timeout: 30000,
  });
  const proceso = servidor.process();
  const caida = new AbortController();
  let cerrando = false;
  const fin = new Promise<void>(resolve => {
    function terminar() {
      if (!cerrando) caida.abort();
      resolve();
    }
    if (proceso.exitCode !== null || proceso.signalCode !== null) terminar();
    else proceso.once('close', terminar);
  });
  return {
    servidor, fin, caida: caida.signal,
    async cerrar() {
      cerrando = true;
      const limite = setTimeout(() => { void servidor.kill().catch(() => proceso.kill()); }, 5000);
      try {
        await servidor.close();
      } catch {
        await servidor.kill();
        throw new Error();
      } finally {
        await fin;
        clearTimeout(limite);
      }
    },
  };
}

// Un único archivo con un único test por proceso. El fixture estándar de Playwright
// crea y destruye su BrowserContext dentro del trabajador, después de preparar.
export async function ejecutarPlaywright(archivo: string, origen: string, env: NodeJS.ProcessEnv,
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
    forzar = setTimeout(() => proceso.kill('SIGKILL'), 5000);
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
