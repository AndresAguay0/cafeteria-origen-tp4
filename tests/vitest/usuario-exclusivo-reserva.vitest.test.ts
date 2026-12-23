import { randomBytes } from 'node:crypto';
import { Socket } from 'node:net';
import { isDeepStrictEqual } from 'node:util';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import type { QueryResult, QueryResultRow } from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
import type { Sesion, UsuarioSesion } from '../../src/tipos';

const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
const username = `fx_${uuid}`;
const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: '127.0.0.1', puerto: 15432 };
const usuario = 'origen_test_app';
const catalogo: EstadoPrivilegiosTesting = {
  database: destino.base, username: usuario, session_username: usuario, superuser: false,
  createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};

let bloquearRed: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.resetModules();
  for (const nombre of Object.keys(process.env)) {
    if (/^(DB_|PG|TEST_|SESSION_|NODE_ENV$)/i.test(nombre)) vi.stubEnv(nombre, undefined);
  }
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('DB_HOST', ruta.host);
  vi.stubEnv('DB_PORT', String(ruta.puerto));
  vi.stubEnv('DB_NAME', destino.base);
  vi.stubEnv('DB_USER', usuario);
  for (const nombre of ['DB_PASSWORD', 'SESSION_SECRET', 'TEST_RESET_TOKEN', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) {
    vi.stubEnv(nombre, randomBytes(32).toString('hex'));
  }
  bloquearRed = vi.spyOn(Socket.prototype, 'connect').mockImplementation(() => {
    throw new Error('Acceso real de red bloqueado.');
  });
});

afterEach(() => {
  try {
    expect(bloquearRed).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});

type Fila = { id: number; username: string; password: string; rol: string };
type Envio = { cliente: number; proposito?: PropositoOperacion; sql: string; parametros: readonly unknown[] };
type IdentidadSesion = Pick<UsuarioSesion, 'id' | 'username'>;

function iniciarSesion(
  crearSesion: typeof import('../../src/middleware/sesion').crearSesion,
  { id, username }: IdentidadSesion,
  emitirCookie: Response['cookie'] = vi.fn(),
) {
  return crearSesion({ headers: {} } as Request, { cookie: emitirCookie } as Response, {
    id, username, rol: 'barista', nombre: null,
  });
}

async function preparar(opciones: {
  otraAcreditacion?: boolean;
  otroDestino?: boolean;
  capacidades?: readonly PropositoOperacion[];
  errorAlta?: Error;
  errorBaja?: Error;
} = {}) {
  const { crearSesion, sesiones } = await import('../../src/middleware/sesion');
  const contexto: ContextoOperaciones = {
    ejecucion: 'ejecucion-simulada', participante: 'participante-simulado', destino, ruta, usuario,
    capacidades: opciones.capacidades ?? ['peticion', 'preparacion', 'limpieza'],
  };
  const acreditado = opciones.otraAcreditacion ? { ...contexto, ejecucion: 'otra-ejecucion' } : contexto;
  const anterior: Fila = { id: 3, username: 'usuario-anterior', password: 'hash-anterior', rol: 'cliente' };
  const filas = new Map([[anterior.id, anterior]]);
  const envios: Envio[] = [];
  const sesionesAlEnviarBaja: { id: unknown; sesiones: ReadonlyMap<string, Sesion> }[] = [];
  const perdida = new AbortController();
  const retenerBarrera = vi.fn();
  const identificar = vi.fn(async () => ({
    destino: opciones.otroDestino ? { ...destino, instancia: 'otra-instancia' } : destino, ruta,
  }));
  const acreditarParticipante = vi.fn(async (solicitado: ContextoOperaciones) =>
    !perdida.signal.aborted && isDeepStrictEqual(solicitado, acreditado));
  const autorizaciones = new Map<number, PropositoOperacion>();
  const registrados = new WeakMap<ConexionReservada, number>();
  const liberaciones: number[] = [];
  let clienteDeCatalogo: number | undefined;
  let serial = 0;
  let siguienteIdUsuario = 7;

  const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
  instalarProveedorReservado({
    contexto, proposito: 'peticion', acreditarParticipante,
    puertos: {
      sesion: {
        perdida: perdida.signal,
        async comprobar({ contexto: solicitado, cliente, proposito }) {
          const efectivo = clienteDeCatalogo;
          clienteDeCatalogo = undefined;
          if (efectivo === undefined || !await acreditarParticipante(solicitado)) return 'no-registrado';
          if (registrados.has(cliente) && registrados.get(cliente) !== efectivo) return 'no-registrado';
          registrados.set(cliente, efectivo);
          if (!acreditado.capacidades.includes(proposito)) return 'denegado';
          autorizaciones.set(efectivo, proposito);
          return 'vigente';
        },
        invalidar: motivo => perdida.abort(motivo),
      },
      retenerBarrera,
      diagnosticar() {},
    },
    async adquirir(): Promise<ClienteProveedorReservado> {
      const cliente = ++serial;
      return {
        identificar,
        async consultarCatalogo() {
          clienteDeCatalogo = cliente;
          return { rows: [catalogo] };
        },
        async query<R extends QueryResultRow>(texto: string, parametros: readonly unknown[]): Promise<QueryResult<R>> {
          const sql = texto.trim().replace(/\s+/g, ' ').toLowerCase();
          const proposito = autorizaciones.get(cliente);
          autorizaciones.delete(cliente);
          envios.push({ cliente, proposito, sql, parametros });
          if (perdida.signal.aborted || proposito === undefined) throw new Error('Envío sin autorización del cliente efectivo.');

          const comando = sql.split(' ', 1)[0];
          let rows: Fila[];
          if (comando === 'insert' && sql.startsWith('insert into usuarios ')) {
            const [nombre, hash, rol] = parametros;
            if (typeof nombre !== 'string' || typeof hash !== 'string' || typeof rol !== 'string') {
              throw new Error('Faltan los parámetros del alta.');
            }
            const fila = { id: siguienteIdUsuario++, username: nombre, password: hash, rol };
            filas.set(fila.id, fila);
            if (opciones.errorAlta) throw opciones.errorAlta;
            rows = [fila];
          } else if (/^(select .+ from|delete from) usuarios where /.test(sql)) {
            const condiciones = [...sql.matchAll(/\b(id|username|password)\s*=\s*\$(\d+)/g)];
            if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada.');
            rows = [...filas.values()].filter(fila => {
              const coincidencias = condiciones.map(([, campo, indice]) =>
                fila[campo as 'id' | 'username' | 'password'] === parametros[Number(indice) - 1]);
              return sql.includes(' or ') ? coincidencias.some(Boolean) : coincidencias.every(Boolean);
            });
            if (comando === 'delete') {
              sesionesAlEnviarBaja.push({ id: parametros[0], sesiones: structuredClone(sesiones) });
              if (opciones.errorBaja) throw opciones.errorBaja;
              for (const fila of rows) filas.delete(fila.id);
            }
          } else {
            throw new Error(`Operación fuera del puerto simulado: ${comando}.`);
          }
          // Las filas simuladas contienen los campos que necesita la fixture.
          return { rows: rows as unknown as R[], rowCount: rows.length, command: comando, oid: 0, fields: [] };
        },
        liberar() { liberaciones.push(cliente); },
      };
    },
  });

  const { conUsuarioExclusivo } = await import('../usuario-exclusivo');
  return {
    conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
    sesiones, sesionesAlEnviarBaja, abrirSesion: iniciarSesion.bind(undefined, crearSesion),
    adquisiciones: () => serial,
    escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
    perdida: perdida.signal,
    perder: () => perdida.abort('canal'),
  };
}

it.each([
  ['normal', undefined],
  ['por error', new Error('Falló el callback de la fase simulada.')],
] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
  const reserva = await preparar();
  const { pool } = await import('../../src/db');
  const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
  const acceso = obtenerAccesoFixtureUsuario(pool);
  if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');

  const sql = 'SELECT id FROM usuarios WHERE username = $1';
  const parametros = [reserva.anterior.username];
  const operar = vi.fn(async (cliente: ConexionFixtureUsuario) => {
    const resultado = await cliente.query<{ id: number }>(sql, parametros);
    expect(resultado.rows.map(fila => fila.id)).toEqual([reserva.anterior.id]);
    if (errorOriginal) throw errorOriginal;
  });
  const fase = acceso.conConsultas('preparacion', {
    host: ruta.host, port: ruta.puerto, database: destino.base, usuario,
  }, operar);
  if (errorOriginal) await expect(fase).rejects.toBe(errorOriginal);
  else await expect(fase).resolves.toBeUndefined();

  expect(reserva.perdida.aborted).toBe(false);
  expect(reserva.adquisiciones()).toBe(1);
  expect(reserva.envios).toHaveLength(1);
  expect(reserva.envios[0].proposito).toBe('preparacion');

  const [[conservado]] = operar.mock.calls;
  const [reutilizacion] = await Promise.allSettled([conservado.query(sql, parametros)]);

  expect.soft(reutilizacion.status, 'La consulta fuera de fase debe rechazarse').toBe('rejected');
  expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fase').toBe(1);
  expect(reserva.envios, 'Despachos después de la fase').toHaveLength(1);
});

it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
  const reserva = await preparar();
  const caso = vi.fn(async (identidad: { id: number; username: string; password: string }) => {
    expect(identidad).toMatchObject({ id: 7, username });
    const efectiva = reserva.filas.get(identidad.id);
    expect(efectiva).toMatchObject({ id: identidad.id, username, rol: 'barista' });
    expect(await bcrypt.compare(identidad.password, efectiva?.password ?? '')).toBe(true);
  });

  await reserva.conUsuarioExclusivo('barista', caso, { uuid });

  expect(caso).toHaveBeenCalledTimes(1);
  const [alta, baja] = reserva.escrituras();
  expect(reserva.escrituras()).toHaveLength(2);
  expect(alta).toMatchObject({ proposito: 'preparacion', sql: expect.stringMatching(/returning\s+id/) });
  expect(baja).toMatchObject({ proposito: 'limpieza', parametros: [7, username, alta.parametros[1]] });
  expect(baja.sql).toMatch(/where id\s*=\s*\$1 and username\s*=\s*\$2 and password\s*=\s*\$3$/);
  const indiceAlta = reserva.envios.indexOf(alta);
  const indiceBaja = reserva.envios.indexOf(baja);
  const lectura = expect.stringMatching(/^select /);
  expect(reserva.envios.slice(0, indiceAlta)).toContainEqual(expect.objectContaining({
    proposito: 'preparacion', sql: lectura, parametros: [username],
  }));
  expect(reserva.envios.slice(indiceAlta + 1, indiceBaja)).toContainEqual(expect.objectContaining({
    proposito: 'limpieza', sql: lectura, parametros: [username, alta.parametros[1]],
  }));
  expect(reserva.envios.slice(indiceBaja + 1)).toContainEqual(expect.objectContaining({
    proposito: 'limpieza', sql: lectura, parametros: [7, username],
  }));
  expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
  expect(reserva.retenerBarrera).not.toHaveBeenCalled();
  for (const cliente of new Set(reserva.envios.map(envio => envio.cliente))) {
    expect(reserva.liberaciones.filter(liberado => liberado === cliente)).toHaveLength(1);
  }
});

it.each([
  ['con acreditación ajena', { otraAcreditacion: true }],
  ['con destino efectivo incompatible', { otroDestino: true }],
  ['sin capacidad de preparación', { capacidades: ['peticion', 'limpieza'] as const }],
  ['sin capacidad de limpieza', { capacidades: ['peticion', 'preparacion'] as const }],
] as const)('CA-AM-3: rechaza antes de escribir %s', async (_, opciones) => {
  const reserva = await preparar(opciones);
  const caso = vi.fn(async () => {});
  const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);

  expect(caso).not.toHaveBeenCalled();
  expect(reserva.escrituras()).toEqual([]);
  expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
  if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticipante).toHaveBeenCalled();
  else if ('otroDestino' in opciones) expect(reserva.identificar).toHaveBeenCalled();
  else expect(fallo).toHaveProperty('message', expect.stringMatching(/capacidad|autorizaci[oó]n|autorizad[ao]/i));
  expect(fallo).toBeInstanceOf(Error);
});

it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
  const reserva = await preparar();
  const caso = vi.fn(async () => { reserva.perder(); });

  await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

  expect(caso).toHaveBeenCalledTimes(1);
  expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
  expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
  expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
});

it('CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera', async () => {
  const reserva = await preparar();
  const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
  const abrirSesion = vi.fn(reserva.abrirSesion);
  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    abrirSesion(identidad);
    reserva.filas.set(ajena.id, ajena);
  });

  await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

  expect(caso).toHaveBeenCalledTimes(1);
  const sid = abrirSesion.mock.results[0].value;
  expect(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id: ajena.id, username });
  expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
  expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena]);
  expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
});

it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
  const reserva = await preparar({ errorAlta: new Error('Se perdió la respuesta del alta.') });
  const caso = vi.fn(async () => {});

  await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

  expect(caso).not.toHaveBeenCalled();
  const [alta] = reserva.escrituras();
  expect(reserva.escrituras()).toHaveLength(1);
  expect(alta.proposito).toBe('preparacion');
  expect(reserva.envios.at(-1)).toBe(alta);
  expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
  expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
});

it('CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos', async () => {
  const reserva = await preparar();
  reserva.abrirSesion(reserva.anterior);
  const anteriores = structuredClone(reserva.sesiones);
  const interior = vi.fn(async (identidad: IdentidadSesion) => {
    reserva.abrirSesion(identidad);
    reserva.abrirSesion(identidad);
  });
  const exterior = vi.fn(async (identidad: IdentidadSesion) => {
    reserva.abrirSesion(identidad);
    reserva.abrirSesion(identidad);
    const antesDelInterior = structuredClone(reserva.sesiones);

    await reserva.conUsuarioExclusivo('barista', interior);

    expect.soft(reserva.sesionesAlEnviarBaja[0], 'Al enviar el DELETE del caso interior').toEqual({
      id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
    });
    expect.soft(reserva.sesiones, 'Después del caso interior').toEqual(antesDelInterior);
  });

  await reserva.conUsuarioExclusivo('barista', exterior, { uuid });

  expect.soft(reserva.sesionesAlEnviarBaja[1], 'Al enviar el DELETE del caso exterior').toEqual({
    id: exterior.mock.calls[0][0].id, sesiones: anteriores,
  });
  expect.soft(reserva.sesiones, 'Después de ambos casos').toEqual(anteriores);
  expect(reserva.sesionesAlEnviarBaja).toHaveLength(2);
  expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
  expect(reserva.retenerBarrera).not.toHaveBeenCalled();
});

it('CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie', async () => {
  const reserva = await preparar();
  const errorOriginal = new Error('Se perdió la respuesta del login simulado.');
  const emitirCookie = vi.fn(() => {
    expect(reserva.sesiones.size).toBe(2);
    throw errorOriginal;
  });
  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    reserva.abrirSesion(identidad);
    reserva.abrirSesion(identidad, emitirCookie);
  });

  await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toBe(errorOriginal);

  expect(emitirCookie).toHaveBeenCalledTimes(1);
  expect.soft(reserva.sesionesAlEnviarBaja, 'Sesiones al enviar el DELETE').toEqual([
    { id: caso.mock.calls[0][0].id, sesiones: new Map() },
  ]);
  expect.soft(reserva.sesiones.size, 'Sesiones después de propagar el error').toBe(0);
  expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
  expect(reserva.retenerBarrera).not.toHaveBeenCalled();
});

it.each([
  ['ID propio y username ajeno', (propia: IdentidadSesion, ajena: IdentidadSesion) =>
    ({ id: propia.id, username: ajena.username })],
  ['username propio e ID ajeno', (propia: IdentidadSesion, ajena: IdentidadSesion) =>
    ({ id: ajena.id, username: propia.username })],
] as const)('CA-AM-4: conserva la barrera ante una sesión con %s', async (_, contradecir) => {
  const reserva = await preparar();
  const abrirSesion = vi.fn(reserva.abrirSesion);
  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    abrirSesion(contradecir(identidad, reserva.anterior));
  });

  await expect.soft(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toBeInstanceOf(Error);

  const [identidad] = caso.mock.calls[0];
  expect.soft(reserva.sesiones.get(abrirSesion.mock.results[0].value)?.usuario).toMatchObject(
    contradecir(identidad, reserva.anterior),
  );
  expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqual([]);
  expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject({
    id: identidad.id, username: identidad.username,
  });
  expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
});

it('CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza', async () => {
  const reserva = await preparar();
  const errorOriginal = new Error('Falló el caso simulado.');
  const abrirSesion = vi.fn(reserva.abrirSesion);
  const borrar = reserva.sesiones.delete.bind(reserva.sesiones);
  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    const sid = abrirSesion(identidad);
    // Simula una retirada que informa éxito pero deja la sesión en el Map real.
    vi.spyOn(reserva.sesiones, 'delete').mockImplementation(clave => clave === sid || borrar(clave));
    throw errorOriginal;
  });

  const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);

  expect.soft(fallo, 'Errores del caso y de limpieza').toBeInstanceOf(AggregateError);
  if (fallo instanceof AggregateError) {
    expect(fallo.errors).toEqual([errorOriginal, expect.any(Error)]);
    expect(fallo.errors[0]).toBe(errorOriginal);
    expect(fallo.errors[1]).not.toBe(errorOriginal);
  }
  const [{ id, username }] = caso.mock.calls[0];
  const sid = abrirSesion.mock.results[0].value;
  expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión propia').toHaveBeenCalledWith(sid);
  expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, username });
  expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una sesión residual').toEqual([]);
  expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toMatchObject({ id, username });
  expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
});

it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
  const errorCaso = new Error('Falló el caso simulado.');
  const errorBaja = new Error('Se perdió la respuesta de la baja.');
  const reserva = await preparar({ errorBaja });

  const fallo: unknown = await reserva.conUsuarioExclusivo('barista', async () => { throw errorCaso; }, { uuid })
    .catch(error => error);

  expect(fallo).toBeInstanceOf(AggregateError);
  if (fallo instanceof AggregateError) {
    expect(fallo.errors).toHaveLength(2);
    expect(fallo.errors[0]).toBe(errorCaso);
    const limpieza: unknown = fallo.errors[1];
    expect(limpieza instanceof Error && limpieza.cause !== undefined ? limpieza.cause : limpieza).toBe(errorBaja);
  }
  expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion', 'limpieza']);
  expect(reserva.envios.at(-1)).toBe(reserva.escrituras().at(-1));
  expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
  expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
});
