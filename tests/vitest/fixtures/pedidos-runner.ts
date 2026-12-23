import assert from 'node:assert/strict';
import { Module } from 'node:module';
import { Server, Socket } from 'node:net';
import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';

const native = require('node:test') as typeof import('node:test');
const historicos: string[] = [];
const registrarAfter = native.after;
Object.defineProperty(native, 'after', {
  value(hook: () => unknown) {
    registrarAfter(() => {
      historicos.push('after');
      return hook();
    });
  },
});
Server.prototype.listen = () => { throw new Error('La regresión de Node no permite sockets.'); };
Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };

function sustituir(ruta: string, exports: object) {
  const archivo = require.resolve(ruta + '.ts');
  const modulo = new Module(archivo);
  modulo.exports = exports;
  modulo.loaded = true;
  require.cache[archivo] = modulo;
}

const casos: string[] = [];
const pedidos = [{ id: 1 }];
const items = [{ id: 1, pedido_id: 1 }];
async function query(sql: string, parametros: unknown[] = []) {
  if (sql.startsWith('SELECT id, precio_base')) return { rows: [{ id: 42, precio: '2500.00' }] };
  if (sql === 'SELECT * FROM pedidos ORDER BY id') return { rows: [...pedidos] };
  if (sql === 'SELECT * FROM pedido_items ORDER BY id') return { rows: [...items] };
  if (sql.startsWith('SELECT (SELECT count(*)')) {
    return { rows: [{ pedidos: String(pedidos.length), items: String(items.length) }] };
  }
  if (sql.endsWith('FOR UPDATE')) return { rows: pedidos.filter(p => p.id === parametros[0]) };
  if (sql === 'DELETE FROM pedidos WHERE id = $1') {
    assert.deepEqual(parametros, [2]);
    pedidos.pop();
    items.pop();
    return { rowCount: 1 };
  }
  assert.ok(['BEGIN', 'COMMIT'].includes(sql), sql);
  return {};
}

sustituir('../../../src/db', {
  query() { historicos.push('db.query'); assert.fail(); },
});
sustituir('../../adopcion-reserva-pedidos', {
  seleccionReservadaPedidos: () => true,
  obtenerReservaPedidos: () => ({
    async verificar() {},
    persistencia: { query },
    limpieza: { async connect() { return { query, release() {} }; } },
    retener(motivo: string) { assert.fail(motivo); },
  }),
});
sustituir('../../helpers', {
  prepararBase() { historicos.push('prepararBase'); assert.fail(); },
  productoPorNombre() { historicos.push('productoPorNombre'); assert.fail(); },
  agente: () => ({}),
  async postConToken(_agente: object, ruta: string, datos: {
    mesa?: string; cliente?: string; items: { productoId: number; cantidad: number }[];
  }) {
    assert.equal(ruta, '/api/pedidos');
    if (!datos.mesa) {
      casos.push('sin mesa');
      assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
      return { status: 400, body: { error: 'La mesa no es válida.' } };
    }
    if (!datos.cliente) {
      casos.push('sin cliente');
      assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
      return { status: 400, body: { error: 'El nombre del cliente no es válido.' } };
    }
    casos.push('CA-19');
    assert.match(datos.cliente, /^CA19-[a-f0-9]{20}$/);
    assert.equal(datos.mesa, '3');
    assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 100 }]);
    pedidos.push({ id: 2 });
    items.push({ id: 2, pedido_id: 2 });
    return { status: 201, body: { id: 2, items: [{ cantidad: 100 }], total: 250000 } };
  },
});

void ejecutarCasosPedidos(new AbortController().signal).then(() => {
  assert.deepEqual(casos, ['CA-19', 'sin mesa', 'sin cliente']);
  assert.deepEqual(historicos, []);
  assert.deepEqual(pedidos, [{ id: 1 }]);
  assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
  console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
