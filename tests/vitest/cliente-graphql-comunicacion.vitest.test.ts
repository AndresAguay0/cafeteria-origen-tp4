import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isNativeError } from 'node:util/types';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { crearMockFetch } from './helpers/doubles';

const archivo = resolve('src/public/js/graphql.js');
const script = readFileSync(archivo, 'utf8');
const consultarYo = 'query ConsultarYo { yo { id } }';
const detalle = 'DETALLE_PRIVADO_DE_COMUNICACION';
const respuestaInvalida = 'Respuesta inválida del servidor.';

async function comprobarFalloLocal(fetch: typeof globalThis.fetch, mensaje: string) {
  const entorno: {
    fetch: typeof globalThis.fetch;
    Headers: typeof Headers;
    consultar?: (operacion: string) => Promise<unknown>;
  } = { fetch, Headers };
  runInNewContext(script, entorno, { filename: archivo });
  if (!entorno.consultar) throw new Error('Falta globalThis.consultar');

  const resultado = entorno.consultar(consultarYo);
  // Los errores nativos del script aislado tienen otro prototipo en Node.
  await expect(resultado).rejects.toSatisfy(isNativeError);
  const error: unknown = await resultado.catch((motivo: unknown) => motivo);
  if (!isNativeError(error)) throw new Error('Se esperaba un Error nativo');
  expect(error.message).toBe(mensaje);
  expect(error).not.toHaveProperty('extensions');
  expect(error).not.toHaveProperty('cause');
  expect(error.stack ?? '').not.toContain(detalle);
  expect(JSON.stringify(error)).not.toContain(detalle);
  return error;
}

test('CA-10: rechaza el fallo de red sin reenviar la excepción original', async () => {
  const fetch = crearMockFetch();
  const original = new TypeError(detalle);
  fetch.mockRejectedValue(original);
  const error = await comprobarFalloLocal(fetch, 'No se pudo conectar con el servidor.');
  expect(error).not.toBe(original);
});

test('CA-11: rechaza JSON ilegible sin exponer el cuerpo ni el error de parseo', async () => {
  const fetch = crearMockFetch();
  fetch.mockResolvedValue(new Response(`<html>${detalle}</html>`));
  await comprobarFalloLocal(fetch, respuestaInvalida);
});

const data = { yo: null };
const errorGraphQL = { message: detalle, extensions: { code: 'FORBIDDEN' } };
const casos: [string, number, unknown][] = [
  ['cuerpo nulo', 200, null],
  ['cuerpo escalar', 200, detalle],
  ['cuerpo de tipo arreglo', 200, [detalle]],
  ['sin data ni errors', 200, {}],
  ['sin data y con errors vacío', 200, { errors: [] }],
  ['data nulo', 200, { data: null }],
  ['data escalar', 200, { data: detalle }],
  ['data de tipo arreglo', 200, { data: [detalle] }],
  ['errors nulo', 200, { data, errors: null }],
  ['errors de tipo objeto', 200, { data, errors: errorGraphQL }],
  ['errors de tipo cadena', 200, { data, errors: detalle }],
  ['errors con entrada nula', 200, { data, errors: [null] }],
  ['errors con entrada escalar', 200, { data, errors: [detalle] }],
  ['errors con arreglo anidado', 200, { data, errors: [[]] }],
  ['errors con segunda entrada inválida', 200, { data, errors: [errorGraphQL, null] }],
  ['HTTP 400 con datos sin errores', 400, { data }],
  ['HTTP 500 con datos y errors vacío', 500, { data, errors: [] }],
];

test.each(casos)('CA-11: rechaza %s', async (_, status, cuerpo) => {
  const fetch = crearMockFetch();
  fetch.mockResolvedValue(Response.json(cuerpo, { status }));
  await comprobarFalloLocal(fetch, respuestaInvalida);
});
