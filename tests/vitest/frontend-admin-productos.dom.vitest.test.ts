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

const catalogo = {
  productos: [
    {
      id: '12',
      nombre: 'Espresso',
      tipo: 'EXPRESO',
      variedad: { nombre: 'Brasil' },
      precio: 3456,
    },
    {
      id: '15',
      nombre: 'Filtrado',
      tipo: 'FILTRADO',
      variedad: { nombre: 'Brasil' },
      precio: 4200,
    },
    {
      id: '18',
      nombre: 'Medialuna',
      tipo: 'PASTELERIA',
      variedad: null,
      precio: 1300,
    },
  ],
  variedades: [
    { nombre: 'Brasil' },
  ],
};

const detalleProducto = {
  ...catalogo.productos[0],
  tamanio: 'Mediano',
  gramosCafe: 18,
  precioBase: 2500,
  precioPorGramo: 53,
  descripcion: 'Café de especialidad',
};

async function abrirProductos() {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce(catalogo);

  vista.abrirPestana('productos');

  await setImmediate();

  function campo(selector: string) {
    return vista.elemento<HTMLInputElement>(selector);
  }

  function editar(id: string) {
    const boton = vista.elemento<HTMLButtonElement>(
      `[data-editar="${id}"]`
    );

    boton.click();
  }

  function enviar() {
    vista.elemento<HTMLFormElement>(
      '#form-producto'
    ).dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      })
    );
  }

  return {
    ...vista,
    campo,
    editar,
    enviar,
  };
}

test('CA-11: presenta el catálogo con precios del servidor y edición por ID', async () => {
  const vista = await abrirProductos();

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
    'ConsultarProductosAdmin',
  ]);

  const tabla = vista.elemento('#tabla-productos');

  expect(tabla.textContent).toContain('Espresso');
  expect(tabla.textContent).toContain('Filtrado');
  expect(tabla.textContent).toContain('Medialuna');
  expect(tabla.textContent).toContain('Brasil');
  expect(tabla.textContent).toMatch(/3[.,]456/);

  expect(
    tabla.querySelector('[data-editar="12"]')
  ).not.toBeNull();

  expect(
    tabla.querySelector('[data-editar="15"]')
  ).not.toBeNull();

  expect(
    tabla.querySelector('[data-editar="18"]')
  ).not.toBeNull();

  const opciones = Array.from(
    vista.elemento<HTMLSelectElement>(
      '#p-variedad'
    ).options,
    opcion => opcion.value
  );

  expect(opciones).toEqual(['', 'Brasil']);

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-12: presenta tipos legibles y admite variedad nula', async () => {
  const vista = await abrirProductos();

  const filas = Array.from(
    vista.dom.querySelectorAll(
      '#tabla-productos tbody tr'
    )
  );

  expect(filas[0].textContent).toMatch(/espresso|expreso/i);
  expect(filas[1].textContent).toContain('Filtrado');
  expect(filas[2].textContent).toContain('Pastelería');
  expect(filas[2].textContent).not.toContain('null');

  expect(filas[2].children[3].textContent).toBe('—');
});

test.each([
  ['EXPRESO', 'espresso', '12'],
  ['FILTRADO', 'filtrado', '15'],
  ['PASTELERIA', 'pasteleria', '18'],
])(
  'CA-12: convierte el tipo %s al preparar la edición',
  async (tipo, esperado, id) => {
    const vista = await abrirProductos();

    vista.consultar.mockResolvedValueOnce({
      producto: {
        ...detalleProducto,
        id,
        tipo,
        variedad: null,
      },
    });

    vista.editar(id);

    await setImmediate();

    expect(vista.campo('#p-tipo').value).toBe(esperado);
    expect(vista.campo('#p-variedad').value).toBe('');
  }
);

test('CA-13: solicita el detalle por ID y completa el formulario', async () => {
  const vista = await abrirProductos();

  vista.consultar.mockResolvedValueOnce({
    producto: detalleProducto,
  });

  vista.editar('12');

  await setImmediate();

  expect(vista.operaciones().slice(-1)).toEqual([
    'ConsultarProductoEdicion',
  ]);

  expect(vista.consultar.mock.lastCall?.[1]).toEqual({
    id: '12',
  });

  expect(vista.campo('#producto-id').value).toBe('12');
  expect(vista.campo('#p-nombre').value).toBe('Espresso');
  expect(vista.campo('#p-tipo').value).toBe('espresso');
  expect(vista.campo('#p-variedad').value).toBe('Brasil');
  expect(vista.campo('#p-tamano').value).toBe('Mediano');
  expect(vista.campo('#p-gramos').value).toBe('18');
  expect(vista.campo('#p-precio-base').value).toBe('2500');
  expect(vista.campo('#p-precio-gramo').value).toBe('53');
  expect(vista.campo('#p-descripcion').value)
    .toBe('Café de especialidad');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  ['producto inexistente', null],
  [
    'ID distinto',
    { ...detalleProducto, id: '999' },
  ],
  [
    'detalle incompleto',
    { id: '12', nombre: 'Incompleto' },
  ],
])(
  'CA-13: rechaza %s sin sobrescribir el borrador',
  async (_, producto) => {
    const vista = await abrirProductos();

    vista.campo('#p-nombre').value = 'Borrador';

    vista.consultar.mockResolvedValueOnce({
      producto,
    });

    vista.editar('12');

    await setImmediate();

    expect(vista.campo('#p-nombre').value).toBe('Borrador');
    expect(vista.campo('#producto-id').value).toBe('');

    expect(
      vista.elemento('#producto-feedback').textContent
    ).not.toBe('');
  }
);

test('CA-13: descarta el detalle anterior que llega fuera de orden', async () => {
  const vista = await abrirProductos();

  let entregar!: (datos: unknown) => void;

  const pendiente = new Promise<unknown>(resolve => {
    entregar = resolve;
  });

  vista.consultar.mockReturnValueOnce(pendiente);

  vista.editar('12');

  vista.consultar.mockResolvedValueOnce({
    producto: {
      ...detalleProducto,
      id: '15',
      tipo: 'FILTRADO',
      nombre: 'Filtrado',
    },
  });

  vista.editar('15');

  await setImmediate();

  entregar({
    producto: detalleProducto,
  });

  await setImmediate();

  expect(vista.campo('#producto-id').value).toBe('15');
  expect(vista.campo('#p-nombre').value).toBe('Filtrado');
});

test.each([
  ['#p-nombre', '', /nombre/i],
  ['#p-nombre', '   ', /nombre/i],
  ['#p-tipo', '', /tipo/i],
  ['#p-precio-base', '', /precio/i],
  ['#p-precio-gramo', '', /precio/i],
  ['#p-precio-base', '-1', /precio/i],
  ['#p-precio-base', '12.5', /precio/i],
  ['#p-precio-base', '2147483648', /precio/i],
  ['#p-precio-gramo', '-1', /precio/i],
  ['#p-precio-gramo', '1.5', /precio/i],
  ['#p-precio-gramo', '2147483648', /precio/i],
  ['#p-gramos', '-1', /gramos/i],
  ['#p-gramos', '2.5', /gramos/i],
  ['#p-gramos', '2147483648', /gramos/i],
] as const)(
  'CA-14: bloquea %s con valor inválido "%s"',
  async (selector, valor, mensaje) => {
    const vista = await abrirProductos();

    vista.campo('#p-nombre').value = 'Café de prueba';
    vista.campo('#p-tipo').value = 'espresso';
    vista.campo('#p-precio-base').value = '2500';
    vista.campo('#p-precio-gramo').value = '140';
    vista.campo('#p-gramos').value = '18';

    vista.campo(selector).value = valor;

    const cantidadConsultas =
      vista.consultar.mock.calls.length;

    vista.enviar();

    await setImmediate();

    expect(vista.consultar)
      .toHaveBeenCalledTimes(cantidadConsultas);

    expect(vista.fetch).not.toHaveBeenCalled();

    expect(
      vista.elemento('#producto-feedback').textContent
    ).toMatch(mensaje);

    expect(vista.campo(selector).value).toBe(valor);
  }
);

test('CA-15: conserva el borrador si falla la consulta del detalle', async () => {
  const vista = await abrirProductos();

  vista.campo('#p-nombre').value = 'Producto en edición';
  vista.campo('#p-precio-base').value = '3200';

  vista.consultar.mockRejectedValueOnce(
    new Error('No se pudo conectar con el servidor.')
  );

  vista.editar('12');

  await setImmediate();

  expect(vista.campo('#p-nombre').value)
    .toBe('Producto en edición');

  expect(vista.campo('#p-precio-base').value)
    .toBe('3200');

  expect(
    vista.elemento('#producto-feedback').textContent
  ).not.toBe('');
});

test('CA-15: limpiar invalida el detalle pendiente y vuelve al alta', async () => {
  const vista = await abrirProductos();

  let entregar!: (datos: unknown) => void;

  vista.consultar.mockReturnValueOnce(
    new Promise<unknown>(resolve => {
      entregar = resolve;
    })
  );

  vista.editar('12');

  vista.elemento<HTMLButtonElement>(
    '#btn-limpiar-producto'
  ).click();

  expect(vista.campo('#producto-id').value).toBe('');
  expect(vista.campo('#p-nombre').value).toBe('');

  entregar({
    producto: detalleProducto,
  });

  await setImmediate();

  expect(vista.campo('#producto-id').value).toBe('');
  expect(vista.campo('#p-nombre').value).toBe('');
});

function completarAlta(
  vista: Awaited<ReturnType<typeof abrirProductos>>
) {
  vista.campo('#p-nombre').value = 'Café nuevo';
  vista.campo('#p-tipo').value = 'espresso';
  vista.campo('#p-variedad').value = 'Brasil';
  vista.campo('#p-tamano').value = 'Mediano';
  vista.campo('#p-gramos').value = '18';
  vista.campo('#p-precio-base').value = '2500';
  vista.campo('#p-precio-gramo').value = '0';
  vista.campo('#p-descripcion').value = 'Especialidad';
}

function variablesOperacion(
  vista: Awaited<ReturnType<typeof abrirProductos>>,
  nombre: string
) {
  const llamada = vista.consultar.mock.calls.find(
    ([documento]) =>
      getOperationAST(parse(documento))?.name?.value === nombre
  );

  expect(llamada).toBeDefined();

  return llamada?.[1];
}

test('CA-16: crea un producto mediante GraphQL y confirma un ID válido', async () => {
  const vista = await abrirProductos();

  completarAlta(vista);

  vista.consultar
    .mockResolvedValueOnce({
      crearProducto: { id: '40' },
    })
    .mockResolvedValueOnce(catalogo);

  vista.enviar();

  await setImmediate();

  expect(
    variablesOperacion(vista, 'CrearProductoAdmin')
  ).toEqual({
    input: {
      nombre: 'Café nuevo',
      tipo: 'EXPRESO',
      variedad: 'Brasil',
      tamanio: 'Mediano',
      gramosCafe: 18,
      precioBase: 2500,
      precioPorGramo: 0,
      descripcion: 'Especialidad',
    },
  });

  expect(vista.operaciones().slice(-2)).toEqual([
    'CrearProductoAdmin',
    'ConsultarProductosAdmin',
  ]);

  expect(vista.campo('#p-nombre').value).toBe('');

  expect(
    vista.elemento('#producto-feedback').textContent
  ).toMatch(/guardad|cread|confirmad/i);

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  null,
  {},
  { id: '' },
  { id: 40 },
  { id: '0' },
  { id: '2147483648' },
])(
  'CA-16: rechaza una confirmación inválida de creación: %j',
  async resultado => {
    const vista = await abrirProductos();

    completarAlta(vista);

    vista.consultar.mockResolvedValueOnce({
      crearProducto: resultado,
    });

    vista.enviar();

    await setImmediate();

    expect(vista.operaciones().slice(-1)).toEqual([
      'CrearProductoAdmin',
    ]);

    expect(vista.campo('#p-nombre').value)
      .toBe('Café nuevo');

    expect(
      vista.elemento('#producto-feedback').textContent
    ).toMatch(/no se pudo confirmar|inciert/i);

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test('CA-17: actualiza solamente los cambios y conserva el cero solicitado', async () => {
  const vista = await abrirProductos();

  vista.consultar.mockResolvedValueOnce({
    producto: detalleProducto,
  });

  vista.editar('12');

  await setImmediate();

  vista.campo('#p-nombre').value = 'Espresso actualizado';
  vista.campo('#p-precio-gramo').value = '0';

  vista.consultar
    .mockResolvedValueOnce({
      actualizarProducto: { id: '12' },
    })
    .mockResolvedValueOnce(catalogo);

  vista.enviar();

  await setImmediate();

  expect(
    variablesOperacion(vista, 'ActualizarProductoAdmin')
  ).toEqual({
    id: '12',
    input: {
      nombre: 'Espresso actualizado',
      precioPorGramo: 0,
    },
  });

  expect(vista.campo('#producto-id').value).toBe('');
  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-17: no confirma una edición si el servidor devuelve otro ID', async () => {
  const vista = await abrirProductos();

  vista.consultar.mockResolvedValueOnce({
    producto: detalleProducto,
  });

  vista.editar('12');

  await setImmediate();

  vista.campo('#p-nombre').value = 'Borrador actualizado';

  vista.consultar.mockResolvedValueOnce({
    actualizarProducto: { id: '999' },
  });

  vista.enviar();

  await setImmediate();

  expect(vista.operaciones().slice(-1)).toEqual([
    'ActualizarProductoAdmin',
  ]);

  expect(vista.campo('#producto-id').value).toBe('12');
  expect(vista.campo('#p-nombre').value)
    .toBe('Borrador actualizado');

  expect(
    vista.elemento('#producto-feedback').textContent
  ).toMatch(/no se pudo confirmar|inciert/i);
});

test('CA-18: cancelar la eliminación no envía una mutación', async () => {
  const vista = await abrirProductos();

  vista.confirmar.mockReturnValue(false);

  const cantidad = vista.consultar.mock.calls.length;

  vista.elemento<HTMLButtonElement>(
    '[data-borrar="12"]'
  ).click();

  await setImmediate();

  expect(vista.confirmar).toHaveBeenCalledTimes(1);
  expect(vista.consultar).toHaveBeenCalledTimes(cantidad);
  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-18: aceptar elimina mediante GraphQL una sola vez', async () => {
  const vista = await abrirProductos();

  vista.consultar
    .mockResolvedValueOnce({
      eliminarProducto: true,
    })
    .mockResolvedValueOnce({
      ...catalogo,
      productos: catalogo.productos.filter(
        p => p.id !== '12'
      ),
    });

  vista.elemento<HTMLButtonElement>(
    '[data-borrar="12"]'
  ).click();

  await setImmediate();

  expect(
    variablesOperacion(vista, 'EliminarProductoAdmin')
  ).toEqual({ id: '12' });

  expect(vista.operaciones().slice(-2)).toEqual([
    'EliminarProductoAdmin',
    'ConsultarProductosAdmin',
  ]);

  expect(
    vista.dom.querySelector('[data-borrar="12"]')
  ).toBeNull();

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([false, null, 'true', 1])(
  'CA-18: no confirma la eliminación con resultado %j',
  async resultado => {
    const vista = await abrirProductos();

    vista.consultar.mockResolvedValueOnce({
      eliminarProducto: resultado,
    });

    vista.elemento<HTMLButtonElement>(
      '[data-borrar="12"]'
    ).click();

    await setImmediate();

    expect(vista.operaciones().slice(-1)).toEqual([
      'EliminarProductoAdmin',
    ]);

    expect(
      vista.dom.querySelector('[data-borrar="12"]')
    ).not.toBeNull();

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test('CA-19: conserva la confirmación si falla la recarga del catálogo', async () => {
  const vista = await abrirProductos();

  completarAlta(vista);

  const listadoAnterior =
    vista.elemento('#tabla-productos').textContent;

  vista.consultar
    .mockResolvedValueOnce({
      crearProducto: { id: '40' },
    })
    .mockRejectedValueOnce(
      new Error('Sin conexión')
    );

  vista.enviar();

  await setImmediate();

  expect(vista.campo('#p-nombre').value).toBe('');

  expect(
    vista.elemento('#producto-feedback').textContent
  ).toMatch(/guardad|cread|confirmad/i);

  expect(
    vista.elemento('#tabla-productos').textContent
  ).toBe(listadoAnterior);

  expect(
    vista.elemento('[data-panel="productos"]').textContent
  ).toMatch(/desactualiz/i);

  expect(
    vista.operaciones().filter(
      nombre => nombre === 'CrearProductoAdmin'
    )
  ).toHaveLength(1);
});

test.each([
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'INTERNAL_SERVER_ERROR',
  'RED',
])(
  'CA-20: conserva el borrador ante %s sin repetir la escritura',
  async codigo => {
    const vista = await abrirProductos();

    completarAlta(vista);

    const error = new Error('Operación rechazada.');

    vista.consultar.mockRejectedValueOnce(
      codigo === 'RED'
        ? new Error('Sin conexión')
        : Object.assign(error, {
            extensions: { code: codigo },
          })
    );

    vista.enviar();

    await setImmediate();

    expect(vista.campo('#p-nombre').value)
      .toBe('Café nuevo');

    expect(vista.campo('#p-precio-base').value)
      .toBe('2500');

    const mensaje =
      vista.elemento('#producto-feedback').textContent;

    if (
      codigo === 'BAD_USER_INPUT' ||
      codigo === 'NOT_FOUND'
    ) {
      expect(mensaje).not.toMatch(
        /no se pudo confirmar|inciert/i
      );

      expect(mensaje).not.toBe('');
    } else {
      expect(mensaje).toMatch(
        /no se pudo confirmar|inciert/i
      );
    }

    expect(
      vista.operaciones().filter(
        nombre => nombre === 'CrearProductoAdmin'
      )
    ).toHaveLength(1);

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test('CA-41: impide duplicar el alta o eliminar durante una escritura de producto', async () => {
  const vista = await abrirProductos();

  completarAlta(vista);

  let entregar!: (datos: unknown) => void;

  vista.consultar.mockReturnValueOnce(
    new Promise<unknown>(resolve => {
      entregar = resolve;
    })
  );

  vista.enviar();
  vista.enviar();

  vista.elemento<HTMLButtonElement>(
    '[data-borrar="12"]'
  ).dispatchEvent(
    new MouseEvent('click', { bubbles: true })
  );

  expect(
    vista.operaciones().filter(
      nombre => nombre === 'CrearProductoAdmin'
    )
  ).toHaveLength(1);

  expect(vista.operaciones())
    .not.toContain('EliminarProductoAdmin');

  vista.consultar.mockResolvedValueOnce(catalogo);

  entregar({
    crearProducto: { id: '40' },
  });

  await setImmediate();
});