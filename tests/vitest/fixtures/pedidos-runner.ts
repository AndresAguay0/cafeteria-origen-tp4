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
const pedidos: { id: number; mesa?: string | null; cliente?: string | null }[] = [{ id: 1 }];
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
  if (sql.trimStart().startsWith('SELECT (SELECT count(*)')) {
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

function responderPedido(ruta: string, operacion: {
  query: string;
  variables: { input: { mesaId?: number; cliente?: string; items: { productoId: string; cantidad: number }[] } };
}) {
  assert.equal(ruta, '/graphql');
  assert.match(operacion.query, /\bmutation CrearPedido\b[\s\S]*\bcrearPedido\s*\(/);
  const { cliente, mesaId, items: lineas } = operacion.variables.input;
  assert.equal(lineas.length, 1);
  const [{ productoId, cantidad }] = lineas;
  assert.equal(productoId, '42');
  if (cantidad === 21) {
    casos.push('cantidad 21');
    assert.equal(mesaId, 3);
    return { status: 200, body: { data: null, errors: [{ extensions: { code: 'BAD_USER_INPUT' } }] } };
  }
  if (cantidad === 20) {
    casos.push('CA-19');
    assert.match(cliente ?? '', /^CA19-[a-f0-9]{20}$/);
    assert.equal(mesaId, 3);
  } else {
    assert.equal(cantidad, 1);
    casos.push(mesaId === undefined ? 'sin mesa' : 'sin cliente');
    assert.equal(mesaId === undefined, cliente !== undefined);
  }
  pedidos.push({ id: 2, mesa: mesaId === undefined ? null : String(mesaId), cliente: cliente ?? null });
  items.push({ id: 2, pedido_id: 2 });
  return { status: 200, body: { data: { crearPedido: {
    id: '2', mesa: mesaId === undefined ? null : { numero: mesaId }, cliente: null,
    items: [{ cantidad }], total: cantidad * 2500,
  } } } };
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
      agente: () => ({ sinCookies: () => ({ post: (ruta: string) => ({
        send: async (operacion: Parameters<typeof responderPedido>[1]) => responderPedido(ruta, operacion),
      }) }) }),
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
        assert.equal(this.method, 'POST');
        const respuesta = responderPedido(ruta, this._data);
        queueMicrotask(() => callback(null, respuesta));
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
    assert.deepEqual(solicitudes, Array(4).fill('POST /graphql'),
      'Las mutaciones se envían directamente, sin consultar el token.');
    assert.equal(escuchas, solicitudes.length);
    assert.equal(cerrados, escuchas);
    process.disconnect?.();
  }
  assert.deepEqual(casos, ['CA-19', 'sin mesa', 'sin cliente', 'cantidad 21']);
  assert.deepEqual(pedidos, [{ id: 1 }]);
  assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
  console.log('CA-19, CA-20: dos casos y tres subcasos; grupo histórico omitido');
}

void ejecutar().catch(error => {
  console.error(require('node:util').inspect(error, { depth: null }));
  process.exitCode = 1;
  if (process.connected) process.disconnect?.();
});
