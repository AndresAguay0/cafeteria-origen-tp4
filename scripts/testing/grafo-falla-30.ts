import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import ts from 'typescript';
import { archivoFalla30 } from './registro-falla-30';

// Fuentes de los consumidores de acc8533, con finales de línea normalizados.
// La rama histórica se excluye únicamente con ese punto de entrada revisado.
const fuentes = new Map([
  [archivoFalla30, '958326ef6e1020f22e293e1c1eedf6365b2a450e377712e08ed50d979fd0bb42'],
  ['tests/falla-30.ts', '2f59d8e06a6cb201a9cf6502ea5b313e64408b4aeae80ffab122b04a2fe0870f'],
  ['tests/falla-30-recursos.ts', 'b24698ddd30d5df57a69458448d7b0d4f382ec63024ee4759726422d25504bc5'],
]);
export const modulosFalla30 = Object.freeze([
  'node:child_process',
  'node:fs',
  'node:module',
  'node:worker_threads',
  'scripts/testing/confinamiento-imagenes-tp4.ts',
  'scripts/testing/precarga-conexion-tp4.ts',
  '@apollo/server',
  '@apollo/server/express4',
  '@apollo/server/plugin/disabled',
  'bcryptjs',
  'child_process',
  'crypto',
  'dataloader',
  'express',
  'express-rate-limit',
  'fs',
  'graphql',
  'helmet',
  'node:async_hooks',
  'node:child_process',
  'node:crypto',
  'node:events',
  'node:fs',
  'node:http',
  'node:module',
  'node:net',
  'node:path',
  'node:test',
  'node:util',
  'node:worker_threads',
  'path',
  'pg',
  'scripts/testing/admision-seguridad.ts',
  'scripts/testing/bootstrap-reserva.ts',
  'scripts/testing/ciclo-http-seguridad.ts',
  'scripts/testing/confinamiento-imagenes-tp4.ts',
  'scripts/testing/precarga-conexion-tp4.ts',
  'scripts/testing/registro-falla-30.ts',
  'scripts/testing/registro-seguridad-node.ts',
  'scripts/testing/transporte-http-seguridad.ts',
  'src/app.ts',
  'src/catalogo.ts',
  'src/config.ts',
  'src/db.ts',
  'src/estadosPedido.ts',
  'src/graphql/contexto.ts',
  'src/graphql/loaders.ts',
  'src/graphql/maximaProfundidad.ts',
  'src/graphql/maximoAlias.ts',
  'src/graphql/maximoCosto.ts',
  'src/graphql/resolvers/index.ts',
  'src/graphql/resolvers/mesa.ts',
  'src/graphql/resolvers/mutation.ts',
  'src/graphql/resolvers/pedido.ts',
  'src/graphql/resolvers/producto.ts',
  'src/graphql/resolvers/query.ts',
  'src/graphql/resolvers/reporte.ts',
  'src/graphql/resolvers/resena.ts',
  'src/graphql/resolvers/usuario.ts',
  'src/graphql/schema.graphql',
  'src/graphql/seguridad.ts',
  'src/graphql/servidor.ts',
  'src/graphql/tipoProducto.ts',
  'src/graphql/validacion.ts',
  'src/middleware/auth.ts',
  'src/middleware/csrf.ts',
  'src/middleware/errores.ts',
  'src/middleware/limiteLogin.ts',
  'src/middleware/sesion.ts',
  'src/routes/admin.routes.ts',
  'src/routes/auth.routes.ts',
  'src/routes/comentarios.routes.ts',
  'src/routes/debug.routes.ts',
  'src/routes/pedidos.routes.ts',
  'src/routes/productos.routes.ts',
  'src/routes/reportes.routes.ts',
  'src/services/catalogo.service.ts',
  'src/services/comentarios.service.ts',
  'src/services/conexion.service.ts',
  'src/services/errores.ts',
  'src/services/pedidos.service.ts',
  'src/services/reportes.service.ts',
  'src/services/sesion.service.ts',
  'src/services/usuarios.service.ts',
  'src/testing/aislamiento.ts',
  'src/testing/arranque.ts',
  'src/testing/operaciones-reserva.ts',
  'src/testing/proveedor-conexiones-reservadas.ts',
  'src/testing/reserva-exclusiva.ts',
  'src/testing/vigencia-http-reservada.ts',
  'supertest',
  'tests/falla-30-recursos.ts',
  'tests/falla-30.ts',
  'tests/seguridad-graphql.test.ts',
  'tests/usuario-exclusivo.ts',
  'zod',
]);

const fixture = 'tests/usuario-exclusivo.ts';

function dependencias(arbol: ts.SourceFile) {
  const rutas = new Set<string>();
  let historicos = 0;
  function agregar(nodo: ts.Node | undefined) {
    if (!nodo || !ts.isStringLiteralLike(nodo)) throw new Error('Dependencia dinámica sin acreditar.');
    rutas.add(nodo.text);
  }
  function visitar(nodo: ts.Node) {
    if (arbol.fileName === archivoFalla30 && ts.isFunctionDeclaration(nodo) && nodo.name?.text === 'registrarHistoricos') {
      function contar(hijo: ts.Node) {
        if (ts.isCallExpression(hijo) && ts.isIdentifier(hijo.expression) && hijo.expression.text === 'test') historicos++;
        ts.forEachChild(hijo, contar);
      }
      contar(nodo);
      return;
    }
    if (ts.isImportDeclaration(nodo)) {
      const clausula = nodo.importClause;
      if (!clausula?.isTypeOnly && (clausula?.name || !clausula?.namedBindings ||
          !ts.isNamedImports(clausula.namedBindings) || clausula.namedBindings.elements.some(e => !e.isTypeOnly))) {
        agregar(nodo.moduleSpecifier);
      }
    } else if (ts.isExportDeclaration(nodo) && !nodo.isTypeOnly && nodo.moduleSpecifier) {
      agregar(nodo.moduleSpecifier);
    } else if (ts.isCallExpression(nodo) && (nodo.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(nodo.expression) && nodo.expression.text === 'require'))) {
      agregar(nodo.arguments[0]);
    }
    ts.forEachChild(nodo, visitar);
  }
  visitar(arbol);
  return { rutas, historicos };
}

export async function acreditarFuentesFalla30(leer: (ruta: string) => Promise<string>, vigencia: AbortSignal) {
  const modulos = new Set<string>();
  const pendientes = new Map<string, string>();
  let historicos = 0;
  async function leerFuente(ruta: string) {
    vigencia.throwIfAborted();
    const codigo = (await leer(ruta)).replace(/\r\n/g, '\n');
    vigencia.throwIfAborted();
    const huella = fuentes.get(ruta);
    if (huella && huella !== createHash('sha256').update(codigo).digest('hex')) throw new Error('Fuente de C sin acreditar.');
    return codigo;
  }
  try {
    pendientes.set(archivoFalla30, await leerFuente(archivoFalla30));
    for (const [archivo, codigo] of pendientes) {
      modulos.add(archivo);
      const observado = dependencias(ts.createSourceFile(archivo, codigo, ts.ScriptTarget.Latest));
      historicos += observado.historicos;
      for (const ruta of observado.rutas) {
        if (!ruta.startsWith('.')) {
          modulos.add(ruta);
          continue;
        }
        const absoluta = posix.join(posix.dirname(archivo), ruta);
        if (!absoluta.startsWith('src/') && !absoluta.startsWith('scripts/testing/') &&
            absoluta !== fixture.slice(0, -3) && !fuentes.has(absoluta + '.ts')) return;
        for (const candidato of [absoluta + '.ts', absoluta + '/index.ts']) {
          if (pendientes.has(candidato)) break;
          try {
            pendientes.set(candidato, await leerFuente(candidato));
            break;
          } catch (error) {
            if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT') || candidato.endsWith('/index.ts')) throw error;
          }
        }
      }
    }
    const esquema = 'src/graphql/schema.graphql';
    await leerFuente(esquema);
    modulos.add(esquema);
    if (historicos !== 25 || modulos.size !== modulosFalla30.length || !modulosFalla30.every(ruta => modulos.has(ruta))) return;
    return { modulos: Object.freeze([...modulos].sort()), historicos };
  } catch {
    return;
  }
}
