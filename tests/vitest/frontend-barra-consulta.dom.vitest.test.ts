// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { buildSchema, parse, validate } from 'graphql';
import { expect, test, vi } from 'vitest';

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

const esquema = buildSchema(
  readFileSync('src/graphql/schema.graphql', 'utf8')
);

const datosBarra = {
  pendientes: [
    {
      id: '12',
      estado: 'PENDIENTE',
      mesa: { numero: 4 },
      items: [
        { cantidad: 2, producto: { nombre: 'Espresso' } },
      ],
    },
    {
      id: '2',
      estado: 'PENDIENTE',
      mesa: null,
      items: [
        { cantidad: 25, producto: { nombre: 'Cortado' } },
        { cantidad: 1, producto: { nombre: 'Cortado' } },
      ],
    },
  ],
  enPreparacion: [
    {
      id: '15',
      estado: 'EN_PREPARACION',
      mesa: null,
      items: [
        { cantidad: 1, producto: { nombre: 'Filtrado' } },
      ],
    },
  ],
};

type AvisoBarra = {
  estado: string;
  identidad: {
    id: string;
    usuario: string;
    nombre: string | null;
    rol: string;
  } | null;
  generacion: number;
  motivo: string;
  mensaje: string;
  operacion: string | null;
};

async function abrirBarra(
  rol = 'BARISTA',
  respuesta: unknown = datosBarra,
  almacenamiento?: Pick<Window, 'localStorage' | 'sessionStorage'>,
  reloj?: Pick<typeof globalThis, 'setInterval' | 'clearInterval'>
) {
  const dom = new DOMParser().parseFromString(
    leer('barra.html'),
    'text/html'
  );

  const consultar = vi.fn<
    (documento: string, variables?: object) => Promise<unknown>
  >().mockResolvedValue(respuesta);

  let aviso: AvisoBarra = {
    estado: 'autenticada',
    identidad: {
      id: '8',
      usuario: 'luna',
      nombre: 'Lucía',
      rol,
    },
    generacion: 1,
    motivo: 'inicio',
    mensaje: '',
    operacion: null,
  };

  const sesion = {
    suscribir: vi.fn(
      (receptor: (estado: typeof aviso) => void) => {
        receptor(aviso);
        return () => undefined;
      }
    ),
    iniciar: vi.fn(),
    verificar: vi.fn(),
    cerrar: vi.fn(),
    informarError: vi.fn(),
  };

  const temporizador = vi.fn().mockReturnValue(1);
  const cancelarTemporizador = vi.fn();

  const contexto = createContext({
    ...almacenamiento,
    document: dom,
    sesion,
    consultar,
    setInterval: reloj?.setInterval ?? temporizador,
    clearInterval: reloj?.clearInterval ?? cancelarTemporizador,
    addEventListener: dom.addEventListener.bind(dom),
  });

  runInContext('globalThis.window = globalThis', contexto);

  runInContext(leer('js/barra.js'), contexto, {
    filename: 'barra.js',
  });

  await setImmediate();

  return {
    dom,
    consultar,
    sesion,
    temporizador,
    cancelarTemporizador,

    notificar(cambio: Partial<AvisoBarra>) {
        aviso = { ...aviso, ...cambio };
        sesion.suscribir.mock.calls[0][0](aviso);
    },

    abandonar() {
        dom.dispatchEvent(new Event('pagehide'));
    },
  };
}

const consultaEsperada = `
  query ConsultarBarra(
    $estadoPendientes: EstadoPedido!
    $estadoPreparacion: EstadoPedido!
    $limit: Int!
  ) {
    pendientes: pedidos(
      estado: $estadoPendientes
      limit: $limit
      orden: ASC
    ) {
      id
      estado
      mesa { numero }
      items { cantidad producto { nombre } }
    }

    enPreparacion: pedidos(
      estado: $estadoPreparacion
      limit: $limit
      orden: ASC
    ) {
      id
      estado
      mesa { numero }
      items { cantidad producto { nombre } }
    }
  }
`;

test('CA-6: consulta ambos estados en una operación con ASC y límite 50', async () => {
  const vista = await abrirBarra('MOZO');

  expect(vista.consultar).toHaveBeenCalledTimes(1);

  expect(vista.consultar.mock.calls[0][1]).toEqual({
    estadoPendientes: 'PENDIENTE',
    estadoPreparacion: 'EN_PREPARACION',
    limit: 50,
  });
});

test('CA-7: utiliza exclusivamente la selección GraphQL aprobada', async () => {
  const vista = await abrirBarra();

  expect(vista.consultar).toHaveBeenCalledTimes(1);

  const documento = vista.consultar.mock.calls[0][0];

  expect(validate(esquema, parse(documento))).toEqual([]);

  expect(parse(documento, { noLocation: true })).toEqual(
    parse(consultaEsperada, { noLocation: true })
  );
});

test('CA-8: presenta los pedidos en orden numérico ascendente', async () => {
  const vista = await abrirBarra();

  const pendientes = vista.dom.getElementById(
    'barra-pendientes'
  )!;

  const tarjetas = Array.from(
    pendientes.querySelectorAll('article')
  );

  expect(tarjetas).toHaveLength(2);
  expect(tarjetas[0].textContent).toMatch(/\b2\b/);
  expect(tarjetas[1].textContent).toMatch(/\b12\b/);
});

test('CA-9: distingue mesa de retiro por barra', async () => {
  const vista = await abrirBarra();

  const pendientes = vista.dom.getElementById(
    'barra-pendientes'
  )!;

  expect(pendientes.textContent).toContain('Mesa 4');
  expect(pendientes.textContent).toContain('Retiro por barra');
});

test('CA-10: conserva productos repetidos y cantidades históricas', async () => {
  const vista = await abrirBarra();

  const pendientes = vista.dom.getElementById(
    'barra-pendientes'
  )!;

  expect(pendientes.textContent).toContain('25');
  expect(
    pendientes.textContent?.match(/Cortado/g)
  ).toHaveLength(2);
});

test('CA-13: inicia un único temporizador de diez segundos', async () => {
  const vista = await abrirBarra();

  expect(vista.consultar).toHaveBeenCalledTimes(1);

  expect(vista.temporizador).toHaveBeenCalledTimes(1);

  expect(vista.temporizador).toHaveBeenCalledWith(
    expect.any(Function),
    10000
  );
});

test.each([
  ['CA-18', 'barra-pendientes', 'Espresso', '12', 'EN_PREPARACION'],
  ['CA-19', 'barra-preparacion', 'Filtrado', '15', 'LISTO'],
])(
  '%s: ejecuta únicamente la transición permitida',
  async (_, columna, producto, id, estado) => {
    const vista = await abrirBarra();

    let resolver!: (datos: unknown) => void;

    const pendiente = new Promise<unknown>(resolve => {
      resolver = resolve;
    });

    vista.consultar.mockReturnValueOnce(pendiente);

    const tarjetas = Array.from(
      vista.dom.querySelectorAll(`#${columna} article`)
    );

    const tarjeta = tarjetas.find(
      nodo => nodo.textContent?.includes(producto)
    );

    expect(tarjeta).toBeDefined();

    const boton = tarjeta!
      .querySelector<HTMLButtonElement>('button')!;

    expect(boton.disabled).toBe(false);

    boton.click();
    boton.click();

    expect(vista.consultar).toHaveBeenCalledTimes(2);

    const [documento, variables] =
      vista.consultar.mock.calls[1];

    expect(validate(esquema, parse(documento))).toEqual([]);

    expect(parse(documento, { noLocation: true })).toEqual(
      parse(`
        mutation CambiarEstadoBarra(
          $id: ID!
          $estado: EstadoPedido!
        ) {
          cambiarEstadoPedido(id: $id, estado: $estado) {
            id
            estado
          }
        }
      `, { noLocation: true })
    );

    expect(variables).toEqual({ id, estado });

    expect(
      vista.dom.getElementById(columna)?.contains(tarjeta!)
    ).toBe(true);

    resolver({
      cambiarEstadoPedido: { id, estado },
    });

    await setImmediate();

    expect(vista.consultar).toHaveBeenCalledTimes(3);

    expect(vista.consultar.mock.calls[2][0])
      .toMatch(/ConsultarBarra/);
  }
);

test('CA-12: rechaza ambas columnas si una contiene datos inválidos', async () => {
  const vista = await abrirBarra();

  const pendientes =
    vista.dom.getElementById('barra-pendientes')!;

  const contenidoAnterior = pendientes.textContent;

  expect(contenidoAnterior).toContain('Espresso');

  vista.consultar.mockResolvedValueOnce({
    pendientes: [],
    enPreparacion: null,
  });

  vista.dom.querySelector<HTMLButtonElement>(
    '#barra-actualizar'
  )!.click();

  await setImmediate();

  expect(pendientes.textContent).toBe(contenidoAnterior);

  expect(
    Array.from(
      pendientes.querySelectorAll<HTMLButtonElement>('button')
    ).every(boton => boton.disabled)
  ).toBe(true);
});

test.each([0, 49, 50])(
  'CA-11: indica correctamente %s pedidos visibles',
  async cantidad => {
    const vista = await abrirBarra('MOZO', {
      pendientes: Array.from(
        { length: cantidad },
        (_, i) => ({
          ...datosBarra.pendientes[0],
          id: String(i + 1),
        })
      ),
      enPreparacion: [],
    });

    const contador = vista.dom.getElementById(
      'barra-total-pendientes'
    )!;

    expect(contador.textContent)
      .toContain(`${cantidad} pedidos visibles`);

    expect(
      vista.dom.getElementById('barra-preparacion')?.textContent
    ).toMatch(/no hay pedidos/i);

    if (cantidad === 50) {
      expect(contador.textContent)
        .toMatch(/podrían existir pedidos adicionales/i);
    } else {
      expect(contador.textContent)
        .not.toMatch(/pedidos adicionales/i);
    }
  }
);

const pedidoValido = datosBarra.pendientes[0];

test.each([
  ['51 elementos', { pendientes: Array.from({ length: 51 }, (_, i) => ({ ...pedidoValido, id: String(i + 1) })), enPreparacion: [] }],
  ['alias ausente', { enPreparacion: [] }],
  ['duplicado interno', { pendientes: [{ ...pedidoValido }, { ...pedidoValido }], enPreparacion: [] }],
  ['duplicado entre alias', { pendientes: [pedidoValido], enPreparacion: [{ ...pedidoValido, estado: 'EN_PREPARACION' }] }],
])('CA-12: rechaza %s antes de sustituir la cola', async (_, respuesta) => {
  const vista = await abrirBarra();
  const anterior = vista.dom.getElementById('barra-pendientes')!.textContent;
  vista.consultar.mockResolvedValueOnce(respuesta);
  vista.dom.querySelector<HTMLButtonElement>('#barra-actualizar')!.click();
  await setImmediate();
  expect(vista.dom.getElementById('barra-pendientes')!.textContent).toBe(anterior);
  expect(vista.dom.getElementById('barra-mensaje')?.textContent).toMatch(/no se pudo actualizar/i);
});

test.each([
  ['ID numérico', { ...pedidoValido, id: 12 }],
  ['ID cero', { ...pedidoValido, id: '0' }],
  ['ID fuera de rango', { ...pedidoValido, id: '2147483648' }],
  ['estado incorrecto', {
    ...pedidoValido,
    estado: 'LISTO',
  }],
  ['mesa inválida', {
    ...pedidoValido,
    mesa: { numero: 21 },
  }],
  ['mesa ausente', {
    ...pedidoValido,
    mesa: undefined,
  }],
  ['cantidad inválida', {
    ...pedidoValido,
    items: [{
      cantidad: 0,
      producto: { nombre: 'Espresso' },
    }],
  }],
  ['producto incompleto', {
    ...pedidoValido,
    items: [{
      cantidad: 2,
      producto: null,
    }],
  }],
])('CA-12: rechaza un pedido con %s', async (_, pedido) => {
  const vista = await abrirBarra();

  const pendientes = vista.dom.getElementById(
    'barra-pendientes'
  )!;

  const anterior = pendientes.textContent;

  vista.consultar.mockResolvedValueOnce({
    pendientes: [pedido],
    enPreparacion: [],
  });

  vista.dom.querySelector<HTMLButtonElement>(
    '#barra-actualizar'
  )!.click();

  await setImmediate();

  expect(pendientes.textContent).toBe(anterior);

  expect(
    Array.from(pendientes.querySelectorAll('button'))
      .every(boton => boton.disabled)
  ).toBe(true);

  expect(
    vista.dom.getElementById('barra-mensaje')?.textContent
  ).toMatch(/no se pudo actualizar/i);
});

test('CA-14: omite los turnos mientras hay una consulta pendiente', async () => {
  const vista = await abrirBarra();

  let resolver!: (datos: unknown) => void;

  const pendiente = new Promise<unknown>(resolve => {
    resolver = resolve;
  });

  vista.consultar.mockReturnValueOnce(pendiente);

  const turno = vista.temporizador.mock.calls[0][0] as () => void;

  turno();
  turno();
  turno();

  expect(vista.consultar).toHaveBeenCalledTimes(2);

  resolver(datosBarra);

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(2);

  turno();

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(3);
});

test('CA-16: omite el turno automático durante una mutación y prioriza la reconciliación pendiente', async () => {
  const vista = await abrirBarra();
  let resolverMutacion!: (datos: unknown) => void;
  let resolverLectura!: (datos: unknown) => void;
  vista.consultar.mockReturnValueOnce(new Promise(resolve => { resolverMutacion = resolve; }));
  buscarAvanceBarra(vista, '12').click();
  const turno = vista.temporizador.mock.calls[0][0] as () => void;
  turno();
  expect(vista.consultar).toHaveBeenCalledTimes(2);
  vista.consultar.mockReturnValueOnce(new Promise(resolve => { resolverLectura = resolve; }));
  resolverMutacion({ cambiarEstadoPedido: { id: '12', estado: 'EN_PREPARACION' } });
  await setImmediate();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
  expect(vista.consultar.mock.calls[2][0]).toContain('ConsultarBarra');
  expect(resolverLectura).toBeTypeOf('function');
  turno();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
  resolverLectura(datosBarra);
  await setImmediate();
});

test('CA-15: la actualización manual reinicia el intervalo', async () => {
  const vista = await abrirBarra();

  vista.dom.querySelector<HTMLButtonElement>(
    '#barra-actualizar'
  )!.click();

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(2);
  expect(vista.cancelarTemporizador).toHaveBeenCalledTimes(1);
  expect(vista.temporizador).toHaveBeenCalledTimes(2);

  expect(vista.temporizador).toHaveBeenLastCalledWith(
    expect.any(Function),
    10000
  );
});

test.each([
  ['CA-13', false],
  ['CA-15', true],
] as const)('%s: primer turno automático a los diez segundos de la última lectura explícita', async (_, manual) => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  try {
    const vista = await abrirBarra('BARISTA', datosBarra, undefined, { setInterval, clearInterval });
    const lecturas = () => vista.consultar.mock.calls.map(([documento]) =>
      parse(documento, { noLocation: true }));
    const consulta = parse(consultaEsperada, { noLocation: true });
    expect(lecturas()).toEqual([consulta]);
    if (manual) {
      await vi.advanceTimersByTimeAsync(8000);
      expect(lecturas()).toEqual([consulta]);
      vista.dom.querySelector<HTMLButtonElement>('#barra-actualizar')!.click();
      expect(lecturas()).toEqual([consulta, consulta]);
      await vi.advanceTimersByTimeAsync(2000);
      expect(lecturas()).toEqual([consulta, consulta]);
    }
    // 9999 ms desde el inicio, o 17999 ms tras la lectura manual del segundo 8.
    const previas = manual ? [consulta, consulta] : [consulta];
    await vi.advanceTimersByTimeAsync(manual ? 7999 : 9999);
    expect(lecturas()).toEqual(previas);
    await vi.advanceTimersByTimeAsync(1);
    expect(lecturas()).toEqual([...previas, consulta]);
    vista.abandonar();
  } finally {
    vi.useRealTimers();
  }
});

test('CA-13 y CA-15: actualizar reinicia el intervalo de diez segundos y el nuevo turno consulta la cola', async () => {
  const vista = await abrirBarra();
  vista.consultar.mockResolvedValueOnce(datosBarra);
  vista.dom.querySelector<HTMLButtonElement>('#barra-actualizar')!.click();
  await setImmediate();
  expect(vista.consultar).toHaveBeenCalledTimes(2);
  expect(vista.cancelarTemporizador).toHaveBeenCalledTimes(1);
  expect(vista.temporizador).toHaveBeenCalledTimes(2);
  expect(vista.temporizador).toHaveBeenLastCalledWith(expect.any(Function), 10000);
  const turno = vista.temporizador.mock.calls.at(-1)![0] as () => void;
  turno();
  await setImmediate();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
  expect(vista.consultar.mock.calls[2][0]).toMatch(/ConsultarBarra/);
});

test.each([
  ['INTERNAL_SERVER_ERROR', Object.assign(new Error('interno'), { extensions: { code: 'INTERNAL_SERVER_ERROR' } })],
  ['parcial', Object.assign(new Error('parcial'), { data: { cambiarEstadoPedido: null }, errors: [{ message: 'fallo' }] })],
])('CA-25: conserva incertidumbre ante error de mutación %s', async (_, rechazo) => {
  const vista = await abrirBarra('BARISTA');
  const reconciliacion = diferidaBarra();
  vista.consultar.mockRejectedValueOnce(rechazo);
  vista.consultar.mockReturnValueOnce(reconciliacion.promesa);
  buscarAvanceBarra(vista, '12').click();
  await setImmediate();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
  expect(buscarAvanceBarra(vista, '12').disabled).toBe(true);
  expect(vista.dom.getElementById('barra-mensaje')?.textContent).toMatch(/no se pudo confirmar|no pudo confirmarse/i);
  reconciliacion.resolver(datosBarra);
  await setImmediate();
  expect(vista.dom.getElementById('barra-pendientes')?.textContent).toContain('Espresso');
});

test('CA-24: consultar rechaza datos parciales y bloquea avances hasta recuperar ambas columnas', async () => {
  const vista = await abrirBarra();
  const columnas = () => ['barra-pendientes', 'barra-preparacion'].map(id =>
    vista.dom.getElementById(id)!.textContent);
  const anterior = columnas();
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({
      data: { pendientes: [], enPreparacion: [] },
      errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    }))
    .mockResolvedValueOnce(Response.json({ data: datosBarra }));
  const cliente = createContext({ fetch });
  runInContext(leer('js/graphql.js'), cliente);
  vista.consultar.mockImplementation(cliente.consultar);
  const actualizar = vista.dom.querySelector<HTMLButtonElement>('#barra-actualizar')!;
  actualizar.click();
  await setImmediate();
  expect(columnas()).toEqual(anterior);
  expect(vista.dom.getElementById('barra-mensaje')?.textContent).toMatch(/no se pudo actualizar/i);
  expect(buscarAvanceBarra(vista, '12').disabled).toBe(true);
  expect(buscarAvanceBarra(vista, '15').disabled).toBe(true);
  buscarAvanceBarra(vista, '12').dispatchEvent(new Event('click'));
  expect(fetch).toHaveBeenCalledTimes(1);
  actualizar.click();
  await setImmediate();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(buscarAvanceBarra(vista, '12').disabled).toBe(false);
  expect(buscarAvanceBarra(vista, '15').disabled).toBe(false);
});

test('CA-24: informa error de lectura sin simular cola vacía', async () => {
  const vista = await abrirBarra();
  vista.consultar.mockRejectedValueOnce(Object.assign(new Error('lectura interna'), { extensions: { code: 'INTERNAL_SERVER_ERROR' } }));
  vista.dom.querySelector<HTMLButtonElement>('#barra-actualizar')!.click();
  await setImmediate();
  expect(vista.dom.getElementById('barra-pendientes')?.textContent).toContain('Espresso');
  expect(vista.dom.getElementById('barra-mensaje')?.textContent).toMatch(/no se pudo actualizar/i);
});

test.each([
  ['id', { id: '2', estado: 'EN_PREPARACION' }],
  ['estado', { id: '12', estado: 'LISTO' }],
])('CA-20/25: una confirmación con %s incorrecto es incierta', async (_, confirmacion) => {
  const vista = await abrirBarra('BARISTA');
  const reconciliacion = diferidaBarra();
  vista.consultar.mockResolvedValueOnce({ cambiarEstadoPedido: confirmacion });
  vista.consultar.mockReturnValueOnce(reconciliacion.promesa);
  buscarAvanceBarra(vista, '12').click();
  await setImmediate();
  expect(vista.dom.getElementById('barra-mensaje')?.textContent).toMatch(/no se pudo confirmar|no pudo confirmarse/i);
  expect(buscarAvanceBarra(vista, '12').disabled).toBe(true);
  reconciliacion.resolver(datosBarra);
  await setImmediate();
  expect(vista.dom.getElementById('barra-pendientes')?.textContent).toContain('Espresso');
});

// La activación nativa por teclado queda pendiente de Playwright.
test('CA-21: el destino se deriva de la columna aunque se manipule el botón', async () => {
  const vista = await abrirBarra();
  const cambio = diferidaBarra();
  vista.consultar.mockReturnValueOnce(cambio.promesa);
  const boton = buscarAvanceBarra(vista, '12');
  boton.dataset.destino = 'LISTO';
  boton.value = 'LISTO';
  boton.textContent = 'Marcar como listo';
  boton.click();
  expect(vista.consultar.mock.calls[1][1]).toEqual({ id: '12', estado: 'EN_PREPARACION' });
  expect(vista.dom.getElementById('barra-mensaje')?.textContent).toContain('#12');
  boton.dataset.destino = 'CANCELADO';
  boton.dispatchEvent(new Event('click'));
  expect(vista.consultar).toHaveBeenCalledTimes(2);
  cambio.resolver({ cambiarEstadoPedido: { id: '12', estado: 'EN_PREPARACION' } });
  await setImmediate();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
  expect(vista.consultar.mock.calls[2][0]).toContain('ConsultarBarra');
});

test('CA-21: un segundo clic durante el avance pendiente no duplica la mutación', async () => {
  const vista = await abrirBarra('BARISTA');
  const pendiente = diferidaBarra();
  vista.consultar.mockReturnValueOnce(pendiente.promesa);
  const boton = buscarAvanceBarra(vista, '12');
  boton.click();
  boton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  boton.dispatchEvent(new Event('click'));
  expect(vista.consultar).toHaveBeenCalledTimes(2);
  expect(vista.consultar.mock.calls[1][1]).toEqual({ id: '12', estado: 'EN_PREPARACION' });
  pendiente.resolver({ cambiarEstadoPedido: { id: '12', estado: 'EN_PREPARACION' } });
  await setImmediate();
});

test('CA-30: cargar, avanzar y abandonar la cola no escribe en localStorage ni sessionStorage', async () => {
  const escrituras = vi.fn();
  function almacenamientoVacio(): Storage {
    return new Proxy<Storage>({
      length: 0,
      getItem: () => null,
      key: () => null,
      setItem: escrituras,
      removeItem: vi.fn(),
      clear: vi.fn(),
    }, {
      set(_, clave, valor) {
        escrituras(clave, valor);
        return true;
      },
    });
  }
  const vista = await abrirBarra('BARISTA', datosBarra, {
    localStorage: almacenamientoVacio(),
    sessionStorage: almacenamientoVacio(),
  });
  vista.consultar.mockResolvedValueOnce({
    cambiarEstadoPedido: { id: '12', estado: 'EN_PREPARACION' },
  });
  buscarAvanceBarra(vista, '12').click();
  await setImmediate();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
  vista.abandonar();
  expect(escrituras).not.toHaveBeenCalled();
});

test('CA-17: conserva la hora de última lectura válida durante errores', async () => {
  const vista = await abrirBarra();

  const hora = vista.dom.getElementById(
    'barra-ultima-actualizacion'
  )!;

  const anterior = hora.textContent;

  expect(anterior).toMatch(/última actualización/i);

  vista.consultar.mockRejectedValueOnce(
    new Error('Fallo de conexión')
  );

  vista.dom.querySelector<HTMLButtonElement>(
    '#barra-actualizar'
  )!.click();

  await setImmediate();

  expect(hora.textContent).toBe(anterior);
});

test('CA-30: muestra literalmente el marcado de nombres de productos', async () => {
  const marcado = '<img src=x onerror="alert(1)">';

  const vista = await abrirBarra('MOZO', {
    pendientes: [{
      ...pedidoValido,
      items: [{
        cantidad: 2,
        producto: { nombre: marcado },
      }],
    }],
    enPreparacion: [],
  });

  const pendientes = vista.dom.getElementById(
    'barra-pendientes'
  )!;

  expect(pendientes.textContent).toContain(marcado);
  expect(pendientes.querySelector('img')).toBeNull();
});

function buscarAvanceBarra(
  vista: Awaited<ReturnType<typeof abrirBarra>>,
  id: string
) {
  const tarjeta = Array.from(
    vista.dom.querySelectorAll('#barra-cola article')
  ).find(articulo =>
    articulo.querySelector('h3')?.textContent
      ?.startsWith(`Pedido #${id} —`)
  );

  expect(tarjeta).toBeDefined();

  return tarjeta!.querySelector<HTMLButtonElement>('button')!;
}

function diferidaBarra() {
  let resolver!: (datos: unknown) => void;
  let rechazar!: (error: Error) => void;

  const promesa = new Promise<unknown>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });

  return { promesa, resolver, rechazar };
}

test('CA-16 y CA-21: impide operaciones simultáneas durante una mutación', async () => {
  const vista = await abrirBarra('BARISTA');
  const pendiente = diferidaBarra();

  vista.consultar.mockReturnValueOnce(pendiente.promesa);

  const primero = buscarAvanceBarra(vista, '12');
  const segundo = buscarAvanceBarra(vista, '2');

  const actualizar = vista.dom.querySelector<HTMLButtonElement>(
    '#barra-actualizar'
  )!;

  primero.click();

  expect(vista.consultar).toHaveBeenCalledTimes(2);
  expect(primero.disabled).toBe(true);
  expect(segundo.disabled).toBe(true);
  expect(actualizar.disabled).toBe(true);

  // Eludir la protección visual para comprobar el bloqueo lógico.
  primero.dispatchEvent(new Event('click'));
  segundo.dispatchEvent(new Event('click'));
  actualizar.dispatchEvent(new Event('click'));

  expect(vista.consultar).toHaveBeenCalledTimes(2);

  vista.consultar.mockResolvedValueOnce(datosBarra);

  pendiente.resolver({
    cambiarEstadoPedido: {
      id: '12',
      estado: 'EN_PREPARACION',
    },
  });

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(3);
});

test.each([
  ['12', 'EN_PREPARACION', 'Espresso'],
  ['15', 'LISTO', 'Filtrado'],
] as const)(
  'CA-20 y CA-22: conserva el cambio confirmado del pedido %s si falla la reconciliación',
  async (id, destino, producto) => {
    const vista = await abrirBarra('BARISTA');
    const reconciliacion = diferidaBarra();

    const hora = vista.dom.getElementById(
      'barra-ultima-actualizacion'
    )!;

    const horaAnterior = hora.textContent;

    vista.consultar
      .mockResolvedValueOnce({
        cambiarEstadoPedido: {
          id,
          estado: destino,
        },
      })
      .mockReturnValueOnce(reconciliacion.promesa);

    buscarAvanceBarra(vista, id).click();

    await setImmediate();

    expect(vista.consultar).toHaveBeenCalledTimes(3);

    const pendientes = vista.dom.getElementById(
      'barra-pendientes'
    )!;

    const preparacion = vista.dom.getElementById(
      'barra-preparacion'
    )!;

    expect(pendientes.textContent).not.toContain(producto);

    if (destino === 'EN_PREPARACION') {
      expect(preparacion.textContent).toContain(producto);
    } else {
      expect(preparacion.textContent).not.toContain(producto);
    }

    expect(hora.textContent).toBe(horaAnterior);

    const contenidoPendientes = pendientes.textContent;
    const contenidoPreparacion = preparacion.textContent;

    reconciliacion.rechazar(
      new Error('Error de conexión')
    );

    await setImmediate();

    expect(pendientes.textContent).toBe(contenidoPendientes);
    expect(preparacion.textContent).toBe(contenidoPreparacion);
    expect(hora.textContent).toBe(horaAnterior);

    const acciones = Array.from(
      vista.dom.querySelectorAll<HTMLButtonElement>(
        '.barra-avance'
      )
    );

    expect(acciones.every(boton => boton.disabled)).toBe(true);

    expect(vista.consultar).toHaveBeenCalledTimes(3);
  }
);

test.each(['BAD_USER_INPUT', 'NOT_FOUND'])(
  'CA-23: informa %s y reconcilia sin repetir la mutación',
  async codigo => {
    const vista = await abrirBarra('BARISTA');

    const error = Object.assign(
      new Error('No se pudo cambiar el estado del pedido.'),
      { extensions: { code: codigo } }
    );

    vista.consultar
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(datosBarra);

    buscarAvanceBarra(vista, '12').click();

    await setImmediate();

    expect(vista.consultar).toHaveBeenCalledTimes(3);

    expect(vista.consultar.mock.calls[2][0])
      .toContain('ConsultarBarra');

    expect(
      vista.dom.getElementById('barra-mensaje')?.textContent
    ).toContain(error.message);
  }
);

test.each(['consulta', 'mutacion'] as const)(
  'CA-24: detiene el reloj ante TOO_MANY_REQUESTS en %s',
  async operacion => {
    const vista = await abrirBarra('BARISTA');

    const error = Object.assign(
      new Error('Demasiadas solicitudes.'),
      { extensions: { code: 'TOO_MANY_REQUESTS' } }
    );

    const actualizar = vista.dom.querySelector<HTMLButtonElement>(
      '#barra-actualizar'
    )!;

    vista.consultar.mockRejectedValueOnce(error);

    if (operacion === 'consulta') {
      actualizar.click();
    } else {
      buscarAvanceBarra(vista, '12').click();
    }

    await setImmediate();

    expect(vista.cancelarTemporizador).toHaveBeenCalled();

    expect(vista.consultar).toHaveBeenCalledTimes(2);

    expect(
      vista.dom.getElementById('barra-mensaje')?.textContent
    ).toContain(error.message);

    expect(actualizar.disabled).toBe(false);

    const intervalos = vista.temporizador.mock.calls.length;

    vista.consultar.mockResolvedValueOnce(datosBarra);

    actualizar.click();

    await setImmediate();

    expect(vista.consultar).toHaveBeenCalledTimes(3);

    expect(vista.temporizador).toHaveBeenCalledTimes(
      intervalos + 1
    );
  }
);

test('CA-25: conserva la incertidumbre si el pedido desaparece y la resuelve al reaparecer', async () => {
  const vista = await abrirBarra('BARISTA');

  vista.consultar
    .mockRejectedValueOnce(new Error('Error de conexión'))
    .mockResolvedValueOnce({
      pendientes: datosBarra.pendientes.filter(
        pedido => pedido.id !== '12'
      ),
      enPreparacion: datosBarra.enPreparacion,
    });

  buscarAvanceBarra(vista, '12').click();

  await setImmediate();

  const mensaje = vista.dom.getElementById('barra-mensaje')!;

  expect(mensaje.textContent).toMatch(
    /no se pudo confirmar|no pudo confirmarse/i
  );

  expect(vista.consultar).toHaveBeenCalledTimes(3);

  vista.consultar.mockResolvedValueOnce(datosBarra);

  vista.dom.querySelector<HTMLButtonElement>(
    '#barra-actualizar'
  )!.click();

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(4);

  expect(buscarAvanceBarra(vista, '12').disabled).toBe(false);

  expect(mensaje.textContent).not.toMatch(
    /no se pudo confirmar|no pudo confirmarse/i
  );
});

function comprobarColaRetirada(
  vista: Awaited<ReturnType<typeof abrirBarra>>
) {
  expect(
    vista.dom.getElementById('barra-cola')?.hidden
  ).toBe(true);

  for (const id of [
    'barra-pendientes',
    'barra-preparacion',
    'barra-total-pendientes',
    'barra-total-preparacion',
    'barra-ultima-actualizacion',
    'barra-mensaje',
  ]) {
    expect(
      vista.dom.getElementById(id)?.textContent
    ).toBe('');
  }

  expect(
    vista.dom.querySelectorAll('.barra-avance')
  ).toHaveLength(0);

  expect(vista.cancelarTemporizador).toHaveBeenCalled();
}

test.each([
  ['anonima', 'expirada'],
  ['anonima', 'cierre'],
  ['verificando', 'consulta'],
  ['no-verificada', 'error'],
] as const)(
  'CA-27: retira información privada ante sesión %s por %s',
  async (estado, motivo) => {
    const vista = await abrirBarra('BARISTA');

    const accionAnterior = buscarAvanceBarra(vista, '12');

    vista.notificar({
      estado,
      motivo,
      identidad: null,
      generacion: 2,
      operacion: estado === 'verificando'
        ? 'verificar'
        : null,
    });

    comprobarColaRetirada(vista);

    accionAnterior.dispatchEvent(new Event('click'));

    expect(vista.consultar).toHaveBeenCalledTimes(1);
  }
);

test.each([
  ['CA-27', 'UNAUTHENTICATED', 'consulta'],
  ['CA-27', 'UNAUTHENTICATED', 'mutacion'],
  ['CA-28', 'FORBIDDEN', 'consulta'],
  ['CA-28', 'FORBIDDEN', 'mutacion'],
] as const)(
  '%s: comunica %s vigente durante una %s',
  async (_, codigo, operacion) => {
    const vista = await abrirBarra('BARISTA');

    const error = Object.assign(
      new Error('Acceso rechazado.'),
      { extensions: { code: codigo } }
    );

    vista.consultar.mockRejectedValueOnce(error);

    if (operacion === 'consulta') {
      vista.dom.querySelector<HTMLButtonElement>(
        '#barra-actualizar'
      )!.click();
    } else {
      buscarAvanceBarra(vista, '12').click();
    }

    await setImmediate();

    comprobarColaRetirada(vista);

    expect(vista.sesion.informarError)
      .toHaveBeenCalledTimes(1);

    expect(vista.sesion.informarError)
      .toHaveBeenCalledWith(1, error);

    expect(vista.sesion.cerrar).not.toHaveBeenCalled();

    expect(vista.consultar).toHaveBeenCalledTimes(2);
  }
);

test('CA-28: al pasar de BARISTA a MOZO conserva únicamente lectura autorizada', async () => {
  const vista = await abrirBarra('BARISTA');

  const accionAnterior = buscarAvanceBarra(vista, '12');

  vista.notificar({
    identidad: {
      id: '8',
      usuario: 'luna',
      nombre: 'Lucía',
      rol: 'MOZO',
    },
    generacion: 2,
  });

  await setImmediate();

  expect(vista.consultar).toHaveBeenCalledTimes(2);

  expect(
    vista.dom.getElementById('barra-cola')?.hidden
  ).toBe(false);

  expect(
    vista.dom.getElementById('barra-pendientes')?.textContent
  ).toContain('Espresso');

  expect(
    vista.dom.querySelectorAll('.barra-avance')
  ).toHaveLength(0);

  accionAnterior.dispatchEvent(new Event('click'));

  expect(vista.consultar).toHaveBeenCalledTimes(2);
});

test.each([
  ['consulta', 'exito'],
  ['consulta', 'UNAUTHENTICATED'],
  ['mutacion', 'exito'],
  ['mutacion', 'FORBIDDEN'],
] as const)(
  'CA-26 y CA-29: descarta %s antigua con resultado %s y recupera la última sesión',
  async (operacion, resultado) => {
    const vista = await abrirBarra('BARISTA');

    const antigua = diferidaBarra();
    const nueva = diferidaBarra();

    vista.consultar.mockReturnValueOnce(antigua.promesa);

    if (operacion === 'consulta') {
      vista.dom.querySelector<HTMLButtonElement>(
        '#barra-actualizar'
      )!.click();
    } else {
      buscarAvanceBarra(vista, '12').click();
    }

    expect(vista.consultar).toHaveBeenCalledTimes(2);

    vista.notificar({
      generacion: 2,
      identidad: {
        id: '9',
        usuario: 'sol',
        nombre: 'Sol',
        rol: 'MOZO',
      },
    });

    vista.notificar({
      generacion: 3,
      identidad: {
        id: '8',
        usuario: 'luna',
        nombre: 'Lucía',
        rol: 'BARISTA',
      },
    });

    // El transporte anterior sigue ocupado.
    expect(vista.consultar).toHaveBeenCalledTimes(2);

    expect(
      vista.dom.getElementById('barra-pendientes')?.textContent
    ).toBe('');

    vista.consultar.mockReturnValueOnce(nueva.promesa);

    if (resultado === 'exito') {
      antigua.resolver(
        operacion === 'consulta'
          ? datosBarra
          : {
              cambiarEstadoPedido: {
                id: '12',
                estado: 'EN_PREPARACION',
              },
            }
      );
    } else {
      antigua.rechazar(
        Object.assign(new Error('Rechazo antiguo'), {
          extensions: { code: resultado },
        })
      );
    }

    await setImmediate();

    // La lectura pendiente debe comenzar automáticamente.
    expect(vista.consultar).toHaveBeenCalledTimes(3);

    expect(vista.consultar.mock.calls[2][0])
      .toContain('ConsultarBarra');

    expect(vista.sesion.informarError)
      .not.toHaveBeenCalled();

    expect(
      vista.dom.getElementById('barra-pendientes')?.textContent
    ).toBe('');

    expect(
      vista.dom.getElementById('barra-mensaje')?.textContent
    ).toMatch(/actualizando/i);

    expect(
      vista.dom.querySelector<HTMLButtonElement>(
        '#barra-actualizar'
      )?.disabled
    ).toBe(true);

    nueva.resolver({
      pendientes: [
        {
          id: '99',
          estado: 'PENDIENTE',
          mesa: null,
          items: [
            {
              cantidad: 1,
              producto: { nombre: 'Pedido nuevo' },
            },
          ],
        },
      ],
      enPreparacion: [],
    });

    await setImmediate();

    expect(
      vista.dom.getElementById('barra-pendientes')?.textContent
    ).toContain('Pedido nuevo');

    expect(
      vista.dom.getElementById('barra-pendientes')?.textContent
    ).not.toContain('Espresso');

    expect(buscarAvanceBarra(vista, '99').disabled)
      .toBe(false);

    expect(vista.consultar).toHaveBeenCalledTimes(3);
  }
);

test.each(['abandono', 'expiracion'] as const)(
  'CA-29: no reinicia consultas ni temporizadores tras %s',
  async motivo => {
    const vista = await abrirBarra('BARISTA');

    const pendiente = diferidaBarra();

    vista.consultar.mockReturnValueOnce(pendiente.promesa);

    vista.dom.querySelector<HTMLButtonElement>(
      '#barra-actualizar'
    )!.click();

    if (motivo === 'abandono') {
      vista.abandonar();
    } else {
      vista.notificar({
        estado: 'anonima',
        identidad: null,
        generacion: 2,
        motivo: 'expirada',
      });
    }

    comprobarColaRetirada(vista);

    const intervalos = vista.temporizador.mock.calls.length;

    pendiente.rechazar(
      Object.assign(new Error('Error de sesión antiguo'), {
        extensions: { code: 'UNAUTHENTICATED' },
      })
    );

    await setImmediate();

    comprobarColaRetirada(vista);

    expect(vista.consultar).toHaveBeenCalledTimes(2);

    expect(vista.temporizador).toHaveBeenCalledTimes(
      intervalos
    );

    expect(vista.sesion.informarError)
      .not.toHaveBeenCalled();
  }
);

test('CA-27 y CA-29: descarta la finalización de una mutación tras perder permisos', async () => {
  const vista = await abrirBarra('BARISTA');
  const pendiente = diferidaBarra();
  vista.consultar.mockReturnValueOnce(pendiente.promesa);
  buscarAvanceBarra(vista, '12').click();
  vista.notificar({ generacion: 2, identidad: { id: '8', usuario: 'luna', nombre: 'Lucía', rol: 'CLIENTE' }, motivo: 'permiso-reducido' });
  comprobarColaRetirada(vista);
  const llamadas = vista.consultar.mock.calls.length;
  pendiente.resolver({ cambiarEstadoPedido: { id: '12', estado: 'EN_PREPARACION' } });
  await setImmediate();
  comprobarColaRetirada(vista);
  expect(vista.consultar).toHaveBeenCalledTimes(llamadas);
  expect(vista.sesion.informarError).not.toHaveBeenCalled();
});

test('CA-12: acepta pedidos con items vacios', async () => {
  const vista = await abrirBarra('BARISTA', {
    pendientes: [
      {
        ...datosBarra.pendientes[0],
        items: [],
      },
    ],
    enPreparacion: datosBarra.enPreparacion,
  });

  expect(
    vista.dom.getElementById('barra-pendientes')?.textContent
  ).toContain('Pedido #12');

  expect(buscarAvanceBarra(vista, '12').disabled).toBe(false);
});

test.each(['consulta', 'mutacion'] as const)(
  'CA-24: mantiene la pausa tras recuperacion manual fallida en %s',
  async operacion => {
    const vista = await abrirBarra('BARISTA');

    const actualizar = vista.dom.querySelector<HTMLButtonElement>(
      '#barra-actualizar'
    )!;

    vista.consultar.mockRejectedValueOnce(
      Object.assign(new Error('Demasiadas solicitudes.'), {
        extensions: { code: 'TOO_MANY_REQUESTS' },
      })
    );

    if (operacion === 'consulta') {
      actualizar.click();
    } else {
      buscarAvanceBarra(vista, '12').click();
    }

    await setImmediate();

    const intervalos = vista.temporizador.mock.calls.length;

    vista.consultar.mockRejectedValueOnce(
      new Error('Error de conexion')
    );

    actualizar.click();
    await setImmediate();

    expect(vista.consultar).toHaveBeenCalledTimes(3);
    expect(vista.temporizador).toHaveBeenCalledTimes(intervalos);
    expect(buscarAvanceBarra(vista, '12').disabled).toBe(true);
    expect(actualizar.disabled).toBe(false);

    vista.consultar.mockResolvedValueOnce(datosBarra);

    actualizar.click();
    await setImmediate();

    expect(vista.consultar).toHaveBeenCalledTimes(4);
    expect(vista.temporizador).toHaveBeenCalledTimes(intervalos + 1);
    expect(buscarAvanceBarra(vista, '12').disabled).toBe(false);
  }
);

test.each(['consulta', 'mutacion'] as const)(
  'CA-27 y CA-29: cierre confirmado durante %s pendiente',
  async operacion => {
    const vista = await abrirBarra('BARISTA');

    let completar!: (datos: unknown) => void;

    vista.consultar.mockImplementationOnce(
      () => new Promise(resolve => {
        completar = resolve;
      })
    );

    if (operacion === 'consulta') {
      vista.dom.querySelector<HTMLButtonElement>(
        '#barra-actualizar'
      )!.click();
    } else {
      buscarAvanceBarra(vista, '12').click();
    }

    vista.notificar({
      estado: 'anonima',
      identidad: null,
      generacion: 2,
      motivo: 'cierre',
      operacion: null,
    });

    expect(vista.dom.getElementById('barra-cola')?.hidden)
      .toBe(true);

    expect(vista.dom.getElementById('barra-pendientes')?.textContent)
      .toBe('');

    expect(vista.dom.getElementById('barra-preparacion')?.textContent)
      .toBe('');

    expect(vista.cancelarTemporizador).toHaveBeenCalled();

    const intervalos = vista.temporizador.mock.calls.length;
    const consultas = vista.consultar.mock.calls.length;

    completar(
      operacion === 'consulta'
        ? datosBarra
        : {
            cambiarEstadoPedido: {
              id: '12',
              estado: 'EN_PREPARACION',
            },
          }
    );

    await setImmediate();

    expect(vista.dom.getElementById('barra-cola')?.hidden)
      .toBe(true);

    expect(vista.dom.getElementById('barra-pendientes')?.textContent)
      .toBe('');

    expect(vista.dom.getElementById('barra-preparacion')?.textContent)
      .toBe('');

    expect(vista.temporizador).toHaveBeenCalledTimes(intervalos);
    expect(vista.consultar).toHaveBeenCalledTimes(consultas);
  }
);