import assert from 'node:assert/strict';
import DataLoader from 'dataloader';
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

const cafeInactivo: Producto = { ...producto, activo: false, precio_base: '900.00' };
const cafeActivo: Producto = { ...producto, id: 3, nombre: 'Café de la casa', precio_base: '700.00' };
const pedidoConMesa: Pedido = { ...pedidos[0], id: 9, mesa: '12', total: '1000.00' };
const pedidoParaRetirar: Pedido = { ...pedidos[1], id: 7, mesa: null };
const pedidoSinLineas: Pedido = { ...pedidos[1], id: 4, total: '0.00' };

function filaItem(id: number, pedidoId: number, cafe: Producto, cantidad: number, precioUnitario: string): PedidoItem {
  return {
    id, pedido_id: pedidoId, producto_id: cafe.id, producto_nombre: cafe.nombre,
    cantidad, precio_unitario: precioUnitario,
  };
}

const lineasHistoricas = [
  filaItem(71, 7, cafeActivo, 5, '80.00'),
  filaItem(91, 9, cafeInactivo, 2, '125.00'),
  filaItem(92, 9, cafeActivo, 1, '80.00'),
  filaItem(93, 9, cafeInactivo, 3, '125.00'),
];

type Tabla = 'pedidos' | 'pedido_items' | 'productos';

function prepararLecturasDeRelaciones(lineasDeBase: PedidoItem[] = lineasHistoricas) {
  const filasPorTabla: Record<Tabla, Fila[]> = {
    pedidos: [pedidoConMesa, pedidoParaRetirar, pedidoSinLineas],
    pedido_items: lineasDeBase,
    productos: [cafeActivo, cafeInactivo],
  };
  const consultas: Array<{ tabla: Tabla; sql: string; parametros: unknown[] }> = [];

  leer.mockImplementation(async (sql, parametros = []) => {
    const tablas: Tabla[] = ['pedidos', 'pedido_items', 'productos'];
    const tabla = tablas.find(nombre => new RegExp(`\\bFROM\\s+${nombre}\\b`, 'i').test(sql));
    if (!tabla) throw new Error(`Lectura inesperada en el doble: ${sql}`);
    consultas.push({ tabla, sql, parametros });
    const [clave] = parametros;
    const ids: readonly unknown[] = Array.isArray(clave) ? clave : [clave];
    const rows = filasPorTabla[tabla].filter(fila => {
      const id = 'pedido_id' in fila ? fila.pedido_id : fila.id;
      const soloActivos = /\bactivo\s*=\s*true\b/i.test(sql);
      return ids.includes(id) && (!soloActivos || ('activo' in fila && fila.activo));
    });
    return { rows, command: 'SELECT', rowCount: rows.length, oid: 0, fields: [] };
  });

  return consultas;
}

function verificarLote(lecturas: ReturnType<typeof prepararLecturasDeRelaciones>, tabla: Tabla, ids: number[]) {
  const consultas = lecturas.filter(lectura => lectura.tabla === tabla);
  expect(consultas.map(({ parametros }) => parametros), `Lecturas y parámetros de ${tabla}`).toEqual([
    [expect.arrayContaining(ids)],
  ]);
  const [{ sql, parametros }] = consultas;
  expect(parametros[0]).toHaveLength(ids.length);
  expect(sql).toMatch(/\b(?:pedido_id|id)\s*=\s*ANY\s*\(\s*\$1\b/i);
}

test('CA-3: agrupa ítems de [9, 4, 7, 9] en una lectura y conserva el hueco y las repeticiones', async () => {
  const lecturas = prepararLecturasDeRelaciones();
  const { loaders } = await crearSolicitud('');

  const lotes = await Promise.all([9, 4, 7, 9].map(id => loaders.itemsPorPedido.load(id)));

  expect(lotes.map(items => items.map(item => item.cantidad))).toEqual([[2, 1, 3], [], [5], [2, 1, 3]]);
  verificarLote(lecturas, 'pedido_items', [9, 4, 7]);
  expect(lecturas.map(({ tabla }) => tabla)).toEqual(['pedido_items']);
});

test('CA-4: agrupa productos [8, 3, 8] en una lectura aunque PostgreSQL devuelva primero 3', async () => {
  const lecturas = prepararLecturasDeRelaciones();
  const { loaders } = await crearSolicitud('');

  const productos = await Promise.all([8, 3, 8].map(id => loaders.productoHistorico.load(id)));

  expect(productos).toMatchObject([
    { id: 8, activo: false }, { id: 3, activo: true }, { id: 8, activo: false },
  ]);
  verificarLote(lecturas, 'productos', [8, 3]);
});

test('CA-4: reutiliza ítems y productos del padre, conserva importes y excluye el inactivo del catálogo', async () => {
  const lecturas = prepararLecturasDeRelaciones();
  const respuesta = await request(app).post('/graphql').send({
    query: `{
      pedido(id: "9") {
        total
        items { cantidad subtotal producto { id nombre precio } }
        mismosItems: items { cantidad producto { id } }
      }
      producto(id: "8") { id }
    }`,
  }).expect(200);

  expect(respuesta.body).toEqual({ data: {
    pedido: {
      total: 1000,
      items: [
        { cantidad: 2, subtotal: 250, producto: { id: '8', nombre: cafeInactivo.nombre, precio: 900 } },
        { cantidad: 1, subtotal: 80, producto: { id: '3', nombre: cafeActivo.nombre, precio: 700 } },
        { cantidad: 3, subtotal: 375, producto: { id: '8', nombre: cafeInactivo.nombre, precio: 900 } },
      ],
      mismosItems: [
        { cantidad: 2, producto: { id: '8' } },
        { cantidad: 1, producto: { id: '3' } },
        { cantidad: 3, producto: { id: '8' } },
      ],
    },
    producto: null,
  } });
  const esCatalogo = ({ sql }: { sql: string }) => /\bactivo\s*=\s*true\b/i.test(sql);
  const catalogo = lecturas.filter(esCatalogo);
  expect(catalogo.map(({ tabla, parametros }) => [tabla, parametros])).toEqual([['productos', [8]]]);
  const historicas = lecturas.filter(lectura => !esCatalogo(lectura));
  verificarLote(historicas, 'productos', [8, 3]);
  expect(historicas.filter(({ tabla }) => tabla === 'pedido_items')).toHaveLength(1);
  expect(historicas.filter(({ tabla }) => tabla === 'pedidos').map(({ parametros }) => parametros)).toEqual([[9]]);
});

test('CA-5: deriva la mesa textual y devuelve null para retiro sin SQL adicional ni cargas', async () => {
  const lecturas = prepararLecturasDeRelaciones([]);
  const cargar = vi.spyOn(DataLoader.prototype, 'load');
  const consultar = (campos: string) => request(app).post('/graphql').send({
    query: `{ enMesa: pedido(id: "9") { id ${campos} } retiro: pedido(id: "7") { id ${campos} } }`,
  }).expect(200);

  const base = await consultar('');
  expect(base.body).toEqual({ data: { enMesa: { id: '9' }, retiro: { id: '7' } } });
  const lecturasBase = lecturas.splice(0);
  expect(lecturasBase.filter(({ tabla }) => tabla === 'pedidos').map(({ parametros }) => parametros)).toEqual([[9], [7]]);
  cargar.mockClear();

  const seleccion = await consultar('mesa { numero }');

  expect(seleccion.body).toEqual({ data: {
    enMesa: { id: '9', mesa: { numero: 12 } }, retiro: { id: '7', mesa: null },
  } });
  expect(lecturas).toEqual(lecturasBase);
  expect(cargar).not.toHaveBeenCalled();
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
