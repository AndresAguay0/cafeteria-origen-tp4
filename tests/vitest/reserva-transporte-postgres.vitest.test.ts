import { EventEmitter } from 'node:events';
import { afterEach, expect, it, vi } from 'vitest';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import type { EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';

const inventario = {
  destino: { instancia: 'instancia-piloto', base: 'origen_test' },
  ruta: { host: 'db-test', puerto: 5432 }, direccionPostgres: '172.28.0.2',
  postgresPublicado: false, compartidoConDesarrollo: false, appPreexistenteActiva: false,
  esquemaPreparado: true, accesoRestringidoVigente: true, daemon: 'daemon-uno', proyecto: 'piloto-uno',
  contenedor: 'postgres-uno', contenedorDestinoEfectivo: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
  miembros: ['postgres-uno', 'control-uno'], observadores: [],
} satisfies InventarioDocker;
const borrar = 'DELETE FROM pedidos WHERE id = $1';

afterEach(() => {
  vi.doUnmock('pg');
  vi.doUnmock('../../scripts/testing/bootstrap-reserva');
  vi.doUnmock('../../src/testing/proveedor-conexiones-reservadas');
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  { estado: 'E', respuestaServidor: true, revierte: true },
  { estado: 'I', respuestaServidor: true, revierte: false },
  { estado: 'E', respuestaServidor: false, revierte: false },
])('CA-9/CA-AD-2: estado $estado con ErrorResponse=$respuestaServidor', async ({ estado, respuestaServidor, revierte }) => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'test');
  const perdida = new AbortController();
  const retener = vi.fn();
  const error = Object.assign(new Error('Fallo simulado'), { code: '23503' });
  const catalogo = {
    database: inventario.destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
    superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
    heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
  };
  const cliente = Object.assign(new EventEmitter(), {
    connection: new EventEmitter(),
    release: vi.fn(),
    async query(sql: string) {
      if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
      if (sql === borrar) {
        if (respuestaServidor) cliente.connection.emit('errorMessage', error);
        setImmediate(() => cliente.connection.emit('readyForQuery', { status: estado }));
        throw error;
      }
      if (sql.includes('inet_server_addr')) {
        return { rows: [{ ip: inventario.direccionPostgres, puerto: 5432, base: inventario.destino.base }] };
      }
      return { rows: [catalogo] };
    },
  });
  const query = vi.spyOn(cliente, 'query');
  const conectar = vi.fn(async () => cliente);
  vi.doMock('pg', () => ({ Pool: class extends EventEmitter {
    connect = conectar;
    async end() {}
  } }));
  let instalado: InstalacionProveedorReservado | undefined;
  const errores: unknown[] = [];
  vi.doMock('../../src/testing/proveedor-conexiones-reservadas', async importar => {
    const real = await importar<typeof import('../../src/testing/proveedor-conexiones-reservadas')>();
    return { ...real, instalarProveedorReservado: (config: InstalacionProveedorReservado) => { instalado = config; } };
  });
  vi.doMock('../../scripts/testing/bootstrap-reserva', async importar => {
    const real = await importar<typeof import('../../scripts/testing/bootstrap-reserva')>();
    type Arrancar = typeof real.arrancarParticipante;
    const arrancarParticipante: Arrancar = (entrada, efectos) => real.arrancarParticipante(entrada, {
      ...efectos,
      async cargarSuite() {
        const { crearPoolReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
        const pool = crearPoolReservado({ ...instalado!, proposito: 'limpieza' });
        const prestamo = await pool.connect();
        try {
          await prestamo.query('BEGIN');
          await prestamo.query(borrar, [101]);
        } catch (causa) {
          errores.push(causa);
          try { await prestamo.query('ROLLBACK'); } catch (reversion) { errores.push(reversion); }
        } finally {
          prestamo.release();
          await pool.end();
        }
      },
    });
    return { ...real, arrancarParticipante };
  });
  const { ejecutarParticipanteCatalogoPostgres } = await import('../../scripts/testing/caso-piloto-catalogo');
  const solicitud: EntradaParticipante['solicitud'] = {
    destino: inventario.destino, ejecucion: 'piloto-uno', proceso: { pid: 42, inicio: 'uno' }, modo: 'test',
    seleccion: ['tests/integration/catalogo-variedades.integration.test.ts'], capacidades: ['leer'],
  };
  const recorrido = ejecutarParticipanteCatalogoPostgres({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } }, {
    desconexion: perdida.signal,
    async solicitar(participante) { return { aceptada: true, participante }; },
  }, inventario, 'ficticia', {
    contexto: { destino: inventario.destino, ruta: inventario.ruta,
      ejecucion: solicitud.ejecucion, participante: '42', usuario: catalogo.username },
    async acreditarParticipante() { return !perdida.signal.aborted; },
    puertos: {
      sesion: { perdida: perdida.signal, async comprobar() { return 'vigente'; }, invalidar() { perdida.abort(); } },
      retenerBarrera: retener,
      diagnosticar() {},
    },
  });

  // CA-11: una escritura incierta impide un cierre exitoso.
  if (revierte) {
    await expect(recorrido).resolves.toBeUndefined();
  } else {
    await expect(recorrido).rejects.toThrow(
      'No se pudo acreditar el participante de CA-1.',
    );
  }

  expect(perdida.signal.aborted).toBe(!revierte);
  expect(conectar).toHaveBeenCalledOnce();
  expect.soft(query.mock.calls.map(([sql]) => sql).filter(sql => [borrar, 'BEGIN', 'ROLLBACK'].includes(sql)))
    .toEqual(revierte ? ['BEGIN', borrar, 'ROLLBACK'] : ['BEGIN', borrar]);
  expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
  if (revierte) {
    expect.soft(errores).toEqual([error]);
    expect.soft(retener).not.toHaveBeenCalled();
  } else {
    expect.soft(errores[0]).toHaveProperty('cause', error);
    expect.soft(retener).toHaveBeenCalledWith('escritura-incierta');
  }
});
