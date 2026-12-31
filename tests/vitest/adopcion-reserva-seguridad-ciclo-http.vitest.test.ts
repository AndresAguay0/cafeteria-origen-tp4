import { setImmediate } from 'node:timers/promises';
import type { Request, Response } from 'express';
import type { QueryResultRow } from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { arrancarParticipante, type EfectosBootstrap, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import type { HttpCasoSeguridad } from '../../scripts/testing/admision-seguridad';
import type { ConfirmacionCierre } from '../../scripts/testing/cierre-reserva';
import { crearSesion, sesiones } from '../../src/middleware/sesion';
import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
import type { UsuarioSesion } from '../../src/tipos';
import { conUsuarioExclusivo } from '../usuario-exclusivo';

vi.mock('../../src/db', () => ({ pool: Object.freeze({}) }));
vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({ obtenerAccesoFixtureUsuario: vi.fn() }));
vi.mock('../../src/testing/arranque', () => ({
  validarEntornoTesting: () => ({ host: '127.0.0.1', database: 'origen_test', usuario: 'origen_test_app' }),
}));

const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
const username = `fx_${uuid}`;
const ajeno = { id: 3, username: 'usuario-ajeno' };
const seleccion = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
  archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies',
  revision: 'revision-simulada', perfil: 'perfil-simulado',
};
const inventario = ['CA-1', 'CA-2', 'CA-3'].map(criterio => ({
  cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
  capacidad: 'sesion-cookies', criterio, tipo: 'caso' as const,
}));
const entrada: EntradaParticipante = {
  entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
  solicitud: {
    ejecucion: 'ejecucion-simulada', proceso: { pid: 101, inicio: '123' }, modo: 'test',
    destino: { instancia: 'instancia-simulada', base: 'origen_test' },
    capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
  },
};

type Identidad = Pick<UsuarioSesion, 'id' | 'username'>;

function iniciarSesion({ id, username }: Identidad, cookie: () => void = () => {}) {
  return crearSesion({ headers: {} } as Request, { cookie } as unknown as Response, {
    id, username, rol: 'barista', nombre: null,
  });
}

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

beforeEach(() => {
  expect(process.env.NODE_ENV).toBe('test');
  expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
});
afterEach(() => sesiones.clear());

function preparar() {
  const traza: string[] = [];
  const sidAjeno = iniciarSesion(ajeno);
  const sesionAjena = sesiones.get(sidAjeno);
  const retirar = sesiones.delete.bind(sesiones);
  vi.spyOn(sesiones, 'delete').mockImplementation(sid => {
    traza.push(sid === sidAjeno ? 'retirar sesión ajena' : 'retirar sesión propia');
    return retirar(sid);
  });
  let fila: (Identidad & { hash: string }) | undefined;
  const cliente: ConexionFixtureUsuario = {
    async query<R extends QueryResultRow>(texto: string, parametros: unknown[]) {
      const sql = texto.trim().replace(/\s+/g, ' ');
      const [primero, segundo, tercero] = parametros;
      let rows: Identidad[] = [];
      if (sql === 'SELECT id FROM usuarios WHERE username = $1') {
        if (fila && fila.username === primero) rows = [fila];
      } else if (sql.startsWith('INSERT INTO usuarios ') && primero === username && typeof segundo === 'string') {
        traza.push('alta de usuario');
        fila = { id: 7, username, hash: segundo };
        rows = [fila];
      } else if (sql === 'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2') {
        if (fila && fila.username === primero && fila.hash === segundo) rows = [fila];
      } else if (sql === 'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3' &&
                 fila && fila.id === primero && fila.username === segundo && fila.hash === tercero) {
        traza.push('baja de usuario');
        rows = [fila];
        fila = undefined;
      } else if (sql === 'SELECT id FROM usuarios WHERE id = $1 OR username = $2') {
        if (fila && (fila.id === primero || fila.username === segundo)) rows = [fila];
      } else {
        throw new Error('Operación no prevista por el puerto SQL simulado.');
      }
      return { rows: rows as unknown as R[], rowCount: rows.length, command: sql.split(' ', 1)[0], oid: 0, fields: [] };
    },
  };
  const acceso: NonNullable<ReturnType<typeof obtenerAccesoFixtureUsuario>> = {
    async conConsultas(finalidad, _entorno, operar) {
      traza.push(finalidad);
      await operar(cliente);
    },
    retener(motivo) { traza.push(`retener: ${motivo}`); },
  };
  vi.mocked(obtenerAccesoFixtureUsuario).mockReturnValue(acceso);
  return { traza, sidAjeno, sesionAjena, usuarioPresente: () => fila !== undefined };
}

function transporte(traza: string[], almacenSesiones = sesiones) {
  const liberarHandler = diferida<void>();
  const liberarAsociado = diferida<void>();
  const finHandler = diferida<ConfirmacionCierre>();
  const finAsociado = diferida<ConfirmacionCierre>();
  const peticionIniciada = diferida<void>();
  const clienteTerminado = diferida<void>();
  let admite = true;
  let trabajo = Promise.resolve();
  const http: HttpCasoSeguridad = {
    almacenSesiones,
    cerrarAdmision() {
      admite = false;
      traza.push('cerrar admisión HTTP');
    },
    confirmarFinSolicitudes: () => finHandler.promesa,
    confirmarFinTrabajoAsociado: () => finAsociado.promesa,
    async limpiarDependencias() { traza.push('limpiar dependencia del caso'); },
  };

  return {
    http, peticionIniciada, liberarHandler, liberarAsociado,
    iniciarLogin(identidad: Identidad) {
      traza.push('iniciar petición');
      iniciarSesion(identidad, () => { traza.push('emitir cookie sin entregarla'); });
      trabajo = Promise.all([
        liberarHandler.promesa.then(() => {
          traza.push('terminar handler');
          finHandler.resolver('confirmado');
        }),
        liberarAsociado.promesa.then(() => {
          iniciarSesion(identidad);
          traza.push('terminar trabajo asociado');
          finAsociado.resolver('confirmado');
        }),
      ]).then(() => undefined);
      peticionIniciada.resolver();
      return clienteTerminado.promesa;
    },
    perderRespuesta() {
      traza.push('perder respuesta', 'cerrar socket');
      clienteTerminado.resolver();
    },
    forzarCierre() { traza.push('forzar cierre del transporte'); },
    perderEvidencia() {
      traza.push('fin HTTP incierto');
      finHandler.resolver('incierto');
      finAsociado.resolver('incierto');
    },
    nuevaPeticion() {
      traza.push(admite ? 'admitir petición nueva' : 'denegar petición nueva');
      return admite;
    },
    async terminarTrabajoSimulado() {
      liberarHandler.resolver();
      liberarAsociado.resolver();
      await trabajo;
    },
  };
}

function ejecutar(
  traza: string[], http: HttpCasoSeguridad, caso: (identidad: Identidad) => Promise<void>,
) {
  const falloFixture = vi.fn<(error: unknown) => void>();
  const efectos: EfectosBootstrap = {
    canal: {
      desconexion: new AbortController().signal,
      async solicitar(participante) {
        traza.push('acreditar participante');
        return { aceptada: true, participante };
      },
      async solicitarEscuchaPrivada(alcance) {
        traza.push('autorizar escucha');
        return { autorizada: true, alcance };
      },
    },
    admisionSeguridad: {
      inventario, modulosAutorizados: ['suite-simulada'],
      async acreditarGrafo(alcance) {
        traza.push('acreditar grafo');
        return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] };
      },
      async escucharPrivado() { traza.push('escucha simulada'); },
      abrirCasoHttp(marca) {
        expect(marca).toBe(username);
        traza.push('abrir caso HTTP');
        return http;
      },
    },
    async instalarGuarda() { traza.push('instalar guarda'); },
    async cargarSuite() {
      traza.push('cargar suite simulada');
      try {
        await conUsuarioExclusivo('barista', caso, { uuid });
      } catch (error) {
        falloFixture(error);
        throw error;
      }
      return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
    },
  };
  return { salida: arrancarParticipante(entrada, efectos), falloFixture };
}

it('CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso', async () => {
  const { traza, sidAjeno, sesionAjena } = preparar();
  const discordante = new Map(sesiones);
  const { http } = transporte(traza, discordante);
  const caso = vi.fn(async () => { traza.push('ejecutar caso dependiente'); });
  const { salida } = ejecutar(traza, http, caso);

  expect(discordante === sesiones).toBe(false);
  expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
  expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoSalida: 1 });
  expect.soft(traza).not.toContain('ejecutar caso dependiente');
  expect.soft(traza).not.toContain('preparacion');
  expect.soft(traza).not.toContain('limpieza');
});

it('CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login', async () => {
  const { traza, sidAjeno, sesionAjena } = preparar();
  const red = transporte(traza);
  let propia: Identidad | undefined;
  const { salida } = ejecutar(traza, red.http, async identidad => {
    expect(identidad.username).toBe(username);
    propia = identidad;
    await red.iniciarLogin(identidad);
    traza.push('terminar callback');
  });
  const iniciada = await Promise.race([red.peticionIniciada.promesa.then(() => true), salida.then(() => false)]);
  expect(iniciada, traza.join(' → ')).toBe(true);

  try {
    expect([...sesiones.values()].some(({ usuario }) => usuario.id === propia?.id && usuario.username === username)).toBe(true);
    red.perderRespuesta();
    await setImmediate();
    expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → ')).toBeGreaterThan(traza.indexOf('terminar callback'));
    expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
    expect.soft(traza, 'Con el handler pendiente').not.toContain('limpieza');
    expect.soft(traza, 'Con el handler pendiente').not.toContain('limpiar dependencia del caso');
    expect.soft(traza, 'Con el handler pendiente').not.toContain('retirar sesión propia');

    red.liberarHandler.resolver();
    await setImmediate();
    expect.soft(traza, 'Con el trabajo asociado pendiente').not.toContain('limpieza');
    expect.soft(traza, 'Con el trabajo asociado pendiente').not.toContain('limpiar dependencia del caso');
  } finally {
    await red.terminarTrabajoSimulado();
  }

  expect.soft(await salida).toMatchObject({ codigoSalida: 0 });
  expect.soft(traza.filter(paso => [
    'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'terminar handler',
    'terminar trabajo asociado', 'limpiar dependencia del caso', 'retirar sesión propia', 'baja de usuario',
  ].includes(paso)), traza.join(' → ')).toEqual([
    'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'terminar handler',
    'terminar trabajo asociado', 'limpiar dependencia del caso',
    'retirar sesión propia', 'retirar sesión propia', 'baja de usuario',
  ]);
  expect.soft(sesiones.size).toBe(1);
  expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
});

it('CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original', async () => {
  const { traza, sidAjeno, sesionAjena, usuarioPresente } = preparar();
  const red = transporte(traza);
  const errorOriginal = new Error('El caso perdió la respuesta.');
  const { salida, falloFixture } = ejecutar(traza, red.http, async identidad => {
    await red.iniciarLogin(identidad);
    traza.push('fallar callback');
    throw errorOriginal;
  });
  const iniciada = await Promise.race([red.peticionIniciada.promesa.then(() => true), salida.then(() => false)]);
  expect(iniciada, traza.join(' → ')).toBe(true);

  try {
    red.perderRespuesta();
    await setImmediate();
    red.forzarCierre();
    expect.soft(traza, 'El cierre forzado no habilita la limpieza').not.toContain('limpieza');
    red.perderEvidencia();

    expect.soft(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
    const fallo: unknown = falloFixture.mock.calls[0]?.[0];
    expect.soft(fallo, 'El error debe incluir el fallo de drenaje').toBeInstanceOf(AggregateError);
    if (fallo instanceof AggregateError) {
      expect.soft(fallo.errors[0]).toBe(errorOriginal);
      expect.soft(fallo.errors[1]).toBeInstanceOf(Error);
      expect.soft(fallo.errors[1]).toHaveProperty('message', expect.stringMatching(/drenaje|trabajo HTTP/i));
    }
    expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza-pendiente');
    expect.soft(traza).not.toContain('limpiar dependencia del caso');
    expect.soft(traza).not.toContain('retirar sesión propia');
    expect.soft(traza).not.toContain('baja de usuario');
    expect.soft(usuarioPresente()).toBe(true);
    expect.soft([...sesiones.values()].some(({ usuario }) => usuario.username === username)).toBe(true);
    expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
  } finally {
    await red.terminarTrabajoSimulado();
  }
});
