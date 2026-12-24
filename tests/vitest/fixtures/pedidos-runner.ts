import assert from 'node:assert/strict';
import { Module } from 'node:module';
import { Server, Socket } from 'node:net';
import { Server as ServidorHttp } from 'node:http';
import type { SolicitudParticipante } from '../../../scripts/testing/bootstrap-reserva';

const native = require('node:test') as typeof import('node:test');
const run = native.run;
if (process.send) Object.defineProperty(native, 'run', {
  value(opciones: Parameters<typeof run>[0]) {
    const eventos = run(opciones);
    eventos.on('test:fail', ({ details }) => console.error(details.error));
    return eventos;
  },
});
const historicos: string[] = [];
const registrarAfter = native.after;
Object.defineProperty(native, 'after', {
  value(hook: () => unknown) {
    registrarAfter(async () => {
      historicos.push('after');
      await hook();
      process.send?.({ casos, recursos: process.getActiveResourcesInfo() });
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
const cierres: string[] = [];
let preparado = false;
async function query(sql: string, parametros: unknown[] = []) {
  if (sql.startsWith('INSERT INTO public.productos')) {
    assert.equal(preparado, false);
    preparado = true;
    return { rowCount: 1, rows: [{ id: 42 }] };
  }
  if (sql.startsWith('DELETE FROM public.productos')) {
    assert.equal(preparado, true);
    preparado = false;
    return { rowCount: 1, rows: [{ id: 42 }] };
  }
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
  pool: { async end() { cierres.push('peticion'); } },
});

function responderPedido(ruta: string, datos: {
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
}

async function ejecutar() {
  const signal = new AbortController().signal;
  if (!process.send) {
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
      postConToken: async (_agente: object, ...argumentos: Parameters<typeof responderPedido>) => responderPedido(...argumentos),
    });
    const { ejecutarCasosPedidos } = await import('../../../scripts/testing/participante-pedidos');
    await ejecutarCasosPedidos(signal);
    assert.deepEqual(historicos, []);
  } else {
    // Sustituye el bind y el transporte debajo de Supertest. Los agentes,
    // su ciclo de escucha y cierre, y el after de helpers son los originales.
    let escuchas = 0;
    let cerrados = 0;
    const solicitudes: string[] = [];
    ServidorHttp.prototype.listen = function (this: ServidorHttp, ...argumentos: unknown[]) {
      assert.deepEqual(argumentos, [0, '127.0.0.1']);
      escuchas++;
      this.address = () => ({ address: '127.0.0.1', port: 12345, family: 'IPv4' });
      queueMicrotask(() => this.emit('listening'));
      return this;
    };
    ServidorHttp.prototype.close = function (this: ServidorHttp, callback?: () => void) {
      this.address = () => null;
      queueMicrotask(() => {
        cerrados++;
        this.emit('close');
        callback?.();
      });
      return this;
    };
    const { Test } = require('supertest') as typeof import('supertest');
    Object.defineProperty(Object.getPrototypeOf(Test.prototype), 'end', {
      value(this: { method: string; url: string; _data: Parameters<typeof responderPedido>[1] },
        callback: (error: null, respuesta: object) => void) {
        const ruta = new URL(this.url).pathname;
        solicitudes.push(`${this.method} ${ruta}`);
        if (this.method === 'GET') {
          assert.equal(ruta, '/api/csrf-token');
          queueMicrotask(() => callback(null, { status: 200, body: { token: 'csrf' } }));
        } else {
          assert.equal(this.method, 'POST');
          const respuesta = responderPedido(ruta, this._data);
          queueMicrotask(() => callback(null, respuesta));
        }
      },
    });
    sustituir('../../../src/app', { __esModule: true, default: () => assert.fail('No se ejecuta la app.') });
    sustituir('../../../src/inicializar', { inicializarBase: () => assert.fail('No se prepara la base histórica.') });
    sustituir('../../../src/testing/proveedor-conexiones-reservadas', {
      instalarProveedorReservado() {},
      crearPoolReservado: ({ proposito }: { proposito: string }) => ({
        query, async connect() { return { query, release() {} }; },
        async end() { cierres.push(proposito); },
      }),
    });
    const { ejecutarParticipantePedidos } = await import('../../../scripts/testing/participante-pedidos');
    const { acreditarParticipante } = await import('../../../scripts/testing/bootstrap-reserva');
    const solicitud = {
      ejecucion: 'pedidos', modo: 'test', proceso: { pid: process.pid, inicio: '20' },
      destino: { instancia: 'piloto', base: 'origen_test' },
      seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'],
    } as const satisfies SolicitudParticipante;
    // El controlador real conserva un listener de mensajes hasta que finaliza
    // el participante. Al terminar los casos observamos si el stream lo sigue esperando.
    process.on('message', () => {});
    const canal = {
      etiqueta: 'canal-propio', desconexion: signal,
      async solicitar(presentada: SolicitudParticipante) {
        return acreditarParticipante({
          marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
        }, canal, presentada, { estado: () => 'activo', registrar() {} });
      },
    };
    await ejecutarParticipantePedidos({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } }, canal, {
      contexto: {
        ejecucion: solicitud.ejecucion, participante: String(process.pid), destino: solicitud.destino,
        ruta: { host: 'db-test', puerto: 5432 }, usuario: 'origen_test_app',
        capacidades: ['peticion', 'preparacion', 'persistencia', 'limpieza'],
      },
      acreditarParticipante: async () => true,
      puertos: {
        sesion: { perdida: signal, comprobar: async () => 'vigente', invalidar: () => assert.fail() },
        retenerBarrera: motivo => assert.fail(motivo), diagnosticar() {},
      },
      adquirir: async () => assert.fail('No se abre PostgreSQL.'),
    }, async () => true);
    assert.deepEqual(historicos, ['after']);
    assert.deepEqual(cierres, ['peticion', 'peticion', 'preparacion', 'persistencia', 'limpieza']);
    assert.equal(preparado, false);
    assert.deepEqual(solicitudes, Array(3).fill('POST /api/pedidos'),
      'CA-70: las altas anónimas se envían directamente, sin consultar el token.');
    assert.equal(escuchas, solicitudes.length);
    assert.equal(cerrados, escuchas);
    process.disconnect?.();
  }
  assert.deepEqual(casos, ['CA-19', 'sin mesa', 'sin cliente']);
  assert.deepEqual(pedidos, [{ id: 1 }]);
  assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
  console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
}

void ejecutar().catch(error => {
  console.error(require('node:util').inspect(error, { depth: null }));
  process.exitCode = 1;
  if (process.connected) process.disconnect?.();
});
