import { spawnSync } from 'node:child_process';
import {
  existsSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { Client, Pool } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';

interface ApprovedNodeSelections {
  functional: string[];
  security: string[];
  root: string[];
}

interface ChildResult {
  error: Error | undefined;
  signal: NodeJS.Signals | null;
  status: number | null;
  output: string;
}

interface FixtureProject {
  root: string;
  selections: ApprovedNodeSelections;
  marker(name: string): string;
  markerNames(): string[];
  run(script: string, overrides?: NodeJS.ProcessEnv): ChildResult;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function readApprovedSelections(projectRoot: string): ApprovedNodeSelections {
  const referencePath = join(
    projectRoot,
    'tests',
    'vitest',
    'fixtures',
    'approved-node-selections.json'
  );
  const parsed: unknown = JSON.parse(readFileSync(referencePath, 'utf8'));
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('functional' in parsed) ||
    !isStringArray(parsed.functional) ||
    !('security' in parsed) ||
    !isStringArray(parsed.security) ||
    !('root' in parsed) ||
    !isStringArray(parsed.root)
  ) {
    throw new Error(`Referencia de selecciones Node inválida: ${referencePath}`);
  }
  return {
    functional: parsed.functional,
    security: parsed.security,
    root: parsed.root,
  };
}

function fixtureName(selection: string): string {
  const prefix = 'tests/';
  if (!selection.startsWith(prefix)) {
    throw new Error(`Ruta fuera del inventario raíz de tests: ${selection}`);
  }
  return selection.slice(prefix.length);
}

const workspaces: string[] = [];

function npmCliPath(): string {
  const inheritedPath = process.env.npm_execpath;
  if (inheritedPath) return inheritedPath;
  return join(resolve(process.execPath, '..'), 'node_modules', 'npm', 'bin', 'npm-cli.js');
}

afterEach(() => {
  for (const workspace of workspaces.splice(0)) {
    rmSync(workspace, { recursive: true, force: true });
  }
});

function baseEnvironment(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith('DB_')) env[name] = value;
  }
  env.NODE_ENV = 'development';
  env.CA68_MARKER_ROOT = '';
  return { ...env, ...overrides };
}

function createFixtureProject(autorizarSeguridad = false): FixtureProject {
  const projectRoot = resolve(process.cwd());
  const selections = readApprovedSelections(projectRoot);
  const workspace = mkdtempSync(join(projectRoot, 'node_modules', '.cache', 'origen-ca68-'));
  workspaces.push(workspace);

  const packageJson = readFileSync(join(projectRoot, 'package.json'), 'utf8');
  writeFileSync(join(workspace, 'package.json'), packageJson);
  symlinkSync(join(projectRoot, 'node_modules'), join(workspace, 'node_modules'), 'junction');
  cpSync(join(projectRoot, 'scripts'), join(workspace, 'scripts'), { recursive: true });
  // El contrato de activación local exige acreditar la reserva antes de lanzar Node.
  // Esta prueba del agregador sustituye ese límite. El recorrido y su cierre se prueban con sus propios dobles.
  writeFileSync(join(workspace, 'scripts', 'testing', 'runner-funcional-local.ts'), `
    export async function ejecutarFuncionalLocal(
      archivos: string[], _entorno: NodeJS.ProcessEnv,
      lanzar: (argumentos: string[]) => Promise<{ success: boolean }>,
    ) {
      return (await lanzar(['--import', 'tsx', '--test', '--test-concurrency=1', ...archivos])).success;
    }
  `);
  if (autorizarSeguridad) {
    const testing = (nombre: string) => JSON.stringify(join(projectRoot, 'scripts', 'testing', nombre));
    // Usar el runner real con autorizaciones y resultados sintéticos. Solo el
    // complemento de archivos de marcador se delega al proceso Node.
    writeFileSync(join(workspace, 'scripts', 'testing', 'runner-seguridad.ts'), `
      import { spawnSync } from 'node:child_process';
      import { ejecutarRunnerSeguridad as ejecutar } from ${testing('runner-seguridad.ts')};
      import { inventarioSeguridadDocker } from ${testing('admision-seguridad.ts')};
      import { casosFalla30 } from ${testing('registro-falla-30.ts')};
      import { cambioTp4, registrosTp4 } from ${testing('registro-seguridad-tp4.ts')};
      export { coincideEntradaSeguridad } from ${testing('runner-seguridad.ts')};

      export async function ejecutarRunnerSeguridad() {
        const revision = '1'.repeat(40);
        const autorizaciones = [...registrosTp4.map(registro => ({ cambio: cambioTp4, ...registro })), casosFalla30[0]]
          .map(({ cambio, archivo, bloque, capacidad }) => ({ vigenteHasta: '2099-01-01',
            seleccion: { cambio, archivo, bloque, capacidades: [capacidad], revision, perfil: 'doble' } }));
        return ejecutar({ revision, autorizaciones, acreditarHistorico: async () => true,
          async ejecutarReservado({ seleccion }) {
            return { codigoSalida: 0, cierre: 'liberada',
              resultados: inventarioSeguridadDocker(seleccion)?.map(caso => ({ caso, resultado: 'aprobado' })) };
          },
          async ejecutarHistorico(argumentos) {
            const child = spawnSync(process.execPath, argumentos, { stdio: 'inherit', shell: false });
            return child.status === 0 && !child.signal && !child.error
              ? { codigoSalida: 0, cierre: 'confirmado' } : { codigoSalida: 1, cierre: 'incierto' };
          },
        });
      }
    `);
  }
  writeFileSync(
    join(workspace, 'vitest.config.ts'),
    readFileSync(join(projectRoot, 'vitest.config.ts'), 'utf8')
  );

  const testsRoot = join(workspace, 'tests');
  mkdirSync(testsRoot, { recursive: true });

  const nodeFixture = (name: string): string => {
    const marker = `join(process.env.CA68_MARKER_ROOT ?? '', ${JSON.stringify(name)})`;
    const failing = `process.env.CA68_NODE_FAIL === ${JSON.stringify(name)}`;
    return [
      "import { writeFileSync } from 'node:fs';",
      "import { join } from 'node:path';",
      "import { test } from 'node:test';",
      `test(${JSON.stringify(`fixture ${name}`)}, () => {`,
      `  writeFileSync(${marker}, JSON.stringify({ nodeEnv: process.env.NODE_ENV, dbSentinel: process.env.DB_CA68_SENTINEL }), { flag: 'wx' });`,
      `  if (${failing}) throw new Error('CA68_NODE_FAILURE');`,
      '});',
      '',
    ].join('\n');
  };

  const nodeNames = new Set<string>([
    ...selections.root.map(fixtureName),
    'extra.test.ts',
  ]);
  for (const name of nodeNames) writeFileSync(join(testsRoot, name), nodeFixture(name));

  const vitestRoot = join(testsRoot, 'vitest');
  mkdirSync(vitestRoot, { recursive: true });
  writeFileSync(
    join(vitestRoot, 'aggregate.vitest.test.ts'),
    [
      "import { writeFileSync } from 'node:fs';",
      "import { join } from 'node:path';",
      "import { it } from 'vitest';",
      "it('records Vitest process environment and execution', () => {",
      "  const root = process.env.CA68_MARKER_ROOT ?? '';",
      "  writeFileSync(join(root, 'vitest.json'), JSON.stringify({ nodeEnv: process.env.NODE_ENV, dbNames: Object.keys(process.env).filter((name) => name.startsWith('DB_')) }));",
      "  if (process.env.CA68_VITEST_FAIL === '1') throw new Error('CA68_VITEST_FAILURE');",
      '});',
      '',
    ].join('\n')
  );

  const markerRoot = join(workspace, 'markers');
  mkdirSync(markerRoot);

  return {
    root: workspace,
    selections,
    marker: (name) => join(markerRoot, name),
    markerNames: () => readdirSync(markerRoot).sort(),
    run: (script, overrides = {}) => {
      const env = baseEnvironment({ CA68_MARKER_ROOT: markerRoot, ...overrides });
      let args = [npmCliPath(), 'run', script];
      if (script === 'test') {
        env.NODE_ENV = 'test';
        env.ORIGEN_RESERVA_LOCAL = 'constancia-del-doble';
        env.npm_execpath = npmCliPath();
        const { scripts } = JSON.parse(packageJson) as { scripts: Record<string, string> };
        args = scripts.test.split(/\s+/).slice(1);
      }
      const result = spawnSync(process.execPath, args, {
        cwd: workspace,
        encoding: 'utf8',
        env,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 60_000,
      });
      return {
        error: result.error,
        signal: result.signal,
        status: result.status,
        output: `${result.stdout}\n${result.stderr}`,
      };
    },
  };
}

function expectNormalProcess(result: ChildResult): void {
  expect(result.error, result.output).toBeUndefined();
  expect(result.signal, result.output).toBeNull();
  expect(typeof result.status).toBe('number');
}

function expectExactMarkers(fixture: FixtureProject, expected: readonly string[]): void {
  expect(fixture.markerNames()).toEqual([...expected].sort());
}

function readVitestEnvironment(markerPath: string): { nodeEnv: string | undefined; dbNames: string[] } {
  const value: unknown = JSON.parse(readFileSync(markerPath, 'utf8'));
  if (typeof value !== 'object' || value === null || !('dbNames' in value)) {
    throw new Error('El fixture Vitest no registró un entorno válido.');
  }
  if (!Array.isArray(value.dbNames)) throw new Error('El marcador Vitest no contiene la lista DB_* esperada.');
  const dbNames = value.dbNames.filter((name: unknown): name is string => typeof name === 'string');
  if (dbNames.length !== value.dbNames.length) throw new Error('El marcador Vitest contiene nombres DB_* inválidos.');
  return {
    nodeEnv: 'nodeEnv' in value && typeof value.nodeEnv === 'string' ? value.nodeEnv : undefined,
    dbNames,
  };
}

function readNodeEnvironment(markerPath: string): { nodeEnv: string | undefined; dbSentinel: string | undefined } {
  const value: unknown = JSON.parse(readFileSync(markerPath, 'utf8'));
  if (typeof value !== 'object' || value === null) {
    throw new Error('El fixture Node no registró un entorno válido.');
  }
  return {
    nodeEnv: 'nodeEnv' in value && typeof value.nodeEnv === 'string' ? value.nodeEnv : undefined,
    dbSentinel: 'dbSentinel' in value && typeof value.dbSentinel === 'string' ? value.dbSentinel : undefined,
  };
}

describe('CA-6: npm test combina Node Test Runner y Vitest', () => {
  it('conserva la selección Node y agrega Vitest; ambos procesos exitosos producen éxito', () => {
    const fixture = createFixtureProject();
    const result = fixture.run('test');

    expectNormalProcess(result);
    expect(result.status, result.output).toBe(0);
    expectExactMarkers(fixture, [
      ...fixture.selections.functional.map(fixtureName),
      'vitest.json',
    ]);
  }, 70_000);

  it('un fallo de Vitest no omite la selección Node y hace fallar npm test', () => {
    const fixture = createFixtureProject();
    const result = fixture.run('test', { CA68_VITEST_FAIL: '1' });

    expectNormalProcess(result);
    expect(result.status, result.output).not.toBe(0);
    expectExactMarkers(fixture, [
      ...fixture.selections.functional.map(fixtureName),
      'vitest.json',
    ]);
    expect(result.output).toContain('CA68_VITEST_FAILURE');
  }, 70_000);

  it('un fallo Node no impide ejecutar Vitest y hace fallar npm test', () => {
    const fixture = createFixtureProject();
    const result = fixture.run('test', {
      CA68_NODE_FAIL: fixtureName(fixture.selections.functional[0]),
    });

    expectNormalProcess(result);
    expect(result.status, result.output).not.toBe(0);
    expectExactMarkers(fixture, [
      ...fixture.selections.functional.map(fixtureName),
      'vitest.json',
    ]);
    expect(result.output).toContain('CA68_NODE_FAILURE');
  }, 70_000);
});

describe('CA-31 y CA-1: inventarios de prueba tras la retirada REST', () => {
  const retiradas = [
    'tests/seguridad-reportes-rest.test.ts',
    'tests/seguridad-resenas-rest.test.ts',
    'tests/seguridad-csrf-admin-productos.test.ts',
  ];

  it('el inventario funcional, el de seguridad y el descubrimiento raíz coinciden con su fixture sin duplicados', () => {
    const esperado = readApprovedSelections(process.cwd());
    const funcional: unknown = JSON.parse(readFileSync('scripts/testing/inventario-funcional-aprobado.json', 'utf8'));
    const seguridad: unknown = JSON.parse(readFileSync('scripts/testing/inventario-seguridad-aprobado.json', 'utf8'));
    expect(isStringArray(funcional)).toBe(true);
    expect(isStringArray(seguridad)).toBe(true);
    if (!isStringArray(funcional) || !isStringArray(seguridad)) return;
    const raiz = readdirSync('tests', { withFileTypes: true })
      .filter(entrada => entrada.isFile() && entrada.name.endsWith('.test.ts'))
      .map(entrada => 'tests/' + entrada.name);
    expect([...funcional].sort()).toEqual([...esperado.functional].sort());
    expect([...seguridad].sort()).toEqual([...esperado.security].sort());
    expect([...raiz].sort()).toEqual([...esperado.root].sort());
    for (const rutas of [funcional, seguridad, raiz]) {
      expect(new Set(rutas).size).toBe(rutas.length);
      expect(rutas).not.toContain('tests/reservados/seguridad-csrf-ca31.test.ts');
    }
  });

  it('el comando de seguridad y su inventario excluyen las suites exclusivas del REST retirado', () => {
    const paquete = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    const inventario: unknown = JSON.parse(readFileSync('scripts/testing/inventario-seguridad-aprobado.json', 'utf8'));
    expect(isStringArray(inventario)).toBe(true);
    if (!isStringArray(inventario)) return;
    const comando = paquete.scripts['test:seguridad'].split(/\s+/);
    expect.soft(comando.filter(archivo => retiradas.includes(archivo)), 'script de seguridad').toEqual([]);
    expect.soft(inventario.filter(archivo => retiradas.includes(archivo)), 'inventario de seguridad').toEqual([]);
    for (const archivo of ['tests/seguridad-reportes-graphql.test.ts', 'tests/seguridad-resenas-graphql.test.ts',
      'tests/seguridad-administracion-productos.test.ts', 'tests/seguridad-imagenes-ruta.test.ts']) {
      expect(comando).toContain(archivo);
      expect(inventario).toContain(archivo);
    }
  });

  it('la fixture de descubrimiento raíz deja fuera las suites retiradas y conserva los destinos vigentes', () => {
    const { root } = readApprovedSelections(process.cwd());
    expect(root.filter(archivo => retiradas.includes(archivo))).toEqual([]);
    for (const archivo of ['tests/seguridad-reportes-graphql.test.ts', 'tests/seguridad-resenas-graphql.test.ts',
      'tests/seguridad-administracion-productos.test.ts', 'tests/seguridad-imagenes-ruta.test.ts']) {
      expect(root).toContain(archivo);
    }
  });
});

describe('CA-7: los comandos de uso diario preservan su selección', () => {
  it('CA-31: test:todo descubre una vez las fixtures ordinarias y no ejecuta bloques reservados', () => {
    const fixture = createFixtureProject();
    const nestedDirectory = join(fixture.root, 'tests', 'nested');
    mkdirSync(nestedDirectory);
    const nestedMarker = fixture.marker('nested.test.ts');
    const pedidos = join(fixture.root, 'tests', 'pedidos.test.ts');
    const reserva = fixture.marker('hook-pedidos-reservados');
    writeFileSync(pedidos, [
      readFileSync(pedidos, 'utf8'),
      "import { before, describe } from 'node:test';",
      "describe('Pedidos reservados', () => {",
      `  before(() => writeFileSync(${JSON.stringify(reserva)}, 'reserva'));`,
      "  test('caso reservado de la fixture', () => {});",
      '});',
    ].join('\n'));
    writeFileSync(
      join(nestedDirectory, 'nested.test.ts'),
      [
        "import { writeFileSync } from 'node:fs';",
        "import { test } from 'node:test';",
        `test('nested fixture', () => writeFileSync(${JSON.stringify(nestedMarker)}, 'nested\\n'));`,
        '',
      ].join('\n')
    );

    const result = fixture.run('test:todo');
    expectNormalProcess(result);
    expect(result.status, result.output).toBe(0);
    expect.soft(existsSync(nestedMarker), 'Un archivo Node en subdirectorios queda fuera').toBe(false);
    expect.soft(existsSync(reserva), 'El hook de pedidos reservados queda fuera del descubrimiento general').toBe(false);
    expectExactMarkers(fixture, [
      ...fixture.selections.root.map(fixtureName),
      'extra.test.ts',
      'vitest.json',
    ]);
  }, 70_000);

  it('test:seguridad ejecuta la batería de seguridad aprobada sin suites ajenas', () => {
    const fixture = createFixtureProject(true);
    const result = fixture.run('test:seguridad');

    expectNormalProcess(result);
    expect(result.status, result.output).toBe(0);
    expectExactMarkers(fixture, fixture.selections.security.map(fixtureName));
  }, 70_000);

  it('CA-2: test:seguridad rechaza la batería sin admisión y no ejecuta el complemento histórico', () => {
    const fixture = createFixtureProject();
    const result = fixture.run('test:seguridad');

    expectNormalProcess(result);
    expect(result.status, result.output).toBe(1);
    expect(result.output).toContain('La batería de seguridad requiere acreditar');
    expectExactMarkers(fixture, []);
  }, 70_000);

  it('check:security mantiene ejecución y resultado satisfactorios', () => {
    const projectRoot = resolve(process.cwd());
    const result = spawnSync(process.execPath, [npmCliPath(), 'run', 'check:security'], {
      cwd: projectRoot,
      encoding: 'utf8',
      env: baseEnvironment(),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
    });
    const child: ChildResult = {
      error: result.error,
      signal: result.signal,
      status: result.status,
      output: `${result.stdout}\n${result.stderr}`,
    };
    expectNormalProcess(child);
    expect(child.status, child.output).toBe(0);
    const criticalResult = /Todos los controles críticos están cubiertos \((\d+)\/(\d+)\)/.exec(
      child.output
    );
    expect(criticalResult).not.toBeNull();
    if (criticalResult) {
      expect(Number(criticalResult[1])).toBeGreaterThan(0);
      expect(criticalResult[1]).toBe(criticalResult[2]);
    }
  }, 35_000);
});

describe('CA-8: aislamiento de procesos y PostgreSQL', () => {
  it('el proceso Node conserva el entorno padre y Vitest recibe NODE_ENV=test sin DB_*', () => {
    const fixture = createFixtureProject();
    const result = fixture.run('test', {
      DB_CA68_SENTINEL: 'fixture-only',
    });

    expectNormalProcess(result);
    expect(result.status, result.output).toBe(0);
    const firstFunctionalFixture = fixtureName(fixture.selections.functional[0]);
    const nodeMarkerExists = existsSync(fixture.marker(firstFunctionalFixture));
    const vitestMarkerExists = existsSync(fixture.marker('vitest.json'));
    expect(nodeMarkerExists).toBe(true);
    expect(vitestMarkerExists).toBe(true);
    if (!nodeMarkerExists || !vitestMarkerExists) return;

    expectExactMarkers(fixture, [
      ...fixture.selections.functional.map(fixtureName),
      'vitest.json',
    ]);
    const nodeEnvironment = readNodeEnvironment(fixture.marker(firstFunctionalFixture));
    expect(nodeEnvironment.nodeEnv).toBe('test');
    expect(nodeEnvironment.dbSentinel).toBe('fixture-only');

    const vitestEnvironment = readVitestEnvironment(fixture.marker('vitest.json'));
    expect(vitestEnvironment.nodeEnv).toBe('test');
    expect(vitestEnvironment.dbNames).toEqual([]);
  }, 70_000);

  it('el guard tipado de pg rechaza consultas antes de abrir un socket', async () => {
    let connectionAttempted = false;
    class SocketBlockedError extends Error {}
    class NetworkBlockedClient extends Client {
      override connect(): Promise<Client>;
      override connect(callback: (error: Error) => void): void;
      override connect(callback: (error: null, client: Client) => void): void;
      override connect(
        callback?: ((error: Error) => void) | ((error: null, client: Client) => void)
      ): Promise<Client> | void {
        connectionAttempted = true;
        const error = new SocketBlockedError('CA68_SOCKET_BLOCKED');
        if (callback) {
          Reflect.apply(callback, undefined, [error]);
          return;
        }
        return Promise.reject(error);
      }
    }
    const pool = new Pool({
      Client: NetworkBlockedClient,
      host: '127.0.0.1',
      port: 5432,
      connectionTimeoutMillis: 1_000,
      max: 1,
    });

    try {
      let queryError: unknown;
      try {
        await pool.query('SELECT 1');
      } catch (error) {
        queryError = error;
      }
      expect(queryError).toBeInstanceOf(Error);
      expect(queryError).not.toBeInstanceOf(SocketBlockedError);
      expect(connectionAttempted).toBe(false);
    } finally {
      await pool.end();
    }
  }, 15_000);
});
