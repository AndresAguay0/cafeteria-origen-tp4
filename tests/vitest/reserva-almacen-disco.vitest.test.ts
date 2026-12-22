import { mkdtempSync, realpathSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { crearAlmacenMarcasDisco } from '../../scripts/testing/almacen-marcas-disco';

const clave = JSON.stringify(['instancia-prueba', 'origen_test']);
const documento = JSON.stringify({ revision: 'revision-1' });

let directorio: string;

beforeEach(() => {
  directorio = realpathSync(mkdtempSync(join(tmpdir(), 'origen-reserva-')));
});

afterEach(() => {
  rmSync(directorio, { recursive: true, force: true });
});

it('CA-5: conserva la marca entre instancias del almacén', async () => {
  const primero = crearAlmacenMarcasDisco(directorio);
  expect(await primero.crearExclusiva(clave, documento)).toBe('creada');

  const segundo = crearAlmacenMarcasDisco(directorio);
  expect(await segundo.leer(clave)).toEqual({
    estado: 'presente', documento,
  });
  expect(await segundo.crearExclusiva(clave, 'ajena')).toBe('ocupada');
});

it('CA-5: dos intentos no obtienen simultáneamente la misma marca', async () => {
  const primero = crearAlmacenMarcasDisco(directorio);
  const segundo = crearAlmacenMarcasDisco(directorio);
  const resultados = await Promise.all([
    primero.crearExclusiva(clave, documento),
    segundo.crearExclusiva(clave, 'ajena'),
  ]);
  expect(resultados.filter(r => r === 'creada')).toHaveLength(1);
});

it('CA-13: una revisión ajena no permite retirar la marca', async () => {
  const almacen = crearAlmacenMarcasDisco(directorio);
  expect(await almacen.crearExclusiva(clave, documento)).toBe('creada');
  expect(await almacen.retirarSiIgual(clave, 'ajena')).toBe('no-coincide');
  expect(await almacen.leer(clave)).toEqual({ estado: 'presente', documento });
});

it('CA-13: una revisión propia permite un retiro confirmado', async () => {
  const almacen = crearAlmacenMarcasDisco(directorio);
  expect(await almacen.crearExclusiva(clave, documento)).toBe('creada');
  expect(await almacen.retirarSiIgual(clave, documento)).toBe('retirada');
  expect(await almacen.leer(clave)).toEqual({ estado: 'ausente' });
});

it('CA-13: una cancelación conserva la marca', async () => {
  const almacen = crearAlmacenMarcasDisco(directorio);
  expect(await almacen.crearExclusiva(clave, documento)).toBe('creada');
  const control = new AbortController();
  control.abort();
  expect(await almacen.retirarSiIgual(clave, documento, control.signal))
    .toBe('no-coincide');
  expect(await almacen.leer(clave)).toEqual({ estado: 'presente', documento });
});

it('CA-13: una operación interrumpida no se interpreta como ausencia', async () => {
  const hash = createHash('sha256').update(clave).digest('hex');
  mkdirSync(join(directorio, `${hash}.operacion`));
  const almacen = crearAlmacenMarcasDisco(directorio);
  expect(await almacen.leer(clave)).toEqual({ estado: 'incierta' });
  expect(await almacen.crearExclusiva(clave, documento)).toBe('incierta');
});
