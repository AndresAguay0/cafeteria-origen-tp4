// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

// Distribución propuesta en el punto 11 del diseño, pendiente de acuerdo del equipo.
const personalDeBarra = [['CA-14', 'MOZO'], ['CA-15', 'BARISTA']] as const;
const roles = [['CA-13', 'CLIENTE'], ...personalDeBarra, ['CA-16', 'ADMIN']] as const;
type Rol = typeof roles[number][1];
const cuenta = (rol: Rol) => ({ id: '8', usuario: 'luna', nombre: 'Lucía', rol });

type Aviso = {
  estado: string;
  identidad: ReturnType<typeof cuenta> | null;
  generacion: number;
};
type Sesion = {
  suscribir(receptor: (aviso: Aviso) => void): () => void;
  verificar(): Promise<void>;
  iniciar(usuario: string, contrasena: string): Promise<void>;
  informarError(generacion: number, error: Error): void | Promise<void>;
};

// Observar los controles de la página real sin deducir permisos del rol.
function accionesDePedidos(dom: Document) {
  const controles = Array.from(
    dom.querySelectorAll<HTMLElement>(
      'button, a, select, [role="button"]'
    )
  ).filter(nodo =>
    !nodo.closest(
      '[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]'
    ) &&
    !nodo.matches(':disabled')
  );

  const nombre = (nodo: HTMLElement) =>
    nodo.getAttribute('aria-label') ||
    nodo.textContent ||
    '';

  const consulta = controles.find(nodo =>
    nodo.matches('[data-vista="pedidos"]') ||
    /pedidos|cola de barra/i.test(nombre(nodo))
  );

  const cambio = controles.find(nodo =>
    nodo.matches('.sel-estado') ||
    nodo.matches(
      '#tabla-pedidos button[data-pedido][data-estado]'
    ) ||
    /cambiar estado|marcar .*listo|preparar pedido/i.test(
      nombre(nodo)
    )
  );

  return { consulta, cambio };
}

// El panel puede solicitar los datos por separado o agruparlos en GraphQL.
// Los marcadores permiten comprobar el resultado sin exigir URLs ni cantidades de llamadas.
const datosPanel = {
  usuarios: [{ id: '2', username: 'cuenta-panel', usuario: 'cuenta-panel', nombre: 'Persona del panel', rol: 'admin' }],
  productos: [{ id: '4', nombre: 'Café del panel', tipo: 'espresso', precio: 100 }],
  pedidos: [{ id: '5', cliente: 'Pedido del panel', estado: 'abierto', total: 100, creado_en: '2026-01-01' }],
  producto: { nombre: 'Más vendido del panel', unidades: 3 },
  masVendido: { nombre: 'Más vendido del panel', unidades: 3 },
};

const pedidosPanelGraphQL = datosPanel.pedidos.map(p => ({
  id: p.id,
  mesa: null,
  cliente: p.cliente,
  estado: 'PENDIENTE',
  total: p.total,
  creadoEn: p.creado_en,
}));

function preparar(pagina: 'admin' | 'index') {
  const leer = (ruta: string) => readFileSync(resolve('src/public', ruta), 'utf8');
  const dom = new DOMParser().parseFromString(leer(pagina + '.html'), 'text/html');
  const consultar = vi.fn<(query: string, variables?: object) => Promise<unknown>>();
  const fetch = vi.fn<typeof globalThis.fetch>(async (url, opciones) => {
    if (String(url) === '/api/comentarios' && (opciones?.method ?? 'GET') === 'GET') {
      return Response.json({ comentarios: [{ autor: 'Sol', texto: 'Reseña pública', calificacion: 5 }] });
    }
    return new Promise<Response>(() => {});
  });
  function cliente(...args: Parameters<typeof consultar>) {
    const operacion = getOperationAST(parse(args[0]));
    if (pagina === 'index' && operacion?.operation === 'query' && operacion.name?.value === 'ObtenerCatalogo') {
      return Promise.resolve({ productos: [] });
    }

    if (
      pagina === 'index' &&
      operacion?.operation === 'query' &&
      operacion.name?.value === 'ConsultarResenas'
    ) {
      return Promise.resolve({
        resenas: [
          {
            autor: 'Sol',
            texto: 'Reseña pública',
            puntaje: 5,
          },
        ],
      });
    }

    return consultar(...args);
  }
  const contexto = createContext({ document: dom, location, localStorage, URLSearchParams, consultar: cliente, fetch });
  runInContext('globalThis.window = globalThis', contexto);
  runInContext(leer('js/sesion.js'), contexto, { filename: 'sesion.js' });
  const sesion: Sesion = contexto.sesion;
  const avisos: Aviso[] = [];
  function iniciarPagina() {
    const archivo = pagina === 'admin' ? 'js/admin.js' : 'js/app.js';
    runInContext(leer(archivo), contexto, { filename: archivo });
    if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
    sesion.suscribir(aviso => avisos.push(aviso));
  }
  function resolverSesion(rol: Rol | null) {
    consultar.mockResolvedValueOnce({ yo: rol ? cuenta(rol) : null });
  }
  const actual = () => avisos[avisos.length - 1];
  const publicaciones = () => fetch.mock.calls.filter(([url, opciones]) =>
    String(url) === '/api/comentarios' && opciones?.method === 'POST');
  return { dom, consultar, fetch, sesion, avisos, iniciarPagina, resolverSesion, actual, publicaciones };
}

test.each(roles)('%s: %s solo accede al panel y sus cargas si es ADMIN', async (_, rol) => {
  const vista = preparar('admin');
  let confirmar!: (datos: unknown) => void;
  vista.consultar.mockReturnValueOnce(new Promise(resolve => { confirmar = resolve; }));
  vista.consultar.mockImplementation(async documento => {
    const nombre =
      getOperationAST(parse(documento))?.name?.value;

    switch (nombre) {
      case 'ConsultarResumenAdmin':
        return {
          facturacion: {
            facturado: 100,
            pedidos: 1,
          },
          masVendido: datosPanel.masVendido,
          cantidadVendidaPorTipo: [],
          pedidos: [{
            id: '5',
            mesa: null,
            cliente: 'Pedido del panel',
            estado: 'PENDIENTE',
            total: 100,
            creadoEn: '2026-01-01',
          }],
        };

      case 'ConsultarUsuariosAdmin':
        return {
          usuarios: datosPanel.usuarios.map(u => ({
            id: u.id,
            usuario: u.usuario,
            nombre: u.nombre,
            rol: 'ADMIN',
          })),
        };

      case 'ConsultarProductosAdmin':
        return {
          productos: datosPanel.productos.map(p => ({
            id: p.id,
            nombre: p.nombre,
            tipo: 'EXPRESO',
            variedad: null,
            precio: p.precio,
          })),
          variedades: [],
        };
      case 'ConsultarReportesAdmin':
        return {
          facturacion: {
            facturado: 100,
            pedidos: 1,
          },
          ticketPromedio: 100,
          masVendido: datosPanel.masVendido,
          cantidadVendidaPorTipo: [
            {
              tipo: 'EXPRESO',
              unidades: 3,
            },
          ],
        };
      case 'ConsultarPedidosAdmin':
        return {
          pedidos: pedidosPanelGraphQL,
        };
      default:
        throw new Error('Consulta inesperada.');
    }
  });
  vista.fetch.mockImplementation(async () => Response.json(datosPanel));
  vista.iniciarPagina();
  const panel = vista.dom.getElementById('vista-panel')!;
  await setImmediate();
  expect(panel.hidden).toBe(true);
  expect(vista.fetch).not.toHaveBeenCalled();
  expect(vista.consultar).toHaveBeenCalledTimes(1);
  confirmar({ yo: cuenta(rol) });
  await setImmediate();
  expect(vista.actual().identidad).toMatchObject({ rol });
  expect(panel.hidden).toBe(rol !== 'ADMIN');
  if (rol === 'ADMIN') {
    expect(
      vista.consultar.mock.calls.map(([documento]) =>
        getOperationAST(parse(documento))?.name?.value
      )
    ).toEqual([
      'ConsultarSesion',
      'ConsultarResumenAdmin',
    ]);

    expect(vista.fetch).not.toHaveBeenCalled();

    expect(
      panel.querySelector('#kpis')?.textContent
    ).toContain('Más vendido del panel');

    expect(
      panel.querySelector('#tabla-ultimos')?.textContent
    ).toContain('Pedido del panel');

    async function abrirPestana(
      nombre: string,
      selector: string,
      contenido: string
    ) {
      vista.dom.querySelector<HTMLButtonElement>(
        `[data-vista="${nombre}"]`
      )!.click();

      await vi.waitFor(() => {
        expect(
          panel.querySelector(selector)?.textContent
        ).toContain(contenido);
      });
    }

    await abrirPestana(
      'usuarios',
      '#tabla-usuarios',
      'Persona del panel'
    );

    await abrirPestana(
      'productos',
      '#tabla-productos',
      'Café del panel'
    );

    await abrirPestana(
      'pedidos',
      '#tabla-pedidos',
      'Pedido del panel'
    );

    await abrirPestana(
      'reportes',
      '#kpis-reportes',
      'Más vendido del panel'
    );
  } else {
    expect(vista.fetch).not.toHaveBeenCalled();
    expect(vista.consultar).toHaveBeenCalledTimes(1);
  }
});

// La consulta y el cambio de estado de estos roles se prueban en frontend-barra.
test.each(personalDeBarra)('%s: comunica la identidad de %s al ingresar y la retira sin cargar administración', async (_, rol) => {
  const vista = preparar('admin');
  vista.resolverSesion(null);
  vista.iniciarPagina();
  await setImmediate();
  const panel = vista.dom.getElementById('vista-panel')!;
  const encabezado = vista.dom.getElementById('admin-user')!;
  expect(vista.actual().estado).toBe('anonima');
  vista.consultar.mockResolvedValueOnce({ login: cuenta(rol) });
  await vista.sesion.iniciar('luna', randomUUID());
  await setImmediate();
  expect(vista.actual()).toMatchObject({ estado: 'autenticada', identidad: cuenta(rol) });
  expect(encabezado.textContent).toContain(cuenta(rol).nombre);
  expect(panel.hidden).toBe(true);
  expect(vista.fetch).not.toHaveBeenCalled();
  expect(vista.consultar).toHaveBeenCalledTimes(2);

  vista.resolverSesion(null);
  await vista.sesion.verificar();
  expect(vista.actual()).toMatchObject({ estado: 'anonima', identidad: null });
  expect(encabezado.textContent).not.toContain(cuenta(rol).nombre);
  expect(panel.hidden).toBe(true);
  expect(vista.fetch).not.toHaveBeenCalled();
  expect(vista.consultar).toHaveBeenCalledTimes(3);
});

test.each([
  ['CA-13', 'CLIENTE', false, false],
  ['CA-16', 'ADMIN', true, true],
] as const)('%s: controles de pedidos disponibles para %s al iniciar y perder la sesión', async (_, rol, consultarPedidos, cambiarEstado) => {
  const vista = preparar('admin');
  vista.resolverSesion(null);
  vista.fetch.mockImplementation(async () => Response.json(datosPanel));
  vista.iniciarPagina();
  await setImmediate();
  const sinAcceso = { consulta: undefined, cambio: undefined };
  expect(accionesDePedidos(vista.dom)).toEqual(sinAcceso);
  vista.consultar.mockResolvedValueOnce({ login: cuenta(rol) });
  if (consultarPedidos) {
    vista.consultar
      .mockResolvedValueOnce({
        facturacion: {
          facturado: 100,
          pedidos: 1,
        },
        masVendido: datosPanel.masVendido,
        cantidadVendidaPorTipo: [],
        pedidos: pedidosPanelGraphQL,
      })
      .mockResolvedValueOnce({
        pedidos: pedidosPanelGraphQL,
      });
  }
  await vista.sesion.iniciar('luna', randomUUID());
  await setImmediate();
  expect(vista.actual().identidad?.rol).toBe(rol);
  const { consulta } = accionesDePedidos(vista.dom);
  expect(Boolean(consulta), 'Acceso a la consulta de pedidos').toBe(consultarPedidos);
  consulta?.click();
  await setImmediate();
  expect(Boolean(accionesDePedidos(vista.dom).cambio), 'Acceso al cambio de estado').toBe(cambiarEstado);
  if (!consultarPedidos) expect(vista.fetch).not.toHaveBeenCalled();
  vista.resolverSesion(null);
  await vista.sesion.verificar();
  expect(vista.actual().identidad).toBeNull();
  expect(accionesDePedidos(vista.dom)).toEqual(sinAcceso);
});

test.each(roles)('CA-17: %s — %s conserva la lectura y el borrador al ingresar sin publicarlo', async (_, rol) => {
  const vista = preparar('index');
  vista.resolverSesion(null);
  vista.iniciarPagina();
  await setImmediate();
  const lista = vista.dom.getElementById('lista-resenas')!;
  const texto = vista.dom.querySelector<HTMLTextAreaElement>('#resena-texto')!;
  texto.value = 'Borrador sin publicar';
  expect(lista.textContent).toContain('Reseña pública');
  vista.consultar.mockResolvedValueOnce({ login: cuenta(rol) });
  await vista.sesion.iniciar('luna', randomUUID());
  await setImmediate();
  expect(vista.actual().identidad).toMatchObject({ rol });
  expect(texto.value).toBe('Borrador sin publicar');
  expect(texto.matches(':disabled, [readonly]')).toBe(false);
  expect(vista.publicaciones()).toHaveLength(0);
  expect(vista.consultar).toHaveBeenCalledTimes(2);
  expect(vista.actual().estado).toBe('autenticada');
  const acceso = vista.dom.querySelector<HTMLElement>('#resenas .acceso-sesion')!;
  expect(acceso.closest('[hidden]')).not.toBeNull();
  const publicacion = vista.dom.querySelector<HTMLButtonElement>('#form-resena button[type="submit"]')!;
  expect(publicacion.matches(':disabled') || !!publicacion.closest('[hidden]'),
    'La publicación REST sigue bloqueada tras el login').toBe(false);
  vista.resolverSesion(null);
  await vista.sesion.verificar();
  expect(vista.actual().estado).toBe('anonima');
  expect(vista.actual().identidad).toBeNull();
  expect(vista.dom.querySelector('#resenas .acceso-sesion')).not.toBeNull();
  expect(vista.dom.querySelector('#resenas .acceso-sesion')?.closest('[hidden]')).toBeNull();
  expect(lista.textContent).toContain('Reseña pública');
  expect(vista.publicaciones()).toHaveLength(0);
});

for (const rol of [null, 'CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'] as const) {
  test.each(['clic', 'Enter'])(`CA-17: ${rol ?? 'anónimo'} no publica por REST mediante %s`, async modo => {
    const vista = preparar('index');
    vista.resolverSesion(rol);
    vista.iniciarPagina();
    await setImmediate();
    const form = vista.dom.querySelector<HTMLFormElement>('#form-resena')!;
    const boton = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const texto = form.querySelector<HTMLTextAreaElement>('#resena-texto')!;
    texto.value = 'Borrador local';
    const autor = form.querySelector<HTMLInputElement>('#resena-autor');
    if (autor) autor.value = 'Autor ajeno';
    if (rol !== null) {
      vista.consultar.mockResolvedValueOnce({
        crearResena: { id: '15' },
      });
    }
    if (modo === 'clic') boton.click();
    else {
      // jsdom no convierte Enter en envío implícito. Ejercitar directamente ese submit.
      const envio = new Event('submit', { bubbles: true, cancelable: true });
      form.dispatchEvent(envio);
      expect(envio.defaultPrevented).toBe(true);
    }
    await setImmediate();
    if (rol === null) {
      expect(vista.consultar).toHaveBeenCalledTimes(1);
      expect(boton.disabled).toBe(true);
      expect(texto.value).toBe('Borrador local');
    } else {
      expect(vista.consultar).toHaveBeenCalledTimes(2);

      const [documento, variables] = vista.consultar.mock.calls[1];

      expect(
        getOperationAST(parse(documento))?.name?.value
      ).toBe('PublicarResena');

      expect(variables).toEqual({
        texto: 'Borrador local',
        puntaje: 5,
      });

      expect(boton.disabled).toBe(false);
      expect(texto.value).toBe('');
    }
    expect(texto.matches(':disabled, [readonly]')).toBe(false);
  });
}

test('CA-18: FORBIDDEN protege la vista, invalida la generación y verifica sin cerrar ni repetir', async () => {
  const vista = preparar('admin');
  vista.resolverSesion('ADMIN');
  vista.iniciarPagina();
  await setImmediate();
  const anterior = vista.actual();
  const panel = vista.dom.getElementById('vista-panel')!;
  expect(panel.hidden).toBe(false);
  vista.dom.getElementById('tabla-usuarios')!.textContent = 'Información privada';
  vista.fetch.mockClear();
  vista.consultar.mockClear();
  let confirmar!: (datos: unknown) => void;
  vista.consultar.mockReturnValueOnce(new Promise(resolve => { confirmar = resolve; }));
  const mensaje = 'Ya no tenés permiso para consultar usuarios.';
  const error = Object.assign(new Error(mensaje), { extensions: { code: 'FORBIDDEN' } });
  const inicio = vista.avisos.length;
  expect(vista.sesion.informarError).toBeTypeOf('function');
  const fin = vista.sesion.informarError(anterior.generacion, error);
  await setImmediate();
  expect(vista.actual().generacion).toBeGreaterThan(anterior.generacion);
  expect(vista.actual().identidad?.id).toBe(anterior.identidad?.id);
  expect(panel.hidden).toBe(true);
  expect(panel.textContent).not.toContain('Información privada');
  const copia = vista.dom.body.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('[hidden]').forEach(nodo => nodo.remove());
  expect(copia.textContent).toContain(mensaje);
  expect(vista.consultar).toHaveBeenCalledTimes(1);
  expect(vista.consultar.mock.calls[0][0]).toMatch(/\byo\b/);
  confirmar({ yo: cuenta('MOZO') });
  await fin;
  await setImmediate();
  expect(vista.actual().identidad).toMatchObject({ rol: 'MOZO' });
  expect(vista.avisos.slice(inicio).some(aviso => aviso.estado === 'anonima')).toBe(false);
  expect(panel.hidden).toBe(true);
  expect(vista.fetch).not.toHaveBeenCalled();
  expect(vista.consultar).toHaveBeenCalledTimes(1);
});
