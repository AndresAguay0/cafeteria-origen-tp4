import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('CA-15: la imagen compartida incluye preparar.sql en la ruta que lee CA-5', () => {
  const instrucciones = readFileSync('Dockerfile', 'utf8')
    .split(/\r?\n/)
    .map((linea) => linea.trim().split(/\s+/));

  // Exigir una copia individual evita aceptar COPY . o todo docker/ como solución.
  const sql = 'docker/testing/preparar.sql';
  const copia = instrucciones.some(([orden, origen, destino, ...otros]) =>
    orden.toUpperCase() === 'COPY' &&
    otros.length === 0 &&
    [sql, `./${sql}`].includes(origen) &&
    [sql, `./${sql}`, `/app/${sql}`].includes(destino)
  );

  expect(copia, `Falta la copia individual de ${sql} a /app/${sql}`).toBe(true);
});
