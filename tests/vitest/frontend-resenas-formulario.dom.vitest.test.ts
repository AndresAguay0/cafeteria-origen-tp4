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
  nombre: string | null;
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

async function abrirFormulario(
  estado = 'anonima',
  rol = 'CLIENTE'
) {
  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html'
  );

  const aviso: Aviso = {
    estado,
    identidad: estado === 'autenticada'
      ? {
          id: '7',
          usuario: 'luna',
          nombre: 'Lucía',
          rol,
        }
      : null,
    generacion: 1,
    motivo: 'consulta',
    mensaje: '',
    operacion: estado === 'verificando'
      ? 'verificar'
      : null,
  };

  const consultar = vi.fn(
    async (documento: string, variables: unknown = {}) => {
      const nombre =
        getOperationAST(parse(documento))?.name?.value;

      if (nombre === 'ObtenerCatalogo') {
        return { productos: [] };
      }

      if (nombre === 'ConsultarResenas') {
        return {
          resenas: [
            {
              autor: 'Sol',
              texto: 'Reseña pública',
              puntaje: 5,
            },
          ],
        };
      }

      if (nombre === 'PublicarResena') {
        return { crearResena: { id: '15' } };
      }

      return {};
    }
  );

  const sesion = {
    suscribir: vi.fn(
      (receptor: (aviso: Aviso) => void) => {
        receptor(aviso);
        return () => undefined;
      }
    ),
    iniciar: vi.fn(),
    cerrar: vi.fn(),
    verificar: vi.fn(),
    informarError: vi.fn(),
  };

  const fetch = vi.fn(
    async () => Response.json({})
  );

  const datos = new Map<string, string>();

  const localStorage = {
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) =>
      datos.set(clave, valor),
    removeItem: (clave: string) => datos.delete(clave),
    clear: () => datos.clear(),
  };

  const contexto = createContext({
    document: dom,
    location,
    localStorage,
    URLSearchParams,
    consultar,
    sesion,
    fetch,
    setTimeout,
    clearTimeout,
  });

  runInContext('globalThis.window = globalThis', contexto);

  runInContext(leer('js/app.js'), contexto, {
    filename: 'app.js',
  });

  if (dom.readyState === 'loading') {
    dom.dispatchEvent(new Event('DOMContentLoaded'));
  }

  await setImmediate();

  const formulario =
    dom.querySelector<HTMLFormElement>('#form-resena')!;

  const texto =
    dom.querySelector<HTMLTextAreaElement>('#resena-texto')!;

  const puntaje =
    dom.querySelector<HTMLSelectElement>(
      '#resena-calificacion'
    )!;

  const boton =
    formulario.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    )!;

  const publicaciones = () =>
    consultar.mock.calls.filter(([documento]) =>
      getOperationAST(parse(documento))?.operation ===
      'mutation'
    );

  function enviar() {
    const evento = new Event('submit', {
      bubbles: true,
      cancelable: true,
    });

    formulario.dispatchEvent(evento);

    expect(evento.defaultPrevented).toBe(true);
  }

  return {
    dom,
    formulario,
    texto,
    puntaje,
    boton,
    consultar,
    sesion,
    fetch,
    publicaciones,
    enviar,
  };
}

test('CA-6: el formulario no contiene un autor editable', async () => {
  const vista = await abrirFormulario();

  expect(
    vista.formulario.querySelector(
      '#resena-autor, [name="autor"]'
    )
  ).toBeNull();
});

test.each([
  'anonima',
  'verificando',
  'no-verificada',
])(
  'CA-7: bloquea la publicación con sesión %s sin impedir la lectura',
  async estado => {
    const vista = await abrirFormulario(estado);

    vista.texto.value = 'Mi borrador';
    vista.puntaje.value = '3';

    expect(vista.boton.disabled).toBe(true);

    vista.enviar();

    await setImmediate();

    expect(vista.publicaciones()).toHaveLength(0);

    expect(vista.texto.value).toBe('Mi borrador');
    expect(vista.puntaje.value).toBe('3');

    expect(
      vista.dom.getElementById('lista-resenas')?.textContent
    ).toContain('Reseña pública');

    if (estado === 'anonima') {
      expect(
        vista.dom.querySelector('.acceso-sesion')
          ?.closest('[hidden]')
      ).toBeNull();
    }

    if (estado === 'no-verificada') {
      expect(
        vista.dom.getElementById('reintentar-sesion')?.hidden
      ).toBe(false);
    }
  }
);

test('CA-12: el formulario no serializa el borrador en un envío convencional', async () => {
  const vista = await abrirFormulario();

  vista.texto.value = 'Borrador privado';
  vista.puntaje.value = '4';

  const datos = new FormData(vista.formulario);

  const entradas: [string, FormDataEntryValue][] = [];

  datos.forEach((valor, clave) => {
    entradas.push([clave, valor]);
  });

expect(entradas).toEqual([]);
  expect(vista.boton.disabled).toBe(true);
});