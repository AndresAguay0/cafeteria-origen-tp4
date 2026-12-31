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

async function abrirHerramientas() {
  const vista = await abrirPanel();

  const form = vista.elemento<HTMLFormElement>(
    '#form-conexion'
  );

  const panel = form.closest('[data-panel]');

  if (!panel) {
    throw new Error('Falta el panel de herramientas.');
  }

  vista.abrirPestana(
    panel.getAttribute('data-panel')!
  );

  await setImmediate();

  function probar(host: string) {
    vista.elemento<HTMLInputElement>(
      '#conexion-host'
    ).value = host;

    form.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      })
    );
  }

  return {
    ...vista,
    probar,
  };
}

test('CA-39: prueba la conectividad mediante GraphQL', async () => {
  const vista = await abrirHerramientas();

  vista.consultar.mockResolvedValueOnce({
    probarConexion: {
      comando: 'ping proveedor.origen.com',
      salida: 'Conexión correcta',
      error: null,
    },
  });

  vista.probar('proveedor.origen.com');

  await setImmediate();

  expect(vista.operaciones()).toContain(
    'ProbarConexionAdmin'
  );

  expect(vista.consultar.mock.lastCall![1]).toEqual({
    host: 'proveedor.origen.com',
  });

  const salida = vista.elemento('#salida-conexion');

  expect(salida.textContent)
    .toContain('ping proveedor.origen.com');

  expect(salida.textContent)
    .toContain('Conexión correcta');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each(['', '   '])(
  'CA-39: impide consultar un host vacío %j',
  async host => {
    const vista = await abrirHerramientas();

    const cantidad = vista.consultar.mock.calls.length;

    vista.probar(host);

    await setImmediate();

    expect(vista.consultar)
      .toHaveBeenCalledTimes(cantidad);

    expect(vista.fetch).not.toHaveBeenCalled();

    expect(
      vista.elemento('#salida-conexion').textContent
    ).toMatch(/host|servidor/i);
  }
);

test('CA-39: muestra un error controlado de conexión', async () => {
  const vista = await abrirHerramientas();

  vista.consultar.mockResolvedValueOnce({
    probarConexion: {
      comando: 'ping proveedor.origen.com',
      salida: '',
      error: 'Servidor sin respuesta',
    },
  });

  vista.probar('proveedor.origen.com');

  await setImmediate();

  const salida = vista.elemento('#salida-conexion');

  expect(salida.textContent)
    .toContain('ping proveedor.origen.com');

  expect(salida.textContent)
    .toContain('Servidor sin respuesta');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-39: distingue un rechazo GraphQL de un resultado de conexión', async () => {
  const vista = await abrirHerramientas();

  vista.consultar.mockRejectedValueOnce(
    Object.assign(
      new Error('Host no permitido'),
      {
        extensions: {
          code: 'BAD_USER_INPUT',
        },
      }
    )
  );

  vista.probar('proveedor.origen.com');

  await setImmediate();

  expect(
    vista.elemento('#salida-conexion').textContent
  ).toMatch(/error|no se pudo|rechazad/i);

  expect(vista.operaciones()).toContain(
    'ProbarConexionAdmin'
  );

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-39: presenta literalmente el marcado recibido', async () => {
  const vista = await abrirHerramientas();

  vista.consultar.mockResolvedValueOnce({
    probarConexion: {
      comando: 'ping proveedor.origen.com',
      salida: '<b>Respuesta del proveedor</b>',
      error: null,
    },
  });

  vista.probar('proveedor.origen.com');

  await setImmediate();

  const salida = vista.elemento('#salida-conexion');

  expect(salida.textContent)
    .toContain('<b>Respuesta del proveedor</b>');

  expect(salida.querySelector('b')).toBeNull();
});

test('CA-40: elimina el diagnóstico interno del panel', async () => {
  const vista = await abrirHerramientas();

  expect(
    vista.dom.getElementById('btn-diagnostico')
  ).toBeNull();

  expect(
    vista.dom.getElementById('salida-diagnostico')
  ).toBeNull();

  expect(leer('js/admin.js'))
    .not.toMatch(/\/_diagnostico\b/);

  expect(vista.fetch).not.toHaveBeenCalled();
});