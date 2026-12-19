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
  respuesta: Promise<unknown> | (() => Promise<unknown>) =
    Promise.resolve({ resenas: [] })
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

        return typeof respuesta === 'function'
          ? respuesta()
          : respuesta;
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

// CA-1: Carga inicial

test('CA-1: carga reseñas mediante GraphQL sin esperar a la sesión', async () => {
  const pendiente = new Promise<unknown>(() => {});
  const vista = await abrirResenas(pendiente);

  expect(vista.llamadas).toHaveLength(1);
  expect(vista.directas).toEqual([]);

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).toMatch(/cargando/i);
});

// CA-2: Selección mínima y límite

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

  expect(
    operacion?.selectionSet.selections
  ).toHaveLength(1);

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

// CA-3: Presentación de tarjetas históricas

test('CA-3: conserva orden, textos históricos y estrellas', async () => {
  const textoLargo = 'Excelente café. '.repeat(40);

  const vista = await abrirResenas(
    Promise.resolve({
      resenas: [
        {
          autor: 'Lucía',
          texto: textoLargo,
          puntaje: 5,
        },
        {
          autor: 'Sol',
          texto: 'Muy bueno',
          puntaje: 2,
        },
      ],
    })
  );

  const tarjetas = Array.from(
    vista.dom.querySelectorAll('#lista-resenas .review')
  );

  expect(tarjetas).toHaveLength(2);

  expect(
    tarjetas.map(
      t => t.querySelector('.review-author')?.textContent
    )
  ).toEqual(['Lucía', 'Sol']);

  expect(
    tarjetas[0].querySelector('.review-text')?.textContent
  ).toBe(textoLargo);

  expect(
    tarjetas.map(
      t => t.querySelector('.review-stars')?.textContent
    )
  ).toEqual(['★★★★★', '★★']);
});

// CA-4: Ausencia confirmada

test('CA-4: una lista vacía conserva el borrador del formulario', async () => {
  let resolver!: (datos: unknown) => void;

  const pendiente = new Promise<unknown>(resolve => {
    resolver = resolve;
  });

  const vista = await abrirResenas(pendiente);

  const texto = vista.dom.querySelector<HTMLTextAreaElement>(
    '#resena-texto'
  )!;

  const puntaje = vista.dom.querySelector<HTMLSelectElement>(
    '#resena-calificacion'
  )!;

  texto.value = 'Mi borrador';
  puntaje.value = '3';

  resolver({ resenas: [] });

  await setImmediate();

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).toContain('Todavía no hay reseñas. ¡Sé el primero!');

  expect(texto.value).toBe('Mi borrador');
  expect(puntaje.value).toBe('3');
});

// CA-5: Recuperación manual

test('CA-5: permite recuperar manualmente una carga fallida', async () => {
  const respuesta = vi.fn<() => Promise<unknown>>()
    .mockRejectedValueOnce(new Error('Error de conexión'))
    .mockResolvedValueOnce({
      resenas: [
        {
          autor: 'Sol',
          texto: 'Reseña recuperada',
          puntaje: 4,
        },
      ],
    });

  const vista = await abrirResenas(respuesta);

  expect(
    vista.dom.getElementById('resenas-estado')?.textContent
  ).toMatch(/no se pudieron cargar/i);

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).not.toContain('Todavía no hay reseñas');

  const boton = Array.from(
    vista.dom.querySelectorAll<HTMLButtonElement>('button')
  ).find(b => b.textContent?.trim() === 'Actualizar reseñas');

  expect(boton).toBeDefined();

  boton?.click();

  await setImmediate();

  expect(vista.llamadas).toHaveLength(2);
  expect(vista.directas).toEqual([]);

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).toContain('Reseña recuperada');
});

const resenaValida = {
  autor: 'Sol',
  texto: 'Reseña original',
  puntaje: 5,
};

const respuestasInvalidas: Array<[string, unknown]> = [
  ['listado ausente', {}],
  ['listado nulo', { resenas: null }],
  ['listado no es arreglo', { resenas: {} }],
  ['51 elementos', { resenas: Array(51).fill(resenaValida) }],
  ['elemento nulo', { resenas: [null] }],
  ['elemento no objeto', { resenas: ['incorrecto'] }],
  ['autor inválido', {
    resenas: [{ ...resenaValida, autor: null }],
  }],
  ['texto inválido', {
    resenas: [{ ...resenaValida, texto: 123 }],
  }],
  ['puntaje textual', {
    resenas: [{ ...resenaValida, puntaje: '5' }],
  }],
  ['puntaje decimal', {
    resenas: [{ ...resenaValida, puntaje: 2.5 }],
  }],
  ['puntaje inferior a 1', {
    resenas: [{ ...resenaValida, puntaje: 0 }],
  }],
  ['puntaje superior a 5', {
    resenas: [{ ...resenaValida, puntaje: 6 }],
  }],
];

test.each(respuestasInvalidas)(
  'CA-5: conserva la vista anterior ante %s',
  async (_, invalida) => {
    const respuesta = vi.fn<() => Promise<unknown>>()
      .mockResolvedValueOnce({ resenas: [resenaValida] })
      .mockResolvedValueOnce(invalida);

    const vista = await abrirResenas(respuesta);

    const lista = vista.dom.getElementById('lista-resenas')!;
    const anterior = lista.innerHTML;

    expect(lista.textContent).toContain('Reseña original');

    vista.dom.querySelector<HTMLButtonElement>(
      '#actualizar-resenas'
    )!.click();

    await setImmediate();

    expect(lista.innerHTML).toBe(anterior);

    expect(
      vista.dom.getElementById('resenas-estado')?.textContent
    ).toMatch(/no se pudieron cargar/i);

    expect(vista.llamadas).toHaveLength(2);
    expect(vista.directas).toEqual([]);
  }
);

test('CA-5: acepta una colección válida de 50 reseñas', async () => {
  const vista = await abrirResenas(
    Promise.resolve({
      resenas: Array.from(
        { length: 50 },
        () => ({ ...resenaValida })
      ),
    })
  );

  expect(
    vista.dom.querySelectorAll('#lista-resenas .review')
  ).toHaveLength(50);
});

test('CA-21: presenta autores y textos literalmente sin interpretar HTML', async () => {
  const autor = '<img src=x onerror="alert(1)">';
  const texto = '<script>alert(1)</script> & café';

  const vista = await abrirResenas(
    Promise.resolve({
      resenas: [{ autor, texto, puntaje: 5 }],
    })
  );

  const lista = vista.dom.getElementById('lista-resenas')!;

  expect(
    lista.querySelector('.review-author')?.textContent
  ).toBe(autor);

  expect(
    lista.querySelector('.review-text')?.textContent
  ).toBe(texto);

  expect(lista.querySelector('img, script')).toBeNull();
});

function diferida() {
  let resolver!: (datos: unknown) => void;
  let rechazar!: (error: Error) => void;

  const promesa = new Promise<unknown>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });

  return { promesa, resolver, rechazar };
}

test.each(['éxito', 'error', 'inválida'])(
  'CA-22: descarta una respuesta antigua de tipo %s',
  async resultado => {
    const antigua = diferida();
    const reciente = diferida();

    const respuesta = vi.fn<() => Promise<unknown>>()
      .mockReturnValueOnce(antigua.promesa)
      .mockReturnValueOnce(reciente.promesa);

    const vista = await abrirResenas(respuesta);

    vista.dom.querySelector<HTMLButtonElement>(
      '#actualizar-resenas'
    )!.click();

    reciente.resolver({
      resenas: [{
        autor: 'Sol',
        texto: 'Listado más reciente',
        puntaje: 5,
      }],
    });

    await setImmediate();

    if (resultado === 'éxito') {
      antigua.resolver({
        resenas: [{
          autor: 'Lucía',
          texto: 'Listado antiguo',
          puntaje: 2,
        }],
      });
    } else if (resultado === 'error') {
      antigua.rechazar(new Error('Error antiguo'));
    } else {
      antigua.resolver({ resenas: null });
    }

    await setImmediate();

    expect(
      vista.dom.getElementById('lista-resenas')?.textContent
    ).toContain('Listado más reciente');

    expect(
      vista.dom.getElementById('lista-resenas')?.textContent
    ).not.toContain('Listado antiguo');

    expect(
      vista.dom.getElementById('resenas-estado')?.hidden
    ).toBe(true);
  }
);

test.each(['éxito', 'error'])(
  'CA-22: una finalización antigua de tipo %s no oculta la carga actual',
  async resultado => {
    const antigua = diferida();
    const reciente = diferida();

    const respuesta = vi.fn<() => Promise<unknown>>()
      .mockReturnValueOnce(antigua.promesa)
      .mockReturnValueOnce(reciente.promesa);

    const vista = await abrirResenas(respuesta);

    vista.dom.querySelector<HTMLButtonElement>(
      '#actualizar-resenas'
    )!.click();

    if (resultado === 'éxito') {
      antigua.resolver({
        resenas: [{
          autor: 'Sol',
          texto: 'Resultado antiguo',
          puntaje: 5,
        }],
      });
    } else {
      antigua.rechazar(new Error('Error antiguo'));
    }

    await setImmediate();

    const aviso = vista.dom.getElementById('resenas-estado')!;

    expect(aviso.hidden).toBe(false);
    expect(aviso.textContent).toMatch(/cargando/i);

    reciente.resolver({
      resenas: [{
        autor: 'Lucía',
        texto: 'Resultado vigente',
        puntaje: 4,
      }],
    });

    await setImmediate();

    expect(aviso.hidden).toBe(true);

    expect(
      vista.dom.getElementById('lista-resenas')?.textContent
    ).toContain('Resultado vigente');
  }
);