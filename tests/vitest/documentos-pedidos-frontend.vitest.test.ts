import { AssertionError } from 'node:assert';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, test } from 'vitest';
import { nodosJavaScript } from '../transporte-documentos-frontend';

function literalReal(nombre: string): string {
  const texto = readFileSync(
    'src/public/js/app.js',
    'utf8'
  );

  const fuente = ts.createSourceFile(
    'app.js',
    texto,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS
  );

  const encontrados: string[] = [];

  function recorrer(nodo: ts.Node): void {
    if (
      ts.isVariableDeclaration(nodo) &&
      nodo.name.getText() === nombre &&
      nodo.initializer &&
      ts.isStringLiteralLike(nodo.initializer)
    ) {
      encontrados.push(nodo.initializer.text);
    }

    ts.forEachChild(nodo, recorrer);
  }

  recorrer(fuente);

  expect(encontrados).toHaveLength(1);

  return encontrados[0];
}

test('CA-17: utiliza el documento real CrearPedido sin reformatearlo', async () => {
  const documentos = await import('../documentos-frontend');

  expect(documentos.crear).toBe(
    literalReal('crearPedido')
  );
});

test('CA-18: utiliza el documento real ConsultarPedido sin reformatearlo', async () => {
  const documentos = await import('../documentos-frontend');

  expect(documentos.consultar).toBe(
    literalReal('consultarPedido')
  );
});

test.each([
  'crearPedido',
  'consultarPedido',
])(
  'CA-17 y CA-18: reconoce el documento vinculado %s',
  nombre => {
    const documento = literalReal(nombre);

    const fuente =
      `const ${nombre} = ${JSON.stringify(documento)};`;

    expect(() =>
      nodosJavaScript('app.js', fuente)
    ).not.toThrow();
  }
);

test.each([
  'query ConsultarResenas { resenas { autor } }',
  'mutation PublicarResena { crearResena { id } }',
])(
  'CA-18 y CA-19: conserva la guarda de reseñas pendientes',
  documento => {
    const fuente =
      `const operacion = ${JSON.stringify(documento)};`;

    expect(() =>
      nodosJavaScript('app.js', fuente)
    ).toThrow(AssertionError);
  }
);

test('CA-19: utiliza el documento real ConsultarResenas sin reformatearlo', async () => {
  const documentos = await import('../documentos-frontend');

  expect(documentos.resenas).toBe(
    literalReal('consultaResenas')
  );
});

test('CA-19: utiliza el documento real PublicarResena sin reformatearlo', async () => {
  const documentos = await import('../documentos-frontend');

  expect(documentos.publicar).toBe(
    literalReal('mutacionResena')
  );
});

test.each([
  'consultaResenas',
  'mutacionResena',
])(
  'CA-19: reconoce el documento vinculado %s',
  nombre => {
    const documento = literalReal(nombre);

    const fuente =
      `const ${nombre} = ${JSON.stringify(documento)};`;

    expect(() =>
      nodosJavaScript('app.js', fuente)
    ).not.toThrow();
  }
);