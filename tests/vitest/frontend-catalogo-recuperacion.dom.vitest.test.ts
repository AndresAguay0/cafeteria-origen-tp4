// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

const cafe = {
  id: '4', nombre: 'Cortado', tipo: 'EXPRESO', precio: 3500,
  tamanio: 'Mediano', variedad: { nombre: 'Brasil' }, descripcion: 'Notas de cacao',
};
const otro = { ...cafe, id: '5', nombre: 'Doble' };
const marca = (valor: string) => '<em data-prueba>' + valor + '</em>';
const sinResultados = 'No encontramos productos con esos filtros.';

function solicitud() {
  let resolver!: (datos: { productos: typeof cafe[] }) => void;
  let rechazar!: (error: Error) => void;
  const promesa = new Promise<{ productos: typeof cafe[] }>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });
  return {
    promesa,
    async aceptar(...productos: typeof cafe[]) {
      resolver({ productos });
      await setImmediate();
    },
    async fallar(mensaje: string, codigo?: string) {
      const error = new Error(mensaje);
      error.stack = 'Detalle técnico privado';
      rechazar(codigo ? Object.assign(error, { extensions: { code: codigo } }) : error);
      await setImmediate();
    },
  };
}

function contenido(nodo: Element) {
  if (nodo.closest('[hidden], [aria-hidden="true"]')) return '';
  const copia = nodo.cloneNode(true) as Element;
  copia.querySelectorAll('[hidden], [aria-hidden="true"]').forEach(n => n.remove());
  return copia.textContent ?? '';
}

async function abrir() {
  // El setup global de Vitest limpia los temporizadores y restaura el reloj tras cada caso.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const menu = dom.getElementById('cafe')!;
  const grilla = dom.getElementById('productos-grid')!;
  const resumen = dom.getElementById('resultado-busqueda')!;
  const entrada = dom.querySelector<HTMLInputElement>('#filtro-busqueda')!;
  const origen = dom.querySelector<HTMLSelectElement>('#filtro-variedad')!;
  const guardado = new Map<string, string>();
  const localStorage = {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
    removeItem: (clave: string) => guardado.delete(clave),
    clear: () => guardado.clear(),
  };
  const pendientes: ReturnType<typeof solicitud>[] = [];
  function consultar(documento: string) {
    const nombre = getOperationAST(parse(documento))?.name?.value;
    if (nombre === 'ConsultarSesion') return Promise.resolve({ yo: null });
    if (nombre !== 'ObtenerCatalogo') return Promise.resolve({ resenas: [] });
    const peticion = solicitud();
    pendientes.push(peticion);
    return peticion.promesa;
  }
  const contexto = createContext({
    document: dom, consultar, localStorage, setTimeout, clearTimeout, URLSearchParams,
    fetch: async () => Response.json({ comentarios: [] }),
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();

  function siguiente() {
    expect(pendientes).toHaveLength(1);
    return pendientes.shift()!;
  }
  async function buscar(valor: string) {
    entrada.value = valor;
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.runOnlyPendingTimersAsync();
    return siguiente();
  }
  function comprobarAviso(mensaje: string) {
    expect(contenido(menu)).toContain(mensaje);
    expect(contenido(menu)).not.toContain('Detalle técnico privado');
    expect(menu.querySelector('[data-prueba]')).toBeNull();
    expect.soft(contenido(grilla), 'El aviso debe quedar separado de la grilla').not.toContain(mensaje);
  }
  return { dom, menu, grilla, resumen, entrada, origen, localStorage, siguiente, buscar, comprobarAviso };
}

test('CA-11: muestra literalmente el marcado del producto y de la búsqueda sin crear elementos', async () => {
  const v = await abrir();
  await v.siguiente().aceptar(cafe);
  const busqueda = marca('café');
  const producto = {
    ...cafe, nombre: marca('Cortado'), descripcion: marca('Suave'), tamanio: marca('Mediano'),
    variedad: { nombre: marca('Brasil') },
  };
  const consulta = await v.buscar(busqueda);
  await consulta.aceptar(producto);
  const tarjeta = v.grilla.querySelector('.product-card')!;
  for (const valor of [producto.nombre, producto.descripcion, producto.tamanio, producto.variedad.nombre]) {
    expect(contenido(tarjeta)).toContain(valor);
  }
  expect(contenido(v.resumen)).toContain(busqueda);
  expect(v.menu.querySelector('[data-prueba]')).toBeNull();
});

test.each([
  { caso: 'TOO_MANY_REQUESTS', codigo: 'TOO_MANY_REQUESTS', mensaje: marca('La consulta supera el costo permitido.') },
  { caso: 'red sin código', codigo: undefined, mensaje: marca('No se pudo conectar con el servidor.') },
])('CA-12: ante $caso retira la carga inicial sin simular una lista vacía', async ({ codigo, mensaje }) => {
  const v = await abrir();
  await v.siguiente().fallar(mensaje, codigo);
  v.comprobarAviso(mensaje);
  const visible = contenido(v.menu);
  if (codigo) expect(visible).not.toContain(codigo);
  expect(visible).not.toContain(String(new Error(mensaje)));
  expect(visible).not.toMatch(/\b(?:extensions|stacktrace|stack|SQLSTATE)\b/i);
  expect(contenido(v.menu)).not.toMatch(/cargando/i);
  expect(contenido(v.menu)).not.toContain(sinResultados);
  expect(contenido(v.resumen)).not.toMatch(/\b0\s+(?:producto|resultado)/i);
  expect(v.grilla.querySelector('.product-card')).toBeNull();
});

test.each([
  { caso: 'BAD_USER_INPUT', codigo: 'BAD_USER_INPUT', mensaje: 'Los datos enviados no son válidos.' },
  // El cliente rechaza la respuesta parcial y solo entrega el error público a la pantalla.
  { caso: 'datos parciales rechazados', codigo: 'FORBIDDEN', mensaje: 'No tenés permisos para esta operación.' },
  { caso: 'fallo local sin código', codigo: undefined, mensaje: marca('Respuesta inválida del servidor.') },
])('CA-13: conserva el último catálogo válido ante $caso y se recupera', async ({ codigo, mensaje }) => {
  const v = await abrir();
  await v.siguiente().aceptar(otro);
  v.dom.querySelector<HTMLButtonElement>('.chip[data-tipo="espresso"]')!.click();
  await v.siguiente().aceptar(cafe, otro);
  v.origen.value = 'Brasil';
  v.origen.dispatchEvent(new Event('change', { bubbles: true }));
  await v.siguiente().aceptar(cafe, otro);
  const previa = await v.buscar('corta');
  await previa.aceptar(cafe);
  expect(contenido(v.resumen)).toContain('corta');
  const resumen = contenido(v.resumen);
  const tarjetas = () => Array.from(v.grilla.querySelectorAll('.product-card'), contenido);
  const anteriores = tarjetas();
  expect(anteriores).toHaveLength(1);
  expect(anteriores[0]).toContain(cafe.nombre);
  v.grilla.querySelector<HTMLButtonElement>('.btn-agregar')!.click();
  const carrito = () => JSON.parse(v.localStorage.getItem('origen.carrito') ?? 'null') as unknown;
  const guardado = carrito();
  expect(guardado).toMatchObject([{ nombre: cafe.nombre, cantidad: 1 }]);
  const cantidadVisible = () => Array.from(
    v.dom.querySelectorAll('#carrito .qty-control span'), nodo => contenido(nodo).trim(),
  );
  expect(cantidadVisible()).toEqual(['1']);
  const fallo = await v.buscar('nuevo');
  await fallo.fallar(mensaje, codigo);
  v.comprobarAviso(mensaje);
  expect.soft(tarjetas()).toEqual(anteriores);
  expect.soft(contenido(v.resumen)).toBe(resumen);
  expect.soft(v.entrada.value).toBe('nuevo');
  expect.soft(v.origen.value).toBe('Brasil');
  expect.soft(v.menu.querySelector('.chip.is-active')?.getAttribute('data-tipo')).toBe('espresso');
  expect.soft(carrito()).toEqual(guardado);
  expect.soft(contenido(v.dom.getElementById('carrito')!)).toContain(cafe.nombre);
  expect.soft(cantidadVisible()).toEqual(['1']);

  const agregar = v.grilla.querySelector<HTMLButtonElement>('.product-card .btn-agregar');
  expect.soft(agregar).not.toBeNull();
  if (agregar) {
    agregar.click();
    expect(carrito()).toMatchObject([{ nombre: cafe.nombre, cantidad: 2 }]);
    expect(cantidadVisible()).toEqual(['2']);
    // Volver a la cantidad original para comprobar la recuperación con el mismo carrito.
    v.dom.querySelector<HTMLButtonElement>('#carrito [data-acc="menos"]')!.click();
    expect(carrito()).toEqual(guardado);
  }

  const recuperacion = await v.buscar('doble');
  await recuperacion.aceptar(otro);
  expect(contenido(v.menu)).not.toContain(mensaje);
  expect(tarjetas()).toHaveLength(1);
  expect(contenido(v.grilla)).toContain(otro.nombre);
  expect(contenido(v.grilla)).not.toContain(cafe.nombre);
  expect(contenido(v.resumen)).toContain('doble');
  expect(carrito()).toEqual(guardado);
});
