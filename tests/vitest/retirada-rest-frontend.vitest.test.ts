import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';
import { extraerCuerpoGraphQL, nodosJavaScript } from '../transporte-documentos-frontend';

const publicos = 'src/public/js';
const fuentes = readdirSync(publicos, { recursive: true, encoding: 'utf8' })
  .filter(archivo => archivo.endsWith('.js'))
  .sort()
  .map(archivo => ({
    archivo,
    nodos: nodosJavaScript(archivo, readFileSync(join(publicos, archivo), 'utf8')),
  }));

function referenciasFetch(nodos: ts.Node[]) {
  return nodos.filter(nodo =>
    (ts.isIdentifier(nodo) ||
      (ts.isStringLiteralLike(nodo) && ts.isElementAccessExpression(nodo.parent))) &&
    nodo.text === 'fetch',
  );
}

test('CA-30 R1: solo el cliente publicado graphql.js usa fetch', () => {
  const consumidores = fuentes.filter(({ nodos }) => referenciasFetch(nodos).length > 0);
  expect(consumidores.map(({ archivo }) => archivo)).toEqual(['graphql.js']);
});

test('CA-30 R2: los scripts publicados no contienen transporte REST heredado', () => {
  const auxiliaresRetirados = new Set(['API', 'api', 'postJSON', 'putJSON', 'patchJSON']);
  const restos = fuentes.filter(({ archivo }) => archivo !== 'graphql.js').flatMap(({ archivo, nodos }) =>
    nodos.flatMap(nodo => {
      if (ts.isIdentifier(nodo) && auxiliaresRetirados.has(nodo.text) &&
        (ts.isFunctionDeclaration(nodo.parent) || ts.isVariableDeclaration(nodo.parent)) &&
        nodo.parent.name === nodo) {
        return [archivo + ': ' + nodo.text];
      }
      if ((ts.isStringLiteralLike(nodo) || ts.isTemplateLiteralToken(nodo)) && /^\/api(?:\/|$)/.test(nodo.text)) {
        return [archivo + ': ' + nodo.text];
      }
      return [];
    }),
  );
  expect(restos).toEqual([]);
});

test('CA-30 R1/R2: mantiene los documentos y los dos destinos del cliente real', async () => {
  // El extractor existente vincula documentos nombrados y variables con sus consumidores.
  await import('../documentos-frontend');
  const cliente = fuentes.find(({ archivo }) => archivo === 'graphql.js');
  expect(cliente).toBeDefined();
  const nodos = cliente!.nodos;
  extraerCuerpoGraphQL(nodos);
  const destinos = referenciasFetch(nodos).map(nodo => {
    const llamada = nodo.parent;
    expect(ts.isCallExpression(llamada) && llamada.expression === nodo).toBe(true);
    return ts.isCallExpression(llamada) ? llamada.arguments[0]?.getText() : undefined;
  });
  expect(destinos.sort()).toEqual(["'/api/admin/imagenes'", "'/graphql'"]);
});
