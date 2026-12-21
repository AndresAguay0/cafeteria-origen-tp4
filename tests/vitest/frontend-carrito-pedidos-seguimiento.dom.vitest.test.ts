// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { buildSchema, getOperationAST, parse, print, validate, type SelectionSetNode } from 'graphql';
import { expect, test } from 'vitest';

const schema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
const clave = 'origen.carrito';
const marca = '<em data-prueba>Café</em>';
const carrito = [{ id: '8', nombre: marca, precio: 750, cantidad: 3 }];
const linea = { producto: { nombre: 'Café retirado' }, cantidad: 2, subtotal: 1700 };
const detalle = {
  id: '42', estado: 'PENDIENTE', mesa: { numero: 4 }, total: 3450,
  items: [linea, { producto: { nombre: 'Té' }, cantidad: 1, subtotal: 900 },
    { ...linea, cantidad: 1, subtotal: 850 }],
};
const invalido = 'No se pudo validar el detalle del pedido.';
const ausente = 'No encontramos ese pedido.';
const pesos = (n: number) => n.toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS',
}).replace(/\s+/g, ' ');

function solicitud(documento: string, variables: unknown) {
  let resolver!: (datos: unknown) => void;
  let rechazar!: (error: Error) => void;
  const promesa = new Promise<unknown>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });
  return {
    documento, variables: structuredClone(variables), promesa,
    async responder(datos: unknown) {
      resolver(datos);
      await setImmediate();
    },
    async fallar(mensaje: string, codigo?: string) {
      const error = new Error(mensaje);
      error.stack = 'Traza privada';
      rechazar(codigo ? Object.assign(error, { extensions: { code: codigo } }) : error);
      await setImmediate();
    },
  };
}

function texto(nodo: Element) {
  if (nodo.closest('[hidden], [aria-hidden="true"]')) return '';
  function contenido(el: Element): string {
    const estilo = getComputedStyle(el);
    if (el.matches('[hidden], [aria-hidden="true"]') || estilo.display === 'none' ||
        estilo.visibility === 'hidden' || estilo.opacity === '0') return '';
    return Array.from(el.childNodes, hijo => {
      if (hijo.nodeType === 3) return hijo.textContent;
      return hijo.nodeType === 1 ? contenido(hijo as Element) : '';
    }).join(' ');
  }
  return contenido(nodo).replace(/\s+/g, ' ').trim();
}

async function abrir() {
  const dom = new DOMParser().parseFromString(leer('index.html'), 'text/html');
  const datos = new Map([[clave, JSON.stringify(carrito)]]);
  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k), clear: () => datos.clear(),
  };
  const llamadas: string[] = [];

  const solicitudes: ReturnType<typeof solicitud>[] = [];

  function consultar(documento: string, variables?: unknown) {
    const op = getOperationAST(parse(documento));
    const nombre = op?.name?.value;

    llamadas.push(nombre ?? documento);

    if (nombre === 'ConsultarSesion') {
      return Promise.resolve({ yo: null });
    }

    if (nombre === 'ObtenerCatalogo') {
      return Promise.resolve({ productos: [] });
    }

    if (
      nombre === 'ConsultarResenas' &&
      op?.operation === 'query'
    ) {
      return Promise.resolve({ resenas: [] });
    }

    if (nombre === 'CrearPedido') {
      return Promise.resolve({
        crearPedido: {
          id: '81',
          estado: 'PENDIENTE',
          mesa: { numero: 4 },
          total: 2250,
        },
      });
    }

    const consulta = solicitud(documento, variables);

    solicitudes.push(consulta);

    return consulta.promesa;
  }

  async function fetch(url: string, opciones?: RequestInit) {
    const metodo = opciones?.method?.toUpperCase() ?? 'GET';

    llamadas.push(metodo + ' ' + url);

    if (metodo !== 'GET') {
      return Response.json(
        { error: 'Transporte inesperado' },
        { status: 400 },
      );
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
  expect(solicitudes).toHaveLength(0);
  llamadas.length = 0;
  const campo = dom.querySelector<HTMLInputElement>('#seguimiento-id');
  expect(campo, 'Falta la consulta manual por número de pedido').not.toBeNull();
  const id = campo!;
  const resultado = () => texto(dom.getElementById('seguimiento-detalle')!);
  const aviso = () => texto(dom.getElementById('seguimiento-aviso')!);
  const carga = () => texto(dom.getElementById('seguimiento-carga')!);
  const estado = () => ({ id: id.value, resultado: resultado(), aviso: aviso(), carga: carga() });
  function editar(valor: string) {
    id.value = valor;
    id.dispatchEvent(new Event('input', { bubbles: true }));
  }
  async function enviar() {
    id.form!.requestSubmit();
    await setImmediate();
  }
  async function consultarId(valor?: string) {
    const inicio = llamadas.length;
    if (valor !== undefined) editar(valor);
    const indice = solicitudes.length;
    await enviar();
    expect(llamadas.slice(inicio)).toEqual(['ConsultarPedido']);
    expect(solicitudes[indice]!.variables).toEqual({ id: valor ?? id.value });
    return solicitudes[indice]!;
  }
  async function crear() {
    const inicio = llamadas.length;
    const consultasPrevias = solicitudes.length;

    dom.querySelector<HTMLInputElement>(
      '#pedido-mesa',
    )!.value = '4';

    dom.querySelector<HTMLInputElement>(
      '#pedido-cliente',
    )!.value = 'Ana';

    dom.querySelector<HTMLFormElement>(
      '#form-pedido',
    )!.requestSubmit();

    await setImmediate();

    expect(llamadas.slice(inicio)).toEqual(['CrearPedido']);

    expect(solicitudes).toHaveLength(consultasPrevias);

    expect(
      texto(dom.getElementById('pedido-feedback')!),
    ).toContain('#81');
  }
  function comprobarCarrito() {
    expect(JSON.parse(datos.get(clave)!)).toStrictEqual(carrito);
    expect(texto(dom.getElementById('carrito')!)).toContain(marca);
    expect(texto(dom.getElementById('resumen-total')!)).toBe(pesos(2250));
  }
  return { dom, id, llamadas, solicitudes, resultado, aviso, carga, estado, editar, enviar,
    consultarId, crear, comprobarCarrito };
}

// Comparar las rutas de selección, sin depender del orden ni del espaciado.
function seleccion(conjunto: SelectionSetNode, prefijo = ''): string[] {
  return conjunto.selections.flatMap(n => {
    if (n.kind !== 'Field') throw new Error('Selección inesperada');
    const ruta = prefijo + n.name.value;
    return n.selectionSet ? seleccion(n.selectionSet, ruta + '.') : [ruta];
  }).sort();
}

test('CA-21: consulta pública mínima, constante, con ID separado y sin consultar sesión ni REST', async () => {
  const v = await abrir();
  const primera = await v.consultarId('1');
  const doc = parse(primera.documento);
  expect(validate(schema, doc)).toEqual([]);
  const op = getOperationAST(doc)!;
  expect(op.operation).toBe('query');
  expect(op.variableDefinitions?.map(d => print(d))).toEqual(['$id: ID!']);
  const raiz = op.selectionSet.selections[0]!;
  expect(raiz.kind === 'Field' && raiz.arguments?.map(a => print(a))).toEqual(['id: $id']);
  expect(seleccion(op.selectionSet)).toEqual([
    'pedido.id', 'pedido.estado', 'pedido.mesa.numero', 'pedido.items.producto.nombre',
    'pedido.items.cantidad', 'pedido.items.subtotal', 'pedido.total',
  ].sort());
  await primera.responder({ pedido: null });
  const segunda = await v.consultarId('2147483647');
  expect(segunda.documento).toBe(primera.documento);
  await segunda.responder({ pedido: null });
  expect(v.llamadas).toEqual(['ConsultarPedido', 'ConsultarPedido']);
  v.comprobarCarrito();
});

test('CA-21: la confirmación completa el número y solo el visitante inicia el seguimiento', async () => {
  const v = await abrir();
  await v.crear();
  expect(v.id.value).toBe('81');
  expect(v.solicitudes).toHaveLength(0);
  const consulta = await v.consultarId();
  expect(consulta.variables).toEqual({ id: '81' });
  await consulta.responder({ pedido: { ...detalle, id: '81' } });
  expect(v.resultado()).toContain('81');
});

test.each([
  ['PENDIENTE', 'Pendiente'], ['EN_PREPARACION', 'En preparación'], ['LISTO', 'Listo'],
  ['ENTREGADO', 'Entregado'], ['CANCELADO', 'Cancelado'],
])('CA-22: %s conserva mesa, orden, repeticiones e importes históricos', async (estado, etiqueta) => {
  const v = await abrir();
  await (await v.consultarId('42')).responder({ pedido: { ...detalle, estado } });
  expect(v.resultado()).toContain('42');
  expect(v.resultado()).toContain(etiqueta);
  expect(v.resultado()).toMatch(/mesa\s*:?\s*4/i);
  const filas = v.dom.querySelectorAll('#seguimiento-detalle li');
  expect(filas).toHaveLength(3);
  detalle.items.forEach((item, i) => {
    const fila = texto(filas[i]!);
    expect(fila).toContain(item.producto.nombre);
    expect(fila).toMatch(new RegExp('\\b' + item.cantidad + '\\b'));
    expect(fila).toContain(pesos(item.subtotal));
  });
  expect(v.resultado()).toContain(pesos(detalle.total));
  v.comprobarCarrito();
});

test('CA-22: retiro por barra muestra el total recibido incluso si difiere de la suma local', async () => {
  const v = await abrir();
  await (await v.consultarId('42')).responder({ pedido: { ...detalle, mesa: null, total: 0 } });
  expect(v.resultado()).toMatch(/retir.*barra/i);
  expect(v.resultado()).toContain(pesos(0));
});

test('CA-20: nombres del carrito y del detalle y errores públicos se muestran como texto literal', async () => {
  const v = await abrir();
  v.comprobarCarrito();
  await (await v.consultarId('42')).responder({ pedido: { ...detalle,
    items: [{ ...linea, producto: { nombre: marca } }] } });
  expect(v.resultado()).toContain(marca);
  await (await v.consultarId('42')).fallar(marca, 'BAD_USER_INPUT');
  expect(v.aviso()).toContain(marca);
  expect(v.aviso()).not.toMatch(/Traza privada|BAD_USER_INPUT|Error:/);
  expect(v.dom.querySelector('[data-prueba]')).toBeNull();
});

type Vista = Awaited<ReturnType<typeof abrir>>;
async function conDetalle() {
  const v = await abrir();
  await (await v.consultarId('42')).responder({ pedido: detalle });
  expect(v.resultado()).toContain('42');
  expect(v.resultado()).toContain('Café retirado');
  return v;
}

test.each(['', ' ', ' 5', '5 ', '0', '-1', '+2', '01', '1.0', '1e2', '2a', '2147483648', '９'])(
  'CA-23: ID inválido %j informa localmente sin consultar ni perder el detalle identificado', async valor => {
    const v = await conDetalle();
    const antes = v.resultado();
    v.editar(valor);
    await v.enviar();
    expect(v.llamadas).toEqual(['ConsultarPedido']);
    expect(v.aviso()).toMatch(/número|identificador|pedido/i);
    expect(v.aviso()).not.toMatch(/NOT_FOUND|BAD_USER_INPUT/);
    expect(v.carga()).toBe('');
    expect(v.resultado()).toBe(antes);
    v.comprobarCarrito();
  },
);

test('CA-23: pedido null retira el detalle anterior y comunica la ausencia sin código', async () => {
  const v = await conDetalle();
  await (await v.consultarId('77')).responder({ pedido: null });
  expect(v.aviso()).toBe(ausente);
  expect(v.resultado()).toBe('');
  expect(v.id.value).toBe('77');
  expect(v.carga()).toBe('');
  v.comprobarCarrito();
});

const malformados: [string, unknown][] = [
  ['campo ausente', {}], ['objeto incompleto', { pedido: {} }],
  ['ID distinto', { pedido: detalle }],
  ...Object.keys(detalle).map((campo): [string, unknown] => [
    'sin ' + campo, { pedido: { ...detalle, id: '77', [campo]: undefined } },
  ]),
  ['ID numérico', { pedido: { ...detalle, id: 77 } }],
  ['estado desconocido', { pedido: { ...detalle, id: '77', estado: 'OTRO' } }],
  ['mesa sin número', { pedido: { ...detalle, id: '77', mesa: {} } }],
  ['mesa fuera de rango', { pedido: { ...detalle, id: '77', mesa: { numero: 21 } } }],
  ['mesa textual', { pedido: { ...detalle, id: '77', mesa: { numero: '4' } } }],
  ['total negativo', { pedido: { ...detalle, id: '77', total: -1 } }],
  ['total textual', { pedido: { ...detalle, id: '77', total: '5' } }],
  ['total fraccionario', { pedido: { ...detalle, id: '77', total: 0.5 } }],
  ['ítems nulos', { pedido: { ...detalle, id: '77', items: null } }],
  ...[null, { producto: null }, { producto: { nombre: 7 } }, { cantidad: 0 }, { cantidad: '2' },
    { cantidad: 1.5 }, { subtotal: -1 }, { subtotal: '5' }, { subtotal: 0.5 }].map((cambio): [string, unknown] =>
    ['línea inválida ' + JSON.stringify(cambio), { pedido: { ...detalle, id: '77',
      items: [linea, cambio && { ...linea, ...cambio }] } }]),
];

function comprobarPrevio(v: Vista, anterior: string, mensaje: string) {
  expect(v.id.value).toBe('77');
  expect(v.aviso()).toBe(mensaje);
  expect(v.resultado()).toBe(anterior);
  expect(v.carga()).toBe('');
  v.comprobarCarrito();
}

test.each(malformados)('CA-24: %s conserva el detalle anterior con su número', async (_, datos) => {
  const v = await conDetalle();
  const anterior = v.resultado();
  await (await v.consultarId('77')).responder(datos);
  comprobarPrevio(v, anterior, invalido);
});

test.each(['BAD_USER_INPUT', 'TOO_MANY_REQUESTS', 'INTERNAL_SERVER_ERROR', 'NOT_FOUND', undefined])(
  'CA-24: rechazo vigente %s conserva el detalle y permite volver a consultar', async codigo => {
    const v = await conDetalle();
    const anterior = v.resultado();
    await (await v.consultarId('77')).fallar('Consulta rechazada.', codigo);
    comprobarPrevio(v, anterior, 'Consulta rechazada.');
    await (await v.consultarId()).responder({ pedido: { ...detalle, id: '77', estado: 'LISTO' } });
    expect(v.resultado()).toContain('77');
    expect(v.resultado()).toContain('Listo');
    expect(v.aviso()).toBe('');
  },
);

async function completarVieja(consulta: ReturnType<typeof solicitud>, final: string) {
  if (final === 'error') await consulta.fallar('Rechazo anterior.', 'BAD_USER_INPUT');
  else if (final === 'null') await consulta.responder({ pedido: null });
  else if (final === 'inválido') await consulta.responder({});
  else await consulta.responder({ pedido: { ...detalle, estado: 'CANCELADO' } });
}

for (const cambio of ['editar', 'confirmar', 'mismo ID', 'otro ID', 'nueva pendiente', 'nuevo rechazo']) {
  test.each(['datos', 'null', 'error', 'inválido'])(
    'CA-24: ignora %s anterior tras ' + cambio, async final => {
      const v = await conDetalle();
      const vieja = await v.consultarId();
      expect(v.carga()).not.toBe('');
      const anterior = v.resultado();
      let pendiente: ReturnType<typeof solicitud> | undefined;
      if (cambio === 'editar' || cambio === 'confirmar') {
        if (cambio === 'editar') v.editar('77');
        else await v.crear();
        expect(v.id.value).toBe(cambio === 'editar' ? '77' : '81');
        expect(v.solicitudes).toHaveLength(2);
        expect(v.carga()).toBe('');
        expect(v.resultado()).toBe(anterior);
      } else {
        const id = cambio === 'mismo ID' ? '42' : '77';
        const nueva = await v.consultarId(cambio === 'mismo ID' ? undefined : id);
        if (cambio === 'nueva pendiente') {
          pendiente = nueva;
          expect(v.carga()).not.toBe('');
        } else if (cambio === 'nuevo rechazo') {
          await nueva.fallar('Error vigente.', 'TOO_MANY_REQUESTS');
          comprobarPrevio(v, anterior, 'Error vigente.');
        } else {
          await nueva.responder({ pedido: { ...detalle, id, estado: 'LISTO' } });
          expect(v.resultado()).toContain('Listo');
          expect(v.resultado()).toContain(id);
          expect(v.carga()).toBe('');
        }
      }
      const estado = v.estado();
      const llamadas = v.llamadas.slice();
      await completarVieja(vieja, final);
      expect(v.estado()).toEqual(estado);
      expect(v.llamadas).toEqual(llamadas);
      if (pendiente) {
        await pendiente.responder({ pedido: null });
        expect(v.aviso()).toBe(ausente);
        expect(v.carga()).toBe('');
      }
      if (cambio !== 'confirmar') v.comprobarCarrito();
    },
  );
}
