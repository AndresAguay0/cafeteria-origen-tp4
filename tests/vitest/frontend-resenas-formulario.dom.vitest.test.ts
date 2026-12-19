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

test.each([
  'CLIENTE',
  'MOZO',
  'BARISTA',
  'ADMIN',
])('CA-8: permite publicar explícitamente al rol %s', async rol => {
  const vista = await abrirFormulario('autenticada', rol);

  expect(vista.publicaciones()).toHaveLength(0);
  expect(vista.boton.disabled).toBe(false);

  vista.texto.value = 'Excelente café';
  vista.puntaje.value = '4';

  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);

  expect(vista.publicaciones()[0][1]).toEqual({
    texto: 'Excelente café',
    puntaje: 4,
  });
});

test.each([
  ['1 carácter', 'a'],
  ['2 caracteres', 'ab'],
  ['280 caracteres', 'a'.repeat(280)],
  ['281 caracteres', 'a'.repeat(281)],
  ['500 caracteres', 'a'.repeat(500)],
  ['500 puntos de código Unicode', '😀'.repeat(500)],
  ['espacios exteriores', '  Excelente café  '],
  ['marcado y comillas', '<b>Café</b> "excelente"'],
  ['saltos de línea', 'Primera línea\nSegunda línea'],
])('CA-9: conserva exactamente el texto válido con %s', async (_, texto) => {
  const vista = await abrirFormulario('autenticada');

  vista.texto.value = texto;
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);

  expect(vista.publicaciones()[0][1]).toEqual({
    texto,
    puntaje: 5,
  });
});

test.each([
  ['vacío', ''],
  ['501 caracteres', 'a'.repeat(501)],
  ['501 puntos de código Unicode', '😀'.repeat(501)],
  ['solo espacios', '   '],
  ['espacios y saltos', ' \n\t '],
  ['carácter nulo', 'Café\u0000'],
  ['espacios que superan el límite', ' ' + 'a'.repeat(500)],
])('CA-9: rechaza texto inválido %s', async (_, texto) => {
  const vista = await abrirFormulario('autenticada');

  vista.texto.value = texto;
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(0);
  expect(vista.texto.value).toBe(texto);
});

test.each(['1', '2', '3', '4', '5'])(
  'CA-10: convierte el puntaje válido %s a entero',
  async puntaje => {
    const vista = await abrirFormulario('autenticada');

    vista.texto.value = 'Buen café';
    vista.puntaje.value = puntaje;
    vista.enviar();

    await setImmediate();

    expect(vista.publicaciones()).toHaveLength(1);

    expect(vista.publicaciones()[0][1]).toEqual({
      texto: 'Buen café',
      puntaje: Number(puntaje),
    });
  }
);

test.each([
  '', '0', '6', '-1', '2.5',
  '1e0', '01', ' 3', '3 ',
])('CA-10: rechaza el puntaje manipulado "%s"', async puntaje => {
  const vista = await abrirFormulario('autenticada');

  const opcion = vista.dom.createElement('option');
  opcion.value = puntaje;
  vista.puntaje.appendChild(opcion);
  vista.puntaje.value = puntaje;

  vista.texto.value = 'Buen café';

  expect(vista.puntaje.value).toBe(puntaje);

  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(0);
});

test('CA-9: los controles HTML no impiden introducir texto Unicode válido', async () => {
  const vista = await abrirFormulario('autenticada');

  expect(vista.texto.minLength).toBeLessThanOrEqual(1);

  expect(
    vista.texto.maxLength === -1 ||
    vista.texto.maxLength >= 1000
  ).toBe(true);
});

test('CA-11: publica mediante GraphQL sin autor ni transporte REST', async () => {
  const vista = await abrirFormulario('autenticada');

  vista.texto.value = 'Buen café';
  vista.puntaje.value = '4';
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);

  const [documento, variables] = vista.publicaciones()[0];

  expect(parse(documento, { noLocation: true })).toEqual(
    parse(`
      mutation PublicarResena($texto: String!, $puntaje: Int!) {
        crearResena(texto: $texto, puntaje: $puntaje) {
          id
        }
      }
    `, { noLocation: true })
  );

  expect(variables).toEqual({
    texto: 'Buen café',
    puntaje: 4,
  });

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-13: bloquea envíos repetidos mientras publica', async () => {
  const vista = await abrirFormulario('autenticada');

  let resolver!: (datos: unknown) => void;

  const pendiente = new Promise<unknown>(resolve => {
    resolver = resolve;
  });

  const anterior = vista.consultar.getMockImplementation()!;

  vista.consultar.mockImplementation(async (documento, variables) => {
    if (getOperationAST(parse(documento))?.operation === 'mutation') {
      return pendiente as ReturnType<typeof anterior>;
    }

    return anterior(documento, variables);
  });

  vista.texto.value = 'Excelente café';
  vista.puntaje.value = '4';

  vista.enviar();
  vista.enviar();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.boton.disabled).toBe(true);
  expect(vista.texto.disabled || vista.texto.readOnly).toBe(true);
  expect(vista.puntaje.disabled).toBe(true);

  resolver({ crearResena: { id: '15' } });

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.boton.disabled).toBe(false);
  expect(vista.texto.disabled || vista.texto.readOnly).toBe(false);
  expect(vista.puntaje.disabled).toBe(false);
});

test('CA-14: confirma, limpia el borrador y actualiza una sola vez', async () => {
  const vista = await abrirFormulario('autenticada');

  vista.texto.value = 'Muy buen café';
  vista.puntaje.value = '3';
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.value).toBe('');
  expect(vista.puntaje.value).toBe('5');

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).toMatch(/gracias/i);

  const consultas = vista.consultar.mock.calls.filter(
    ([documento]) =>
      getOperationAST(parse(documento))?.name?.value ===
      'ConsultarResenas'
  );

  expect(consultas).toHaveLength(2);
});