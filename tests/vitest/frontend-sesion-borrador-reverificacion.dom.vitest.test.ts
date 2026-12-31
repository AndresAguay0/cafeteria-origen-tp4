// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

const cuenta = { id: '7', usuario: 'luna', nombre: null, rol: 'CLIENTE' };
const otra = { ...cuenta, id: '8', usuario: 'sol' };
const reciente = 'Última edición privada';
type Aviso = { estado: string; identidad: typeof cuenta | null };
type Sesion = {
  suscribir(receptor: (aviso: Aviso) => void): () => void;
  verificar(): Promise<void>;
};

async function reverificar() {
  const leer = (archivo: string) => readFileSync('src/public/' + archivo, 'utf8');
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const texto = dom.querySelector<HTMLTextAreaElement>('#resena-texto')!;
  const nota = dom.querySelector<HTMLSelectElement>('#resena-calificacion')!;
  const inicial = nota.value;
  let confirmar!: (datos: { yo: typeof cuenta }) => void;
  let fallar!: (error: Error) => void;
  const pendiente = new Promise<{ yo: typeof cuenta }>((resolve, reject) => {
    confirmar = resolve;
    fallar = reject;
  });
  const consultar = vi.fn<(documento: string) => Promise<unknown>>()
    .mockResolvedValueOnce({ yo: cuenta })
    .mockReturnValueOnce(pendiente);
  const fetch = () => new Promise<Response>(() => {});
  function cliente(...args: Parameters<typeof consultar>) {
    const operacion = getOperationAST(parse(args[0]));

    if (
      operacion?.operation === 'query' &&
      operacion.name?.value === 'ObtenerCatalogo'
    ) {
      return Promise.resolve({ productos: [] });
    }

    if (
      operacion?.operation === 'query' &&
      operacion.name?.value === 'ConsultarResenas'
    ) {
      return Promise.resolve({ resenas: [] });
    }

    return consultar(...args);
  }
  const contexto = createContext({ document: dom, location, localStorage, URLSearchParams, consultar: cliente, fetch });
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
  expect(actual().identidad).toEqual(cuenta);

  function escribir(valor: string) {
    expect(texto.closest('[hidden]')).toBeNull();
    expect(texto.disabled || texto.readOnly).toBe(false);
    texto.value = valor;
    texto.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function puntuar(valor: string) {
    expect(nota.closest('[hidden]')).toBeNull();
    expect(nota.disabled).toBe(false);
    nota.value = valor;
    expect(nota.value).toBe(valor);
    nota.dispatchEvent(new Event('change', { bubbles: true }));
  }
  escribir('Versión anterior');
  puntuar('4');
  const fin = sesion.verificar();
  expect(consultar).toHaveBeenCalledTimes(2);
  expect(consultar.mock.calls[1][0]).toContain('ConsultarSesion');
  expect(actual().estado).toBe('verificando');

  function comprobar(identidad: typeof cuenta, contenido: string, puntuacion: string) {
    expect(actual().estado).toBe('autenticada');
    expect(actual().identidad).toEqual(identidad);
    expect(texto.closest('[hidden]')).toBeNull();
    expect(nota.closest('[hidden]')).toBeNull();
    expect.soft(texto.value).toBe(contenido);
    expect.soft(nota.value).toBe(puntuacion);
  }
  return { escribir, puntuar, comprobar, confirmar, fallar, fin, inicial, actual, texto, nota, sesion, consultar };
}

test('CA-24: conserva la última edición de texto y puntuación durante yo para la misma cuenta', async () => {
  const v = await reverificar();
  v.escribir('Edición intermedia');
  v.puntuar('3');
  v.escribir(reciente);
  v.puntuar('2');
  v.confirmar({ yo: cuenta });
  await v.fin;
  v.comprobar(cuenta, reciente, '2');
});

test('CA-24: vaciar voluntariamente el texto durante yo no restaura el anterior ni pierde la puntuación', async () => {
  const v = await reverificar();
  v.escribir(reciente);
  v.escribir('');
  v.confirmar({ yo: cuenta });
  await v.fin;
  v.comprobar(cuenta, '', '4');
});

test('CA-24: editar solo la puntuación durante yo conserva el texto reservado', async () => {
  const v = await reverificar();
  v.puntuar('2');
  v.confirmar({ yo: cuenta });
  await v.fin;
  v.comprobar(cuenta, 'Versión anterior', '2');
});

test('CA-24: otra cuenta no recibe el texto ni la puntuación editados durante yo', async () => {
  const v = await reverificar();
  v.escribir(reciente);
  v.puntuar('2');
  v.confirmar({ yo: otra });
  await v.fin;
  v.comprobar(otra, '', v.inicial);
});

test('CA-24: si falla yo protege las ediciones y las recupera al volver a confirmar la misma cuenta', async () => {
  const v = await reverificar();
  v.escribir(reciente);
  v.puntuar('2');
  v.fallar(new Error('Sin conexión'));
  await v.fin;
  expect(v.actual().estado).toBe('no-verificada');
  expect(v.actual().identidad).toBeNull();
  if (!v.texto.closest('[hidden]')) expect.soft(v.texto.value).toBe('');
  if (!v.nota.closest('[hidden]')) expect.soft(v.nota.value).toBe(v.inicial);
  v.consultar.mockResolvedValueOnce({ yo: cuenta });
  await v.sesion.verificar();
  v.comprobar(cuenta, reciente, '2');
});
