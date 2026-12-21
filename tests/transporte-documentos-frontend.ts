import assert from 'node:assert/strict';
import ts from 'typescript';

const operacionesResenas =
  /\b(?:ConsultarResenas|PublicarResena)\b/g;

export function nodosJavaScript(
  archivo: string,
  texto: string
): ts.Node[] {
  const fuente = ts.createSourceFile(
    archivo,
    texto,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS
  );

  const nodos: ts.Node[] = [];

  function recorrer(nodo: ts.Node): void {
    nodos.push(nodo);

    if (
      ts.isStringLiteralLike(nodo) ||
      ts.isTemplateLiteralToken(nodo)
    ) {
      const operaciones =
        nodo.text.match(operacionesResenas) ?? [];

      if (operaciones.length > 0) {
        const nombreEsperado =
          operaciones[0] === 'ConsultarResenas'
            ? 'consultaResenas'
            : 'mutacionResena';

        const declaracion = nodo.parent;

        assert(
          archivo === 'app.js' &&
          operaciones.length === 1 &&
          ts.isStringLiteralLike(nodo) &&
          ts.isVariableDeclaration(declaracion) &&
          declaracion.initializer === nodo &&
          ts.isIdentifier(declaracion.name) &&
          declaracion.name.text === nombreEsperado &&
          ts.isVariableDeclarationList(declaracion.parent) &&
          (declaracion.parent.flags & ts.NodeFlags.Const) !== 0,
          archivo + ': vincular el documento real antes de continuar'
        );
      }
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
  const archivo = unico(nodos.filter(ts.isSourceFile), 'archivo del cliente');
  // En el nivel superior, el cliente solo publica sus dos transportes.
  const publicaciones = archivo.statements.filter(sentencia => !ts.isEmptyStatement(sentencia)).map(sentencia => {
    assert(ts.isExpressionStatement(sentencia) && ts.isBinaryExpression(sentencia.expression),
      'el cliente solo admite asignaciones de funciones a globalThis en el nivel superior');
    const { left: acceso, right: funcion, operatorToken } = sentencia.expression;
    assert(operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isFunctionExpression(funcion) &&
      (ts.isPropertyAccessExpression(acceso) || ts.isElementAccessExpression(acceso)) &&
      ts.isIdentifier(acceso.expression) && acceso.expression.text === 'globalThis',
      'la publicación de un transporte requiere una asignación directa de una función a globalThis');
    const propiedad = ts.isPropertyAccessExpression(acceso) ? acceso.name : acceso.argumentExpression;
    assert((ts.isPropertyAccessExpression(acceso) && ts.isIdentifier(propiedad)) || ts.isStringLiteral(propiedad),
      'el nombre del transporte publicado debe ser estático');
    assert(propiedad.text === 'consultar' || propiedad.text === 'subirImagen',
      'el cliente solo puede publicar consultar y subirImagen');
    return { nombre: propiedad.text, funcion };
  });
  assert.equal(nodos.filter(ts.isIdentifier).filter(nodo => nodo.text === 'globalThis').length,
    publicaciones.length, 'globalThis solo se usa para publicar los transportes');
  const { funcion } = unico(publicaciones.filter(publicacion => publicacion.nombre === 'consultar'),
    'asignación a globalThis.consultar');
  assert.equal(funcion.name?.text, 'consultar', 'la función de transporte debe llamarse consultar');
  assert.deepEqual(funcion.parameters.map(parametro => tokens(parametro.getText())),
    [tokens('operacion'), tokens('variables = {}')], 'consultar debe recibir operacion y variables');

  const internos = nodos.filter(nodo => ts.findAncestor(nodo, padre => padre === funcion.body));
  const referenciaFetch = unico(internos.filter(nodo =>
    (ts.isIdentifier(nodo) || (ts.isStringLiteral(nodo) &&
      ts.isElementAccessExpression(nodo.parent) && nodo.parent.argumentExpression === nodo)) &&
    nodo.text === 'fetch'), 'fetch dentro de consultar');
  const llamada = referenciaFetch.parent;
  assert(ts.isCallExpression(llamada) && llamada.expression === referenciaFetch &&
    ts.findAncestor(llamada, ts.isFunctionLike) === funcion && llamada.arguments.length === 2,
    'consultar debe llamar directamente a fetch con URL y opciones');
  const [url, opciones] = llamada.arguments;
  assert(ts.isStringLiteral(url) && url.text === '/graphql' && ts.isIdentifier(opciones),
    'fetch debe recibir /graphql y una constante local de opciones');

  // La forma admitida declara las opciones una vez y las usa solo en el envío.
  const referencias = internos.filter(ts.isIdentifier).filter(nodo => nodo.text === opciones.text);
  const nombre = unico(referencias.filter(nodo => nodo !== opciones), 'declaración de las opciones de fetch');
  const declaracion = nombre.parent;
  assert(ts.isVariableDeclaration(declaracion) && declaracion.name === nombre &&
    ts.isVariableDeclarationList(declaracion.parent) && (declaracion.parent.flags & ts.NodeFlags.Const) &&
    ts.isVariableStatement(declaracion.parent.parent) && declaracion.parent.parent.parent === funcion.body &&
    declaracion.end < llamada.getStart() && declaracion.initializer &&
    ts.isObjectLiteralExpression(declaracion.initializer),
    'las opciones de fetch deben proceder de un objeto literal const del bloque de consultar');

  const propiedades = declaracion.initializer.properties.map(propiedad => {
    assert(ts.isPropertyAssignment(propiedad) &&
      (ts.isIdentifier(propiedad.name) || ts.isStringLiteral(propiedad.name)),
      'las opciones de fetch deben tener propiedades explícitas');
    return { nombre: propiedad.name.text, valor: propiedad.initializer };
  });
  const metodo = unico(propiedades.filter(propiedad => propiedad.nombre === 'method'), 'method de fetch').valor;
  assert(ts.isStringLiteral(metodo) && metodo.text === 'POST', 'el transporte GraphQL debe usar POST');
  const inicializador = unico(propiedades.filter(propiedad => propiedad.nombre === 'body'), 'body de fetch').valor.getText();
  assert.deepEqual(tokens(inicializador), tokens('JSON.stringify({ query: operacion, variables })'));
  // Cada nombre de la envoltura se usa solo al serializar el cuerpo efectivo.
  for (const nombre of ['JSON', 'operacion', 'variables']) {
    unico(internos.filter(ts.isIdentifier).filter(nodo => nodo.text === nombre), `uso de ${nombre} en consultar`);
  }
  return inicializador;
}
