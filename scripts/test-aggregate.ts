import { seleccionFuncionalCompleta } from "./testing/inventario-runners";
import { spawn } from 'node:child_process';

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
    if (!name.startsWith('DB_')) childEnvironment[name] = value;
  }
  childEnvironment.NODE_ENV = 'test';
  return childEnvironment;
}

async function main(): Promise<void> {
  const nodeScript = process.argv[2];
  if (nodeScript !== 'test:node' && nodeScript !== 'test:node:todo') {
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
  const seleccionValida =
    nodeScript !== "test:node" || seleccionFuncionalCompleta();

  if (!seleccionValida) {
    console.error("Seleccion funcional incompleta, duplicada o no autorizada.");
  }

  const results = await Promise.all([
    seleccionValida
      ? runNpmScriptWithCli(npmCli, nodeScript, inheritedEnvironment)
      : Promise.resolve({ success: false }),
    runNpmScriptWithCli(npmCli, 'test:vitest', vitestEnvironment),
  ]);

  process.exitCode = results.every((result) => result.success) ? 0 : 1;
}

function runNpmScriptWithCli(
  npmCli: string,
  script: string,
  environment: NodeJS.ProcessEnv
): Promise<ChildResult> {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(process.execPath, [npmCli, 'run', script], {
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
