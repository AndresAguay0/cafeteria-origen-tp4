import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'graphql';
import ts from 'typescript';

const directorio = join(__dirname, '../src/public/js');
const pendientes = /\b(?:CrearPedido|ConsultarPedido|ConsultarResenas|PublicarResena)\b/;
const fuentes = new Map<string, ts.Node[]>();

for (const archivo of readdirSync(directorio, { recursive: true, encoding: 'utf8' })) {
  if (!archivo.endsWith('.js')) continue;
  const texto = readFileSync(join(directorio, archivo), 'utf8');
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
  fuentes.set(archivo, nodos);
}

function unico<T>(nodos: T[], nombre: string): T {
  assert.equal(nodos.length, 1, nombre + ': se esperaba una única coincidencia');
  return nodos[0];
}

function declaraciones(archivo: string, nombre: string) {
  return fuentes.get(archivo)!.filter(ts.isVariableDeclaration)
    .filter(n => n.name.getText() === nombre);
}

// Comparar los tokens de las invocaciones sin depender de saltos de línea o sangría.
function tokens(texto: string): string[] {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, texto);
  const resultado: string[] = [];
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) resultado.push(scanner.getTokenText());
  return resultado;
}

function real(archivo: string, nombre: string, argumentos: string, contrato: string): string {
  const declaracion = unico(declaraciones(archivo, nombre), nombre);
  assert(ts.isVariableDeclarationList(declaracion.parent) && (declaracion.parent.flags & ts.NodeFlags.Const));
  const literal = declaracion.initializer;
  assert(literal && ts.isStringLiteralLike(literal), nombre);
  const llamadas = fuentes.get(archivo)!.filter(ts.isCallExpression)
    .filter(n => n.expression.getText() === 'globalThis.consultar' && n.arguments[0]?.getText() === nombre);
  const llamada = unico(llamadas, nombre);
  assert.deepEqual(tokens(llamada.getText()), tokens('globalThis.consultar(' + nombre + argumentos + ')'));
  assert.deepEqual(parse(literal.text, { noLocation: true }), parse(contrato, { noLocation: true }), nombre);
  return literal.text;
}

const cuerpo = fuentes.get('graphql.js')!.filter(ts.isPropertyAssignment)
  .filter(n => n.name.getText() === 'body');
assert.deepEqual(tokens(unico(cuerpo, 'body').initializer.getText()),
  tokens('JSON.stringify({ query: operacion, variables })'));

const filtro = unico(declaraciones('app.js', 'filtro'), 'filtro').parent.parent;
assert(ts.isVariableStatement(filtro) && ts.isBlock(filtro.parent));
const bloque = filtro.parent.statements;
const inicio = bloque.indexOf(filtro);
assert.deepEqual(tokens(bloque.slice(inicio, inicio + 5).map(n => n.getText()).join('\n')), tokens(`
  const filtro = {};
  if (estado.tipo) filtro.tipo = tiposCatalogo[estado.tipo];
  if (estado.variedad) filtro.origen = estado.variedad;
  if (estado.q) filtro.texto = estado.q;
  const variables = Object.keys(filtro).length ? { filtro } : {};
`));
assert.deepEqual(tokens(unico(declaraciones('barra.js', 'destino'), 'destino').getText()),
  tokens("destino = pendientes ? 'EN_PREPARACION' : 'LISTO'"));

const columna = 'id estado mesa { numero } items { cantidad producto { nombre } }';
export const barra = real('barra.js', 'consultaBarra',
  ", { estadoPendientes: 'PENDIENTE', estadoPreparacion: 'EN_PREPARACION', limit: 50, }",
  `query ConsultarBarra($estadoPendientes: EstadoPedido!, $estadoPreparacion: EstadoPedido!, $limit: Int!) {
    pendientes: pedidos(estado: $estadoPendientes, limit: $limit, orden: ASC) { ${columna} }
    enPreparacion: pedidos(estado: $estadoPreparacion, limit: $limit, orden: ASC) { ${columna} }
  }`);
export const cambiar = real('barra.js', 'mutacionBarra', ', { id: pedido.id, estado: destino, }',
  `mutation CambiarEstadoBarra($id: ID!, $estado: EstadoPedido!) {
    cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
  }`);
export const catalogo = real('app.js', 'obtenerCatalogo', ', variables',
  `query ObtenerCatalogo($filtro: FiltroProductos) {
    productos(filtro: $filtro) { id nombre tipo tamanio variedad { nombre } descripcion precio }
  }`);
export const sesion = real('sesion.js', 'consulta', '',
  'query ConsultarSesion { yo { id usuario nombre rol } }');
export const iniciar = real('sesion.js', 'iniciarSesion', ', { usuario, contrasena }',
  `mutation IniciarSesion($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }`);
export const cerrar = real('sesion.js', 'cerrarSesion', '', 'mutation CerrarSesion { logout }');

// frontend-carrito-pedidos, CA-12 y CA-21. Sustituir por extracción al integrar el cliente.
export const crear = `mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) { id estado total mesa { numero } }
}`;
export const consultar = `query ConsultarPedido($id: ID!) {
  pedido(id: $id) { id estado mesa { numero } items { producto { nombre } cantidad subtotal } total }
}`;

// frontend-resenas, design.md, consulta y publicación.
export const resenas = 'query ConsultarResenas($limit: Int!) { resenas(limit: $limit) { autor texto puntaje } }';
export const publicar = `mutation PublicarResena($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id }
}`;
