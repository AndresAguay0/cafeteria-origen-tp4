import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'graphql';
import ts from 'typescript';
import { extraerCuerpoGraphQL, nodosJavaScript, tokens, unico } from './transporte-documentos-frontend';

const directorio = join(__dirname, '../src/public/js');
const fuentes = new Map<string, ts.Node[]>();

for (const archivo of readdirSync(directorio, { recursive: true, encoding: 'utf8' })) {
  if (!archivo.endsWith('.js')) continue;
  const texto = readFileSync(join(directorio, archivo), 'utf8');
  fuentes.set(archivo, nodosJavaScript(archivo, texto));
}

function declaraciones(archivo: string, nombre: string) {
  return fuentes.get(archivo)!.filter(ts.isVariableDeclaration)
    .filter(n => n.name.getText() === nombre);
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

extraerCuerpoGraphQL(fuentes.get('graphql.js')!);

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

// frontend-carrito-pedidos, CA-12 y CA-21.
export const crear = real('app.js', 'crearPedido', ', { input }', `mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) { id estado total mesa { numero } }
}`);
export const consultar = real('app.js', 'consultarPedido', ', { id }', `query ConsultarPedido($id: ID!) {
  pedido(id: $id) { id estado mesa { numero } items { producto { nombre } cantidad subtotal } total }
}`);

// frontend-resenas, consulta y publicación. CA-19.
export const resenas = real(
  'app.js',
  'consultaResenas',
  ', { limit: 50 }',
  `query ConsultarResenas($limit: Int!) {
    resenas(limit: $limit) {
      autor
      texto
      puntaje
    }
  }`
);

export const publicar = real(
  'app.js',
  'mutacionResena',
  ', { texto, puntaje: Number(puntajeOriginal), }',
  `mutation PublicarResena($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) {
      id
    }
  }`
);
