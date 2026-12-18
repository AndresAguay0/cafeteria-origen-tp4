// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test } from 'vitest';

const clave = 'origen.carrito';
const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
const producto = { id: 7, nombre: 'Cortado', precio: 1350, cantidad: 2 };
const otro = { id: '8', nombre: 'Doble', precio: 1700, cantidad: 3 };

function visible(elemento: Element): string {
  if (elemento.matches('[hidden], [aria-hidden="true"]')) return '';
  const estilo = getComputedStyle(elemento);
  if (estilo.display === 'none' || estilo.visibility === 'hidden') return '';
  return Array.from(elemento.childNodes, nodo => {
    if (nodo.nodeType === 3) return nodo.textContent;
    return nodo.nodeType === 1 ? visible(nodo as Element) : '';
  }).join('').trim();
}

async function abrir(lineas: unknown[] = [producto]) {
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const datos = new Map([[clave, JSON.stringify(lineas)]]);
  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k),
    clear: () => datos.clear(),
  };
  const llamadas: string[] = [];
  const pedidos: unknown[] = [];
  async function consultar(documento: string) {
    const operacion = getOperationAST(parse(documento));
    llamadas.push(operacion?.name?.value ?? documento);
    if (operacion?.name?.value === 'ConsultarSesion') return { yo: null };
    return { productos: [] };
  }
  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method?.toUpperCase() ?? 'GET';
    llamadas.push(metodo + ' ' + url);
    if (metodo === 'POST' && url === '/api/pedidos') {
      pedidos.push(JSON.parse(String(opciones?.body)));
      // No simular éxito ni vaciar el carrito al inspeccionar el transporte transitorio.
      return Response.json({ error: 'Pedido interceptado' }, { status: 400 });
    }
    return Response.json({ comentarios: [] });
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
  const mesa = dom.querySelector<HTMLInputElement>('#pedido-mesa')!;
  const cliente = dom.querySelector<HTMLInputElement>('#pedido-cliente')!;
  const formulario = dom.querySelector<HTMLFormElement>('#form-pedido')!;
  const aviso = () => visible(dom.querySelector('#pedido-feedback')!);

  async function enviar(numero = '4', nombre = 'Ana') {
    mesa.value = numero;
    cliente.value = nombre;
    const inicio = llamadas.length;
    // El envío directo evita los controles visuales y las restricciones nativas.
    formulario.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await setImmediate();
    return llamadas.slice(inicio);
  }
  async function comprobarBloqueo(motivo: RegExp, numero = '4', nombre = 'Ana') {
    expect(await enviar(numero, nombre)).toEqual([]);
    expect(aviso()).toMatch(motivo);
    expect(aviso()).not.toMatch(/BAD_USER_INPUT|INTERNAL_SERVER_ERROR|extensions|GraphQLError/);
    expect(JSON.parse(datos.get(clave)!)).toStrictEqual(lineas);
    expect(mesa.value).toBe(numero);
    expect(cliente.value).toBe(nombre);
  }
  return { enviar, comprobarBloqueo, mesa, cliente, pedidos, aviso };
}

test.each([0, 1, 20, 21])('CA-7: envío directo con %i líneas', async cantidad => {
  const lineas = Array.from({ length: cantidad }, (_, indice) => ({
    ...producto, id: indice + 1, cantidad: cantidad === 20 ? 20 : 1,
  }));
  const v = await abrir(lineas);
  if (cantidad === 0 || cantidad === 21) {
    await v.comprobarBloqueo(/carrito|producto|línea|renglón/i);
    return;
  }
  expect(await v.enviar()).toEqual(['POST /api/pedidos']);
  expect(v.pedidos[0]).toMatchObject({
    items: expect.arrayContaining(lineas.map(l => ({ productoId: l.id, cantidad: l.cantidad }))),
  });
  expect(v.pedidos[0]).toHaveProperty('items.length', cantidad);
});

test.each([0, 21, 1.5, '2'])('CA-7: cantidad inválida %j en la última línea bloquea todo', async cantidad => {
  const v = await abrir([otro, { ...producto, cantidad }]);
  await v.comprobarBloqueo(/carrito|producto|cantidad/i);
});

// El límite SERIAL y la representación GraphQL se activan al sustituir el POST de CA-16.
test.each([1, '1', 2147483647, '2147483647'])('CA-8: admite el ID %j en ambos contratos', async id => {
  const v = await abrir([{ ...producto, id }]);
  expect(await v.enviar()).toEqual(['POST /api/pedidos']);
  expect(v.pedidos[0]).toMatchObject({ items: [{ productoId: Number(id), cantidad: 2 }] });
});

test.each([false, null, {}, [5], '', ' ', ' 5', '5 ', '05', '+5', '-1', '0', '1.0', '1e2', '5x', 0, -1, 1.5]
  .map(id => ({ id })))(
  'CA-8: rechaza ID $id sin convertirlo ni omitir la línea', async ({ id }) => {
    const v = await abrir([otro, { ...producto, id }]);
    await v.comprobarBloqueo(/carrito|producto|identificador/i);
  },
);

test.each(['1', '20'])('CA-9: acepta mesa %s y conserva mesa textual en REST', async mesa => {
  const v = await abrir();
  expect(await v.enviar(mesa)).toEqual(['POST /api/pedidos']);
  expect(v.pedidos[0]).toMatchObject({ mesa });
});

test.each(['0', '21', '1.5', '2a', 'abc', '1e1', '-1', '+1', ' 2 ', ' '])(
  'CA-9: rechaza mesa %j sin truncar ni perder el formulario', async mesa => {
    const v = await abrir();
    await v.comprobarBloqueo(/mesa/i, mesa, '  Ana  ');
  },
);

test('CA-9: se vuelve a validar al corregir la mesa en la misma pantalla', async () => {
  const v = await abrir();
  await v.comprobarBloqueo(/mesa/i, '21');
  expect(await v.enviar('2')).toEqual(['POST /api/pedidos']);
  expect(v.pedidos).toHaveLength(1);
  expect(v.pedidos[0]).toMatchObject({ mesa: '2', cliente: 'Ana' });
});

test.each(['A', 'Ana  Sol', 'a'.repeat(100)])('CA-10: recorta solo extremos del nombre %j', async cliente => {
  const v = await abrir();
  expect(await v.enviar('4', '  ' + cliente + '  ')).toEqual(['POST /api/pedidos']);
  expect(v.pedidos[0]).toMatchObject({ cliente });
  expect(v.cliente.minLength).toBeLessThanOrEqual(1);
  expect(v.cliente.maxLength === -1 || v.cliente.maxLength >= 100).toBe(true);
});

test('CA-10: impide 101 caracteres después de recortar y conserva el original', async () => {
  const v = await abrir();
  await v.comprobarBloqueo(/nombre|cliente/i, '4', '  ' + 'x'.repeat(101) + '  ');
});

// El servicio REST actual exige ambos datos. No inventar valores ni simular una confirmación.
test.each(['', '   '])('CA-10: nombre opcional %j no origina un POST incompatible', async nombre => {
  const v = await abrir();
  await v.comprobarBloqueo(/nombre|cliente/i, '4', nombre);
  expect(v.cliente.required).toBe(false);
});

test.each(['', 'Ana'])('CA-11: sin mesa informa retiro por barra con nombre %j', async nombre => {
  const v = await abrir();
  await v.comprobarBloqueo(/retir.*barra/i, '', nombre);
  expect(v.mesa.required).toBe(false);
  expect(v.aviso()).not.toMatch(/mesa inválida|pedido recibido/i);
});
