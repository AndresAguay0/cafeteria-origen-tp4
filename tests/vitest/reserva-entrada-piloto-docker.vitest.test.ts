import { beforeEach, expect, it, vi } from 'vitest';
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
}));
vi.mock('node:fs/promises', () => ({ lstat: dobles.lstat }));
vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
vi.mock('../../scripts/testing/registro-persistente', () => ({ crearRegistroPersistente: dobles.registro }));
vi.mock('../../scripts/testing/cierre-reserva', () => ({ crearSupervisorCierre: dobles.cierre }));
vi.mock('../../scripts/testing/custodia-registro-piloto', () => ({ crearCustodiaRegistroHostLinux: dobles.custodia }));
vi.mock('../../scripts/testing/preflight-piloto-docker', () => ({ crearPreflightPilotoDocker: dobles.preflight }));
vi.mock('../../scripts/testing/inspeccion-docker-host', () => ({ inspeccionarDockerHost: dobles.inspeccion }));
vi.mock('../../scripts/testing/supervisor-piloto-docker', () => ({ ejecutarPilotoDocker: dobles.supervisor }));

const rutas = { checkout: '/home/piloto/repo', directorioProyecto: '/tmp/piloto', directorioRegistro: '/var/lib/piloto/marcas' };
const destino = { instancia: 'instancia-piloto', base: 'origen_test' };
const ruta = { host: 'db-test', puerto: 5432 };

function preparar() {
  const descartarPropio = vi.fn(async () => 'confirmado' as const);
  const inspeccion = { docker: { ejecutar: vi.fn() }, observarFrontera: vi.fn() };
  const control = { abrirSonda: vi.fn(), conectarControl: vi.fn(), participante: vi.fn(), recorrido: vi.fn(), drenaje: vi.fn() };
  const aprovisionar = vi.fn<PuertosEntradaPilotoDocker['aprovisionar']>(async proyecto => ({
    solicitud: {
      ejecucion: proyecto, ruta, plazoCierreMs: 5000,
      perfil: {
        tipo: 'docker', destino, ruta, proyecto, daemon: 'daemon', contenedor: 'db', red: 'red',
        volumen: 'datos', miembros: ['db', 'control'], observadores: [],
      },
      solicitud: {
        ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccionPilotoDocker.archivo],
        capacidades: ['leer'], proceso: { pid: 42, inicio: '123' },
      },
    },
    idControl: 'control', inspeccion, control, descartarPropio,
  }));
  return { aprovisionar, descartarPropio, inspeccion, control };
}

beforeEach(() => {
  vi.resetAllMocks();
  dobles.lstat.mockResolvedValue({ isFile: () => true });
});

it('CA-2/CA-7: si falta el caso de A no aprovisiona ni abre el registro', async () => {
  const c = preparar();
  dobles.lstat.mockRejectedValueOnce(new Error('No existe'));
  await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/caso de integración/);
  expect(c.aprovisionar).not.toHaveBeenCalled();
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
    expect(puertos.conectarControl).toBe(c.control.conectarControl);
    expect(c.descartarPropio).not.toHaveBeenCalled();
    return { admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } };
  });

  await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toMatchObject({ admitida: true });
  expect(c.aprovisionar).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^piloto-/), seleccionPilotoDocker);
  expect(dobles.cierre).toHaveBeenCalledWith(registro);
  expect(dobles.custodia).toHaveBeenCalledWith(expect.objectContaining({ directorio: rutas.directorioRegistro }), c.inspeccion.docker);
  expect(c.descartarPropio).toHaveBeenCalledOnce();
});

it('CA-11/CA-13: conserva el proyecto si el supervisor no confirma la liberación', async () => {
  const c = preparar();
  const resultado = { admitida: false, cierre: { estado: 'retenida' } };
  dobles.supervisor.mockResolvedValueOnce(resultado);
  await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toEqual(resultado);
  expect(c.descartarPropio).not.toHaveBeenCalled();
});
