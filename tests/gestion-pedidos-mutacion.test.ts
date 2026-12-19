import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, mock, test, type TestContext } from 'node:test';
import type { Express } from 'express';
import request from 'supertest';
import { pool } from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Pedido, Rol } from '../src/tipos';

const cambiarEstado = `mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}`;
const errorEntrada = {
  message: 'Los datos enviados no son válidos.',
  extensions: { code: 'BAD_USER_INPUT' },
};

interface Operacion {
  query: string;
  variables?: Record<string, unknown>;
}

let app: Express;
let pedido: Pedido;
const llamadasAlServicio = mock.fn((_metodo: string) => undefined);

function cargarAppConEspia(): Express {
  const ruta = require.resolve('../src/services/pedidos.service');
  const servicio: typeof import('../src/services/pedidos.service') = require(ruta);
  const modulo = require.cache[ruta];
  assert.ok(modulo);

  // tsx carga los módulos de esta suite como CommonJS. Observar el módulo entero
  // permite cubrir también la operación de transición cuando se agregue al servicio.
  modulo.exports = new Proxy(servicio, {
    get(objetivo, propiedad, receptor): unknown {
      const valor: unknown = Reflect.get(objetivo, propiedad, receptor);
      if (typeof propiedad !== 'string' || typeof valor !== 'function') return valor;
      return (...args: unknown[]): unknown => {
        llamadasAlServicio(propiedad);
        return Reflect.apply(valor, objetivo, args);
      };
    },
  });
  try {
    const moduloApp: typeof import('../src/app') = require('../src/app');
    return moduloApp.default;
  } finally {
    modulo.exports = servicio;
  }
}

before(async () => {
  app = cargarAppConEspia();
  const { rows: [fila] } = await pool.query<Pedido>(
    'INSERT INTO pedidos (mesa, cliente, estado, total) VALUES ($1, $2, $3, $4) RETURNING *',
    ['3', `gestion-pedidos-4.1-${randomUUID()}`, 'abierto', 0]
  );
  pedido = fila;

  // Un listado autorizado confirma que la app real sí pasa por el espía.
  const listado = await ejecutar('barista', { query: '{ pedidos(limit: 1) { id } }' });
  assert.deepEqual(listado, { data: { pedidos: [{ id: String(pedido.id) }] } });
  assert.deepEqual(llamadasAlServicio.mock.calls.map(c => c.arguments[0]), ['listarPedidos']);
  llamadasAlServicio.mock.resetCalls();
});

after(async () => {
  try {
    if (pedido) await pool.query('DELETE FROM pedidos WHERE id = $1 AND cliente = $2', [pedido.id, pedido.cliente]);
  } finally {
    await pool.end();
  }
});

async function ejecutar(rol: Rol | null, operacion: Operacion): Promise<unknown> {
  const peticion = request(app).post('/graphql');
  const sid = randomUUID();
  if (rol !== null) {
    sesiones.set(sid, {
      usuario: { id: 1, username: rol, rol, nombre: null },
      csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
    });
    peticion.set('Cookie', `sid=${sid}`);
  }
  try {
    const respuesta = await peticion.send(operacion);
    return respuesta.body;
  } finally {
    if (rol !== null) sesiones.delete(sid);
  }
}

async function ejecutarRechazos(t: TestContext, casos: Array<{
  nombre: string;
  rol: Rol | null;
  operacion: Operacion;
}>) {
  const resultados = [];
  for (const { nombre, rol, operacion } of casos) {
    llamadasAlServicio.mock.resetCalls();
    const consultas = t.mock.method(pool, 'query');
    const conexiones = t.mock.method(pool, 'connect');
    let cuerpo: unknown;
    try {
      cuerpo = await ejecutar(rol, operacion);
    } finally {
      conexiones.mock.restore();
      consultas.mock.restore();
    }
    const { rows } = await pool.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [pedido.id]);
    assert.deepEqual(rows, [pedido], `${nombre}: la fila del pedido debe quedar intacta`);
    assert.deepEqual(llamadasAlServicio.mock.calls.map(c => c.arguments[0]), [],
      `${nombre}: no debe delegar al servicio de pedidos`);
    assert.equal(consultas.mock.callCount(), 0, `${nombre}: no debe consultar PostgreSQL`);
    assert.equal(conexiones.mock.callCount(), 0, `${nombre}: no debe pedir una conexión`);
    resultados.push({ nombre, cuerpo });
  }
  return resultados;
}

function prepararCambio(id: string | number): Operacion {
  return { query: cambiarEstado, variables: { id, estado: 'EN_PREPARACION' } };
}

test('CA-15: rechaza al visitante antes del servicio (autorizacion-rol CA-14)', async t => {
  const nombre = 'sin sesión';
  const resultados = await ejecutarRechazos(t, [{ nombre, rol: null, operacion: prepararCambio(pedido.id) }]);
  assert.deepEqual(resultados, [{ nombre, cuerpo: {
    data: null,
    errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }],
  } }]);
});

test('CA-16: rechaza a MOZO y CLIENTE antes del servicio (autorizacion-rol CA-15)', async t => {
  const roles = ['mozo', 'cliente'] as const;
  const resultados = await ejecutarRechazos(t, roles.map(rol => ({
    nombre: rol, rol, operacion: prepararCambio(pedido.id),
  })));
  assert.deepEqual(resultados, roles.map(nombre => ({ nombre, cuerpo: {
    data: null,
    errors: [{ message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } }],
  } })));
});

test('CA-17: rechaza identificadores fuera del dominio antes de acceder al pedido', async t => {
  const ids = ['', ' ', ` ${pedido.id}`, `${pedido.id} `, 'abc', `+${pedido.id}`,
    `-${pedido.id}`, '1.5', '1e2', '0', '2147483648'];
  const casos = ids.map(id => ({ nombre: `ID ${JSON.stringify(id)}`, rol: 'barista' as const,
    operacion: prepararCambio(id) }));
  const resultados = await ejecutarRechazos(t, casos);
  assert.deepEqual(resultados, casos.map(({ nombre }) => ({ nombre, cuerpo: {
    data: null, errors: [errorEntrada],
  } })));
});

test('CA-19: rechaza argumentos y estados inválidos durante la validación o coerción de GraphQL', async t => {
  const casos: Record<string, Operacion> = {
    'ID omitido': { query: 'mutation { cambiarEstadoPedido(estado: EN_PREPARACION) { id } }' },
    'estado omitido': { query: `mutation { cambiarEstadoPedido(id: ${pedido.id}) { id } }` },
    'ID nulo': { query: 'mutation { cambiarEstadoPedido(id: null, estado: EN_PREPARACION) { id } }' },
    'estado nulo': { query: `mutation { cambiarEstadoPedido(id: ${pedido.id}, estado: null) { id } }` },
    'ID booleano': { query: 'mutation { cambiarEstadoPedido(id: true, estado: EN_PREPARACION) { id } }' },
    'variable ID fraccionaria': prepararCambio(1.5),
    'variable estado de tipo incompatible': {
      query: cambiarEstado, variables: { id: pedido.id, estado: 1 },
    },
    'estado desconocido en la mutación': {
      query: cambiarEstado, variables: { id: pedido.id, estado: 'DESCONOCIDO' },
    },
    'estado desconocido en el listado raíz': { query: '{ pedidos(estado: DESCONOCIDO) { id } }' },
    'estado desconocido en el listado de la mesa': {
      query: `{ pedido(id: ${pedido.id}) { mesa { pedidos(estado: DESCONOCIDO) { id } } } }`,
    },
  };
  const resultados = await ejecutarRechazos(t, Object.entries(casos).map(([nombre, operacion]) => ({
    nombre, rol: 'barista', operacion,
  })));
  assert.deepEqual(resultados, Object.keys(casos).map(nombre => ({ nombre, cuerpo: { errors: [errorEntrada] } })));
});
