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

  const leerArchivo = vi.fn();

  const lector = vi.fn(function () {
    return {
      readAsDataURL: leerArchivo,
    };
  });

  const contexto = createContext({
    document: dom,
    location,
    URLSearchParams,
    consultar,
    fetch,
    sesion,
    alert: vi.fn(),
    confirm: vi.fn().mockReturnValue(true),
    FileReader: lector,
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
    leerArchivo,
  };
}

async function prepararArchivo(
  nombre: string,
  tamanio: number
) {
  const vista = await abrirPanel();

  vista.abrirPestana('productos');

  const archivo = new File(
    [new Uint8Array(tamanio)],
    nombre
  );

  const input = vista.elemento<HTMLInputElement>(
    '#archivo-subida'
  );

  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [archivo],
  });

  vista.elemento('#form-upload').dispatchEvent(
    new Event('submit', {
      bubbles: true,
      cancelable: true,
    })
  );

  await setImmediate();

  return {
    ...vista,
    archivo,
  };
}

test.each([
  ['foto.png', 1],
  ['foto.jpg', 100],
  ['foto.jpeg', 100],
  ['foto.webp', 100],
  ['foto.PNG', 100],
  ['foto.png', 716800],
] as const)(
  'CA-36: admite %s de %i bytes',
  async (nombre, tamanio) => {
    const vista = await prepararArchivo(
      nombre,
      tamanio
    );

    expect(vista.leerArchivo)
      .toHaveBeenCalledTimes(1);

    expect(vista.leerArchivo)
      .toHaveBeenCalledWith(vista.archivo);

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test.each([
  ['foto.svg', 100],
  ['foto.gif', 100],
  ['foto.html', 100],
  ['foto.png.exe', 100],
  ['foto', 100],
  ['foto.png', 0],
  ['foto.png', 716801],
] as const)(
  'CA-36: rechaza %s de %i bytes antes de leer',
  async (nombre, tamanio) => {
    const vista = await prepararArchivo(
      nombre,
      tamanio
    );

    expect(vista.leerArchivo)
      .not.toHaveBeenCalled();

    expect(vista.fetch)
      .not.toHaveBeenCalled();

    expect(
      vista.elemento('#upload-feedback').textContent
    ).toMatch(
      /formato|extensión|tamaño|vacío|permitido/i
    );
  }
);
