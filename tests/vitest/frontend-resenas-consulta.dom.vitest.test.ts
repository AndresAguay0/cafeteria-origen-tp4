// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import {
  buildSchema,
  getOperationAST,
  Kind,
  parse,
  validate,
} from 'graphql';
import { expect, test, vi } from 'vitest';

const esquema = buildSchema(
  readFileSync('src/graphql/schema.graphql', 'utf8')
);

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

type Llamada = {
  documento: string;
  variables: unknown;
};

async function abrirResenas(
  respuesta: Promise<unknown> = Promise.resolve({ resenas: [] })
) {
  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html'
  );

  const llamadas: Llamada[] = [];
  const directas: string[] = [];

  const almacenamiento = new Map<string, string>();

  const localStorage = {
    getItem: (clave: string) =>
      almacenamiento.get(clave) ?? null,
    setItem: (clave: string, valor: string) =>
      almacenamiento.set(clave, valor),
    removeItem: (clave: string) =>
      almacenamiento.delete(clave),
    clear: () => almacenamiento.clear(),
  };

  const consultar = vi.fn(
    async (documento: string, variables: unknown = {}) => {
      const nombre =
        getOperationAST(parse(documento))?.name?.value;

      if (nombre === 'ConsultarSesion') {
        // La sesión permanece en verificación.
        return new Promise<unknown>(() => {});
      }

      if (nombre === 'ObtenerCatalogo') {
        return { productos: [] };
      }

      if (nombre === 'ConsultarResenas') {
        llamadas.push({
          documento,
          variables: structuredClone(variables),
        });

        return respuesta;
      }

      return {};
    }
  );

  const fetch: typeof globalThis.fetch = async recurso => {
    const url = new URL(
      recurso instanceof Request
        ? recurso.url
        : String(recurso),
      location.href
    );

    if (
      url.pathname === '/api/comentarios' ||
      url.pathname === '/graphql'
    ) {
      directas.push(url.pathname);
    }

    return Response.json({ comentarios: [] });
  };

  const contexto = createContext({
    document: dom,
    location,
    localStorage,
    URLSearchParams,
    consultar,
    fetch,
    setTimeout,
    clearTimeout,
  });

  runInContext('globalThis.window = globalThis', contexto);

  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, {
      filename: archivo,
    });
  }

  if (dom.readyState === 'loading') {
    dom.dispatchEvent(new Event('DOMContentLoaded'));
  }

  await setImmediate();

  return { dom, llamadas, directas };
}

test('CA-1: carga reseñas mediante GraphQL sin esperar a la sesión', async () => {
  const pendiente = new Promise<unknown>(() => {});
  const vista = await abrirResenas(pendiente);

  expect(vista.llamadas).toHaveLength(1);
  expect(vista.directas).toEqual([]);

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).toMatch(/cargando/i);
});

test('CA-2: solicita únicamente autor, texto y puntaje con límite 50', async () => {
  const vista = await abrirResenas();

  expect(vista.llamadas).toHaveLength(1);

  const llamada = vista.llamadas[0];

  expect(llamada.variables).toStrictEqual({ limit: 50 });

  const ast = parse(llamada.documento);

  expect(validate(esquema, ast)).toEqual([]);

  const operacion = getOperationAST(ast);

  expect(operacion?.operation).toBe('query');
  expect(operacion?.name?.value).toBe('ConsultarResenas');

  expect(operacion?.variableDefinitions).toHaveLength(1);

  expect(operacion?.variableDefinitions?.[0]).toMatchObject({
    variable: { name: { value: 'limit' } },
    type: {
      kind: Kind.NON_NULL_TYPE,
      type: {
        kind: Kind.NAMED_TYPE,
        name: { value: 'Int' },
      },
    },
  });

  expect(operacion?.selectionSet.selections).toHaveLength(1);

  const raiz = operacion?.selectionSet.selections[0];

  if (raiz?.kind !== Kind.FIELD) {
    throw new Error('Se esperaba el campo resenas');
  }

  expect(raiz.name.value).toBe('resenas');

  expect(raiz.arguments).toHaveLength(1);

  expect(raiz.arguments?.[0]).toMatchObject({
    name: { value: 'limit' },
    value: {
      kind: Kind.VARIABLE,
      name: { value: 'limit' },
    },
  });

  const campos = raiz.selectionSet?.selections.map(campo =>
    campo.kind === Kind.FIELD ? campo.name.value : ''
  );

  expect(campos?.sort()).toEqual([
    'autor',
    'puntaje',
    'texto',
  ]);
});