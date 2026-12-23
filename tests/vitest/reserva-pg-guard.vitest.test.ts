import net from 'node:net';
import { expect, it, vi } from 'vitest';

type Pg = typeof import('pg');
type ModuloPg = Pg & { readonly default?: Pg };
type ConstructorPg = 'Client' | 'Pool';
type Exportacion = 'nombrada' | 'por defecto';

const bloqueo = /PostgreSQL están deshabilitadas/;

async function crearProtegido(tipo: ConstructorPg, exportacion: Exportacion) {
  const pg: ModuloPg = await import('pg');
  const original = await vi.importActual<ModuloPg>('pg');
  const Constructor = exportacion === 'nombrada' ? pg[tipo] : pg.default?.[tipo];
  if (!Constructor) throw new Error(`Falta la exportación ${exportacion} de ${tipo}`);

  // Si la guarda deja de sustituir el constructor, falla antes de instanciarlo.
  expect(Constructor).not.toBe(original[tipo]);
  expect(Constructor).not.toBe(original.default?.[tipo]);
  expect(original[tipo].prototype.isPrototypeOf(Constructor.prototype)).toBe(false);
  return new Constructor();
}

const variantes = [
  ['Client', 'nombrada'], ['Client', 'por defecto'], ['Pool', 'nombrada'], ['Pool', 'por defecto'],
] as const;

it.each(variantes)('CA-14: pg.%s en la exportación %s bloquea accesos y cierra de forma inocua', async (tipo, exportacion) => {
  const transporte = vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => {
    throw new Error('La guarda intentó usar un transporte real');
  });
  const protegido = await crearProtegido(tipo, exportacion);

  await expect(protegido.connect()).rejects.toThrow(bloqueo);
  await expect(protegido.query('SELECT $1', ['dato simulado'])).rejects.toThrow(bloqueo);
  await expect(protegido.query({ text: 'SELECT 1' })).rejects.toThrow(bloqueo);

  const conexion = vi.fn();
  expect(protegido.connect(conexion)).toBeUndefined();
  const error = expect.objectContaining({ message: expect.stringMatching(bloqueo) });
  if (tipo === 'Pool') {
    expect(conexion).toHaveBeenCalledExactlyOnceWith(error, undefined, expect.any(Function));
    const devolver = conexion.mock.calls[0][2];
    expect(devolver()).toBeUndefined();
  } else {
    expect(conexion).toHaveBeenCalledExactlyOnceWith(error);
  }

  const consulta = vi.fn();
  expect(protegido.query('SELECT $1', ['dato simulado'], consulta)).toBeUndefined();
  expect(consulta).toHaveBeenCalledExactlyOnceWith(error, undefined);

  const flujo = { submit: vi.fn(), callback: vi.fn() };
  expect(() => protegido.query(flujo)).toThrow(bloqueo);
  expect(flujo.submit).not.toHaveBeenCalled();
  expect(flujo.callback).not.toHaveBeenCalled();

  const cierre = vi.fn();
  expect(protegido.end(cierre)).toBeUndefined();
  expect(cierre).toHaveBeenCalledExactlyOnceWith();
  await expect(protegido.end()).resolves.toBeUndefined();
  expect(transporte).not.toHaveBeenCalled();
});

it('CA-14: Client comunica el rechazo al callback incluido en la configuración de consulta', async () => {
  const cliente = await crearProtegido('Client', 'nombrada');
  const callback = vi.fn();
  const consulta = { text: 'SELECT 1', callback };

  expect(cliente.query(consulta)).toBeUndefined();
  expect(callback).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ message: expect.stringMatching(bloqueo) }), undefined,
  );
});
