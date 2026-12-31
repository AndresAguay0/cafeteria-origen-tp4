import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const archivos = ['tests/pedidos.test.ts', 'tests/limpieza-pedidos-test.test.ts'];

type Variante = 'completa' | 'duplicada' | 'incompleta' | 'sin modo' | 'omitida' | 'fallida' | 'caso duplicado';

function ejecutar(variante: Variante) {
  const raiz = process.cwd();
  const temporal = mkdtempSync(join(raiz, '.origen-funcional-docker-'));
  try {
    cpSync('scripts', join(temporal, 'scripts'), { recursive: true });
    cpSync('src/testing', join(temporal, 'src/testing'), { recursive: true });
    mkdirSync(join(temporal, 'tests'));
    const paquete = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    const seleccion = variante === 'duplicada' ? [...archivos, archivos[0]]
      : variante === 'incompleta' ? archivos.slice(0, 1) : archivos;
    paquete.scripts['test:node'] = ['node', '--import', 'tsx', '--test', '--test-concurrency=1', ...seleccion].join(' ');
    writeFileSync(join(temporal, 'package.json'), JSON.stringify(paquete));
    writeFileSync(join(temporal, 'scripts/testing/inventario-funcional-aprobado.json'), JSON.stringify(archivos));
    writeFileSync(join(temporal, archivos[0]), `
      import { before, describe, test } from 'node:test';
      describe('Pedidos', () => {
        before(() => console.log('HOOK_HISTORICO'));
        for (let i = 1; i <= 5; i++) {
          const numero = ${variante === 'caso duplicado'} && i === 5 ? 4 : i;
          test('pedido histórico ' + numero, { skip: ${variante === 'omitida'} && i === 5 }, () => {});
        }
      });
      describe('Pedidos reservados', () => {
        before(() => { throw new Error('HOOK_RESERVADO'); });
        test('CA-19', () => {});
        test('CA-20', () => {});
      });
    `);
    writeFileSync(join(temporal, archivos[1]), `
      import { test } from 'node:test';
      test('regresión de limpieza', () => { if (${variante === 'fallida'}) throw new Error('FALLO_LIMPIEZA'); });
    `);

    const comando = paquete.scripts['test:node:docker'];
    expect(comando, 'Falta la entrada del complemento histórico Docker').toBeDefined();
    const [ejecutable, ...argumentos] = comando.split(/\s+/);
    expect(ejecutable).toBe('node');
    const env = Object.fromEntries(Object.entries(process.env).filter(([clave]) =>
      !/^(DB_|PG|DATABASE_URL|NODE_OPTIONS|NODE_TEST_CONTEXT|DOTENV_|ORIGEN_|npm_)/i.test(clave),
    ));
    const salida = spawnSync(process.execPath, argumentos, {
      cwd: temporal,
      env: { ...env, NODE_ENV: variante === 'sin modo' ? undefined : 'test', DB_HOST: 'db-test',
        DB_PORT: '5432', DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: 'doble',
        SESSION_SECRET: 'doble', TEST_RESET_TOKEN: 'a'.repeat(64), TEST_CLIENT_PASSWORD: 'doble', TEST_BARISTA_PASSWORD: 'doble' },
      encoding: 'utf8',
      timeout: 10000,
    });
    expect(salida.error).toBeUndefined();
    expect(salida.signal).toBeNull();
    return salida;
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
}

it('CA-5: Node Docker ejecuta una vez el complemento sin cargar el hook reservado', () => {
  const salida = ejecutar('completa');
  expect(salida.status, salida.stdout + salida.stderr).toBe(0);
  expect(salida.stdout.match(/HOOK_HISTORICO/g)).toHaveLength(1);
  expect(salida.stdout).toMatch(/^# pass 6$/m);
  expect(salida.stdout).toContain('regresión de limpieza');
  expect(salida.stdout).not.toMatch(/HOOK_RESERVADO|CA-19|CA-20/);
});

it.each(['duplicada', 'incompleta', 'sin modo'] as const)('CA-5: una selección %s se rechaza antes de cargar las suites', variante => {
  const salida = ejecutar(variante);
  expect(salida.status).toBe(1);
  expect(salida.stdout).not.toContain('HOOK_HISTORICO');
});

it.each(['omitida', 'fallida'] as const)('CA-5: una ejecución histórica %s no acredita el tramo', variante => {
  const salida = ejecutar(variante);
  expect(salida.status).toBe(1);
  expect(salida.stdout).toContain('regresión de limpieza');
});

it('CA-31 y CA-5: un caso histórico repetido no acredita la omisión de otro aunque el conteo coincida', () => {
  const salida = ejecutar('caso duplicado');
  expect(salida.status, salida.stdout + salida.stderr).toBe(1);
});

it('CA-5: la imagen de Vitest incluye los archivos del piloto que leen las pruebas', () => {
  const copias = readFileSync('Dockerfile', 'utf8').split(/\r?\n/)
    .filter(linea => linea.startsWith('COPY ')).map(linea => linea.split(/\s+/).slice(1));
  for (const archivo of ['docker-compose.reserva-piloto.yml', ...['control', 'postgres'].flatMap(servicio => {
    const receta = `docker/testing/piloto-${servicio}.Dockerfile`;
    return [receta, `${receta}.dockerignore`];
  })]) {
    expect(copias.some(copia => copia.slice(0, -1).includes(archivo) &&
      [archivo, archivo.replace(/[^/]+$/, ''), './' + archivo, './' + archivo.replace(/[^/]+$/, '')].includes(copia.at(-1) ?? '')),
    `Falta ${archivo} en su ruta dentro de /app`).toBe(true);
  }
});
