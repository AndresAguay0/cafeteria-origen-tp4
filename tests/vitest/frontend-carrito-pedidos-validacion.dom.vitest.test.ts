// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import {
  buildSchema,
  getOperationAST,
  parse,
  print,
  validate,
  type SelectionSetNode,
} from 'graphql';
import { expect, test } from 'vitest';

const clave = 'origen.carrito';

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

const schema = buildSchema(
  readFileSync('src/graphql/schema.graphql', 'utf8'),
);

const producto = {
  id: 7,
  nombre: 'Cortado',
  precio: 1350,
  cantidad: 2,
};

const otro = {
  id: '8',
  nombre: 'Doble',
  precio: 1700,
  cantidad: 3,
};

function visible(elemento: Element): string {
  if (elemento.matches('[hidden], [aria-hidden="true"]')) {
    return '';
  }

  const estilo = getComputedStyle(elemento);

  if (estilo.display === 'none' || estilo.visibility === 'hidden') {
    return '';
  }

  return Array.from(elemento.childNodes, nodo => {
    if (nodo.nodeType === 3) return nodo.textContent;

    return nodo.nodeType === 1
      ? visible(nodo as Element)
      : '';
  }).join('').trim();
}

function filasVisibles(dom: Document): string[] {
  return Array.from(
    dom.querySelectorAll('#carrito .qty-control'),
    control => visible(control.parentElement!),
  );
}

async function abrir(
  lineas: unknown[] = [producto],
  yo: unknown = null,
) {
  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html',
  );

  const datos = new Map([[clave, JSON.stringify(lineas)]]);

  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k),
    clear: () => datos.clear(),
  };

  const llamadas: string[] = [];
  const pedidos: unknown[] = [];
  const documentos: string[] = [];

  async function consultar(documento: string, variables?: unknown) {
    const operacion = getOperationAST(parse(documento));

    llamadas.push(operacion?.name?.value ?? documento);

    if (operacion?.name?.value === 'ConsultarSesion') {
      return { yo };
    }

    if (operacion?.name?.value === 'CrearPedido') {
      documentos.push(documento);
      pedidos.push(structuredClone(variables));

      throw Object.assign(new Error('Pedido interceptado'), {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }

    return { productos: [] };
  }

  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method?.toUpperCase() ?? 'GET';

    llamadas.push(metodo + ' ' + url);

    if (metodo !== 'GET') {
      return Response.json(
        { error: 'Transporte inesperado' },
        { status: 400 },
      );
    }

    return Response.json({ comentarios: [] });
  }

  const contexto = createContext({
    document: dom,
    consultar,
    fetch,
    localStorage,
    setTimeout,
    clearTimeout,
    URLSearchParams,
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

  const mesa = dom.querySelector<HTMLInputElement>('#pedido-mesa')!;
  const cliente = dom.querySelector<HTMLInputElement>('#pedido-cliente')!;
  const formulario = dom.querySelector<HTMLFormElement>('#form-pedido')!;

  const aviso = () => visible(dom.querySelector('#pedido-feedback')!);

  async function enviar(numero = '4', nombre = 'Ana') {
    mesa.value = numero;
    cliente.value = nombre;

    const inicio = llamadas.length;

    formulario.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      }),
    );

    await setImmediate();

    return llamadas.slice(inicio);
  }

  async function comprobarBloqueo(
    motivo: RegExp,
    numero = '4',
    nombre = 'Ana',
  ) {
    const antes = filasVisibles(dom);
    const pedidosPrevios = pedidos.length;

    expect(await enviar(numero, nombre)).toEqual([]);

    expect(pedidos).toHaveLength(pedidosPrevios);

    expect(aviso()).toMatch(motivo);

    expect(aviso()).not.toMatch(
      /BAD_USER_INPUT|INTERNAL_SERVER_ERROR|extensions|GraphQLError/,
    );

    expect(aviso()).not.toMatch(
      /enviando|pedido recibido|éxito/i,
    );

    expect(JSON.parse(datos.get(clave)!)).toStrictEqual(lineas);

    expect(filasVisibles(dom)).toEqual(antes);

    expect(mesa.value).toBe(numero);
    expect(cliente.value).toBe(nombre);
  }

  return {
    dom,
    enviar,
    comprobarBloqueo,
    mesa,
    cliente,
    pedidos,
    documentos,
    aviso,
    guardado: () => JSON.parse(datos.get(clave)!) as unknown,
  };
}

const items = [{ productoId: '7', cantidad: 2 }];

// CA-7: Validación de líneas y cantidades.

test.each([0, 1, 20, 21])(
  'CA-7: envío directo con %i líneas',
  async cantidad => {
    const lineas = Array.from(
      { length: cantidad },
      (_, indice) => ({
        ...producto,
        id: indice + 1,
        cantidad: cantidad === 20 ? 20 : 1,
      }),
    );

    const v = await abrir(lineas);

    if (cantidad === 0 || cantidad === 21) {
      await v.comprobarBloqueo(
        /carrito|producto|línea|renglón/i,
      );

      return;
    }

    expect(await v.enviar()).toEqual(['CrearPedido']);

    expect(v.pedidos).toHaveLength(1);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        mesaId: 4,
        cliente: 'Ana',
        items: lineas.map(l => ({
          productoId: String(l.id),
          cantidad: l.cantidad,
        })),
      },
    });
  },
);

test.each([0, 21, 1.5, '2'])(
  'CA-7: cantidad inválida %j en la última línea bloquea todo',
  async cantidad => {
    const v = await abrir([
      otro,
      { ...producto, cantidad },
    ]);

    await v.comprobarBloqueo(
      /carrito|producto|cantidad/i,
    );
  },
);

// CA-8: Identificadores de productos.

test.each([1, '1', 2147483647, '2147483647'])(
  'CA-8: admite ID %j y lo envía como texto',
  async id => {
    const v = await abrir([{ ...producto, id }]);

    expect(await v.enviar()).toEqual(['CrearPedido']);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        mesaId: 4,
        cliente: 'Ana',
        items: [
          {
            productoId: String(id),
            cantidad: 2,
          },
        ],
      },
    });
  },
);

test.each([
  false,
  true,
  null,
  {},
  [5],
  '',
  ' ',
  ' 5',
  '5 ',
  ' 5 ',
  '05',
  '+5',
  '-1',
  '-5',
  '0',
  '1.0',
  '1e2',
  '5x',
  '5e1',
  '5.0',
  '5.4',
  '5abc',
  0,
  -1,
  -5,
  1.5,
  5.4,
  2147483648,
  '2147483648',
  Number.MAX_SAFE_INTEGER,
  String(Number.MAX_SAFE_INTEGER),
  Number.MAX_SAFE_INTEGER + 1,
  '9007199254740992',
  '<em data-id-invalido>privado</em>',
].map(id => ({ id })))(
  'CA-8: rechaza ID $id sin convertirlo ni omitir la línea',
  async ({ id }) => {
    const inicial = [
      otro,
      { ...producto, id },
    ];

    const v = await abrir(inicial);

    const antes = filasVisibles(v.dom);

    expect(antes).toHaveLength(2);

    await v.comprobarBloqueo(
      /carrito|producto|identificador/i,
    );

    expect(v.pedidos).toHaveLength(0);

    expect(v.guardado()).toStrictEqual(inicial);

    expect(filasVisibles(v.dom)).toEqual(antes);

    const aviso = v.dom.getElementById('pedido-feedback')!;
    const mensaje = v.aviso();

    expect(
      aviso.querySelector('[data-id-invalido]'),
    ).toBeNull();

    // Un número en una explicación del rango válido
    // no implica que se refleje el ID.
    if (id === 0 || id === '0') {
      expect(mensaje).not.toMatch(
        /(?:\bid|identificador|producto|valor)\s*[:=#]?\s*["'«]?0\b/i,
      );
    } else if (String(id).trim()) {
      expect(mensaje).not.toContain(String(id));
    }
  },
);

// CA-9: Validación de mesa.

test.each(['1', '20'])(
  'CA-9: acepta mesa %s y envía un entero',
  async mesa => {
    const v = await abrir();

    expect(await v.enviar(mesa)).toEqual(['CrearPedido']);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        mesaId: Number(mesa),
        cliente: 'Ana',
        items,
      },
    });
  },
);

test.each([
  '0',
  '21',
  '1.5',
  '2a',
  'abc',
  '1e1',
  '-1',
  '+1',
  ' 2 ',
  ' ',
])(
  'CA-9: rechaza mesa %j sin truncar ni perder el formulario',
  async mesa => {
    const v = await abrir();

    await v.comprobarBloqueo(
      /mesa/i,
      mesa,
      '  Ana  ',
    );
  },
);

test(
  'CA-9: se vuelve a validar al corregir la mesa en la misma pantalla',
  async () => {
    const v = await abrir();

    await v.comprobarBloqueo(/mesa/i, '21');

    expect(await v.enviar('2')).toEqual(['CrearPedido']);

    expect(v.pedidos).toHaveLength(1);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        mesaId: 2,
        cliente: 'Ana',
        items,
      },
    });
  },
);

// CA-10: Validación del nombre opcional.

test.each(['A', 'Ana  Sol', 'a'.repeat(100)])(
  'CA-10: recorta solo extremos del nombre %j',
  async cliente => {
    const v = await abrir();

    expect(
      await v.enviar('4', '  ' + cliente + '  '),
    ).toEqual(['CrearPedido']);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        mesaId: 4,
        cliente,
        items,
      },
    });

    expect(v.cliente.minLength).toBeLessThanOrEqual(1);

    expect(
      v.cliente.maxLength === -1 ||
      v.cliente.maxLength >= 100,
    ).toBe(true);
  },
);

test(
  'CA-10: impide 101 caracteres después de recortar y conserva el original',
  async () => {
    const v = await abrir();

    await v.comprobarBloqueo(
      /nombre|cliente/i,
      '4',
      '  ' + 'x'.repeat(101) + '  ',
    );
  },
);

test.each(['', '   '])(
  'CA-10: nombre opcional %j se omite del input',
  async nombre => {
    const v = await abrir();

    expect(await v.enviar('4', nombre)).toEqual(['CrearPedido']);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        mesaId: 4,
        items,
      },
    });

    expect(v.cliente.required).toBe(false);
  },
);

// CA-11: Retiro por barra.

test.each(['', 'Ana'])(
  'CA-11: sin mesa permite retiro por barra con nombre %j',
  async nombre => {
    const v = await abrir();

    expect(await v.enviar('', nombre)).toEqual(['CrearPedido']);

    expect(v.pedidos[0]).toStrictEqual({
      input: {
        items,
        ...(nombre ? { cliente: nombre } : {}),
      },
    });

    expect(v.mesa.required).toBe(false);

    expect(v.aviso()).not.toMatch(
      /mesa inválida|pedido recibido/i,
    );
  },
);

// CA-12: Contrato de la mutación GraphQL.

function seleccion(
  conjunto: SelectionSetNode,
  prefijo = '',
): string[] {
  return conjunto.selections.flatMap(n => {
    if (n.kind !== 'Field') {
      throw new Error('Selección inesperada');
    }

    const ruta = prefijo + n.name.value;

    return n.selectionSet
      ? seleccion(n.selectionSet, ruta + '.')
      : [ruta];
  }).sort();
}

test(
  'CA-12: mutación constante, mínima y válida según el esquema, sin REST',
  async () => {
    const v = await abrir();

    expect(await v.enviar('4', 'Ana')).toEqual(['CrearPedido']);

    const documento = v.documentos[0]!;
    const doc = parse(documento);

    expect(validate(schema, doc)).toEqual([]);

    expect(doc.definitions).toHaveLength(1);

    const op = getOperationAST(doc)!;

    expect(op.operation).toBe('mutation');

    expect(op.name?.value).toBe('CrearPedido');

    expect(
      op.variableDefinitions?.map(d => print(d)),
    ).toEqual(['$input: NuevoPedidoInput!']);

    expect(op.selectionSet.selections).toHaveLength(1);

    const raiz = op.selectionSet.selections[0]!;

    expect(
      raiz.kind === 'Field' &&
      raiz.arguments?.map(a => print(a)),
    ).toEqual(['input: $input']);

    expect(seleccion(op.selectionSet)).toEqual([
      'crearPedido.id',
      'crearPedido.estado',
      'crearPedido.total',
      'crearPedido.mesa.numero',
    ].sort());

    expect(
      await v.enviar('2', 'Otro nombre'),
    ).toEqual(['CrearPedido']);

    expect(v.documentos).toEqual([
      documento,
      documento,
    ]);
  },
);

// CA-13: Variables exactas del pedido.

test(
  'CA-13: variables exactas sin precios, nombres de productos ni datos privados',
  async () => {
    const lineas = [
      {
        ...producto,
        cliente: 'privado',
        sesion: { id: '99' },
      },
      otro,
    ];

    const v = await abrir(lineas);

    expect(await v.enviar()).toEqual(['CrearPedido']);

    expect(v.pedidos).toStrictEqual([
      {
        input: {
          mesaId: 4,
          cliente: 'Ana',
          items: [
            ...items,
            { productoId: '8', cantidad: 3 },
          ],
        },
      },
    ]);
  },
);

// CA-14: Creación pública con campos opcionales.

for (const yo of [
  null,
  {
    id: '9',
    usuario: 'visitante',
    nombre: 'Visitante',
    rol: 'MOZO',
  },
]) {
  test.each([
    {
      mesa: '4',
      nombre: 'Ana',
      opcionales: { mesaId: 4, cliente: 'Ana' },
    },
    {
      mesa: '4',
      nombre: '',
      opcionales: { mesaId: 4 },
    },
    {
      mesa: '',
      nombre: 'Ana',
      opcionales: { cliente: 'Ana' },
    },
    {
      mesa: '',
      nombre: '',
      opcionales: {},
    },
  ])(
    'CA-14: ' +
      (yo ? 'autenticado' : 'anónimo') +
      ' mesa $mesa y nombre $nombre sin consultar sesión',
    async ({ mesa, nombre, opcionales }) => {
      const v = await abrir([producto], yo);

      expect(
        await v.enviar(mesa, nombre),
      ).toEqual(['CrearPedido']);

      expect(v.pedidos).toStrictEqual([
        {
          input: {
            items,
            ...opcionales,
          },
        },
      ]);

      expect(v.guardado()).toStrictEqual([producto]);

      expect(v.mesa.value).toBe(mesa);

      expect(v.cliente.value).toBe(nombre);
    },
  );
}