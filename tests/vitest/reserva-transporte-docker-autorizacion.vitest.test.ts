import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { beforeEach, expect, it, vi } from 'vitest';
import { formatosInspeccionDocker as formato } from '../../scripts/testing/inspeccion-docker-host';
import { crearTransporteComandosDocker, type ConfiguracionTransporteDocker } from '../../scripts/testing/transporte-comandos-docker';

const spawnMock = vi.hoisted(() => vi.fn<(ejecutable: string, argumentos: string[]) => ProcesoSimulado>());
vi.mock('node:child_process', () => ({ spawn: spawnMock }));

const recursos = {
  contenedor: 'a'.repeat(64),
  control: 'b'.repeat(64),
  red: 'c'.repeat(64),
  volumen: 'datos-test',
  ruta: { host: 'db-test', puerto: 5432 },
};
const configuracion = { contexto: 'testing', daemonId: 'daemon-test', recursos } satisfies ConfiguracionTransporteDocker;
const info = ['info', '--format', '{{json .ID}}'];
const inspeccion = (tipo: string, plantilla: string, recurso: string) => [tipo, 'inspect', '--format', plantilla, recurso];
const resolver = (control: string, alias: string) => ['exec', control, 'getent', 'ahostsv4', alias];
const listarVolumen = (volumen: string) =>
  ['container', 'ls', '--all', '--no-trunc', '--filter', `volume=${volumen}`, '--format', '{{.ID}}'];
const inspeccionValida = inspeccion('container', formato.contenedor, recursos.contenedor);

class ProcesoSimulado extends EventEmitter {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  readonly kill = vi.fn(() => true);

  cerrar(stdout: string, codigo: number | null, senal: NodeJS.Signals | null = null): void {
    this.stdout.end(stdout);
    this.stderr.end();
    this.emit('close', codigo, senal);
  }
}

beforeEach(() => {
  spawnMock.mockReset();
  spawnMock.mockImplementation((_ejecutable, argumentos) => {
    const proceso = new ProcesoSimulado();
    const stdout = argumentos[2] === 'info' ? JSON.stringify(configuracion.daemonId) : '{}';
    queueMicrotask(() => proceso.cerrar(stdout, 0));
    return proceso;
  });
});

async function acreditar(config: ConfiguracionTransporteDocker = configuracion) {
  const transporte = crearTransporteComandosDocker(config);
  await expect(transporte.ejecutar(info)).resolves.toMatchObject({ codigo: 0 });
  return transporte;
}

it('CA-2: admite las operaciones exactas sobre los recursos autorizados', async () => {
  const transporte = await acreditar();
  const operaciones = [
    inspeccionValida, inspeccion('container', formato.contenedor, recursos.control),
    inspeccion('network', formato.red, recursos.red), inspeccion('volume', formato.volumen, recursos.volumen),
    inspeccion('container', formato.montaje, recursos.contenedor), listarVolumen(recursos.volumen),
    resolver(recursos.control, recursos.ruta.host),
  ];
  for (const operacion of operaciones) {
    await expect(transporte.ejecutar(operacion)).resolves.toMatchObject({ codigo: 0 });
  }
  expect(spawnMock).toHaveBeenCalledTimes(1 + operaciones.length);
});

it('CA-2: acreditar el daemon sin un alcance de recursos solo permite consultar su identidad', async () => {
  const transporte = await acreditar({ contexto: configuracion.contexto, daemonId: configuracion.daemonId });
  await expect(transporte.ejecutar(inspeccionValida)).rejects.toThrow();
  expect(spawnMock).toHaveBeenCalledTimes(1);
});

it.each([
  ['otro contenedor', inspeccion('container', formato.contenedor, 'd'.repeat(64))],
  ['otra red', inspeccion('network', formato.red, 'd'.repeat(64))],
  ['otro volumen', inspeccion('volume', formato.volumen, 'datos-ajenos')],
  ['un filtro para otro volumen', listarVolumen('datos-ajenos')],
  ['otro contenedor de control', resolver(recursos.contenedor, recursos.ruta.host)],
  ['otro alias', resolver(recursos.control, 'db-ajeno')],
] as const)('CA-2: rechaza %s antes de spawn aunque la operación sea válida', async (_, operacion) => {
  const transporte = await acreditar();
  await expect(transporte.ejecutar(operacion)).rejects.toThrow();
  expect(spawnMock).toHaveBeenCalledTimes(1);
});

it.each([
  ['contenedor', { ...recursos, contenedor: '--help' }, inspeccion('container', formato.contenedor, '--help')],
  ['alias', { ...recursos, ruta: { ...recursos.ruta, host: '--help' } }, resolver(recursos.control, '--help')],
] as const)('CA-2: descarta un %s que parece una opción incluso si figura en el perfil', async (_, declarados, operacion) => {
  await expect((async () => {
    const transporte = crearTransporteComandosDocker({ ...configuracion, recursos: declarados });
    await transporte.ejecutar(info);
    await transporte.ejecutar(operacion);
  })()).rejects.toThrow();
  expect(spawnMock.mock.calls.map(([, args]) => args.slice(2)).every(args => args[0] === 'info')).toBe(true);
});

it.each([
  ['network', formato.red, recursos.red],
  ['volume', formato.volumen, recursos.volumen],
] as const)('CA-2/CA-11: rechaza una plantilla de %s con campos adicionales antes de spawn', async (tipo, plantilla, recurso) => {
  const transporte = await acreditar();
  const ampliada = plantilla.replace(/}$/, ',"DatosAdicionales":{{json .Labels}}}');
  await expect(transporte.ejecutar(inspeccion(tipo, ampliada, recurso))).rejects.toThrow();
  expect(spawnMock).toHaveBeenCalledTimes(1);
});

it.each([
  ['otra identidad', info, '"otro-daemon"', 0],
  ['una identidad inconcluyente', info, 'null', 0],
  ['un error en una inspección', inspeccionValida, '', 1],
] as const)('CA-2/CA-10: invalida la acreditación tras %s hasta verificar el daemon nuevamente', async (_, operacion, stdout, codigo) => {
  const transporte = await acreditar();
  const proceso = new ProcesoSimulado();
  spawnMock.mockReturnValueOnce(proceso);
  const resultado = expect(transporte.ejecutar(operacion)).rejects.toThrow();
  proceso.cerrar(stdout, codigo);
  await resultado;

  await expect(transporte.ejecutar(inspeccionValida)).rejects.toThrow();
  expect(spawnMock).toHaveBeenCalledTimes(2);

  await expect(transporte.ejecutar(info)).resolves.toMatchObject({ codigo: 0 });
  await expect(transporte.ejecutar(inspeccionValida)).resolves.toMatchObject({ codigo: 0 });
});

it('CA-2/CA-10: una verificación pendiente no autoriza comandos con la acreditación anterior', async () => {
  const transporte = await acreditar();
  const proceso = new ProcesoSimulado();
  spawnMock.mockReturnValueOnce(proceso);
  const verificacion = expect(transporte.ejecutar(info)).resolves.toMatchObject({ codigo: 0 });
  try {
    await expect(transporte.ejecutar(inspeccionValida)).rejects.toThrow();
    expect(spawnMock).toHaveBeenCalledTimes(2);
  } finally {
    proceso.cerrar(JSON.stringify(configuracion.daemonId), 0);
    await verificacion;
  }
});

it('CA-2/CA-10: cancelar una inspección acreditada bloquea comandos posteriores y descarta su cierre exitoso', async () => {
  const cancelacion = new AbortController();
  const transporte = await acreditar({ ...configuracion, cancelacion: cancelacion.signal });
  const proceso = new ProcesoSimulado();
  spawnMock.mockReturnValueOnce(proceso);
  const resultado = expect(transporte.ejecutar(inspeccionValida)).rejects.toThrow();
  cancelacion.abort();
  proceso.cerrar('{}', 0);
  await resultado;
  expect(proceso.kill).toHaveBeenCalled();
  await expect(transporte.ejecutar(inspeccionValida)).rejects.toThrow();
  expect(spawnMock).toHaveBeenCalledTimes(2);
});
