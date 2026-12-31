import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { lstat, readFile, readdir, realpath, statfs } from 'node:fs/promises';
import { setTimeout as esperar } from 'node:timers/promises';
import { promisify } from 'node:util';

export interface UsuarioParticipanteLinux {
  readonly uid: number;
  readonly gid: number;
}

export async function comandoLinux(programa: string, argumentos: readonly string[]): Promise<string> {
  const { stdout, stderr } = await promisify(execFile)(programa, argumentos, {
    timeout: 5000, env: { LANG: 'C', PATH: '/usr/sbin:/usr/bin:/sbin:/bin' },
  });
  if (stderr.trim()) throw new Error('El observador Linux devolvió un diagnóstico.');
  return stdout;
}

export async function unidadLinux(unidad: string, propiedades: readonly string[]) {
  const salida = await comandoLinux('/usr/bin/systemctl', ['show', ...propiedades.map(p => `--property=${p}`), '--', unidad]);
  return new Map(salida.trimEnd().split('\n').map(linea => {
    const separador = linea.indexOf('=');
    return [linea.slice(0, separador), linea.slice(separador + 1)];
  }));
}

async function estadoProceso(pid: number) {
  if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('PID Linux inválido.');
  const texto = await readFile(`/proc/${pid}/stat`, 'utf8');
  const finNombre = texto.lastIndexOf(') ');
  const campos = texto.slice(finNombre + 2).trim().split(/\s+/);
  if (!texto.startsWith(`${pid} (`) || finNombre < 0 || !/^\d+$/.test(campos[19] ?? '')) {
    throw new Error('No se identificó el proceso Linux.');
  }
  return { pid, inicio: campos[19], estado: campos[0] };
}

export async function identificarProcesoLinux(pid: number) {
  const { inicio } = await estadoProceso(pid);
  return { pid, inicio };
}

export async function abrirAmbitoLinux(tramo: 'reservado' | 'historico', participante: UsuarioParticipanteLinux) {
  const unidad = `origen-testing-${tramo}-${randomUUID()}.service`;
  const cgroup = `/system.slice/${unidad}`;
  const directorio = `/sys/fs/cgroup${cgroup}`;
  const perdida = new AbortController();
  const fallo = () => new Error('No se acreditó la cobertura del ámbito systemd.');
  const puerta = [
    '-c', 'kill -STOP "$$" || exit 1; exec "$@"', 'origen-testing',
    '/usr/bin/setpriv', `--reuid=${participante.uid}`, `--regid=${participante.gid}`, '--clear-groups',
    '--inh-caps=-all', '--ambient-caps=-all', '--bounding-set=-all', '--no-new-privs', process.execPath,
  ];
  const opcionesFork = {
    execPath: '/bin/sh', execArgv: [...puerta, '--import', 'tsx'],
  };
  const propiedades = ['Id', 'ActiveState', 'MainPID', 'InvocationID', 'ControlGroup', 'Delegate', 'KillMode'];
  const detener = () => comandoLinux('/usr/bin/systemctl', ['stop', '--', unidad]);
  const campos = () => unidadLinux(unidad, propiedades);
  const adjuntar = (pid: number) => comandoLinux('/usr/bin/busctl', [
    '--system', 'call', 'org.freedesktop.systemd1', '/org/freedesktop/systemd1', 'org.freedesktop.systemd1.Manager',
    'AttachProcessesToUnit', 'ssau', unidad, '', '1', String(pid),
  ]);
  let cierre: Promise<boolean> | undefined;
  if (process.geteuid?.() !== 0 || (await statfs('/sys/fs/cgroup')).type !== 0x63677270) throw fallo();

  async function grupoProtegido(ruta: string) {
    const datos = await lstat(ruta);
    if (!datos.isDirectory() || datos.uid !== 0 || (datos.mode & 0o022) !== 0) throw fallo();
    for (const nombre of ['cgroup.procs', 'cgroup.threads']) {
      const archivo = await lstat(`${ruta}/${nombre}`);
      if (archivo.uid !== 0 || !archivo.isFile() || (archivo.mode & 0o022) !== 0) throw fallo();
    }
    return datos;
  }

  try {
    await comandoLinux('/usr/bin/systemd-run', [
      '--quiet', '--collect', `--unit=${unidad}`, '--slice=system.slice',
      '--property=Type=exec', '--property=KillMode=control-group', '--property=Delegate=yes',
      '--property=RuntimeMaxSec=15min', '--property=TimeoutStopSec=5s',
      '--', '/usr/bin/sleep', 'infinity',
    ]);
    const inicial = await campos();
    const invocacion = inicial.get('InvocationID');
    const ancla = await identificarProcesoLinux(Number(inicial.get('MainPID')));
    const frontera = await grupoProtegido(directorio);

    async function inspeccionar() {
      const actual = await campos();
      const identidad = await identificarProcesoLinux(ancla.pid);
      const estado = await grupoProtegido(directorio);
      if (actual.get('Id') !== unidad || actual.get('ActiveState') !== 'active' ||
          actual.get('InvocationID') !== invocacion || !/^[a-f0-9]{32}$/.test(invocacion ?? '') ||
          actual.get('MainPID') !== String(ancla.pid) || identidad.inicio !== ancla.inicio ||
          actual.get('ControlGroup') !== cgroup || actual.get('Delegate') !== 'yes' || actual.get('KillMode') !== 'control-group' ||
          estado.ino !== frontera.ino || estado.dev !== frontera.dev ||
          await realpath(directorio) !== directorio ||
          (await readFile(`${directorio}/cgroup.type`, 'utf8')).trim() !== 'domain') throw fallo();
      const [archivos, procesos, eventos] = await Promise.all([
        readdir(directorio, { withFileTypes: true }),
        readFile(`${directorio}/cgroup.procs`, 'utf8'), readFile(`${directorio}/cgroup.events`, 'utf8'),
      ]);
      const pids = procesos.trim().split(/\s+/).map(Number);
      if (archivos.some(archivo => archivo.isDirectory()) || !pids.includes(ancla.pid) ||
          !pids.every(pid => Number.isSafeInteger(pid) && pid > 0) || !/^populated 1$/m.test(eventos)) throw fallo();
      return pids;
    }

    for (const ruta of ['/sys/fs/cgroup', '/sys/fs/cgroup/system.slice']) await grupoProtegido(ruta);
    // La unidad se delega al ancla root. Probar la admisión con su propio PID antes de conectar.
    await adjuntar(ancla.pid);
    if ((await inspeccionar()).length !== 1) throw fallo();

    let asignado: { hijo: ChildProcess; pid: number; inicio: string } | undefined;
    let observacion: Promise<void> | undefined;
    async function verificar() {
      perdida.signal.throwIfAborted();
      try {
        const pids = await inspeccionar();
        if (asignado && asignado.hijo.exitCode === null && asignado.hijo.signalCode === null && !pids.includes(asignado.pid)) {
          const actual = await estadoProceso(asignado.pid).catch(error => {
            if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
            throw error;
          });
          if (actual?.inicio === asignado.inicio && actual.estado !== 'Z') throw fallo();
        }
      } catch (error) {
        perdida.abort();
        throw error;
      }
      perdida.signal.throwIfAborted();
    }
    const reloj = setInterval(() => {
      observacion ??= verificar().catch(() => perdida.abort()).finally(() => { observacion = undefined; });
    }, 1000);
    reloj.unref();

    function confirmar(forzar = false) {
      if (forzar) perdida.abort();
      return cierre ??= (async () => {
        clearInterval(reloj);
        if (perdida.signal.aborted) {
          await detener().catch(() => undefined);
          return false;
        }
        await observacion;
        let soloAncla = false;
        try { soloAncla = (await inspeccionar()).length === 1; } catch { perdida.abort(); }
        try {
          await detener();
          for (let intento = 0; intento < 20; intento++) {
            try {
              await lstat(directorio);
            } catch (error) {
              if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') return false;
              return soloAncla && !perdida.signal.aborted;
            }
            await esperar(50);
          }
          return false;
        } catch {
          return false;
        }
      })();
    }

    async function admitir(hijo: ChildProcess) {
      const pid = hijo.pid;
      if (!pid) throw fallo();
      try {
        const identidad = await identificarProcesoLinux(pid);
        for (let intento = 0; intento < 100; intento++) {
          perdida.signal.throwIfAborted();
          const estado = await estadoProceso(pid);
          if (estado.inicio !== identidad.inicio) throw fallo();
          if (estado.estado === 'T') {
            await verificar();
            await adjuntar(pid);
            if ((await readFile(`/proc/${pid}/cgroup`, 'utf8')).trim() !== `0::${cgroup}` ||
                (await estadoProceso(pid)).inicio !== identidad.inicio) throw fallo();
            asignado = { hijo, ...identidad };
            perdida.signal.throwIfAborted();
            if (!hijo.kill('SIGCONT')) throw fallo();
            return identidad;
          }
          await esperar(20);
        }
        throw fallo();
      } catch (error) {
        perdida.abort();
        hijo.kill('SIGKILL');
        throw error;
      }
    }

    async function ejecutar(argumentos: string[], entorno: NodeJS.ProcessEnv, custodia: AbortSignal) {
      const cancelacion = AbortSignal.any([custodia, perdida.signal]);
      cancelacion.throwIfAborted();
      const hijo = spawn(opcionesFork.execPath, [...puerta, ...argumentos], {
        env: entorno, stdio: 'inherit',
      });
      let error = false;
      const fin = new Promise<boolean>(resolve => {
        hijo.once('error', () => { error = true; perdida.abort(); });
        hijo.once('close', (codigo, senal) => resolve(!error && codigo === 0 && senal === null));
      });
      const cortar = () => {
        hijo.kill('SIGKILL');
        void confirmar(true);
      };
      cancelacion.addEventListener('abort', cortar, { once: true });
      try { await admitir(hijo); return await fin && !cancelacion.aborted; }
      finally { cancelacion.removeEventListener('abort', cortar); }
    }

    return { perdida: perdida.signal, verificar, confirmar, admitir, ejecutar, opcionesFork };
  } catch (error) {
    await detener().catch(() => undefined);
    throw error;
  }
}
