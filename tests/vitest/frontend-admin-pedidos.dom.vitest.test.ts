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

const pedidos = [
  'PENDIENTE',
  'EN_PREPARACION',
  'LISTO',
  'ENTREGADO',
  'CANCELADO',
].map((estado, indice) => ({
  id: String(12 + indice),
  estado,
  mesa: indice === 0 ? { numero: 4 } : null,
  cliente: indice === 0 ? 'Ana' : null,
  total: 3456,
  creadoEn: '2026-12-20T18:00:00.000Z',
}));

async function abrirPedidos() {
  const vista = await abrirPanel();

  vista.consultar.mockResolvedValueOnce({
    pedidos,
  });

  vista.abrirPestana('pedidos');

  await setImmediate();

  function accion(id: string, estado: string) {
    return vista.elemento<HTMLButtonElement>(
      `[data-pedido="${id}"][data-estado="${estado}"]`
    );
  }

  function fila(id: string) {
    return vista.elemento<HTMLTableRowElement>(
      `[data-pedido-id="${id}"]`
    );
  }

  return {
    ...vista,
    accion,
    fila,
  };
}

test('CA-21: consulta y presenta los pedidos mediante GraphQL', async () => {
  const vista = await abrirPedidos();

  expect(vista.operaciones()).toEqual([
    'ConsultarResumenAdmin',
    'ConsultarPedidosAdmin',
  ]);

  const llamada = vista.consultar.mock.lastCall!;

  expect(llamada[1]).toEqual({
    limit: 50,
  });

  const documento = llamada[0];

  expect(documento).not.toMatch(/\bitems\b/);

  const tabla = vista.elemento('#tabla-pedidos');

  expect(tabla.textContent).toContain('Ana');
  expect(tabla.textContent).toContain('4');
  expect(tabla.textContent).toContain('Retiro por barra');
  expect(tabla.textContent).toMatch(/3[.,]456/);
  expect(tabla.textContent).not.toContain('Invalid Date');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-22: ofrece solamente las transiciones permitidas', async () => {
  const vista = await abrirPedidos();

  const esperadas = [
    ['12', 'EN_PREPARACION'],
    ['12', 'CANCELADO'],
    ['13', 'LISTO'],
    ['14', 'ENTREGADO'],
  ];

  const acciones = Array.from(
    vista.dom.querySelectorAll<HTMLButtonElement>(
      '#tabla-pedidos button[data-estado]'
    )
  );

  expect(acciones.map(boton => [
    boton.dataset.pedido,
    boton.dataset.estado,
  ])).toEqual(esperadas);

  expect(
    acciones.every(boton => !boton.disabled)
  ).toBe(true);

  expect(
    vista.fila('15').querySelectorAll('button')
  ).toHaveLength(0);

  expect(
    vista.fila('16').querySelectorAll('button')
  ).toHaveLength(0);
});

test('CA-22: bloquea una transición manipulada desde el DOM', async () => {
  const vista = await abrirPedidos();

  const boton = vista.accion('12', 'EN_PREPARACION');

  boton.dataset.estado = 'ENTREGADO';

  const cantidad = vista.consultar.mock.calls.length;

  boton.click();

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(cantidad);
  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-23: rechazar la confirmación no cancela el pedido', async () => {
  const vista = await abrirPedidos();

  vista.confirmar.mockReturnValue(false);

  const cantidad = vista.consultar.mock.calls.length;

  vista.accion('12', 'CANCELADO').click();

  await setImmediate();

  expect(vista.confirmar).toHaveBeenCalledTimes(1);

  expect(vista.consultar).toHaveBeenCalledTimes(cantidad);

  expect(vista.fila('12').cells[3].textContent)
    .toMatch(/pendiente/i);
});

test('CA-23: vuelve a comprobar permisos después de confirmar', async () => {
  const vista = await abrirPedidos();

  vista.confirmar.mockImplementation(() => {
    const receptor =
      vista.sesion.suscribir.mock.calls[0][0];

    receptor({
      estado: 'no-verificada',
      identidad: null,
      generacion: 2,
      motivo: 'error',
      mensaje: '',
      operacion: null,
    });

    return true;
  });

  const cantidad = vista.consultar.mock.calls.length;

  vista.accion('12', 'CANCELADO').click();

  await setImmediate();

  expect(vista.confirmar).toHaveBeenCalledTimes(1);
  expect(vista.consultar).toHaveBeenCalledTimes(cantidad);
  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  ['12', 'EN_PREPARACION'],
  ['12', 'CANCELADO'],
  ['13', 'LISTO'],
  ['14', 'ENTREGADO'],
])(
  'CA-24: confirma y reconcilia el pedido %s hacia %s',
  async (id, destino) => {
    const vista = await abrirPedidos();

    const estadoAnterior =
      vista.fila(id).cells[3].textContent;

    let entregar!: (datos: unknown) => void;

    vista.consultar.mockReturnValueOnce(
      new Promise<unknown>(resolve => {
        entregar = resolve;
      })
    );

    vista.accion(id, destino).click();

    expect(vista.operaciones().slice(-1)).toEqual([
      'CambiarEstadoAdmin',
    ]);

    expect(vista.consultar.mock.lastCall?.[1]).toEqual({
      id,
      estado: destino,
    });

    expect(vista.fila(id).cells[3].textContent)
      .toBe(estadoAnterior);

    vista.consultar.mockResolvedValueOnce({
      pedidos: pedidos.map(p =>
        p.id === id
          ? { ...p, estado: destino }
          : p
      ),
    });

    entregar({
      cambiarEstadoPedido: {
        id,
        estado: destino,
      },
    });

    await setImmediate();

    expect(vista.operaciones().slice(-2)).toEqual([
      'CambiarEstadoAdmin',
      'ConsultarPedidosAdmin',
    ]);

    expect(vista.fila(id).cells[3].textContent)
      .toMatch(new RegExp(destino.replace(/_/g, '[ _]'), 'i'));

    expect(
      vista.operaciones().filter(
        nombre => nombre === 'CambiarEstadoAdmin'
      )
    ).toHaveLength(1);

    expect(vista.fetch).not.toHaveBeenCalled();

    expect(vista.confirmar).toHaveBeenCalledTimes(
      destino === 'CANCELADO' ? 1 : 0
    );
  }
);

test.each([
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'INTERNAL_SERVER_ERROR',
  'RED',
])(
  'CA-25: reconcilia un conflicto %s sin repetir la mutación',
  async codigo => {
    const vista = await abrirPedidos();

    const error = new Error('Operación rechazada.');

    vista.consultar.mockRejectedValueOnce(
      codigo === 'RED'
        ? new Error('Sin conexión')
        : Object.assign(error, {
            extensions: { code: codigo },
          })
    );

    let entregar!: (datos: unknown) => void;

    vista.consultar.mockReturnValueOnce(
      new Promise<unknown>(resolve => {
        entregar = resolve;
      })
    );

    vista.accion('12', 'EN_PREPARACION').click();

    await setImmediate();

    expect(vista.operaciones().slice(-1)).toEqual([
      'ConsultarPedidosAdmin',
    ]);

    const botones = Array.from(
      vista.fila('12').querySelectorAll<HTMLButtonElement>(
        'button'
      )
    );

    expect(
      botones.every(boton => boton.disabled)
    ).toBe(true);

    entregar({
      pedidos: pedidos.map(p =>
        p.id === '12'
          ? { ...p, estado: 'CANCELADO' }
          : p
      ),
    });

    await setImmediate();

    expect(vista.fila('12').cells[3].textContent)
      .toMatch(/cancelado/i);

    expect(
      vista.fila('12').querySelectorAll('button')
    ).toHaveLength(0);

    expect(
      vista.operaciones().filter(
        nombre => nombre === 'CambiarEstadoAdmin'
      )
    ).toHaveLength(1);

    expect(vista.fetch).not.toHaveBeenCalled();
  }
);

test.each([
  null,
  { id: '999', estado: 'EN_PREPARACION' },
  { id: '12', estado: 'LISTO' },
])(
  'CA-25: no confirma una transición con respuesta inválida %j',
  async resultado => {
    const vista = await abrirPedidos();

    vista.consultar
      .mockResolvedValueOnce({
        cambiarEstadoPedido: resultado,
      })
      .mockRejectedValueOnce(
        new Error('No se pudo actualizar la cola.')
      );

    vista.accion('12', 'EN_PREPARACION').click();

    await setImmediate();

    expect(vista.fila('12').cells[3].textContent)
      .toMatch(/pendiente/i);

    const botones = Array.from(
      vista.fila('12').querySelectorAll<HTMLButtonElement>(
        'button'
      )
    );

    expect(
      botones.every(boton => boton.disabled)
    ).toBe(true);

    expect(
      vista.elemento('[data-panel="pedidos"]').textContent
    ).toMatch(/no se pudo confirmar|inciert/i);

    expect(
      vista.operaciones().filter(
        nombre => nombre === 'CambiarEstadoAdmin'
      )
    ).toHaveLength(1);
  }
);


