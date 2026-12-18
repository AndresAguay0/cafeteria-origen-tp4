// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

type Producto = {
  id: string;
  nombre: string;
  tipo: 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';
  tamanio: string | null;
  variedad: { nombre: string } | null;
  descripcion: string | null;
  precio: number;
};

const cafe: Producto = {
  id: '9', nombre: 'Cortado', tipo: 'EXPRESO', tamanio: 'Mediano',
  variedad: { nombre: 'Etiopía' }, descripcion: 'Notas de cacao', precio: 7360,
};

function visible(nodo: Element) {
  return !nodo.closest('[hidden], [aria-hidden="true"]');
}

function texto(nodo: Element) {
  expect(visible(nodo)).toBe(true);
  const copia = nodo.cloneNode(true) as Element;
  copia.querySelectorAll('[hidden], [aria-hidden="true"]').forEach(oculto => oculto.remove());
  return (copia.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function abrir(iniciales: Producto[]) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const grilla = dom.getElementById('productos-grid')!;
  const resumen = dom.getElementById('resultado-busqueda')!;
  const tarjetas = () => Array.from(grilla.querySelectorAll('.product-card')).filter(visible);
  let productos = iniciales;
  const consultar = async (documento: string) => {
    const nombre = getOperationAST(parse(documento))?.name?.value;
    if (nombre === 'ObtenerCatalogo') return { productos };
    if (nombre === 'ConsultarSesion') return { yo: null };
    return { resenas: [] };
  };
  // Las cargas externas al menú no necesitan servidor, cookies ni almacenamiento real.
  const contexto = createContext({
    document: dom, consultar, setTimeout, clearTimeout, URLSearchParams,
    localStorage: { getItem: () => null },
    fetch: async () => Response.json({ comentarios: [] }),
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();

  async function buscar(valor: string, resultados: Producto[]) {
    productos = resultados;
    const entrada = dom.querySelector<HTMLInputElement>('#filtro-busqueda')!;
    entrada.value = valor;
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.runOnlyPendingTimersAsync();
    await setImmediate();
  }
  return { dom, grilla, resumen, tarjetas, buscar };
}

function comprobarTarjeta(tarjeta: Element, nombre: string, tipo: RegExp) {
  expect(texto(tarjeta.querySelector('.product-name')!)).toBe(nombre);
  const etiquetas = Array.from(tarjeta.querySelectorAll('.tag')).filter(visible).map(texto);
  expect(etiquetas.some(valor => tipo.test(valor))).toBe(true);
  expect(etiquetas).not.toContain('');
  expect(texto(tarjeta)).not.toMatch(/null|undefined/i);
  const botones = Array.from(tarjeta.querySelectorAll('button')).filter(visible);
  expect(botones.some(boton => /^agregar$/i.test(texto(boton)) && !boton.matches(':disabled'))).toBe(true);
}

test('CA-7: el café y la pastelería mantienen el orden recibido, el tipo legible y Agregar en cada tarjeta', async () => {
  const v = await abrir([
    { ...cafe, nombre: 'V60', tipo: 'FILTRADO' },
    { ...cafe, id: '2', nombre: 'Alfajor', tipo: 'PASTELERIA', variedad: null, tamanio: null, descripcion: 'Con nueces' },
    { ...cafe, id: '5' },
  ]);
  const tarjetas = v.tarjetas();
  expect(tarjetas).toHaveLength(3);
  const esperados = [
    ['V60', /^(?:café )?filtrado$/i],
    ['Alfajor', /^pasteler[ií]a$/i],
    ['Cortado', /^(?:café )?(?:expreso|espresso)$/i],
  ] as const;
  esperados.forEach(([nombre, tipo], indice) => {
    comprobarTarjeta(tarjetas[indice], nombre, tipo);
  });
  expect(texto(tarjetas[0])).toContain('Mediano');
  expect(texto(tarjetas[0])).toContain('Etiopía');
  expect(texto(tarjetas[0])).toContain('Notas de cacao');
  expect(texto(tarjetas[1])).toContain('Con nueces');
  expect(texto(tarjetas[1])).not.toMatch(/Mediano|Etiopía/);
});

for (const campo of ['tamanio', 'variedad', 'descripcion'] as const) {
  test('CA-7: si ' + campo + ' es nulo se omite solo ese campo, sin etiquetas vacías', async () => {
    const v = await abrir([{ ...cafe, [campo]: null }]);
    const tarjetas = v.tarjetas();
    expect(tarjetas).toHaveLength(1);
    const tarjeta = tarjetas[0];
    comprobarTarjeta(tarjeta, cafe.nombre, /^(?:café )?(?:expreso|espresso)$/i);
    const contenido = texto(tarjeta);
    const campos = { tamanio: 'Mediano', variedad: 'Etiopía', descripcion: 'Notas de cacao' };
    for (const [clave, valor] of Object.entries(campos)) {
      if (campo === clave) expect(contenido).not.toContain(valor);
      else expect(contenido).toContain(valor);
    }
    const etiquetas = Array.from(tarjeta.querySelectorAll('.tag, .product-desc')).filter(visible);
    for (const etiqueta of etiquetas) expect(texto(etiqueta), etiqueta.outerHTML).not.toBe('');
  });
}

test('CA-8: presenta el precio final de 7360 pesos del servidor en ARS con formato es-AR', async () => {
  const v = await abrir([cafe]);
  const precio = v.grilla.querySelector('.product-price')!;
  const esperado = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(7360);
  expect(texto(precio)).toBe(esperado.replace(/\s+/g, ' '));
});

test('CA-9: el resumen muestra café y 50 resultados visibles sin afirmar el total disponible', async () => {
  const v = await abrir([cafe]);
  const lista = Array.from({ length: 50 }, (_, i) => ({ ...cafe, id: String(i + 1), nombre: 'Mezcla ' + i }));
  await v.buscar('café', lista);
  expect(v.tarjetas()).toHaveLength(50);
  const resumen = texto(v.resumen);
  expect(resumen).toContain('café');
  expect(resumen).toMatch(/\b50\b/);
  // El servidor devuelve una lista limitada, sin informar el total de coincidencias.
  expect(resumen).not.toMatch(/\b50(?: (?:productos|resultados)(?: visibles)?)?\s*(?:\/|de (?:los |un total de )?)\s*\d/i);
  expect(resumen).not.toMatch(/\btotal(?: disponible| del catálogo| de (?:productos|resultados|coincidencias))?\s*(?::|=|es(?: de)?|de)?\s*\d/i);
  expect(resumen).not.toMatch(/\b\d+ (?:en total|(?:productos|resultados|coincidencias) (?:disponibles|en total|totales))\b/i);
});

test('CA-10: una lista vacía reemplaza la grilla, indica cero y no muestra un error', async () => {
  const v = await abrir([cafe]);
  expect(v.tarjetas()).toHaveLength(1);
  expect(texto(v.grilla)).toContain(cafe.nombre);
  await v.buscar('sin coincidencias', []);
  expect(v.tarjetas()).toHaveLength(0);
  expect(texto(v.grilla)).toBe('No encontramos productos con esos filtros.');
  expect(texto(v.resumen)).toMatch(/\b0\b/);
  const menu = v.dom.getElementById('cafe')!;
  const contenido = texto(menu);
  expect(contenido).not.toMatch(/error|no se pudo|no pudimos|respuesta inválida|fall[oó] (?:de |al )/i);
  expect(contenido).not.toMatch(/sin (?:conexión|internet|red)|conexión (?:perdida|interrumpida)|servidor (?:no disponible|inaccesible)/i);
  const errores = Array.from(menu.querySelectorAll('.is-error, .error')).filter(visible);
  expect(errores.filter(nodo => texto(nodo))).toHaveLength(0);
});
