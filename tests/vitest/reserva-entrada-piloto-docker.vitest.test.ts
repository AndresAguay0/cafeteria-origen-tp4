import { beforeEach, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { ejecutarEntradaPilotoDocker, seleccionPilotoDocker, type PuertosEntradaPilotoDocker } from '../../scripts/testing/entrada-piloto-docker';
import type { PuertosSupervisorPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';

const dobles = vi.hoisted(() => ({
  lstat: vi.fn(),
  almacen: vi.fn(),
  registro: vi.fn(),
  cierre: vi.fn(),
  custodia: vi.fn(),
  preflight: vi.fn(),
  inspeccion: vi.fn(),
  supervisor: vi.fn(),
  crearProyecto: vi.fn(),
}));
vi.mock('node:fs/promises', () => ({ lstat: dobles.lstat }));
vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
vi.mock('../../scripts/testing/registro-persistente', () => ({ crearRegistroPersistente: dobles.registro }));
vi.mock('../../scripts/testing/cierre-reserva', () => ({ crearSupervisorCierre: dobles.cierre }));
vi.mock('../../scripts/testing/custodia-registro-piloto', () => ({ crearCustodiaRegistroHostLinux: dobles.custodia }));
vi.mock('../../scripts/testing/preflight-piloto-docker', () => ({ crearPreflightPilotoDocker: dobles.preflight }));
vi.mock('../../scripts/testing/inspeccion-docker-host', () => ({ inspeccionarDockerHost: dobles.inspeccion }));
vi.mock('../../scripts/testing/supervisor-piloto-docker', async importar => ({
  ...await importar<typeof import('../../scripts/testing/supervisor-piloto-docker')>(),
  ejecutarPilotoDocker: dobles.supervisor,
}));
vi.mock('../../scripts/testing/transporte-comandos-docker', () => ({ crearProyectoComposePiloto: dobles.crearProyecto }));

const rutas = {
  checkout: '/home/piloto/repo', directorioProyecto: '/tmp/piloto', directorioRegistro: '/var/lib/piloto/marcas',
  contexto: 'piloto-local', daemonId: 'daemon',
};
const destino = { instancia: 'instancia-piloto', base: 'origen_test' };
const ruta = { host: 'db-test', puerto: 5432 };

function preparar() {
  const descartarPropio = vi.fn(async () => 'confirmado' as const);
  const inspeccion = { docker: { ejecutar: vi.fn() }, observarFrontera: vi.fn() };
  const control = { abrirSonda: vi.fn(), conectarControl: vi.fn(), participante: vi.fn(), recorrido: vi.fn(), drenaje: vi.fn() };
  const proceso = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
  });
  proceso.stdin.on('data', datos => {
    const { id, tipo } = JSON.parse(String(datos));
    proceso.stdout.write(JSON.stringify({ id, ok: true, resultado: tipo === 'salir' ? { fin: true } : { listo: true } }) + '\n');
  });
  proceso.stdin.once('end', () => { proceso.stdout.end(); proceso.emit('close', 0, null); });
  const creado = {
    recursos: { contenedor: 'db', control: 'control', red: 'red', volumen: 'datos' },
    passwordTesting: 'valor-ficticio-de-prueba', descartarPropio,
    iniciarControl: vi.fn(async () => proceso),
    confirmarControlCerrado: vi.fn(async () => true),
  };
  dobles.crearProyecto.mockResolvedValue(creado);
  const conectarProyecto = vi.fn<PuertosEntradaPilotoDocker['conectarProyecto']>(async proyecto => ({
    solicitud: {
      ejecucion: proyecto, ruta, plazoCierreMs: 5000,
      perfil: {
        tipo: 'docker', destino, ruta, proyecto, daemon: 'daemon', contenedor: 'db', red: 'red',
        volumen: 'datos', miembros: ['db', 'control'], observadores: [],
      },
      solicitud: {
        ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccionPilotoDocker.archivo],
        capacidades: ['leer'],
      },
    },
    inspeccion, control,
  }));
  return { autorizarDaemon: vi.fn(async () => true), conectarProyecto, creado, descartarPropio, inspeccion, control };
}

beforeEach(() => {
  vi.resetAllMocks();
  dobles.lstat.mockResolvedValue({ isFile: () => true });
});

it('CA-2/CA-7: si falta el caso de A no aprovisiona ni abre el registro', async () => {
  const c = preparar();
  dobles.lstat.mockRejectedValueOnce(new Error('No existe'));
  await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/caso de integración/);
  expect(dobles.crearProyecto).not.toHaveBeenCalled();
  expect(c.conectarProyecto).not.toHaveBeenCalled();
  expect(dobles.almacen).not.toHaveBeenCalled();
});

it('CA-2/CA-8/CA-12: compone custodia, preflight y cierre propios antes del descarte', async () => {
  const c = preparar();
  const registro = { leer: vi.fn() };
  dobles.registro.mockReturnValue(registro);
  dobles.supervisor.mockImplementation(async (solicitud, puertos: PuertosSupervisorPilotoDocker) => {
    const inventario = { proyecto: solicitud.perfil.proyecto };
    dobles.inspeccion.mockResolvedValueOnce(inventario);
    expect(await puertos.inspeccionar(solicitud.perfil)).toBe(inventario);
    const preflight = vi.fn(async () => undefined);
    dobles.preflight.mockReturnValueOnce(preflight);
    await puertos.preflight(solicitud.perfil, solicitud.ejecucion, inventario);
    expect(preflight).toHaveBeenCalledWith(solicitud.perfil, solicitud.ejecucion, inventario);
    expect(puertos.registro).toBe(registro);
    expect(typeof puertos.conectarControl).toBe('function');
    expect(c.creado.iniciarControl).toHaveBeenCalledOnce();
    expect(c.descartarPropio).not.toHaveBeenCalled();
    return { admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } };
  });

  await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toMatchObject({ admitida: true });
  expect(c.conectarProyecto).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^piloto-/), {
    recursos: c.creado.recursos, passwordTesting: c.creado.passwordTesting,
  }, seleccionPilotoDocker);
  expect(dobles.cierre).toHaveBeenCalledWith(registro);
  expect(dobles.custodia).toHaveBeenCalledWith(expect.objectContaining({ directorio: rutas.directorioRegistro }), c.inspeccion.docker);
  expect(c.descartarPropio).toHaveBeenCalledOnce();
});

it('CA-2: si falta acreditar la autoridad no crea ni arranca el proyecto', async () => {
  const c = preparar();
  c.autorizarDaemon.mockResolvedValueOnce(false);
  await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/autoridad Docker/);
  expect(dobles.crearProyecto).not.toHaveBeenCalled();
  expect(c.creado.iniciarControl).not.toHaveBeenCalled();
});

it('CA-11/CA-13: conserva el proyecto si el supervisor no confirma la liberación', async () => {
  const c = preparar();
  const resultado = { admitida: false, cierre: { estado: 'retenida' } };
  dobles.supervisor.mockResolvedValueOnce(resultado);
  await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toEqual(resultado);
  expect(c.descartarPropio).not.toHaveBeenCalled();
});

it('CA-19/CA-20: admite exclusivamente el recorrido de pedidos solicitado', async () => {
  const c = preparar();
  const crear = c.conectarProyecto.getMockImplementation()!;
  c.conectarProyecto.mockImplementation(async (...argumentos) => {
    const proyecto = await crear(...argumentos);
    return {
      ...proyecto,
      solicitud: {
        ...proyecto.solicitud,
        solicitud: { ...proyecto.solicitud.solicitud, seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'] },
      },
    };
  });
  dobles.supervisor.mockResolvedValueOnce({ admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } });
  await expect(Reflect.apply(ejecutarEntradaPilotoDocker, undefined, [rutas, c, '--pedidos-ca19-ca20']))
    .resolves.toMatchObject({ admitida: true });
  expect(c.conectarProyecto.mock.calls[0][2].archivo).toBe('tests/pedidos.test.ts');
  expect(c.descartarPropio).toHaveBeenCalledOnce();
});

it('CA-AD-1: rechaza una selección combinada antes de crear el proyecto', async () => {
  const c = preparar();
  dobles.supervisor.mockResolvedValueOnce({ admitida: false });
  await expect(Reflect.apply(ejecutarEntradaPilotoDocker, undefined, [rutas, c, '--pedidos-ca19-ca20,CA-1']))
    .rejects.toThrow(/selección/i);
  expect(dobles.crearProyecto).not.toHaveBeenCalled();
});
