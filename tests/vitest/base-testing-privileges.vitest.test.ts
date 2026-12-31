import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('CA-5: preparar.sql limita los grants de base a CONNECT y TEMPORARY en origen_test', () => {
  const sql = readFileSync('docker/testing/preparar.sql', 'utf8')
    .replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .toUpperCase();

  expect(sql).toContain('REVOKE ALL ON DATABASE ORIGEN_TEST FROM PUBLIC;');
  const grants = [...sql.matchAll(/\bGRANT ([^;]+?) ON DATABASE ([^;]+);/g)];
  const permisos = grants.flatMap(([, lista, destino]) => {
    expect(destino).toBe('ORIGEN_TEST TO ORIGEN_TEST_APP');
    return lista.split(',').map((permiso) => permiso.trim().replace(/^TEMP$/, 'TEMPORARY'));
  });
  expect(permisos.sort()).toEqual(['CONNECT', 'TEMPORARY']);
});
