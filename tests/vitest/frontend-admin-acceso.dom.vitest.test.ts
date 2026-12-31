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

test('CA-1: utiliza la sesión compartida sin consultas de autenticación propias', async () => {
  const vista = await abrirPanel('no-verificada');

  expect(vista.sesion.suscribir)
    .toHaveBeenCalledTimes(1);

  expect(vista.consultar).not.toHaveBeenCalled();
  expect(vista.fetch).not.toHaveBeenCalled();

  vista.elemento<HTMLButtonElement>(
    '#reintentar-sesion'
  ).click();

  expect(vista.sesion.verificar)
    .toHaveBeenCalledTimes(1);

  expect(vista.consultar).not.toHaveBeenCalled();
  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  ['anonima', 'ADMIN'],
  ['verificando', 'ADMIN'],
  ['no-verificada', 'ADMIN'],
  ['autenticada', 'CLIENTE'],
  ['autenticada', 'MOZO'],
  ['autenticada', 'BARISTA'],
])(
  'CA-2: restringe el panel con sesión %s y rol %s',
  async (estado, rol) => {
    const vista = await abrirPanel(estado, rol);

    expect(
      vista.elemento('#vista-panel').hidden
    ).toBe(true);

    for (const pestana of [
      'resumen',
      'pedidos',
      'productos',
      'reportes',
      'usuarios',
      'herramientas',
    ]) {
      vista.abrirPestana(pestana);
    }

    vista.actualizar();

    vista.elemento<HTMLInputElement>(
      '#p-nombre'
    ).value = 'Producto de prueba';

    vista.elemento('#form-producto').dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      })
    );

    await setImmediate();

    expect(vista.consultar).not.toHaveBeenCalled();
    expect(vista.fetch).not.toHaveBeenCalled();

    expect(
      vista.elemento('#vista-panel').hidden
    ).toBe(true);
  }
);

test('CA-3: ADMIN consulta únicamente el resumen inicial una vez', async () => {
  const vista = await abrirPanel();

  expect(
    vista.elemento('#vista-panel').hidden
  ).toBe(false);

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
  ]);

  expect(
    vista.consultar.mock.calls[0][1]
  ).toEqual({ limit: 5 });

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-4: consulta únicamente la pestaña solicitada y conserva el borrador', async () => {
  const vista = await abrirPanel();

  vista.abrirPestana('productos');

  await setImmediate();

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
    'ConsultarProductosAdmin',
  ]);

  const nombre = vista.elemento<HTMLInputElement>(
    '#p-nombre'
  );

  const precio = vista.elemento<HTMLInputElement>(
    '#p-precio-base'
  );

  const descripcion =
    vista.elemento<HTMLTextAreaElement>(
      '#p-descripcion'
    );

  nombre.value = 'Café de prueba';
  precio.value = '3500';
  descripcion.value = 'Borrador sin guardar';

  vista.abrirPestana('usuarios');

  await setImmediate();

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
    'ConsultarProductosAdmin',
    'ConsultarUsuariosAdmin',
  ]);

  vista.actualizar();

  await setImmediate();

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
    'ConsultarProductosAdmin',
    'ConsultarUsuariosAdmin',
    'ConsultarUsuariosAdmin',
  ]);

  expect(nombre.value).toBe('Café de prueba');
  expect(precio.value).toBe('3500');
  expect(descripcion.value).toBe(
    'Borrador sin guardar'
  );

  expect(vista.fetch).not.toHaveBeenCalled();
});