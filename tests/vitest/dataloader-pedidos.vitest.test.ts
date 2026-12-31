import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import DataLoader from 'dataloader';
import type { QueryResult } from 'pg';
import request from 'supertest';
import { expect, onTestFinished, test, vi } from 'vitest';

import app from '../../src/app';
import type { query } from '../../src/db';
import { crearContexto, type Contexto } from '../../src/graphql/contexto';
import { crearCargadoresPedidos } from '../../src/graphql/loaders';
import type { ListarPedidos, PedidoConDetalle } from '../../src/graphql/resolvers/dependenciasPedidos';
import { crearResolversMesa } from '../../src/graphql/resolvers/mesa';
import { Pedido as resolverPedido } from '../../src/graphql/resolvers/pedido';
import { crearResolversQuery } from '../../src/graphql/resolvers/query';
import { crearServidor } from '../../src/graphql/servidor';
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

function diferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (causa: unknown) => void;
  const promesa = new Promise<T>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });
  return { promesa, resolver, rechazar };
}

test('leerListadoRaiz agrupa dos lecturas concurrentes y conserva el resultado y el error de cada una', async () => {
  const { leerListadoRaiz } = crearCargadoresPedidos();
  type Lectura = Parameters<typeof leerListadoRaiz>[0];
  type Resultado = Awaited<ReturnType<Lectura>>;
  const esperados: Resultado = pedidos.map(pedido => ({ pedido }));
  const error = new Error('Falló la lectura de pedidos en preparación');
  const iniciadaPrimera = diferida<void>();
  const iniciadaSegunda = diferida<void>();
  const primera = diferida<Resultado>();
  const segunda = diferida<Resultado>();
  const leerPrimera = crearMockFuncion<Lectura>().mockImplementation(() => {
    iniciadaPrimera.resolver();
    return primera.promesa;
  });
  const leerSegunda = crearMockFuncion<Lectura>().mockImplementation(() => {
    iniciadaSegunda.resolver();
    return segunda.promesa;
  });

  const resultados = Promise.allSettled([leerListadoRaiz(leerPrimera), leerListadoRaiz(leerSegunda)]);
  // Observar el despacho real del coordinador después de que el test registró su propia espera.
  const tandas = vi.spyOn(Promise, 'allSettled');
  onTestFinished(() => { tandas.mockRestore(); });

  await Promise.all([iniciadaPrimera.promesa, iniciadaSegunda.promesa]);
  expect(leerPrimera).toHaveBeenCalledTimes(1);
  expect(leerSegunda).toHaveBeenCalledTimes(1);
  expect(tandas.mock.calls.map(([lecturas]) => Array.from(lecturas).length)).toEqual([2]);

  segunda.rechazar(error);
  primera.resolver(esperados);
  const [exitosa, fallida] = await resultados;
  assert.strictEqual(exitosa.status, 'fulfilled');
  assert.strictEqual(fallida.status, 'rejected');
  expect(exitosa.value).toBe(esperados);
  expect(fallida.reason).toBe(error);
});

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

const clienteInformado = 'Cliente de la mesa 12';
const sinSesion = { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } };
const sinPermiso = { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } };
const argumentoInvalido = {
  message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' },
};

async function consultarConCache(rol: UsuarioSesion['rol'] | null, query: string) {
  const usuario = rol ? { id: 17, username: rol, rol, nombre: null } : null;
  const contexto = crearContextoMock({ usuario });
  const { pedidosPorMesa, itemsPorPedido, productoHistorico } = contexto.loaders;
  const detalle: PedidoConDetalle = {
    pedido: { ...pedidoConMesa, cliente: clienteInformado, items: [lineasHistoricas[1]] },
    items: [{ producto: cafeInactivo, cantidad: 2, subtotal: 250 }],
  };
  pedidosPorMesa.prime({ numero: 12, limit: 50 }, [detalle]);
  itemsPorPedido.prime(9, detalle.pedido.items);
  productoHistorico.prime(8, { ...cafeInactivo, precio: 900 });

  const cargas = [
    vi.spyOn(pedidosPorMesa, 'load'),
    vi.spyOn(itemsPorPedido, 'load'),
    vi.spyOn(productoHistorico, 'load'),
  ];
  const listarPedidos = crearMockFuncion<ListarPedidos>().mockResolvedValue([detalle]);
  const dependencias = {
    listarPedidos,
    obtenerDetalle: async (id: number) => id === detalle.pedido.id ? detalle : null,
  };
  const servidor = crearServidor({
    typeDefs: readFileSync(join(__dirname, '../../src/graphql/schema.graphql'), 'utf8'),
    resolvers: {
      Query: crearResolversQuery(dependencias),
      Mesa: crearResolversMesa(dependencias),
      Pedido: resolverPedido,
    },
  });
  onTestFinished(() => servidor.stop());

  const { body } = await servidor.executeOperation({ query }, { contextValue: contexto });
  assert.equal(body.kind, 'single');
  function verificarSinCargas() {
    for (const carga of cargas) expect(carga).not.toHaveBeenCalled();
    expect(listarPedidos).not.toHaveBeenCalled();
    expect(leer).not.toHaveBeenCalled();
  }
  return { resultado: body.singleResult, verificarSinCargas };
}

const listadoRaiz = '{ pedidos(mesaId: 12) { id } }';
const listadoAnidado = `
  query { pedido(id: "9") { id mesa { ...Historial } } }
  fragment Historial on Mesa { pedidos { id } }
`;
const pedidoSinMesa = { pedido: { id: '9', mesa: null } };

for (const [rol, error] of [[null, sinSesion], ['cliente', sinPermiso]] as const) {
  const actor = rol ?? 'visitante';
  test(`CA-8: rechaza a ${actor} antes de cargar el listado raíz con caché precargada`, async () => {
    const { resultado, verificarSinCargas } = await consultarConCache(rol, listadoRaiz);
    verificarSinCargas();
    expect(resultado).toEqual({ data: null, errors: [error] });
  });

  test(`CA-9: rechaza a ${actor} en el fragmento de mesa sin leer la caché y conserva el ID`, async () => {
    const { resultado, verificarSinCargas } = await consultarConCache(rol, listadoAnidado);
    verificarSinCargas();
    expect(resultado).toEqual({ data: pedidoSinMesa, errors: [error] });
  });
}

for (const rol of ['barista', 'mozo', 'admin'] as const) {
  test(`CA-8 y CA-9: ${rol} accede a ambos listados con la mesa precargada`, async () => {
    const { resultado } = await consultarConCache(rol, `{
      pedidos(mesaId: 12) { id }
      pedido(id: "9") { id mesa { pedidos { id } } }
    }`);
    expect(resultado).toEqual({ data: {
      pedidos: [{ id: '9' }],
      pedido: { id: '9', mesa: { pedidos: [{ id: '9' }] } },
    } });
  });
}

for (const rol of ['barista', 'mozo', 'admin', 'cliente', null] as const) {
  test(`CA-10: privacidad de cliente para ${rol ?? 'visitante'} con el pedido precargado`, async () => {
    const { resultado, verificarSinCargas } = await consultarConCache(rol, '{ pedido(id: "9") { id cliente } }');
    const autorizado = rol !== null && rol !== 'cliente';
    if (!autorizado) verificarSinCargas();
    expect(resultado).toEqual({ data: {
      pedido: { id: '9', cliente: autorizado ? clienteInformado : null },
    } });
  });
}

for (const argumento of ['mesaId: 21', 'limit: 0', 'limit: 101']) {
  test(`CA-11: BARISTA recibe BAD_USER_INPUT antes del listado raíz con ${argumento}`, async () => {
    const { resultado, verificarSinCargas } = await consultarConCache('barista', `{ pedidos(${argumento}) { id } }`);
    verificarSinCargas();
    expect(resultado).toEqual({ data: null, errors: [argumentoInvalido] });
  });
}

for (const limite of [0, 101]) {
  test(`CA-11: BARISTA recibe BAD_USER_INPUT antes de listar la mesa con límite ${limite}`, async () => {
    const { resultado, verificarSinCargas } = await consultarConCache('barista', `{
      pedido(id: "9") { id mesa { pedidos(limit: ${limite}) { id } } }
    }`);
    verificarSinCargas();
    expect(resultado).toEqual({ data: pedidoSinMesa, errors: [argumentoInvalido] });
  });
}

const productoCinco: Producto = { ...producto, id: 5, nombre: 'Café cinco' };
const clavesProductos = [8, 3, 5];

function simularLecturaDeProductos(falla?: Error) {
  const lineasDelPedido = [
    filaItem(91, 9, cafeInactivo, 2, '125.00'),
    filaItem(92, 9, cafeActivo, 1, '80.00'),
    filaItem(93, 9, productoCinco, 3, '125.00'),
  ];
  const lotes: unknown[][] = [];
  leer.mockImplementation(async (sql, parametros = []) => {
    let rows: Fila[];
    if (/\bFROM\s+pedidos\b/i.test(sql)) {
      rows = [pedidoConMesa];
    } else if (/\bFROM\s+pedido_items\b/i.test(sql)) {
      rows = lineasDelPedido;
    } else if (/\bFROM\s+productos\b/i.test(sql)) {
      lotes.push(parametros);
      if (falla) throw falla;
      rows = [productoCinco, cafeInactivo];
    } else {
      throw new Error('Lectura inesperada al consultar los productos del pedido.');
    }
    return { rows, command: 'SELECT', rowCount: rows.length, oid: 0, fields: [] };
  });
  return lotes;
}

test('CA-12: una falla general de lectura rechaza todas las cargas del lote', async () => {
  const lotes = simularLecturaDeProductos(new Error('Falla general de lectura'));
  const { loaders } = await crearSolicitud('');
  const resultados = await Promise.allSettled(clavesProductos.map(id => loaders.productoHistorico.load(id)));
  expect(lotes).toEqual([[clavesProductos]]);
  expect(resultados.map(resultado => resultado.status)).toEqual(['rejected', 'rejected', 'rejected']);
});

test('CA-12: el lote conserva los productos 8 y 5 con un error en la posición de 3', async () => {
  const lotes = simularLecturaDeProductos();
  const { loaders } = await crearSolicitud('');
  const resultados = await loaders.productoHistorico.loadMany(clavesProductos);
  expect(lotes).toEqual([[clavesProductos]]);
  expect(resultados).toHaveLength(3);
  expect(resultados[0]).toMatchObject({ id: 8, nombre: cafeInactivo.nombre });
  expect(resultados[2]).toMatchObject({ id: 5, nombre: productoCinco.nombre });
  expect(resultados[1]).toBeInstanceOf(Error);
});

for (const caso of ['falla general', 'referencia inexistente'] as const) {
  test(`CA-12: Query.pedidos propaga null hasta data y sanea cada error ante ${caso}`, async () => {
    const falla = caso === 'falla general' ? new Error('SELECT * FROM productos WHERE id = 3, dato privado') : undefined;
    const lotes = simularLecturaDeProductos(falla);
    const { cookie } = iniciarSesionDePrueba();
    const respuesta = await request(app).post('/graphql').set('Cookie', cookie).send({
      query: '{ pedidos(limit: 1) { id items { producto { id nombre } } } }',
    }).expect(200);

    expect(lotes).toEqual([[clavesProductos]]);
    const cuerpo: { data: unknown; errors: unknown[] } = respuesta.body;
    expect(cuerpo.data).toBeNull();
    expect(cuerpo.errors.length).toBeGreaterThan(0);
    for (const error of cuerpo.errors) {
      expect(error).toEqual({ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } });
    }
  });
}
