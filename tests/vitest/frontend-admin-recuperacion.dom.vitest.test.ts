// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

type Identidad = {
  id: string;
  usuario: string;
  nombre: string;
  rol: string;
};

type Aviso = {
  estado: string;
  identidad: Identidad | null;
  generacion: number;
  motivo: string;
  mensaje: string;
  operacion: string | null;
};

const admin: Identidad = {
  id: '7',
  usuario: 'luna',
  nombre: 'Lucía',
  rol: 'ADMIN',
};

async function abrirPanel(
  estado = 'autenticada',
  rol = 'ADMIN'
) {
  const dom = new DOMParser().parseFromString(
    leer('admin.html'),
    'text/html'
  );

  const aviso: Aviso = {
    estado,
    identidad:
      estado === 'autenticada'
        ? { ...admin, rol }
        : null,
    generacion: 1,
    motivo: 'consulta',
    mensaje: '',
    operacion: null,
  };

  const consultar = vi.fn<
    (documento: string, variables?: object) => Promise<unknown>
  >().mockImplementation(() => new Promise(() => {}));

  const fetch = vi.fn<typeof globalThis.fetch>(
    () => new Promise<Response>(() => {})
  );

  const sesion = {
    suscribir: vi.fn(
      (receptor: (aviso: Aviso) => void) => {
        receptor(aviso);
        return () => undefined;
      }
    ),
    verificar: vi.fn(),
    iniciar: vi.fn(),
    cerrar: vi.fn(),
    informarError: vi.fn(),
  };

  const contexto = createContext({
    document: dom,
    location,
    URLSearchParams,
    consultar,
    fetch,
    sesion,
    alert: vi.fn(),
    confirm: vi.fn().mockReturnValue(true),
  });

  runInContext(
    'globalThis.window = globalThis',
    contexto
  );

  runInContext(leer('js/admin.js'), contexto, {
    filename: 'admin.js',
  });

  if (dom.readyState === 'loading') {
    dom.dispatchEvent(new Event('DOMContentLoaded'));
  }

  await setImmediate();

  function elemento<T extends HTMLElement>(
    selector: string
  ): T {
    const nodo = dom.querySelector<T>(selector);

    if (!nodo) {
      throw new Error('Falta el elemento ' + selector);
    }

    return nodo;
  }

  function abrirPestana(vista: string) {
    elemento<HTMLButtonElement>(
      `[data-vista="${vista}"]`
    ).click();
  }

  function actualizar() {
    elemento<HTMLButtonElement>(
      '#btn-refrescar'
    ).click();
  }

  function operaciones() {
    return consultar.mock.calls.map(([documento]) =>
      getOperationAST(parse(documento))?.name?.value
    );
  }

  return {
    dom,
    consultar,
    fetch,
    sesion,
    elemento,
    abrirPestana,
    actualizar,
    operaciones,
  };
}

function datosListado(
  area: string,
  cantidad: number,
  nombre = 'Resultado válido'
) {
  if (area === 'productos') {
    return {
      productos: Array.from(
        { length: cantidad },
        (_, i) => ({
          id: String(i + 1),
          nombre,
          tipo: 'EXPRESO',
          variedad: null,
          precio: 2500,
        })
      ),
      variedades: [],
    };
  }

  return {
    pedidos: Array.from(
      { length: cantidad },
      (_, i) => ({
        id: String(i + 1),
        cliente: nombre,
        mesa: null,
        estado: 'PENDIENTE',
        total: 2500,
        creadoEn: '2026-12-20T18:00:00.000Z',
      })
    ),
  };
}

async function abrirListado(
  area: string,
  cantidad = 1,
  nombre = 'Resultado válido'
) {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce(
    datosListado(area, cantidad, nombre)
  );

  vista.abrirPestana(area);

  await setImmediate();

  function mensajes() {
    return Array.from(
      vista.dom.querySelectorAll(
        `[data-panel="${area}"] .estado-consulta`
      )
    ).map(nodo => nodo.textContent).join(' ');
  }

  return {
    ...vista,
    mensajes,
  };
}

test.each(['productos', 'pedidos'])(
  'CA-44: presenta literalmente el marcado en %s',
  async area => {
    const marcado = '<b data-prueba>Texto seguro</b>';

    const vista = await abrirListado(
      area,
      1,
      marcado
    );

    const tabla = vista.elemento(
      '#tabla-' + area
    );

    expect(tabla.textContent).toContain(marcado);

    expect(
      tabla.querySelector('[data-prueba]')
    ).toBeNull();
  }
);

test.each(['productos', 'pedidos'])(
  'CA-45: advierte posible recorte al recibir 50 %s',
  async area => {
    const vista = await abrirListado(area, 50);

    expect(
      vista.dom.querySelectorAll(
        `#tabla-${area} tbody tr`
      )
    ).toHaveLength(50);

    expect(vista.consultar.mock.lastCall![1])
      .toEqual({ limit: 50 });

    expect(vista.mensajes()).toMatch(
      /recort|límite|puede haber más/i
    );
  }
);

test.each(['productos', 'pedidos'])(
  'CA-45: no advierte recorte al recibir 49 %s',
  async area => {
    const vista = await abrirListado(area, 49);

    expect(
      vista.dom.querySelectorAll(
        `#tabla-${area} tbody tr`
      )
    ).toHaveLength(49);

    expect(vista.mensajes()).not.toMatch(
      /recort|límite|puede haber más/i
    );
  }
);

test.each(['productos', 'pedidos'])(
  'CA-45: rechaza más de 50 %s sin perder el listado válido',
  async area => {
    const vista = await abrirListado(area);

    const tabla = vista.elemento('#tabla-' + area);
    const anterior = tabla.textContent;

    expect(anterior).toContain('Resultado válido');

    vista.consultar.mockResolvedValueOnce(
      datosListado(area, 51, 'Resultado inválido')
    );

    vista.actualizar();

    await setImmediate();

    expect(tabla.textContent).toBe(anterior);

    expect(vista.mensajes()).toMatch(
      /desactualiz|últim.*válid|anterior/i
    );
  }
);

test.each([
  ['productos', 'RED'],
  ['productos', 'TOO_MANY_REQUESTS'],
  ['productos', 'INTERNAL_SERVER_ERROR'],
  ['pedidos', 'RED'],
  ['pedidos', 'TOO_MANY_REQUESTS'],
  ['pedidos', 'INTERNAL_SERVER_ERROR'],
])(
  'CA-45: conserva el resultado válido de %s ante %s',
  async (area, codigo) => {
    const vista = await abrirListado(area);

    const tabla = vista.elemento('#tabla-' + area);

    const anterior = tabla.textContent;

    const cantidad = vista.consultar.mock.calls.length;

    const fallo = Object.assign(
      new Error('SQL_PRIVADO TRAZA_PRIVADA'),
      { extensions: { code: codigo } }
    );

    vista.consultar.mockRejectedValueOnce(fallo);

    vista.actualizar();

    await setImmediate();

    expect(tabla.textContent).toBe(anterior);

    expect(vista.mensajes()).toMatch(
      /desactualiz|últim.*válid|anterior/i
    );

    expect(vista.mensajes()).not.toMatch(
      /SQL_PRIVADO|TRAZA_PRIVADA/
    );

    expect(vista.consultar)
      .toHaveBeenCalledTimes(cantidad + 1);

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test.each([
  { id: 1 },
  { nombre: null },
  { tipo: 'DESCONOCIDO' },
  { variedad: {} },
  { precio: -1 },
  { precio: 1.5 },
])(
  'CA-45: rechaza un producto inválido %j sin perder el catálogo',
  async cambio => {
    const vista = await abrirListado('productos');

    const tabla = vista.elemento('#tabla-productos');

    const anterior = tabla.textContent;

    vista.consultar.mockResolvedValueOnce({
      productos: [
        {
          id: '15',
          nombre: 'Producto inválido',
          tipo: 'EXPRESO',
          variedad: null,
          precio: 2500,
          ...cambio,
        },
      ],
      variedades: [],
    });

    vista.actualizar();

    await setImmediate();

    expect(tabla.textContent).toBe(anterior);

    expect(vista.mensajes()).toMatch(
      /desactualiz|últim.*válid|anterior/i
    );
  }
);
