import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as esperar } from 'node:timers/promises';
import { posix } from 'node:path';
import type { ChildProcess } from 'node:child_process';
import type { TransporteComandosDocker } from './inspeccion-docker-host';
import type { PerfilTesting } from '../../src/testing/reserva-exclusiva';
import { formatosInspeccionDocker } from './inspeccion-docker-host';
import type { ResultadoCierre } from './cierre-reserva';
import { inventarioFalla30 } from './registro-falla-30';

export interface ConfiguracionTransporteDocker {
  readonly contexto: string;
  readonly daemonId: string;
  readonly recursos?: Pick<Extract<PerfilTesting, { tipo: 'docker' }>, 'contenedor' | 'red' | 'volumen' | 'ruta'> & {
    readonly control: string;
  };
  readonly timeoutMs?: number;
  readonly maxSalidaBytes?: number;
  readonly cancelacion?: AbortSignal;
}

const timeoutPredeterminadoMs = 10_000;
const salidaPredeterminadaBytes = 64 * 1024;
const formatoDaemon = '{{json .ID}}';
export const formatoEndpointContexto = '{{json .Endpoints.docker.Host}}';
const plantillaContenedor = '{"Id":{{json .Id}},"Proyecto":{{json (index .Config.Labels "com.docker.compose.project")}},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"Networks":{{json .NetworkSettings.Networks}},"Ports":{{json .NetworkSettings.Ports}}}';

function identificador(valor: string): boolean {
  return valor.length > 0 && valor.trim() === valor && !valor.startsWith('-') && !/[\0\r\n]/.test(valor);
}

function argumentosAutorizados(
  argumentos: readonly string[],
  recursos: ConfiguracionTransporteDocker['recursos'],
): boolean {
  if (argumentos.some(argumento => !argumento || /[\0\r\n]/.test(argumento))) return false;
  if (argumentos.length === 3 && argumentos[0] === 'info' &&
      argumentos[1] === '--format' && argumentos[2] === formatoDaemon) return true;
  if (!recursos || !identificador(recursos.contenedor) || !identificador(recursos.control) ||
      !identificador(recursos.red) || !identificador(recursos.volumen) ||
      !identificador(recursos.ruta.host) || recursos.ruta.puerto !== 5432) return false;
  if (argumentos.length === 5 && argumentos[0] === 'container' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      (argumentos[3] === formatosInspeccionDocker.contenedor ||
        argumentos[3] === formatosInspeccionDocker.frontera ||
        argumentos[3] === formatosInspeccionDocker.montajesCustodia) &&
      (argumentos[4] === recursos.contenedor || argumentos[4] === recursos.control)) return true;
  if (argumentos.length === 5 && argumentos[0] === 'network' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      argumentos[3] === formatosInspeccionDocker.red && argumentos[4] === recursos.red) return true;
  if (argumentos.length === 5 && argumentos[0] === 'volume' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      (argumentos[3] === formatosInspeccionDocker.volumen ||
        argumentos[3] === formatosInspeccionDocker.volumenCustodia) &&
      argumentos[4] === recursos.volumen) return true;
  if (argumentos.length === 5 && argumentos[0] === 'container' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      argumentos[3] === formatosInspeccionDocker.montaje && argumentos[4] === recursos.contenedor) return true;
  if (argumentos.length === 8 && argumentos[0] === 'container' &&
      argumentos[1] === 'ls' && argumentos[2] === '--all' && argumentos[3] === '--no-trunc' &&
      argumentos[4] === '--filter' && argumentos[5] === `volume=${recursos.volumen}` &&
      argumentos[6] === '--format' && argumentos[7] === '{{.ID}}') return true;
  return argumentos.length === 5 && argumentos[0] === 'exec' &&
    argumentos[1] === recursos.control && argumentos[2] === 'getent' &&
    argumentos[3] === 'ahostsv4' && argumentos[4] === recursos.ruta.host;
}

function fallo(): Error {
  return new Error('No se pudo completar de forma segura la inspección Docker.');
}

function esperarCierre(
  proceso: ChildProcess,
  timeoutMs: number,
  maxSalidaBytes: number,
  signal?: AbortSignal,
): Promise<{ readonly codigo: number; readonly stdout: string; readonly stderr: string }> {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let bytes = 0;
    let errorObservado = false;
    let timeout: NodeJS.Timeout | undefined;
    let finalizado = false;
    let cierreObservado: { readonly codigo: number | null; readonly senal: NodeJS.Signals | null } | undefined;
    let terminacionProgramada = false;
    let killSolicitado = false;

    const limpiar = () => {
      if (timeout) clearTimeout(timeout);
      signal?.removeEventListener('abort', abortar);
    };
    const terminar = (resultado?: { readonly codigo: number; readonly stdout: string; readonly stderr: string }) => {
      if (finalizado) return;
      finalizado = true;
      limpiar();
      if (!resultado || errorObservado) reject(fallo());
      else resolve(resultado);
    };
    const detener = () => {
      if (killSolicitado || finalizado) return;
      killSolicitado = true;
      try { proceso.kill('SIGTERM'); } catch { errorObservado = true; }
    };
    const programarTerminacion = () => {
      if (!cierreObservado || terminacionProgramada) return;
      terminacionProgramada = true;
      // Los dobles y algunos wrappers emiten close inmediatamente después de end().
      // Dejar pasar un turno permite drenar los últimos eventos data de stdout/stderr.
      queueMicrotask(() => {
        const cierre = cierreObservado;
        if (!cierre) return;
        terminar(cierre.codigo === 0 && cierre.senal === null && !errorObservado
          ? { codigo: cierre.codigo, stdout, stderr } : undefined);
      });
    };
    const abortar = () => {
      errorObservado = true;
      detener();
    };
    const acumular = (destino: 'stdout' | 'stderr', fragmento: Buffer | string) => {
      const texto = Buffer.isBuffer(fragmento) ? fragmento.toString('utf8') : fragmento;
      bytes += Buffer.byteLength(texto);
      if (bytes > maxSalidaBytes) {
        errorObservado = true;
        detener();
        return;
      }
      if (destino === 'stdout') stdout += texto;
      else stderr += texto;
    };

    proceso.stdout?.on('data', (fragmento: Buffer | string) => acumular('stdout', fragmento));
    proceso.stderr?.on('data', (fragmento: Buffer | string) => acumular('stderr', fragmento));
    proceso.once('error', () => {
      errorObservado = true;
      detener();
    });
    proceso.once('close', (codigo, senal) => {
      cierreObservado = { codigo, senal };
      programarTerminacion();
    });

    timeout = setTimeout(abortar, timeoutMs);
    if (signal?.aborted) abortar();
    else signal?.addEventListener('abort', abortar, { once: true });
  });
}

export function crearTransporteComandosDocker(
  configuracion: ConfiguracionTransporteDocker,
): TransporteComandosDocker {
  if (!identificador(configuracion.contexto) || !identificador(configuracion.daemonId) ||
      (configuracion.timeoutMs !== undefined && (!Number.isSafeInteger(configuracion.timeoutMs) || configuracion.timeoutMs <= 0)) ||
      (configuracion.maxSalidaBytes !== undefined && (!Number.isSafeInteger(configuracion.maxSalidaBytes) || configuracion.maxSalidaBytes <= 0))) {
    throw fallo();
  }
  let daemonAcreditado = false;
  let verificacionPendiente = false;
  return {
    async ejecutar(argumentos) {
      const esInfo = argumentos[0] === 'info';
      const esContexto = argumentos.length === 5 && argumentos[0] === 'context' && argumentos[1] === 'inspect' &&
        argumentos[2] === configuracion.contexto && argumentos[3] === '--format' && argumentos[4] === formatoEndpointContexto;
      if ((!esContexto && !argumentosAutorizados(argumentos, configuracion.recursos)) ||
          (configuracion.cancelacion?.aborted ?? false) ||
          (esInfo && verificacionPendiente) || (!esInfo && !esContexto && !daemonAcreditado)) throw fallo();
      if (esInfo) {
        daemonAcreditado = false;
        verificacionPendiente = true;
      }
      try {
        const entorno: NodeJS.ProcessEnv = {};
        if (process.env.PATH) entorno.PATH = process.env.PATH;
        if (process.env.SystemRoot) entorno.SystemRoot = process.env.SystemRoot;
        if (process.env.WINDIR) entorno.WINDIR = process.env.WINDIR;
        const proceso = spawn('docker', ['--context', configuracion.contexto, ...argumentos], {
          shell: false,
          windowsHide: true,
          env: entorno,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        const respuesta = await esperarCierre(
          proceso,
          configuracion.timeoutMs ?? timeoutPredeterminadoMs,
          configuracion.maxSalidaBytes ?? salidaPredeterminadaBytes,
          configuracion.cancelacion,
        );
        if (esInfo) {
          let idObservado: unknown;
          try { idObservado = JSON.parse(respuesta.stdout); } catch { throw fallo(); }
          if (idObservado !== configuracion.daemonId) throw fallo();
          daemonAcreditado = true;
        }
        return respuesta;
      } catch {
        daemonAcreditado = false;
        throw fallo();
      } finally {
        if (esInfo) verificacionPendiente = false;
      }
    },
  };
}

export class BloqueoOperativoFalla30 extends Error {
  constructor() {
    super('La ejecución operativa de falla 30 todavía está deshabilitada. Faltan el acuerdo sobre el perfil Docker privado y la evidencia de drenaje del trabajo GraphQL antes de las bajas.');
  }
}

export async function crearProyectoComposePiloto(configuracion: {
  readonly contexto: string;
  readonly daemonId: string;
  readonly proyecto: string;
  readonly checkout: string;
  readonly autorizacionSeguridadE?: import('./admision-seguridad').AutorizacionRecorridoSeguridadE;
  readonly autoridadOperativa?: boolean;
}) {
  const { contexto, daemonId, proyecto, checkout } = configuracion;
  if (!configuracion.autoridadOperativa && inventarioFalla30(configuracion.autorizacionSeguridadE?.seleccion)) {
    throw new BloqueoOperativoFalla30();
  }
  if (!identificador(contexto) || !identificador(daemonId) ||
    !/^piloto-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(proyecto) ||
    !checkout.startsWith('/') || !identificador(checkout) || posix.normalize(checkout) !== checkout) throw fallo();

  const entorno: NodeJS.ProcessEnv = process.env.PATH ? { PATH: process.env.PATH } : {};
  const entornoCompose = {
    ...entorno,
    ...(configuracion.autorizacionSeguridadE && { PILOTO_AUTORIZACION_E: JSON.stringify(configuracion.autorizacionSeguridadE) }),
    PILOTO_DB_ADMIN_PASSWORD: randomBytes(32).toString('hex'),
    PILOTO_DB_PASSWORD: randomBytes(32).toString('hex'),
  };
  const compose = [
    'compose', '--env-file', '/dev/null', '-f', posix.join(checkout, 'docker-compose.reserva-piloto.yml'),
    '-p', proyecto,
  ];
  const filtro = `label=com.docker.compose.project=${proyecto}`;
  const volumen = `${proyecto}_datos_piloto`;
  const redNombre = `${proyecto}_red_piloto`;

  async function comprobarRevisionE() {
    const autorizacion = configuracion.autorizacionSeguridadE;
    if (!autorizacion) return;
    async function git(args: readonly string[]) {
      const proceso = spawn('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], {
        cwd: checkout, shell: false, windowsHide: true, env: entorno, stdio: ['ignore', 'pipe', 'pipe'],
      });
      return (await esperarCierre(proceso, timeoutPredeterminadoMs, salidaPredeterminadaBytes)).stdout.trim();
    }
    if (await git(['rev-parse', 'HEAD']) !== autorizacion.seleccion.revision ||
        await git(['status', '--porcelain=v1', '--untracked-files=all', '--ignored=matching', '--',
          '.dockerignore', 'docker-compose.reserva-piloto.yml', 'docker/testing', 'docker/initdb/01-esquema.sql',
          'package.json', 'package-lock.json', 'tsconfig.json', 'src', 'scripts/testing', 'tests/integration/catalogo-variedades.integration.test.ts',
          'tests/adopcion-reserva-pedidos.ts', 'tests/helpers.ts', 'tests/pedidos.test.ts', 'tests/usuario-exclusivo.ts',
          'tests/seguridad-graphql.test.ts', 'tests/falla-30.ts', 'tests/falla-30-recursos.ts',
          ...(configuracion.autoridadOperativa ? ['tests', 'scripts/test-aggregate.ts'] : []),
        ])) throw new Error('El checkout no corresponde a la revisión aprobada del recorrido de E.');
  }

  async function ejecutar(args: readonly string[], plazoMs = timeoutPredeterminadoMs): Promise<string> {
    try {
      const proceso = spawn('docker', ['--context', contexto, ...args], {
        cwd: checkout, shell: false, windowsHide: true,
        env: args[0] === 'compose' ? entornoCompose : entorno,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      return (await esperarCierre(proceso, plazoMs, salidaPredeterminadaBytes)).stdout.trim();
    } catch { throw fallo(); }
  }

  async function comprobarDaemon() {
    const identidad = await ejecutar(['info', '--format', formatoDaemon]);
    if (identidad !== JSON.stringify(daemonId)) throw fallo();
  }

  async function listar() {
    const [contenedores, redes, volumenes] = await Promise.all([
      ejecutar(['container', 'ls', '--all', '--no-trunc', '--filter', filtro, '--format', '{{.ID}}']),
      ejecutar(['network', 'ls', '--no-trunc', '--filter', filtro, '--format', '{{.ID}}']),
      ejecutar(['volume', 'ls', '--filter', filtro, '--format', '{{.Name}}']),
    ]);
    return { contenedores: contenedores ? contenedores.split(/\r?\n/).sort() : [], redes, volumenes };
  }

  async function proyectoAusente() {
    const recursos = await listar();
    if (recursos.contenedores.length || recursos.redes || recursos.volumenes) return false;
    const [redNombrada, volumenNombrado] = await Promise.all([
      ejecutar(['network', 'ls', '--filter', `name=${redNombre}`, '--format', '{{.Name}}']),
      ejecutar(['volume', 'ls', '--filter', `name=${volumen}`, '--format', '{{.Name}}']),
    ]);
    return !redNombrada && !volumenNombrado;
  }

  await comprobarRevisionE();
  await comprobarDaemon();
  if (!await proyectoAusente()) throw fallo();
  await ejecutar([...compose, 'up', '--build', '--no-start', 'db-test', 'control-piloto'], 600_000);
  await comprobarDaemon();
  const [contenedor, control, observados] = await Promise.all([
    ejecutar([...compose, 'ps', '--all', '--quiet', 'db-test']),
    ejecutar([...compose, 'ps', '--all', '--quiet', 'control-piloto']),
    listar(),
  ]);
  const red = observados.redes;
  function coincide(observado: Awaited<ReturnType<typeof listar>>) {
    return observado.redes === red && observado.volumenes === volumen &&
      observado.contenedores.length === 2 && observado.contenedores.includes(contenedor) &&
      observado.contenedores.includes(control);
  }
  if (![contenedor, control, red].every(id => /^[a-f0-9]{64}$/.test(id)) ||
    contenedor === control || !coincide(observados)) throw fallo();

  let controlCerrado = false;
  async function descartar() {
    try {
      await comprobarDaemon();
      if (!coincide(await listar())) return 'incierto' as const;
      await ejecutar([...compose, 'down', '--volumes'], 60_000);
      await comprobarDaemon();
      return await proyectoAusente() ? 'confirmado' as const : 'incierto' as const;
    } catch { return 'incierto' as const; }
  }
  return {
    recursos: Object.freeze({ contenedor, control, red, volumen }),
    passwordTesting: entornoCompose.PILOTO_DB_PASSWORD,
    async iniciarControl() {
      await comprobarRevisionE();
      await comprobarDaemon();
      if (!coincide(await listar())) throw fallo();
      await ejecutar(['start', contenedor], 60_000);
      const plazo = Date.now() + 70_000;
      for (;;) {
        // El entrypoint oficial solo ejecuta postgres como PID 1 después
        // de terminar la inicialización y apagar el servidor temporal.
        const procesoFinal = await ejecutar(['exec', contenedor, 'cat', '/proc/1/comm']);
        if (procesoFinal === 'postgres') {
          const sockets = await ejecutar(['exec', contenedor, 'cat', '/proc/net/tcp', '/proc/net/tcp6']);
          if (sockets.split(/\r?\n/).some(linea => {
            const [, local, , estado] = linea.trim().split(/\s+/);
            return local?.endsWith(':1538') && estado === '0A';
          })) break;
        }
        if (Date.now() >= plazo) throw fallo();
        await esperar(1000);
      }
      await comprobarDaemon();
      if (!coincide(await listar())) throw fallo();
      return spawn('docker', ['--context', contexto, 'start', '--attach', '--interactive', control], {
        cwd: checkout, shell: false, windowsHide: true, env: entorno, stdio: 'pipe',
      });
    },
    async confirmarControlCerrado(): Promise<boolean> {
      await comprobarDaemon();
      if (await ejecutar(['wait', control]) !== '0') return false;
      const observado: unknown = JSON.parse(await ejecutar([
        'container', 'inspect', '--format', formatosInspeccionDocker.contenedor, control,
      ]));
      controlCerrado = typeof observado === 'object' && observado !== null &&
        'Id' in observado && observado.Id === control && 'Proyecto' in observado && observado.Proyecto === proyecto &&
        'Running' in observado && observado.Running === false;
      return controlCerrado;
    },
    async descartarPropio(cierre: ResultadoCierre): Promise<'confirmado' | 'incierto'> {
      if (cierre.estado !== 'liberada') return 'incierto';
      return descartar();
    },
    async descartarSinParticipante() {
      return controlCerrado ? descartar() : 'incierto' as const;
    },
  };
}
