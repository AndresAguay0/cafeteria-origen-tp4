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

async function abrirBarra(
  rol = 'BARISTA',
  respuesta: unknown = datosBarra
) {
  const dom = new DOMParser().parseFromString(
    leer('barra.html'),
    'text/html'
  );

  const consultar = vi.fn<
    (documento: string, variables?: object) => Promise<unknown>
  >().mockResolvedValue(respuesta);

  const aviso = {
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
    document: dom,
    sesion,
    consultar,
    setInterval: temporizador,
    clearInterval: cancelarTemporizador,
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