import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';
import { crearMockFetch } from './helpers/doubles';

const archivo = resolve('src/public/js/graphql.js');
const consultarYo = 'query ConsultarYo { yo { id } }';
const crearPedido = 'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';
const buscarProductos = 'query BuscarProductos($filtro: FiltroProductos) { productos(filtro: $filtro) { id } }';

type Consultar = (operacion: string, variables?: Record<string, unknown>) => Promise<unknown>;

function cargarCliente(data: Record<string, unknown>, documento?: { readonly cookie: string }) {
  const fetch = crearMockFetch();
  fetch.mockImplementation(async () => Response.json({ data }));
  const entorno: { fetch: typeof fetch; Headers: typeof Headers; consultar?: Consultar } = {
    fetch, Headers, ...(documento ? { document: documento } : {}),
  };
  const previas = new Set(Reflect.ownKeys(entorno));
  // Cada script clásico tiene su propio globalThis, sin caché de módulos ni red real.
  if (existsSync(archivo)) {
    runInNewContext(readFileSync(archivo, 'utf8'), entorno, { filename: archivo });
  }
  const consultar = entorno.consultar;
  expect(consultar, 'graphql.js debe publicar globalThis.consultar').toBeTypeOf('function');
  if (!consultar) throw new Error('Falta consultar');

  function solicitud(indice = 0) {
    const [url, opciones] = fetch.mock.calls[indice];
    const cuerpo = opciones?.body;
    if (typeof cuerpo !== 'string') throw new Error('Se esperaba un cuerpo JSON serializado');
    const json: unknown = JSON.parse(cuerpo);
    return { url, opciones, headers: new Headers(opciones?.headers), json };
  }
  return { consultar, fetch, solicitud, nuevas: () => Reflect.ownKeys(entorno).filter(k => !previas.has(k)) };
}

test('CA-1: publica solo las funciones autorizadas y envía un único POST JSON a /graphql', async () => {
  const cliente = cargarCliente({ yo: null });
  await cliente.consultar(consultarYo);
  expect(cliente.nuevas().sort()).toEqual([
    'consultar',
    'subirImagen',
  ]);
  expect(cliente.fetch).toHaveBeenCalledTimes(1);
  const { url, opciones, headers, json } = cliente.solicitud();
  expect(url).toBe('/graphql');
  expect(opciones?.method).toBe('POST');
  expect(headers.get('content-type')).toBe('application/json');
  expect(json).toEqual({ query: consultarYo, variables: {} });
});

test('CA-2: conserva CrearPedido y las cantidades numéricas en variables anidadas', async () => {
  const cliente = cargarCliente({ crearPedido: { id: '8' } });
  const variables = { input: { items: [{ productoId: '3', cantidad: 2 }, { productoId: '5', cantidad: 4 }] } };
  const esperado = structuredClone(variables);
  await cliente.consultar(crearPedido, variables);
  expect(cliente.solicitud().json).toEqual({ query: crearPedido, variables: esperado });
});

test('CA-3: mantiene BuscarProductos idéntica y separa el texto de cada búsqueda', async () => {
  const cliente = cargarCliente({ productos: [] });
  const textos = ['café', 'origen "sur" { filtro }\nsegunda línea'];
  for (const texto of textos) await cliente.consultar(buscarProductos, { filtro: { texto } });
  expect(cliente.fetch).toHaveBeenCalledTimes(2);
  textos.forEach((texto, indice) => {
    expect(cliente.solicitud(indice).json).toEqual({
      query: buscarProductos, variables: { filtro: { texto } },
    });
  });
});

test('CA-4: delega la sesión al navegador sin copiar credenciales en ConsultarYo', async () => {
  // El valor señuelo detecta lecturas y copias sin depender de una sesión real.
  const identificador = 'sesion-simulada-ca4';
  const leerCookie = vi.fn(() => `sid=${identificador}`);
  const cliente = cargarCliente({ yo: { id: '1' } }, {
    get cookie() { return leerCookie(); },
  });
  await cliente.consultar(consultarYo);
  const { url, opciones, headers, json } = cliente.solicitud();
  expect(opciones?.credentials).toBe('same-origin');
  expect(leerCookie).not.toHaveBeenCalled();
  headers.forEach(valor => expect(valor).not.toContain(identificador));
  expect(url).toBe('/graphql');
  expect(json).toEqual({ query: consultarYo, variables: {} });
  expect(headers.has('cookie')).toBe(false);
  expect(headers.has('authorization')).toBe(false);
  expect(headers.has('sid')).toBe(false);
});

test('CA-5: devuelve solo data y conserva yo en null con HTTP 200', async () => {
  const cliente = cargarCliente({ yo: null });
  await expect(cliente.consultar(consultarYo)).resolves.toEqual({ yo: null });
});
