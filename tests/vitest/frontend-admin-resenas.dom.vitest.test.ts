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

  const confirmar = vi.fn().mockReturnValue(true);

  const contexto = createContext({
    document: dom,
    location,
    URLSearchParams,
    consultar,
    fetch,
    sesion,
    alert: vi.fn(),
    confirm: confirmar,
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
    confirmar,
    elemento,
    abrirPestana,
    actualizar,
    operaciones,
  };
}

const resenas = [
  {
    id: '12',
    autor: 'Ana',
    texto: 'Excelente café',
    puntaje: 5,
  },
  {
    id: '13',
    autor: 'Pedro',
    texto: 'Muy buena atención',
    puntaje: 4,
  },
];

async function abrirResenas() {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce({ resenas });

  vista.abrirPestana('resenas');

  await setImmediate();

  function eliminar(id: string) {
    vista.elemento<HTMLButtonElement>(
      `[data-resena="${id}"]`
    ).click();
  }

  return { ...vista, eliminar };
}

test('CA-34: consulta reseñas mediante GraphQL con límite de 50', async () => {
  const vista = await abrirResenas();

  expect(vista.operaciones()).toContain(
    'ConsultarResenasAdmin'
  );

  expect(vista.consultar.mock.lastCall?.[1])
    .toEqual({ limit: 50 });

  const tabla = vista.elemento('#tabla-resenas');

  expect(tabla.textContent).toContain('Ana');
  expect(tabla.textContent).toContain('Excelente café');
  expect(tabla.textContent).toContain('5');
  expect(tabla.textContent).toContain('Pedro');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each(['CLIENTE', 'MOZO', 'BARISTA'])(
  'CA-34: %s no puede consultar la moderación',
  async rol => {
    const vista = await abrirPanel('autenticada', rol);

    vista.abrirPestana('resenas');

    await setImmediate();

    expect(vista.operaciones())
      .not.toContain('ConsultarResenasAdmin');

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test('CA-34: representa autor y texto sin interpretar HTML', async () => {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce({
    resenas: [{
      id: '12',
      autor: '<b>Ana</b>',
      texto: '<img src="imagen.png">',
      puntaje: 5,
    }],
  });

  vista.abrirPestana('resenas');

  await setImmediate();

  const tabla = vista.elemento('#tabla-resenas');

  expect(tabla.textContent).toContain('<b>Ana</b>');

  expect(tabla.textContent)
    .toContain('<img src="imagen.png">');

  expect(tabla.querySelector('b')).toBeNull();
  expect(tabla.querySelector('img')).toBeNull();
});

test('CA-34: advierte posible recorte al recibir 50 reseñas', async () => {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce({
    resenas: Array.from({ length: 50 }, (_, i) => ({
      ...resenas[0],
      id: String(i + 1),
    })),
  });

  vista.abrirPestana('resenas');

  await setImmediate();

  expect(
    vista.elemento('[data-panel="resenas"]').textContent
  ).toMatch(/50/);

  expect(
    vista.elemento('[data-panel="resenas"]').textContent
  ).toMatch(/límite|recorte|más reseñas/i);
});

test('CA-35: cancelar la confirmación no elimina la reseña', async () => {
  const vista = await abrirResenas();

  vista.confirmar.mockReturnValueOnce(false);

  vista.eliminar('12');

  await setImmediate();

  expect(vista.confirmar).toHaveBeenCalledTimes(1);

  expect(vista.operaciones())
    .not.toContain('EliminarResenaAdmin');

  expect(vista.elemento('#tabla-resenas').textContent)
    .toContain('Excelente café');
});

test('CA-35: elimina por ID y actualiza tras la confirmación', async () => {
  const vista = await abrirResenas();

  vista.consultar
    .mockResolvedValueOnce({
      eliminarResena: true,
    })
    .mockResolvedValueOnce({
      resenas: [resenas[1]],
    });

  vista.eliminar('12');

  await setImmediate();

  const indice = vista.operaciones()
    .indexOf('EliminarResenaAdmin');

  expect(indice).toBeGreaterThanOrEqual(0);

  expect(vista.consultar.mock.calls[indice][1])
    .toEqual({ id: '12' });

  expect(vista.operaciones().at(-1))
    .toBe('ConsultarResenasAdmin');

  expect(vista.elemento('#tabla-resenas').textContent)
    .not.toContain('Excelente café');

  expect(vista.elemento('#tabla-resenas').textContent)
    .toContain('Muy buena atención');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([false, null, 'true'])(
  'CA-35: no confirma una eliminación con resultado %s',
  async resultado => {
    const vista = await abrirResenas();

    vista.consultar.mockResolvedValueOnce({
      eliminarResena: resultado,
    });

    vista.eliminar('12');

    await setImmediate();

    expect(vista.operaciones())
      .toContain('EliminarResenaAdmin');

    expect(vista.elemento('#tabla-resenas').textContent)
      .toContain('Excelente café');
  }
);

test.each(['UNAUTHENTICATED', 'FORBIDDEN'])(
  'CA-43: comunica la generación y el error %s al eliminar una reseña',
  async code => {
    const vista = await abrirResenas();
    const error = Object.assign(new Error('Acceso denegado.'), { extensions: { code } });
    vista.consultar.mockRejectedValueOnce(error);
    vista.eliminar('12');
    await setImmediate();
    expect(vista.sesion.informarError).toHaveBeenCalledWith(1, error);
  }
);

test('CA-35: impide duplicados y conserva la fila mientras espera', async () => {
  const vista = await abrirResenas();

  let resolver!: (datos: unknown) => void;

  vista.consultar.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.eliminar('12');

  const boton = vista.elemento<HTMLButtonElement>(
    '[data-resena="12"]'
  );

  expect(boton.disabled).toBe(true);

  boton.dispatchEvent(
    new MouseEvent('click', { bubbles: true })
  );

  expect(
    vista.operaciones().filter(
      nombre => nombre === 'EliminarResenaAdmin'
    )
  ).toHaveLength(1);

  expect(vista.elemento('#tabla-resenas').textContent)
    .toContain('Excelente café');

  vista.consultar.mockResolvedValueOnce({
    resenas: [resenas[1]],
  });

  resolver({ eliminarResena: true });

  await setImmediate();

  expect(vista.elemento('#tabla-resenas').textContent)
    .not.toContain('Excelente café');
});
