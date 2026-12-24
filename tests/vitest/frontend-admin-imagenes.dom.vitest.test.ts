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
  rol = 'ADMIN',
  transporteReal = false
) {
  const dom = new DOMParser().parseFromString(
    leer('admin.html'),
    'text/html'
  );
  const leerCookie = vi.fn(() => 'sid=sesion-simulada');
  const guardarEnNavegador = vi.fn();
  Object.defineProperty(dom, 'cookie', {
    get: leerCookie,
    set: guardarEnNavegador,
  });

  function almacenamientoSimulado() {
    return new Proxy({ setItem: guardarEnNavegador }, {
      set(_, clave, valor) {
        guardarEnNavegador(clave, valor);
        return true;
      },
    });
  }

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
  >().mockImplementation(() => new Promise(() => { }));

  const fetch = vi.fn<typeof globalThis.fetch>(
    () => new Promise<Response>(() => { })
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
    verificar: vi.fn(),
    iniciar: vi.fn(),
    cerrar: vi.fn(),
    informarError: vi.fn(),
  };

  function avisarSesion(cambios: Partial<Aviso>) {
    receptorSesion?.({
      ...aviso,
      ...cambios,
    });
  }

  const leerArchivo = vi.fn();

  const subirImagen = vi.fn<
    (
      entrada: object,
      csrfToken: string
    ) => Promise<unknown>
  >();

  subirImagen.mockResolvedValue({
    url: '/uploads/0123456789abcdef0123456789abcdef.png',
    bytes: 1,
  });

  type LectorSimulado = {
    result: string | null;
    onload: (() => unknown) | null;
    onerror: (() => unknown) | null;
    readAsDataURL: typeof leerArchivo;
    abort: ReturnType<typeof vi.fn>;
  };

  const lectores: LectorSimulado[] = [];

  const lector = vi.fn(function () {
    const instancia: LectorSimulado = {
      result: null,
      onload: null,
      onerror: null,
      readAsDataURL: leerArchivo,
      abort: vi.fn(),
    };

    lectores.push(instancia);

    return instancia;
  });

  function completarLectura(
    indice = 0,
    resultado = 'data:image/png;base64,AA=='
  ) {
    const instancia = lectores[indice];

    if (!instancia) {
      throw new Error('No existe el lector solicitado.');
    }

    instancia.result = resultado;
    instancia.onload?.();
  }

  const contexto = createContext({
    document: dom,
    location,
    URLSearchParams,
    localStorage: almacenamientoSimulado(),
    sessionStorage: almacenamientoSimulado(),
    consultar,
    subirImagen,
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

  if (transporteReal) {
    runInContext(leer('js/graphql.js'), contexto, {
      filename: 'graphql.js',
    });

    const consultarReal = contexto.consultar as (
      documento: string,
      variables?: object
    ) => Promise<unknown>;

    const subirImagenReal = contexto.subirImagen as (
      entrada: object,
      csrfToken: string
    ) => Promise<unknown>;

    consultar.mockImplementation(
      (documento, variables) => {
        const nombre =
          getOperationAST(parse(documento))?.name?.value;

        if (nombre === 'ObtenerCsrfToken') {
          return consultarReal(documento, variables);
        }

        return new Promise(() => {});
      }
    );

    subirImagen.mockImplementation(
      (entrada, csrfToken) =>
        subirImagenReal(entrada, csrfToken)
    );

    contexto.consultar = consultar;
    contexto.subirImagen = subirImagen;
  }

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
    leerCookie,
    guardarEnNavegador,
    consultar,
    fetch,
    sesion,
    elemento,
    abrirPestana,
    actualizar,
    operaciones,
    leerArchivo,
    subirImagen,
    lectores,
    completarLectura,
    avisarSesion,
  };
}

async function prepararArchivo(
  nombre: string,
  tamanio: number,
  transporteReal = false
) {
  const vista = await abrirPanel(
    'autenticada',
    'ADMIN',
    transporteReal
  );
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

test('CA-37: obtiene el token por GraphQL antes de subir la imagen', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-csrf-simulado',
  });

  vista.completarLectura();

  await setImmediate();

  expect(vista.operaciones())
    .toContain('ObtenerCsrfToken');

  expect(vista.subirImagen)
    .toHaveBeenCalledTimes(1);

  expect(vista.subirImagen)
    .toHaveBeenCalledWith(
      {
        nombre: 'foto.png',
        contenidoBase64: 'AA==',
      },
      'token-csrf-simulado'
    );

  expect(vista.fetch)
    .not.toHaveBeenCalled();

  expect(
    vista.elemento('#upload-feedback').textContent
  ).toContain(
    '/uploads/0123456789abcdef0123456789abcdef.png'
  );

  expect(
    vista.elemento('#upload-feedback').textContent
  ).not.toContain('token-csrf-simulado');
});

test.each([
  null,
  {},
  { csrfToken: null },
  { csrfToken: '' },
  { csrfToken: '   ' },
  { csrfToken: 123 },
  { csrfToken: true },
  { csrfToken: 'token\r\ninvalido' },
])(
  'CA-37: impide subir ante una respuesta CSRF inválida %j',
  async respuesta => {
    const vista = await prepararArchivo('foto.png', 1);

    vista.consultar.mockResolvedValueOnce(respuesta);

    vista.completarLectura();

    await setImmediate();

    expect(vista.operaciones())
      .toContain('ObtenerCsrfToken');

    expect(vista.subirImagen)
      .not.toHaveBeenCalled();

    expect(vista.fetch)
      .not.toHaveBeenCalled();

    expect(
      vista.elemento('#upload-feedback').textContent
    ).toMatch(/token|seguridad|no se pudo/i);
  }
);

test('CA-37: no sube ni reintenta si falla la consulta del token', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  vista.consultar.mockRejectedValueOnce(
    new Error('Detalle interno confidencial')
  );

  vista.completarLectura();

  await setImmediate();

  expect(
    vista.operaciones().filter(
      nombre => nombre === 'ObtenerCsrfToken'
    )
  ).toHaveLength(1);

  expect(vista.subirImagen)
    .not.toHaveBeenCalled();

  expect(vista.fetch)
    .not.toHaveBeenCalled();

  const mensaje =
    vista.elemento('#upload-feedback').textContent;

  expect(mensaje).toMatch(/token|seguridad|no se pudo/i);

  expect(mensaje)
    .not.toContain('Detalle interno confidencial');
});

test('CA-37: espera la confirmación del token antes de subir', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  let resolver!: (valor: unknown) => void;

  vista.consultar.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.completarLectura();

  await setImmediate();

  expect(vista.operaciones())
    .toContain('ObtenerCsrfToken');

  expect(vista.subirImagen)
    .not.toHaveBeenCalled();

  resolver({
    csrfToken: 'token-csrf-simulado',
  });

  await setImmediate();

  expect(vista.subirImagen)
    .toHaveBeenCalledTimes(1);

  expect(vista.fetch)
    .not.toHaveBeenCalled();
});

test('CA-38: bloquea una segunda subida durante la lectura', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  vista.elemento('#form-upload').dispatchEvent(
    new Event('submit', {
      bubbles: true,
      cancelable: true,
    })
  );

  expect(vista.leerArchivo)
    .toHaveBeenCalledTimes(1);
});

test('CA-38: deshabilita el botón durante una subida pendiente', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  const boton = vista.elemento<HTMLButtonElement>(
    '#form-upload button[type="submit"]'
  );

  expect(boton.disabled).toBe(true);

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-simulado',
  });

  vista.completarLectura();

  await setImmediate();

  expect(boton.disabled).toBe(false);
});

test('CA-38: descarta una lectura anterior al cambiar el archivo', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  const input = vista.elemento<HTMLInputElement>(
    '#archivo-subida'
  );

  const nuevo = new File(
    [new Uint8Array(1)],
    'otra.png'
  );

  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [nuevo],
  });

  input.dispatchEvent(
    new Event('change', { bubbles: true })
  );

  vista.completarLectura();

  await setImmediate();

  expect(vista.operaciones())
    .not.toContain('ObtenerCsrfToken');

  expect(vista.subirImagen)
    .not.toHaveBeenCalled();
});

test('CA-38: descarta el token recibido después de perder acceso', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  let resolver!: (valor: unknown) => void;

  vista.consultar.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.completarLectura();

  await setImmediate();

  vista.avisarSesion({
    estado: 'anonima',
    identidad: null,
    generacion: 2,
    motivo: 'logout',
  });

  resolver({
    csrfToken: 'token-sesion-anterior',
  });

  await setImmediate();

  expect(vista.subirImagen)
    .not.toHaveBeenCalled();

  expect(vista.fetch)
    .not.toHaveBeenCalled();
});

test('CA-38: ignora una subida confirmada después de perder acceso', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  let resolver!: (valor: unknown) => void;

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-simulado',
  });

  vista.subirImagen.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.completarLectura();

  await setImmediate();

  expect(vista.subirImagen)
    .toHaveBeenCalledTimes(1);

  vista.avisarSesion({
    estado: 'anonima',
    identidad: null,
    generacion: 2,
    motivo: 'logout',
  });

  resolver({
    url: '/uploads/0123456789abcdef0123456789abcdef.png',
    bytes: 1,
  });

  await setImmediate();

  expect(
    vista.elemento('#upload-feedback').textContent
  ).not.toContain('/uploads/');
});

test('CA-38: retira la URL anterior al seleccionar otra imagen', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-simulado',
  });

  vista.completarLectura();

  await setImmediate();

  expect(
    vista.elemento('#upload-feedback').textContent
  ).toContain('/uploads/');

  const input = vista.elemento<HTMLInputElement>(
    '#archivo-subida'
  );

  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [
      new File(
        [new Uint8Array(1)],
        'nueva.png'
      ),
    ],
  });

  input.dispatchEvent(
    new Event('change', { bubbles: true })
  );

  expect(
    vista.elemento('#upload-feedback').textContent
  ).not.toContain('/uploads/');
});

test('CA-38: una subida incierta se informa sin reenviar', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-simulado',
  });

  vista.subirImagen.mockRejectedValueOnce(
    new Error('Detalle privado de conexión')
  );

  vista.completarLectura();

  await setImmediate();

  expect(vista.subirImagen)
    .toHaveBeenCalledTimes(1);

  const mensaje =
    vista.elemento('#upload-feedback').textContent;

  expect(mensaje)
    .toMatch(/no se pudo confirmar|inciert/i);

  expect(mensaje)
    .not.toContain('Detalle privado de conexión');
});

test('CA-38: impide duplicar una subida con POST pendiente', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  let resolver!: (valor: unknown) => void;

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-simulado',
  });

  vista.subirImagen.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.completarLectura();

  await setImmediate();

  vista.elemento('#form-upload').dispatchEvent(
    new Event('submit', {
      bubbles: true,
      cancelable: true,
    })
  );

  expect(vista.subirImagen)
    .toHaveBeenCalledTimes(1);

  expect(vista.leerArchivo)
    .toHaveBeenCalledTimes(1);

  const boton = vista.elemento<HTMLButtonElement>(
    '#form-upload button[type="submit"]'
  );

  expect(boton.disabled).toBe(true);

  resolver({
    url: '/uploads/0123456789abcdef0123456789abcdef.png',
    bytes: 1,
  });

  await setImmediate();

  expect(boton.disabled).toBe(false);
});

test('CA-38: una operación obsoleta no libera el bloqueo de otra', async () => {
  const vista = await prepararArchivo('foto.png', 1);

  let resolver!: (valor: unknown) => void;

  vista.consultar.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.completarLectura();

  await setImmediate();

  const input = vista.elemento<HTMLInputElement>(
    '#archivo-subida'
  );

  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [
      new File(
        [new Uint8Array(1)],
        'otra.png'
      ),
    ],
  });

  input.dispatchEvent(
    new Event('change', { bubbles: true })
  );

  vista.elemento('#form-upload').dispatchEvent(
    new Event('submit', {
      bubbles: true,
      cancelable: true,
    })
  );

  expect(vista.leerArchivo)
    .toHaveBeenCalledTimes(2);

  resolver({
    csrfToken: 'token-obsoleto',
  });

  await setImmediate();

  expect(vista.subirImagen)
    .not.toHaveBeenCalled();

  const boton = vista.elemento<HTMLButtonElement>(
    '#form-upload button[type="submit"]'
  );

  expect(boton.disabled).toBe(true);

  vista.consultar.mockResolvedValueOnce({
    csrfToken: 'token-vigente',
  });

  vista.completarLectura(1);

  await setImmediate();

  expect(vista.subirImagen)
    .toHaveBeenCalledTimes(1);

  expect(boton.disabled).toBe(false);
});

test('CA-37: integra el panel con el transporte real de imágenes', async () => {
  const vista = await prepararArchivo(
    'foto.png',
    1,
    true
  );

  vista.fetch
    .mockResolvedValueOnce(
      Response.json({
        data: {
          csrfToken: 'token-integracion',
        },
      })
    )
    .mockResolvedValueOnce(
      Response.json(
        {
          mensaje: 'Archivo subido.',
          url: '/uploads/0123456789abcdef0123456789abcdef.png',
          bytes: 1,
        },
        { status: 201 }
      )
    );

  vista.completarLectura();

  await setImmediate();

  expect(vista.fetch)
    .toHaveBeenCalledTimes(2);

  const [rutaToken, opcionesToken] =
    vista.fetch.mock.calls[0];

  expect(rutaToken).toBe('/graphql');

  expect(opcionesToken?.method).toBe('POST');

  const consulta = JSON.parse(
    String(opcionesToken?.body)
  );

  expect(
    getOperationAST(parse(consulta.query))?.name?.value
  ).toBe('ObtenerCsrfToken');

  expect(consulta.variables).toEqual({});

  const [rutaImagen, opcionesImagen] =
    vista.fetch.mock.calls[1];

  expect(rutaImagen)
    .toBe('/api/admin/imagenes');

  expect(opcionesImagen?.method)
    .toBe('POST');

  expect(opcionesImagen?.credentials)
    .toBe('same-origin');

  const headers = new Headers(
    opcionesImagen?.headers
  );

  expect(headers.get('x-csrf-token'))
    .toBe('token-integracion');

  expect(
    JSON.parse(String(opcionesImagen?.body))
  ).toEqual({
    nombre: 'foto.png',
    contenidoBase64: 'AA==',
  });

  expect(
    vista.elemento('#upload-feedback').textContent
  ).toContain('/uploads/');

  expect(vista.leerCookie, 'CA-30: lectura de cookies').not.toHaveBeenCalled();
  expect(vista.guardarEnNavegador, 'CA-30: escritura en el navegador').not.toHaveBeenCalled();
});

test('CA-37: el transporte real omite el POST de imágenes si el token es nulo', async () => {
  const vista = await prepararArchivo(
    'foto.png',
    1,
    true
  );

  vista.fetch.mockResolvedValueOnce(
    Response.json({
      data: {
        csrfToken: null,
      },
    })
  );

  vista.completarLectura();

  await setImmediate();

  expect(vista.fetch)
    .toHaveBeenCalledTimes(1);

  expect(vista.fetch.mock.calls[0][0])
    .toBe('/graphql');

  expect(vista.subirImagen)
    .not.toHaveBeenCalled();
});

test('CA-30: descarta el token pendiente de ADMIN A al cambiar a ADMIN B', async () => {
  const vista = await prepararArchivo('foto.png', 1, true);
  let responder!: (respuesta: Response) => void;
  vista.fetch.mockReturnValueOnce(new Promise<Response>(resolve => {
    responder = resolve;
  }));

  vista.completarLectura();
  await setImmediate();

  expect(vista.operaciones()).toContain('ObtenerCsrfToken');
  expect(vista.fetch).toHaveBeenCalledTimes(1);
  expect(vista.fetch.mock.calls[0][0]).toBe('/graphql');

  const adminB = { ...admin, id: '8', usuario: 'sol', nombre: 'Sofía' };
  vista.avisarSesion({ identidad: adminB, generacion: 2, motivo: 'inicio' });
  expect(vista.elemento('#vista-panel').hidden).toBe(false);
  expect(vista.elemento('#admin-user').textContent).toContain(adminB.nombre);

  const respuesta = Response.json({ data: { csrfToken: 'token-admin-a' } });
  responder(respuesta);
  await setImmediate();

  expect(respuesta.bodyUsed).toBe(true);
  expect(vista.subirImagen).not.toHaveBeenCalled();
  expect(vista.fetch).toHaveBeenCalledTimes(1);
});
