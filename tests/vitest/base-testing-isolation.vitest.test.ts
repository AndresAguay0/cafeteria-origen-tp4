import { randomBytes } from 'node:crypto';
import { buildSchema } from 'graphql';
import { expect, it, vi } from 'vitest';
import { crearApp } from '../../src/app';
import config from '../../src/config';
import { pool } from '../../src/db';
import * as apollo from '../../src/graphql/servidor';
import { arrancarServidorTesting, type DependenciasArranqueTesting } from '../../src/testing/arranque';
import {
  ejecutarOperacionTesting, verificarPrivilegiosTesting,
  type ClienteTesting, type EstadoPrivilegiosTesting, type DependenciasOperacionTesting,
} from '../../src/testing/aislamiento';
import { crearContextoMock } from './helpers/doubles';

it.each(['development', 'production', undefined])(
  'CA-1: crearApp sin opciones excluye ambas mutaciones con NODE_ENV=%s',
  async (modo) => {
    const anterior = config.nodeEnv;
    const fabrica = vi.spyOn(apollo, 'iniciarApolloParaExpress');
    const conectar = vi.spyOn(pool, 'connect');
    const consultar = vi.spyOn(pool, 'query');
    try {
      vi.stubEnv('NODE_ENV', modo);
      config.nodeEnv = modo ?? 'development';
      const app = crearApp();
      try {
        const { servidor } = fabrica.mock.results[0].value;
        const [opciones] = fabrica.mock.calls[0];
        const campos = buildSchema(opciones.typeDefs).getMutationType()?.getFields();
        expect(campos).toBeDefined();
        const mapas = Array.isArray(opciones.resolvers) ? opciones.resolvers : [opciones.resolvers];
        for (const nombre of ['resetear', 'sembrar']) {
          expect(campos).not.toHaveProperty(nombre);
          for (const mapa of mapas) expect(mapa).not.toHaveProperty(['Mutation', nombre]);
          const { body } = await servidor.executeOperation(
            { query: `mutation { ${nombre} }` }, { contextValue: crearContextoMock() }
          );
          expect(body).toMatchObject({
            kind: 'single',
            singleResult: { errors: [{ extensions: { code: 'BAD_USER_INPUT' } }] },
          });
          if (body.kind === 'single') expect(body.singleResult.data).toBeUndefined();
        }
        expect(conectar).not.toHaveBeenCalled();
        expect(consultar).not.toHaveBeenCalled();
      } finally {
        await app.detenerApollo();
      }
    } finally {
      config.nodeEnv = anterior;
      vi.unstubAllEnvs();
    }
  }
);

const secreto = () => randomBytes(32).toString('hex');
const valido = {
  NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '5432',
  DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: secreto(),
  TEST_RESET_TOKEN: secreto(), SESSION_SECRET: secreto(),
  TEST_CLIENT_PASSWORD: secreto(), TEST_BARISTA_PASSWORD: secreto(),
};
const seguro: EstadoPrivilegiosTesting = {
  database: valido.DB_NAME, username: valido.DB_USER, session_username: valido.DB_USER,
  superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};

function escenario(rows: EstadoPrivilegiosTesting[] = [seguro]) {
  const eventos: string[] = [];
  const consultas: string[] = [];
  const cliente: ClienteTesting = {
    async query(sql) {
      const orden = sql.trim().split(/[\s;]/)[0].toUpperCase();
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(orden)) {
        eventos.push(orden);
        return { rows: [] };
      }
      consultas.push(sql);
      if (eventos.at(-1) !== 'verificar') eventos.push('verificar');
      return { rows };
    },
    release() { eventos.push('liberar'); },
  };
  const adquirirCliente = async () => {
    eventos.push('adquirir');
    return cliente;
  };
  const arranque: DependenciasArranqueTesting = {
    adquirirCliente,
    async inicializarBase() { eventos.push('bootstrap'); },
    async escribir() { eventos.push('escribir'); },
    escuchar() { eventos.push('escuchar'); },
  };
  const escribir = vi.fn(async (_cliente: ClienteTesting) => { eventos.push('escribir'); });
  const operacion: DependenciasOperacionTesting = {
    adquirirCliente, escribir, token: valido.TEST_RESET_TOKEN, tokenEsperado: valido.TEST_RESET_TOKEN,
    databaseEsperada: valido.DB_NAME, usernameEsperado: valido.DB_USER,
  };
  function comprobarConsultas(completa = false) {
    const sql = consultas.join(' ').toLowerCase();
    expect(sql).toMatch(/\bcurrent_database\s*\(\s*\)/);
    expect(sql).toMatch(/\bcurrent_user\b/);
    expect(sql).toMatch(/\bsession_user\b/);
    if (completa) {
      expect(sql).toMatch(/\bpg_roles\b/);
      expect(sql).toMatch(/\b(pg_has_role|pg_auth_members)\b/);
      expect(sql).toMatch(/has_\w+_privilege|aclexplode|relacl|role_table_grants/);
    }
    expect(sql).not.toMatch(/\b(insert\s+into|update\s+\w+\s+set|delete\s+from|truncate\s+\w+)\b/);
  }
  return { cliente, eventos, arranque, operacion, escribir, comprobarConsultas };
}

const invalidos: [string, string, string | undefined][] = [
  ...Object.keys(valido).flatMap((clave): [string, string, string | undefined][] => [
    [clave, 'ausente', undefined], [clave, 'vacío', ''], [clave, 'en blanco', '   '],
  ]),
  ['NODE_ENV', 'desarrollo', 'development'],
  ['DB_HOST', 'default', 'db'], ['DB_HOST', 'alias no autorizado', 'localhost'],
  ['DB_NAME', 'desarrollo', 'origen'], ['DB_USER', 'desarrollo', 'origen_app'],
  ...['0', '-1', '65536', '1.5', '5432x', 'NaN'].map((p): [string, string, string] =>
    ['DB_PORT', p, p]),
  ['TEST_RESET_TOKEN', 'corto', 'a'.repeat(63)],
  ['TEST_RESET_TOKEN', 'largo', 'a'.repeat(65)],
  ['TEST_RESET_TOKEN', 'no hexadecimal', 'g'.repeat(64)],
  ['SESSION_SECRET', 'igual al token', valido.TEST_RESET_TOKEN],
];

async function exigirFalloSeguro(promesa: Promise<void>, entorno: Record<string, string | undefined>) {
  const error: unknown = await promesa.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(Error);
  if (!(error instanceof Error)) return;
  expect(error.message).not.toMatch(/CA_BASE_TESTING_|NOT_IMPLEMENTAD/);
  expect(error.message.trim()).not.toBe('');
  for (const [clave, valor] of Object.entries(entorno)) {
    if (clave !== 'NODE_ENV' && valor && valor.trim().length >= 2) {
      expect(error.message).not.toContain(valor);
    }
  }
}

it.each(invalidos)('CA-2: %s %s impide el arranque', async (clave, motivo, valor) => {
  const entorno: Record<string, string | undefined> = { ...valido };
  if (motivo === 'ausente') delete entorno[clave];
  else entorno[clave] = valor;
  const { arranque, eventos } = escenario();
  await exigirFalloSeguro(arrancarServidorTesting(entorno, arranque), entorno);
  expect(eventos).toEqual([]);
});

it.each(['127.0.0.1', 'db-test'])('CA-2: verifica %s antes de escuchar sin bootstrap', async (host) => {
  const caso = escenario();
  await arrancarServidorTesting({ ...valido, DB_HOST: host }, caso.arranque);
  caso.comprobarConsultas(true);
  expect(caso.eventos.filter(e => e !== 'liberar')).toEqual(['adquirir', 'verificar', 'escuchar']);
  expect(caso.eventos.filter(e => e === 'liberar')).toHaveLength(1);
});

it.each([
  ['ausente', undefined], ['mal formado', 'g'.repeat(64)],
  ['distinto de formato válido', secreto()],
])('CA-3: token %s bloqueado sin conexión', async (_, token) => {
  const { operacion, eventos } = escenario();
  await expect(ejecutarOperacionTesting({ ...operacion, token })).rejects.toMatchObject({
    extensions: { code: 'FORBIDDEN' },
  });
  expect(eventos).toEqual([]);
});

const rechazos: [string, EstadoPrivilegiosTesting[]][] = [
  ['sin filas', []], ['identidad ambigua', [seguro, { ...seguro, username: 'otro' }]],
  ...(['database', 'username', 'session_username'] as const).flatMap(
    (campo): [string, EstadoPrivilegiosTesting[]][] => [
      [campo + ' ausente', [{ ...seguro, [campo]: null }]],
      [campo + ' distinto', [{ ...seguro, [campo]: 'otro' }]],
    ]
  ),
  ...(['superuser', 'createdb', 'createrole', 'replication', 'bypassrls',
    'heredaPrivilegiosIncompatibles', 'grantsFueraDeTesting'] as const).map(
    (campo): [string, EstadoPrivilegiosTesting[]] => [campo, [{ ...seguro, [campo]: true }]]
  ),
];

it.each(rechazos)('CA-2: %s impide escuchar', async (_, filas) => {
  const caso = escenario(filas);
  await exigirFalloSeguro(arrancarServidorTesting(valido, caso.arranque), valido);
  expect(caso.eventos).toEqual(['adquirir', 'verificar', 'liberar']);
  caso.comprobarConsultas();
});

it.each(rechazos)('CA-4: verificación rechaza %s', async (_, filas) => {
  const caso = escenario(filas);
  await expect(verificarPrivilegiosTesting(caso.cliente, valido.DB_NAME, valido.DB_USER))
    .rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
  caso.comprobarConsultas();
});

it.each(rechazos)('CA-4: revierte sin escribir ante %s', async (_, filas) => {
  const caso = escenario(filas);
  await expect(ejecutarOperacionTesting(caso.operacion))
    .rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
  expect(caso.eventos).toEqual(['adquirir', 'BEGIN', 'verificar', 'ROLLBACK', 'liberar']);
  caso.comprobarConsultas();
});

it.each(['COMMIT', 'ROLLBACK'])('CA-4: mismo cliente hasta %s y liberación', async (fin) => {
  const caso = escenario();
  if (fin === 'ROLLBACK') {
    caso.escribir.mockImplementationOnce(async () => {
      caso.eventos.push('escribir');
      throw new Error('Fallo sintético de escritura');
    });
    await expect(ejecutarOperacionTesting(caso.operacion)).rejects.toThrow('Fallo sintético de escritura');
  } else {
    await ejecutarOperacionTesting(caso.operacion);
  }
  expect(caso.eventos).toEqual(['adquirir', 'BEGIN', 'verificar', 'escribir', fin, 'liberar']);
  expect(caso.escribir.mock.calls[0][0]).toBe(caso.cliente);
  caso.comprobarConsultas(true);
});
