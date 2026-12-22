import { EventEmitter } from 'node:events';
import { expect, expectTypeOf, it, vi } from 'vitest';
import type { PoolConfig, QueryResult, QueryResultRow } from 'pg';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { ContextoOperaciones } from '../../src/testing/operaciones-reserva';
import type { ClienteProveedorReservado, InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';

type Fila = { etiqueta: string; cantidad: number };

const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: '127.0.0.1', puerto: 15432 };
const usuario = 'origen_test_app';
const contexto: ContextoOperaciones = {
  ejecucion: 'ejecucion-simulada', participante: 'proceso-simulado', destino, ruta, usuario, capacidades: ['peticion'],
};
const catalogo: EstadoPrivilegiosTesting = {
  database: destino.base, username: usuario, session_username: usuario, superuser: false,
  createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};
const consulta = '/* consulta simulada */ WITH fila AS (SELECT $1 AS etiqueta, $2 AS cantidad) SELECT * FROM fila';
const parametros = [{ etiqueta: 'dato simulado' }, 7];
const comandoCommit = '/* confirma la transacción simulada */\nCOMMIT';

function resultado(etiqueta: string): QueryResult<Fila> {
  return {
    rows: [{ etiqueta, cantidad: 7 }], rowCount: 1, command: 'SELECT', oid: 0,
    fields: [
      { name: 'etiqueta', tableID: 0, columnID: 0, dataTypeID: 25, dataTypeSize: -1, dataTypeModifier: -1, format: 'text' },
      { name: 'cantidad', tableID: 0, columnID: 0, dataTypeID: 23, dataTypeSize: 4, dataTypeModifier: -1, format: 'text' },
    ],
  };
}

async function preparar(opciones: {
  modo?: 'development' | 'test';
  reservado?: boolean;
  acreditado?: boolean;
  capacidades?: ContextoOperaciones['capacidades'];
  catalogo?: EstadoPrivilegiosTesting;
} = {}) {
  vi.resetModules();
  const modo = opciones.modo ?? 'test';
  const habitual: string[] = [];
  const eventos: string[] = [];
  const configuraciones: PoolConfig[] = [];
  const envios: { id: string; sql: string; parametros: readonly unknown[] }[] = [];
  const liberaciones: { id: string; descartar: boolean }[] = [];
  const respuestaHabitual = resultado('habitual');
  const respuestaReservada = resultado('reservada');
  const perdida = new AbortController();
  const contextoEfectivo = { ...contexto, capacidades: opciones.capacidades ?? contexto.capacidades };
  let serial = 0;
  let clienteDeCatalogo: string | undefined;
  let autorizado: string | undefined;
  let perderEnComprobacion = false;

  class PoolHabitualSimulado extends EventEmitter {
    constructor(configuracion: PoolConfig) {
      super();
      configuraciones.push(configuracion);
      habitual.push('construir');
    }

    async query(sql: string, valores: readonly unknown[] = []) {
      habitual.push('consultar');
      envios.push({ id: 'habitual', sql, parametros: valores });
      return respuestaHabitual;
    }

    async connect() {
      habitual.push('prestar');
      return {
        query: (sql: string, valores?: readonly unknown[]) => this.query(sql, valores),
        release: () => { habitual.push('devolver'); },
      };
    }

    async end() { habitual.push('cerrar'); }
  }

  vi.doMock('pg', () => ({ Pool: PoolHabitualSimulado, default: { Pool: PoolHabitualSimulado } }));
  vi.doMock('../../src/config', () => ({ default: {
    nodeEnv: modo,
    db: { host: ruta.host, port: ruta.puerto, database: destino.base, user: usuario },
  } }));

  const clientes: ClienteProveedorReservado[] = [];
  const proveedor: InstalacionProveedorReservado = {
    contexto: contextoEfectivo,
    proposito: 'peticion',
    async acreditarParticipante(solicitado) {
      eventos.push('acreditar');
      expect(solicitado).toEqual(contextoEfectivo);
      return opciones.acreditado ?? true;
    },
    puertos: {
      sesion: {
        perdida: perdida.signal,
        async comprobar(solicitud) {
          expect(solicitud.contexto).toEqual(contextoEfectivo);
          expect(solicitud.proposito).toBe('peticion');
          expect(clienteDeCatalogo).toBeDefined();
          eventos.push(`autorizar:${clienteDeCatalogo}`);
          autorizado = clienteDeCatalogo;
          clienteDeCatalogo = undefined;
          if (perderEnComprobacion) perdida.abort('canal');
          return 'vigente';
        },
        invalidar(motivo) { eventos.push(`invalidar:${motivo}`); },
      },
      retenerBarrera(motivo) { eventos.push(`retener:${motivo}`); },
      diagnosticar(codigo) { eventos.push(`diagnosticar:${codigo}`); },
    },
    async adquirir() {
      const id = `cliente-${++serial}`;
      eventos.push(`adquirir:${id}`);
      const cliente: ClienteProveedorReservado = {
        async identificar() { eventos.push(`identificar:${id}`); return { destino, ruta }; },
        async consultarCatalogo(sql) {
          expect(sql).toContain('pg_catalog.pg_roles');
          expect(sql).toContain('session_user');
          eventos.push(`catalogo:${id}`);
          clienteDeCatalogo = id;
          return { rows: [opciones.catalogo ?? catalogo] };
        },
        async query<R extends QueryResultRow>(sql: string, valores: readonly unknown[]) {
          envios.push({ id, sql, parametros: valores });
          expect(perdida.signal.aborted).toBe(false);
          expect(autorizado).toBe(id);
          autorizado = undefined;
          eventos.push(`enviar:${id}`);
          // El doble solo devuelve Fila para las consultas de esta prueba.
          return respuestaReservada as unknown as QueryResult<R>;
        },
        liberar(descartar) {
          eventos.push(`liberar:${id}`);
          liberaciones.push({ id, descartar });
        },
      };
      clientes.push(cliente);
      return cliente;
    },
  };

  if (opciones.reservado !== false) {
    const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
    instalarProveedorReservado(proveedor);
  }
  const db = await import('../../src/db');
  return {
    db, habitual, configuraciones, eventos, envios, liberaciones, clientes, respuestaHabitual, respuestaReservada,
    perder: () => perdida.abort('canal'), perderAlAutorizar: () => { perderEnComprobacion = true; },
  };
}

function comprobarOrden(eventos: readonly string[], pasos: readonly string[]) {
  let posicion = -1;
  for (const paso of pasos) {
    const siguiente = eventos.indexOf(paso, posicion + 1);
    expect(siguiente, `Falta ${paso} después de los pasos previos`).toBeGreaterThan(posicion);
    posicion = siguiente;
  }
}

it.each(['development', 'test'] as const)('CA-9: sin proveedor conserva el pool habitual en modo %s', async modo => {
  // Una señal de entorno no convierte la entrada histórica en un recorrido reservado.
  vi.stubEnv('NODE_ENV', modo);
  vi.stubEnv('TEST_RESERVA', '1');
  const caso = await preparar({ modo, reservado: false });
  expect(await caso.db.query<Fila>(consulta, parametros)).toBe(caso.respuestaHabitual);
  const prestado = await caso.db.pool.connect();
  expect(await prestado.query<Fila>(consulta, parametros)).toBe(caso.respuestaHabitual);
  prestado.release();
  expect(caso.habitual).toEqual(['construir', 'consultar', 'prestar', 'consultar', 'devolver']);
  expect(caso.configuraciones).toEqual([expect.objectContaining({
    host: ruta.host, port: ruta.puerto, database: destino.base, user: usuario, max: 10, idleTimeoutMillis: 30000,
  })]);
  expect(caso.eventos).toEqual([]);
});

it('CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual', async () => {
  const caso = await preparar();
  expect(caso.configuraciones).toEqual([]);
  expect(caso.habitual).toEqual([]);
  expect(caso.envios).toEqual([]);
});

it.each(['db.query', 'pool.query'] as const)('CA-9: %s devuelve el resultado tipado y conserva los parámetros en el cliente validado', async entrada => {
  const caso = await preparar();
  const obtenido = entrada === 'db.query'
    ? await caso.db.query<Fila>(consulta, parametros)
    : await caso.db.pool.query<Fila>(consulta, parametros);

  expectTypeOf(obtenido).toEqualTypeOf<QueryResult<Fila>>();
  expect(obtenido).toBe(caso.respuestaReservada);
  expect(caso.envios).toEqual([{ id: 'cliente-1', sql: consulta, parametros }]);
  expect(caso.envios[0].parametros[0]).toBe(parametros[0]);
  comprobarOrden(caso.eventos, [
    'acreditar', 'adquirir:cliente-1', 'identificar:cliente-1', 'catalogo:cliente-1',
    'autorizar:cliente-1', 'enviar:cliente-1', 'liberar:cliente-1',
  ]);
  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: false }]);
  expect(caso.habitual).toEqual([]);
});

it('CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT', async () => {
  const caso = await preparar();
  const prestado = await caso.db.pool.connect();
  await prestado.query('BEGIN');
  const obtenido = await prestado.query<Fila>(consulta, parametros);
  await prestado.query(comandoCommit);
  expectTypeOf(obtenido).toEqualTypeOf<QueryResult<Fila>>();
  expect(obtenido).toBe(caso.respuestaReservada);
  expect(caso.clientes).toHaveLength(1);
  expect(prestado).not.toBe(caso.clientes[0]);
  expect(prestado.query).not.toBe(caso.clientes[0].query);
  expect(prestado).not.toHaveProperty('cliente');
  expect(prestado).not.toHaveProperty('connection');
  expect(caso.envios).toEqual([
    { id: 'cliente-1', sql: 'BEGIN', parametros: [] },
    { id: 'cliente-1', sql: consulta, parametros },
    { id: 'cliente-1', sql: comandoCommit, parametros: [] },
  ]);
  const comprobaciones = ['identificar:cliente-1', 'catalogo:cliente-1', 'autorizar:cliente-1', 'enviar:cliente-1'];
  expect(caso.eventos.filter(evento => comprobaciones.includes(evento))).toEqual([
    ...comprobaciones, ...comprobaciones, ...comprobaciones,
  ]);
  expect(caso.liberaciones).toEqual([]);
  prestado.release();
  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: false }]);
  expect(caso.habitual).toEqual([]);
});

it('CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual', async () => {
  const caso = await preparar();
  await caso.db.query(consulta, parametros);
  caso.perder();
  await expect(caso.db.query(consulta, parametros)).rejects.toThrow();
  await expect(caso.db.pool.query(consulta, parametros)).rejects.toThrow();
  await expect(caso.db.pool.connect()).rejects.toThrow();
  expect(caso.clientes).toHaveLength(1);
  expect(caso.envios).toEqual([{ id: 'cliente-1', sql: consulta, parametros }]);
  expect(caso.habitual).toEqual([]);
});

it('CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez', async () => {
  const caso = await preparar();
  const prestado = await caso.db.pool.connect();
  await prestado.query('BEGIN');
  caso.perderAlAutorizar();
  try {
    await expect(prestado.query(comandoCommit)).rejects.toThrow();
    await expect(prestado.query(consulta, parametros)).rejects.toThrow();
  } finally {
    prestado.release();
  }
  expect(caso.eventos.filter(evento => evento === 'autorizar:cliente-1')).toHaveLength(2);
  expect(caso.eventos).toContain('invalidar:canal');
  expect(caso.envios).toEqual([{ id: 'cliente-1', sql: 'BEGIN', parametros: [] }]);
  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: true }]);
  expect(caso.habitual).toEqual([]);
});

it('CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual', async () => {
  const caso = await preparar({ catalogo: { ...catalogo, session_username: 'otro-rol' } });
  await expect(caso.db.query(consulta, parametros)).rejects.toThrow();
  expect(caso.eventos).toContain('catalogo:cliente-1');
  expect(caso.eventos).toContain('invalidar:conexion-incompatible');
  expect(caso.envios).toEqual([]);
  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: true }]);
  expect(caso.habitual).toEqual([]);
});

it('CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test', async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('TEST_RESERVA', '1');
  const caso = await preparar({ acreditado: false });
  await expect(caso.db.query(consulta, parametros)).rejects.toThrow();
  await expect(caso.db.pool.connect()).rejects.toThrow();
  expect(caso.eventos).toContain('acreditar');
  expect(caso.clientes).toEqual([]);
  expect(caso.envios).toEqual([]);
  expect(caso.habitual).toEqual([]);
});

it('CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura', async () => {
  const caso = await preparar({ capacidades: ['persistencia'] });
  await expect(caso.db.query('SELECT 1')).rejects.toThrow();
  expect(caso.envios).toEqual([]);
  expect(caso.habitual).toEqual([]);
});
