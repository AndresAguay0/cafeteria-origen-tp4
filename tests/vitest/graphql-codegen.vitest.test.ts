import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';

interface ProcessResult {
  error: Error | undefined;
  output: string;
  status: number | null;
  signal: NodeJS.Signals | null;
}

interface Workspace {
  root: string;
  generatedPath: string;
  run: (args: string[], timeout?: number) => ProcessResult;
}

function environmentWithoutDatabase(): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith('DB_')) environment[name] = value;
  }
  environment.NODE_ENV = 'test';
  return environment;
}

function withWorkspace(run: (workspace: Workspace) => void): void {
  const projectRoot = resolve(process.cwd());
  const root = mkdtempSync(join(tmpdir(), 'origen-codegen-'));
  try {
    mkdirSync(join(root, 'src', 'graphql', 'generated'), { recursive: true });
    mkdirSync(join(root, 'src', 'graphql'), { recursive: true });
    mkdirSync(join(root, 'src', 'middleware'), { recursive: true });
    mkdirSync(join(root, 'tests', 'vitest', 'fixtures', 'codegen'), { recursive: true });
    writeFileSync(join(root, 'package.json'), readFileSync(join(projectRoot, 'package.json')));
    writeFileSync(join(root, 'src', 'graphql', 'schema.graphql'), readFileSync(join(projectRoot, 'src/graphql/schema.graphql')));
    writeFileSync(join(root, 'src', 'graphql', 'contexto.ts'), readFileSync(join(projectRoot, 'src/graphql/contexto.ts')));
    writeFileSync(
      join(root, 'src', 'graphql', 'loaders.ts'),
      [
        "import type { ProductoConPrecio } from '../tipos';",
        'export interface CargadoresPedidos {',
        '  itemsPorPedido: { load(id: number): Promise<unknown> };',
        '  productoHistorico: { load(id: number): Promise<ProductoConPrecio | null> };',
        '  pedidosPorMesa: object;',
        '}',
        'export function crearCargadoresPedidos(): CargadoresPedidos { return {} as CargadoresPedidos; }',
      ].join('\n')
    );
    writeFileSync(join(root, 'src', 'tipos.ts'), readFileSync(join(projectRoot, 'src/tipos.ts')));
    writeFileSync(join(root, 'src', 'middleware', 'sesion.ts'), readFileSync(join(projectRoot, 'src/middleware/sesion.ts')));
    const configPath = join(projectRoot, 'codegen.ts');
    if (existsSync(configPath)) writeFileSync(join(root, 'codegen.ts'), readFileSync(configPath));
    const generatedPath = join(
      root,
      'src',
      'graphql',
      'generated',
      'types.ts'
    );
    symlinkSync(join(projectRoot, 'node_modules'), join(root, 'node_modules'), 'junction');
    const npmCli = process.env.npm_execpath;
    if (!npmCli) throw new Error('Los casos CA requieren ejecución mediante npm para localizar npm-cli.js.');
    run({
      root,
      generatedPath,
      run: (args, timeout = 60_000) => {
        const environment = environmentWithoutDatabase();
        const result = spawnSync(process.execPath, [npmCli, '--cache', join(root, '.npm-cache'), ...args], {
          cwd: root,
          encoding: 'utf8',
          env: environment,
          shell: false,
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout,
        });
        return {
          error: result.error,
          output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
          status: result.status,
          signal: result.signal,
        };
      },
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function expectProcessSuccess(result: ProcessResult, detail: string): void {
  expect(result.error, `${detail}\n${result.output}`).toBeUndefined();
  expect(result.signal, `${detail}\n${result.output}`).toBeNull();
  expect(result.status, `${detail}\n${result.output}`).toBe(0);
}

function readFixture(projectRoot: string, name: string): string {
  return readFileSync(join(projectRoot, 'tests/vitest/fixtures/codegen', name), 'utf8');
}

function compileFixture(workspace: Workspace, projectRoot: string, name: string): ProcessResult {
  const fixturePath = join(
    workspace.root,
    'tests',
    'vitest',
    'fixtures',
    'codegen',
    name.replace(/\.fixture$/, '.ts')
  );
  const configPath = join(workspace.root, 'tsconfig.codegen-fixture.json');
  writeFileSync(fixturePath, readFixture(projectRoot, name));
  writeFileSync(
    configPath,
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        target: 'ES2022',
        module: 'commonjs',
        moduleResolution: 'node',
        esModuleInterop: true,
        skipLibCheck: true,
        types: ['node'],
        lib: ['ES2022', 'DOM'],
      },
      files: [fixturePath],
    })
  );
  const compiler = join(resolve(process.cwd()), 'node_modules', 'typescript', 'bin', 'tsc');
  const result = spawnSync(process.execPath, [compiler, '--project', configPath, '--pretty', 'false'], {
    cwd: workspace.root,
    encoding: 'utf8',
    env: environmentWithoutDatabase(),
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 30_000,
  });
  return {
    error: result.error,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
    status: result.status,
    signal: result.signal,
  };
}

describe('infraestructura graphql-codegen', () => {
  it('CA-1: genera desde el SDL versionado sin servidor ni PostgreSQL', () => {
    withWorkspace((workspace) => {
      const result = workspace.run(['run', 'codegen']);
      expectProcessSuccess(result, 'npm run codegen debe finalizar correctamente.');
      expect(existsSync(workspace.generatedPath)).toBe(true);
      const output = readFileSync(workspace.generatedPath, 'utf8');
      for (const token of ['TipoProducto', 'QueryProductosArgs', 'QueryResolvers', 'MutationResolvers']) {
        expect(output, `Falta el tipo generado ${token}.`).toContain(token);
      }
    });
  }, 90_000);

  it('CA-2: compila un contrato válido con resultados, argumentos y Contexto real', () => {
    withWorkspace((workspace) => {
      const generation = workspace.run(['run', 'codegen']);
      expectProcessSuccess(generation, 'Precondición CA-2: debe existir la generación antes de compilar el contrato.');
      expect(existsSync(workspace.generatedPath), 'Precondición CA-2: falta types.ts generado.').toBe(true);
      const projectRoot = resolve(process.cwd());
      const result = compileFixture(workspace, projectRoot, 'valid.fixture');
      expectProcessSuccess(result, 'El contrato válido debe compilar en TypeScript estricto.');
    });
  }, 90_000);

  it('CA-3: rechaza las expresiones incompatibles por diagnósticos ligados a cada uso', () => {
    withWorkspace((workspace) => {
      const generation = workspace.run(['run', 'codegen']);
      expectProcessSuccess(generation, 'Precondición CA-3: debe existir la generación antes de compilar el contrato.');
      expect(existsSync(workspace.generatedPath), 'Precondición CA-3: falta types.ts generado.').toBe(true);
      const projectRoot = resolve(process.cwd());
      const result = compileFixture(workspace, projectRoot, 'invalid.fixture');
      expect(result.error, result.output).toBeUndefined();
      expect(result.signal, result.output).toBeNull();
      expect(result.status).not.toBe(0);
      const diagnostics = result.output
        .split(/\r?\n/)
        .filter((line) => /error TS\d+:/.test(line));

      expect(diagnostics, result.output).toHaveLength(3);

      for (const line of [8, 9, 10]) {
        const expected = new RegExp(
          `invalid\\.ts\\(${line},\\d+\\): error TS2322:`
        );

        expect(
          diagnostics.some((diagnostic) => expected.test(diagnostic)),
          `Falta diagnóstico de asignación incompatible en la línea ${line}.\n${result.output}`
        ).toBe(true);
      }

      expect(result.output).not.toMatch(
        /Cannot find module|Cannot find name|file not found/i
      );
    });
  }, 90_000);

  it('CA-4: genera dos veces resultados idénticos y sincronizados', () => {
    withWorkspace((workspace) => {
      const first = workspace.run(['run', 'codegen']);
      expectProcessSuccess(first, 'Primera generación CA-4.');
      expect(existsSync(workspace.generatedPath)).toBe(true);
      const firstOutput = readFileSync(workspace.generatedPath, 'utf8');

      rmSync(workspace.generatedPath);
      expect(existsSync(workspace.generatedPath)).toBe(false);

      const second = workspace.run(['run', 'codegen']);
      expectProcessSuccess(second, 'Segunda generación CA-4.');
      expect(readFileSync(workspace.generatedPath, 'utf8')).toBe(firstOutput);
    });
  }, 120_000);

  it('CA-5: codegen:check acepta sincronía y rechaza drift sin modificar el archivo', () => {
    withWorkspace((workspace) => {
      const generation = workspace.run(['run', 'codegen']);
      expectProcessSuccess(generation, 'Precondición CA-5: generar tipos sincronizados.');
      expect(existsSync(workspace.generatedPath)).toBe(true);
      const synchronized = readFileSync(workspace.generatedPath, 'utf8');
      const checkSynchronized = workspace.run(['run', 'codegen:check']);
      expectProcessSuccess(checkSynchronized, 'codegen:check debe aceptar tipos sincronizados.');
      expect(
        readFileSync(workspace.generatedPath, 'utf8')
      ).toBe(synchronized);

      const stale = `${synchronized}\n// CA-5 drift de fixture\n`;
      writeFileSync(workspace.generatedPath, stale);
      const checkStale = workspace.run(['run', 'codegen:check']);
      expect(checkStale.error, checkStale.output).toBeUndefined();
      expect(checkStale.signal, checkStale.output).toBeNull();
      expect(checkStale.status).not.toBe(0);
      expect(readFileSync(workspace.generatedPath, 'utf8')).toBe(stale);
    });
  }, 150_000);
});
