// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test } from 'vitest';

// Hasta la transición de CA-16 del catálogo se observa el resultado del POST vigente.
// Al migrar, reemplazar este doble por CrearPedido sin relajar el contrato del SDL.
const clave = 'origen.carrito';
const marca = '<em data-prueba>Reserva</em>';
const carrito = [{ id: '8', nombre: marca, precio: 500, cantidad: 2 }];
const confirmado = { id: 72, estado: 'abierto', mesa: '4', total: 1750 };
const advertencia = 'No pudimos confirmar el pedido. Si volvés a enviarlo, podrías duplicarlo.';
const pesos = (n: number) => n.toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS',
}).replace(/\s+/g, ' ');

async function enviar(respuesta: () => Response, fallaGuardado = false) {
  const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const datos = new Map([[clave, JSON.stringify(carrito)]]);
  function escribir(k: string) {
    if (fallaGuardado && k === clave) throw new DOMException('Sin espacio', 'QuotaExceededError');
  }
  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem(k: string, valor: string) { escribir(k); datos.set(k, valor); },
    removeItem(k: string) { escribir(k); datos.delete(k); },
    clear() { escribir(clave); datos.clear(); },
  };
  const operaciones: string[] = [];
  async function consultar(documento: string) {
    const op = getOperationAST(parse(documento));
    operaciones.push(op?.name?.value ?? documento);
    if (op?.name?.value === 'ConsultarSesion') return { yo: null };
    return { productos: [] };
  }
  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method ?? 'GET';
    operaciones.push(metodo + ' ' + url);
    if (url === '/api/pedidos' && metodo === 'POST') return respuesta();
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
  const campo = (id: string) => dom.getElementById(id) as HTMLInputElement;
  const visible = (id: string) => {
    const nodo = dom.getElementById(id)!;
    if (nodo.closest('[hidden]')) return '';
    const copia = nodo.cloneNode(true) as Element;
    copia.querySelectorAll('[hidden]').forEach(n => n.remove());
    return copia.textContent!.replace(/\s+/g, ' ').trim();
  };
  const mesa = campo('pedido-mesa');
  const cliente = campo('pedido-cliente');
  const form = dom.querySelector<HTMLFormElement>('#form-pedido')!;
  mesa.value = '4';
  cliente.value = marca;
  operaciones.length = 0;
  form.requestSubmit();
  await setImmediate();
  expect(operaciones).toEqual(['POST /api/pedidos']);
  const guardado: unknown = JSON.parse(datos.get(clave) ?? '[]');
  return { dom, form, mesa, cliente, visible, guardado, seguimiento: campo('seguimiento-id').value,
    mensaje: visible('pedido-feedback') };
}

function comprobarConservacion(v: Awaited<ReturnType<typeof enviar>>) {
  expect(v.guardado).toStrictEqual(carrito);
  expect(v.visible('carrito')).toContain(marca);
  expect(v.visible('resumen-total')).toBe(pesos(1000));
  expect(v.mesa.value).toBe('4');
  expect(v.cliente.value).toBe(marca);
  expect(v.seguimiento).toBe('');
  expect(v.mensaje).not.toMatch(/recibido|pedido confirmado|Traza privada|SELECT \*/i);
  expect(v.dom.querySelector('[data-prueba]')).toBeNull();
}

test('CA-16: conserva el total decimal textual que permite el tipo Numerico de REST', async () => {
  const v = await enviar(() => Response.json({ ...confirmado, total: '1750.00' }));
  expect(v.mensaje).toContain(pesos(1750));
  expect(v.seguimiento).toBe('72');
  expect(v.guardado).toStrictEqual([]);
});

test.each([
  { caso: 'total del servidor', total: 1750, fallo: false },
  { caso: 'total cero', total: 0, fallo: false },
  { caso: 'limpieza persistente fallida', total: 1750, fallo: true },
])('CA-16: confirmación con mesa y $caso', async ({ total, fallo }) => {
  const v = await enviar(() => Response.json({ ...confirmado, total }), fallo);
  expect(v.mensaje).toContain('#72');
  expect(v.mensaje).toMatch(/mesa 4/i);
  expect(v.mensaje).toContain(pesos(total));
  expect(v.seguimiento).toBe('72');
  expect(v.visible('resumen-total')).toBe(pesos(0));
  expect(v.visible('resumen-carrito')).toBe('');
  expect(v.dom.querySelectorAll('#carrito .cart-item')).toHaveLength(0);
  expect(v.mesa.value).toBe('');
  expect(v.cliente.value).toBe('');
  expect(v.guardado).toStrictEqual(fallo ? carrito : []);
  expect(v.mensaje).not.toMatch(/rechaz|duplicarlo|no pudimos/i);
  if (fallo) expect.soft(v.visible('aviso-guardado')).toMatch(/reaparecer|volver a aparecer/i);
  expect.soft(v.mensaje).toMatch(/pendiente/i);
  expect(v.form.contains(v.dom.getElementById('pedido-respuesta'))).toBe(false);
});

test.each([
  { caso: 'red', respuesta: () => { throw new Error('Traza privada'); } },
  { caso: 'error interno', respuesta: () => Response.json({ error: 'Error interno' }, { status: 500 }) },
  { caso: 'JSON ilegible', respuesta: () => new Response('{') },
  { caso: 'respuesta nula', respuesta: () => Response.json(null) },
  ...[
    { id: undefined }, { id: 0 }, { id: marca }, { mesa: undefined }, { mesa: '7' },
    { total: undefined }, { total: -1 }, { total: {} }, { total: null }, { total: 'no numérico' },
  ].map(cambio => ({
    caso: 'confirmación con ' + Object.keys(cambio)[0] + ' = ' + String(Object.values(cambio)[0]),
    respuesta: () => Response.json({ ...confirmado, ...cambio }),
  })),
])('CA-19: $caso conserva los datos y advierte sin reintentar', async ({ respuesta }) => {
  const v = await enviar(respuesta);
  expect.soft(v.mensaje).toContain(advertencia);
  comprobarConservacion(v);
});

test('CA-20: muestra solo el mensaje público del rechazo y el nombre como texto literal', async () => {
  const v = await enviar(() => Response.json({
    error: marca, stack: 'Traza privada', detalle: 'SELECT *',
  }, { status: 400 }));
  expect(v.mensaje).toContain(marca);
  comprobarConservacion(v);
});
