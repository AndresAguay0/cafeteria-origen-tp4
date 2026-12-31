import type { QueryResultRow } from 'pg';
import { beforeEach, expect, it, vi } from 'vitest';
import type { HttpCasoSeguridad, PuertosAdmisionSeguridad } from '../../scripts/testing/admision-seguridad';
import { arrancarParticipante, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import { sesiones } from '../../src/middleware/sesion';
import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
import { conUsuarioExclusivo } from '../usuario-exclusivo';

vi.mock('../../src/db', () => ({ pool: Object.freeze({}) }));
vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({ obtenerAccesoFixtureUsuario: vi.fn() }));
vi.mock('../../src/testing/arranque', () => ({
  validarEntornoTesting: () => ({ host: '127.0.0.1', database: 'origen_test', usuario: 'origen_test_app' }),
}));
vi.mock('bcryptjs', () => ({ default: { hash: async () => 'hash-simulado' } }));

const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
const otroUuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe92';
const seleccion = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
  archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies',
  revision: 'revision-simulada', perfil: 'perfil-simulado',
};
const inventario = ['CA-1', 'CA-2', 'CA-3'].map(criterio => ({
  cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
  capacidad: 'sesion-cookies', criterio, tipo: 'caso' as const,
}));

beforeEach(() => {
  expect(process.env.NODE_ENV).toBe('test');
  expect(Object.keys(process.env).some(clave => /^DB_/i.test(clave))).toBe(false);
});

function preparar() {
  const traza: string[] = [];
  let usuario: { id: number; username: unknown } | undefined;
  const cliente: ConexionFixtureUsuario = {
    async query<R extends QueryResultRow>(sql: string, parametros: unknown[]) {
      let rows: object[] = [];
      let rowCount = 0;
      if (sql.startsWith('INSERT')) {
        usuario = { id: 7, username: parametros[0] };
        rows = [usuario];
        traza.push('alta');
      } else if (sql.startsWith('SELECT id, username') && usuario) {
        rows = [usuario];
      } else if (sql.startsWith('DELETE') && usuario) {
        usuario = undefined;
        rowCount = 1;
        traza.push('baja');
      }
      return { rows: rows as R[], rowCount: rowCount || rows.length, command: '', oid: 0, fields: [] };
    },
  };
  const conConsultas = vi.fn<NonNullable<ReturnType<typeof obtenerAccesoFixtureUsuario>>['conConsultas']>(
    async (finalidad, _entorno, operar) => {
      traza.push(finalidad);
      await operar(cliente);
    },
  );
  vi.mocked(obtenerAccesoFixtureUsuario).mockReturnValue({
    conConsultas,
    retener(motivo) { traza.push(`retener: ${motivo}`); },
  });

  const http: HttpCasoSeguridad = {
    almacenSesiones: sesiones,
    cerrarAdmision() { traza.push('cerrar admisión'); },
    async confirmarFinSolicitudes() { traza.push('fin solicitudes'); return 'confirmado'; },
    async confirmarFinTrabajoAsociado() { traza.push('fin trabajo asociado'); return 'confirmado'; },
    async limpiarDependencias() { traza.push('limpiar dependencias'); },
  };

  function arrancar(
    abrirCasoHttp: PuertosAdmisionSeguridad['abrirCasoHttp'], ejecutar: () => Promise<void>,
    ejecucion = 'ejecucion-simulada',
  ) {
    const entrada: EntradaParticipante = {
      entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
      solicitud: {
        ejecucion, proceso: { pid: 101, inicio: '123' }, modo: 'test',
        destino: { instancia: 'instancia-simulada', base: 'origen_test' },
        capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
      },
    };
    return arrancarParticipante(entrada, {
      canal: {
        desconexion: new AbortController().signal,
        async solicitar(participante) { return { aceptada: true, participante }; },
        async solicitarEscuchaPrivada(alcance) { return { autorizada: true, alcance }; },
      },
      admisionSeguridad: {
        inventario, modulosAutorizados: ['suite-simulada'], abrirCasoHttp,
        async acreditarGrafo(alcance) {
          return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] };
        },
        async escucharPrivado() { traza.push('escucha autorizada'); },
      },
      async instalarGuarda() {},
      async cargarSuite() {
        await ejecutar();
        return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
      },
    });
  }
  return { traza, arrancar, http, conConsultas, usuarioPresente: () => usuario !== undefined };
}

it('CA-19/CA-25: sin puerto HTTP la fixture reservada rechaza la preparación aunque la suite informe éxito', async () => {
  const { arrancar, traza, conConsultas } = preparar();
  const caso = vi.fn(async () => {});
  const salida = await arrancar(undefined, async () => {
    await expect(conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow(/puerto HTTP/);
  });

  expect(salida).toEqual({ codigoSalida: 1 });
  expect(traza).toEqual(['escucha autorizada']);
  expect(conConsultas).not.toHaveBeenCalled();
  expect(caso.mock.calls.length).toBe(0);
});

it('CA-19/CA-25: un puerto asignado a otro usuario y otra admisión no puede reutilizarse', async () => {
  const { arrancar, http, traza, conConsultas } = preparar();
  const abrir = vi.fn(() => http);
  const primera = await arrancar(abrir, () => conUsuarioExclusivo('barista', async () => {}, { uuid }));
  expect(primera.codigoSalida).toBe(0);
  expect(traza).toEqual([
    'escucha autorizada', 'preparacion', 'alta', 'cerrar admisión', 'fin solicitudes',
    'fin trabajo asociado', 'limpiar dependencias', 'limpieza', 'baja',
  ]);

  traza.length = 0;
  conConsultas.mockClear();
  const caso = vi.fn(async () => {});
  const segunda = await arrancar(abrir, () => conUsuarioExclusivo('barista', caso, { uuid: otroUuid }), 'otra-ejecucion');
  expect(segunda).toEqual({ codigoSalida: 1 });
  expect(abrir.mock.calls).toEqual([[`fx_${uuid}`], [`fx_${otroUuid}`]]);
  expect(traza).toEqual(['escucha autorizada']);
  expect(conConsultas).not.toHaveBeenCalled();
  expect(caso.mock.calls.length).toBe(0);
});

it('CA-20/CA-25: el rechazo al confirmar trabajo asociado retiene y bloquea la salida exitosa', async () => {
  const { arrancar, http, traza, usuarioPresente } = preparar();
  const puerto: HttpCasoSeguridad = {
    ...http,
    async confirmarFinTrabajoAsociado() {
      traza.push('rechazar evidencia de trabajo asociado');
      throw new Error('Fallo simulado de observación.');
    },
  };
  const salida = await arrancar(() => puerto, async () => {
    await expect(conUsuarioExclusivo('barista', async () => { traza.push('fin callback'); }, { uuid }))
      .rejects.toThrow(/drenaje HTTP/);
  });

  expect(salida).toEqual({ codigoSalida: 1 });
  expect(usuarioPresente()).toBe(true);
  expect(traza).toEqual([
    'escucha autorizada', 'preparacion', 'alta', 'fin callback', 'cerrar admisión',
    'fin solicitudes', 'rechazar evidencia de trabajo asociado', 'retener: limpieza-pendiente',
  ]);
});
