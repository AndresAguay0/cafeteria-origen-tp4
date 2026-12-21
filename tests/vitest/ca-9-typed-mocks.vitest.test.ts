import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import express, { type Request, type Response } from 'express';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { describe, expect, it } from 'vitest';

import type * as catalogo from '../../src/services/catalogo.service';
import type * as sesion from '../../src/services/sesion.service';
import type { Contexto } from '../../src/graphql/contexto';
import {
  crearContextoMock,
  crearMockFetch,
  crearMockFuncion,
  type ContextoMockOptions,
} from './helpers/doubles';

interface CapturedExpressContext {
  req: Request;
  res: Response;
}

function capturarReqResExpress(): CapturedExpressContext {
  const app = express();
  let captured: CapturedExpressContext | undefined;
  app.use((req, res) => {
    captured = { req, res };
  });

  const req = new IncomingMessage(new Socket());
  req.url = '/';
  req.method = 'GET';

  const res = new ServerResponse(req);
  app(req, res);
  if (!captured) throw new Error('No se capturó el contexto Express aislado.');
  return captured;
}

function compileFixture(source: string, name: string): { status: number | null; output: string } {
  const directory = mkdtempSync(join(__dirname, 'helpers', '.ca9-typecheck-'));
  const fixturePath = join(directory, name);
  const configPath = join(directory, 'tsconfig.json');
  const root = resolve(__dirname, '..', '..');

  try {
    writeFileSync(fixturePath, source);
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

    const compiler = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
    const result = spawnSync(process.execPath, [compiler, '--project', configPath, '--pretty', 'false'], {
      cwd: root,
      encoding: 'utf8',
      env: environmentWithoutDatabase(),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
    });
    return {
      status: result.status,
      output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
    };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function environmentWithoutDatabase(): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith('DB_')) environment[name] = value;
  }
  environment.NODE_ENV = 'test';
  return environment;
}

describe('CA-9: mocks reutilizables tipados', () => {
  it('configura un mock síncrono derivado de sesion.cerrarSesion', () => {
    const mockCerrarSesion = crearMockFuncion<typeof sesion.cerrarSesion>();
    let invocations = 0;
    mockCerrarSesion.mockImplementation(() => {
      invocations += 1;
    });

    const { req, res } = capturarReqResExpress();
    mockCerrarSesion(req, res);
    expect(invocations).toBe(1);
  });

  it('configura respuestas y errores de un servicio asíncrono sin invocarlo por defecto', async () => {
    const mockObtener = crearMockFuncion<typeof catalogo.obtener>();
    expect(() => mockObtener(1)).toThrow('CA9_MOCK_NOT_CONFIGURED');

    mockObtener.mockResolvedValue(null);
    await expect(mockObtener(1)).resolves.toBeNull();

    const failure = new Error('fallo de fixture');
    mockObtener.mockRejectedValue(failure);
    await expect(mockObtener(1)).rejects.toBe(failure);
  });

  it('crea Contextos tipados independientes y aplica overrides por invocación', () => {
    let configuredRequest = false;
    let configuredResponse = false;
    const usuario: NonNullable<Contexto['usuario']> = {
      id: 17,
      username: 'barista',
      rol: 'barista',
      nombre: 'Ana',
    };
    const options: ContextoMockOptions = {
      usuario,
      configurarReq: (req) => {
        req.sesion = {
          usuario,
          csrfToken: 'fixture-token',
          creadaEn: 1,
          expiraEn: null,
        };
        configuredRequest = true;
      },
      configurarRes: (res) => {
        res.locals.ca9Fixture = true;
        configuredResponse = true;
      },
    };

    const first: Contexto = crearContextoMock(options);
    const second: Contexto = crearContextoMock();
    expect(first.usuario).toEqual(usuario);
    expect(second.usuario).toBeNull();
    expect(first.csrfToken).toBe('fixture-token');
    expect(second.csrfToken).toBeNull();
    expect(first).not.toBe(second);
    expect(first.req).not.toBe(second.req);
    expect(first.res).not.toBe(second.res);
    expect(configuredRequest).toBe(true);
    expect(configuredResponse).toBe(true);
    expect(first.req.sesion).toEqual({
      usuario,
      csrfToken: 'fixture-token',
      creadaEn: 1,
      expiraEn: null,
    });
    expect(first.res.locals.ca9Fixture).toBe(true);
    expect(second.req.sesion).toBeUndefined();
    expect(second.res.locals.ca9Fixture).toBeUndefined();
  });

  it('usa un mock de fetch configurable que no delega a la red', async () => {
    const mockFetch = crearMockFetch();
    await expect(mockFetch('https://example.invalid/unconfigured')).rejects.toThrow(
      'CA9_FETCH_NOT_CONFIGURED'
    );
    mockFetch.mockResolvedValue(new Response('fixture response', { status: 200 }));

    const response = await mockFetch('https://example.invalid/fixture');
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('fixture response');
  });

  it('comprueba contratos válidos y rechaza un argumento incompatible con TS2345', () => {
    const positive = compileFixture(
      [
        "import type * as catalogo from '../../../../src/services/catalogo.service';",
        "import type * as sesion from '../../../../src/services/sesion.service';",
        "import type { Contexto } from '../../../../src/graphql/contexto';",
        "import { crearContextoMock, crearMockFetch, crearMockFuncion } from '../doubles';",
        'const obtener = crearMockFuncion<typeof catalogo.obtener>();',
        'const producto = obtener(1);',
        'const cerrar = crearMockFuncion<typeof sesion.cerrarSesion>();',
        'declare const req: Parameters<typeof sesion.cerrarSesion>[0];',
        'declare const res: Parameters<typeof sesion.cerrarSesion>[1];',
        'cerrar(req, res);',
        'const contexto: Contexto = crearContextoMock();',
        'const fetchMock = crearMockFetch();',
        'const respuesta: Promise<Response> = fetchMock(new Request("https://example.invalid"));',
        'void producto;',
        'void contexto;',
        'void respuesta;',
      ].join('\n'),
      'ca9-positive.ts'
    );
    expect(positive.status, positive.output).toBe(0);

    const negative = compileFixture(
      [
        "import type * as catalogo from '../../../../src/services/catalogo.service';",
        "import { crearMockFuncion } from '../doubles';",
        'const obtener = crearMockFuncion<typeof catalogo.obtener>();',
        'obtener({});',
      ].join('\n'),
      'ca9-negative.ts'
    );
    expect(negative.status).not.toBe(0);
    expect(negative.output).toContain('ca9-negative.ts(4,9)');
    expect(negative.output).toContain('error TS2345');
  }, 60_000);
});
