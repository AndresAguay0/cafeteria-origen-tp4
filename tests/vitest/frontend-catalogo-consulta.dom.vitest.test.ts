// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { buildSchema, getOperationAST, Kind, parse, TypeInfo, validate, visit, visitWithTypeInfo } from 'graphql';
import { expect, test, vi } from 'vitest';

const esquema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
type Llamada = { documento: string; variables: unknown };

function esConsultaCatalogo(documento: string) {
  const ast = parse(documento);
  if (getOperationAST(ast)?.name?.value === 'ObtenerCatalogo') return true;
  // Detectar también consultas adicionales, incluso con alias o fragmentos.
  const tipos = new TypeInfo(esquema);
  let catalogo = false;
  visit(ast, visitWithTypeInfo(tipos, {
    Field(nodo) {
      if (tipos.getParentType() === esquema.getQueryType() &&
          ['productos', 'producto', 'variedades'].includes(nodo.name.value)) catalogo = true;
    },
  }));
  return catalogo;
}

async function abrirMenu() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const carrito = JSON.stringify([{ id: 7, nombre: 'Cortado', precio: 500, cantidad: 2 }]);
  const datos = new Map([['origen.carrito', carrito]]);
  const localStorage = {
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) => datos.set(clave, valor),
    removeItem: (clave: string) => datos.delete(clave),
    clear: () => datos.clear(),
  };
  const llamadas: Llamada[] = [];
  const directas: string[] = [];
  const consultar = async (documento: string, variables: unknown = {}) => {
    if (!esConsultaCatalogo(documento)) return { yo: null, resenas: [] };
    // Conservar el valor enviado aunque se reutilice el objeto al cambiar filtros.
    llamadas.push({ documento, variables: structuredClone(variables) });
    return { productos: [] };
  };
  const fetch: typeof globalThis.fetch = async recurso => {
    const url = new URL(recurso instanceof Request ? recurso.url : String(recurso), location.href);
    if (url.pathname === '/api/comentarios') return Response.json({ comentarios: [] });
    if (/^\/api\/(productos|variedades)(\/|$)|^\/graphql\/?$/.test(url.pathname)) {
      directas.push(url.pathname + url.search);
    }
    return Response.json({ productos: [], filtros: {}, total: 0 });
  };
  const contexto = createContext({
    document: dom, location, localStorage, URLSearchParams, consultar, fetch, setTimeout, clearTimeout,
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();

  function tipo(valor: string) {
    dom.querySelector<HTMLButtonElement>('.chip[data-tipo="' + valor + '"]')!.click();
  }
  function origen(valor: string) {
    const selector = dom.querySelector<HTMLSelectElement>('#filtro-variedad')!;
    selector.value = valor;
    expect(selector.value).toBe(valor);
    selector.dispatchEvent(new Event('change', { bubbles: true }));
  }
  async function buscar(valor: string) {
    const campo = dom.querySelector<HTMLInputElement>('#filtro-busqueda')!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.runOnlyPendingTimersAsync();
  }
  function verificarAislamiento() {
    expect(directas).toEqual([]);
    expect(JSON.parse(datos.get('origen.carrito')!)).toEqual(JSON.parse(carrito));
    expect(dom.getElementById('carrito')?.textContent).toContain('Cortado');
  }
  return { llamadas, tipo, origen, buscar, verificarAislamiento };
}

function comprobarConsulta({ documento }: Llamada) {
  const ast = parse(documento);
  expect(validate(esquema, ast)).toEqual([]);
  const operacion = getOperationAST(ast);
  expect(operacion?.operation).toBe('query');
  expect(operacion?.name?.value).toBe('ObtenerCatalogo');
  expect(operacion?.variableDefinitions).toHaveLength(1);
  expect(operacion?.variableDefinitions?.[0]).toMatchObject({
    variable: { name: { value: 'filtro' } },
    type: { kind: 'NamedType', name: { value: 'FiltroProductos' } },
  });
  const defecto = operacion?.variableDefinitions?.[0].defaultValue;
  if (defecto && defecto.kind !== Kind.NULL) {
    expect(defecto).toMatchObject({ kind: Kind.OBJECT, fields: [] });
  }
  const tipos = new TypeInfo(esquema);
  const campos: string[] = [];
  visit(ast, visitWithTypeInfo(tipos, {
    Field(nodo) {
      campos.push(tipos.getParentType()?.name + '.' + nodo.name.value);
      if (nodo.name.value === 'productos') {
        expect(nodo.arguments).toHaveLength(1);
        expect(nodo.arguments?.[0]).toMatchObject({
          name: { value: 'filtro' }, value: { kind: 'Variable', name: { value: 'filtro' } },
        });
      }
    },
  }));
  expect(campos.sort()).toEqual([
    'Query.productos', 'Producto.id', 'Producto.nombre', 'Producto.tipo', 'Producto.tamanio',
    'Producto.variedad', 'Variedad.nombre', 'Producto.descripcion', 'Producto.precio',
  ].sort());
}

test('CA-1: al abrir sin sesión pide ObtenerCatalogo una vez, sin filtros ni transporte directo', async () => {
  const v = await abrirMenu();
  v.verificarAislamiento();
  expect(v.llamadas).toHaveLength(1);
  expect(getOperationAST(parse(v.llamadas[0].documento))?.name?.value).toBe('ObtenerCatalogo');
  expect(v.llamadas[0].variables).toStrictEqual({});
});

test('CA-2: la carga y la actualización piden solo los campos del menú y omiten limit', async () => {
  const v = await abrirMenu();
  v.tipo('filtrado');
  await setImmediate();
  expect(v.llamadas).toHaveLength(2);
  for (const llamada of v.llamadas) comprobarConsulta(llamada);
  v.verificarAislamiento();
});

test.each([
  ['espresso', 'EXPRESO'], ['filtrado', 'FILTRADO'], ['pasteleria', 'PASTELERIA'],
])('CA-3: traduce el tipo %s a %s', async (boton, tipo) => {
  const v = await abrirMenu();
  v.tipo(boton);
  await setImmediate();
  expect(v.llamadas).toHaveLength(2);
  expect(v.llamadas[1].variables).toStrictEqual({ filtro: { tipo } });
  expect(v.llamadas[1].documento).toBe(v.llamadas[0].documento);
  v.verificarAislamiento();
});

test.each(['Colombia', 'Etiopía', 'Brasil'])('CA-4: conserva el origen %s sin consultar variedades', async origen => {
  const v = await abrirMenu();
  v.origen(origen);
  await setImmediate();
  expect(v.llamadas).toHaveLength(2);
  expect(v.llamadas[1].variables).toStrictEqual({ filtro: { origen } });
  expect(v.llamadas[1].documento).toBe(v.llamadas[0].documento);
  for (const llamada of v.llamadas) comprobarConsulta(llamada);
  v.verificarAislamiento();
});

test('CA-5: comillas y llaves viajan íntegramente en filtro.texto sin cambiar el documento', async () => {
  const v = await abrirMenu();
  const texto = 'café "doble" { origen }';
  await v.buscar(texto);
  expect(v.llamadas).toHaveLength(2);
  expect(v.llamadas[1].documento).toBe(v.llamadas[0].documento);
  expect(v.llamadas[1].variables).toStrictEqual({ filtro: { texto } });
  v.verificarAislamiento();
});

test('CA-6: combina los filtros y omite cada campo al limpiarlo hasta retirar filtro', async () => {
  const v = await abrirMenu();
  v.tipo('espresso');
  v.origen('Brasil');
  await v.buscar('café');
  v.tipo('');
  v.origen('');
  await v.buscar('');
  expect(v.llamadas.map(c => c.variables)).toStrictEqual([
    {},
    { filtro: { tipo: 'EXPRESO' } },
    { filtro: { tipo: 'EXPRESO', origen: 'Brasil' } },
    { filtro: { tipo: 'EXPRESO', origen: 'Brasil', texto: 'café' } },
    { filtro: { origen: 'Brasil', texto: 'café' } },
    { filtro: { texto: 'café' } },
    {},
  ]);
  for (const llamada of v.llamadas) expect(llamada.documento).toBe(v.llamadas[0].documento);
  v.verificarAislamiento();
});
