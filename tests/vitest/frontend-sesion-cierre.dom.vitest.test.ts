// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

const cuenta = { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'ADMIN' };
type Aviso = { estado: string; identidad: typeof cuenta | null; generacion: number; mensaje?: string };
type Sesion = {
  suscribir(receptor: (aviso: Aviso) => void): () => void;
  verificar(): Promise<void>;
  iniciar(usuario: string, clave: string): Promise<void>;
  cerrar(): Promise<void>;
  informarError(origen: number, error: Error): void | Promise<void>;
};
const errorPublico = (code: string) => Object.assign(new Error('Solicitud rechazada.'), { extensions: { code } });
const privado = 'Persona del panel';
const borrador = 'Mi próxima reseña';

async function abrir(pagina: 'admin' | 'index', autenticada = true) {
  const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
  const dom = new DOMParser().parseFromString(leer(pagina + '.html'), 'text/html');
  const elemento = (id: string) => dom.getElementById(id)!;
  const visible = (id: string) => !elemento(id).closest('[hidden]');
  const cookie = vi.fn();
  Object.defineProperty(dom, 'cookie', { get: cookie, set: cookie });
  const carrito = JSON.stringify([{ id: 3, nombre: 'Cortado', cantidad: 2, precio: 500 }]);
  const almacenamiento = new Map([['origen.carrito', carrito]]);
  const localStorage = {
    getItem: (k: string) => almacenamiento.get(k) ?? null,
    setItem: (k: string, v: string) => almacenamiento.set(k, v),
    removeItem: (k: string) => almacenamiento.delete(k),
    clear: () => almacenamiento.clear(),
  };
  const consultar = vi.fn<(documento: string, variables?: unknown) => Promise<unknown>>()
    .mockResolvedValue({ yo: autenticada ? cuenta : null });
  const fetch = vi.fn<typeof globalThis.fetch>(async url => {
    if (String(url).startsWith('/api/auth/')) return Response.json({}, { status: 403 });
    if (pagina === 'index') return new Promise<Response>(() => {});
    return Response.json({
      usuarios: [{ id: 7, username: cuenta.usuario, nombre: privado, rol: 'admin' }],
      productos: [], pedidos: [],
    });
  });

  function cliente(...args: Parameters<typeof consultar>) {
    const operacion = getOperationAST(parse(args[0]));

    if (pagina === 'admin' && operacion?.operation === 'query') {
      if (operacion.name?.value === 'ConsultarResumenAdmin') {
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

      if (operacion.name?.value === 'ConsultarUsuariosAdmin') {
        return Promise.resolve({
          usuarios: [{
            id: '7',
            usuario: cuenta.usuario,
            nombre: privado,
            rol: 'ADMIN',
          }],
        });
      }
    }

    return consultar(...args);
  }

  const contexto = createContext({
    document: dom,
    location,
    localStorage,
    URLSearchParams,
    Headers,
    consultar: cliente,
    fetch,
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['sesion', pagina === 'admin' ? 'admin' : 'app']) {
    runInContext(leer('js/' + archivo + '.js'), contexto, { filename: archivo + '.js' });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  const sesion: Sesion = contexto.sesion;
  const avisos: Aviso[] = [];
  sesion.suscribir(aviso => avisos.push(aviso));
  const actual = () => avisos[avisos.length - 1];
  await setImmediate();
  expect(actual().estado).toBe(autenticada ? 'autenticada' : 'anonima');
  if (pagina === 'admin' && autenticada) {
    expect(visible('vista-panel')).toBe(true);

    dom.querySelector<HTMLButtonElement>(
      '[data-vista="usuarios"]'
    )!.click();

    await setImmediate();

    expect(
      elemento('tabla-usuarios').textContent
    ).toContain(privado);
  }
  const texto = () => elemento('resena-texto') as HTMLTextAreaElement;
  if (pagina === 'index') {
    texto().value = borrador;
    texto().dispatchEvent(new Event('input', { bubbles: true }));
    (elemento('pedido-cliente') as HTMLInputElement).value = 'Sol';
    elemento('pedido-feedback').textContent = 'Pedido recibido';
  }
  consultar.mockClear();
  fetch.mockClear();
  cookie.mockClear();
  const inicio = avisos.length;
  // Una consulta yo del flujo REST nunca debe consumir la respuesta de logout.
  function simularCierre(resultado: unknown) {
    consultar.mockImplementation(async documento => {
      if (!/mutation\s+CerrarSesion\b/.test(documento)) return { yo: cuenta };
      if (resultado instanceof Error) throw resultado;
      return resultado;
    });
  }
  async function salir() {
    if (pagina === 'admin') elemento('btn-logout').click();
    else {
      expect(sesion.cerrar, 'La API pública debe ofrecer cerrar()').toBeTypeOf('function');
      await sesion.cerrar();
    }
    await setImmediate();
  }
  function sinPanel() {
    expect(actual().identidad).toBeNull();
    expect(visible('vista-panel')).toBe(false);
    expect(dom.body.textContent).not.toContain(privado);
  }
  function publicoIntacto() {
    const filas = elemento('carrito').querySelectorAll('.cart-item');
    expect(filas).toHaveLength(1);
    expect(filas[0].querySelector('.cart-item-name')?.textContent).toBe('Cortado');
    expect(filas[0].querySelector('.qty-control span')?.textContent?.trim()).toBe('2');
    expect(JSON.parse(localStorage.getItem('origen.carrito')!)).toEqual(JSON.parse(carrito));
    expect((elemento('pedido-cliente') as HTMLInputElement).value).toBe('Sol');
    expect(elemento('pedido-feedback').textContent).toBe('Pedido recibido');
  }
  function borradorProtegido() {
    if (visible('resena-texto')) expect(texto().value).toBe('');
    const copia = dom.body.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('[hidden]').forEach(nodo => nodo.remove());
    expect(copia.textContent).not.toContain(borrador);
  }
  function sinExitoFalso() {
    const mensajes = avisos.slice(inicio).map(aviso => aviso.mensaje ?? '');
    const avisosVisibles = dom.querySelectorAll('[role="status"], [role="alert"], .form-feedback');
    for (const nodo of Array.from(avisosVisibles)) {
      if (!nodo.closest('[hidden]')) mensajes.push(nodo.textContent ?? '');
    }
    for (const mensaje of mensajes) {
      const texto = mensaje.replace(/\s+/g, ' ');
      expect(texto).not.toMatch(/sesión (?:fue |se ha |se )?(?:cerrada|iniciada|cerró|inició|cerrado|iniciado)/i);
      expect(texto).not.toMatch(/(?:cerraste|iniciaste|se cerró|se inició|se ha cerrado|se ha iniciado) (?:la |tu )?sesión/i);
      expect(texto).not.toMatch(/(?:cierre|inicio) (?:de sesión )?(?:exitoso|confirmado|correcto)|saliste correctamente/i);
    }
  }
  return { elemento, visible, cookie, consultar, fetch, sesion, actual, salir, simularCierre, sinPanel, texto, publicoIntacto,
    borradorProtegido, sinExitoFalso,
    cambios: () => avisos.slice(inicio) };
}

test('CA-19: salir desde el panel pide únicamente CerrarSesion sin REST ni cookies', async () => {
  const v = await abrir('admin');
  v.simularCierre({ logout: true });
  await v.salir();
  expect(v.consultar).toHaveBeenCalledTimes(1);
  const [documento] = v.consultar.mock.calls[0];
  expect(parse(documento, { noLocation: true })).toEqual(
    parse('mutation CerrarSesion { logout }', { noLocation: true }));
  expect(v.fetch).not.toHaveBeenCalled();
  expect(v.cookie).not.toHaveBeenCalled();
});

test('CA-20: logout true retira identidad, datos y controles privados y habilita login', async () => {
  const v = await abrir('admin');
  v.simularCierre({ logout: true });
  await v.salir();
  expect(v.actual().estado).toBe('anonima');
  v.sinPanel();
  expect(v.visible('vista-login')).toBe(true);
  expect(v.elemento('login-usuario').matches(':disabled')).toBe(false);
});

test('CA-20: la salida explícita borra el borrador y conserva carrito y pedido público', async () => {
  const v = await abrir('index');
  v.simularCierre({ logout: true });
  await v.salir();
  expect(v.actual().estado).toBe('anonima');
  expect(v.texto().value).toBe('');
  v.publicoIntacto();
});

for (const causa of ['UNAUTHENTICATED', 'yo nulo']) {
  async function expirar(v: Awaited<ReturnType<typeof abrir>>) {
    if (causa === 'yo nulo') {
      v.consultar.mockResolvedValueOnce({ yo: null });
      await v.sesion.verificar();
    } else {
      await v.sesion.informarError(v.actual().generacion, errorPublico(causa));
    }
    await setImmediate();
    expect(v.actual().estado).toBe('anonima');
    expect(v.consultar).toHaveBeenCalledTimes(causa === 'yo nulo' ? 1 : 0);
    expect(v.fetch).not.toHaveBeenCalled();
  }

  test('CA-21: ' + causa + ' invalida el panel y ofrece login sin reenvío', async () => {
    const v = await abrir('admin');
    await expirar(v);
    v.sinPanel();
    expect(v.visible('vista-login')).toBe(true);
  });

  test('CA-21: ' + causa + ' reserva el borrador para la misma cuenta', async () => {
    const v = await abrir('index');
    await expirar(v);
    v.borradorProtegido();
    v.publicoIntacto();
    v.consultar.mockResolvedValueOnce({ login: cuenta });
    await v.sesion.iniciar(cuenta.usuario, randomUUID());
    expect(v.actual().identidad).toEqual(cuenta);
    expect(v.visible('resena-texto')).toBe(true);
    expect(v.texto().value).toBe(borrador);
  });
}

for (const operacion of ['login', 'logout']) {
  const casos: [string, unknown][] = [
    ['fallo de red', new Error('No se pudo conectar con el servidor.')],
    ['error interno', errorPublico('INTERNAL_SERVER_ERROR')],
  ];
  if (operacion === 'login') casos.push(['login incompleto', { login: { id: cuenta.id } }]);
  else casos.push(['logout falso', { logout: false }], ['logout ausente', {}],
    ['logout nulo', { logout: null }], ['logout de tipo incorrecto', { logout: 'true' }]);

  test.each(casos)('CA-22: ' + operacion + ' ante %s protege el panel y permite verificar sin reenviar', async (_, resultado) => {
    const v = await abrir('admin', operacion === 'logout');
    if (operacion === 'logout') v.simularCierre(resultado);
    else if (resultado instanceof Error) v.consultar.mockRejectedValueOnce(resultado);
    else v.consultar.mockResolvedValueOnce(resultado);
    if (operacion === 'login') await v.sesion.iniciar(cuenta.usuario, randomUUID());
    else await v.salir();

    expect(v.consultar.mock.calls[0]?.[0]).toMatch(operacion === 'login'
      ? /mutation\s+IniciarSesion\b/ : /mutation\s+CerrarSesion\b/);
    expect(v.consultar).toHaveBeenCalledTimes(1);
    expect(v.actual().estado).toBe('no-verificada');
    v.sinPanel();
    if (operacion === 'logout') {
      expect(v.cambios().some(a => a.estado === 'anonima')).toBe(false);
    }
    expect(v.visible('estado-sesion')).toBe(true);
    const mensaje = v.elemento('estado-sesion').textContent?.trim();
    expect(mensaje).toBeTruthy();
    expect(mensaje).not.toMatch(/bienvenid/i);
    v.sinExitoFalso();
    expect(v.visible('reintentar-sesion')).toBe(true);
    v.consultar.mockResolvedValueOnce({ yo: cuenta });
    v.elemento('reintentar-sesion').click();
    await setImmediate();
    expect(v.consultar).toHaveBeenCalledTimes(2);
    expect(v.consultar.mock.calls[1][0]).toMatch(/query\s+ConsultarSesion\b/);
    expect(v.actual().identidad).toEqual(cuenta);
    expect(v.visible('vista-panel')).toBe(true);
    v.sinExitoFalso();
  });
}

for (const mismaCuenta of [true, false]) {
  test('CA-22: tras cierre incierto, yo ' + (mismaCuenta ? 'recupera el borrador' : 'nulo confirma su limpieza'), async () => {
    const v = await abrir('index');
    v.simularCierre(new Error('No se pudo conectar con el servidor.'));
    await v.salir();
    expect(v.actual().estado).toBe('no-verificada');
    v.borradorProtegido();
    v.sinExitoFalso();
    v.consultar.mockResolvedValueOnce({ yo: mismaCuenta ? cuenta : null });
    expect(v.visible('reintentar-sesion')).toBe(true);
    v.elemento('reintentar-sesion').click();
    await setImmediate();
    expect(v.consultar).toHaveBeenCalledTimes(2);
    expect(v.consultar.mock.calls[1][0]).toMatch(/query\s+ConsultarSesion\b/);
    expect(v.actual().estado).toBe(mismaCuenta ? 'autenticada' : 'anonima');
    if (mismaCuenta) expect(v.visible('resena-texto')).toBe(true);
    v.sinExitoFalso();
    expect(v.texto().value).toBe(mismaCuenta ? borrador : '');
    v.publicoIntacto();
  });
}

test('CA-20: reseñas elimina borrador y advertencia tras cierre incierto confirmado por yo nulo', async () => {
  const v = await abrir('index');

  const feedback = v.elemento('resena-feedback');
  const puntaje = v.elemento('resena-calificacion') as HTMLSelectElement;
  const formulario = v.elemento('form-resena');

  const boton = formulario.querySelector<HTMLButtonElement>(
    'button[type="submit"]'
  )!;

  const mensajeInicial = feedback.textContent;

  v.texto().value = 'Opinion privada pendiente';
  puntaje.value = '3';

  v.consultar.mockRejectedValueOnce(
    new Error('Fallo de red')
  );

  formulario.dispatchEvent(new Event('submit', {
    bubbles: true,
    cancelable: true,
  }));

  await setImmediate();

  expect(v.consultar.mock.calls[0][0])
    .toMatch(/mutation\s+PublicarResena\b/);

  const advertencia = feedback.textContent!;

  expect(advertencia.trim()).not.toBe('');
  expect(advertencia).not.toBe(mensajeInicial);
  expect(v.texto().value).toBe('Opinion privada pendiente');

  v.simularCierre(new Error('Fallo de red'));
  await v.salir();

  expect(v.actual().estado).toBe('no-verificada');
  expect(boton.disabled).toBe(true);
  expect(v.texto().value).toBe('');

  v.consultar.mockResolvedValueOnce({ yo: null });

  await v.sesion.verificar();
  await setImmediate();

  expect(v.actual().estado).toBe('anonima');
  expect(v.texto().value).toBe('');
  expect(puntaje.value).toBe('5');
  expect(feedback.textContent).not.toContain(advertencia);

  v.consultar.mockResolvedValueOnce({ login: cuenta });

  await v.sesion.iniciar(cuenta.usuario, randomUUID());
  await setImmediate();

  expect(v.actual().estado).toBe('autenticada');
  expect(v.texto().value).toBe('');
  expect(puntaje.value).toBe('5');
  expect(feedback.textContent).not.toContain(advertencia);
  expect(boton.disabled).toBe(false);

  expect(v.consultar.mock.calls.filter(([documento]) =>
    /mutation\s+PublicarResena\b/.test(documento)
  )).toHaveLength(1);

  v.publicoIntacto();
});
