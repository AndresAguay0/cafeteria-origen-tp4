import assert from 'node:assert/strict';
import type { QueryResult } from 'pg';
import request from 'supertest';
import { expect, onTestFinished, test, vi } from 'vitest';

import app from '../../src/app';
import type { query } from '../../src/db';
import { crearContexto, type Contexto } from '../../src/graphql/contexto';
import { crearSesion, sesiones } from '../../src/middleware/sesion';
import type { Pedido, PedidoItem, Producto, UsuarioSesion } from '../../src/tipos';
import { crearContextoMock, crearMockFuncion } from './helpers/doubles';

type Fila = Pedido | PedidoItem | Producto;
type LeerFilas = (...args: Parameters<typeof query>) => Promise<QueryResult<Fila>>;
const leer = crearMockFuncion<LeerFilas>();

// Apollo y los módulos que carga Vitest deben usar la misma instancia de graphql-js.
vi.mock('graphql', async () => {
  const { createRequire } = await import('node:module');
  return createRequire(__filename)('graphql') as typeof import('graphql');
});

vi.mock('../../src/db', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/db')>(),
  query: (...args: Parameters<typeof query>) => leer(...args),
}));

const producto: Producto = {
  id: 8,
  nombre: 'Café original',
  tipo: 'espresso',
  variedad: 'Brasil',
  tamano: null,
  gramos: null,
  precio_base: 300,
  precio_por_gramo: 0,
  descripcion: '',
  activo: true,
};

const pedidos: Pedido[] = [12, 11].map(id => ({
  id, mesa: '3', cliente: null, estado: 'abierto', total: 300, creado_en: new Date(0),
}));

const lineas: PedidoItem[] = pedidos.map(({ id }) => ({
  id, pedido_id: id, producto_id: producto.id, cantidad: 1,
  precio_unitario: 300, producto_nombre: producto.nombre,
}));

function prepararLecturas() {
  let nombre = producto.nombre;
  const leerProductos = vi.fn((ids: readonly unknown[]): Producto[] =>
    ids.includes(producto.id) ? [{ ...producto, nombre }] : []
  );

  leer.mockImplementation(async (sql, parametros = []) => {
    const [clave] = parametros;
    const ids: readonly unknown[] = Array.isArray(clave) ? clave : [clave];
    let rows: Fila[];
    if (/\bFROM productos\b/i.test(sql)) {
      rows = leerProductos(ids);
    } else if (/\bFROM pedido_items\b/i.test(sql)) {
      rows = lineas.filter(linea => ids.includes(linea.pedido_id));
    } else if (/\bFROM pedidos\b/i.test(sql)) {
      rows = pedidos.filter(pedido => typeof clave !== 'number' || pedido.id === clave);
    } else {
      throw new Error('Consulta inesperada en el doble de pedidos.');
    }
    return { rows, command: 'SELECT', rowCount: rows.length, oid: 0, fields: [] };
  });

  return { leerProductos, renombrar: (nuevoNombre: string) => { nombre = nuevoNombre; } };
}

function iniciarSesionDePrueba() {
  const usuario: UsuarioSesion = { id: 17, username: 'barista', rol: 'barista', nombre: null };
  const { req, res } = crearContextoMock();
  const sid = crearSesion(req, res, usuario);
  onTestFinished(() => { sesiones.delete(sid); });
  return { cookie: `sid=${sid}`, usuario };
}

function crearSolicitud(cookie: string) {
  return crearContexto(crearContextoMock({
    configurarReq: req => { req.headers.cookie = cookie; },
  }));
}

// Contrato observable del contexto para RED, mientras el contexto productivo aún no lo declara.
interface CargadoresPedidos {
  itemsPorPedido: object;
  productoHistorico: { load(id: number): Promise<Pick<Producto, 'id' | 'nombre'> | null> };
  pedidosPorMesa: object;
}

function cargadoresDe(contexto: Contexto): CargadoresPedidos {
  const solicitud: Contexto & { loaders?: CargadoresPedidos } = contexto;
  assert.ok(solicitud.loaders, 'crearContexto debe exponer los cargadores de la solicitud');
  return solicitud.loaders;
}

test('CA-1: comparte la lectura de dos líneas antes y después de despachar el lote', async () => {
  const { leerProductos } = prepararLecturas();
  const { cookie } = iniciarSesionDePrueba();
  const contexto = await crearSolicitud(cookie);
  const { productoHistorico } = cargadoresDe(contexto);
  const [primeraLinea, segundaLinea] = lineas;
  const primeraCarga = productoHistorico.load(primeraLinea.producto_id);
  const segundaCarga = cargadoresDe(contexto).productoHistorico.load(segundaLinea.producto_id);
  expect(leerProductos).not.toHaveBeenCalled();

  const esperado = { id: producto.id, nombre: producto.nombre };
  const resultados = await Promise.all([primeraCarga, segundaCarga]);
  expect(resultados).toMatchObject([esperado, esperado]);
  expect(leerProductos.mock.calls).toEqual([[[producto.id]]]);

  await expect(productoHistorico.load(primeraLinea.producto_id)).resolves.toMatchObject(esperado);
  expect(cargadoresDe(contexto).productoHistorico).toBe(productoHistorico);
  expect(leerProductos.mock.calls).toEqual([[[producto.id]]]);
});

test('CA-2: crea instancias y cachés independientes para dos solicitudes con el mismo sid', async () => {
  const { leerProductos, renombrar } = prepararLecturas();
  const { cookie, usuario } = iniciarSesionDePrueba();
  const primera = await crearSolicitud(cookie);
  const primeros = cargadoresDe(primera);
  await expect(primeros.productoHistorico.load(producto.id)).resolves.toMatchObject({
    id: producto.id, nombre: producto.nombre,
  });
  expect(leerProductos.mock.calls).toEqual([[[producto.id]]]);

  const nuevoNombre = 'Café actualizado';
  renombrar(nuevoNombre);
  const segunda = await crearSolicitud(cookie);
  const segundos = cargadoresDe(segunda);
  expect(primera.usuario).toBe(usuario);
  expect(segunda.usuario).toBe(usuario);
  expect(primera.req).not.toBe(segunda.req);
  expect(primeros).not.toBe(segundos);
  for (const clave of ['itemsPorPedido', 'productoHistorico', 'pedidosPorMesa'] as const) {
    expect(primeros[clave]).toHaveProperty('load', expect.any(Function));
    expect(segundos[clave]).toHaveProperty('load', expect.any(Function));
    expect(primeros[clave]).not.toBe(segundos[clave]);
  }

  await expect(segundos.productoHistorico.load(producto.id)).resolves.toMatchObject({
    id: producto.id, nombre: nuevoNombre,
  });
  await expect(primeros.productoHistorico.load(producto.id)).resolves.toMatchObject({
    id: producto.id, nombre: producto.nombre,
  });
  expect(leerProductos.mock.calls).toEqual([[[producto.id]], [[producto.id]]]);
});

test('CA-1: el listado devuelve el producto compartido por dos pedidos con una lectura', async () => {
  const { leerProductos } = prepararLecturas();
  const { cookie } = iniciarSesionDePrueba();
  const respuesta = await request(app).post('/graphql').set('Cookie', cookie).send({
    query: '{ pedidos(limit: 2) { id items { producto { id nombre } } } }',
  }).expect(200);

  expect(respuesta.body).toEqual({ data: { pedidos: pedidos.map(({ id }) => ({
    id: String(id), items: [{ producto: { id: String(producto.id), nombre: producto.nombre } }],
  })) } });
  expect(leerProductos.mock.calls).toEqual([[[producto.id]]]);
});

test('CA-2: la misma sesión vuelve a leer el pedido y recibe el nombre actualizado por HTTP', async () => {
  const { leerProductos, renombrar } = prepararLecturas();
  const { cookie } = iniciarSesionDePrueba();
  const consultar = () => request(app).post('/graphql').set('Cookie', cookie).send({
    query: 'query ($id: ID!) { pedido(id: $id) { id items { producto { id nombre } } } }',
    variables: { id: String(pedidos[0].id) },
  }).expect(200);
  const esperado = (nombre: string) => ({ data: { pedido: {
    id: String(pedidos[0].id), items: [{ producto: { id: String(producto.id), nombre } }],
  } } });

  expect((await consultar()).body).toEqual(esperado(producto.nombre));
  expect(leerProductos.mock.calls).toEqual([[[producto.id]]]);

  const nuevoNombre = 'Café actualizado';
  renombrar(nuevoNombre);
  expect((await consultar()).body).toEqual(esperado(nuevoNombre));
  expect(leerProductos.mock.calls).toEqual([[[producto.id]], [[producto.id]]]);
});
