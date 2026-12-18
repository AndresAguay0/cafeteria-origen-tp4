// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test } from 'vitest';

const clave = 'origen.carrito';
const marca = '<em data-prueba>Reserva</em>';

const carrito = [
  { id: '8', nombre: marca, precio: 500, cantidad: 2 },
];

const confirmado = {
  id: '72',
  estado: 'PENDIENTE',
  mesa: { numero: 4 },
  total: 1750,
};

const advertencia =
  'No pudimos confirmar el pedido. Si volvés a enviarlo, podrías duplicarlo.';

const pesos = (n: number) =>
  n.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).replace(/\s+/g, ' ');

function errorGraphQL(mensaje: string, code: string) {
  return Object.assign(new Error(mensaje), {
    extensions: { code },
  });
}

async function enviar(
  respuesta: () => unknown,
  fallaGuardado = false,
  numeroMesa = '4',
) {
  const leer = (ruta: string) =>
    readFileSync('src/public/' + ruta, 'utf8');

  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html',
  );

  const datos = new Map([[clave, JSON.stringify(carrito)]]);

  function escribir(k: string) {
    if (fallaGuardado && k === clave) {
      throw new DOMException('Sin espacio', 'QuotaExceededError');
    }
  }

  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,

    setItem(k: string, valor: string) {
      escribir(k);
      datos.set(k, valor);
    },

    removeItem(k: string) {
      escribir(k);
      datos.delete(k);
    },

    clear() {
      escribir(clave);
      datos.clear();
    },
  };

  const operaciones: string[] = [];

  async function consultar(documento: string) {
    const op = getOperationAST(parse(documento));

    operaciones.push(op?.name?.value ?? documento);

    if (op?.name?.value === 'ConsultarSesion') {
      return { yo: null };
    }

    if (op?.name?.value === 'CrearPedido') {
      return respuesta();
    }

    return { productos: [] };
  }

  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method?.toUpperCase() ?? 'GET';

    operaciones.push(metodo + ' ' + url);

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

  const campo = (id: string) =>
    dom.getElementById(id) as HTMLInputElement;

  const visible = (id: string) => {
    const nodo = dom.getElementById(id)!;

    if (nodo.closest('[hidden]')) return '';

    const copia = nodo.cloneNode(true) as Element;

    copia.querySelectorAll('[hidden]').forEach(n => n.remove());

    return copia.textContent!.replace(/\s+/g, ' ').trim();
  };

  const mesa = campo('pedido-mesa');
  const cliente = campo('pedido-cliente');
  const form = dom.querySelector<HTMLFormElement>('#form-pedido')!;

  mesa.value = numeroMesa;
  cliente.value = marca;

  operaciones.length = 0;

  form.requestSubmit();

  await setImmediate();

  expect(operaciones).toEqual(['CrearPedido']);

  const guardado: unknown = JSON.parse(
    datos.get(clave) ?? '[]',
  );

  return {
    dom,
    form,
    mesa,
    cliente,
    visible,
    guardado,
    numeroMesa,
    seguimiento: campo('seguimiento-id').value,
    mensaje: visible('pedido-feedback'),
  };
}

function comprobarConservacion(
  v: Awaited<ReturnType<typeof enviar>>,
) {
  expect(v.guardado).toStrictEqual(carrito);
  expect(v.visible('carrito')).toContain(marca);
  expect(v.visible('resumen-total')).toBe(pesos(1000));
  expect(v.mesa.value).toBe(v.numeroMesa);
  expect(v.cliente.value).toBe(marca);
  expect(v.seguimiento).toBe('');

  expect(v.mensaje).not.toMatch(
    /recibido|pedido confirmado|Traza privada|SELECT \*/i,
  );

  expect(v.dom.querySelector('[data-prueba]')).toBeNull();
}

function comprobarLimpieza(
  v: Awaited<ReturnType<typeof enviar>>,
  fallo = false,
) {
  expect(v.visible('resumen-total')).toBe(pesos(0));
  expect(v.visible('resumen-carrito')).toBe('');

  expect(
    v.dom.querySelectorAll('#carrito .cart-item'),
  ).toHaveLength(0);

  expect(v.mesa.value).toBe('');
  expect(v.cliente.value).toBe('');
  expect(v.guardado).toStrictEqual(fallo ? carrito : []);
}

// CA-16: Confirmación válida según el contrato GraphQL.

test.each([
  { caso: 'total del servidor', total: 1750 },
  { caso: 'total cero', total: 0 },
  { caso: 'total máximo', total: 2147483647 },
])(
  'CA-16: confirmación con mesa y $caso',
  async ({ total }) => {
    const v = await enviar(() => ({
      crearPedido: { ...confirmado, total },
    }));

    expect(v.mensaje).toContain('#72');
    expect(v.mensaje).toMatch(/mesa 4/i);
    expect(v.mensaje).toMatch(/pendiente/i);
    expect(v.mensaje).toContain(pesos(total));
    expect(v.seguimiento).toBe('72');

    expect(v.mensaje).not.toMatch(
      /rechaz|duplicarlo|no pudimos/i,
    );

    expect(
      v.form.contains(v.dom.getElementById('pedido-respuesta')),
    ).toBe(false);

    comprobarLimpieza(v);
  },
);

test.each(['1', '2147483647'])(
  'CA-16: acepta identificador textual válido %s',
  async id => {
    const v = await enviar(() => ({
      crearPedido: { ...confirmado, id },
    }));

    expect(v.mensaje).toContain('#' + id);
    expect(v.seguimiento).toBe(id);

    comprobarLimpieza(v);
  },
);

test('CA-16: confirma retiro por barra cuando la mesa es null', async () => {
  const v = await enviar(
    () => ({
      crearPedido: {
        ...confirmado,
        mesa: null,
      },
    }),
    false,
    '',
  );

  expect(v.mensaje).toContain('#72');
  expect(v.mensaje).toMatch(/retir.*barra/i);
  expect(v.mensaje).toMatch(/pendiente/i);
  expect(v.mensaje).toContain(pesos(1750));
  expect(v.seguimiento).toBe('72');

  comprobarLimpieza(v);
});

// CA-17: Limpieza después de una confirmación válida.

test('CA-17: limpia carrito, formulario y almacenamiento', async () => {
  const v = await enviar(() => ({
    crearPedido: confirmado,
  }));

  comprobarLimpieza(v);

  expect(v.seguimiento).toBe('72');
  expect(v.mensaje).toContain('#72');
});

/// CA-18: Fallo de limpieza persistente.

test.each([
  {
    destino: 'mesa',
    numeroMesa: '4',
    mesa: { numero: 4 },
    mensajeDestino: /mesa 4/i,
  },
  {
    destino: 'retiro por barra',
    numeroMesa: '',
    mesa: null,
    mensajeDestino: /retiro por barra/i,
  },
])(
  'CA-18: conserva la confirmación de $destino si falla la limpieza persistente',
  async ({ numeroMesa, mesa, mensajeDestino }) => {
    const v = await enviar(
      () => ({
        crearPedido: {
          ...confirmado,
          mesa,
        },
      }),
      true,
      numeroMesa,
    );

    expect(v.mensaje).toContain('#72');
    expect(v.mensaje).toMatch(/pendiente/i);
    expect(v.mensaje).toMatch(mensajeDestino);
    expect(v.mensaje).toContain(pesos(1750));
    expect(v.seguimiento).toBe('72');

    comprobarLimpieza(v, true);

    expect(v.visible('aviso-guardado')).toMatch(
      /reaparecer|volver a aparecer/i,
    );

    expect(v.mensaje).not.toMatch(
      /rechaz|duplicarlo|no pudimos/i,
    );
  },
);

// CA-19: Respuestas inciertas o inválidas.

test.each([
  {
    caso: 'error de red',
    respuesta: () => {
      throw new Error('Traza privada');
    },
  },
  {
    caso: 'error interno',
    respuesta: () => {
      throw errorGraphQL(
        'Traza privada',
        'INTERNAL_SERVER_ERROR',
      );
    },
  },
  {
    caso: 'JSON ilegible',
    respuesta: () => {
      throw new SyntaxError('Respuesta ilegible');
    },
  },
  {
    caso: 'respuesta nula',
    respuesta: () => null,
  },
  {
    caso: 'mutación sin resultado',
    respuesta: () => ({}),
  },
  {
    caso: 'pedido nulo',
    respuesta: () => ({ crearPedido: null }),
  },
])(
  'CA-19: $caso conserva los datos y advierte sin reintentar',
  async ({ respuesta }) => {
    const v = await enviar(respuesta);

    expect(v.mensaje).toContain(advertencia);

    comprobarConservacion(v);
  },
);

test.each([
  { id: undefined },
  { id: null },
  { id: 72 },
  { id: '0' },
  { id: '072' },
  { id: '2147483648' },
  { id: marca },
  { estado: undefined },
  { estado: 'abierto' },
  { estado: 'EN_PREPARACION' },
  { mesa: undefined },
  { mesa: null },
  { mesa: '4' },
  { mesa: { numero: '4' } },
  { mesa: { numero: 7 } },
  { total: undefined },
  { total: -1 },
  { total: {} },
  { total: null },
  { total: '1750.00' },
  { total: 'no numérico' },
  { total: 1750.5 },
  { total: 2147483648 },
].map(cambio => ({
  caso:
    Object.keys(cambio)[0] +
    ' = ' +
    JSON.stringify(Object.values(cambio)[0]),
  cambio,
})))(
  'CA-19: confirmación inválida con $caso conserva los datos',
  async ({ cambio }) => {
    const v = await enviar(() => ({
      crearPedido: {
        ...confirmado,
        ...cambio,
      },
    }));

    expect(v.mensaje).toContain(advertencia);

    comprobarConservacion(v);
  },
);

test('CA-19: rechaza una mesa asignada cuando se solicitó retiro por barra', async () => {
  const v = await enviar(
    () => ({
      crearPedido: confirmado,
    }),
    false,
    '',
  );

  expect(v.mensaje).toContain(advertencia);

  comprobarConservacion(v);
});

// CA-20: Mensajes públicos y protección de información interna.

test.each([
  'BAD_USER_INPUT',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'TOO_MANY_REQUESTS',
])(
  'CA-20: muestra únicamente el mensaje público de %s',
  async code => {
    const v = await enviar(() => {
      throw Object.assign(errorGraphQL(marca, code), {
        stack: 'Traza privada',
        detalle: 'SELECT *',
      });
    });

    expect(v.mensaje).toContain(marca);
    expect(v.mensaje).not.toContain(advertencia);
    expect(v.mensaje).not.toContain(code);

    comprobarConservacion(v);
  },
);