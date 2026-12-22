import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { beforeEach, expect, it, vi } from 'vitest';
import * as transporte from '../../scripts/testing/transporte-comandos-docker';

class Proceso extends EventEmitter {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  kill() { return true; }
}

const spawn = vi.hoisted(() => vi.fn<(binario: string, args: string[], opciones: {
  shell: boolean; env: NodeJS.ProcessEnv; cwd?: string;
}) => Proceso>());
vi.mock('node:child_process', () => ({ spawn }));

const proyecto = 'piloto-12345678-1234-1234-1234-123456789abc';
const config = { contexto: 'piloto-local', daemonId: 'daemon-piloto', proyecto, checkout: '/srv/piloto/repo' };
const idDb = 'a'.repeat(64);
const idControl = 'b'.repeat(64);
const idRed = 'c'.repeat(64);
let creado: boolean;
let ocupado: boolean;
let ajeno: boolean;

beforeEach(() => {
  creado = ocupado = ajeno = false;
  spawn.mockReset().mockImplementation((_binario, args) => {
    const proceso = new Proceso();
    queueMicrotask(() => {
      let stdout = '';
      const tipo = args[2];
      if (tipo === 'info') stdout = '"daemon-piloto"';
      if (tipo === 'compose' && args.includes('up')) creado = true;
      if (tipo === 'compose' && args.includes('ps')) stdout = args.at(-1) === 'db-test' ? idDb : idControl;
      if (tipo === 'compose' && args.includes('down')) creado = false;
      if (tipo === 'container' && (creado || ocupado)) stdout = creado ? `${idDb}\n${idControl}${ajeno ? '\n' + 'd'.repeat(64) : ''}` : idDb;
      if (tipo === 'network' && creado) stdout = idRed;
      if (tipo === 'volume' && creado) stdout = `${proyecto}_datos_piloto`;
      if (tipo === 'exec' && args.at(-1) === '/proc/1/comm') stdout = 'postgres';
      if (tipo === 'exec' && args.at(-1) === '/proc/net/tcp6') stdout = '0: 00000000:1538 00000000:0000 0A';
      proceso.stdout.end(stdout);
      proceso.stderr.end();
      proceso.emit('close', 0, null);
    });
    return proceso;
  });
});

it('CA-2: espera al PostgreSQL final y su socket antes de adjuntar el control sin enviar SQL', async () => {
  const creado = await transporte.crearProyectoComposePiloto(config);
  await creado.iniciarControl();
  const comandos = spawn.mock.calls.map(([, argumentos]) => argumentos);
  const pid = comandos.findIndex(argumentos => argumentos.at(-1) === '/proc/1/comm');
  const sockets = comandos.findIndex(argumentos => argumentos.at(-1) === '/proc/net/tcp6');
  const control = comandos.findIndex(argumentos => argumentos.includes('--attach'));
  expect(pid).toBeGreaterThan(-1);
  expect(sockets).toBeGreaterThan(pid);
  expect(control).toBeGreaterThan(sockets);
});

it('CA-2: verifica el daemon y crea únicamente el proyecto nuevo, con claves de un solo uso fuera de argumentos', async () => {
  const creado = await transporte.crearProyectoComposePiloto(config);
  expect(creado.recursos).toEqual({
    contenedor: idDb, control: idControl, red: idRed, volumen: `${proyecto}_datos_piloto`,
  });
  const creacion = spawn.mock.calls.find(([, args]) => args.includes('up'));
  expect(creacion?.[1]).toEqual([
    '--context', config.contexto, 'compose', '--env-file', '/dev/null',
    '-f', '/srv/piloto/repo/docker-compose.reserva-piloto.yml', '-p', proyecto,
    'up', '--build', '--no-start', 'db-test', 'control-piloto',
  ]);
  const opciones = creacion?.[2];
  expect(opciones?.shell).toBe(false);
  expect(opciones?.env.PILOTO_DB_PASSWORD).toMatch(/^[a-f0-9]{64}$/);
  expect(opciones?.env.PILOTO_DB_ADMIN_PASSWORD).not.toBe(opciones?.env.PILOTO_DB_PASSWORD);
  expect(opciones?.env).not.toHaveProperty('DOCKER_HOST');
  expect(creacion?.[1]).not.toContain(opciones?.env.PILOTO_DB_PASSWORD);
});

it('CA-2: rechaza un proyecto con recursos previos antes de pedir una creación', async () => {
  ocupado = true;
  await expect(transporte.crearProyectoComposePiloto(config)).rejects.toThrow();
  expect(spawn.mock.calls.some(([, args]) => args.includes('up'))).toBe(false);
});

it('CA-13: no descarta si aparecieron recursos ajenos y exige ausencia tras un descarte propio', async () => {
  const creado = await transporte.crearProyectoComposePiloto(config);
  ajeno = true;
  await expect(creado.descartarPropio({ estado: 'liberada' })).resolves.toBe('incierto');
  expect(spawn.mock.calls.some(([, args]) => args.includes('down'))).toBe(false);
  ajeno = false;
  await expect(creado.descartarPropio({ estado: 'liberada' })).resolves.toBe('confirmado');
  expect(spawn.mock.calls.filter(([, args]) => args.includes('down'))).toHaveLength(1);
});
