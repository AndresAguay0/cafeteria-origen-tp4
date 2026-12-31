// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test } from 'vitest';

const clave = 'origen.carrito';
const cafe = { id: 5, nombre: 'Cortado', precio: 1350, cantidad: 2 };
const repetido = { ...cafe, id: '5', cantidad: 1 };
const otro = { id: '8', nombre: 'Doble', precio: 2100, cantidad: 3 };
const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');

async function abrir(lineas: unknown[]) {
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const datos = new Map([[clave, JSON.stringify(lineas)]]);
  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k),
    clear: () => datos.clear(),
  };
  const envios: string[] = [];
  async function consultar(documento: string) {
    const op = getOperationAST(parse(documento));
    if (op?.operation === 'mutation') envios.push(op.name?.value ?? documento);
    if (op?.name?.value === 'ConsultarSesion') return { yo: null };
    if (op?.name?.value === 'CrearPedido') {
      throw Object.assign(new Error('Pedido interceptado'), {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    return { productos: [] };
  }
  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method?.toUpperCase() ?? 'GET';
    if (metodo === 'GET') return Response.json({ comentarios: [] });
    envios.push(metodo + ' ' + url);
    return Response.json({ error: 'Pedido interceptado' }, { status: 400 });
  }
  const contexto = createContext({
    document: dom, consultar, fetch, localStorage, setTimeout, clearTimeout, URLSearchParams,
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();

  function pulsar(item: typeof cafe | typeof repetido, accion: 'mas' | 'quitar') {
    const fila = Array.from(dom.querySelectorAll('#carrito .cart-item')).find(f =>
      f.querySelector('.cart-item-name')?.textContent === item.nombre &&
      f.querySelector('.qty-control span')?.textContent === String(item.cantidad));
    fila!.querySelector<HTMLButtonElement>('[data-acc="' + accion + '"]')!.click();
  }
  function aviso() {
    const nodo = dom.getElementById('pedido-feedback');
    if (!nodo) return '';
    for (let el: HTMLElement | null = nodo; el; el = el.parentElement) {
      const estilo = getComputedStyle(el);
      if (el.hidden || estilo.display === 'none' || estilo.visibility === 'hidden') return '';
    }
    return nodo.textContent?.trim() ?? '';
  }
  async function enviar() {
    dom.querySelector<HTMLInputElement>('#pedido-mesa')!.value = '4';
    dom.querySelector<HTMLInputElement>('#pedido-cliente')!.value = 'Ana';
    dom.querySelector<HTMLFormElement>('#form-pedido')!.requestSubmit();
    await setImmediate();
  }
  const guardado = () => JSON.parse(datos.get(clave) ?? 'null') as unknown;
  return { pulsar, aviso, enviar, envios, guardado };
}

test('CA-6: al editar persiste solo id, nombre, precio y cantidad en todas las líneas', async () => {
  const extras = {
    cliente: 'Ana', mesa: 4, sesion: { rol: 'CLIENTE' }, historial: [{ id: 20 }],
    respuesta: { pedido: 20 }, campoDesconocido: 'dato adicional',
  };
  const v = await abrir([{ ...cafe, ...extras }, { ...otro, ...extras }]);
  v.pulsar(cafe, 'mas');
  expect(v.guardado()).toStrictEqual([{ ...cafe, cantidad: 3 }, otro]);
});

const errorCarrito = /inválid|revis|correg|duplic|repet|incorrect/i;

test('CA-6: quitar el duplicado retira el aviso antes del siguiente envío y permite CrearPedido', async () => {
  const v = await abrir([cafe, repetido, otro]);
  await v.enviar();
  expect(v.envios).toEqual([]);
  expect(v.aviso()).toMatch(errorCarrito);
  v.pulsar(repetido, 'quitar');
  expect(v.guardado()).toStrictEqual([cafe, otro]);
  // El propio envío reemplaza el mensaje, por eso se inspecciona antes de reintentar.
  expect.soft(v.aviso()).not.toMatch(errorCarrito);
  await v.enviar();
  expect(v.envios).toEqual(['CrearPedido']);
});

test('CA-6: quitar el duplicado mantiene aviso y bloqueo si otra línea tiene precio inválido', async () => {
  const invalido = { ...otro, precio: -1 };
  const v = await abrir([cafe, repetido, invalido]);
  await v.enviar();
  expect(v.envios).toEqual([]);
  expect(v.aviso()).toMatch(errorCarrito);
  v.pulsar(repetido, 'quitar');
  expect(v.guardado()).toStrictEqual([cafe, invalido]);
  expect(v.aviso()).toMatch(errorCarrito);
  await v.enviar();
  expect(v.envios).toEqual([]);
});
