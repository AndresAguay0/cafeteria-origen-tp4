import { afterEach, expect, it, vi } from 'vitest';
import type { TransporteComandosDocker } from '../../scripts/testing/inspeccion-docker-host';

const directorio = '/var/lib/piloto/marcas';
const proyecto = 'piloto-uno';
const contenedor = 'a'.repeat(64);
const control = 'b'.repeat(64);
const volumen = 'piloto-uno_datos_piloto';
const source = '/namespace-del-daemon/volumes/piloto-uno/_data';
const montaje = { Type: 'volume', Name: volumen, Destination: '/var/lib/postgresql/data', Source: source };
const datos = { Name: volumen, Proyecto: proyecto, Clave: 'datos_piloto', Driver: 'local', Scope: 'local', Options: null };
type RespuestaObservada = {
  readonly postgres?: readonly object[];
  readonly control?: readonly object[];
  readonly volumen?: object;
  readonly usuarios?: string;
};

async function preparar(cambio: RespuestaObservada = {}) {
  vi.resetModules();
  const realpath = vi.fn(async (ruta: string) => {
    if (ruta.startsWith('/namespace-del-daemon/')) throw new Error('Ruta fuera del namespace del host');
    return ruta;
  });
  vi.doMock('node:process', () => ({ platform: 'linux', geteuid: () => 1001 }));
  vi.doMock('node:fs/promises', () => ({
    realpath, statfs: async () => ({ type: 0xef53 }),
    lstat: async () => ({ uid: 1001, mode: 0o40700, isDirectory: () => true, isSymbolicLink: () => false }),
  }));
  const ejecutar = vi.fn<TransporteComandosDocker['ejecutar']>(async args => {
    const destino = args.at(-1);
    if (args[0] === 'container' && args[1] === 'inspect' && (destino === control || destino === contenedor)) {
      const Montajes = destino === contenedor ? cambio.postgres ?? [montaje] : cambio.control ?? [];
      return { codigo: 0, stderr: '', stdout: JSON.stringify({ Id: destino, Proyecto: proyecto, Montajes }) };
    }
    if (args[0] === 'volume' && args[1] === 'inspect' && destino === volumen) {
      return { codigo: 0, stderr: '', stdout: JSON.stringify(cambio.volumen ?? datos) };
    }
    if (args[0] === 'container' && args[1] === 'ls' && args.includes(`volume=${volumen}`) &&
      args.includes('--all') && args.includes('--no-trunc')) {
      return { codigo: 0, stderr: '', stdout: cambio.usuarios ?? contenedor + '\n' };
    }
    if (args[0] === 'info') return { codigo: 0, stderr: '', stdout: '"daemon-piloto"' };
    throw new Error('Operación inesperada');
  });
  const { crearCustodiaRegistroHostLinux } = await import('../../scripts/testing/custodia-registro-piloto');
  const observar = crearCustodiaRegistroHostLinux({
    directorio, checkout: '/home/testing/repo', directorioProyecto: '/var/tmp/piloto',
    inventario: { daemon: 'daemon-piloto', proyecto, volumen, contenedor, miembros: [contenedor, control] },
  }, { ejecutar });
  return {
    evaluar: () => observar(directorio),
    usoRutasDocker: () => realpath.mock.calls.some(([ruta]) => ruta.startsWith('/namespace-del-daemon/')),
    inspeccionoVolumen: () => ejecutar.mock.calls.some(([args]) => args[0] === 'volume' && args.at(-1) === volumen),
    consultoUsuarios: () => ejecutar.mock.calls.some(([args]) => args[1] === 'ls' && args.includes(`volume=${volumen}`)),
    formatoMontaje: () => ejecutar.mock.calls.find(([args]) => args[1] === 'inspect' && args.at(-1) === contenedor)?.[0][3],
    formatoVolumen: () => ejecutar.mock.calls.find(([args]) => args[0] === 'volume' && args.at(-1) === volumen)?.[0][3],
  };
}

afterEach(() => {
  vi.doUnmock('node:process');
  vi.doUnmock('node:fs/promises');
  vi.resetModules();
});

it('CA-2/CA-13: acredita un volumen local propio sin resolver rutas Docker en el host', async () => {
  const c = await preparar();
  await expect(c.evaluar()).resolves.toMatchObject({ expuestoAContenedores: false, rutaReal: directorio });
  expect(c.inspeccionoVolumen()).toBe(true);
  expect(c.consultoUsuarios()).toBe(true);
  for (const campo of ['.Mounts', '.Type', '.Name', '.Destination']) expect(c.formatoMontaje()).toContain(campo);
  for (const campo of ['.Name', '.Driver', '.Scope', '.Options', 'com.docker.compose.volume']) {
    expect(c.formatoVolumen()).toContain(campo);
  }
  expect(c.usoRutasDocker()).toBe(false);
});

it.each([
  { Type: 'bind' }, { Name: 'otro-volumen' }, { Destination: '/otro-destino' },
])('CA-2/CA-13: rechaza identidad, destino o tipo incorrecto sin consultar la ruta del daemon (%j)', async delta => {
  const c = await preparar({ postgres: [{ ...montaje, ...delta }] });
  await expect(c.evaluar()).rejects.toThrow();
  expect(c.usoRutasDocker()).toBe(false);
});

it.each([
  { postgres: [montaje, { ...montaje, Name: 'volumen-extra' }] },
  { control: [montaje] },
] satisfies RespuestaObservada[])('CA-13: rechaza montajes adicionales en la topología efectiva (%j)', async cambio => {
  const c = await preparar(cambio);
  await expect(c.evaluar()).rejects.toThrow();
  expect(c.usoRutasDocker()).toBe(false);
});

it.each([
  { Name: 'volumen-ajeno' }, { Proyecto: 'otro-proyecto' }, { Clave: undefined },
  { Driver: 'otro-driver' }, { Scope: 'global' },
  { Options: { type: 'none', o: 'bind', device: '/srv/datos' } }, { Options: undefined },
])('CA-2/CA-13: rechaza metadatos de volumen ambiguos o incompatibles tras inspeccionarlo (%j)', async delta => {
  const c = await preparar({ volumen: { ...datos, ...delta } });
  await expect(c.evaluar()).rejects.toThrow();
  expect(c.inspeccionoVolumen()).toBe(true);
  expect(c.usoRutasDocker()).toBe(false);
});

it.each(['', `${contenedor}\n${control}\n`, `${contenedor}\n${contenedor}\n`])(
  'CA-2/CA-13: rechaza observación de usuarios ausente, ajena o ambigua (%j)', async usuarios => {
    const c = await preparar({ usuarios });
    await expect(c.evaluar()).rejects.toThrow();
    expect(c.consultoUsuarios()).toBe(true);
  },
);
