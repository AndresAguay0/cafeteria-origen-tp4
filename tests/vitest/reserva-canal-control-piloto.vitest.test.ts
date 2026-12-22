import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { beforeEach, expect, it, vi } from 'vitest';
import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';

const dobles = vi.hoisted(() => ({ sonda: vi.fn(), sesion: vi.fn() }));
vi.mock('node:process', () => ({ platform: 'linux' }));
vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
  abrirSondaPostgresPreflight: dobles.sonda, crearPuertosPgSondaPreflight: () => ({}),
}));
vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.sesion }));
vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));

const destino = { instancia: 'instancia', base: 'origen_test' };
const ruta = { host: 'db-test', puerto: 5432 };
const inventario = { destino, ruta, direccionPostgres: '172.28.0.2' };
const perfil = {
  tipo: 'docker', destino, ruta, daemon: 'daemon', proyecto: 'piloto', contenedor: 'db',
  red: 'red', volumen: 'datos', miembros: ['db', 'control'], observadores: [],
} as const;
const entorno = {
  NODE_ENV: 'test', DB_USER: 'origen_test_app', DB_PASSWORD: 'credencial-ficticia',
  DB_NAME: 'origen_test', DB_HOST: 'db-test', DB_PORT: '5432',
};

function preparar() {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const proceso = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough() });
  const servidor = servirControlPiloto(stdin, stdout, entorno);
  void servidor.then(() => {
    stdout.end();
    proceso.emit('close', 0, null);
  }, () => {
    stdout.end();
    proceso.emit('close', 1, null);
  });
  return { proceso, servidor };
}

beforeEach(() => { vi.resetAllMocks(); });

it('CA-8/CA-12: comunica evidencia de sonda cerrada y opera una sola sesión y bloqueo por el canal', async () => {
  const c = preparar();
  const sonda = {
    observarSesion: vi.fn(async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true })),
    leerCatalogo: vi.fn(async () => ({ esquemaVerificado: true, catalogoVacio: true })),
    cerrar: vi.fn(async () => 'confirmado'),
  };
  const sesion = {
    perdida: new AbortController().signal, validarDestino: vi.fn(async () => true),
    identidadBackend: () => ({ pid: 42, inicio: '2026-01-01T00:00:00Z' }),
    intentarBloqueo: vi.fn(async () => true), verificarBloqueo: vi.fn(async () => undefined),
    liberarBloqueo: vi.fn(async () => undefined), cerrar: vi.fn(async () => undefined),
  };
  dobles.sonda.mockResolvedValueOnce(sonda);
  dobles.sesion.mockResolvedValueOnce(sesion);
  const canal = await conectarCanalControlPiloto(c.proceso);
  const remota = await canal.abrirSonda({ inventario, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
  expect(sonda.cerrar).toHaveBeenCalledOnce();
  await expect(remota.cerrar()).resolves.toBe('confirmado');
  const control = await canal.conectarControl(perfil, inventario);
  await expect(control.intentarBloqueo([0x454245, 1])).resolves.toBe(true);
  await control.verificarBloqueo();
  await control.liberarBloqueo();
  await control.cerrar();
  expect(dobles.sesion).toHaveBeenCalledOnce();
  expect(sesion.cerrar).toHaveBeenCalledOnce();
  expect(sesion.intentarBloqueo).toHaveBeenCalledExactlyOnceWith([0x454245, 1]);
});

it('CA-8/CA-11: rechaza una orden ajena al protocolo antes de abrir conexiones', async () => {
  const c = preparar();
  c.proceso.stdin.write('{"id":1,"tipo":"inicio"}\n{"id":2,"tipo":"query"}\n');
  await expect(c.servidor).rejects.toThrow(/canal del control/);
  expect(dobles.sonda).not.toHaveBeenCalled();
  expect(dobles.sesion).not.toHaveBeenCalled();
});
