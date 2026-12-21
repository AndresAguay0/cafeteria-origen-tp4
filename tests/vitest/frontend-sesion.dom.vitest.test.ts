// @vitest-environment jsdom

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse, print, visit } from 'graphql';
import { expect, test, vi } from 'vitest';

type Identidad = { id: string; usuario: string; nombre: string | null; rol: string };
type Aviso = Readonly<{ estado: string; identidad: Identidad | null; generacion: number; mensaje?: string }>;
type Sesion = {
  suscribir(receptor: (aviso: Aviso) => void): () => void;
  verificar(): Promise<void>;
};

const admin = { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'ADMIN' };
const ruta = (nombre: string) => resolve('src/public', nombre);
const leer = (nombre: string) => readFileSync(ruta(nombre), 'utf8');

function preparar(pagina: 'index' | 'admin' = 'admin') {
  const dom = new DOMParser().parseFromString(leer(pagina + '.html'), 'text/html');
  const consultar = vi.fn<(operacion: string, variables?: object) => Promise<unknown>>();
  // Las cargas REST quedan pendientes, sin tráfico ni datos reales.
  const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise<Response>(() => { }));
  function cliente(...args: Parameters<typeof consultar>) {
    const operacion = getOperationAST(parse(args[0]));

    if (
      pagina === 'admin' &&
      operacion?.operation === 'query' &&
      operacion.name?.value === 'ConsultarResumenAdmin'
    ) {
      return Promise.resolve({
        facturacion: {
          facturado: 0,
          pedidos: 0,
        },
        masVendido: null,
        cantidadVendidaPorTipo: [],
        pedidos: [],
      });
    }

    if (
      pagina === 'index' &&
      operacion?.operation === 'query' &&
      operacion.name?.value === 'ObtenerCatalogo'
    ) {
      return Promise.resolve({ productos: [] });
    }

    if (
      pagina === 'index' &&
      operacion?.operation === 'query' &&
      operacion.name?.value === 'ConsultarResenas'
    ) {
      return Promise.resolve({ resenas: [] });
    }

    return consultar(...args);
  }
  const contexto = createContext({ document: dom, consultar: cliente, fetch, localStorage, location, URLSearchParams });
  runInContext('globalThis.window = globalThis', contexto);

  function cargar(pantalla = false) {
    const archivo = 'js/sesion.js';
    if (existsSync(ruta(archivo))) runInContext(leer(archivo), contexto, { filename: archivo });
    const sesion: Sesion | undefined = contexto.sesion;
    expect(sesion, 'sesion.js debe publicar globalThis.sesion').toBeDefined();
    if (!sesion) throw new Error('Falta globalThis.sesion');
    if (pantalla) {
      const consumidor = pagina === 'admin' ? 'js/admin.js' : 'js/app.js';
      const scripts = Array.from(dom.scripts, s => s.getAttribute('src') ?? '');
      const orden = ['js/graphql.js', archivo, consumidor].map(r => scripts.findIndex(s => s.endsWith(r)));
      expect(orden[0]).toBeGreaterThanOrEqual(0);
      expect(orden[1]).toBeGreaterThan(orden[0]);
      expect(orden[2]).toBeGreaterThan(orden[1]);
      runInContext(leer(consumidor), contexto, { filename: consumidor });
      if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
      // La pantalla debe iniciar la recuperación antes de agregar el observador de prueba.
      expect(consultar).toHaveBeenCalledTimes(1);
      expect(getOperationAST(parse(consultar.mock.calls[0][0]))?.name?.value).toBe('ConsultarSesion');
      expect(fetch.mock.calls.some(([url]) => String(url).includes('/api/auth/'))).toBe(false);
    }
    return sesion;
  }

  function elemento(selector: string) {
    const nodo = dom.querySelector<HTMLElement>(selector);
    if (!nodo) throw new Error('Falta el elemento ' + selector);
    return nodo;
  }
  return { cargar, consultar, fetch, elemento };
}

function observar(sesion: Sesion) {
  const avisos: Aviso[] = [];
  const cancelar = sesion.suscribir(aviso => avisos.push(aviso));
  expect(avisos.length).toBeGreaterThan(0);
  const actual = () => avisos[avisos.length - 1];
  const estado = () => actual().estado.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  return { avisos, cancelar, actual, estado };
}

test('CA-1: comparte ConsultarSesion, notifica la generación y respeta la cancelación', async () => {
  const { cargar, consultar, fetch } = preparar();
  let resolver!: (valor: unknown) => void;
  consultar.mockReturnValueOnce(new Promise(resolve => { resolver = resolve; }));
  const sesion = cargar();
  expect(consultar).not.toHaveBeenCalled();
  const a = observar(sesion);
  const b = observar(sesion);
  const c = observar(sesion);
  expect(a.estado()).toBe('verificando');
  expect(b.actual()).toEqual(a.actual());
  expect(c.actual()).toEqual(a.actual());
  const cantidad = c.avisos.length;
  c.cancelar();
  const fin = sesion.verificar();
  resolver({ yo: admin });
  await fin;
  expect(consultar).toHaveBeenCalledTimes(1);
  const [operacion] = consultar.mock.calls[0];
  const documento = visit(parse(operacion), {
    SelectionSet(nodo) {
      const selections = [...nodo.selections].sort((x, y) => print(x).localeCompare(print(y)));
      return { ...nodo, selections };
    },
  });
  expect(print(documento)).toBe(print(parse('query ConsultarSesion { yo { id nombre rol usuario } }')));
  expect(fetch).not.toHaveBeenCalled();
  expect(a.estado()).toBe('autenticada');
  expect(b.actual()).toEqual(a.actual());
  expect(c.avisos).toHaveLength(cantidad);
  for (const aviso of [...a.avisos, ...b.avisos]) expect(aviso.generacion).toEqual(expect.any(Number));
});

test('CA-2: yo nulo ofrece iniciar sesión sin mensaje de error', async () => {
  const { cargar, consultar, elemento } = preparar();
  consultar.mockResolvedValue({ yo: null });
  const vista = observar(cargar(true));
  await vi.waitFor(() => expect(vista.estado()).toBe('anonima'));
  expect(vista.actual().identidad).toBeNull();
  expect(elemento('#vista-login').hidden).toBe(false);
  expect(elemento('#login-feedback').textContent?.trim()).toBe('');
  expect(elemento('#vista-panel').hidden).toBe(true);
  expect(elemento('#form-login button').matches(':disabled')).toBe(false);
});

test.each(['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'])('CA-3: recupera la identidad de %s', async rol => {
  const { cargar, consultar } = preparar();
  const yo = { ...admin, rol };
  consultar.mockResolvedValue({ yo });
  const vista = observar(cargar());
  await vi.waitFor(() => expect(vista.estado()).toBe('autenticada'));
  expect(vista.actual().identidad).toMatchObject(yo);
  expect(consultar).toHaveBeenCalledTimes(1);
});

test('CA-3: presenta la identidad recuperada y habilita el panel sin pedir credenciales', async () => {
  const { cargar, consultar, elemento } = preparar();
  consultar.mockResolvedValue({ yo: admin });
  cargar(true);
  await vi.waitFor(() => expect(elemento('#vista-panel').hidden).toBe(false));
  expect(elemento('#vista-login').hidden).toBe(true);
  expect(elemento('#admin-user').textContent).toContain(admin.nombre);
  expect(elemento('#btn-refrescar').matches(':disabled')).toBe(false);
});

test.each([null, '', '   '])('CA-4: muestra usuario cuando nombre es %j', async nombre => {
  const { cargar, consultar, elemento } = preparar();
  consultar.mockResolvedValue({ yo: { ...admin, nombre } });
  cargar(true);
  await vi.waitFor(() => expect(elemento('#admin-user').textContent).toContain(admin.usuario));
  for (const selector of ['#admin-user', '#panel-bienvenida']) {
    expect(elemento(selector).textContent).not.toMatch(/null|undefined/);
  }
});

const invalidas: [string, unknown][] = [
  ['yo ausente', {}],
  ['yo no es un objeto', { yo: false }],
];
for (const campo of Object.keys(admin)) {
  const yo: Record<string, unknown> = { ...admin };
  delete yo[campo];
  invalidas.push([campo + ' ausente', { yo }]);
}
for (const campo of ['id', 'usuario']) {
  for (const valor of ['', '   ', 7, null]) {
    invalidas.push([campo + ' igual a ' + JSON.stringify(valor), { yo: { ...admin, [campo]: valor } }]);
  }
}
invalidas.push(
  ['nombre numérico', { yo: { ...admin, nombre: 7 } }],
  ['rol no textual', { yo: { ...admin, rol: ['ADMIN'] } }],
  ['rol desconocido', { yo: { ...admin, rol: 'OTRO' } }],
  ['rol en minúsculas', { yo: { ...admin, rol: 'admin' } }],
);

test.each(invalidas)('CA-5: protege la vista y permite verificar ante %s', async (_, respuesta) => {
  const { cargar, consultar } = preparar();
  consultar.mockResolvedValueOnce(respuesta).mockResolvedValueOnce({ yo: admin });
  const sesion = cargar();
  const vista = observar(sesion);
  await vi.waitFor(() => expect(vista.estado()).toBe('noverificada'));
  expect(vista.actual().identidad).toBeNull();
  expect(vista.actual().mensaje ?? '').not.toMatch(/sesión cerrada|cerraste sesión/i);
  await sesion.verificar();
  expect(vista.estado()).toBe('autenticada');
  expect(consultar).toHaveBeenCalledTimes(2);
});

test.each(['rechazo', 'identidad inválida'])('CA-5: protege el panel al verificar y retira datos tras %s', async fallo => {
  const { cargar, consultar, elemento } = preparar();
  consultar.mockResolvedValueOnce({ yo: admin });
  const sesion = cargar(true);
  const vista = observar(sesion);
  await vi.waitFor(() => expect(vista.estado()).toBe('autenticada'));
  const generacion = vista.actual().generacion;
  expect(elemento('#vista-panel').hidden).toBe(false);
  elemento('#tabla-usuarios').textContent = 'dato privado anterior';
  if (fallo === 'rechazo') consultar.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor.'));
  else consultar.mockResolvedValueOnce({ yo: { ...admin, rol: 'OTRO' } });
  const fin = sesion.verificar();
  expect(vista.estado()).toBe('verificando');
  expect(elemento('#vista-panel').hidden).toBe(true);
  await fin;
  expect(vista.estado()).toBe('noverificada');
  expect(vista.actual().identidad).toBeNull();
  expect(vista.actual().generacion).toBeGreaterThan(generacion);
  expect(elemento('#vista-panel').hidden).toBe(true);
  expect(elemento('body').textContent).not.toContain('dato privado anterior');
  expect(elemento('body').textContent).not.toContain(admin.nombre);
  expect(elemento('body').textContent).not.toMatch(/sesión cerrada|cerraste sesión/i);
  const reintento = Array.from(elemento('body').querySelectorAll<HTMLElement>('button, a, [role="button"]'))
    .find(control => !control.closest('[hidden]') && !control.matches(':disabled') &&
      /verificar|comprobar|reintentar|volver a intentar|consultar sesión/i.test(
        control.getAttribute('aria-label') || control.textContent || ''
      ));
  expect(reintento).toBeDefined();
  consultar.mockResolvedValueOnce({ yo: admin });
  reintento?.click();
  await vi.waitFor(() => expect(vista.estado()).toBe('autenticada'));
  expect(consultar).toHaveBeenCalledTimes(3);
});

test.each(['CA-2', 'CA-5'])('%s: los filtros públicos funcionan durante y después de verificar', async ca => {
  const { cargar, consultar, elemento } = preparar('index');
  if (ca === 'CA-2') consultar.mockResolvedValue({ yo: null });
  else consultar.mockRejectedValue(new Error('No se pudo conectar con el servidor.'));
  const vista = observar(cargar(true));
  const filtrar = (tipo: string) => {
    const boton = elemento(`.chip[data-tipo="${tipo}"]`);
    boton.click();
    expect(boton.classList.contains('is-active')).toBe(true);
  };
  filtrar('espresso');
  await vi.waitFor(() => expect(vista.estado()).toBe(ca === 'CA-2' ? 'anonima' : 'noverificada'));
  filtrar('filtrado');
});
