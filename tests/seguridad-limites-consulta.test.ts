import './aislar-pg.cjs';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { getOperationAST, parse, visit, type GraphQLResolveInfo } from 'graphql';
import type { Contexto } from '../src/graphql/contexto';
import * as documentos from './documentos-frontend';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { GraphQLError, getIntrospectionQuery } from 'graphql';

import { enDesarrollo, verificarEntrada } from './entorno-seguridad';

verificarEntrada(__filename);
// Un import estático de app ejecutaría crearApp antes de comprobar la precarga.
const verificarAislamiento: () => void = require('./aislar-pg.cjs');
verificarAislamiento();
const { default: app, crearApp } = require('../src/app') as typeof import('../src/app');
verificarAislamiento();

/**
 * Límites de profundidad y costo de /graphql (change limites-consulta, dec. 49).
 *
 * "La app de prueba" es `crearApp({ typeDefs, resolvers })` con el esquema real y
 * resolvers de prueba que cuentan sus ejecuciones (design, sección 7). Así se prueban
 * las consultas del panel y de la barra aunque sus resolvers no existan todavía.
 *
 * No importa tests/helpers.ts: ningún test usa la base de datos.
 */

const ESQUEMA = readFileSync(join(__dirname, '..', 'src', 'graphql', 'schema.graphql'), 'utf8');

const MENSAJE_PROFUNDIDAD = 'Los datos enviados no son válidos.';
const MENSAJE_COSTO = 'La consulta supera el costo permitido.';
const MENSAJE_INTENTOS = 'Demasiados intentos. Probá más tarde.';

type App = ReturnType<typeof crearApp>;

interface AppDePrueba {
  servidor: App;
  /** Veces que se ejecutó un resolver raíz. */
  ejecuciones: () => number;
}

/** App con el esquema real y resolvers que devuelven listas vacías, `null` o ceros. */
function appDePrueba(): AppDePrueba {
  let contador = 0;
  const contar =
    <T>(valor: T) =>
    (): T => {
      contador += 1;
      return valor;
    };

  const servidor = crearApp({
    typeDefs: ESQUEMA,
    resolvers: {
      Query: {
        productos: contar([]),
        producto: contar(null),
        variedades: contar([]),
        pedido: contar(null),
        pedidos: contar([]),
        resenas: contar([]),
        usuarios: contar([]),
        reportePorOrigen: contar([]),
        facturacion: contar({ facturado: 0, pedidos: 0 }),
        cantidadVendidaPorTipo: contar([]),
        masVendido: contar(null),
        ticketPromedio: contar(0),
      },
    },
  });
  return { servidor, ejecuciones: () => contador };
}

type Valor = string | number | boolean | null | Valor[] | { [clave: string]: Valor };
type Variables = Record<string, Valor>;

function enviar(servidor: App, query: string, variables: Variables = {}) {
  return request(servidor).post('/graphql').send({ query, variables });
}

/** Error de GraphQL tal como llega en el cuerpo de la respuesta. */
interface ErrorRespuesta {
  message: string;
  extensions?: { code?: string };
}

/** Errores del cuerpo de una respuesta (vacío si no los hay). */
function errores(cuerpo: unknown): ErrorRespuesta[] {
  if (typeof cuerpo === 'object' && cuerpo !== null && 'errors' in cuerpo && Array.isArray(cuerpo.errors)) {
    return cuerpo.errors;
  }
  return [];
}

/** Código del primer error, o 'sin errores'. */
function resultado(cuerpo: unknown): string {
  const [primero] = errores(cuerpo);
  return primero ? (primero.extensions?.code ?? 'sin código') : 'sin errores';
}

// ---------- Operaciones de los CA ----------

const PROFUNDIDAD_6 = '{ pedido(id: 1) { mesa { pedidos(limit: 1) { mesa { pedidos(limit: 1) { id } } } } } }';

const CAMPOS_PROFUNDIDAD_7 =
  'pedido(id: 1) { mesa { pedidos(limit: 1) { mesa { pedidos(limit: 1) { mesa { numero } } } } } }';
const PROFUNDIDAD_7 = `{ ${CAMPOS_PROFUNDIDAD_7} }`;

const PROFUNDIDAD_7_CON_FRAGMENTOS = `
  query { pedido(id: 1) { ...Nivel2 } }
  fragment Nivel2 on Pedido { mesa { pedidos(limit: 1) { ...Nivel4 } } }
  fragment Nivel4 on Pedido { mesa { pedidos(limit: 1) { ... on Pedido { mesa { numero } } } } }
`;

/** Los 9 campos de `Producto` sin subcampos. */
const NUEVE_CAMPOS = 'id nombre tipo tamanio gramosCafe precioBase precioPorGramo descripcion precio';

/** 1 + 100 × 9 = 901. */
const PRODUCTOS_901 = `productos(limit: 100) { ${NUEVE_CAMPOS} }`;

const COSTO_1000 = `{ ${PRODUCTOS_901} resenas(limit: 98) { id } }`;
const COSTO_1001 = `{ ${PRODUCTOS_901} resenas(limit: 99) { id } }`;

/** 1 + 50 × (1 + 1 + 50 × 1) = 2601, con los `limit` por defecto. */
const CAMPOS_COSTO_2601 = 'pedidos { mesa { pedidos { id } } }';

// ---------- Consultas del panel (design de frontend-admin) ----------

const CAMPOS_PEDIDO = 'id mesa { numero } cliente estado total creadoEn';

interface Caso {
  nombre: string;
  query: string;
  variables?: Variables;
}

const PRODUCTOS_ADMIN = `query ConsultarProductosAdmin($limit: Int!) {
  productos(limit: $limit) { id nombre tipo variedad { nombre } precio }
  variedades { nombre }
}`;
const PEDIDOS_ADMIN = `query ConsultarPedidosAdmin($limit: Int!) {
  pedidos(limit: $limit) { ${CAMPOS_PEDIDO} }
}`;
const RESENAS_ADMIN = `query ConsultarResenasAdmin($limit: Int!) {
  resenas(limit: $limit) { id autor texto puntaje }
}`;

const CONSULTAS_PANEL: readonly Caso[] = [
  {
    nombre: 'ConsultarResumenAdmin, limit 5',
    query: `query ConsultarResumenAdmin($limit: Int!) {
      facturacion { facturado pedidos }
      masVendido { nombre }
      cantidadVendidaPorTipo { tipo unidades }
      pedidos(limit: $limit) { ${CAMPOS_PEDIDO} }
    }`,
    variables: { limit: 5 },
  },
  { nombre: 'ConsultarProductosAdmin, limit 50', query: PRODUCTOS_ADMIN, variables: { limit: 50 } },
  { nombre: 'ConsultarProductosAdmin, limit 100', query: PRODUCTOS_ADMIN, variables: { limit: 100 } },
  { nombre: 'ConsultarPedidosAdmin, limit 50', query: PEDIDOS_ADMIN, variables: { limit: 50 } },
  { nombre: 'ConsultarPedidosAdmin, limit 100', query: PEDIDOS_ADMIN, variables: { limit: 100 } },
  { nombre: 'ConsultarResenasAdmin, limit 50', query: RESENAS_ADMIN, variables: { limit: 50 } },
  { nombre: 'ConsultarResenasAdmin, limit 100', query: RESENAS_ADMIN, variables: { limit: 100 } },
  {
    nombre: 'ConsultarProductoEdicion',
    query: `query ConsultarProductoEdicion($id: ID!) {
      producto(id: $id) {
        id nombre tipo tamanio gramosCafe variedad { nombre } precioBase precioPorGramo descripcion
      }
    }`,
    variables: { id: '1' },
  },
  {
    nombre: 'ConsultarReportesAdmin',
    query: `query ConsultarReportesAdmin($desde: String, $hasta: String) {
      facturacion(desde: $desde, hasta: $hasta) { facturado pedidos }
      ticketPromedio(desde: $desde, hasta: $hasta)
      masVendido(desde: $desde, hasta: $hasta) { nombre unidades }
      cantidadVendidaPorTipo(desde: $desde, hasta: $hasta) { tipo unidades }
    }`,
  },
  {
    nombre: 'ConsultarVentasPorOrigen',
    query: `query ConsultarVentasPorOrigen($origen: String, $desde: String, $hasta: String) {
      reportePorOrigen(origen: $origen, desde: $desde, hasta: $hasta) { variedad producto unidades facturado }
    }`,
  },
  {
    nombre: 'ConsultarUsuariosAdmin',
    query: 'query ConsultarUsuariosAdmin { usuarios { id usuario nombre rol } }',
  },
];

// ---------- Compatibilidad HTTP del frontend ----------

interface Raiz {
  campo: string;
  alias?: string;
  argumentos: Variables;
  respuesta: Valor;
}

async function comprobar(query: string, variables: Variables, ...raices: Raiz[]) {
  const operacion = getOperationAST(parse(query));
  assert(operacion?.name);
  const nombre = operacion.name.value;
  const llamadas: unknown[] = [];
  const datos = Object.fromEntries(raices.map(r => [r.alias ?? r.campo, r.respuesta]));
  const cuerpo = JSON.stringify({ query, variables });
  const bytes = Buffer.byteLength(cuerpo, 'utf8');
  assert(bytes <= 102400);

  function resolver(_: unknown, args: unknown, contexto: Contexto, info: GraphQLResolveInfo) {
    const clave = String(info.path.key);
    llamadas.push({
      campo: info.fieldName, clave, variables: info.variableValues, argumentos: args,
      longitud: contexto.req.headers['content-length'], cookie: contexto.req.headers.cookie,
      usuario: contexto.usuario,
    });
    return datos[clave];
  }

  const tipo = operacion.operation === 'query' ? 'Query' : 'Mutation';
  const servidor = crearApp({
    typeDefs: ESQUEMA,
    resolvers: { [tipo]: Object.fromEntries(raices.map(r => [r.campo, resolver])) },
  });
  const res = await request(servidor).post('/graphql').type('application/json').send(cuerpo);
  assert.equal(res.status, 200);
  assert(!Object.hasOwn(res.body, 'errors'));
  assert.deepEqual(res.body.data, datos);
  assert.equal(llamadas.length, raices.length);
  // GraphQL crea objetos sin prototipo. Normalizar sin volver a serializar el body.
  const observadas = structuredClone(llamadas);
  for (const { campo, alias, argumentos } of raices) {
    const clave = alias ?? campo;
    const esperada = { campo, clave, variables, argumentos, longitud: String(bytes),
      cookie: undefined, usuario: null };
    // No incluir las credenciales efímeras en el diagnóstico de una discrepancia.
    assert(observadas.some(llamada => isDeepStrictEqual(llamada, esperada)), nombre + ': ' + clave);
  }
  console.log(nombre, bytes, '/ 102400 bytes');
}

function comprobarMetricasBarra(limit: number) {
  let nivel = 0;
  let profundidad = 0;
  let alias = 0;
  let costo = 0;
  visit(parse(documentos.barra), {
    Field: {
      enter(campo) {
        nivel++;
        profundidad = Math.max(profundidad, nivel);
        if (campo.alias) alias++;
        // En esta selección solo las dos raíces pedidos multiplican por limit.
        costo += nivel === 1 ? 1 : limit;
      },
      leave() { nivel--; },
    },
  });
  assert.deepEqual({ profundidad, alias, costo }, { profundidad: 4, alias: 2, costo: 802 });
}

describe('Seguridad · Límites de consulta', () => {
  // ---------- Profundidad ----------

  test('CA-1: acepta una operación de profundidad 6', async () => {
    const { servidor, ejecuciones } = appDePrueba();

    const res = await enviar(servidor, PROFUNDIDAD_6);

    assert.equal(res.status, 200);
    assert.deepEqual(errores(res.body), []);
    assert.equal(ejecuciones(), 1, 'la operación se ejecuta');
  });

  test('CA-2: rechaza una operación de profundidad 7 con BAD_USER_INPUT', async () => {
    const { servidor, ejecuciones } = appDePrueba();

    const res = await enviar(servidor, PROFUNDIDAD_7);

    assert.equal(resultado(res.body), 'BAD_USER_INPUT');
    assert.equal(res.status, 400);
    assert.equal(ejecuciones(), 0, 'no se ejecuta ningún campo');
  });

  test('CA-3: los campos dentro de fragmentos cuentan para la profundidad', async () => {
    const { servidor, ejecuciones } = appDePrueba();

    const res = await enviar(servidor, PROFUNDIDAD_7_CON_FRAGMENTOS);

    assert.equal(resultado(res.body), 'BAD_USER_INPUT');
    assert.equal(ejecuciones(), 0, 'no se ejecuta ningún campo');
  });

  // ---------- Costo ----------

  test('CA-4: acepta una operación de costo 1000', async () => {
    const { servidor, ejecuciones } = appDePrueba();

    const res = await enviar(servidor, COSTO_1000);

    assert.equal(res.status, 200);
    assert.deepEqual(errores(res.body), []);
    assert.equal(ejecuciones(), 2, 'se ejecutan las dos listas');
  });

  test('CA-5: rechaza una operación de costo 1001 con TOO_MANY_REQUESTS', async () => {
    const { servidor, ejecuciones } = appDePrueba();

    const res = await enviar(servidor, COSTO_1001);

    assert.equal(resultado(res.body), 'TOO_MANY_REQUESTS');
    assert.equal(res.status, 429);
    assert.equal(ejecuciones(), 0, 'no se ejecuta ningún campo');
  });

  test('CA-6: un limit omitido o null cuenta como 50', async () => {
    const { servidor } = appDePrueba();

    const omitido = await enviar(servidor, `{ ${CAMPOS_COSTO_2601} }`);
    const nulo = await enviar(servidor, '{ pedidos(limit: null) { mesa { pedidos(limit: null) { id } } } }');
    const cinco = await enviar(servidor, '{ pedidos(limit: 5) { mesa { pedidos(limit: 5) { id } } } }');

    assert.deepEqual(
      { omitido: resultado(omitido.body), nulo: resultado(nulo.body), cinco: resultado(cinco.body) },
      { omitido: 'TOO_MANY_REQUESTS', nulo: 'TOO_MANY_REQUESTS', cinco: 'sin errores' }
    );
  });

  test('CA-7: el costo usa el valor de las variables en cada petición', async () => {
    const { servidor } = appDePrueba();
    const documento = 'query ($limit: Int) { pedidos(limit: $limit) { mesa { pedidos(limit: $limit) { id } } } }';
    const conValorPorDefecto = documento.replace('$limit: Int', '$limit: Int = 1');

    // Mismo servidor y mismo documento: la segunda vez, Apollo lo toma de su caché.
    const uno = await enviar(servidor, documento, { limit: 1 });
    const cien = await enviar(servidor, documento, { limit: 100 });
    const porDefecto = await enviar(servidor, conValorPorDefecto);

    assert.deepEqual(
      { uno: resultado(uno.body), cien: resultado(cien.body), porDefecto: resultado(porDefecto.body) },
      { uno: 'sin errores', cien: 'TOO_MANY_REQUESTS', porDefecto: 'sin errores' }
    );
  });

  test('CA-8: cada uso de un fragmento suma su costo', async () => {
    const { servidor } = appDePrueba();
    // Cada alias cuesta 1 + 50 × 5 = 251.
    const operacion = (alias: number): string => `
      query { ${Array.from({ length: alias }, (_, i) => `p${i + 1}: pedidos { ...Datos }`).join(' ')} }
      fragment Datos on Pedido { id cliente estado total creadoEn }
    `;

    const tres = await enviar(servidor, operacion(3));
    const cuatro = await enviar(servidor, operacion(4));

    assert.deepEqual(
      { tres: resultado(tres.body), cuatro: resultado(cuatro.body) },
      { tres: 'sin errores', cuatro: 'TOO_MANY_REQUESTS' }
    );
  });

  test('CA-9: un limit fuera de rango no baja el costo ni cambia su error', async () => {
    // La app real: su resolver de `resenas` valida `limit` antes de consultar la base.
    for (const limit of [0, -1, 101, 1000000]) {
      const res = await enviar(app, `{ resenas(limit: ${limit}) { id autor texto puntaje creadaEn } }`);
      assert.equal(resultado(res.body), 'BAD_USER_INPUT', `limit ${limit}`);
    }

    const { servidor, ejecuciones } = appDePrueba();
    const res = await enviar(
      servidor,
      `{ ${PRODUCTOS_901} resenas(limit: 99) { id } negativa: resenas(limit: -1000) { id } }`
    );
    assert.equal(resultado(res.body), 'TOO_MANY_REQUESTS', 'limit -1000 no descuenta costo');
    assert.equal(ejecuciones(), 0, 'no se ejecuta ningún campo');
  });

  test('Dec. 49: los límites recorren cada fragmento una sola vez', async () => {
    // La operación y los niveles 1 a 24 usan dos veces el nivel siguiente. Sin guardar
    // el valor de cada fragmento, se recorrerían 2^25 (unos 33 millones).
    const NIVELES = 25;
    const fragmentos: string[] = [];
    for (let nivel = 1; nivel < NIVELES; nivel++) {
      fragmentos.push(`fragment N${nivel} on Query { ...N${nivel + 1} ...N${nivel + 1} }`);
    }
    fragmentos.push(`fragment N${NIVELES} on Query { __typename }`);
    const { servidor } = appDePrueba();

    const inicio = performance.now();
    const res = await enviar(servidor, `query { ...N1 ...N1 }\n${fragmentos.join('\n')}`);
    const duracion = performance.now() - inicio;

    assert.equal(resultado(res.body), 'TOO_MANY_REQUESTS');
    assert.ok(duracion < 1000, `tardó ${Math.round(duracion)} ms`);
  });

  // ---------- Panel y barra ----------

  test('CA-10: las consultas del panel pasan los dos límites', async () => {
    const { servidor } = appDePrueba();

    for (const { nombre, query, variables } of CONSULTAS_PANEL) {
      const res = await enviar(servidor, query, variables);
      assert.deepEqual(errores(res.body), [], nombre);
      assert.equal(res.status, 200, nombre);
    }
  });

  test('CA-11: ConsultarBarra acepta las dos columnas en orden ASC', async () => {
    const variables = { estadoPendientes: 'PENDIENTE', estadoPreparacion: 'EN_PREPARACION', limit: 50 };
    comprobarMetricasBarra(variables.limit);
    function columna(alias: string, estado: string, id: string): Raiz {
      return {
        campo: 'pedidos', alias, argumentos: { estado, orden: 'ASC', limit: 50 },
        respuesta: [{ id, estado, mesa: { numero: 1 },
          items: [{ cantidad: 2, producto: { nombre: 'Café' } }] }],
      };
    }
    await comprobar(documentos.barra, variables,
      columna('pendientes', 'PENDIENTE', '1'), columna('enPreparacion', 'EN_PREPARACION', '2'));
  });

  test('CA-16: ObtenerCatalogo con filtros combinados', async () => {
    const filtro = { tipo: 'EXPRESO', origen: 'Brasil', texto: 'café' };
    await comprobar(documentos.catalogo, { filtro }, {
      campo: 'productos', argumentos: { filtro, limit: 50 },
      respuesta: [{ id: '1', nombre: 'Café', tipo: 'EXPRESO', tamanio: 'Chico',
        variedad: { nombre: 'Brasil' }, descripcion: 'Intenso', precio: 100 }],
    });
  });

  test('CA-16: ConsultarSesion sin cookie devuelve yo null', async () => {
    await comprobar(documentos.sesion, {}, { campo: 'yo', argumentos: {}, respuesta: null });
  });

  test('CA-16: IniciarSesion con credenciales efímeras', async () => {
    const variables = { usuario: randomUUID(), contrasena: randomUUID() };
    await comprobar(documentos.iniciar, variables, {
      campo: 'login', argumentos: variables,
      respuesta: { id: '1', usuario: 'simulado', nombre: 'Prueba', rol: 'CLIENTE' },
    });
  });

  test('CA-16: CerrarSesion sin efectos reales', async () => {
    await comprobar(documentos.cerrar, {}, { campo: 'logout', argumentos: {}, respuesta: true });
  });

  test('CA-17: CrearPedido con los máximos simultáneos', async () => {
    const input = {
      mesaId: 20, cliente: 'A'.repeat(100),
      items: Array.from({ length: 20 }, (_, i) => ({ productoId: String(2147483628 + i), cantidad: 20 })),
    };
    await comprobar(documentos.crear, { input }, {
      campo: 'crearPedido', argumentos: { input },
      respuesta: { id: '1', estado: 'PENDIENTE', total: 400, mesa: { numero: 20 } },
    });
  });

  test('CA-18: ConsultarPedido sin sesión con selección pública', async () => {
    await comprobar(documentos.consultar, { id: '1' }, {
      campo: 'pedido', argumentos: { id: '1' },
      respuesta: { id: '1', estado: 'PENDIENTE', mesa: { numero: 1 },
        items: [{ producto: { nombre: 'Café' }, cantidad: 2, subtotal: 200 }], total: 200 },
    });
  });

  test('CA-19: ConsultarResenas con límite 50', async () => {
    await comprobar(documentos.resenas, { limit: 50 }, {
      campo: 'resenas', argumentos: { limit: 50 },
      respuesta: [{ autor: 'Prueba', texto: 'Excelente', puntaje: 5 }],
    });
  });

  async function publicar(texto: string) {
    assert.equal([...texto].length, 500);
    const variables = { texto, puntaje: 5 };
    await comprobar(documentos.publicar, variables, {
      campo: 'crearResena', argumentos: variables, respuesta: { id: '1' },
    });
  }

  test('CA-19: PublicarResena con 500 puntos de código U+1F600', async () => {
    await publicar('\u{1F600}'.repeat(500));
  });

  test('CA-19: PublicarResena con 250 pares de comilla y barra inversa', async () => {
    const texto = '"\\'.repeat(250);
    assert.equal(Buffer.byteLength(JSON.stringify(texto).slice(1, -1), 'utf8'), 1000);
    await publicar(texto);
  });

  test('CA-20: CambiarEstadoBarra de pendiente a EN_PREPARACION', async () => {
    const variables = { id: '1', estado: 'EN_PREPARACION' };
    await comprobar(documentos.cambiar, variables, {
      campo: 'cambiarEstadoPedido', argumentos: variables, respuesta: variables,
    });
  });

  // ---------- Introspección ----------

  test('CA-12: la consulta estándar de introspección pasa los dos límites', enDesarrollo(__filename, async () => {
    assert.equal(process.env.NODE_ENV, 'development', 'el test necesita NODE_ENV development');
    const { servidor } = appDePrueba();

    const res = await enviar(servidor, getIntrospectionQuery());

    assert.deepEqual(errores(res.body), []);
    assert.equal(res.body.data?.__schema?.queryType?.name, 'Query');
  }));

  test('CA-13: agregar introspección no evita los límites', enDesarrollo(__filename, async () => {
    assert.equal(process.env.NODE_ENV, 'development', 'el test necesita NODE_ENV development');
    const { servidor, ejecuciones } = appDePrueba();
    const introspeccion = '__schema { queryType { name } }';

    const profunda = await enviar(servidor, `{ ${introspeccion} ${CAMPOS_PROFUNDIDAD_7} }`);
    const costosa = await enviar(servidor, `{ ${introspeccion} ${CAMPOS_COSTO_2601} }`);

    assert.deepEqual(
      { profunda: resultado(profunda.body), costosa: resultado(costosa.body) },
      { profunda: 'BAD_USER_INPUT', costosa: 'TOO_MANY_REQUESTS' }
    );
    assert.equal(ejecuciones(), 0, 'no se ejecuta ningún campo');
  }));

  // ---------- Mensajes ----------

  test('CA-14: los rechazos por profundidad y costo usan su mensaje fijo', async () => {
    const { servidor } = appDePrueba();

    const profunda = await enviar(servidor, PROFUNDIDAD_7);
    const costosa = await enviar(servidor, COSTO_1001);

    // Compara el error entero: no puede traer otros datos.
    assert.deepEqual(
      { profunda: errores(profunda.body), costosa: errores(costosa.body) },
      {
        profunda: [{ message: MENSAJE_PROFUNDIDAD, extensions: { code: 'BAD_USER_INPUT' } }],
        costosa: [{ message: MENSAJE_COSTO, extensions: { code: 'TOO_MANY_REQUESTS' } }],
      }
    );
  });

  test('CA-15: los demás TOO_MANY_REQUESTS conservan su mensaje', async () => {
    const servidor = crearApp({
      typeDefs: ESQUEMA,
      resolvers: {
        Mutation: {
          login: (): never => {
            throw new GraphQLError('mensaje propio', { extensions: { code: 'TOO_MANY_REQUESTS' } });
          },
        },
      },
    });

    const res = await enviar(servidor, 'mutation { login(usuario: "a", contrasena: "b") { id } }');

    assert.equal(resultado(res.body), 'TOO_MANY_REQUESTS');
    assert.equal(errores(res.body)[0]?.message, MENSAJE_INTENTOS);
  });
});
