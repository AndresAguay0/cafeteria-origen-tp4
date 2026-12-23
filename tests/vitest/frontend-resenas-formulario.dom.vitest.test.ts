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
  rol = 'CLIENTE',
  carritoInicial?: string,
  dependenciaFaltante?: string
) {
  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html'
  );

  let aviso: Aviso = {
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
    async (documento: string, variables: unknown = {}): Promise<unknown> => {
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

  let receptorSesion: ((aviso: Aviso) => void) | undefined;

  const sesion = {
    suscribir: vi.fn(
      (receptor: (aviso: Aviso) => void) => {
        receptorSesion = receptor;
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

  if (carritoInicial !== undefined) {
    datos.set('origen.carrito', carritoInicial);
  }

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
    consultar: dependenciaFaltante === 'consultar'
        ? undefined
        : consultar,

    sesion: dependenciaFaltante === 'sesion'
        ? undefined
        : dependenciaFaltante === 'informarError'
            ? { ...sesion, informarError: undefined }
            : sesion,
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

  function notificar(cambios: Partial<Aviso>) {
    aviso = {
        ...aviso,
        generacion: aviso.generacion + 1,
        operacion: null,
        ...cambios,
    };

    receptorSesion?.(aviso);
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
    notificar,
    datos,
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

// Enter nativo queda pendiente de Playwright. jsdom no realiza el envío implícito.
test('CA-13: el manejador registrado rechaza una invocación directa mientras publica', async () => {
  const registro = vi.spyOn(HTMLFormElement.prototype, 'addEventListener');
  try {
    const vista = await abrirFormulario('autenticada');
    const indice = registro.mock.calls.findIndex(([tipo], i) =>
      tipo === 'submit' && registro.mock.contexts[i] === vista.formulario);
    const manejador = registro.mock.calls[indice]?.[1];
    if (typeof manejador !== 'function') throw new Error('Falta el manejador de reseñas');

    let confirmar!: (datos: unknown) => void;
    vista.consultar.mockReturnValueOnce(new Promise(resolve => { confirmar = resolve; }));
    vista.texto.value = 'Café bien preparado';
    vista.enviar();
    expect(vista.publicaciones()).toHaveLength(1);
    expect(vista.boton.disabled).toBe(true);
    const evento = new Event('submit', { cancelable: true });
    manejador.call(vista.formulario, evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(vista.publicaciones()).toHaveLength(1);
    expect(vista.texto.readOnly || vista.texto.disabled).toBe(true);
    expect(vista.puntaje.disabled).toBe(true);
    confirmar({ crearResena: { id: '17' } });
    await setImmediate();
    expect(vista.publicaciones()).toHaveLength(1);
    expect(vista.boton.disabled).toBe(false);
  } finally {
    registro.mockRestore();
  }
});

test('CA-13: un clic durante el envío pendiente mantiene una sola publicación y bloquea la edición', async () => {
  const vista = await abrirFormulario('autenticada');
  let resolver!: (datos: unknown) => void;
  const pendiente = new Promise<unknown>(resolve => { resolver = resolve; });
  const anterior = vista.consultar.getMockImplementation()!;
  vista.consultar.mockImplementation(async (documento, variables) =>
    getOperationAST(parse(documento))?.operation === 'mutation'
      ? pendiente
      : anterior(documento, variables));

  vista.texto.value = 'Opinión vigente';
  vista.enviar();
  expect(vista.boton.disabled).toBe(true);
  vista.boton.click();
  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.disabled || vista.texto.readOnly).toBe(true);
  expect(vista.puntaje.disabled).toBe(true);
  resolver({ crearResena: { id: '15' } });
  await setImmediate();
  expect(vista.publicaciones()).toHaveLength(1);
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

test('CA-15: conserva la confirmación cuando falla la recarga pública', async () => {
  const vista = await abrirFormulario('autenticada');

  vista.consultar
    .mockResolvedValueOnce({
      crearResena: { id: '15' },
    })
    .mockRejectedValueOnce(new Error('Sin conexión'));

  vista.texto.value = 'Buen café';
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.value).toBe('');

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).toMatch(/gracias/i);

  expect(
    vista.dom.getElementById('resenas-estado')?.textContent
  ).toMatch(/no se pudieron cargar/i);

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).toContain('Reseña pública');

  vista.dom.querySelector<HTMLButtonElement>(
    '#actualizar-resenas'
  )!.click();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).toMatch(/gracias/i);
});

test.each([
  'BAD_USER_INPUT',
  'TOO_MANY_REQUESTS',
])('CA-16: conserva el borrador ante %s', async codigo => {
  const vista = await abrirFormulario('autenticada');

  const error = Object.assign(
    new Error('Mensaje público del servidor.'),
    { extensions: { code: codigo } }
  );

  vista.consultar.mockRejectedValueOnce(error);

  vista.texto.value = 'Mi opinión';
  vista.puntaje.value = '3';
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.value).toBe('Mi opinión');
  expect(vista.puntaje.value).toBe('3');
  expect(vista.boton.disabled).toBe(false);

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).toBe(error.message);

  expect(vista.sesion.informarError).not.toHaveBeenCalled();
});

test.each([
  ['CA-17', 'UNAUTHENTICATED'],
  ['CA-18', 'FORBIDDEN'],
])('%s: comunica %s y protege el borrador', async (_, codigo) => {
  const vista = await abrirFormulario('autenticada');

  const error = Object.assign(
    new Error('Acceso rechazado.'),
    { extensions: { code: codigo } }
  );

  vista.sesion.informarError.mockImplementation(() => {
    vista.notificar({
      estado: codigo === 'UNAUTHENTICATED'
        ? 'anonima'
        : 'verificando',
      identidad: null,
      motivo: codigo === 'UNAUTHENTICATED'
        ? 'expirada'
        : 'FORBIDDEN',
    });
  });

  vista.consultar.mockRejectedValueOnce(error);

  vista.texto.value = 'Mi borrador privado';
  vista.puntaje.value = '2';

  vista.enviar();

  await setImmediate();

  expect(vista.sesion.informarError)
    .toHaveBeenCalledWith(1, error);

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.sesion.cerrar).not.toHaveBeenCalled();

  expect(vista.texto.value).toBe('');
  expect(vista.boton.disabled).toBe(true);

  vista.notificar({
    estado: 'autenticada',
    identidad: {
      id: '7',
      usuario: 'luna',
      nombre: 'Lucía',
      rol: 'CLIENTE',
    },
    motivo: 'recuperada',
  });

  expect(vista.texto.value).toBe('Mi borrador privado');
  expect(vista.puntaje.value).toBe('2');
  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.boton.disabled).toBe(false);
});

const advertencia =
  'No pudimos confirmar la publicación. Si volvés a enviarla, podrías duplicar la reseña.';

test('CA-19: consultar descarta el ID parcial y una coincidencia pública no confirma el envío', async () => {
  const vista = await abrirFormulario('autenticada');
  const opinion = { autor: 'Lucía', texto: 'Muy buen café', puntaje: 4 };
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({
      data: { crearResena: { id: '17' } },
      errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    }))
    .mockResolvedValueOnce(Response.json({ data: { resenas: [opinion] } }));
  const cliente = createContext({ fetch });
  runInContext(leer('js/graphql.js'), cliente);
  vista.consultar.mockImplementation(cliente.consultar);
  vista.texto.value = opinion.texto;
  vista.puntaje.value = '4';
  vista.enviar();
  await setImmediate();
  const aviso = vista.dom.getElementById('resena-feedback')!;
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(aviso.textContent).toBe(advertencia);
  vista.dom.querySelector<HTMLButtonElement>('#actualizar-resenas')!.click();
  await setImmediate();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(vista.dom.getElementById('lista-resenas')?.textContent).toContain(opinion.texto);
  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.value).toBe(opinion.texto);
  expect(vista.puntaje.value).toBe('4');
  expect(aviso.textContent).toBe(advertencia);
});

test.each(['FORBIDDEN', 'cerrando'])(
  'CA-23: la publicación obsoleta respeta el bloqueo de sesión por %s',
  async motivo => {
    const vista = await abrirFormulario('autenticada');
    let rechazar!: (error: Error) => void;
    vista.consultar.mockReturnValueOnce(new Promise((_, reject) => { rechazar = reject; }));
    vista.texto.value = 'Borrador protegido';
    vista.puntaje.value = '3';
    vista.enviar();
    expect(vista.publicaciones()).toHaveLength(1);

    const identidad = { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'CLIENTE' };
    const cerrando = motivo === 'cerrando';
    vista.notificar({
      estado: 'verificando', motivo, operacion: cerrando ? 'cerrar' : 'verificar',
      identidad: cerrando ? null : identidad,
      mensaje: cerrando ? 'Cerrando sesión…' : 'Acceso denegado.',
    });
    const estado = vista.dom.getElementById('estado-sesion')!;
    const mensaje = estado.textContent;
    expect(vista.boton.disabled).toBe(true);
    const llamadas = vista.consultar.mock.calls.length;
    rechazar(Object.assign(new Error('Sesión anterior'), { extensions: { code: 'UNAUTHENTICATED' } }));
    await setImmediate();
    expect(vista.sesion.informarError).not.toHaveBeenCalled();
    expect(estado.textContent).toBe(mensaje);
    expect(vista.boton.disabled).toBe(true);
    expect(vista.texto.value).toBe('');
    vista.enviar();
    expect(vista.consultar).toHaveBeenCalledTimes(llamadas);
    if (cerrando) {
      expect(vista.dom.querySelector<HTMLButtonElement>('#btn-logout')!.disabled).toBe(true);
      vista.notificar({ estado: 'anonima', motivo: 'cierre', identidad: null });
      expect(vista.boton.disabled).toBe(true);
      expect(vista.texto.value).toBe('');
    } else {
      vista.notificar({ estado: 'autenticada', motivo, identidad, generacion: 2 });
      expect(vista.boton.disabled).toBe(false);
      expect(vista.texto.value).toBe('Borrador protegido');
      expect(vista.puntaje.value).toBe('3');
      expect(vista.dom.getElementById('resena-feedback')?.textContent).toBe(advertencia);
    }
    expect(vista.publicaciones()).toHaveLength(1);
  }
);

test.each([
  ['creación ausente', {}],
  ['creación nula', { crearResena: null }],
  ['ID vacío', { crearResena: { id: '' } }],
  ['ID con espacios', { crearResena: { id: '   ' } }],
  ['ID numérico', { crearResena: { id: 15 } }],
])('CA-19: conserva el borrador ante %s', async (_, datos) => {
  const vista = await abrirFormulario('autenticada');

  vista.consultar.mockResolvedValueOnce(datos);

  vista.texto.value = 'Excelente café';
  vista.puntaje.value = '4';
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.value).toBe('Excelente café');
  expect(vista.puntaje.value).toBe('4');

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).toBe(advertencia);

  expect(vista.boton.disabled).toBe(false);
});

test('CA-19: una respuesta parcial sin confirmación conserva el aviso tras coincidencia pública', async () => {
  const vista = await abrirFormulario('autenticada');
  vista.consultar.mockRejectedValueOnce(Object.assign(new Error('Parcial'), {
    data: { crearResena: { id: null } },
    errors: [{ message: 'fallo parcial' }],
  }));
  vista.texto.value = 'Coincidencia pública';
  vista.puntaje.value = '4';
  vista.enviar();
  await setImmediate();
  vista.consultar.mockResolvedValueOnce({ resenas: [{ autor: 'Lucía', texto: 'Coincidencia pública', puntaje: 4 }] });
  vista.dom.querySelector<HTMLButtonElement>('#actualizar-resenas')!.click();
  await setImmediate();
  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.dom.getElementById('resena-feedback')?.textContent).toBe(advertencia);
});

test('CA-23: descarta la finalización obsoleta tras el cambio a una cuenta autorizada', async () => {
  const vista = await abrirFormulario('autenticada');
  let resolver!: (datos: unknown) => void;
  const pendiente = new Promise<unknown>(resolve => { resolver = resolve; });
  vista.consultar.mockReturnValueOnce(pendiente);
  vista.texto.value = 'Opinión de la cuenta anterior';
  expect(vista.sesion.suscribir).toHaveBeenCalled();
  expect(vista.formulario.checkValidity()).toBe(true);
  const publicaciones = () => vista.consultar.mock.calls.filter(([documento]) => {
    const op = getOperationAST(parse(documento));
    return op?.operation === 'mutation' && op.name?.value === 'PublicarResena';
  });
  expect(publicaciones()).toHaveLength(0);
  vista.enviar();
  expect(publicaciones()).toHaveLength(1);
  expect(vista.boton.disabled).toBe(true);
  vista.notificar({ estado: 'anonima', identidad: null, motivo: 'cierre' });
  vista.notificar({ estado: 'autenticada', identidad: { id: '8', usuario: 'sol', nombre: 'Sol', rol: 'CLIENTE' }, motivo: 'inicio' });
  vista.texto.value = 'Borrador de Sol';
  expect(vista.boton.disabled).toBe(true);
  vista.enviar();
  expect(publicaciones()).toHaveLength(1);
  const mensaje = vista.dom.getElementById('resena-feedback')!;
  const anterior = mensaje.textContent;
  resolver({ crearResena: { id: '15' } });
  await setImmediate();
  expect(publicaciones()).toHaveLength(1);
  expect(vista.boton.disabled).toBe(false);
  expect(mensaje.textContent).toBe(anterior);
  expect(vista.texto.value).toBe('Borrador de Sol');
  expect(vista.texto.value).not.toBe('Opinión de la cuenta anterior');
});

test.each([
  new Error('Fallo de red'),
  Object.assign(
    new Error('Error interno'),
    { extensions: { code: 'INTERNAL_SERVER_ERROR' } }
  ),
])('CA-19: mantiene la incertidumbre tras consultar manualmente', async error => {
  const vista = await abrirFormulario('autenticada');

  vista.consultar.mockRejectedValueOnce(error);

  vista.texto.value = 'Excelente café';
  vista.puntaje.value = '4';
  vista.enviar();

  await setImmediate();

  vista.consultar.mockResolvedValueOnce({
    resenas: [{
      autor: 'Lucía',
      texto: 'Excelente café',
      puntaje: 4,
    }],
  });

  vista.dom.querySelector<HTMLButtonElement>(
    '#actualizar-resenas'
  )!.click();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(1);
  expect(vista.texto.value).toBe('Excelente café');
  expect(vista.puntaje.value).toBe('4');

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).toBe(advertencia);
});

test('CA-20: recupera las ediciones pendientes únicamente al confirmar la misma cuenta', async () => {
  const vista = await abrirFormulario('autenticada');

  vista.texto.value = 'Borrador privado de Lucía';
  vista.puntaje.value = '2';

  vista.notificar({
    estado: 'anonima',
    identidad: null,
    motivo: 'expirada',
  });

  expect(vista.texto.value).toBe('');

  vista.texto.value = 'Otra opinión';
  vista.texto.dispatchEvent(new Event('input', {
    bubbles: true,
  }));

  vista.notificar({
    estado: 'autenticada',
    identidad: {
      id: '7',
      usuario: 'luna',
      nombre: 'Lucía',
      rol: 'CLIENTE',
    },
    motivo: 'inicio',
  });

  expect(vista.texto.value).toBe('Otra opinión');
  expect(vista.puntaje.value).toBe('2');

  expect(vista.publicaciones()).toHaveLength(0);

  expect(
    JSON.stringify(Array.from(vista.datos.entries()))
  ).not.toContain('Borrador privado de Lucía');
});

test('CA-20: elimina el borrador y la advertencia al cambiar de cuenta', async () => {
  const vista = await abrirFormulario('autenticada');

  vista.consultar.mockRejectedValueOnce(
    new Error('Fallo de red')
  );

  vista.texto.value = 'Opinión privada';
  vista.puntaje.value = '2';
  vista.enviar();

  await setImmediate();

  vista.notificar({
    estado: 'autenticada',
    identidad: {
      id: '8',
      usuario: 'sol',
      nombre: 'Sol',
      rol: 'CLIENTE',
    },
    motivo: 'inicio',
  });

  expect(vista.texto.value).toBe('');
  expect(vista.puntaje.value).toBe('5');

  expect(
    vista.dom.getElementById('resena-feedback')?.textContent
  ).not.toContain(advertencia);

  expect(vista.publicaciones()).toHaveLength(1);
});

test('CA-20: el cierre confirmado elimina el aviso de incertidumbre y la misma cuenta no lo recupera al volver', async () => {
  const vista = await abrirFormulario('autenticada');
  const aviso = vista.dom.getElementById('resena-feedback')!;
  vista.consultar.mockRejectedValueOnce(new Error('Fallo de red'));
  vista.texto.value = 'Opinión privada';
  vista.enviar();
  await setImmediate();
  expect(aviso.textContent).toBe(advertencia);

  vista.notificar({
    estado: 'verificando', identidad: null, motivo: 'cerrando', operacion: 'cerrar',
  });
  vista.notificar({ estado: 'anonima', identidad: null, motivo: 'cierre' });
  expect(aviso.textContent).not.toContain(advertencia);

  vista.notificar({
    estado: 'autenticada',
    identidad: { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'CLIENTE' },
    motivo: 'inicio',
  });
  expect(aviso.textContent).not.toContain(advertencia);
});

test('CA-20: conserva el borrador anónimo en el primer login y lo elimina tras cierre incierto confirmado por yo nulo', async () => {
  const vista = await abrirFormulario();
  vista.texto.value = 'Borrador anónimo';
  vista.puntaje.value = '2';
  vista.notificar({ estado: 'autenticada', identidad: { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'CLIENTE' }, motivo: 'inicio' });
  expect(vista.texto.value).toBe('Borrador anónimo');
  expect(vista.puntaje.value).toBe('2');
  vista.notificar({ estado: 'verificando', identidad: null, motivo: 'salida-incierta', operacion: 'cerrar' });
  expect(vista.texto.value).toBe('');
  vista.notificar({ estado: 'anonima', identidad: null, motivo: 'cierre', operacion: null });
  expect(vista.texto.value).toBe('');
  expect(vista.puntaje.value).toBe('5');
  expect(vista.publicaciones()).toHaveLength(0);
});

test.each([
  ['misma cuenta', '7', 'éxito'],
  ['misma cuenta', '7', 'UNAUTHENTICATED'],
  ['otra cuenta', '8', 'éxito'],
  ['otra cuenta', '8', 'UNAUTHENTICATED'],
])(
  'CA-23: descarta una publicación antigua al confirmar %s con resultado %s',
  async (_, id, resultado) => {
    const vista = await abrirFormulario('autenticada');

    let resolver!: (datos: unknown) => void;
    let rechazar!: (error: Error) => void;

    const pendiente = new Promise<unknown>((resolve, reject) => {
      resolver = resolve;
      rechazar = reject;
    });

    vista.consultar.mockReturnValueOnce(pendiente);

    vista.texto.value = 'Reseña de la sesión anterior';
    vista.enviar();

    expect(vista.publicaciones()).toHaveLength(1);

    vista.notificar({
      estado: 'anonima',
      identidad: null,
      motivo: 'expirada',
    });

    vista.notificar({
      estado: 'autenticada',
      identidad: {
        id,
        usuario: id === '7' ? 'luna' : 'sol',
        nombre: id === '7' ? 'Lucía' : 'Sol',
        rol: 'CLIENTE',
      },
      motivo: 'inicio',
    });

    const feedback =
      vista.dom.getElementById('resena-feedback')!;

    if (id === '7') {
      expect(feedback.textContent).toBe(advertencia);
    } else {
      expect(vista.texto.value).toBe('');
      expect(feedback.textContent).not.toContain(advertencia);
    }

    vista.texto.value = 'Nueva opinión vigente';

    expect(vista.boton.disabled).toBe(true);

    vista.enviar();

    expect(vista.publicaciones()).toHaveLength(1);

    const mensajeVigente = feedback.textContent;
    const llamadasAntes = vista.consultar.mock.calls.length;

    if (resultado === 'éxito') {
      resolver({ crearResena: { id: '15' } });
    } else {
      rechazar(Object.assign(new Error('Sesión anterior'), {
        extensions: { code: 'UNAUTHENTICATED' },
      }));
    }

    await setImmediate();

    expect(vista.texto.value).toBe('Nueva opinión vigente');
    expect(feedback.textContent).toBe(mensajeVigente);

    expect(vista.consultar.mock.calls)
      .toHaveLength(llamadasAntes);

    expect(vista.sesion.informarError)
      .not.toHaveBeenCalled();

    expect(vista.boton.disabled).toBe(false);

    vista.enviar();

    await setImmediate();

    expect(vista.publicaciones()).toHaveLength(2);
  }
);

test.each([
  'anonima',
  'verificando',
  'no-verificada',
])(
  'CA-23: mantiene bloqueado el envío al finalizar con sesión %s',
  async estado => {
    const vista = await abrirFormulario('autenticada');

    let resolver!: (datos: unknown) => void;

    const pendiente = new Promise<unknown>(resolve => {
      resolver = resolve;
    });

    vista.consultar.mockReturnValueOnce(pendiente);

    vista.texto.value = 'Opinión anterior';
    vista.enviar();

    vista.notificar({
      estado,
      identidad: null,
      motivo: 'consulta',
    });

    resolver({ crearResena: { id: '15' } });

    await setImmediate();

    expect(vista.boton.disabled).toBe(true);

    vista.enviar();

    expect(vista.publicaciones()).toHaveLength(1);
  }
);

test('CA-22: cambiar de cuenta no invalida una consulta pública pendiente', async () => {
  const vista = await abrirFormulario('autenticada');

  let resolver!: (datos: unknown) => void;

  const pendiente = new Promise<unknown>(resolve => {
    resolver = resolve;
  });

  vista.consultar.mockReturnValueOnce(pendiente);

  vista.dom.querySelector<HTMLButtonElement>(
    '#actualizar-resenas'
  )!.click();

  vista.notificar({
    estado: 'autenticada',
    identidad: {
      id: '8',
      usuario: 'sol',
      nombre: 'Sol',
      rol: 'CLIENTE',
    },
    motivo: 'inicio',
  });

  resolver({
    resenas: [{
      autor: 'Lucía',
      texto: 'Lectura pública vigente',
      puntaje: 5,
    }],
  });

  await setImmediate();

  expect(
    vista.dom.getElementById('lista-resenas')?.textContent
  ).toContain('Lectura pública vigente');

  expect(vista.publicaciones()).toHaveLength(0);
});

test('CA-21: presenta identidad y mensaje público como texto seguro', async () => {
  const vista = await abrirFormulario('autenticada');

  const marcado = '<img src=x onerror="alert(1)">';

  vista.notificar({
    estado: 'autenticada',
    identidad: {
      id: '7',
      usuario: 'luna',
      nombre: marcado,
      rol: 'CLIENTE',
    },
  });

  const identidad = vista.dom.getElementById('estado-sesion')!;

  expect(identidad.textContent).toBe(marcado);
  expect(identidad.querySelector('img')).toBeNull();

  const error = Object.assign(new Error(marcado), {
    extensions: { code: 'BAD_USER_INPUT' },
  });

  vista.consultar.mockRejectedValueOnce(error);

  vista.texto.value = 'Excelente café';
  vista.enviar();

  await setImmediate();

  const feedback = vista.dom.getElementById('resena-feedback')!;

  expect(feedback.textContent).toBe(marcado);
  expect(feedback.querySelector('img')).toBeNull();
});

test('CA-24: las operaciones de reseñas conservan carrito, filtros y formulario de pedido', async () => {
  const carrito = JSON.stringify([
    {
      id: 7,
      nombre: 'Cortado',
      precio: 500,
      cantidad: 2,
    },
  ]);

  const vista = await abrirFormulario(
    'autenticada',
    'CLIENTE',
    carrito
  );

  const contenedorCarrito =
    vista.dom.getElementById('carrito')!;

  expect(contenedorCarrito.textContent).toContain('Cortado');

  const contenidoCarrito = contenedorCarrito.innerHTML;

  const filtro =
    vista.dom.querySelector<HTMLSelectElement>(
      '#filtro-variedad'
    )!;

  filtro.value = 'Brasil';
  filtro.dispatchEvent(new Event('change', {
    bubbles: true,
  }));

  const busqueda =
    vista.dom.querySelector<HTMLInputElement>(
      '#filtro-busqueda'
    )!;

  busqueda.value = 'Cortado';

  const mesa =
    vista.dom.querySelector<HTMLInputElement>(
      '#pedido-mesa'
    )!;

  const cliente =
    vista.dom.querySelector<HTMLInputElement>(
      '#pedido-cliente'
    )!;

  mesa.value = '4';
  cliente.value = 'Lucía';

  await setImmediate();

  function comprobarContinuidad() {
    expect(contenedorCarrito.innerHTML).toBe(contenidoCarrito);

    expect(
      JSON.parse(vista.datos.get('origen.carrito')!)
    ).toEqual(JSON.parse(carrito));

    expect(filtro.value).toBe('Brasil');
    expect(busqueda.value).toBe('Cortado');
    expect(mesa.value).toBe('4');
    expect(cliente.value).toBe('Lucía');
  }

  vista.dom.querySelector<HTMLButtonElement>(
    '#actualizar-resenas'
  )!.click();

  await setImmediate();

  comprobarContinuidad();

  vista.texto.value = 'Muy buen café';
  vista.enviar();

  await setImmediate();

  comprobarContinuidad();

  vista.consultar.mockRejectedValueOnce(
    new Error('Fallo de conexión')
  );

  vista.texto.value = 'Otra reseña';
  vista.enviar();

  await setImmediate();

  comprobarContinuidad();

  vista.notificar({
    estado: 'anonima',
    identidad: null,
    motivo: 'expirada',
  });

  comprobarContinuidad();

  expect(vista.publicaciones()).toHaveLength(2);
});
test.each([
  'consultar',
  'sesion',
  'informarError',
])('CA-12: impide publicar si falta %s', async dependencia => {
  const vista = await abrirFormulario(
    'autenticada',
    'CLIENTE',
    undefined,
    dependencia
  );

  expect(vista.boton.disabled).toBe(true);

  vista.texto.value = 'Borrador sin publicar';
  vista.enviar();

  await setImmediate();

  expect(vista.publicaciones()).toHaveLength(0);
  expect(vista.fetch).not.toHaveBeenCalled();
  expect(vista.texto.value).toBe('Borrador sin publicar');

  if (dependencia !== 'consultar') {
    expect(
      vista.dom.getElementById('lista-resenas')?.textContent
    ).toContain('Reseña pública');
  }
});

test('CA-12: sin JavaScript el formulario no expone datos del borrador', () => {
  const dom = new DOMParser().parseFromString(
    leer('index.html'),
    'text/html'
  );

  const form = dom.querySelector<HTMLFormElement>(
    '#form-resena'
  )!;

  const boton = form.querySelector<HTMLButtonElement>(
    'button[type="submit"]'
  )!;

  expect(boton.disabled).toBe(true);

  const texto = form.querySelector<HTMLTextAreaElement>(
    '#resena-texto'
  )!;

  texto.value = 'Opinión privada';

  const entradas: [string, FormDataEntryValue][] = [];

  new FormData(form).forEach((valor, clave) => {
    entradas.push([clave, valor]);
  });

  expect(entradas).toEqual([]);
});
