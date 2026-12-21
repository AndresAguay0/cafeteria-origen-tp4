// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test } from 'vitest';

const clave = 'origen.carrito';
const cafe = { id: 5, nombre: 'Cortado', precio: 1350, cantidad: 2 };
const otro = { id: '8', nombre: 'Doble', precio: 0, cantidad: 1 };
const rechazo = 'Producto sin disponibilidad.';
const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');

async function abrir(lineas: unknown[]) {
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const datos = new Map([[clave, JSON.stringify(lineas)]]);

  let sinEspacio = false;

  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,

    setItem(k: string, valor: string) {
      if (k === clave && sinEspacio) {
        throw new DOMException('Sin espacio', 'QuotaExceededError');
      }

      datos.set(k, valor);
    },

    removeItem: (k: string) => datos.delete(k),
    clear: () => datos.clear(),
  };

  const envios: string[] = [];

  let rechazar!: (error: Error) => void;

  const pendiente = new Promise<unknown>((_, reject) => {
    rechazar = reject;
  });

  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method?.toUpperCase() ?? 'GET';

    if (metodo === 'GET') {
      return Response.json({ comentarios: [] });
    }

    envios.push(metodo + ' ' + url);

    return Response.json(
      { error: 'Transporte inesperado' },
      { status: 400 },
    );
  }

  async function consultar(documento: string) {
    const op = getOperationAST(parse(documento));

    if (op?.operation === 'mutation') {
      envios.push(op.name?.value ?? documento);
    }

    if (op?.name?.value === 'ConsultarSesion') {
      return { yo: null };
    }

    if (op?.name?.value === 'CrearPedido') {
      return pendiente;
    }

    return {
      productos: [{
        id: '5',
        nombre: cafe.nombre,
        precio: cafe.precio,
        tipo: 'EXPRESO',
        descripcion: null,
        tamanio: null,
        variedad: null,
      }],
    };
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

  const filas = () =>
    Array.from(dom.querySelectorAll('#carrito .cart-item'));

  const formulario =
    dom.querySelector<HTMLFormElement>('#form-pedido')!;

  const mesa =
    dom.querySelector<HTMLInputElement>('#pedido-mesa')!;

  const cliente =
    dom.querySelector<HTMLInputElement>('#pedido-cliente')!;

  function pulsar(
    nombre: string,
    accion: 'mas' | 'menos' | 'quitar',
  ) {
    const fila = filas().find(f =>
      f.querySelector('.cart-item-name')?.textContent === nombre,
    );

    fila!
      .querySelector<HTMLButtonElement>(
        '[data-acc="' + accion + '"]',
      )!
      .click();
  }

  function visible(destino: string | Element) {
    const nodo = typeof destino === 'string'
      ? dom.getElementById(destino)
      : destino;

    if (!nodo) return '';

    function oculto(el: Element) {
      const estilo = getComputedStyle(el);

      return (
        el.matches('[hidden], [aria-hidden="true"]') ||
        estilo.display === 'none' ||
        estilo.visibility === 'hidden' ||
        estilo.visibility === 'collapse' ||
        estilo.opacity === '0'
      );
    }

    for (let el = nodo.parentElement; el; el = el.parentElement) {
      if (oculto(el)) return '';
    }

    function texto(el: Element): string {
      if (oculto(el)) return '';

      return Array.from(el.childNodes, hijo => {
        if (hijo.nodeType === 3) {
          return hijo.textContent ?? '';
        }

        return hijo.nodeType === 1
          ? texto(hijo as Element)
          : '';
      }).join('');
    }

    return texto(nodo).trim();
  }

  async function enviar() {
    mesa.value = '4';
    cliente.value = 'Ana';

    formulario.requestSubmit();

    await setImmediate();
  }

  async function reenviar() {
    formulario.dispatchEvent(new Event('submit', {
      bubbles: true,
      cancelable: true,
    }));

    await setImmediate();
  }

  async function responder() {
    expect(envios).toEqual(['CrearPedido']);

    rechazar(Object.assign(new Error(rechazo), {
      extensions: { code: 'BAD_USER_INPUT' },
    }));

    await setImmediate();

    expect(visible('pedido-feedback')).toContain(rechazo);
  }

  return {
    filas,
    pulsar,
    enviar,
    reenviar,
    envios,
    responder,
    visible,
    formulario,
    mesa,
    cliente,

    agregar: () =>
      dom.querySelector<HTMLButtonElement>(
        '#productos-grid .btn-agregar',
      )!.click(),

    guardado: () =>
      JSON.parse(datos.get(clave) ?? 'null') as unknown[],

    aviso: () => visible('pedido-feedback'),

    avisoGuardado: () => visible('aviso-guardado'),

    bloquearEscritura(bloquear: boolean) {
      sinEspacio = bloquear;
    },
  };
}

const privado = 'dato-reservado';

// Las claves también pueden coincidir con las permitidas,
// pero a un nivel incorrecto.

const objeto = {
  nombre: privado,
  cliente: privado,
  sesion: { id: privado },
};

const arreglo = [
  privado,
  {
    historial: [privado],
    precio: privado,
  },
];

const producto = {
  id: 9,
  nombre: 'Filtrado',
  precio: 1700,
  cantidad: 4,
};

async function comprobarRecuperacion(
  danada: unknown,
  camposValidos: Partial<typeof producto>,
) {
  const v = await abrir([cafe, danada, otro]);

  v.pulsar(cafe.nombre, 'mas');

  const guardado = v.guardado();

  expect(guardado).toHaveLength(3);
  expect(guardado).toContainEqual({ ...cafe, cantidad: 3 });
  expect(guardado).toContainEqual(otro);

  expect.soft(JSON.stringify(guardado)).not.toContain(privado);

  if (Object.keys(camposValidos).length) {
    expect(guardado).toContainEqual(
      expect.objectContaining(camposValidos),
    );
  }

  // La selección de campos tampoco debe convertir
  // la línea dañada en un producto válido.

  const recarga = await abrir(guardado);

  expect(recarga.filas()).toHaveLength(3);

  const invalida = recarga.filas().find(f => {
    const nombre = f.querySelector('.cart-item-name')?.textContent;

    return nombre !== cafe.nombre && nombre !== otro.nombre;
  });

  expect(invalida).toBeDefined();

  // La línea debe estar señalada al recargar,
  // antes de intentar el envío.

  expect(recarga.visible(invalida!)).toMatch(
    /inválid|incorrect|error|dañad|incomplet|revis|falt|correg|no válid/i,
  );

  await recarga.enviar();

  expect(recarga.envios).toEqual([]);

  invalida!
    .querySelector<HTMLButtonElement>('[data-acc="quitar"]')!
    .click();

  expect(recarga.guardado()).toHaveLength(2);

  expect(recarga.guardado()).toContainEqual({
    ...cafe,
    cantidad: 3,
  });

  expect(recarga.guardado()).toContainEqual(otro);

  return guardado;
}

for (const campo of ['id', 'nombre', 'precio', 'cantidad'] as const) {
  test.each([
    { tipo: 'objeto', valor: objeto },
    { tipo: 'arreglo', valor: arreglo },
  ])(
    'CA-6: excluye datos privados en ' + campo +
    ' de tipo $tipo y conserva los campos recuperables',

    async ({ valor }) => {
      const validos: Partial<typeof producto> = { ...producto };

      delete validos[campo];

      await comprobarRecuperacion(
        { ...producto, [campo]: valor },
        validos,
      );
    },
  );

  test(
    'CA-6: un booleano en ' + campo +
    ' no se convierte en un dato válido al guardar',

    async () => {
      const validos: Partial<typeof producto> = { ...producto };

      delete validos[campo];

      const guardado = await comprobarRecuperacion(
        { ...producto, [campo]: true },
        validos,
      );

      const linea = guardado.find(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' &&
          item !== null &&
          Object.entries(validos).every(
            ([k, valor]) => Reflect.get(item, k) === valor,
          ),
      );

      expect(linea).toBeDefined();

      const valor = linea![campo];

      switch (campo) {
        case 'id':
          expect(
            typeof valor === 'string'
              ? /^[1-9][0-9]*$/.test(valor)
              : typeof valor === 'number' &&
                Number.isSafeInteger(valor) &&
                valor > 0,
          ).toBe(false);
          break;

        case 'nombre':
          expect(
            typeof valor === 'string' &&
            valor.trim().length > 0,
          ).toBe(false);
          break;

        case 'precio':
          expect(
            typeof valor === 'number' &&
            Number.isFinite(valor) &&
            valor >= 0,
          ).toBe(false);
          break;

        case 'cantidad':
          expect(
            typeof valor === 'number' &&
            Number.isInteger(valor) &&
            valor >= 1 &&
            valor <= 20,
          ).toBe(false);
          break;
      }
    },
  );
}

test('CA-6: una línea que es un arreglo no vuelve a guardar datos privados', async () => {
  await comprobarRecuperacion(arreglo, {});
});

test('CA-6: conserva IDs de ambos tipos, el precio cero y el nombre literal al editar', async () => {
  const valido = {
    ...otro,
    nombre: 'Café [especial] {"nombre":"Brasil"}',
  };

  const v = await abrir([cafe, valido]);

  v.pulsar(valido.nombre, 'mas');

  expect(v.guardado()).toStrictEqual([
    cafe,
    { ...valido, cantidad: 2 },
  ]);

  await v.enviar();

  expect(v.envios).toEqual(['CrearPedido']);

  await v.responder();
});

type Vista = Awaited<ReturnType<typeof abrir>>;

async function validarMientrasEspera(v: Vista) {
  await v.enviar();

  expect(v.envios).toEqual(['CrearPedido']);

  const guardadoAnterior = v.guardado();

  // CA-15: no permite editar mientras espera la respuesta.

  v.pulsar(cafe.nombre, 'mas');
  v.pulsar(cafe.nombre, 'menos');
  v.agregar();
  v.pulsar(cafe.nombre, 'quitar');

  expect(v.filas()).toHaveLength(1);
  expect(v.guardado()).toStrictEqual(guardadoAnterior);

  expect(
    v.filas()[0]!.querySelector('.qty-control span')?.textContent,
  ).toBe(String(cafe.cantidad));

  // Un segundo submit tampoco debe iniciar otra mutación.

  await v.reenviar();

  expect(v.envios).toEqual(['CrearPedido']);
  expect(v.guardado()).toStrictEqual(guardadoAnterior);
  expect(v.mesa.value).toBe('4');
  expect(v.cliente.value).toBe('Ana');
}

test('CA-6: editar tras un rechazo GraphQL sin validación local conserva el aviso del servidor', async () => {
  const v = await abrir([cafe]);

  await v.enviar();
  await v.responder();

  v.pulsar(cafe.nombre, 'mas');

  expect(v.guardado()).toStrictEqual([
    { ...cafe, cantidad: 3 },
  ]);

  expect(v.aviso()).toContain(rechazo);
});

test('CA-15: bloquea envíos y ediciones concurrentes y permite editar después del rechazo', async () => {
  const v = await abrir([cafe]);

  await validarMientrasEspera(v);
  await v.responder();

  v.agregar();

  expect(v.filas()).toHaveLength(1);

  expect(v.guardado()).toStrictEqual([
    { ...cafe, cantidad: 3 },
  ]);

  expect(v.aviso()).toContain(rechazo);
});

test.each(['antes', 'después'])(
  'CA-6: fallo de escritura %s del rechazo GraphQL y recuperación independiente de los avisos',

  async momento => {
    const v = await abrir([cafe]);

    if (momento === 'antes') {
      v.bloquearEscritura(true);

      v.pulsar(cafe.nombre, 'mas');
      v.pulsar(cafe.nombre, 'menos');

      expect(v.avisoGuardado()).toMatch(
        /guardar|memoria|almacenamiento/i,
      );
    }

    await validarMientrasEspera(v);

    if (momento === 'antes') {
      expect(v.avisoGuardado()).toMatch(
        /guardar|memoria|almacenamiento/i,
      );
    }

    await v.responder();

    if (momento === 'antes') {
      expect(v.avisoGuardado()).toMatch(
        /guardar|memoria|almacenamiento/i,
      );
    }

    v.bloquearEscritura(true);

    v.agregar();

    expect(v.avisoGuardado()).toMatch(
      /guardar|memoria|almacenamiento/i,
    );

    expect.soft(v.aviso()).toContain(rechazo);

    v.bloquearEscritura(false);

    v.pulsar(cafe.nombre, 'mas');

    expect(v.guardado()).toStrictEqual([
      { ...cafe, cantidad: 4 },
    ]);

    expect(v.avisoGuardado()).toBe('');
    expect(v.aviso()).toContain(rechazo);
  },
);

test('CA-6: resolver la validación no borra el fallo de escritura hasta que se logra guardar', async () => {
  const v = await abrir([]);

  await v.enviar();

  expect(v.aviso()).toMatch(/vacío|inválid|agreg/i);

  v.bloquearEscritura(true);

  v.agregar();

  expect(v.aviso()).not.toMatch(/vacío|inválid/i);

  expect(v.avisoGuardado()).toMatch(
    /guardar|memoria|almacenamiento/i,
  );

  expect(v.guardado()).toEqual([]);

  v.bloquearEscritura(false);

  v.pulsar(cafe.nombre, 'mas');

  expect(v.avisoGuardado()).toBe('');

  expect(v.guardado()).toStrictEqual([
    { ...cafe, id: '5', cantidad: 2 },
  ]);

  expect(v.envios).toEqual([]);
});