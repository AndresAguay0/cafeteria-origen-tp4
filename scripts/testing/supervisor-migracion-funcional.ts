import type { IdentidadProceso } from './bootstrap-reserva';
import { crearSupervisorCierre, type IdentidadBackend, type MarcaPersistente, type PuertosDrenaje, type RegistroCierreReserva } from './cierre-reserva';
import { ejecutarConReserva, type PuertosReserva, type SolicitudReserva } from './reserva-exclusiva';
import type { SesionControlVerificable } from './sesion-control';
import { resultadosMigracionCompletos, type ResultadoMigracion } from '../../tests/migracion-funcional-recorrido';
import { ambitoMigracionFuncional, archivoMigracionFuncional } from '../../tests/adopcion-reserva-migracion-funcional-tp4';
export { ambitoMigracionFuncional } from '../../tests/adopcion-reserva-migracion-funcional-tp4';

interface EjecucionMigracionLocal {
  readonly proceso: IdentidadProceso;
  readonly backends: readonly IdentidadBackend[];
  readonly fin: Promise<readonly ResultadoMigracion[] | undefined>;
  readonly drenaje: Omit<PuertosDrenaje, 'inspeccionarCatalogo' | 'sesion'>;
  verificarCustodia(): Promise<void>;
  cerrar(): Promise<void>;
}

export interface PuertosSupervisionMigracion {
  readonly registro: PuertosReserva['registro'] & RegistroCierreReserva;
  inventarioLocal: PuertosReserva['inventarioLocal'];
  conectarControl(): Promise<SesionControlVerificable>;
  iniciar(marca: MarcaPersistente, control: SesionControlVerificable): Promise<EjecucionMigracionLocal>;
}

export async function supervisarMigracionFuncional(
  archivos: readonly string[], solicitud: SolicitudReserva, puertos: PuertosSupervisionMigracion,
) {
  const { perfil, ejecucion } = solicitud;
  if (archivos.length !== 1 || archivos[0] !== archivoMigracionFuncional || perfil.tipo !== 'local' ||
      perfil.ambito !== ambitoMigracionFuncional) return false;
  let control: SesionControlVerificable | undefined;
  let participante: EjecucionMigracionLocal | undefined;
  let liberada = false;
  try {
    const resultado = await ejecutarConReserva(solicitud, {
      registro: puertos.registro,
      inventarioLocal: perfil => puertos.inventarioLocal(perfil),
      async inventarioDocker() { throw new Error('La selección funcional requiere custodia local.'); },
      async conectarControl() { return control = await puertos.conectarControl(); },
      async ejecutarSuite() {
        const sesion = control;
        const marca = await puertos.registro.leer(perfil.destino);
        if (!marca || marca.ejecucion !== ejecucion || !sesion || sesion.perdida.aborted ||
            !await sesion.sinOtrosBackends?.()) throw new Error('No se acreditó la exclusividad local de la migración.');
        const hijo = participante = await puertos.iniciar(marca, sesion);
        const resultados = await hijo.fin;
        const exitoso = resultados !== undefined && resultadosMigracionCompletos(resultados);
        const cierre = await crearSupervisorCierre({
          ...puertos.registro,
          async retirarSiCoincide(actual, signal) {
            await hijo.verificarCustodia();
            return puertos.registro.retirarSiCoincide(actual, signal);
          },
        }).drenar({ marca, hijo: hijo.proceso, descendientes: [], backends: hijo.backends }, 22000, {
          ...hijo.drenaje,
          supervisorPerdido: AbortSignal.any([hijo.drenaje.supervisorPerdido, sesion.perdida]),
          async inspeccionarCatalogo() {
            await hijo.verificarCustodia();
            const vacio = await sesion.sinOtrosBackends?.();
            return { activos: [], visibilidad: vacio ? 'completa' : 'parcial', actividad: exitoso && vacio ? 'ninguna' : 'desconocida' };
          },
          sesion: {
            bloqueoPerdido: sesion.perdida,
            async liberarBloqueo() { await sesion.liberarBloqueo(); return 'confirmado'; },
            async cerrar() { await sesion.cerrar(); return 'confirmado'; },
          },
        });
        liberada = cierre.estado === 'liberada';
      },
    });
    return resultado.admitida && liberada;
  } catch {
    return false;
  } finally {
    if (!liberada) await Promise.allSettled([participante?.cerrar(), control?.cerrar()]);
  }
}
