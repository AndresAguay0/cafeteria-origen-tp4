import { spawn } from 'node:child_process';
import { readlinkSync } from 'node:fs';
import { argumentosHistoricos, seleccionFuncionalCompleta } from './testing/seleccion-funcional';

interface ChildResult {
  success: boolean;
}

function findNpmCli(): string {
  const npmCli = process.env.npm_execpath;
  if (!npmCli) {
    throw new Error('No se pudo localizar npm-cli.js: npm_execpath no está definido.');
  }
  return npmCli;
}

function environmentWithoutDatabase(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const childEnvironment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(environment)) {
    if (!/^(DB_|PG|DATABASE_URL$|ORIGEN_RESERVA_LOCAL$)/i.test(name)) childEnvironment[name] = value;
  }
  childEnvironment.NODE_ENV = 'test';
  return childEnvironment;
}

async function main(): Promise<void> {
  const nodeScript = process.argv[2];
  if (nodeScript === 'test:seguridad') {
    const { coincideEntradaSeguridad, ejecutarRunnerSeguridad } = await import('./testing/runner-seguridad');
    const completa = coincideEntradaSeguridad(process.argv.slice(3)) && await ejecutarRunnerSeguridad();
    if (!completa) console.error('La batería de seguridad requiere acreditar las selecciones TP4 vigentes, falla 30 y el complemento histórico.');
    process.exitCode = completa ? 0 : 1;
    return;
  }
  if (nodeScript === 'test:node:docker') {
    process.exitCode = (await ejecutarHistoricoDocker(process.env)).success ? 0 : 1;
    return;
  }
  if (nodeScript !== 'test:funcional-local' && nodeScript !== 'test:node' && nodeScript !== 'test:node:todo') {
    console.error('Uso: npm test o npm run test:todo.');
    process.exitCode = 1;
    return;
  }

  let npmCli: string;
  try {
    npmCli = findNpmCli();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error desconocido';
    console.error(message);
    process.exitCode = 1;
    return;
  }

  const inheritedEnvironment = { ...process.env };
  const vitestEnvironment = environmentWithoutDatabase(inheritedEnvironment);
  const results = await Promise.all([
    ejecutarNode(npmCli, nodeScript, inheritedEnvironment),
    ejecutarVitest(npmCli, nodeScript, vitestEnvironment),
  ]);

  process.exitCode = results.every((result) => result.success) ? 0 : 1;
}

async function ejecutarHistoricoDocker(entorno: NodeJS.ProcessEnv): Promise<ChildResult> {
  const archivos = seleccionFuncionalCompleta();
  if (!archivos || process.argv.length !== 3 || entorno.DB_HOST !== 'db-test' || entorno.DB_PORT !== '5432' ||
      entorno.ORIGEN_RESERVA_LOCAL || entorno.NODE_TEST_CONTEXT || entorno.NODE_OPTIONS) {
    console.error('El complemento histórico requiere la selección aprobada y el entorno exclusivo de app-test.');
    return { success: false };
  }
  try {
    const { validarEntornoTesting } = await import('../src/testing/arranque');
    validarEntornoTesting(entorno);
  } catch {
    console.error('El entorno de testing del complemento histórico no es válido.');
    return { success: false };
  }
  return lanzar(argumentosHistoricos(archivos, ['--test-reporter=./scripts/testing/reporte-historico-docker.ts']),
    'Node histórico Docker', entorno);
}

async function ejecutarNode(npmCli: string, script: string, entorno: NodeJS.ProcessEnv): Promise<ChildResult> {
  if (script === 'test:node:todo') return runNpmScriptWithCli(npmCli, script, entorno);
  const archivos = seleccionFuncionalCompleta();
  if (!archivos) {
    console.error('Seleccion funcional incompleta, duplicada o no autorizada.');
    return { success: false };
  }
  if (script === 'test:node') return runNpmScriptWithCli(npmCli, script, entorno);
  if (!entorno.ORIGEN_RESERVA_LOCAL || entorno.NODE_ENV !== 'test') {
    console.error('La batería funcional requiere una constancia local vigente y NODE_ENV=test.');
    return { success: false };
  }
  try {
    const { ejecutarFuncionalLocal } = await import('./testing/runner-funcional-local');
    const entornoHistorico = { ...entorno };
    delete entornoHistorico.ORIGEN_RESERVA_LOCAL;
    return { success: await ejecutarFuncionalLocal(archivos, entorno, argumentos => lanzar(argumentos, 'Node funcional', entornoHistorico)) };
  } catch {
    console.error('Falló la admisión, ejecución o cierre de la batería funcional local.');
    return { success: false };
  }
}

function runNpmScriptWithCli(
  npmCli: string,
  script: string,
  environment: NodeJS.ProcessEnv
): Promise<ChildResult> {
  return lanzar([npmCli, 'run', script], script, environment);
}

function ejecutarVitest(npmCli: string, entrada: string, entorno: NodeJS.ProcessEnv): Promise<ChildResult> {
  if (entrada !== 'test:funcional-local' || process.platform !== 'linux' || process.geteuid?.() !== 0 ||
      readlinkSync('/proc/self/ns/net') === readlinkSync('/proc/1/ns/net')) {
    return runNpmScriptWithCli(npmCli, 'test:vitest', entorno);
  }
  const { SUDO_UID: uid, SUDO_GID: gid } = entorno;
  if (!/^[1-9]\d{0,8}$/.test(uid ?? '') || !/^[1-9]\d{0,8}$/.test(gid ?? '')) {
    console.error('Vitest local Linux requiere la cuenta sin privilegios de la custodia.');
    return Promise.resolve({ success: false });
  }
  const argumentos = [
    '--net', '--', '/bin/sh', '-c',
    '/usr/sbin/ip link set dev lo up && exec "$@"',
    'origen-vitest', '/usr/bin/setpriv', `--reuid=${uid}`, `--regid=${gid}`, '--clear-groups',
    '--inh-caps=-all', '--ambient-caps=-all', '--bounding-set=-all', '--no-new-privs',
    process.execPath, npmCli, 'run', 'test:vitest',
  ];
  const { HOME, XDG_CONFIG_HOME, XDG_STATE_HOME, XDG_CACHE_HOME, ...explicito } = entorno;
  return lanzar(argumentos, 'test:vitest', explicito, '/usr/bin/unshare');
}

function lanzar(argumentos: string[], script: string, environment: NodeJS.ProcessEnv, programa = process.execPath): Promise<ChildResult> {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(programa, argumentos, {
        cwd: process.cwd(),
        env: environment,
        shell: false,
        stdio: 'inherit',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'error desconocido';
      console.error(`No se pudo iniciar el script ${script}: ${message}`);
      resolve({ success: false });
      return;
    }

    let spawnFailed = false;
    child.once('error', (error) => {
      spawnFailed = true;
      console.error(`No se pudo iniciar el script ${script}: ${error.message}`);
    });
    child.once('close', (code, signal) => {
      resolve({ success: !spawnFailed && code === 0 && signal === null });
    });
  });
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'error desconocido';
  console.error(`Falló el agregador de tests: ${message}`);
  process.exitCode = 1;
});
