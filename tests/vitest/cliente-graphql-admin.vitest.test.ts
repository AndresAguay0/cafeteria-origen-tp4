import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { expect, test, vi } from 'vitest';

const fuente = readFileSync('src/public/js/admin.js', 'utf8').replaceAll('\r\n', '\n');
const archivo = ts.createSourceFile('admin.js', fuente, ts.ScriptTarget.Latest, true);
const constantes = new Map<string, string>();
const llamadas: ts.CallExpression[] = [];
const posiciones = new Map([
  ['consultarVista', 1],
  ['ejecutarEscrituraProducto', 0],
  ['globalThis.consultar', 0],
]);

function recorrer(nodo: ts.Node) {
  if (ts.isVariableDeclarationList(nodo) && nodo.flags & ts.NodeFlags.Const) {
    for (const { name, initializer } of nodo.declarations) {
      if (initializer && ts.isStringLiteralLike(initializer) && /^\s*(query|mutation)\s/.test(initializer.text)) {
        constantes.set(name.getText(), initializer.text);
      }
    }
  }
  if (ts.isCallExpression(nodo) && posiciones.has(nodo.expression.getText())) {
    llamadas.push(nodo);
  }
  ts.forEachChild(nodo, recorrer);
}
recorrer(archivo);

const usos = llamadas.flatMap(llamada => {
  const consumidor = llamada.expression.getText();
  const indice = posiciones.get(consumidor)!;
  const argumento = llamada.arguments[indice];
  // Ambos helpers reenvían el parámetro documento al cliente.
  if (consumidor === 'globalThis.consultar' && argumento.getText() === 'documento') return [];
  const referencia = ts.isIdentifier(argumento) && constantes.has(argumento.text);
  const texto = ts.isStringLiteralLike(argumento) ? argumento.text : constantes.get(argumento.getText()) ?? '';
  const nombre = /^\s*(?:query|mutation)\s+(\w+)/.exec(texto)?.[1];
  const variables = llamada.arguments[indice + 1]?.getText() ?? '';
  const vista = indice === 1 ? llamada.arguments[0].getText() : '';
  const huella = createHash('sha256').update(texto).digest('hex');
  return [{ referencia, vinculo: [nombre, consumidor, indice, vista, variables, huella] }];
});

// Línea base de 63fd2da: operación, consumidor, posición, vista, variables y SHA-256.
const originales = [
  ["ConsultarResumenAdmin","consultarVista",1,"'resumen'","{ limit: 5 }","578e2189036c747a01bbcbd5d654f493a3ed3fee680c7ef6fcb6733277632207"],
  ["ConsultarPedidosAdmin","consultarVista",1,"'pedidos'","{ limit: 50 }","f5f69d0a99cdacecb17b1d703f4b8be65c5feeeb3ba5f01325ba62c457105f3f"],
  ["CambiarEstadoAdmin","globalThis.consultar",0,"","{\n          id,\n          estado: destino,\n        }","2512477f9c73d766cc3623eb26b0dddcfd75826625616c0857604d3327824c34"],
  ["ConsultarProductosAdmin","consultarVista",1,"'productos'","{ limit: 50 }","8b3dbfff6232be42fdaa709bf79c3c2e3d67306ee5c58d877ef214de8157fa83"],
  ["ConsultarProductoEdicion","globalThis.consultar",0,"","{ id }","f2703a3e6bc7a5bc99a24448774e556dd0473c5e17e46d07dca95c3c44f57382"],
  ["CrearProductoAdmin","ejecutarEscrituraProducto",0,"","{ input }","06459eaf3f712b56491661924b61b8268871b88dff3738e13d0eb28d9d027e6d"],
  ["ActualizarProductoAdmin","ejecutarEscrituraProducto",0,"","{ id, input }","987e681f727b2ca4bfadb530510d130d417fe9d2231eb974b5c88ceda60bf10a"],
  ["EliminarProductoAdmin","ejecutarEscrituraProducto",0,"","{ id }","f98278c5018852e3796a5084c719a9decc6d486976b4e7228c21166fc65fb6f4"],
  ["ObtenerCsrfToken","globalThis.consultar",0,"","","673019752d0ea30c3c4b6470ab9856cf5aa53421255684ae2eca2d7ec259d218"],
  ["ConsultarReportesAdmin","consultarVista",1,"'reportes'","variables","e82cf9ccd630e427c9c9d535c916bf4696483b5103bc998c7e7fcd3f839c779b"],
  ["ConsultarVentasPorOrigen","consultarVista",1,"'reportes'","variables","b857e3d6638b43737acb1c0511fdd80c178392ba97000f1a01e79e58b038055d"],
  ["ConsultarUsuariosAdmin","consultarVista",1,"'usuarios'","{}","076691309690d9e13166affc3b23e975b3c0051d5e7ea5043561ccc3bf284fa0"],
  ["CambiarRolAdmin","globalThis.consultar",0,"","{\n          usuarioId: id,\n          rol: destino,\n        }","13fdae76672f8ee5e16431e121bc641564c366605b99c24d5e65cd82b900ce4a"],
  ["ConsultarResenasAdmin","consultarVista",1,"'resenas'","{ limit: 50 }","965be562c34f2a87c288033ee03196444d08dcfc71f469316f17e1f4c27da150"],
  ["EliminarResenaAdmin","globalThis.consultar",0,"","{ id }","4b2b0027fab87285419547c3ceee4a0c07a7c068478ac89ab990a8a407915603"],
  ["ProbarConexionAdmin","globalThis.consultar",0,"","{ host }","9047260b84f78ea445cd1a658549fc8101511da8aa29d0222c729f565a8dfcad"],
];

test('CA-18 R3: cada operación administrativa se declara con const', () => {
  const nombres = [...constantes.values()].map(texto => texto.trim().split(/[\s(]/)[1]);
  expect(nombres.sort()).toEqual(originales.map(fila => fila[0]).sort());
});

test('CA-18 R4: los consumidores reciben referencias a constantes', () => {
  expect(usos.filter(uso => !uso.referencia).map(uso => uso.vinculo[0])).toEqual([]);
});

test('CA-18 R5: conserva los 16 documentos literales, consumidores y variables', () => {
  expect(usos.map(uso => uso.vinculo)).toEqual(originales);
});

test('CA-18 R6: la subida exige CSRF y conserva el transporte protegido sin reintento', async () => {
  const fetch = vi.fn(async () => new Response(null, { status: 403 }));
  const entrada = { nombre: 'foto.png', contenidoBase64: 'YQ==' };
  const cliente = readFileSync('src/public/js/graphql.js', 'utf8');
  const subir: (imagen: typeof entrada, token: string) => Promise<unknown> =
    runInNewContext(cliente + '\nglobalThis.subirImagen', { fetch });

  await expect(subir(entrada, ' ')).rejects.toThrow(/CSRF/);
  expect(fetch).not.toHaveBeenCalled();
  await expect(subir(entrada, 'token')).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith('/api/admin/imagenes', {
    method: 'POST',
    credentials: 'same-origin',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'token' },
    body: JSON.stringify(entrada),
  });
});
