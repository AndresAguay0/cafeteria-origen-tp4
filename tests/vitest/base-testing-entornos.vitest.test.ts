import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { matchesGlob, resolve } from 'node:path';
import { Client, Pool } from 'pg';
import { expect, it, vi } from 'vitest';
import configuracionVitest from '../../vitest.config';
import { arrancarServidorTesting } from '../../src/testing/arranque';
import type { ClienteTesting } from '../../src/testing/aislamiento';

const scripts: Record<string, string> = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
const generar = () => randomBytes(32).toString('hex');
const local = {
  NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '5432',
  DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: generar(),
  TEST_RESET_TOKEN: generar(), SESSION_SECRET: generar(),
  TEST_CLIENT_PASSWORD: generar(), TEST_BARISTA_PASSWORD: generar(),
};

it('CA-12: admite el destino local dedicado con puerto explícito sin depender de Docker', async () => {
  const cliente: ClienteTesting = {
    async query() {
      return { rows: [{
        database: local.DB_NAME, username: local.DB_USER, session_username: local.DB_USER,
        superuser: false, createdb: false, createrole: false, replication: false,
        bypassrls: false, heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
      }] };
    },
    release: vi.fn(),
  };
  const escuchar = vi.fn();
  await arrancarServidorTesting(local, { adquirirCliente: async () => cliente, escuchar });
  expect(cliente.release).toHaveBeenCalledOnce();
  expect(escuchar).toHaveBeenCalledOnce();
  expect(escuchar.mock.calls[0][1]).toBe('127.0.0.1');
});

it.each([
  ['DB_HOST', 'localhost'], ['DB_PORT', undefined], ['DB_NAME', 'origen'],
  ['DB_USER', 'origen_app'], ['DB_PASSWORD', undefined],
])('CA-12: rechaza %s ausente o no autorizado antes de conectar', async (campo, valor) => {
  const adquirirCliente = vi.fn(async (): Promise<never> => { throw new Error('Conexión inesperada'); });
  const escuchar = vi.fn();
  await expect(arrancarServidorTesting({ ...local, [campo]: valor }, { adquirirCliente, escuchar }))
    .rejects.toThrow();
  expect(adquirirCliente).not.toHaveBeenCalled();
  expect(escuchar).not.toHaveBeenCalled();
});

it('CA-12: existe un comando test:db separado para la integración local sin Docker', () => {
  expect(scripts['test:db']?.trim(), 'Falta el comando test:db de la tarea 4.5').toBeTruthy();
  expect(scripts['test:db']).not.toMatch(/\bdocker(?:-compose)?\b/);
  expect(scripts['test:db']).not.toBe(scripts.test);
});

it('CA-14: guard bloquea consultas y conexiones antes y después de restaurar mocks', async () => {
  if (process.env.CA14_HIJO === '1') {
    expect(process.env.NODE_ENV).toBe('test');
    expect(Object.keys(process.env).filter(k => k.startsWith('DB_'))).toEqual([]);
  }
  class SinRed extends Client {
    override connect(): Promise<Client> { throw new Error('El guard no interceptó el acceso'); }
  }
  const pool = new Pool({ Client: SinRed });
  try {
    for (const restaurar of [false, true]) {
      if (restaurar) vi.restoreAllMocks();
      await expect(pool.query('SELECT 1')).rejects.toThrow(/PostgreSQL están deshabilitadas/);
      await expect(pool.connect()).rejects.toThrow(/PostgreSQL están deshabilitadas/);
    }
  } finally {
    await pool.end();
  }
});

it.each([
  ['test', 'test:funcional-local', 'test'],
  ['test:todo', 'test:node:todo', 'development'],
])('CA-14: el agregador de %s conserva DB_* para Node y las elimina para Vitest', (nombre, suite, modo) => {
  const [ejecutable, ...argumentos] = scripts[nombre].trim().split(/\s+/);
  expect([ejecutable, ...argumentos]).toEqual(['node', '--import', 'tsx', 'scripts/test-aggregate.ts', suite]);
  const prefijoTemporal = resolve(realpathSync('.'), '.origen-ca14-');
  const temporal = mkdtempSync(prefijoTemporal);
  try {
    mkdirSync(resolve(temporal, 'scripts/testing'), { recursive: true });
    for (const archivo of ['package.json', 'scripts/test-aggregate.ts', 'scripts/testing/seleccion-funcional.ts', 'scripts/testing/inventario-funcional-aprobado.json']) {
      copyFileSync(archivo, resolve(temporal, archivo));
    }
    // Sustituir la reserva local y delegar un hijo sintético con el lanzador real del agregador.
    writeFileSync(resolve(temporal, 'scripts/testing/runner-funcional-local.ts'), `
      export async function ejecutarFuncionalLocal(
        _archivos: string[], entorno: NodeJS.ProcessEnv,
        lanzar: (argumentos: string[]) => Promise<{ success: boolean }>,
      ) {
        if (!entorno.npm_execpath) throw new Error('Falta el lanzador sintético');
        return (await lanzar([entorno.npm_execpath, 'node-local'])).success;
      }
    `);
    const { SystemRoot, TEMP, TMP, PATH, USERPROFILE } = process.env;
    const hijo = spawnSync(process.execPath, argumentos, {
      cwd: temporal,
      env: {
        SystemRoot, TEMP, TMP, PATH, USERPROFILE, NODE_ENV: modo, DB_CA14: 'sintetica', DB_HOST: 'invalido.invalid',
        ORIGEN_RESERVA_LOCAL: 'constancia-del-doble', CA14_HIJO: '1',
        npm_execpath: resolve('tests/vitest/fixtures/base-testing-npm.mjs'),
      },
      encoding: 'utf8', timeout: 30000, windowsHide: true,
    });
    expect(hijo.error).toBeUndefined();
    expect(hijo.status, hijo.stdout + hijo.stderr).toBe(0);
    expect(hijo.stdout).toContain('CA14_NODE_OK');
    expect(hijo.stdout).toContain('CA-14: guard bloquea');
  } finally {
    if (realpathSync(temporal) === temporal && temporal.startsWith(prefijoTemporal)) {
      rmSync(temporal, { recursive: true, force: true });
    }
  }
}, 35000);

const integraciones = ['privileges', 'reset-seed'].map(nombre =>
  'tests/integration/base-testing-' + nombre + '.integration.test.ts');

it('CA-15: los comandos generales y sus selecciones excluyen las integraciones reales', () => {
  const patrones = configuracionVitest.test?.include ?? [];
  expect(patrones.length).toBeGreaterThan(0);
  for (const ruta of integraciones) {
    expect(patrones.some(patron => matchesGlob(ruta, patron))).toBe(false);
  }
  for (const nombre of ['test', 'test:todo', 'test:node', 'test:node:todo', 'test:seguridad', 'test:vitest']) {
    expect(scripts[nombre]).toBeTruthy();
    for (const clave of [nombre, 'pre' + nombre, 'post' + nombre]) {
      const comando = scripts[clave] ?? '';
      expect(comando).not.toMatch(/test:db\b|TEST_BASE_TESTING_|tests[\\/]integration/);
      for (const patron of comando.replace(/["']/g, '').split(/\s+/).filter(p => p.startsWith('tests/'))) {
        expect(integraciones.some(ruta => matchesGlob(ruta, patron))).toBe(false);
      }
    }
  }
});

it('CA-15: se conservan las selecciones funcionales y de seguridad aprobadas', () => {
  const seleccion: { functional: string[]; security: string[] } = JSON.parse(
    readFileSync('tests/vitest/fixtures/approved-node-selections.json', 'utf8')
  );
  for (const ruta of seleccion.functional) expect(scripts['test:node']).toContain(ruta);
  for (const ruta of seleccion.security) expect(scripts['test:seguridad']).toContain(ruta);
});

it.each([
  [undefined, undefined, true, true],
  ['0', '0', true, true],
  ['1', undefined, false, true],
  [undefined, '1', true, false],
] as const)('CA-15: activaciones independientes de lectura (%s) y escritura (%s)', async (lectura, escritura, omitirLectura, omitirEscritura) => {
  // Capturar solo el registro de node:test. Ningún callback de integración se ejecuta.
  const registrar = vi.fn((_nombre: string, _opciones: { skip: boolean }) => undefined);
  vi.stubEnv('TEST_BASE_TESTING_INTEGRATION', lectura);
  vi.stubEnv('TEST_BASE_TESTING_RESET_SEED', escritura);
  vi.doMock('node:test', () => ({ test: registrar }));
  try {
    vi.resetModules();
    await import('../integration/base-testing-privileges.integration.test');
    await import('../integration/base-testing-reset-seed.integration.test');
    expect(registrar.mock.calls.map(([, opciones]) => opciones.skip)).toEqual([omitirLectura, omitirEscritura]);
  } finally {
    vi.doUnmock('node:test');
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
