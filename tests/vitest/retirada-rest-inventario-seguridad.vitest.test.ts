import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, test } from 'vitest';
import { inventarioHistoricoSeguridad } from '../../scripts/testing/runner-seguridad';

// Las rutas retiradas solo se invocan en regresiones explícitas del 404.
const rutasPorArchivo: Readonly<Record<string, readonly string[]>> = {
  'tests/seguridad.test.ts': ['/api/_diagnostico', '/api/admin/imagenes', '/api/salud'],
  'tests/seguridad-sesion-graphql.test.ts': ['/api/admin/imagenes', '/api/auth/login'],
  'tests/seguridad-graphql.test.ts': ['/api/inexistente-ca-24', '/api/salud'],
  'tests/seguridad-csrf-token-graphql.test.ts': ['/api/auth/csrf-token'],
  'tests/seguridad-imagenes-ruta.test.ts': ['/api/admin/imagenes', '/api/admin/subir-archivo'],
};
const helpersRest = new Set(['login', 'enviarLoginRest', 'crearUsuarioDePrueba', 'productoPorNombre']);

test('CA-31: el inventario histórico usa GraphQL salvo los endpoints vigentes y las regresiones de retirada', () => {
  const dependencias: string[] = [];
  for (const archivo of inventarioHistoricoSeguridad) {
    const fuente = ts.createSourceFile(archivo, readFileSync(archivo, 'utf8'), ts.ScriptTarget.Latest, true);
    const rutas = rutasPorArchivo[archivo] ?? [];

    function revisar(nodo: ts.Node) {
      const ruta = ts.isStringLiteralLike(nodo) || ts.isTemplateHead(nodo) ? nodo.text : '';
      const helper = ts.isImportSpecifier(nodo) || ts.isBindingElement(nodo)
        ? (nodo.propertyName ?? nodo.name).getText(fuente)
        : '';
      if ((ruta.startsWith('/api/') && !rutas.includes(ruta)) || helpersRest.has(helper)) {
        const { line } = fuente.getLineAndCharacterOfPosition(nodo.getStart(fuente));
        dependencias.push(`${archivo}:${line + 1} ${ruta || helper}`);
      }
      ts.forEachChild(nodo, revisar);
    }
    revisar(fuente);
  }
  expect(dependencias).toEqual([]);
});
