import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { IdentidadProceso } from './bootstrap-reserva';
import { powershellLocal } from './custodia-postgres-local';
import { identificarProcesoLinux } from './vigilancia-local-linux';

export async function identificarProcesoLocal(pid: number, entorno: NodeJS.ProcessEnv): Promise<IdentidadProceso> {
  if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('PID del participante inválido.');
  if (process.platform === 'linux') return identificarProcesoLinux(pid);
  const { stdout } = await promisify(execFile)(powershellLocal(entorno), ['-NoProfile', '-NonInteractive', '-Command',
    `$ErrorActionPreference = 'Stop'; (Get-Process -Id ${pid}).StartTime.ToUniversalTime().Ticks`],
  { windowsHide: true, timeout: 5000 });
  const inicio = stdout.trim();
  if (!/^\d+$/.test(inicio)) throw new Error('No se identificó el inicio del participante.');
  return { pid, inicio };
}

export async function vigilarArbolLocal(entorno: NodeJS.ProcessEnv) {
  const { SystemRoot, TEMP, TMP, USERPROFILE, PATH } = entorno;
  const observador = execFile(powershellLocal(entorno), ['-NoProfile', '-NonInteractive', '-File',
    join(__dirname, '../e2e/grupo.ps1'), '-Controlador', String(process.pid)],
  { windowsHide: true, env: { SystemRoot, TEMP, TMP, USERPROFILE, PATH } });
  const perdida = new AbortController();
  let respuesta = '';
  let cerrando = false;
  const fin = new Promise<boolean>(resolve => observador.once('close', codigo => {
    if (!cerrando) perdida.abort();
    resolve(codigo === 0 && respuesta === 'LISTO\nCONFIRMADO\n');
  }));
  observador.on('error', () => perdida.abort());
  observador.stdin?.on('error', () => perdida.abort());
  const listo = new Promise<boolean>(resolve => {
    observador.stdout?.setEncoding('utf8').on('data', (texto: string) => {
      respuesta += texto.replaceAll('\r', '');
      if (respuesta.includes('\n')) resolve(respuesta === 'LISTO\n');
    });
    void fin.then(() => resolve(false));
  });
  const plazo = setTimeout(() => observador.kill(), 15000);
  try {
    if (!await listo || perdida.signal.aborted) throw new Error('No se acreditó el ámbito de procesos local.');
  } catch (error) {
    observador.stdin?.end();
    await fin;
    throw error;
  } finally { clearTimeout(plazo); }
  return { perdida: perdida.signal,
    async confirmar() {
      cerrando = true;
      observador.stdin?.end('CERRAR\n');
      const limite = setTimeout(() => observador.kill(), 15000);
      try { return await fin && !perdida.signal.aborted; }
      finally { clearTimeout(limite); }
    },
  };
}
