import { lstat, readFile, readdir, readlink, realpath, stat, statfs } from 'node:fs/promises';
import { release } from 'node:os';
import { posix } from 'node:path';
import type { ConstanciaLocal, ObservacionLocal } from './custodia-postgres-local';
import { comandoLinux, identificarProcesoLinux, unidadLinux, type UsuarioParticipanteLinux } from './vigilancia-local-linux';

export const registroLocalLinux = '/var/lib/origen-testing/reservas';
const fallo = () => new Error('La custodia de PostgreSQL 16 privado en Ubuntu WSL2 no está acreditada.');

export async function rutaCustodiaLinux(ruta: string, directorio: boolean) {
  if (process.geteuid?.() !== 0 || !posix.isAbsolute(ruta) || posix.normalize(ruta) !== ruta ||
      ruta === '/' || await realpath(ruta) !== ruta || (await statfs(ruta)).type !== 0xef53) throw fallo();
  const checkout = await realpath(process.cwd());
  if (ruta === checkout || ruta.startsWith(`${checkout}/`) || checkout.startsWith(`${ruta}/`)) throw fallo();
  for (let padre = posix.dirname(ruta); ; padre = posix.dirname(padre)) {
    const estado = await lstat(padre);
    if (!estado.isDirectory() || estado.uid !== 0 || (estado.mode & 0o022) !== 0) throw fallo();
    if (padre === '/') break;
  }
  const estado = await lstat(ruta);
  if (estado.uid !== 0 || (estado.mode & 0o7777) !== (directorio ? 0o700 : 0o600) ||
      (directorio ? !estado.isDirectory() : !estado.isFile() || estado.nlink !== 1 || estado.size > 16384)) throw fallo();
  return { dev: estado.dev, ino: estado.ino };
}

async function socketsPostgres(pid: number) {
  const ruta = `/proc/${pid}/fd`;
  const sockets = new Set<string>();
  for (const fd of await readdir(ruta)) {
    try {
      const enlace = await readlink(`${ruta}/${fd}`);
      const inode = /^socket:\[(\d+)\]$/.exec(enlace)?.[1];
      if (inode) sockets.add(inode);
    } catch (error) {
      // Un socket recién aceptado se puede cerrar mientras se enumeran los descriptores.
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
    }
  }
  return sockets;
}

function listenersPostgres(tabla: string, sockets: ReadonlySet<string>, familia: 'tcp' | 'tcp6') {
  return tabla.trim().split('\n').slice(1).flatMap(linea => {
    const campos = linea.trim().split(/\s+/);
    if (campos.length < 10) throw fallo();
    if (campos[3] !== '0A' || !sockets.has(campos[9])) return [];
    const [direccion, puerto] = campos[1].split(':');
    if (!/^[0-9A-F]{4}$/.test(puerto ?? '')) throw fallo();
    const loopback = familia === 'tcp' ? direccion === '0100007F' : direccion === '00000000000000000000000001000000';
    return [{ direccion: loopback ? familia === 'tcp' ? '127.0.0.1' : '::1' : 'externa', puerto: Number.parseInt(puerto, 16) }];
  });
}

export async function observarHostLinux(constancia: ConstanciaLocal, participante: UsuarioParticipanteLinux): Promise<ObservacionLocal> {
  if (process.geteuid?.() !== 0 || !/microsoft.*wsl2/i.test(release()) ||
      !/^ID=ubuntu$/m.test(await readFile('/etc/os-release', 'utf8')) ||
      (await readFile('/proc/1/comm', 'utf8')).trim() !== 'systemd' ||
      !/^postgresql@16-[a-zA-Z0-9_.-]+\.service$/.test(constancia.servicio) ||
      !posix.isAbsolute(constancia.instancia) || await realpath(constancia.instancia) !== constancia.instancia) throw fallo();

  const propiedades = ['Id', 'ActiveState', 'MainPID', 'InvocationID', 'ControlGroup', 'NeedDaemonReload'];
  const unidad = await unidadLinux(constancia.servicio, propiedades);
  const pid = Number(unidad.get('MainPID'));
  const proceso = await identificarProcesoLinux(pid);
  const proc = `/proc/${pid}`;
  const red = await readlink('/proc/self/ns/net');
  if (unidad.get('Id') !== constancia.servicio || unidad.get('ActiveState') !== 'active' ||
      unidad.get('NeedDaemonReload') !== 'no' || !/^[a-f0-9]{32}$/.test(unidad.get('InvocationID') ?? '') ||
      (await readFile(`${proc}/cgroup`, 'utf8')).trim() !== `0::${unidad.get('ControlGroup')}` ||
      await readlink(`${proc}/exe`) !== '/usr/lib/postgresql/16/bin/postgres' ||
      await readlink(`${proc}/cwd`) !== constancia.instancia ||
      await readlink(`${proc}/ns/net`) !== red || red === await readlink('/proc/1/ns/net')) throw fallo();
  const datos = await stat(constancia.instancia);
  if (!datos.isDirectory() || (datos.mode & 0o027) !== 0 || datos.uid === participante.uid ||
      datos.uid === 0 || datos.uid !== (await stat(proc)).uid || (await statfs(constancia.instancia)).type !== 0xef53) throw fallo();
  const cuenta = (await comandoLinux('/usr/bin/getent', ['passwd', String(participante.uid)])).trim().split(':');
  if (cuenta.length !== 7 || cuenta[2] !== String(participante.uid) || cuenta[3] !== String(participante.gid) ||
      !['/usr/sbin/nologin', '/bin/false'].includes(cuenta[6])) throw fallo();

  // Una red con solo loopback excluye los reenvíos desde Windows y desde la red inicial de WSL.
  const interfaces: unknown = JSON.parse(await comandoLinux('/usr/sbin/ip', ['-j', 'link', 'show']));
  if (!Array.isArray(interfaces) || interfaces.length !== 1) throw fallo();
  const loopback: unknown = interfaces[0];
  if (!loopback || typeof loopback !== 'object' || !('ifname' in loopback) || loopback.ifname !== 'lo' ||
      !('flags' in loopback) || !Array.isArray(loopback.flags) ||
      !loopback.flags.includes('LOOPBACK') || !loopback.flags.includes('UP')) throw fallo();

  const sockets = await socketsPostgres(pid);
  const [tcp, tcp6, unix] = await Promise.all(['tcp', 'tcp6', 'unix'].map(tabla => readFile(`${proc}/net/${tabla}`, 'utf8')));
  for (const linea of unix.trim().split('\n').slice(1)) {
    const campos = linea.trim().split(/\s+/);
    if (campos.length < 7 || (sockets.has(campos[6]) && (Number.parseInt(campos[3], 16) & 0x10000) !== 0)) throw fallo();
  }
  const listeners = [...listenersPostgres(tcp, sockets, 'tcp'), ...listenersPostgres(tcp6, sockets, 'tcp6')];
  const actual = await unidadLinux(constancia.servicio, propiedades);
  if (propiedades.some(clave => unidad.get(clave) !== actual.get(clave)) ||
      (await identificarProcesoLinux(pid)).inicio !== proceso.inicio) throw fallo();
  return { servicio: constancia.servicio, instancia: constancia.instancia, ...proceso, listeners, custodiaPrivada: true };
}
