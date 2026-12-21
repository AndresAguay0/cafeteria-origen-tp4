// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse, print, visit } from 'graphql';
import { expect, test, vi } from 'vitest';

type Pagina = 'index' | 'admin';
type Consultar = (documento: string, variables?: Record<string, unknown>) => Promise<unknown>;
type Aviso = { estado: string; identidad: unknown };
type Sesion = { suscribir(receptor: (aviso: Aviso) => void): () => void };

const leer = (ruta: string) => readFileSync(resolve('src/public', ruta), 'utf8');
const documento = (pagina: Pagina) =>
  new DOMParser().parseFromString(leer(pagina + '.html'), 'text/html');

function textoVisible(dom: Document) {
  const copia = dom.body.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('[hidden], script, style').forEach(nodo => nodo.remove());
  return copia.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}
const identidad = { id: '8', usuario: 'cuenta-confirmada', nombre: 'Julieta', rol: 'ADMIN' };
const credenciales = () => ({
  usuario: '  prueba-"' + randomUUID() + '"  ',
  contrasena: '  { "' + randomUUID() + '" }  ',
});

function formulario(dom: Document) {
  const clave = dom.querySelector<HTMLInputElement>('input[type="password"]');
  const form = clave?.form;
  const usuario = form?.querySelector<HTMLInputElement>('input[type="text"], input[autocomplete="username"]');
  const enviar = form?.querySelector<HTMLElement>('button[type="submit"], button:not([type]), input[type="submit"]');
  if (!form || !usuario || !clave || !enviar) throw new Error('Falta el formulario de inicio de sesión completo');
  return { form, usuario, clave, enviar };
}

function abrirDesde(dom: Document, selector: string) {
  const acceso = Array.from(dom.querySelectorAll<HTMLElement>(selector + ' :is(a,button)'))
    .find(el => /iniciar sesión|ingresar|identific[aá]|entrar/i.test(el.textContent ?? ''));
  if (!acceso) throw new Error('Falta el acceso a la sesión desde ' + selector);
  expect(acceso.closest('[hidden]')).toBeNull();
  let cancelado = false;
  // Observar la navegación nativa sin dejar que jsdom intente cambiar de página.
  dom.addEventListener('click', evento => {
    cancelado = evento.defaultPrevented;
    evento.preventDefault();
  }, { once: true });
  acceso.click();
  const href = acceso.getAttribute('href');
  if (href && !cancelado) expect(href).toMatch(/^#/);
  const controles = formulario(dom);
  expect(controles.form.closest('[hidden]')).toBeNull();
  return controles;
}

async function preparar(pagina: Pagina) {
  const dom = documento(pagina);
  const consultar = vi.fn<Consultar>().mockResolvedValueOnce({ yo: null });
  const fetch = vi.fn<typeof globalThis.fetch>(async url => {
    if (String(url) === '/api/auth/login') return Response.json({ error: 'Login REST' }, { status: 401 });
    return new Promise<Response>(() => {});
  });
  const registros = vi.fn();
  const recargar = vi.fn();
  const escrituras = vi.spyOn(Storage.prototype, 'setItem');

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

    return consultar(...args);
  }

  const contexto = createContext({
    document: dom, location: { search: '', reload: recargar }, URLSearchParams, fetch, consultar: cliente,
    localStorage, sessionStorage,
    console: { log: registros, error: registros, info: registros, debug: registros, warn: registros },
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['sesion', pagina === 'admin' ? 'admin' : 'app']) {
    runInContext(leer('js/' + archivo + '.js'), contexto, { filename: archivo + '.js' });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();
  const avisos: Aviso[] = [];
  const sesion: Sesion = contexto.sesion;
  sesion.suscribir(aviso => avisos.push(aviso));
  expect(avisos.at(-1)?.estado).toBe('anonima');
  consultar.mockClear();
  const loginRest = () => fetch.mock.calls.filter(([url]) => String(url) === '/api/auth/login');
  return { dom, consultar, avisos, registros, loginRest, recargar, escrituras, fetch };
}

async function pantalla(pagina: Pagina) {
  const entorno = await preparar(pagina);
  const controles = pagina === 'index' ? abrirDesde(entorno.dom, 'nav') : formulario(entorno.dom);
  async function enviar(datos: ReturnType<typeof credenciales>) {
    controles.usuario.value = datos.usuario;
    controles.clave.value = datos.contrasena;
    const evento = new Event('submit', { cancelable: true, bubbles: true });
    controles.form.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    await setImmediate();
  }
  return { ...entorno, ...controles, boton: controles.enviar, enviar };
}

// El orden de los argumentos, las variables y los campos no cambia la operación.
function normalizar(texto: string) {
  return print(visit(parse(texto), {
    OperationDefinition(nodo) {
      return { ...nodo, variableDefinitions: [...(nodo.variableDefinitions ?? [])]
        .sort((a, b) => print(a).localeCompare(print(b))) };
    },
    Field(nodo) {
      return { ...nodo, arguments: [...(nodo.arguments ?? [])]
        .sort((a, b) => print(a).localeCompare(print(b))) };
    },
    SelectionSet(nodo) {
      return { ...nodo, selections: [...nodo.selections].sort((a, b) => print(a).localeCompare(print(b))) };
    },
  }));
}

test('CA-6: navegación y reseñas abren la misma sección sin perder el trabajo público', async () => {
  const { dom } = await preparar('index');
  const borrador = dom.querySelector<HTMLTextAreaElement>('#resena-texto')!;
  const filtro = dom.querySelector<HTMLInputElement>('#filtro-busqueda')!;
  borrador.value = 'Un café suave';
  filtro.value = 'Brasil';
  const desdeNav = abrirDesde(dom, 'nav');
  const desdeResenas = abrirDesde(dom, '#resenas');
  expect(desdeResenas.form).toBe(desdeNav.form);
  expect(borrador.value).toBe('Un café suave');
  expect(filtro.value).toBe('Brasil');
});

test('CA-6: el panel conserva su formulario propio para visitas anónimas', async () => {
  const { dom } = await preparar('admin');
  const { form, enviar } = formulario(dom);
  expect(form.closest('[hidden]')).toBeNull();
  expect(enviar.matches(':disabled')).toBe(false);
});

test('CA-12: el panel no presenta credenciales de demostración', () => {
  const dom = documento('admin');
  expect(dom.body.textContent).not.toMatch(/usuarios de prueba|credenciales de (?:prueba|demo)|\b(\w+)\s*\/\s*\1\b/i);
});

for (const pagina of ['admin', 'index'] as const) {
  test.each(['usuario', 'contrasena'] as const)(`CA-7: ${pagina} informa %s vacío sin enviar ni alterar valores`, async campo => {
    const vista = await pantalla(pagina);
    const datos = { ...credenciales(), [campo]: '' };
    const antes = textoVisible(vista.dom);
    await vista.enviar(datos);
    expect(vista.loginRest()).toHaveLength(0);
    expect(vista.consultar).not.toHaveBeenCalled();
    expect(vista.usuario.value).toBe(datos.usuario);
    expect(vista.clave.value).toBe(datos.contrasena);
    expect(textoVisible(vista.dom)).not.toBe(antes);
  });

  test(`CA-8: ${pagina} envía IniciarSesion constante con variables exactas en cada intento`, async () => {
    const vista = await pantalla(pagina);
    const esperado = normalizar(`mutation IniciarSesion($usuario: String!, $contrasena: String!) {
      login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
    }`);
    const intentos = [credenciales(), credenciales()];
    vista.consultar.mockRejectedValue(Object.assign(new Error('Necesitás iniciar sesión.'), {
      extensions: { code: 'UNAUTHENTICATED' },
    }));
    for (const [indice, datos] of intentos.entries()) {
      await vista.enviar(datos);
      expect(vista.consultar).toHaveBeenCalledTimes(indice + 1);
    }
    const llamadas = vista.consultar.mock.calls;
    expect(llamadas[0][0]).toBe(llamadas[1][0]);
    llamadas.forEach(([operacion, variables], indice) => {
      expect(normalizar(operacion)).toBe(esperado);
      expect(variables).toEqual(intentos[indice]);
    });
    expect(vista.loginRest()).toHaveLength(0);
  });

  // Al migrar el login, este caso de admin sustituirá el CA-3 de frontend-sesion-rest.dom.vitest.test.ts.
  // Ese doble solo autentica por POST /api/auth/login y requiere consultar yo después.
  // CA-9 usa directamente login de GraphQL. CA-19 y CA-20 REST siguen hasta migrar el cierre.
  test(`CA-9: ${pagina} adopta la identidad devuelta sin recargar ni consultar yo otra vez`, async () => {
    const vista = await pantalla(pagina);
    vista.consultar.mockResolvedValue({ login: identidad });
    await vista.enviar(credenciales());
    expect(vista.avisos.at(-1)).toMatchObject({ estado: 'autenticada', identidad });
    expect(vista.consultar).toHaveBeenCalledTimes(1);
    expect(vista.consultar.mock.calls[0][0]).toContain('IniciarSesion');
    expect(vista.recargar).not.toHaveBeenCalled();
    expect(vista.loginRest()).toHaveLength(0);
    expect(textoVisible(vista.dom)).toContain(identidad.nombre);
    if (pagina === 'admin') expect(vista.dom.getElementById('vista-panel')?.hidden).toBe(false);
    expect(!vista.form.isConnected || !!vista.form.closest('[hidden]') || vista.boton.matches(':disabled')).toBe(true);
  });

  const rechazos = [
    ['CA-10', 'UNAUTHENTICATED', 'Necesitás iniciar sesión.'],
    ['CA-11', 'BAD_USER_INPUT', 'Revisá los datos de acceso.'],
    ['CA-11', 'TOO_MANY_REQUESTS', 'Esperá antes de volver a ingresar.'],
  ] as const;
  test.each(rechazos)(`%s: ${pagina} muestra el mensaje de %s y permite corregir el usuario`, async (ca, code, texto) => {
    const vista = await pantalla(pagina);
    const datos = credenciales();
    vista.consultar.mockRejectedValue(Object.assign(new Error(texto), { extensions: { code } }));
    await vista.enviar(datos);
    const esperado = pagina === 'admin' && ca === 'CA-10' ? 'No pudimos iniciar sesión: ' + texto : texto;
    expect(textoVisible(vista.dom)).toContain(esperado);
    expect(textoVisible(vista.dom)).not.toContain(datos.usuario.trim());
    expect(vista.clave.value).toBe('');
    expect(vista.boton.matches(':disabled')).toBe(false);
    expect(vista.usuario.value).toBe(datos.usuario);
    expect(vista.usuario.matches(':disabled, [readonly]')).toBe(false);
    expect(vista.form.closest('[hidden]')).toBeNull();
    expect(vista.consultar).toHaveBeenCalledTimes(1);
    expect(vista.loginRest()).toHaveLength(0);
  });

  test(`CA-12: ${pagina} sin JavaScript impide serializar credenciales por URL`, () => {
    const { form, usuario, clave, enviar } = formulario(documento(pagina));
    for (const control of [usuario, clave, enviar]) expect(control.matches(':disabled')).toBe(true);
    expect(usuario.name).toBe('');
    expect(clave.name).toBe('');
    const datos = credenciales();
    usuario.value = datos.usuario;
    clave.value = datos.contrasena;
    new FormData(form).forEach(valor => {
      expect(valor).not.toBe(datos.usuario);
      expect(valor).not.toBe(datos.contrasena);
    });
  });

  test.each(['éxito', 'rechazo', 'fallo de red'])(`CA-12: ${pagina} limpia y protege credenciales tras %s`, async resultado => {
    const vista = await pantalla(pagina);
    const datos = credenciales();
    if (resultado === 'éxito') vista.consultar.mockResolvedValue({ login: identidad });
    if (resultado === 'rechazo') vista.consultar.mockRejectedValue(
      Object.assign(new Error('Necesitás iniciar sesión.'), { extensions: { code: 'UNAUTHENTICATED' } })
    );
    if (resultado === 'fallo de red') vista.consultar.mockRejectedValue(new Error('No se pudo conectar con el servidor.'));
    await vista.enviar(datos);
    expect(vista.clave.value).toBe('');
    expect(vista.consultar.mock.calls[0]?.[1]).toEqual(datos);
    for (const dato of Object.values(datos)) {
      const marca = dato.match(/[a-f0-9-]{36}/)?.[0];
      expect(marca).toBeDefined();
      const destinos = [
        localStorage, sessionStorage, vista.escrituras.mock.calls, vista.avisos, vista.registros.mock.calls,
        vista.fetch.mock.calls, vista.consultar.mock.calls.map(([operacion]) => operacion),
        vista.dom.body.textContent,
      ];
      for (const destino of destinos) {
        expect(JSON.stringify(destino)).not.toContain(marca);
      }
    }
  });
}
