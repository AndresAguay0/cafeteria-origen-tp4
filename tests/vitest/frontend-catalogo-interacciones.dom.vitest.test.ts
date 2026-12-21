// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { beforeEach, expect, test, vi } from 'vitest';

const cafe = {
  id: '5',
  nombre: 'Cortado',
  precio: 3500,
  tipo: 'EXPRESO',
  descripcion: null,
  tamanio: null,
  variedad: { nombre: 'Brasil' },
};

const otro = {
  id: 8,
  nombre: 'Doble',
  cantidad: 3,
  precio: 4200,
};

const clave = 'origen.carrito';

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

// El setup de Vitest limpia los temporizadores
// y restaura el reloj después de cada prueba.

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout'],
  });
});

function solicitud(variables: unknown) {
  let resolver!: (datos: { productos: typeof cafe[] }) => void;
  let rechazar!: (error: Error) => void;

  const promesa = new Promise<{ productos: typeof cafe[] }>(
    (resolve, reject) => {
      resolver = resolve;
      rechazar = reject;
    },
  );

  return {
    variables: structuredClone(variables),
    promesa,

    async aceptar(producto = cafe) {
      resolver({ productos: [producto] });

      await setImmediate();
    },

    async fallar(mensaje: string) {
      rechazar(Object.assign(new Error(mensaje), {
        extensions: { code: 'BAD_USER_INPUT' },
      }));

      await setImmediate();
    },
  };
}

async function abrir(datos = new Map<string, string>()) {
  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html',
  );

  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k),
    clear: () => datos.clear(),
  };

  const consultas: ReturnType<typeof solicitud>[] = [];
  const operaciones: string[] = [];
  const envios: string[] = [];

  function consultar(documento: string, variables?: unknown) {
    const operacion = getOperationAST(parse(documento));
    const nombre = operacion?.name?.value;

    if (operacion?.operation === 'mutation') {
      envios.push(nombre ?? documento);
    }

    if (nombre === 'ConsultarSesion') {
      return Promise.resolve({ yo: null });
    }

    if (nombre !== 'ObtenerCatalogo') {
      operaciones.push(nombre ?? '');

      return Promise.resolve({ resenas: [] });
    }

    const consulta = solicitud(variables);

    consultas.push(consulta);

    return consulta.promesa;
  }

  async function fetch(
    recurso: string | URL | Request,
    opciones?: RequestInit,
  ) {
    const peticion = recurso instanceof Request
      ? recurso
      : undefined;

    const url = new URL(
      peticion?.url ?? String(recurso),
      'http://localhost',
    ).pathname;

    const metodo = (
      opciones?.method ??
      peticion?.method ??
      'GET'
    ).toUpperCase();

    // Registrar cualquier intento de escritura.

    if (!['GET', 'HEAD', 'OPTIONS'].includes(metodo)) {
      envios.push(metodo + ' ' + url);

      return Response.json(
        { error: 'Transporte inesperado' },
        { status: 400 },
      );
    }

    if (url !== '/api/comentarios') {
      operaciones.push(url);
    }

    return Response.json({ comentarios: [] });
  }

  const contexto = createContext({
    document: dom,
    consultar,
    localStorage,
    setTimeout,
    clearTimeout,
    URLSearchParams,
    fetch,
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
  await consultas[0]!.aceptar();

  function escribir(texto: string) {
    const campo = dom.querySelector<HTMLInputElement>(
      '#filtro-busqueda',
    )!;

    campo.value = texto;

    campo.dispatchEvent(new Event('input', {
      bubbles: true,
    }));
  }

  function tipo(valor: string) {
    dom.querySelector<HTMLButtonElement>(
      '.chip[data-tipo="' + valor + '"]',
    )!.click();
  }

  function origen(valor: string) {
    const campo = dom.querySelector<HTMLSelectElement>(
      '#filtro-variedad',
    )!;

    campo.value = valor;

    campo.dispatchEvent(new Event('change', {
      bubbles: true,
    }));
  }

  const agregar = () =>
    dom.querySelector<HTMLButtonElement>(
      '#productos-grid .btn-agregar',
    )!.click();

  const carrito = () =>
    JSON.parse(datos.get(clave) ?? '[]') as unknown[];

  const texto = (id: string) =>
    dom.getElementById(id)!.textContent?.trim();

  return {
    dom,
    consultas,
    operaciones,
    envios,
    escribir,
    tipo,
    origen,
    agregar,
    carrito,
    texto,
  };
}

test.each(['texto', 'tipo', 'origen'])(
  'CA-14: escritura rápida y última acción de %s',

  async accion => {
    const v = await abrir();

    v.tipo('espresso');

    await v.consultas.at(-1)!.aceptar();

    v.origen('Brasil');

    await v.consultas.at(-1)!.aceptar();

    const previas = v.consultas.length;

    v.escribir('c');

    await vi.advanceTimersByTimeAsync(100);

    v.escribir('cor');

    await vi.advanceTimersByTimeAsync(120);

    v.escribir('corta');

    await vi.advanceTimersByTimeAsync(249);

    expect(v.consultas).toHaveLength(previas);

    if (accion === 'tipo') {
      v.tipo('filtrado');
    } else if (accion === 'origen') {
      v.origen('Colombia');
    } else {
      await vi.advanceTimersByTimeAsync(1);
    }

    expect(v.consultas).toHaveLength(previas + 1);

    expect(v.consultas[previas]!.variables).toEqual({
      filtro: {
        texto: 'corta',
        tipo: accion === 'tipo' ? 'FILTRADO' : 'EXPRESO',
        origen: accion === 'origen' ? 'Colombia' : 'Brasil',
      },
    });

    await v.consultas[previas]!.aceptar();

    await vi.advanceTimersByTimeAsync(300);

    expect(v.consultas).toHaveLength(previas + 1);
  },
);

function textoVisible(nodo: HTMLElement) {
  for (
    let actual: HTMLElement | null = nodo;
    actual;
    actual = actual.parentElement
  ) {
    const estilo = getComputedStyle(actual);

    if (
      actual.hidden ||
      estilo.display === 'none' ||
      estilo.visibility === 'hidden'
    ) {
      return null;
    }
  }

  return nodo.textContent?.trim() ?? '';
}

for (const momento of [
  'durante la espera',
  'tras un éxito',
  'tras un rechazo',
  'al volver al mismo texto',
  'al cambiar tipo',
  'al cambiar origen',
]) {
  test.each(['éxito', 'error'])(
    'CA-15: ignora %s obsoleto ' + momento,

    async respuesta => {
      const v = await abrir();

      v.escribir('cort');

      await vi.advanceTimersByTimeAsync(250);

      const anterior = v.consultas[1]!;

      expect(anterior.variables).toMatchObject({
        filtro: { texto: 'cort' },
      });

      if (momento === 'al cambiar tipo') {
        v.tipo('espresso');
      } else if (momento === 'al cambiar origen') {
        v.origen('Brasil');
      } else {
        v.escribir('corta');
      }

      if (momento === 'al volver al mismo texto') {
        v.escribir('cort');
      }

      let vigente = cafe;

      if (momento === 'durante la espera') {
        await vi.advanceTimersByTimeAsync(125);

        expect(v.consultas).toHaveLength(2);
      } else {
        await vi.advanceTimersByTimeAsync(250);

        const nueva = v.consultas[2]!;

        if (momento === 'tras un rechazo') {
          await nueva.fallar('Filtro vigente inválido.');

          expect(
            textoVisible(
              v.dom.getElementById('aviso-catalogo')!,
            ),
          ).toContain('Filtro vigente inválido.');
        } else {
          vigente = {
            ...cafe,
            nombre: 'Cortado grande',
            precio: 4100,
          };

          await nueva.aceptar(vigente);
        }
      }

      const pantalla = () => [
        'productos-grid',
        'resultado-busqueda',
        'aviso-catalogo',
      ].map(id => {
        return textoVisible(v.dom.getElementById(id)!);
      });

      const antes = pantalla();

      expect(antes[0]).toContain(vigente.nombre);

      if (momento !== 'tras un rechazo') {
        expect(antes[2]).toBeFalsy();
      }

      // Mismo ID con otros datos para detectar cambios
      // en el producto que utiliza Agregar.

      if (respuesta === 'éxito') {
        await anterior.aceptar({
          ...cafe,
          nombre: 'Cortado viejo',
          precio: 2000,
        });
      } else {
        await anterior.fallar('Error obsoleto.');
      }

      expect.soft(pantalla()).toEqual(antes);

      v.agregar();

      expect.soft(v.carrito()).toMatchObject([
        {
          id: vigente.id,
          nombre: vigente.nombre,
          precio: vigente.precio,
          cantidad: 1,
        },
      ]);

      if (momento === 'durante la espera') {
        await vi.advanceTimersByTimeAsync(124);

        expect(v.consultas).toHaveLength(2);

        await vi.advanceTimersByTimeAsync(1);

        expect(v.consultas).toHaveLength(3);

        const nueva = v.consultas[2]!;

        expect(nueva.variables).toMatchObject({
          filtro: { texto: 'corta' },
        });

        await nueva.aceptar({
          ...cafe,
          nombre: 'Cortado actual',
        });

        expect(v.texto('productos-grid'))
          .toContain('Cortado actual');

        expect(v.texto('resultado-busqueda'))
          .toContain('corta');

        expect(
          textoVisible(
            v.dom.getElementById('aviso-catalogo')!,
          ),
        ).toBeFalsy();
      }
    },
  );
}

const linea = {
  nombre: cafe.nombre,
  precio: cafe.precio,
};

function visibles(dom: Document) {
  return Array.from(
    dom.querySelectorAll('#carrito .cart-item'),

    fila => ({
      nombre: fila.querySelector('.cart-item-name')!.textContent,

      cantidad: Number(
        fila.querySelector('.qty-control span')!.textContent,
      ),
    }),
  );
}

test.each([
  { caso: 'producto nuevo', id: undefined },
  { caso: 'ID numérico', id: 5 },
  { caso: 'ID textual', id: '5' },
])(
  'CA-16: Agregar y recargar sin enviar pedidos con $caso',

  async ({ id }) => {
    const inicial = id === undefined
      ? [otro]
      : [otro, { ...linea, id, cantidad: 2 }];

    const datos = new Map([
      [clave, JSON.stringify(inicial)],
    ]);

    const v = await abrir(datos);

    if (id !== undefined) {
      v.origen('Brasil');

      await v.consultas.at(-1)!.aceptar();
    }

    const llamadas = v.consultas.length;
    const otras = v.operaciones.length;

    expect(v.envios).toEqual([]);

    v.agregar();

    await vi.advanceTimersByTimeAsync(300);

    expect(v.consultas).toHaveLength(llamadas);
    expect(v.operaciones).toHaveLength(otras);
    expect(v.envios).toEqual([]);

    const cantidad = id === undefined ? 1 : 3;

    const guardado = v.carrito();

    expect(guardado).toHaveLength(2);

    expect(guardado).toContainEqual(otro);

    expect(guardado).toContainEqual({
      ...linea,
      id: id ?? cafe.id,
      cantidad,
    });

    const esperado = expect.arrayContaining([
      {
        nombre: otro.nombre,
        cantidad: otro.cantidad,
      },
      {
        nombre: cafe.nombre,
        cantidad,
      },
    ]);

    expect(visibles(v.dom)).toEqual(esperado);

    const recarga = await abrir(datos);

    expect(recarga.carrito()).toEqual(guardado);
    expect(visibles(recarga.dom)).toHaveLength(2);
    expect(visibles(recarga.dom)).toEqual(esperado);
    expect(recarga.envios).toEqual([]);
  },
);