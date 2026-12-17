// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { parse, visit } from 'graphql';
import { expect, test, vi } from 'vitest';

const cuenta = { id: '7', usuario: 'luna', nombre: null, rol: 'CLIENTE' };
const otra = { ...cuenta, id: '8', usuario: 'sol' };
const anterior = 'Opinión anterior';
const reciente = 'Edición entre intentos';
type Cuenta = typeof cuenta;
type Aviso = { estado: string; identidad: Cuenta | null; generacion: number };
type Sesion = {
  suscribir(receptor: (aviso: Aviso) => void): () => void;
  verificar(): Promise<void>;
  iniciar(usuario: string, clave: string): Promise<void>;
  cerrar(): Promise<void>;
  informarError(origen: number, error: Error): void | Promise<void>;
};

function diferir() {
  let resolver!: (datos: unknown) => void;
  const promesa = new Promise<unknown>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

async function abrir(inicial: Cuenta | null = cuenta) {
  const leer = (archivo: string) => readFileSync('src/public/' + archivo, 'utf8');
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const texto = dom.querySelector<HTMLTextAreaElement>('#resena-texto')!;
  const nota = dom.querySelector<HTMLSelectElement>('#resena-calificacion')!;
  const predeterminada = nota.value;
  const boton = dom.querySelector<HTMLButtonElement>('#reintentar-sesion')!;
  const consultar = vi.fn<(documento: string, variables?: unknown) => Promise<unknown>>()
    .mockResolvedValueOnce({ yo: inicial }).mockRejectedValue(new Error('Consulta inesperada'));
  const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise<Response>(() => {}));
  const datos = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k),
    clear: () => datos.clear(),
  };
  const contexto = createContext({ document: dom, location, localStorage, URLSearchParams, consultar, fetch });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  const sesion: Sesion = contexto.sesion;
  const avisos: Aviso[] = [];
  sesion.suscribir(aviso => avisos.push(aviso));
  const actual = () => avisos[avisos.length - 1];
  await setImmediate();

  function identidad(esperada: Cuenta | null) {
    expect(actual().estado).toBe(esperada ? 'autenticada' : 'anonima');
    expect(actual().identidad).toEqual(esperada);
  }
  identidad(inicial);

  function escribir(valor: string) {
    expect(texto.closest('[hidden]')).toBeNull();
    expect(texto.disabled || texto.readOnly).toBe(false);
    texto.value = valor;
    texto.dispatchEvent(new Event('input', { bubbles: true }));
    expect(texto.value).toBe(valor);
  }

  function puntuar(valor: string) {
    expect(nota.closest('[hidden]')).toBeNull();
    expect(nota.disabled).toBe(false);
    nota.value = valor;
    nota.dispatchEvent(new Event('change', { bubbles: true }));
    expect(nota.value).toBe(valor);
  }

  function comprobar(contenido = '', valor = predeterminada) {
    expect(texto.closest('[hidden]')).toBeNull();
    expect(nota.closest('[hidden]')).toBeNull();
    expect.soft(texto.value).toBe(contenido);
    expect.soft(nota.value).toBe(valor);
    expect([...datos.values()].join('')).not.toMatch(/Opinión anterior|Edición entre intentos/);
    for (const [recurso, opciones] of fetch.mock.calls) {
      const ruta = new URL(recurso instanceof Request ? recurso.url : String(recurso), location.href).pathname;
      const metodo = opciones?.method ?? (recurso instanceof Request ? recurso.method : 'GET');
      if (metodo.toUpperCase() === 'POST') expect(ruta).not.toMatch(/^\/api\/comentarios\/?$/);
    }
    for (const [documento] of consultar.mock.calls) {
      visit(parse(documento), {
        Field(campo) { expect(campo.name.value).not.toBe('crearResena'); },
      });
    }
  }

  function protegido() {
    expect(actual().identidad).toBeNull();
    if (!texto.closest('[hidden]')) expect.soft(texto.value).toBe('');
    if (!nota.closest('[hidden]')) expect.soft(nota.value).toBe(predeterminada);
  }

  async function fallar() {
    consultar.mockRejectedValueOnce(new Error('Sin conexión'));
    await sesion.verificar();
    expect(actual().estado).toBe('no-verificada');
    protegido();
  }

  function reintentar() {
    const espera = diferir();
    consultar.mockReturnValueOnce(espera.promesa);
    const cantidad = consultar.mock.calls.length;
    expect(boton.closest('[hidden]')).toBeNull();
    boton.click();
    expect(consultar).toHaveBeenCalledTimes(cantidad + 1);
    expect(consultar.mock.calls[cantidad][0]).toContain('ConsultarSesion');
    expect(actual().estado).toBe('verificando');
    return async (yo: Cuenta | null) => {
      espera.resolver({ yo });
      await setImmediate();
      identidad(yo);
    };
  }

  async function verificarCon(yo: Cuenta | null) {
    const completar = reintentar();
    await completar(yo);
  }

  async function ingresar(destino: Cuenta) {
    consultar.mockResolvedValueOnce({ login: destino });
    await sesion.iniciar(destino.usuario, randomUUID());
    identidad(destino);
  }

  async function expirar() {
    const error = Object.assign(new Error('Sesión vencida'), { extensions: { code: 'UNAUTHENTICATED' } });
    await sesion.informarError(actual().generacion, error);
    identidad(null);
    protegido();
  }

  return { escribir, puntuar, comprobar, protegido, fallar, reintentar, verificarCon, ingresar, expirar,
    sesion, consultar, actual, identidad, predeterminada };
}

async function trasFallo() {
  const v = await abrir();
  v.escribir(anterior);
  v.puntuar('4');
  await v.fallar();
  return v;
}

test('CA-24: la misma cuenta recupera texto y puntuación editados antes de pulsar reintentar', async () => {
  const v = await trasFallo();
  v.escribir(reciente);
  v.puntuar('2');
  await v.verificarCon(cuenta);
  v.comprobar(reciente, '2');
});

test('CA-24: vaciar el texto antes del reintento descarta el anterior y conserva la nota sin editar', async () => {
  const v = await trasFallo();
  v.escribir(reciente);
  v.escribir('');
  await v.verificarCon(cuenta);
  v.comprobar('', '4');
});

test('CA-24: volver voluntariamente a la puntuación inicial conserva el texto reservado', async () => {
  const v = await trasFallo();
  v.puntuar('2');
  v.puntuar(v.predeterminada);
  await v.verificarCon(cuenta);
  v.comprobar(anterior, v.predeterminada);
});

test('CA-24: combina campos editados antes y durante el reintento, respetando la última edición', async () => {
  const v = await trasFallo();
  v.escribir(reciente);
  v.puntuar('2');
  const completar = v.reintentar();
  v.puntuar('3');
  await completar(cuenta);
  v.comprobar(reciente, '3');
});

test('CA-24: al cambiar de cuenta se eliminan las ediciones entre intentos incluso si vuelve la original', async () => {
  const v = await trasFallo();
  v.escribir(reciente);
  v.puntuar('2');
  await v.verificarCon(otra);
  v.comprobar();
  v.consultar.mockResolvedValueOnce({ yo: cuenta });
  await v.sesion.verificar();
  v.identidad(cuenta);
  v.comprobar();
});

test('CA-24: dos fallos consecutivos protegen el texto y conservan cambios de intentos distintos', async () => {
  const v = await trasFallo();
  v.escribir(reciente);
  v.consultar.mockResolvedValueOnce({ yo: { id: cuenta.id } });
  await v.sesion.verificar();
  expect(v.actual().estado).toBe('no-verificada');
  v.protegido();
  v.puntuar('2');
  await v.verificarCon(cuenta);
  v.comprobar(reciente, '2');
});

test('CA-24: yo nulo tras un fallo protege el borrador hasta que se identifica la misma cuenta', async () => {
  const v = await trasFallo();
  v.escribir(reciente);
  v.puntuar('2');
  await v.verificarCon(null);
  v.protegido();
  await v.ingresar(cuenta);
  v.comprobar(reciente, '2');
});

for (const destino of [cuenta, otra]) {
  test('CA-24: ediciones tras expirar la sesión y nuevo login de ' + destino.usuario, async () => {
    const v = await abrir();
    v.escribir(anterior);
    await v.expirar();
    v.escribir(reciente);
    v.puntuar('2');
    await v.ingresar(destino);
    if (destino.id === cuenta.id) v.comprobar(reciente, '2');
    else v.comprobar();
  });
}

test('CA-24: el primer login incierto conserva el borrador anónimo editado antes de verificar', async () => {
  const v = await abrir(null);
  v.escribir(anterior);
  v.consultar.mockRejectedValueOnce(new Error('Sin conexión'));
  await v.sesion.iniciar(cuenta.usuario, randomUUID());
  expect(v.actual().estado).toBe('no-verificada');
  v.escribir(reciente);
  v.puntuar('2');
  await v.verificarCon(cuenta);
  v.comprobar(reciente, '2');
});

test('CA-24: confirmar el cierre elimina también las ediciones realizadas mientras se esperaba logout', async () => {
  const v = await abrir();
  v.escribir(anterior);
  const espera = diferir();
  v.consultar.mockReturnValueOnce(espera.promesa);
  const fin = v.sesion.cerrar();
  expect(v.consultar.mock.calls.at(-1)?.[0]).toContain('CerrarSesion');
  v.escribir(reciente);
  v.puntuar('2');
  espera.resolver({ logout: true });
  await fin;
  v.identidad(null);
  v.comprobar();
  await v.ingresar(cuenta);
  v.comprobar();
});

for (const destino of [cuenta, null]) {
  test('CA-24: cierre incierto y ediciones posteriores con ' + (destino ? 'sesión activa' : 'ausencia confirmada'), async () => {
    const v = await abrir();
    v.escribir(anterior);
    v.consultar.mockResolvedValueOnce({ logout: false });
    await v.sesion.cerrar();
    expect(v.actual().estado).toBe('no-verificada');
    v.protegido();
    v.escribir(reciente);
    v.puntuar('2');
    await v.verificarCon(destino);
    if (destino) v.comprobar(reciente, '2');
    else {
      v.comprobar();
      await v.ingresar(cuenta);
      v.comprobar();
    }
  });
}

test('CA-24: si logout falla, oculta las ediciones realizadas durante el cierre y permite recuperarlas', async () => {
  const v = await abrir();
  v.escribir(anterior);
  const espera = diferir();
  v.consultar.mockReturnValueOnce(espera.promesa);
  const fin = v.sesion.cerrar();
  expect(v.consultar.mock.calls.at(-1)?.[0]).toContain('CerrarSesion');
  v.escribir(reciente);
  v.puntuar('2');
  espera.resolver({ logout: false });
  await fin;
  expect(v.actual().estado).toBe('no-verificada');
  v.protegido();
  await v.verificarCon(cuenta);
  v.comprobar(reciente, '2');
});
