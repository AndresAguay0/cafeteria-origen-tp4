import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { expect, it, vi } from 'vitest';
import { formatosInspeccionDocker } from '../../scripts/testing/inspeccion-docker-host';
import { crearTransporteComandosDocker } from '../../scripts/testing/transporte-comandos-docker';

class ProcesoSimulado extends EventEmitter {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  kill() { return true; }
}
const spawn = vi.hoisted(() => vi.fn<(ejecutable: string, argumentos: string[]) => ProcesoSimulado>());
vi.mock('node:child_process', () => ({ spawn }));

const recursos = {
  contenedor: 'a'.repeat(64), control: 'b'.repeat(64), red: 'c'.repeat(64),
  volumen: 'datos-piloto', ruta: { host: 'db-test', puerto: 5432 },
};
const argumentos = (id: string, formato: string = formatosInspeccionDocker.montajesCustodia) =>
  ['container', 'inspect', '--format', formato, id];

async function acreditar() {
  spawn.mockReset().mockImplementation((_exe, args) => {
    const proceso = new ProcesoSimulado();
    queueMicrotask(() => {
      proceso.stdout.end(args[2] === 'info' ? '"daemon-piloto"' : '{}');
      proceso.stderr.end();
      proceso.emit('close', 0, null);
    });
    return proceso;
  });
  const transporte = crearTransporteComandosDocker({ contexto: 'piloto', daemonId: 'daemon-piloto', recursos });
  await transporte.ejecutar(['info', '--format', '{{json .ID}}']);
  return transporte;
}

it('CA-2: autoriza la proyección de montajes de PostgreSQL y control acreditados', async () => {
  const transporte = await acreditar();
  for (const id of [recursos.contenedor, recursos.control]) {
    await expect(transporte.ejecutar(argumentos(id))).resolves.toMatchObject({ codigo: 0 });
  }
  expect(spawn).toHaveBeenCalledTimes(3);
});

it.each([
  () => argumentos('d'.repeat(64)),
  () => argumentos('--help'),
  () => argumentos(recursos.contenedor, formatosInspeccionDocker.montajesCustodia + '{{json .Config.Env}}'),
  () => argumentos(recursos.control, '{{json .Mounts}}'),
])('CA-2/CA-11: rechaza recursos y proyecciones ajenos al alcance antes de spawn', async operacion => {
  const transporte = await acreditar();
  await expect(transporte.ejecutar(operacion())).rejects.toThrow();
  expect(spawn).toHaveBeenCalledOnce();
});
