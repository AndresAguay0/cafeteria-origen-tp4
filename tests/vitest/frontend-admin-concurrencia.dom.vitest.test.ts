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

const catalogo = {
  productos: [
    {
      id: '12',
      nombre: 'Producto privado anterior',
      tipo: 'EXPRESO',
      variedad: null,
      precio: 2500,
    },
  ],
  variedades: [],
};

async function abrirProductosPrivados() {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce(catalogo);

  vista.abrirPestana('productos');

  await setImmediate();

  expect(
    vista.elemento('#tabla-productos').textContent
  ).toContain('Producto privado anterior');

  vista.elemento<HTMLInputElement>(
    '#p-nombre'
  ).value = 'Borrador de la cuenta anterior';

  return vista;
}

test('CA-41: bloquea solicitudes duplicadas de conectividad sin bloquear usuarios', async () => {
  const vista = await abrirPanel();

  const formulario = vista.elemento<HTMLFormElement>(
    '#form-conexion'
  );

  const panel = formulario.closest('[data-panel]')!;

  vista.abrirPestana(
    panel.getAttribute('data-panel')!
  );

  let resolver!: (datos: unknown) => void;

  vista.consultar.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.elemento<HTMLInputElement>(
    '#conexion-host'
  ).value = 'proveedor.origen.com';

  function enviar() {
    formulario.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      })
    );
  }

  enviar();
  enviar();

  expect(
    formulario.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    )?.disabled
  ).toBe(true);

  expect(
    vista.operaciones().filter(
      nombre => nombre === 'ProbarConexionAdmin'
    )
  ).toHaveLength(1);

  vista.consultar.mockResolvedValueOnce({
    usuarios: [
      {
        id: '15',
        usuario: 'pedro',
        nombre: 'Pedro',
        rol: 'MOZO',
      },
    ],
  });

  vista.abrirPestana('usuarios');

  await setImmediate();

  expect(vista.operaciones()).toContain(
    'ConsultarUsuariosAdmin'
  );

  expect(
    vista.elemento('#tabla-usuarios').textContent
  ).toContain('Pedro');

  resolver({
    probarConexion: {
      comando: 'ping proveedor.origen.com',
      salida: 'Resultado anterior',
      error: null,
    },
  });

  await setImmediate();

  expect(
    vista.elemento('#salida-conexion').textContent
  ).not.toContain('Resultado anterior');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  ['otra cuenta', '30', 'ADMIN', 'inicio'],
  ['misma cuenta reautenticada', '7', 'ADMIN', 'inicio'],
  ['pérdida de rol', '7', 'MOZO', 'consulta'],
  ['permiso restringido', '7', 'ADMIN', 'FORBIDDEN'],
])(
  'CA-43: retira los datos privados ante %s',
  async (_, id, rol, motivo) => {
    const vista = await abrirProductosPrivados();

    const receptor =
      vista.sesion.suscribir.mock.calls[0][0];

    receptor({
      estado: 'autenticada',
      identidad: {
        id,
        usuario: 'luna',
        nombre: 'Lucía',
        rol,
      },
      generacion: 2,
      motivo,
      mensaje: '',
      operacion: null,
    });

    expect(
      vista.elemento('#tabla-productos').textContent
    ).not.toContain('Producto privado anterior');

    expect(
      vista.elemento<HTMLInputElement>(
        '#p-nombre'
      ).value
    ).toBe('');

    if (rol !== 'ADMIN') {
      expect(
        vista.elemento('#vista-panel').hidden
      ).toBe(true);
    }
  }
);

test.each(['exito', 'FORBIDDEN'])(
  'CA-42: ignora una lectura de productos obsoleta con resultado %s',
  async resultado => {
    const vista = await abrirProductosPrivados();

    let resolver!: (datos: unknown) => void;
    let rechazar!: (error: Error) => void;

    vista.consultar.mockImplementationOnce(
      () => new Promise((resolve, reject) => {
        resolver = resolve;
        rechazar = reject;
      })
    );

    vista.actualizar();

    const receptor =
      vista.sesion.suscribir.mock.calls[0][0];

    receptor({
      estado: 'autenticada',
      identidad: {
        id: '30',
        usuario: 'sol',
        nombre: 'Sofía',
        rol: 'ADMIN',
      },
      generacion: 2,
      motivo: 'inicio',
      mensaje: '',
      operacion: null,
    });

    await setImmediate();

    const pantalla = vista.dom.body.innerHTML;

    if (resultado === 'exito') {
      resolver(catalogo);
    } else {
      rechazar(Object.assign(
        new Error('Acceso restringido'),
        { extensions: { code: 'FORBIDDEN' } }
      ));
    }

    await setImmediate();

    expect(vista.dom.body.innerHTML).toBe(pantalla);

    expect(vista.sesion.informarError)
      .not.toHaveBeenCalled();
  }
);
