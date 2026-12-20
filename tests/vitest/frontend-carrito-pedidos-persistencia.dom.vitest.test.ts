// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test } from 'vitest';

const clave = 'origen.carrito';
const cafe = { id: '5', nombre: 'Cortado', precio: 1350, cantidad: 2 };
const otro = { id: 8, nombre: 'Doble', precio: 2100, cantidad: 3 };
const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');

function almacen(contenido?: string, fallo?: 'lectura' | 'escritura') {
  const datos = new Map<string, string>();
  if (contenido !== undefined) datos.set(clave, contenido);
  const escrituras: string[] = [];
  function registrar(k: string) {
    if (k !== clave) return;
    escrituras.push(k);
    if (fallo === 'escritura') throw new DOMException('Sin espacio', 'QuotaExceededError');
  }
  return {
    localStorage: {
      getItem(k: string) {
        if (fallo === 'lectura' && k === clave) throw new DOMException('Sin acceso', 'SecurityError');
        return datos.get(k) ?? null;
      },
      setItem(k: string, valor: string) { registrar(k); datos.set(k, valor); },
      removeItem(k: string) { registrar(k); datos.delete(k); },
      clear() { registrar(clave); datos.clear(); },
    },
    escrituras,
    permitirEscritura() { fallo = undefined; },
    crudo: () => datos.get(clave),
    guardado: () => JSON.parse(datos.get(clave) ?? '[]') as unknown,
  };
}

function visible(nodo: Element) {
  if (nodo.closest('[hidden], [aria-hidden="true"]')) return '';
  const copia = nodo.cloneNode(true) as Element;
  copia.querySelectorAll('[hidden], [aria-hidden="true"]').forEach(n => n.remove());
  return (copia.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function abrir(storage: ReturnType<typeof almacen>, id: number | string = cafe.id,
  adicional?: { id: number; nombre: string; precio: number }) {
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const envios: string[] = [];
  const pedidos: unknown[] = [];
  async function consultar(documento: string, variables?: unknown) {
    const op = getOperationAST(parse(documento));

    if (op?.operation === 'mutation') {
      envios.push(op.name?.value ?? documento);

      if (op.name?.value === 'CrearPedido') {
        pedidos.push(structuredClone(variables));

        throw Object.assign(
          new Error('Pedido interceptado'),
          { extensions: { code: 'BAD_USER_INPUT' } },
        );
      }
    }
    if (op?.name?.value === 'ConsultarSesion') return { yo: null };
    if (op?.name?.value === 'ObtenerCatalogo') {
      const producto = { id, nombre: cafe.nombre, precio: cafe.precio, tipo: 'EXPRESO',
        tamanio: null, variedad: null, descripcion: null };
      const productos = [producto];
      if (adicional) productos.push({ ...producto, nombre: adicional.nombre,
        id: String(adicional.id), precio: adicional.precio });
      return { productos };
    }
    return { resenas: [] };
  }
  async function fetch(url: string, opciones?: RequestInit) {
    if (opciones?.method && opciones.method.toUpperCase() !== 'GET') {
      envios.push(url);
      return Response.json({ error: 'Envío interceptado' }, { status: 400 });
    }
    return Response.json({ comentarios: [] });
  }
  const contexto = createContext({
    document: dom, consultar, fetch, localStorage: storage.localStorage,
    setTimeout, clearTimeout, URLSearchParams,
  });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/app.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();

  const filas = () => Array.from(dom.querySelectorAll('#carrito .cart-item'));
  const fila = (nombre: string) => filas().find(f => visible(f.querySelector('.cart-item-name')!) === nombre)!;
  const total = () => visible(dom.getElementById('resumen-total')!);
  const pedido = () => visible(dom.getElementById('pedido')!);
  const agregar = (producto = String(id)) =>
    dom.querySelector<HTMLButtonElement>('#productos-grid .btn-agregar[data-id="' + producto + '"]')!.click();
  function pulsar(f: Element, accion: 'mas' | 'menos' | 'quitar') {
    f.querySelector<HTMLButtonElement>('[data-acc="' + accion + '"]')!.click();
  }
  async function enviar() {
    dom.querySelector<HTMLInputElement>('#pedido-mesa')!.value = '4';
    dom.querySelector<HTMLInputElement>('#pedido-cliente')!.value = 'Ana';
    dom.querySelector<HTMLFormElement>('#form-pedido')!.requestSubmit();
    await setImmediate();
  }
  async function comprobarBloqueo() {
    await enviar();
    expect.soft(envios, 'El carrito no debe enviarse ni siquiera en parte').toEqual([]);
  }
  return { dom, filas, fila, total, pedido, agregar, pulsar, comprobarBloqueo, enviar, pedidos };
}

type Vista = Awaited<ReturnType<typeof abrir>>;
const cantidad = (fila: Element) => visible(fila.querySelector('.qty-control span')!);
const pesos = (valor: number) => valor.toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS',
}).replace(/\s+/g, ' ');

function comprobarLinea(v: Vista, nombre: string, unidades: number, subtotal: number) {
  const f = v.fila(nombre);
  expect(cantidad(f)).toBe(String(unidades));
  expect(visible(f.querySelector('.cart-item-price')!)).toBe(pesos(subtotal));
  const resumen = Array.from(v.dom.querySelectorAll('#resumen-carrito li'), visible);
  expect(resumen.some(texto => texto.includes(nombre) && texto.includes(pesos(subtotal)))).toBe(true);
}

test('CA-1: recupera renglones y calcula subtotales y total estimado en pesos', async () => {
  const s = almacen(JSON.stringify([cafe, otro]));
  const v = await abrir(s);
  expect(v.filas()).toHaveLength(2);
  comprobarLinea(v, cafe.nombre, 2, 2700);
  comprobarLinea(v, otro.nombre, 3, 6300);
  expect(v.total()).toBe(pesos(9000));
  expect(s.guardado()).toEqual([cafe, otro]);
});

test.each([{ guardado: 5, tarjeta: '5' }, { guardado: '5', tarjeta: 5 }])(
  'CA-2: agrupa ID $guardado con tarjeta $tarjeta sin duplicar al recargar', async ({ guardado, tarjeta }) => {
    const s = almacen(JSON.stringify([otro, { ...cafe, id: guardado }]));
    const v = await abrir(s, tarjeta);
    v.agregar();
    expect(v.filas()).toHaveLength(2);
    expect(s.guardado()).toEqual([otro, { ...cafe, id: guardado, cantidad: 3 }]);
    const recarga = await abrir(s, tarjeta);
    expect(recarga.filas()).toHaveLength(2);
    comprobarLinea(recarga, cafe.nombre, 3, 4050);
    comprobarLinea(recarga, otro.nombre, 3, 6300);
    expect(recarga.total()).toBe(pesos(10350));
  },
);

test('CA-3: incrementar y decrementar actualiza estimaciones y persiste cada edición', async () => {
  const s = almacen(JSON.stringify([cafe, otro]));
  const v = await abrir(s);
  v.pulsar(v.fila(cafe.nombre), 'mas');
  comprobarLinea(v, cafe.nombre, 3, 4050);
  expect(v.total()).toBe(pesos(10350));
  expect(s.guardado()).toEqual([{ ...cafe, cantidad: 3 }, otro]);
  v.pulsar(v.fila(cafe.nombre), 'menos');
  comprobarLinea(v, cafe.nombre, 2, 2700);
  expect(v.total()).toBe(pesos(9000));
  expect(s.guardado()).toEqual([cafe, otro]);
});

test.each(['menos', 'quitar'] as const)('CA-3: elimina con %s y al vaciar conserva total cero', async accion => {
  const s = almacen(JSON.stringify([{ ...cafe, cantidad: 1 }, otro]));
  const v = await abrir(s);
  v.pulsar(v.fila(cafe.nombre), accion);
  expect(v.filas()).toHaveLength(1);
  comprobarLinea(v, otro.nombre, 3, 6300);
  expect(v.total()).toBe(pesos(6300));
  expect(s.guardado()).toEqual([otro]);
  v.pulsar(v.fila(otro.nombre), 'quitar');
  expect(s.guardado()).toEqual([]);
  for (const vista of [v, await abrir(s)]) {
    expect(vista.filas()).toHaveLength(0);
    expect(visible(vista.dom.getElementById('carrito')!)).toMatch(/vacío/i);
    expect(vista.total()).toBe(pesos(0));
    expect(visible(vista.dom.getElementById('resumen-carrito')!)).toBe('');
  }
});

test.each(['incrementar', 'Agregar'])('CA-4: %s permite llegar a 20 y evita la unidad 21', async accion => {
  const s = almacen(JSON.stringify([{ ...cafe, cantidad: 19 }, otro]));
  const v = await abrir(s);
  const sumar = () => accion === 'Agregar' ? v.agregar() : v.pulsar(v.fila(cafe.nombre), 'mas');
  sumar();
  comprobarLinea(v, cafe.nombre, 20, 27000);
  sumar();
  expect.soft(s.guardado()).toEqual([{ ...cafe, cantidad: 20 }, otro]);
  const tarjeta = v.dom.querySelector('#productos-grid .product-card')!;
  expect.soft([v.pedido(), visible(tarjeta)].join(' ')).toMatch(/límite|máxim|hasta 20|no (?:pod|se puede).*más/i);
  comprobarLinea(v, cafe.nombre, 20, 27000);
  comprobarLinea(v, otro.nombre, 3, 6300);
  expect(v.total()).toBe(pesos(33300));
});

test.each(['incrementar', 'Agregar'])('CA-5: admite la línea 20, impide la 21 y permite %s sobre una existente', async accion => {
  const inicial = Array.from({ length: 19 }, (_, i) => ({
    id: 10 + i, nombre: 'Producto ' + i, precio: 100, cantidad: 1,
  }));
  const s = almacen(JSON.stringify(inicial));
  const v = await abrir(s, cafe.id, otro);
  v.agregar(String(otro.id));
  const lineas = [...inicial, { ...otro, id: String(otro.id), cantidad: 1 }];
  expect(v.filas()).toHaveLength(20);
  expect(s.guardado()).toEqual(lineas);
  comprobarLinea(v, otro.nombre, 1, 2100);
  expect(v.total()).toBe(pesos(4000));
  v.agregar();
  expect.soft(v.filas()).toHaveLength(20);
  expect.soft(s.guardado()).toEqual(lineas);
  if (accion === 'Agregar') v.agregar(String(otro.id));
  else v.pulsar(v.fila(otro.nombre), 'mas');
  expect.soft(cantidad(v.fila(otro.nombre))).toBe('2');
  expect(s.guardado()).toEqual([...inicial, { ...otro, id: String(otro.id), cantidad: 2 }]);
  expect(v.total()).toBe(pesos(6100));
});

const problema = /inválid|incorrect|error|dañad|incomplet|revis|falt|no (?:se |es |pod)|correg|duplic|repet|límite|máxim|fuera de rango/i;
function senalada(f: Element, patron = problema) {
  return patron.test(visible(f)) || f.matches('[aria-invalid="true"]') ||
    !!f.querySelector('[aria-invalid="true"]');
}

test.each(['ausente', 'lista vacía'])('CA-6: carrito vacío con clave %s impide el envío', async caso => {
  const s = almacen(caso === 'ausente' ? undefined : '[]');
  const v = await abrir(s);
  expect(v.filas()).toHaveLength(0);
  expect(v.total()).toBe(pesos(0));
  await v.comprobarBloqueo();
});

test.each([
  { caso: 'JSON ilegible', crudo: '[{"id":5' },
  { caso: 'raíz distinta de lista', crudo: '{"productos":[]}' },
  { caso: 'raíz null', crudo: 'null' },
  { caso: 'raíz false', crudo: 'false' },
  { caso: 'raíz true', crudo: 'true' },
  { caso: 'raíz cero', crudo: '0' },
  { caso: 'raíz numérica positiva', crudo: '5' },
  { caso: 'raíz de texto vacío', crudo: '""' },
  { caso: 'raíz de texto', crudo: '"café"' },
])('CA-6: $caso exige descarte explícito antes de sobrescribir', async ({ crudo }) => {
  const s = almacen(crudo);
  const v = await abrir(s);
  expect.soft(v.pedido()).toMatch(problema);
  v.agregar();
  await v.comprobarBloqueo();
  expect.soft(s.escrituras).toHaveLength(0);
  expect.soft(s.crudo()).toBe(crudo);
  const descartar = Array.from(v.dom.querySelectorAll<HTMLButtonElement>('button')).find(b =>
    /descartar|restablecer|reiniciar|vaciar|borrar.*carrito|eliminar.*datos/i.test(visible(b) || b.getAttribute('aria-label') || ''));
  expect(descartar, 'Debe poder descartarse el contenido ilegible').toBeDefined();
  descartar!.click();
  v.agregar();
  expect(s.guardado()).toEqual(expect.arrayContaining([expect.objectContaining({ nombre: cafe.nombre })]));
});

test('CA-6: una línea nula no oculta los productos válidos ni se descarta automáticamente', async () => {
  const inicial = [cafe, null, otro];
  const s = almacen(JSON.stringify(inicial));
  const v = await abrir(s);
  comprobarLinea(v, cafe.nombre, 2, 2700);
  comprobarLinea(v, otro.nombre, 3, 6300);
  expect(s.guardado()).toEqual(inicial);
  await v.comprobarBloqueo();
  expect(s.guardado()).toEqual(inicial);
  const danada = v.filas().find(f => f !== v.fila(cafe.nombre) && f !== v.fila(otro.nombre));
  expect(danada).toBeDefined();
  expect(senalada(danada!)).toBe(true);
  v.pulsar(danada!, 'quitar');
  expect(s.guardado()).toEqual([cafe, otro]);
  expect(v.total()).toBe(pesos(9000));
});

test('CA-6: lectura inaccesible avisa y permite trabajar en memoria', async () => {
  const s = almacen(undefined, 'lectura');
  const v = await abrir(s);
  expect.soft(v.pedido()).toMatch(/acceder|leer|almacenamiento|recuperar|no (?:se |pod)|memoria/i);
  v.agregar();
  v.pulsar(v.fila(cafe.nombre), 'mas');
  comprobarLinea(v, cafe.nombre, 2, 2700);
  expect(v.total()).toBe(pesos(2700));
});

test('CA-6: escritura fallida avisa sin deshacer la edición en memoria', async () => {
  const s = almacen(JSON.stringify([cafe, otro]), 'escritura');
  const v = await abrir(s);
  v.pulsar(v.fila(cafe.nombre), 'mas');
  expect(s.escrituras.length).toBeGreaterThan(0);
  expect(s.guardado()).toEqual([cafe, otro]);
  comprobarLinea(v, cafe.nombre, 3, 4050);
  comprobarLinea(v, otro.nombre, 3, 6300);
  expect(v.total()).toBe(pesos(10350));
  expect.soft(v.pedido()).toMatch(/guardar|persistir|almacenamiento|espacio|memoria/i);
  s.permitirEscritura();
  v.pulsar(v.fila(otro.nombre), 'menos');
  expect(s.guardado()).toEqual([{ ...cafe, cantidad: 3 }, { ...otro, cantidad: 2 }]);
  const recarga = await abrir(s);
  comprobarLinea(recarga, cafe.nombre, 3, 4050);
  comprobarLinea(recarga, otro.nombre, 2, 4200);
  expect(recarga.total()).toBe(pesos(8250));
});

test.each([19, 20, 21])('CA-6: duplicados 5 y "5" que suman %i se corrigen explícitamente', async suma => {
  const primera = { ...cafe, id: 5, cantidad: 8 };
  const segunda = { ...cafe, cantidad: suma - 8 };
  const inicial = [primera, otro, segunda];
  const s = almacen(JSON.stringify(inicial));
  const v = await abrir(s);
  const repetidas = () => v.filas().filter(f => visible(f).includes(cafe.nombre));
  expect(s.guardado()).toEqual(inicial);
  expect(repetidas().map(cantidad).sort()).toEqual(['8', String(suma - 8)].sort());
  for (const f of repetidas()) expect.soft(senalada(f, /duplic|repet|mismo producto/i)).toBe(true);
  await v.comprobarBloqueo();
  expect(s.guardado()).toEqual(inicial);
  v.pulsar(repetidas().find(f => cantidad(f) === '8')!, 'menos');
  expect(s.guardado()).toEqual([{ ...primera, cantidad: 7 }, otro, segunda]);
  await v.comprobarBloqueo();
  v.pulsar(repetidas().find(f => cantidad(f) === '7')!, 'quitar');
  expect(s.guardado()).toEqual([otro, segunda]);
  // Comprobar el desbloqueo en la misma página, sin contar intentos anteriores.
  const previos = v.pedidos.length;
  await v.enviar();
  const nuevos = v.pedidos.slice(previos);

  expect(nuevos).toHaveLength(1);
  expect(nuevos[0]).toStrictEqual({
    input: {
      mesaId: 4,
      cliente: 'Ana',
      items: [
        { productoId: String(otro.id), cantidad: otro.cantidad },
        { productoId: '5', cantidad: segunda.cantidad },
      ],
    },
  });

  const recarga = await abrir(s);
  expect(recarga.filas()).toHaveLength(2);
  comprobarLinea(recarga, cafe.nombre, segunda.cantidad, segunda.cantidad * cafe.precio);
  comprobarLinea(recarga, otro.nombre, 3, 6300);
});

test('CA-6: precio cero válido aporta un subtotal cero y conserva el total', async () => {
  const s = almacen(JSON.stringify([{ ...cafe, precio: 0 }, otro]));
  const v = await abrir(s);
  comprobarLinea(v, cafe.nombre, 2, 0);
  expect(v.total()).toBe(pesos(6300));
  expect(senalada(v.fila(cafe.nombre))).toBe(false);
});

test.each(['-1', '"1350"', '1e400', 'null'])(
  'CA-6: precio JSON %s impide enviar y excluye subtotal inválido y total parcial', async valor => {
    // 1e400 produce Infinity al leer JSON. JSON.stringify(Infinity) produciría null.
    const crudo = JSON.stringify([cafe, otro]).replace('"precio":1350', '"precio":' + valor);
    const s = almacen(crudo);
    const v = await abrir(s);
    const f = v.fila(cafe.nombre);
    expect.soft(senalada(f)).toBe(true);
    const subtotal = f.querySelector('.cart-item-price');
    expect.soft(subtotal && visible(subtotal)).toSatisfy((t: string | null) => !t || !/[0-9$∞]|NaN/.test(t));
    const resumen = Array.from(v.dom.querySelectorAll('#resumen-carrito li'), visible);
    expect.soft(resumen.filter(t => t.includes(cafe.nombre)).join('')).not.toMatch(/\$|ARS|∞|NaN/);
    expect.soft(v.total()).not.toMatch(/[0-9$∞]|NaN/);
    comprobarLinea(v, otro.nombre, 3, 6300);
    await v.comprobarBloqueo();
    expect(s.guardado()).toEqual(JSON.parse(crudo));
    v.pulsar(f, 'quitar');
    expect(s.guardado()).toEqual([otro]);
    expect(v.total()).toBe(pesos(6300));
  },
);

test.each(['id', 'nombre', 'precio'] as const)(
  'CA-6: conserva las líneas recuperables junto a una sin %s y permite quitarla y volver a elegir', async campo => {
    const parcial: Partial<typeof cafe> = { ...cafe };
    delete parcial[campo];
    const inicial = [otro, parcial];
    const s = almacen(JSON.stringify(inicial));
    const v = await abrir(s);
    comprobarLinea(v, otro.nombre, 3, 6300);
    expect(v.filas()).toHaveLength(2);
    const danada = v.filas().find(f => f !== v.fila(otro.nombre))!;
    expect.soft(senalada(danada)).toBe(true);
    await v.comprobarBloqueo();
    expect(s.guardado()).toEqual(inicial);
    v.pulsar(danada, 'quitar');
    expect(s.guardado()).toEqual([otro]);
    v.agregar();
    expect(s.guardado()).toEqual([otro, { ...cafe, cantidad: 1 }]);
    comprobarLinea(v, cafe.nombre, 1, 1350);
  },
);

test('CA-6: conserva cantidad excesiva hasta corregirla explícitamente', async () => {
  const inicial = [{ ...cafe, cantidad: 21 }, otro];
  const s = almacen(JSON.stringify(inicial));
  const v = await abrir(s);
  expect(cantidad(v.fila(cafe.nombre))).toBe('21');
  expect.soft(senalada(v.fila(cafe.nombre))).toBe(true);
  await v.comprobarBloqueo();
  expect(s.guardado()).toEqual(inicial);
  v.pulsar(v.fila(cafe.nombre), 'menos');
  expect(s.guardado()).toEqual([{ ...cafe, cantidad: 20 }, otro]);
  comprobarLinea(v, cafe.nombre, 20, 27000);
  expect(v.total()).toBe(pesos(33300));
});
