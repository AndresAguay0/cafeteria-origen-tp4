import { afterEach, expect, it, vi } from 'vitest';
import type { TransporteComandosDocker } from '../../scripts/testing/inspeccion-docker-host';

const directorio = '/var/lib/reserva/marcas';
const proyecto = 'piloto-uno';
const miembros = ['postgres-uno', 'control-uno'];
const uid = 1001;
const sensitivo = 'detalle interno simulado';

async function preparar() {
  vi.resetModules();
  const getuid = vi.fn(() => uid);
  const geteuid = vi.fn(() => uid);
  const realpath = vi.fn(async (ruta: string) => ruta);
  const lstat = vi.fn(async (_ruta: string) => ({
    uid, mode: 0o40700, dev: 1, ino: 2,
    isDirectory: (): boolean => true, isSymbolicLink: (): boolean => false,
  }));
  const statfs = vi.fn(async (_ruta: string) => ({ type: 0xef53 }));
  vi.doMock('node:process', () => ({ platform: 'linux', getuid, geteuid }));
  vi.doMock('node:fs/promises', () => ({ realpath, lstat, statfs }));
  const ejecutar = vi.fn<TransporteComandosDocker['ejecutar']>(async argumentos => ({
    codigo: 0, stderr: '',
    stdout: JSON.stringify({ Id: argumentos.at(-1), Proyecto: proyecto, Montajes: [] }),
  }));
  const { crearCustodiaRegistroHostLinux } = await import('../../scripts/testing/custodia-registro-piloto');
  const observar = crearCustodiaRegistroHostLinux({
    directorio, checkout: '/home/testing/checkout', directorioProyecto: '/var/tmp/piloto-uno',
    inventario: { daemon: 'daemon-uno', proyecto, miembros },
  }, { ejecutar });
  return { observar, ejecutar, realpath, lstat, statfs, geteuid };
}

afterEach(() => {
  vi.doUnmock('node:process');
  vi.doUnmock('node:fs/promises');
  vi.resetModules();
});

it('CA-2/CA-13: acredita custodia con metadatos Linux y observa los montajes de todos los miembros', async () => {
  const c = await preparar();
  await expect(c.observar(directorio)).resolves.toEqual({
    sistema: 'linux', filesystem: 'local', esDirectorio: true, rutaReal: directorio,
    propietarioUid: uid, uidSupervisor: uid, modo: 0o700,
    fueraDelCheckout: true, ajenoAlProyecto: true, expuestoAContenedores: false,
  });
  expect(c.geteuid).toHaveBeenCalled();
  expect(c.realpath).toHaveBeenCalledWith(directorio);
  expect(c.lstat.mock.calls.map(([ruta]) => ruta)).toEqual(expect.arrayContaining(['/var', '/var/lib', directorio]));
  expect(c.statfs).toHaveBeenCalledWith(directorio);
  const comandos = c.ejecutar.mock.calls.map(([args]) => args);
  expect(comandos.map(args => args.at(-1))).toEqual(expect.arrayContaining(miembros));
  for (const args of comandos) {
    expect(args.slice(0, 3)).toEqual(['container', 'inspect', '--format']);
    expect(args[3]).toContain('.Mounts');
    expect(args[3]).not.toMatch(/\.Config\.Env|{{\s*json\s+\.\s*}}/);
  }
});

it.each([
  ['propietario distinto', { uid: 2000 }],
  ['permisos compartidos', { mode: 0o40750 }],
  ['enlace en un ancestro', { isSymbolicLink: () => true }],
] as const)('CA-13: rechaza %s tras observar el filesystem', async (_caso, cambio) => {
  const c = await preparar();
  const original = c.lstat.getMockImplementation()!;
  c.lstat.mockImplementation(async ruta => ({
    ...await original(ruta),
    ...(ruta === ('isSymbolicLink' in cambio ? '/var/lib' : directorio) ? cambio : {}),
  }));
  await expect(c.observar(directorio)).rejects.toThrow();
  expect(c.lstat).toHaveBeenCalled();
});

it.each([0x6969, 0])('CA-13: rechaza filesystem remoto o desconocido (%s)', async tipo => {
  const c = await preparar();
  c.statfs.mockResolvedValue({ type: tipo });
  await expect(c.observar(directorio)).rejects.toThrow();
  expect(c.statfs).toHaveBeenCalledWith(directorio);
});

it.each(['/home/testing/checkout', '/var/tmp/piloto-uno', directorio])(
  'CA-13: rechaza una ruta real incompatible con la custodia (%s)', async ruta => {
    const c = await preparar();
    c.realpath.mockImplementation(async solicitada =>
      solicitada !== ruta ? solicitada : ruta === directorio ? '/otra/ruta' : '/var/lib/reserva');
    await expect(c.observar(directorio)).rejects.toThrow();
    expect(c.realpath).toHaveBeenCalledWith(ruta);
  },
);

it.each(['/var/lib/reserva', directorio, `${directorio}/sub`])(
  'CA-13: rechaza un bind mount sin resolver su origen en el host (%s)', async origen => {
    const c = await preparar();
    let resolucionesAntesDeDocker = 0;
    c.ejecutar.mockImplementation(async args => {
      resolucionesAntesDeDocker = c.realpath.mock.calls.length;
      return { codigo: 0, stderr: '', stdout: JSON.stringify({
        Id: args.at(-1), Proyecto: proyecto,
        Montajes: [{ Type: 'bind', Source: origen }],
      }) };
    });
    await expect(c.observar(directorio)).rejects.toThrow();
    expect(c.ejecutar).toHaveBeenCalled();
    expect(c.realpath).toHaveBeenCalledTimes(resolucionesAntesDeDocker);
  },
);

it.each([
  { codigo: 1, stderr: sensitivo, stdout: '' },
  { codigo: 0, stderr: '', stdout: '{"Id":"otro","Proyecto":"piloto-uno","Montajes":[]}' },
  { codigo: 0, stderr: '', stdout: '{"Id":"control-uno","Proyecto":"piloto-uno"}' },
])('CA-2/CA-11/CA-13: rechaza observación Docker no concluyente sin exponer la salida (%j)', async respuesta => {
  const c = await preparar();
  c.ejecutar.mockResolvedValue(respuesta);
  const resultado = c.observar(directorio);
  await expect(resultado).rejects.toThrow();
  await expect(resultado).rejects.not.toThrow(sensitivo);
  expect(c.ejecutar).toHaveBeenCalled();
});
