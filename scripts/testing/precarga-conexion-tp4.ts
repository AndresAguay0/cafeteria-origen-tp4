import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { isMainThread } from 'node:worker_threads';
import type { PuertosAdmisionSeguridad } from './admision-seguridad';
import type { ConfirmacionCierre } from './cierre-reserva';

const spawnOriginal = childProcess.spawn;

function enlaceDisponible(pid: number, vigencia: AbortSignal): boolean {
  return isMainThread && pid === process.pid && !vigencia.aborted && childProcess.spawn === spawnOriginal &&
    !require.cache[require.resolve('../../src/app.ts')] &&
    !require.cache[require.resolve('../../src/routes/admin.routes.ts')] &&
    !require.cache[require.resolve('../../src/services/conexion.service.ts')];
}

export async function precargarSpawnConexionTp4(
  pid: number, vigencia: AbortSignal, cargarDoble: NonNullable<PuertosAdmisionSeguridad['cargarDobleConexionTp4']>,
) {
  if (!enlaceDisponible(pid, vigencia)) return;
  const doble = await cargarDoble();
  if (!enlaceDisponible(pid, vigencia) || typeof doble?.spawn !== 'function' ||
      typeof doble.trabajosPendientes !== 'function') return;

  let activo = true;
  // El doble implementa solo la parte de ChildProcess que consume la ruta.
  const spawn = ((...argumentos: unknown[]) => {
    if (!activo || vigencia.aborted) throw new Error('La precarga de conexión perdió su vigencia.');
    return doble.spawn(...argumentos);
  }) as typeof spawnOriginal;
  childProcess.spawn = spawn;
  syncBuiltinESMExports();

  return (fin: ConfirmacionCierre): ConfirmacionCierre => {
    // Ante incertidumbre, el participante conserva el enlace revocado hasta que termine.
    activo = false;
    if (fin !== 'confirmado' || doble.trabajosPendientes().length !== 0 ||
        vigencia.aborted || childProcess.spawn !== spawn) return 'incierto';
    childProcess.spawn = spawnOriginal;
    syncBuiltinESMExports();
    return 'confirmado';
  };
}
