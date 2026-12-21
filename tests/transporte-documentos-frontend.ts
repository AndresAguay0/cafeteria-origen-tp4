import assert from 'node:assert/strict';
import ts from 'typescript';

const pendientes = /\b(?:CrearPedido|ConsultarPedido|ConsultarResenas|PublicarResena)\b/;

export function nodosJavaScript(archivo: string, texto: string): ts.Node[] {
  const fuente = ts.createSourceFile(archivo, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const nodos: ts.Node[] = [];
  function recorrer(nodo: ts.Node): void {
    nodos.push(nodo);
    if (ts.isStringLiteralLike(nodo) || ts.isTemplateLiteralToken(nodo)) {
      assert.doesNotMatch(nodo.text, pendientes, archivo + ': vincular el documento real antes de continuar');
    }
    ts.forEachChild(nodo, recorrer);
  }
  recorrer(fuente);
  return nodos;
}

export function unico<T>(nodos: T[], nombre: string): T {
  assert.equal(nodos.length, 1, nombre + ': se esperaba una única coincidencia');
  return nodos[0];
}

// Comparar los tokens de las invocaciones sin depender de saltos de línea o sangría.
export function tokens(texto: string): string[] {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, texto);
  const resultado: string[] = [];
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) resultado.push(scanner.getTokenText());
  return resultado;
}

export function extraerCuerpoGraphQL(nodos: readonly ts.Node[]): string {
  const cuerpo = nodos.filter(ts.isPropertyAssignment)
    .filter(n => n.name.getText() === 'body');
  const inicializador = unico(cuerpo, 'body').initializer.getText();
  assert.deepEqual(tokens(inicializador), tokens('JSON.stringify({ query: operacion, variables })'));
  return inicializador;
}
