import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';
import { crearMockFetch } from './helpers/doubles';

const archivo = resolve('src/public/js/graphql.js');

type SubirImagen = (
  entrada: Record<string, unknown>,
  csrfToken?: unknown
) => Promise<unknown>;

const entrada = {
  nombre: 'foto.png',
  contenidoBase64: 'AA==',
};

const token = 'token-csrf-simulado';

function cargarCliente() {
  const fetch = crearMockFetch();

  fetch.mockImplementation(async () =>
    Response.json(
      {
        mensaje: 'Archivo subido.',
        url: '/uploads/0123456789abcdef0123456789abcdef.png',
        bytes: 1,
      },
      { status: 201 }
    )
  );

  const leerCookie = vi.fn(() => 'sid=sesion-simulada');
  const guardar = vi.fn();

  const entorno: {
    fetch: typeof fetch;
    Headers: typeof Headers;
    consultar?: unknown;
    subirImagen?: SubirImagen;
    document: object;
    localStorage: object;
    sessionStorage: object;
  } = {
    fetch,
    Headers,
    document: {
      get cookie() {
        return leerCookie();
      },
    },
    localStorage: { setItem: guardar },
    sessionStorage: { setItem: guardar },
  };

  const previas = new Set(Reflect.ownKeys(entorno));

  runInNewContext(
    readFileSync(archivo, 'utf8'),
    entorno,
    { filename: archivo }
  );

  const subirImagen = entorno.subirImagen;

  expect(subirImagen).toBeTypeOf('function');

  if (!subirImagen) {
    throw new Error('Falta globalThis.subirImagen');
  }

  return {
    subirImagen,
    fetch,
    leerCookie,
    guardar,
    nuevas: () =>
      Reflect.ownKeys(entorno)
        .filter(clave => !previas.has(clave)),
  };
}

test('CA-13: realiza un único POST protegido a la ruta de imágenes', async () => {
  const cliente = cargarCliente();

  await cliente.subirImagen(entrada, token);

  expect(cliente.fetch).toHaveBeenCalledTimes(1);

  const [url, opciones] = cliente.fetch.mock.calls[0];

  const headers = new Headers(opciones?.headers);

  expect(url).toBe('/api/admin/imagenes');
  expect(opciones?.method).toBe('POST');

  expect(opciones?.credentials)
    .toBe('same-origin');

  expect(headers.get('content-type'))
    .toBe('application/json');

  expect(headers.get('x-csrf-token'))
    .toBe(token);

  expect(JSON.parse(String(opciones?.body)))
    .toEqual(entrada);
});

test.each([
  undefined,
  null,
  '',
  '   ',
  123,
  true,
  {},
  [],
  'token\r\ninvalido',
])(
  'CA-14: rechaza un token inválido %j sin consultar el servidor',
  async tokenInvalido => {
    const cliente = cargarCliente();

    await expect(
      cliente.subirImagen(entrada, tokenInvalido)
    ).rejects.toMatchObject({
      name: 'Error',
    });

    expect(cliente.fetch)
      .not.toHaveBeenCalled();
  }
);

test('CA-17: publica exclusivamente las funciones autorizadas', () => {
  const cliente = cargarCliente();

  expect(cliente.nuevas().sort()).toEqual([
    'consultar',
    'subirImagen',
  ]);
});

test('CA-17: ignora campos adicionales y no permite modificar la ruta', async () => {
  const cliente = cargarCliente();

  await cliente.subirImagen(
    {
      ...entrada,
      ruta: '/otra-ruta',
      metodo: 'DELETE',
      csrfToken: 'otro-token',
      usuarioId: '99',
    },
    token
  );

  expect(cliente.fetch).toHaveBeenCalledTimes(1);

  const [url, opciones] = cliente.fetch.mock.calls[0];

  expect(url).toBe('/api/admin/imagenes');

  expect(opciones?.method).toBe('POST');

  expect(JSON.parse(String(opciones?.body)))
    .toEqual(entrada);

  expect(
    new Headers(opciones?.headers)
      .get('x-csrf-token')
  ).toBe(token);
});

test('CA-17: no lee la cookie ni persiste el token', async () => {
  const cliente = cargarCliente();

  await cliente.subirImagen(entrada, token);

  expect(cliente.leerCookie)
    .not.toHaveBeenCalled();

  expect(cliente.guardar)
    .not.toHaveBeenCalled();

  expect(cliente.fetch)
    .toHaveBeenCalledTimes(1);

  const [, opciones] = cliente.fetch.mock.calls[0];

  const headers = new Headers(opciones?.headers);

  expect(headers.has('cookie')).toBe(false);
  expect(headers.has('authorization')).toBe(false);
  expect(headers.has('sid')).toBe(false);

  expect(String(opciones?.body))
    .not.toContain(token);
});