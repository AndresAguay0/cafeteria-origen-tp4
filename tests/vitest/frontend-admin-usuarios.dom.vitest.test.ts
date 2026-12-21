// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

type Identidad = {
  id: string | number;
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
  idLocal: string | number = admin.id
) {
  const dom = new DOMParser().parseFromString(
    leer('admin.html'),
    'text/html'
  );

  const aviso: Aviso = {
    estado,
    identidad:
      estado === 'autenticada'
        ? { ...admin, rol, id: idLocal }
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

const usuarios = [
  {
    id: '7',
    usuario: 'luna',
    nombre: 'Lucía',
    rol: 'ADMIN',
  },
  {
    id: '12',
    usuario: 'ana',
    nombre: 'Ana',
    rol: 'CLIENTE',
  },
  {
    id: '15',
    usuario: 'pedro',
    nombre: 'Pedro',
    rol: 'MOZO',
  },
];

async function abrirUsuarios(
  idLocal: string | number = admin.id
) {
  const vista = await abrirPanel(
    'autenticada',
    'ADMIN',
    idLocal
  );

  vista.consultar.mockResolvedValueOnce({ usuarios });

  vista.abrirPestana('usuarios');

  await setImmediate();

  function fila(id: string) {
    const filas = Array.from(
      vista.dom.querySelectorAll<HTMLTableRowElement>(
        '#tabla-usuarios tbody tr'
      )
    );

    const encontrada = filas.find(
      nodo => nodo.cells[0]?.textContent === id
    );

    if (!encontrada) {
      throw new Error('No existe el usuario ' + id);
    }

    return encontrada;
  }

  function selector(id: string) {
    return vista.elemento<HTMLSelectElement>(
      `.sel-rol[data-usuario="${id}"]`
    );
  }

  function cambiar(id: string, rol: string) {
    const control = selector(id);

    const opcion = Array.from(control.options).find(
      nodo => nodo.value.toUpperCase() === rol
    );

    if (!opcion) {
      throw new Error('Rol no disponible: ' + rol);
    }

    control.value = opcion.value;

    control.dispatchEvent(
      new Event('change', { bubbles: true })
    );
  }

  return {
    ...vista,
    fila,
    selector,
    cambiar,
  };
}

test('CA-26: consulta exclusivamente los campos permitidos', async () => {
  const vista = await abrirUsuarios();

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
    'ConsultarUsuariosAdmin',
  ]);

  const documento = vista.consultar.mock.lastCall![0];

  const operacion = getOperationAST(parse(documento))!;
  const seleccion = operacion.selectionSet.selections[0];

  if (seleccion.kind !== 'Field') {
    throw new Error('Consulta inválida');
  }

  expect(seleccion.name.value).toBe('usuarios');

  const campos = seleccion.selectionSet!.selections.map(
    campo => campo.kind === 'Field'
      ? campo.name.value
      : null
  );

  expect(campos.sort()).toEqual([
    'id',
    'nombre',
    'rol',
    'usuario',
  ]);

  expect(vista.fila('12').textContent).toContain('Ana');
  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-27: no ofrece edición general ni claves de terceros', async () => {
  const vista = await abrirUsuarios();

  const tabla = vista.elemento('#tabla-usuarios');

  expect(tabla.querySelector('input[type="password"]'))
    .toBeNull();

  expect(tabla.textContent).not.toMatch(
    /editar usuario|restablecer|contraseña/i
  );

  expect(vista.operaciones()).not.toContain(
    'ActualizarUsuario'
  );

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-28: cambia el rol de otra cuenta mediante GraphQL', async () => {
  const vista = await abrirUsuarios();

  vista.consultar
    .mockResolvedValueOnce({
      cambiarRol: {
        id: '12',
        rol: 'BARISTA',
      },
    })
    .mockResolvedValueOnce({
      usuarios: usuarios.map(u =>
        u.id === '12'
          ? { ...u, rol: 'BARISTA' }
          : u
      ),
    });

  vista.cambiar('12', 'BARISTA');

  await setImmediate();

  const indice = vista.operaciones().indexOf(
    'CambiarRolAdmin'
  );

  expect(indice).toBeGreaterThanOrEqual(0);

  expect(vista.consultar.mock.calls[indice][1]).toEqual({
    usuarioId: '12',
    rol: 'BARISTA',
  });

  expect(vista.fila('12').querySelector('.badge')?.textContent)
    .toMatch(/barista/i);

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  { id: '99', rol: 'BARISTA' },
  { id: '12', rol: 'MOZO' },
  null,
])(
  'CA-28: no confirma una respuesta incompatible %j',
  async respuesta => {
    const vista = await abrirUsuarios();

    vista.consultar
      .mockResolvedValueOnce({
        cambiarRol: respuesta,
      })
      .mockResolvedValueOnce({ usuarios });

    vista.cambiar('12', 'BARISTA');

    await setImmediate();

    expect(vista.operaciones()).toContain('CambiarRolAdmin');

    expect(vista.fila('12').querySelector('.badge')?.textContent)
      .toMatch(/cliente/i);

    expect(vista.selector('12').value.toUpperCase())
      .toBe('CLIENTE');
  }
);

test.each(['7', 7])(
  'CA-29: impide cambiar el rol propio con ID %j incluso mediante un evento forzado',
  async idLocal => {
    const vista = await abrirUsuarios(idLocal);

  const control = vista.fila('7')
    .querySelector<HTMLSelectElement>('.sel-rol');

  expect(!control || control.disabled).toBe(true);

  const forzado = control ||
    vista.dom.createElement('select');

  forzado.className = 'sel-rol';
  forzado.setAttribute('data-usuario', '7');

  const opcion = vista.dom.createElement('option');
  opcion.value = 'CLIENTE';
  opcion.textContent = 'Cliente';

  forzado.appendChild(opcion);
  forzado.value = 'CLIENTE';

  if (!control) {
    vista.fila('7').appendChild(forzado);
  }

  forzado.dispatchEvent(
    new Event('change', { bubbles: true })
  );

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(2);
  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'INTERNAL_SERVER_ERROR',
])(
  'CA-30: conserva el rol confirmado ante %s',
  async codigo => {
    const vista = await abrirUsuarios();

    const error = Object.assign(
      new Error('Operación rechazada'),
      { extensions: { code: codigo } }
    );

    vista.consultar
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({ usuarios });

    vista.cambiar('12', 'BARISTA');

    await setImmediate();

    expect(
      vista.operaciones().filter(
        nombre => nombre === 'CambiarRolAdmin'
      )
    ).toHaveLength(1);

    expect(vista.fila('12').querySelector('.badge')?.textContent)
      .toMatch(/cliente/i);

    expect(vista.selector('12').value.toUpperCase())
      .toBe('CLIENTE');

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test.each(['exito', 'FORBIDDEN'])(
  'CA-30: descarta una mutación antigua con resultado %s',
  async resultado => {
    const vista = await abrirUsuarios();

    let resolver!: (datos: unknown) => void;
    let rechazar!: (error: Error) => void;

    vista.consultar.mockImplementationOnce(
      () => new Promise((resolve, reject) => {
        resolver = resolve;
        rechazar = reject;
      })
    );

    vista.cambiar('12', 'BARISTA');

    expect(vista.operaciones()).toContain(
      'CambiarRolAdmin'
    );

    const receptor =
      vista.sesion.suscribir.mock.calls[0][0];

    receptor({
      estado: 'anonima',
      identidad: null,
      generacion: 2,
      motivo: 'cierre',
      mensaje: '',
      operacion: null,
    });

    await setImmediate();

    expect(
      vista.elemento('#tabla-usuarios').textContent
    ).not.toContain('Ana');

    receptor({
      estado: 'autenticada',
      identidad: {
        id: '30',
        usuario: 'otra-admin',
        nombre: 'Otra administradora',
        rol: 'ADMIN',
      },
      generacion: 3,
      motivo: 'inicio',
      mensaje: '',
      operacion: null,
    });

    if (resultado === 'exito') {
      resolver({
        cambiarRol: {
          id: '12',
          rol: 'BARISTA',
        },
      });
    } else {
      rechazar(Object.assign(
        new Error('Acceso restringido'),
        { extensions: { code: 'FORBIDDEN' } }
      ));
    }

    await setImmediate();

    expect(vista.sesion.informarError)
      .not.toHaveBeenCalled();

    expect(
      vista.elemento('#tabla-usuarios').textContent
    ).not.toContain('Ana');

    expect(
      vista.operaciones().filter(
        nombre => nombre === 'CambiarRolAdmin'
      )
    ).toHaveLength(1);
  }
);