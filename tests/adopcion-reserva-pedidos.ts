import { arrancarParticipante, type EntradaParticipante, type CanalParticipante } from '../scripts/testing/bootstrap-reserva';
import {
  crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
} from '../src/testing/proveedor-conexiones-reservadas';

type Adopcion = {
  verificar(): Promise<void>;
  preparacion?: ReturnType<typeof crearPoolReservado>;
  persistencia: ReturnType<typeof crearPoolReservado>;
  limpieza: ReturnType<typeof crearPoolReservado>;
  retener(motivo: 'escritura-incierta' | 'propiedad-dudosa'): void;
};

let actual: Adopcion | undefined;

export function seleccionReservadaPedidos(): boolean {
  return actual !== undefined;
}

export function obtenerReservaPedidos(): Adopcion {
  if (!actual) throw new Error('No se pudo acreditar la exclusividad de pedidos.');
  return actual;
}

export async function arrancarPedidosReservados(
  entrada: EntradaParticipante,
  canal: CanalParticipante,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
  cargar: () => Promise<void>,
) {
  const esperado = entrada.solicitud;
  const { contexto, puertos } = instalacion;
  const [lectura, preparacion, escucha] = esperado.capacidades;
  const operativo = esperado.capacidades.length === 3 && lectura === 'leer' &&
    preparacion === 'preparar' && escucha === 'escuchar';
  const propositos = ['peticion', 'persistencia', 'limpieza'] as const;
  if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
      (!operativo && (esperado.capacidades.length !== 1 || lectura !== 'leer')) ||
      contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
      contexto.destino.instancia !== esperado.destino.instancia || contexto.destino.base !== esperado.destino.base ||
      contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
      contexto.capacidades.length !== (operativo ? 4 : 3) ||
      (operativo && !contexto.capacidades.includes('preparacion')) ||
      !propositos.every(p => contexto.capacidades.includes(p))) {
    return { codigoSalida: 1 } as const;
  }
  const perdida = AbortSignal.any([canal.desconexion, puertos.sesion.perdida]);
  async function verificar() {
    if (perdida.aborted || !await instalacion.acreditarParticipante(contexto) || perdida.aborted) {
      throw new Error('Se perdió la reserva exclusiva de pedidos.');
    }
  }
  const base = {
    ...instalacion,
    puertos: {
      sesion: {
        perdida,
        comprobar: puertos.sesion.comprobar,
        invalidar: puertos.sesion.invalidar,
      },
      retenerBarrera: puertos.retenerBarrera,
      diagnosticar: puertos.diagnosticar,
    },
  };
  const errores: unknown[] = [];
  const instalado: { recorrido?: Adopcion } = {};
  const salida = await arrancarParticipante(entrada, {
    canal: { desconexion: perdida, solicitar: solicitud => canal.solicitar(solicitud) },
    async instalarGuarda() {
      await verificar();
      instalarProveedorReservado({ ...base, proposito: 'peticion' });
      instalado.recorrido = actual = {
        verificar,
        preparacion: operativo ? crearPoolReservado({ ...base, proposito: 'preparacion' }) : undefined,
        persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
        limpieza: crearPoolReservado({ ...base, proposito: 'limpieza' }),
        retener: motivo => puertos.retenerBarrera(motivo),
      };
    },
    async cargarSuite() {
      await verificar();
      try { await cargar(); }
      catch (error) { errores.push(error); throw error; }
    },
  });
  const recorrido = instalado.recorrido;
  if (recorrido) {
    actual = undefined;
    for (const pool of [recorrido.preparacion, recorrido.persistencia, recorrido.limpieza]) {
      try { await pool?.end(); }
      catch (error) {
        errores.push(error);
        try { recorrido.retener('escritura-incierta'); }
        catch (retencion) { errores.push(retencion); }
      }
    }
  }
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, 'Falló el recorrido reservado de pedidos o su cierre.');
  return salida;
}
