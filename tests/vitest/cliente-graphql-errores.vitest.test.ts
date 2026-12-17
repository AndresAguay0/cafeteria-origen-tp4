import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { crearMockFetch } from './helpers/doubles';

const archivo = resolve('src/public/js/graphql.js');
const script = readFileSync(archivo, 'utf8');
const crearPedido = 'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';
const consultarYo = 'query ConsultarYo { yo { id } }';
const detalle = 'DETALLE_PRIVADO_DEL_SERVIDOR';

function errorServidor(code?: string, message?: unknown) {
  return {
    message,
    extensions: { code, stacktrace: [detalle], extra: detalle },
    cause: detalle,
    stack: detalle,
    path: [detalle],
  };
}

async function comprobarRechazo(
  status: number,
  cuerpo: Record<string, unknown>,
  code: string,
  message: string,
  operacion = consultarYo
) {
  const fetch = crearMockFetch();
  fetch.mockResolvedValue(Response.json(cuerpo, { status }));
  // Compartir el constructor nativo permite comprobar instanceof entre contextos.
  const entorno: {
    fetch: typeof fetch;
    Error: ErrorConstructor;
    Headers: typeof Headers;
    consultar?: (query: string, variables: Record<string, unknown>) => Promise<unknown>;
  } = { fetch, Error, Headers };
  runInNewContext(script, entorno, { filename: archivo });
  if (!entorno.consultar) throw new Error('Falta globalThis.consultar');
  const variables = operacion === crearPedido
    ? { input: { items: [{ productoId: '3', cantidad: 2 }] } }
    : {};
  const resultado = entorno.consultar(operacion, variables);
  await expect(resultado).rejects.toBeInstanceOf(Error);
  const error: unknown = await resultado.catch((motivo: unknown) => motivo);
  if (!(error instanceof Error)) throw new Error('Se esperaba un Error nativo');
  expect(error.message).toBe(message);
  expect(error).toHaveProperty('extensions.code', code);
  expect(Object.getOwnPropertyNames(error).filter(k => !['message', 'stack'].includes(k)))
    .toEqual(['extensions']);
  expect(error).toHaveProperty('extensions', { code });
  expect(error.stack ?? '').not.toContain(detalle);
  expect(JSON.stringify(error)).not.toContain(detalle);
}

test('CA-6: CrearPedido rechaza BAD_USER_INPUT con data null y HTTP 200', async () => {
  const mensaje = 'La cantidad del pedido es inválida.';
  const errors = [errorServidor('BAD_USER_INPUT', mensaje)];
  await comprobarRechazo(200, { data: null, errors }, 'BAD_USER_INPUT', mensaje, crearPedido);
});

const mensajes = [
  ['UNAUTHENTICATED', 'Volvé a ingresar al sitio.'],
  ['FORBIDDEN', '  Esta acción requiere otro rol.  '],
  ['NOT_FOUND', 'No encontramos ese pedido.'],
  ['TOO_MANY_REQUESTS', 'Esperá antes de consultar de nuevo.'],
];

test.each(mensajes)('CA-7: conserva %s y el mensaje público original', async (code, mensaje) => {
  const errors = [errorServidor(code, mensaje)];
  await comprobarRechazo(200, { errors }, code, mensaje);
});

test.each([400, 405])('CA-8: conserva el error GraphQL pese al HTTP %i', async status => {
  const mensaje = 'Revisá los datos de la operación.';
  const errors = [errorServidor('BAD_USER_INPUT', mensaje)];
  await comprobarRechazo(status, { errors }, 'BAD_USER_INPUT', mensaje);
});

test('CA-9: rechaza los datos parciales y conserva solo el primer error', async () => {
  const mensaje = 'No tenés permiso para consultar este usuario.';
  const errors = [errorServidor('FORBIDDEN', mensaje), errorServidor('NOT_FOUND', 'No disponible.')];
  await comprobarRechazo(200, { data: { yo: null }, errors }, 'FORBIDDEN', mensaje);
});

const invalidos: [string, unknown][] = [
  ['ausente', undefined],
  ['de otro tipo', { detalle }],
  ['vacío', ''],
  ['con espacios en blanco', ' \t\n '],
];

for (const code of ['BAD_USER_INPUT', ...mensajes.map(([codigo]) => codigo)]) {
  test.each(invalidos)(`CA-12: conserva ${code} con mensaje %s`, async (_, valor) => {
    const errors = [errorServidor(code, valor)];
    await comprobarRechazo(200, { errors }, code, 'No se pudo completar la operación.');
  });
}

test.each(['INTERNAL_SERVER_ERROR', 'DESCONOCIDO', undefined])(
  'CA-12: descarta detalles técnicos con código %s',
  async code => {
    const errors = [errorServidor(code, detalle)];
    await comprobarRechazo(200, { errors }, 'INTERNAL_SERVER_ERROR', 'Error interno.');
  }
);

test('CA-12: usa el respaldo interno si faltan las extensiones', async () => {
  const errors = [{ message: detalle, cause: detalle }];
  await comprobarRechazo(200, { errors }, 'INTERNAL_SERVER_ERROR', 'Error interno.');
});
