import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { expect, it, vi } from 'vitest';
import { ejecutarDesdeWsl } from '../../scripts/testing/entrada-piloto-docker';
import type { SolicitudPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';

const dobles = vi.hoisted(() => ({
  lstat: vi.fn(), open: vi.fn(), realpath: vi.fn(), stat: vi.fn(),
  crearProyecto: vi.fn(), docker: vi.fn(), supervisor: vi.fn(), almacen: vi.fn(), registro: vi.fn(),
}));
vi.mock('node:process', () => ({ platform: 'linux', getuid: () => 1001 }));
vi.mock('node:os', async importar => ({
  ...await importar<typeof import('node:os')>(), release: () => '5.15.0-microsoft-standard-WSL2',
}));
vi.mock('node:fs/promises', async importar => ({
  ...await importar<typeof import('node:fs/promises')>(),
  lstat: dobles.lstat, open: dobles.open, realpath: dobles.realpath, stat: dobles.stat,
}));
vi.mock('../../scripts/testing/transporte-comandos-docker', () => ({
  crearProyectoComposePiloto: dobles.crearProyecto,
  crearTransporteComandosDocker: () => ({ ejecutar: dobles.docker }),
  formatoEndpointContexto: '{{.Endpoints.docker.Host}}',
}));
vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
vi.mock('../../scripts/testing/registro-persistente', () => ({ crearRegistroPersistente: dobles.registro }));
vi.mock('../../scripts/testing/supervisor-piloto-docker', async importar => ({
  ...await importar<typeof import('../../scripts/testing/supervisor-piloto-docker')>(),
  ejecutarPilotoDocker: dobles.supervisor,
}));

it('CA-15/CA-16/CA-25: el lanzador WSL entrega el mismo plan de E al control y al supervisor desde la constancia vigente', async () => {
  const archivo = '/home/custodio/.config/origen/constancia-simulada.json';
  const directorioRegistro = '/home/custodio/.local/state/origen/registro-simulado';
  const opcion = '--seguridad-e';
  const capacidades = ['leer', 'preparar', 'escuchar'] as const;
  const seleccion = {
    cambio: 'adopcion-reserva-seguridad', archivo: 'scripts/testing/recorrido-seguridad-e.ts',
    bloque: 'recorrido-controlado-e', capacidades: ['sesion-cookies'],
    revision: 'revision-simulada', perfil: 'perfil-simulado',
  };
  const autoridad = {
    contexto: 'contexto-simulado', daemonId: 'daemon-simulado', endpoint: 'unix:///run/docker-simulado.sock',
    uidSocket: 1001, gidSocket: 1002, custodios: ['custodio-simulado'], referencia: 'acuerdo-simulado',
    alcance: 'custodia-daemon-y-credenciales', vigenteHasta: new Date(Date.now() + 60_000).toISOString(),
  };
  dobles.realpath.mockImplementation(async ruta => ruta === archivo ? archivo : '/home/custodio/checkout');
  const leerConstancia = vi.fn(async () => JSON.stringify(autoridad));
  dobles.open.mockResolvedValue({
    async stat() { return { isFile: () => true, uid: 1001, mode: 0o600, size: 512 }; },
    readFile: leerConstancia,
    async close() {},
  });
  dobles.stat.mockResolvedValue({ isSocket: () => true, uid: 1001, gid: 1002, mode: 0o660 });
  dobles.lstat.mockResolvedValue({ isFile: () => true });
  dobles.docker.mockImplementation(async (args: string[]) => {
    if (args[0] === 'context') return { stdout: JSON.stringify(autoridad.endpoint) };
    if (args[0] === 'info') return { stdout: JSON.stringify(autoridad.daemonId) };
    throw new Error('Orden fuera de la comprobación de autoridad.');
  });

  const mensajes: Record<string, unknown>[] = [];
  const proceso = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() });
  proceso.stdin.on('data', (datos: Buffer) => {
    const pedido = JSON.parse(datos.toString()) as Record<string, unknown>;
    mensajes.push(pedido);
    const resultado = pedido.tipo === 'salir' ? { fin: true } : { listo: true };
    proceso.stdout.write(JSON.stringify({ id: pedido.id, ok: true, resultado }) + '\n');
  });
  proceso.stdin.once('end', () => { proceso.stdout.end(); proceso.emit('close', 0, null); });
  const iniciarControl = vi.fn(async () => proceso);
  const recursos = { contenedor: 'postgres-simulado', control: 'control-simulado', red: 'red-simulada', volumen: 'volumen-simulado' };
  dobles.crearProyecto.mockResolvedValue({
    recursos, passwordTesting: autoridad.referencia, iniciarControl,
    async confirmarControlCerrado() { return true; },
    async descartarPropio() { return 'confirmado'; },
  });
  dobles.registro.mockReturnValue({ async leer() { return undefined; } });
  dobles.supervisor.mockResolvedValue({ admitida: false, cierre: { estado: 'retenida' } });

  await expect(ejecutarDesdeWsl(archivo, directorioRegistro, opcion)).rejects.toThrow();
  expect(dobles.crearProyecto).not.toHaveBeenCalled();
  expect(iniciarControl).not.toHaveBeenCalled();

  leerConstancia.mockResolvedValue(JSON.stringify({ ...autoridad, seleccion }));
  const salida = await ejecutarDesdeWsl(archivo, directorioRegistro, opcion).catch((error: unknown) => {
    throw new Error('El lanzador todavía no admite la selección exacta de E leída de la constancia vigente.', { cause: error });
  });
  expect(salida).toEqual({ admitida: false, cierre: { estado: 'retenida' } });
  expect(dobles.docker).toHaveBeenCalledWith(['info', '--format', '{{json .ID}}']);
  expect(dobles.crearProyecto).toHaveBeenCalledOnce();
  const lanzamiento: SolicitudPilotoDocker = dobles.supervisor.mock.calls[0][0];
  const plan = {
    ejecucion: lanzamiento.ejecucion, destino: { instancia: JSON.stringify([autoridad.daemonId, recursos.volumen]), base: 'origen_test' },
    modo: 'test', seleccion: [seleccion.archivo], capacidades, seleccionCalificada: seleccion,
  };
  expect(iniciarControl).toHaveBeenCalledOnce();
  expect(mensajes.find(mensaje => mensaje.tipo === 'inicio')).toMatchObject({ planSeguridadAutorizado: plan });
  expect(lanzamiento.solicitud).toEqual(plan);
  expect(dobles.supervisor.mock.calls[0][3]).toEqual(plan);
});
