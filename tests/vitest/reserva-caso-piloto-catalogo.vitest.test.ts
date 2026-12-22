import { expect, it, vi } from 'vitest';
import { consultasCasoCatalogo } from '../../scripts/testing/caso-piloto-catalogo';

const nombres = [1, 2, 3, 4].map(id => `ca1-variedades-ficticio-${id}`);
const insertar = `INSERT INTO public.productos (nombre, tipo, variedad, activo, precio_base)
  VALUES ($1, $5, $7, $9, $11), ($2, $5, $7, $9, $11),
  ($3, $6, NULL, $9, $11), ($4, $5, $8, $10, $11) RETURNING id, nombre`;
const borrar = `DELETE FROM public.productos AS producto
  USING unnest($1::integer[], $2::text[]) AS propio(id, nombre)
  WHERE producto.id = propio.id AND producto.nombre = propio.nombre`;
const valores = [...nombres, 'filtrado', 'pasteleria', 'Brasil', 'Colombia', true, false, 2500];

function preparar() {
  const comun = { oid: 0, fields: [] };
  const preparacion = { query: vi.fn(async () => ({
    ...comun, command: 'INSERT', rowCount: 4, rows: nombres.map((nombre, i) => ({ id: i + 1, nombre })),
  })) };
  const persistencia = { query: vi.fn(async () => ({ ...comun, command: 'SELECT', rowCount: 0, rows: [] })) };
  const limpieza = { query: vi.fn(async () => ({ ...comun, command: 'DELETE', rowCount: 4, rows: [] })) };
  const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
  return { consultas, preparacion, persistencia, limpieza };
}

it('CA-9/CA-11: permite solo el lote propio y comprueba sus residuos tras el borrado', async () => {
  const c = preparar();
  await c.consultas.persistencia('SELECT 1 FROM public.productos LIMIT 1');
  await c.consultas.preparacion(insertar, valores);
  await c.consultas.limpieza(borrar, [[1, 2, 3, 4], nombres]);
  await c.consultas.persistencia('SELECT 1 FROM public.productos WHERE id = ANY($1::integer[]) LIMIT 1', [[1, 2, 3, 4]]);
  expect(c.preparacion.query).toHaveBeenCalledOnce();
  expect(c.persistencia.query).toHaveBeenCalledTimes(2);
  expect(c.limpieza.query).toHaveBeenCalledOnce();
});

it('CA-11: una propiedad incompleta o discordante nunca se traduce en un borrado', async () => {
  const c = preparar();
  await expect(c.consultas.limpieza(borrar, [[1, 2, 3, 4], nombres])).rejects.toThrow();
  await c.consultas.persistencia('SELECT 1 FROM public.productos LIMIT 1');
  await c.consultas.preparacion(insertar, valores);
  await expect(c.consultas.limpieza(borrar, [[1, 2, 3, 4], [...nombres].reverse()])).rejects.toThrow();
  expect(c.limpieza.query).not.toHaveBeenCalled();
});
