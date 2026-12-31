import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const spawnMock = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ spawn: spawnMock }));

const configuracion = {
  contexto: 'docker-context-simulado',
  daemonId: 'daemon-simulado',
  timeoutMs: 2000,
  maxSalidaBytes: 128,
};

function procesoSimulado() {
  const proceso = new EventEmitter() as EventEmitter & {
    readonly stdout: PassThrough;
    readonly stderr: PassThrough;
    kill(signal?: NodeJS.Signals): boolean;
  };
  Object.assign(proceso, {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(() => true),
  });
  return proceso;
}

async function cargarTransporte() {
  vi.resetModules();
  vi.doMock('node:child_process', () => ({ spawn: spawnMock }));
  return import('../../scripts/testing/transporte-comandos-docker');
}

beforeEach(() => {
  spawnMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('node:child_process');
});

it('CA-2: ejecuta comandos Docker con spawn, shell desactivado y argumentos separados', async () => {
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  proceso.stdout.end('"daemon-simulado"');
  proceso.emit('close', 0, null);
  await expect(resultado).resolves.toMatchObject({ codigo: 0, stdout: '"daemon-simulado"' });
  expect(spawnMock).toHaveBeenCalledWith('docker', [
    '--context', configuracion.contexto, 'info', '--format', '{{json .ID}}',
  ], expect.objectContaining({ shell: false }));
});

it.each([
  ['operación no autorizada', ['rm', '-f', 'contenedor']],
  ['opción global no autorizada', ['--host', 'tcp://host-externo', 'info']],
  ['inspección de un recurso ajeno', ['container', 'inspect', '--format', '{{json .Config.Env}}', 'ajeno']],
  ['cadena con operadores de shell', ['info; printenv']],
  ['argumento vacío ambiguo', ['info', '']],
])('CA-2: rechaza %s antes de invocar spawn', async (_caso, argumentos) => {
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  await expect(docker.ejecutar(argumentos)).rejects.toThrow();
  expect(spawnMock).not.toHaveBeenCalled();
});

it('CA-2: limita la identidad de daemon y contexto a la configuración explícita', async () => {
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  proceso.stdout.end('"otro-daemon"');
  proceso.emit('close', 0, null);
  await expect(resultado).rejects.toThrow();
  expect(spawnMock).toHaveBeenCalledWith('docker', expect.arrayContaining(['--context', configuracion.contexto, 'info']), expect.any(Object));
});

it('CA-2: no permite redirecciones heredadas de DOCKER_HOST o DOCKER_CONTEXT', async () => {
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  const opciones = spawnMock.mock.calls[0]?.[2] as { readonly env?: NodeJS.ProcessEnv } | undefined;
  expect(opciones?.env?.DOCKER_HOST).toBeUndefined();
  expect(opciones?.env?.DOCKER_CONTEXT).toBeUndefined();
  proceso.stdout.end('"daemon-simulado"');
  proceso.emit('close', 0, null);
  await expect(resultado).resolves.toBeDefined();
});

it('CA-2: termina al alcanzar el límite de duración y espera cierre del hijo', async () => {
  vi.useFakeTimers();
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  await vi.advanceTimersByTimeAsync(configuracion.timeoutMs);
  expect(proceso.kill).toHaveBeenCalled();
  proceso.emit('close', null, 'SIGTERM');
  await expect(resultado).rejects.toThrow();
});

it('CA-2: rechaza una salida que supera el tamaño permitido y confirma el cierre', async () => {
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  proceso.stdout.write('x'.repeat(configuracion.maxSalidaBytes + 1));
  proceso.emit('close', null, 'SIGTERM');
  await expect(resultado).rejects.toThrow();
});

it.each([
  ['exit code distinto de cero', () => {
    const proceso = procesoSimulado();
    spawnMock.mockReturnValue(proceso);
    return { proceso, finalizar: () => proceso.emit('close', 17, null) };
  }],
  ['error del proceso', () => {
    const proceso = procesoSimulado();
    spawnMock.mockReturnValue(proceso);
    return { proceso, finalizar: () => proceso.emit('error', new Error('diagnóstico simulado')) };
  }],
])('CA-2: rechaza de forma cerrada el caso de %s', async (_nombre, preparar) => {
  const { proceso, finalizar } = preparar();
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  finalizar();
  proceso.emit('close', 17, null);
  await expect(resultado).rejects.toThrow();
});

it('CA-2: abortar cancela el hijo y la promesa espera su cierre', async () => {
  const controlador = new AbortController();
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker({ ...configuracion, cancelacion: controlador.signal });
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  controlador.abort();
  expect(proceso.kill).toHaveBeenCalled();
  proceso.emit('close', null, 'SIGTERM');
  await expect(resultado).rejects.toThrow();
});

it('CA-11: no incorpora argumentos, stderr ni credenciales al diagnóstico externo', async () => {
  const proceso = procesoSimulado();
  spawnMock.mockReturnValue(proceso);
  const { crearTransporteComandosDocker } = await cargarTransporte();
  const docker = crearTransporteComandosDocker(configuracion);
  const resultado = docker.ejecutar(['info', '--format', '{{json .ID}}']);
  proceso.stderr.end('CREDENCIAL_SIMULADA');
  proceso.emit('close', 17, null);
  let mensaje = '';
  try { await resultado; } catch (error) { mensaje = error instanceof Error ? error.message : String(error); }
  expect(mensaje).not.toContain('CREDENCIAL_SIMULADA');
  expect(mensaje).not.toContain('--format');
});
