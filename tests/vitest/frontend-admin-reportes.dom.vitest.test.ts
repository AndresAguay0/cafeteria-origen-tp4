// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import {
  buildSchema,
  getOperationAST,
  parse,
  validate,
  Kind,
} from 'graphql';
import { expect, test, vi } from 'vitest';

const leer = (ruta: string) =>
  readFileSync('src/public/' + ruta, 'utf8');

const esquema = buildSchema(
  readFileSync('src/graphql/schema.graphql', 'utf8')
);

const resumen = {
  facturacion: {
    facturado: 12500,
    pedidos: 2,
  },
  masVendido: {
    nombre: 'Espresso',
  },
  cantidadVendidaPorTipo: [
    { tipo: 'EXPRESO', unidades: 7 },
  ],
  pedidos: [
    {
      id: '12',
      mesa: { numero: 4 },
      cliente: 'Lucía',
      estado: 'PENDIENTE',
      total: 7500,
      creadoEn: '2026-12-19T12:00:00Z',
    },
    {
      id: '10',
      mesa: null,
      cliente: 'Sol',
      estado: 'LISTO',
      total: 5000,
      creadoEn: '2026-12-19T11:00:00Z',
    },
  ],
};

const reportes = {
  facturacion: {
    facturado: 12500,
    pedidos: 2,
  },
  ticketPromedio: 6250,
  masVendido: {
    nombre: 'Espresso',
    unidades: 7,
  },
  cantidadVendidaPorTipo: [
    { tipo: 'EXPRESO', unidades: 7 },
  ],
};

const ventas = {
  reportePorOrigen: [
    {
      variedad: 'Brasil',
      producto: 'Cortado',
      unidades: 3,
      facturado: 4500,
    },
  ],
};

const moneda = (valor: number) =>
  valor.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
  });

async function abrirPanel(
  resumenInicial: unknown = resumen,
  reporteInicial: unknown = reportes
) {
  const dom = new DOMParser().parseFromString(
    leer('admin.html'),
    'text/html'
  );

  const consultar = vi.fn<
    (
      documento: string,
      variables?: Record<string, unknown>
    ) => Promise<unknown>
  >().mockImplementation(async documento => {
    const nombre =
      getOperationAST(parse(documento))?.name?.value;

    switch (nombre) {
      case 'ConsultarResumenAdmin':
        return resumenInicial;

      case 'ConsultarReportesAdmin':
        return reporteInicial;

      case 'ConsultarVentasPorOrigen':
        return ventas;

      default:
        throw new Error('Operación inesperada.');
    }
  });

  const fetch = vi.fn<typeof globalThis.fetch>(
    () => new Promise<Response>(() => {})
  );

  const aviso = {
    estado: 'autenticada',
    identidad: {
      id: '7',
      usuario: 'luna',
      nombre: 'Lucía',
      rol: 'ADMIN',
    },
    generacion: 1,
    motivo: 'consulta',
    mensaje: '',
    operacion: null,
  };

  const sesion = {
    suscribir: vi.fn(
      (receptor: (notificacion: typeof aviso) => void) => {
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

  async function abrirReportes() {
    elemento<HTMLButtonElement>(
      '[data-vista="reportes"]'
    ).click();

    await setImmediate();
  }

  function periodo(desde: string, hasta: string) {
    elemento<HTMLInputElement>(
      '#reporte-desde'
    ).value = desde;

    elemento<HTMLInputElement>(
      '#reporte-hasta'
    ).value = hasta;
  }

  async function actualizar() {
    elemento<HTMLButtonElement>(
      '#btn-refrescar'
    ).click();

    await setImmediate();
  }

  async function consultarOrigen(origen: string) {
    elemento<HTMLInputElement>(
      '#reporte-variedad'
    ).value = origen;

    elemento<HTMLButtonElement>(
      '#btn-reporte-variedad'
    ).click();

    await setImmediate();
  }

  function llamadas(nombre: string) {
    return consultar.mock.calls.filter(([documento]) =>
      getOperationAST(parse(documento))
        ?.name?.value === nombre
    );
  }

  return {
    dom,
    consultar,
    fetch,
    elemento,
    abrirReportes,
    periodo,
    actualizar,
    consultarOrigen,
    llamadas,
  };
}

test('CA-5: presenta las métricas y los últimos pedidos', async () => {
  const vista = await abrirPanel();

  const llamadas = vista.llamadas(
    'ConsultarResumenAdmin'
  );

  expect(llamadas).toHaveLength(1);

  expect(llamadas[0][1]).toEqual({ limit: 5 });

  expect(
    validate(esquema, parse(llamadas[0][0]))
  ).toEqual([]);

  const metricas = vista.elemento('#kpis');
  const pedidos = vista.elemento('#tabla-ultimos');

  expect(metricas.textContent).toContain(moneda(12500));
  expect(metricas.textContent).toContain('Espresso');
  expect(metricas.textContent).toMatch(/EXPRESO.*7/i);

  expect(
    pedidos.querySelectorAll('tbody tr')
  ).toHaveLength(2);

  expect(pedidos.textContent).toContain('Lucía');
  expect(pedidos.textContent).toContain('Sol');
  expect(pedidos.textContent).toContain('Retiro por barra');
  expect(pedidos.textContent).toContain('4');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-6: consulta las cuatro métricas con el mismo período', async () => {
  const vista = await abrirPanel();

  await vista.abrirReportes();

  vista.periodo('2026-12-01', '2026-12-19');

  await vista.actualizar();

  const llamada = vista.llamadas(
    'ConsultarReportesAdmin'
  ).at(-1)!;

  expect(llamada).toBeDefined();

  expect(llamada[1]).toEqual({
    desde: '2026-12-01',
    hasta: '2026-12-19',
  });

  const ast = parse(llamada[0]);

  expect(validate(esquema, ast)).toEqual([]);

  const operacion = getOperationAST(ast);

  const campos =
    operacion?.selectionSet.selections ?? [];

  const nombres = campos.map(campo =>
    campo.kind === Kind.FIELD
      ? campo.name.value
      : ''
  );

  expect(nombres.sort()).toEqual([
    'cantidadVendidaPorTipo',
    'facturacion',
    'masVendido',
    'ticketPromedio',
  ]);

  for (const campo of campos) {
    if (campo.kind !== Kind.FIELD) {
      throw new Error('Se esperaba un campo.');
    }

    expect(campo.arguments).toHaveLength(2);

    for (const nombre of ['desde', 'hasta']) {
      expect(campo.arguments).toContainEqual(
        expect.objectContaining({
          name: { kind: Kind.NAME, value: nombre, loc: expect.anything() },
          value: expect.objectContaining({
            kind: Kind.VARIABLE,
            name: expect.objectContaining({
              value: nombre,
            }),
          }),
        })
      );
    }
  }

  const metricas =
    vista.elemento('#kpis-reportes');

  expect(metricas.textContent).toContain(moneda(12500));
  expect(metricas.textContent).toContain(moneda(6250));
  expect(metricas.textContent).toContain('Espresso');

  expect(vista.fetch).not.toHaveBeenCalled();
});

test('CA-7: consulta ventas por origen y período mediante variables', async () => {
  const vista = await abrirPanel();

  await vista.abrirReportes();

  vista.periodo('2026-12-01', '2026-12-19');

  await vista.consultarOrigen('Brasil');

  const llamadas = vista.llamadas(
    'ConsultarVentasPorOrigen'
  );

  expect(llamadas).toHaveLength(1);

  expect(llamadas[0][1]).toEqual({
    origen: 'Brasil',
    desde: '2026-12-01',
    hasta: '2026-12-19',
  });

  expect(
    validate(esquema, parse(llamadas[0][0]))
  ).toEqual([]);

  const tabla = vista.elemento('#tabla-ventas');

  expect(tabla.textContent).toContain('Brasil');
  expect(tabla.textContent).toContain('Cortado');
  expect(tabla.textContent).toContain('3');
  expect(tabla.textContent).toContain(moneda(4500));

  expect(vista.fetch).not.toHaveBeenCalled();
});

test.each([
  ['', '', {}],
  ['2026-12-01', '', { desde: '2026-12-01' }],
  ['', '2026-12-19', { hasta: '2026-12-19' }],
  [
    '2026-12-19',
    '2026-12-19',
    {
      desde: '2026-12-19',
      hasta: '2026-12-19',
    },
  ],
])(
  'CA-8: admite un período válido desde %s hasta %s',
  async (desde, hasta, variables) => {
    const vista = await abrirPanel();

    await vista.abrirReportes();

    vista.periodo(desde, hasta);

    await vista.actualizar();

    expect(
      vista.llamadas('ConsultarReportesAdmin').at(-1)?.[1]
    ).toEqual(variables);
  }
);

test('CA-8: rechaza intervalos invertidos en ambos reportes', async () => {
  const vista = await abrirPanel();

  await vista.abrirReportes();

  vista.periodo('2026-12-20', '2026-12-01');

  const anteriores = vista.consultar.mock.calls.length;

  await vista.actualizar();
  await vista.consultarOrigen('Brasil');

  expect(vista.consultar).toHaveBeenCalledTimes(
    anteriores
  );

  expect(
    vista.elemento('[data-panel="reportes"]').textContent
  ).toMatch(/fecha|período|intervalo/i);
});

test('CA-8: rechaza una fecha inválida aunque se eluda el control HTML', async () => {
  const vista = await abrirPanel();

  await vista.abrirReportes();

  const desde = vista.elemento<HTMLInputElement>(
    '#reporte-desde'
  );

  Object.defineProperty(desde, 'value', {
    configurable: true,
    value: '2026-02-30',
  });

  const anteriores = vista.consultar.mock.calls.length;

  await vista.actualizar();

  expect(vista.consultar).toHaveBeenCalledTimes(
    anteriores
  );
});

test('CA-9: conserva los ceros y representa ausencia de ventas', async () => {
  const vista = await abrirPanel(
    {
      facturacion: {
        facturado: 0,
        pedidos: 0,
      },
      masVendido: null,
      cantidadVendidaPorTipo: [],
      pedidos: [],
    },
    {
      facturacion: {
        facturado: 0,
        pedidos: 0,
      },
      ticketPromedio: 0,
      masVendido: null,
      cantidadVendidaPorTipo: [],
    }
  );

  expect(
    vista.elemento('#kpis').textContent
  ).toContain(moneda(0));

  expect(
    vista.elemento('#tabla-ultimos').textContent
  ).toMatch(/no hay pedidos/i);

  await vista.abrirReportes();

  const texto =
    vista.elemento('#kpis-reportes').textContent;

  expect(texto).toContain(moneda(0));
  expect(texto).toMatch(/sin ventas|no hay ventas|—/i);

  vista.consultar.mockResolvedValueOnce({
    reportePorOrigen: [],
  });

  await vista.consultarOrigen('');

  expect(
    vista.elemento('#tabla-ventas').textContent
  ).toMatch(/sin ventas|no hay ventas/i);
});

test('CA-10: conserva el reporte anterior y su período si falla la nueva consulta', async () => {
  const vista = await abrirPanel();

  await vista.abrirReportes();

  vista.periodo('2026-12-01', '2026-12-10');

  await vista.actualizar();

  const anterior =
    vista.elemento('#kpis-reportes').textContent;

  vista.periodo('2026-12-11', '2026-12-19');

  vista.consultar.mockRejectedValueOnce(
    new Error('Error de red')
  );

  await vista.actualizar();

  expect(
    vista.elemento('#kpis-reportes').textContent
  ).toBe(anterior);

  const filtros =
    vista.elemento('#reportes-periodo').textContent;

  expect(filtros).toContain('2026-12-01');
  expect(filtros).toContain('2026-12-10');
  expect(filtros).not.toContain('2026-12-11');

  expect(
    vista.elemento('[data-panel="reportes"]').textContent
  ).toMatch(/no se pudieron|no se pudo|error/i);
});

test('CA-10: descarta un reporte anterior que finaliza fuera de orden', async () => {
  const vista = await abrirPanel();

  await vista.abrirReportes();

  let entregar!: (valor: unknown) => void;

  const pendiente = new Promise<unknown>(resolve => {
    entregar = resolve;
  });

  vista.consultar.mockReturnValueOnce(pendiente);

  vista.periodo('2026-12-01', '2026-12-10');

  await vista.actualizar();

  vista.consultar.mockResolvedValueOnce({
    ...reportes,
    facturacion: {
      facturado: 99000,
      pedidos: 9,
    },
  });

  vista.periodo('2026-12-11', '2026-12-19');

  await vista.actualizar();

  entregar(reportes);

  await setImmediate();

  expect(
    vista.elemento('#kpis-reportes').textContent
  ).toContain(moneda(99000));

  const filtros =
    vista.elemento('#reportes-periodo').textContent;

  expect(filtros).toContain('2026-12-11');
  expect(filtros).toContain('2026-12-19');
});