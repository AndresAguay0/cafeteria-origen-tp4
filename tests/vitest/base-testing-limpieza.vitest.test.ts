import { randomBytes } from 'node:crypto';
import { mock } from 'node:test';
import { ApolloServer } from '@apollo/server';
import { afterEach, expect, it, vi } from 'vitest';
import type { Contexto } from '../../src/graphql/contexto';

const secreto = () => randomBytes(32).toString('hex');

function entorno(bandera?: string) {
  vi.resetModules();
  const variables = {
    NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '5432',
    DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: secreto(),
    SESSION_SECRET: secreto(), TEST_RESET_TOKEN: secreto(),
    TEST_CLIENT_PASSWORD: secreto(), TEST_BARISTA_PASSWORD: secreto(),
    TEST_BASE_TESTING_RESET_SEED: bandera,
  };
  for (const [nombre, valor] of Object.entries(variables)) vi.stubEnv(nombre, valor);
  return variables;
}

afterEach(() => {
  mock.reset();
  vi.unstubAllEnvs();
  vi.doUnmock('node:test');
  vi.doUnmock('node:child_process');
  vi.doUnmock('../../src/db');
});

type Hook = () => Promise<void>;
type Suite = (t: { mock: typeof mock; after(hook: Hook): void; test(nombre: string): Promise<void> }) => Promise<void>;
type Fallo = 'identidad' | 'privilegios' | 'token' | 'error' | 'sin confirmar' | 'Apollo' | 'pool';
type Operacion = 'resetear' | 'sembrar';

// Ejecutamos el cuerpo y los hooks registrados por la integración. Los subtests
// que requieren filas reales se sustituyen en el límite de node:test.
async function ejecutar(original: boolean | 'excepción' = false, falla?: Fallo, objetivo: Operacion = 'resetear') {
  const env = entorno('1');
  const eventos: string[] = [];
  const errores: unknown[] = [];
  const hooks: Hook[] = [];
  const escrituras: string[] = [];
  const controles: string[] = [];
  let operacion = 'arranque';
  let suite: Suite | undefined;
  vi.doMock('node:test', () => ({
    test(_nombre: string, opciones: { skip: boolean }, cuerpo: Suite) {
      if (!opciones.skip) suite = cuerpo;
    },
  }));
  vi.doMock('../../src/db', () => ({
    pool: {
      async end() {
        eventos.push('pool');
        if (falla === 'pool') throw new Error('Fallo de cierre de pool');
      },
      async connect() {
        let verificado = false;
        return {
          release() {},
          async query(sql: string) {
            if (sql.includes('current_database()')) {
              controles.push(operacion);
              verificado = true;
              return { rows: [{
                database: objetivo === operacion && falla === 'identidad' ? 'otra' : env.DB_NAME,
                username: env.DB_USER, session_username: env.DB_USER,
                superuser: objetivo === operacion && falla === 'privilegios',
                createdb: false, createrole: false, replication: false, bypassrls: false,
                heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
              }] };
            }
            if (!['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql.trim())) {
              escrituras.push(verificado ? operacion : 'sin verificar');
            }
            return { rows: [] };
          },
        };
      },
    },
  }));
  const prototipo = (ApolloServer<Contexto>).prototype;
  const ejecutarReal = prototipo.executeOperation;
  const detener = prototipo.stop;
  const fabrica = vi.spyOn(await import('../../src/graphql/servidor'), 'crearServidor');
  vi.spyOn(prototipo, 'stop').mockImplementation(async function (this: ApolloServer<Contexto>) {
    eventos.push('Apollo');
    await detener.call(this);
    if (falla === 'Apollo') throw new Error('Fallo de cierre de Apollo');
  });
  vi.spyOn(prototipo, 'executeOperation').mockImplementation(async function (
    this: ApolloServer<Contexto>, peticion, opciones
  ) {
    const nombre = String(peticion.query).includes('resetear') ? 'resetear' : 'sembrar';
    operacion = nombre;
    eventos.push(nombre);
    await Promise.resolve();
    if (objetivo === nombre && falla === 'error') throw new Error('SQL PRIVADO ' + env.TEST_RESET_TOKEN);
    if (objetivo === nombre && falla === 'token') {
      if (!opciones) throw new Error('Falta el contexto de la mutación');
      vi.spyOn(opciones.contextValue.req, 'get').mockReturnValue(undefined);
    }
    const respuesta = await ejecutarReal.call(this, peticion, opciones);
    if (objetivo === nombre && falla === 'sin confirmar' && respuesta.body.kind === 'single') {
      respuesta.body.singleResult.data = { [nombre]: false };
    }
    eventos.push('fin ' + nombre);
    return respuesta;
  });
  const mensajes: string[] = [];
  for (const canal of ['error', 'warn', 'log'] as const) {
    vi.spyOn(console, canal).mockImplementation((...args) => { mensajes.push(args.join(' ')); });
  }
  await import('../integration/base-testing-reset-seed.integration.test');
  if (!suite) throw new Error('No se registró la suite destructiva');
  try {
    await suite({
      mock,
      after(hook) { hooks.push(hook); },
      async test(nombre) {
        // Dejar que Apollo complete el arranque en segundo plano.
        if (!eventos.length) await new Promise<void>(resolve => setImmediate(resolve));
        eventos.push(nombre.split(':')[0]);
        // Un subtest fallido queda registrado por Node sin rechazar t.test().
        if (original && nombre.startsWith('CA-11:')) {
          const error = new Error('fallo original CA-11');
          if (original === 'excepción') throw error;
          errores.push(error);
        }
      },
    });
  } catch (error) {
    errores.push(error);
  } finally {
    // Node 22 interrumpe la secuencia de t.after al primer rechazo.
    try {
      for (const hook of hooks) await hook();
    } catch (error) {
      errores.push(error);
    }
    // Liberar el servidor omitido sin atribuirle ese intento a la suite.
    if (!eventos.includes('Apollo')) {
      const servidor = fabrica.mock.results.at(-1)?.value;
      if (servidor) await detener.call(servidor);
    }
  }
  expect(eventos).toContain('CA-11');
  const final = eventos.slice(eventos.indexOf('CA-11') + 1);
  function describir(error: unknown): string {
    return error instanceof AggregateError ? [error.message, ...error.errors.map(describir)].join('\n') : String(error);
  }
  const diagnostico = [...errores.map(describir), ...mensajes].join('\n');
  expect(diagnostico).not.toContain(env.TEST_RESET_TOKEN);
  expect(diagnostico).not.toContain('SQL PRIVADO');
  return { final, errores, diagnostico, controles, escrituras: [...new Set(escrituras)] };
}

const secuencia = ['resetear', 'fin resetear', 'sembrar', 'fin sembrar'];
function comprobarCierres(eventos: string[]) {
  expect(eventos.slice(-2).sort()).toEqual(['Apollo', 'pool']);
}

it.each(['Apollo', 'pool'] as const)(
  'CA-20: el fallo de cierre de %s no impide intentar ambos cierres',
  async recurso => {
    const r = await ejecutar(false, recurso);
    expect(r.diagnostico).toContain('Fallo de cierre de ' + recurso);
    comprobarCierres(r.final);
  }
);

it('CA-16: espera reset y seed tras el éxito antes de ambos cierres', async () => {
  const r = await ejecutar();
  expect(r.errores).toEqual([]);
  expect(r.final.slice(0, -2)).toEqual(secuencia);
  comprobarCierres(r.final);
  expect(r.controles).toEqual(['arranque', 'resetear', 'sembrar']);
  expect(r.escrituras).toEqual(['resetear', 'sembrar']);
});

it.each([true, 'excepción'] as const)('CA-17: limpia y conserva el fallo original (%s)', async modo => {
  const r = await ejecutar(modo);
  expect(r.errores.map(String)).toEqual(['Error: fallo original CA-11']);
  expect(r.final.slice(0, -2)).toEqual(secuencia);
  comprobarCierres(r.final);
});

for (const objetivo of ['resetear', 'sembrar'] as const) {
  it.each(['token', 'identidad', 'privilegios'] as const)(
    'CA-18: rechaza por %s en ' + objetivo + ' sin escribir ni continuar',
    async falla => {
      const r = await ejecutar(false, falla, objetivo);
      const previas = objetivo === 'sembrar' ? ['resetear'] : [];
      expect(r.final.slice(0, -2)).toEqual(secuencia.slice(0, previas.length ? 4 : 2));
      expect(r.controles).toEqual(['arranque', ...previas, ...(falla === 'token' ? [] : [objetivo])]);
      expect(r.escrituras).toEqual(previas);
      expect(r.errores.length).toBeGreaterThan(0);
      comprobarCierres(r.final);
    }
  );

  it.each([
    [false, 'error'], [true, 'error'], ['excepción', 'error'],
    [false, 'sin confirmar'], [true, 'sin confirmar'],
  ] as const)('CA-20: fallo previo=%s, %s en ' + objetivo, async (original, falla) => {
    const r = await ejecutar(original, falla, objetivo);
    expect(r.final).toContain(objetivo);
    if (objetivo === 'resetear') expect(r.final).not.toContain('sembrar');
    comprobarCierres(r.final);
    expect(r.errores.length).toBeGreaterThan(0);
    if (original) expect(r.diagnostico).toContain('fallo original CA-11');
    expect(r.diagnostico).toMatch(objetivo === 'resetear' ? /reset/i : /sembr|seed/i);
    expect(r.diagnostico).toMatch(/no (se )?(pudo )?restaur/i);
  });
}

it.each([
  [undefined, 0, 0], ['0', 0, 0], ['0', 1, 1], ['1', 1, 1], ['invalida', 0, 1], ['1', 0, 1, 'otra'],
] as const)('CA-19: bandera %s y CA-5 con estado %i producen salida %i sin limpieza', async (bandera, estado, salida, base?: string) => {
  entorno(bandera);
  if (base) vi.stubEnv('DB_NAME', base);
  const anterior = process.exitCode;
  const hijos: string[] = [];
  vi.doMock('node:child_process', () => ({
    spawnSync(_exe: string, args: string[], opciones: { env: NodeJS.ProcessEnv }) {
      hijos.push(args.at(-1) + ':' + opciones.env.TEST_BASE_TESTING_RESET_SEED);
      return { status: estado };
    },
  }));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await import('../../scripts/test-db');
    expect(process.exitCode).toBe(salida);
    expect(hijos).toEqual(base || bandera === 'invalida' ? [] : ['tests/integration/base-testing-privileges.integration.test.ts:0']);
  } finally {
    process.exitCode = anterior;
  }
});
