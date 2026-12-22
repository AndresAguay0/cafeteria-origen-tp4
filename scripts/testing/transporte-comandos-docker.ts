import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import type { TransporteComandosDocker } from './inspeccion-docker-host';
import type { PerfilTesting } from '../../src/testing/reserva-exclusiva';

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
const plantillaContenedor = '{"Id":{{json .Id}},"Proyecto":{{json (index .Config.Labels "com.docker.compose.project")}},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"Networks":{{json .NetworkSettings.Networks}},"Ports":{{json .NetworkSettings.Ports}}}';

function identificador(valor: string): boolean {
  return valor.length > 0 && valor.trim() === valor && !/[\0\r\n]/.test(valor);
}

function argumentosAutorizados(argumentos: readonly string[]): boolean {
  if (argumentos.some(argumento => !argumento || /[\0\r\n]/.test(argumento))) return false;
  if (argumentos.length === 3 && argumentos[0] === 'info' &&
      argumentos[1] === '--format' && argumentos[2] === formatoDaemon) return true;
  if (argumentos.length === 5 && argumentos[0] === 'container' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      argumentos[3] === plantillaContenedor && identificador(argumentos[4]!)) return true;
  if (argumentos.length === 5 && argumentos[0] === 'network' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      /^\{.*"Internal":\{\{json \.Internal\}\}.*\}$/.test(argumentos[3]!) &&
      identificador(argumentos[4]!)) return true;
  if (argumentos.length === 5 && argumentos[0] === 'volume' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      /^\{.*"Name":\{\{json \.Name\}\}.*\}$/.test(argumentos[3]!) &&
      identificador(argumentos[4]!)) return true;
  if (argumentos.length === 5 && argumentos[0] === 'container' &&
      argumentos[1] === 'inspect' && argumentos[2] === '--format' &&
      argumentos[3] === '{{range .Mounts}}{{if and (eq .Type "volume") (eq .Destination "/var/lib/postgresql/data")}}{{println .Name}}{{end}}{{end}}' &&
      identificador(argumentos[4]!)) return true;
  if (argumentos.length === 8 && argumentos[0] === 'container' &&
      argumentos[1] === 'ls' && argumentos[2] === '--all' && argumentos[3] === '--no-trunc' &&
      argumentos[4] === '--filter' && argumentos[5]?.startsWith('volume=') &&
      identificador(argumentos[5].slice('volume='.length)) &&
      argumentos[6] === '--format' && argumentos[7] === '{{.ID}}') return true;
  return argumentos.length === 5 && argumentos[0] === 'exec' &&
    identificador(argumentos[1]!) && argumentos[2] === 'getent' &&
    argumentos[3] === 'ahostsv4' && identificador(argumentos[4]!);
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
  return {
    async ejecutar(argumentos) {
      if (!argumentosAutorizados(argumentos) ||
          (configuracion.cancelacion?.aborted ?? false) ||
          (argumentos[0] !== 'info' && !daemonAcreditado)) throw fallo();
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
        if (argumentos[0] === 'info') {
          let idObservado: unknown;
          try { idObservado = JSON.parse(respuesta.stdout); } catch { throw fallo(); }
          if (idObservado !== configuracion.daemonId) throw fallo();
          daemonAcreditado = true;
        }
        return respuesta;
      } catch {
        throw fallo();
      }
    },
  };
}
