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

const imagenConfirmada = {
  url: '/uploads/0123456789abcdef0123456789abcdef.png',
  bytes: 1,
};

test('CA-15: confirma una respuesta válida HTTP 201', async () => {
  const cliente = cargarCliente();

  await expect(
    cliente.subirImagen(entrada, token)
  ).resolves.toEqual(imagenConfirmada);
});

test.each([
  null,
  [],
  {},
  { url: imagenConfirmada.url },
  { ...imagenConfirmada, url: null },
  { ...imagenConfirmada, url: '' },
  { ...imagenConfirmada, url: 'https://ejemplo.test/foto.png' },
  { ...imagenConfirmada, url: '//ejemplo.test/foto.png' },
  { ...imagenConfirmada, url: '/otra-ruta/foto.png' },
  { ...imagenConfirmada, url: '/uploads/../foto.png' },
  { ...imagenConfirmada, url: '/uploads/foto.svg' },
  { ...imagenConfirmada, url: '/uploads/foto.html' },
  { ...imagenConfirmada, url: imagenConfirmada.url + '?x=1' },
  { ...imagenConfirmada, bytes: 0 },
  { ...imagenConfirmada, bytes: -1 },
  { ...imagenConfirmada, bytes: 1.5 },
  { ...imagenConfirmada, bytes: 716801 },
  { ...imagenConfirmada, bytes: '1' },
])(
  'CA-15: rechaza una confirmación inválida %j',
  async cuerpo => {
    const cliente = cargarCliente();

    cliente.fetch.mockResolvedValueOnce(
      Response.json(cuerpo, { status: 201 })
    );

    await expect(
      cliente.subirImagen(entrada, token)
    ).rejects.toMatchObject({
      name: 'Error',
      message: 'Respuesta inválida del servidor.',
    });

    expect(cliente.fetch)
      .toHaveBeenCalledTimes(1);
  }
);

test.each(['png', 'jpg', 'webp'])(
  'CA-15: admite una URL autorizada con extensión %s',
  async extension => {
    const cliente = cargarCliente();

    const resultado = {
      url: '/uploads/0123456789abcdef0123456789abcdef.'
        + extension,
      bytes: 716800,
    };

    cliente.fetch.mockResolvedValueOnce(
      Response.json(resultado, { status: 201 })
    );

    await expect(
      cliente.subirImagen(entrada, token)
    ).resolves.toEqual(resultado);
  }
);

test.each([
  [401, 'UNAUTHENTICATED'],
  [403, 'FORBIDDEN'],
] as const)(
  'CA-16: identifica HTTP %i como %s',
  async (status, codigo) => {
    const cliente = cargarCliente();

    cliente.fetch.mockResolvedValueOnce(
      Response.json(
        { error: 'Detalle interno confidencial' },
        { status }
      )
    );

    await expect(
      cliente.subirImagen(entrada, token)
    ).rejects.toMatchObject({
      name: 'Error',
      extensions: { code: codigo },
    });

    expect(cliente.fetch)
      .toHaveBeenCalledTimes(1);
  }
);

test.each([200, 400, 404, 413, 429, 500, 503])(
  'CA-16: rechaza HTTP %i sin exponer detalles ni reintentar',
  async status => {
    const cliente = cargarCliente();

    cliente.fetch.mockResolvedValueOnce(
      Response.json(
        { error: 'Detalle interno confidencial' },
        { status }
      )
    );

    await expect(
      cliente.subirImagen(entrada, token)
    ).rejects.toMatchObject({
      name: 'Error',
      message: 'No se pudo completar la subida.',
    });

    expect(cliente.fetch)
      .toHaveBeenCalledTimes(1);
  }
);

test('CA-16: protege los detalles de un fallo de red', async () => {
  const cliente = cargarCliente();

  cliente.fetch.mockRejectedValueOnce(
    new Error('Detalle privado de conexión')
  );

  await expect(
    cliente.subirImagen(entrada, token)
  ).rejects.toMatchObject({
    name: 'Error',
    message: 'No se pudo conectar con el servidor.',
  });

  expect(cliente.fetch)
    .toHaveBeenCalledTimes(1);
});

test('CA-16: rechaza JSON ilegible sin reintentar', async () => {
  const cliente = cargarCliente();

  cliente.fetch.mockResolvedValueOnce(
    new Response('JSON inválido', { status: 201 })
  );

  await expect(
    cliente.subirImagen(entrada, token)
  ).rejects.toMatchObject({
    name: 'Error',
    message: 'Respuesta inválida del servidor.',
  });

  expect(cliente.fetch)
    .toHaveBeenCalledTimes(1);
});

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