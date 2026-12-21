import type { IdentidadProceso } from './bootstrap-reserva';
import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';
import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';

export interface MarcaPersistente {
  readonly destino: DestinoCanonico;
  readonly ejecucion: string;
  readonly revision: string;
}

export interface RegistroCierreReserva {
  leer(destino: DestinoCanonico): Promise<MarcaPersistente | undefined>;
  // El retiro atómico exige la marca completa y una señal vigente al aplicar el cambio.
  // Un fallo o desconexión sin resultado concluyente no debe aplicar un retiro diferido.
  retirarSiCoincide(esperada: MarcaPersistente, cancelacion?: AbortSignal): Promise<boolean>;
}

export interface IdentidadBackend {
  readonly pid: number;
  readonly inicio: string;
}

export interface ControlRecorrido {
  readonly marca: MarcaPersistente;
  readonly hijo: IdentidadProceso;
  readonly descendientes: readonly IdentidadProceso[];
  readonly backends: readonly IdentidadBackend[];
}

export type ConfirmacionCierre = 'confirmado' | 'incierto';

export interface EvidenciaArbol {
  readonly raiz: IdentidadProceso;
  readonly cobertura: 'completa' | 'incompleta';
  readonly cerrados: readonly IdentidadProceso[];
  readonly pendientes: readonly IdentidadProceso[];
}

export interface CatalogoCierre {
  readonly visibilidad: 'completa' | 'parcial';
  // La sesión de control propia se verifica por separado.
  readonly activos: readonly IdentidadBackend[];
  readonly actividad: 'ninguna' | 'inesperada' | 'desconocida';
}

export interface RelojDrenaje {
  programar(plazoMs: number, vencer: () => void): () => void;
}

export interface PuertosDrenaje {
  readonly supervisorPerdido: AbortSignal;
  readonly reloj: RelojDrenaje;
  bloquearTrabajo(): Promise<ConfirmacionCierre>;
  cerrarHijo(): Promise<IdentidadProceso | undefined>;
  cerrarArbol(): Promise<EvidenciaArbol>;
  cerrarListeners(): Promise<ConfirmacionCierre>;
  cerrarPools(): Promise<ConfirmacionCierre>;
  cerrarConexiones(): Promise<ConfirmacionCierre>;
  inspeccionarCatalogo(marca: MarcaPersistente): Promise<CatalogoCierre>;
  readonly sesion: {
    // El puerto está vinculado a la sesión propia de la marca. La señal es para pérdidas inesperadas.
    readonly bloqueoPerdido: AbortSignal;
    liberarBloqueo(cancelacion?: AbortSignal): Promise<ConfirmacionCierre>;
    cerrar(cancelacion?: AbortSignal): Promise<ConfirmacionCierre>;
  };
}

export interface SolicitudRecuperacion {
  readonly marca: MarcaPersistente;
  readonly orden: string;
}

export type EvidenciaRecuperacion =
  | { readonly tipo: 'destino-descartado'; readonly marca: MarcaPersistente; readonly descarte: ConfirmacionCierre }
  | {
    readonly tipo: 'recursos-cerrados';
    readonly marca: MarcaPersistente;
    readonly ceseRecursos: ConfirmacionCierre;
    readonly cierreSesion: ConfirmacionCierre;
    readonly residuos: 'resueltos' | 'pendientes';
    readonly catalogo: CatalogoCierre;
  };

export interface PuertosRecuperacion {
  // La orden aportada no autoriza por sí sola: la comprueba la autoridad inyectada.
  autorizar(solicitud: SolicitudRecuperacion): Promise<boolean>;
  verificar(solicitud: SolicitudRecuperacion): Promise<EvidenciaRecuperacion | undefined>;
}

export type ResultadoCierre = { readonly estado: 'liberada' | 'retenida' };

export interface SupervisorCierreReserva {
  drenar(recorrido: ControlRecorrido, plazoMs: number, puertos: PuertosDrenaje): Promise<ResultadoCierre>;
  recuperar(solicitud: SolicitudRecuperacion, puertos: PuertosRecuperacion): Promise<ResultadoCierre>;
}

const retenida: ResultadoCierre = Object.freeze({ estado: 'retenida' });
const liberada: ResultadoCierre = Object.freeze({ estado: 'liberada' });

function marcaValida(marca: MarcaPersistente): boolean {
  return identificadorExplicito(marca?.destino?.instancia) && identificadorExplicito(marca.destino.base) &&
    identificadorExplicito(marca.ejecucion) && identificadorExplicito(marca.revision);
}

function copiarMarca(marca: MarcaPersistente): MarcaPersistente {
  return Object.freeze({
    destino: Object.freeze({ instancia: marca.destino.instancia, base: marca.destino.base }),
    ejecucion: marca.ejecucion,
    revision: marca.revision,
  });
}

function coincideMarca(esperada: MarcaPersistente, observada?: MarcaPersistente): boolean {
  return observada?.destino?.instancia === esperada.destino.instancia && observada.destino.base === esperada.destino.base &&
    observada.ejecucion === esperada.ejecucion && observada.revision === esperada.revision;
}

function identidadValida(identidad: IdentidadProceso): boolean {
  return Number.isSafeInteger(identidad?.pid) && identidad.pid > 0 && identificadorExplicito(identidad.inicio);
}

function coincideProceso(esperado: IdentidadProceso, observado?: IdentidadProceso): boolean {
  return observado?.pid === esperado.pid && observado.inicio === esperado.inicio;
}

function arbolConfirmado(esperados: readonly IdentidadProceso[], arbol: EvidenciaArbol): boolean {
  return arbol?.cobertura === 'completa' && coincideProceso(esperados[0], arbol.raiz) &&
    Array.isArray(arbol.pendientes) && arbol.pendientes.length === 0 && Array.isArray(arbol.cerrados) &&
    esperados.every(proceso => arbol.cerrados.some(cerrado => coincideProceso(proceso, cerrado)));
}

function catalogoSinActividad(catalogo: CatalogoCierre): boolean {
  return catalogo?.visibilidad === 'completa' && catalogo.actividad === 'ninguna' &&
    Array.isArray(catalogo.activos) && catalogo.activos.length === 0;
}

function recuperacionAcreditada(marca: MarcaPersistente, evidencia?: EvidenciaRecuperacion): boolean {
  if (!evidencia || !coincideMarca(marca, evidencia.marca)) return false;
  switch (evidencia.tipo) {
    case 'destino-descartado': return evidencia.descarte === 'confirmado';
    case 'recursos-cerrados':
      return evidencia.ceseRecursos === 'confirmado' && evidencia.cierreSesion === 'confirmado' &&
        evidencia.residuos === 'resueltos' && catalogoSinActividad(evidencia.catalogo);
    default: return false;
  }
}

async function drenarConPlazo(
  plazoMs: number,
  puertos: PuertosDrenaje,
  ejecutar: (senal: AbortSignal) => Promise<ResultadoCierre>,
): Promise<ResultadoCierre> {
  if (!Number.isSafeInteger(plazoMs) || plazoMs <= 0) return retenida;
  const plazo = new AbortController();
  const senal = AbortSignal.any([plazo.signal, puertos.supervisorPerdido, puertos.sesion.bloqueoPerdido]);
  if (senal.aborted) return retenida;

  let cancelarEspera: () => void = () => undefined;
  const interrumpido = new Promise<ResultadoCierre>(resolve => {
    cancelarEspera = () => resolve(retenida);
  });
  senal.addEventListener('abort', cancelarEspera, { once: true });
  let cancelarReloj: (() => void) | undefined;
  try {
    cancelarReloj = puertos.reloj.programar(plazoMs, () => plazo.abort());
    if (senal.aborted) return retenida;
    return await Promise.race([interrumpido, ejecutar(senal)]);
  } finally {
    senal.removeEventListener('abort', cancelarEspera);
    try {
      cancelarReloj?.();
    } catch {
      // El reloj ya no decide el resultado ni puede reanudar un drenaje finalizado.
    }
  }
}

export function crearSupervisorCierre(registro: RegistroCierreReserva): SupervisorCierreReserva {
  const enCurso = new Set<string>();

  async function conMarca(
    solicitada: MarcaPersistente,
    operar: (marca: MarcaPersistente) => Promise<ResultadoCierre>,
  ): Promise<ResultadoCierre> {
    if (!marcaValida(solicitada)) return retenida;
    const marca = copiarMarca(solicitada);
    const clave = JSON.stringify([marca.destino.instancia, marca.destino.base]);
    if (enCurso.has(clave)) return retenida;
    enCurso.add(clave);
    try {
      return await operar(marca);
    } catch {
      return retenida;
    } finally {
      enCurso.delete(clave);
    }
  }

  return {
    drenar(recorrido, plazoMs, puertos) {
      return conMarca(recorrido.marca, async marca => {
        const procesos = [recorrido.hijo, ...recorrido.descendientes];
        if (!procesos.every(identidadValida) || !recorrido.backends.every(identidadValida)) return retenida;
        const esperados = procesos.map(({ pid, inicio }) => ({ pid, inicio }));
        const sesion = puertos.sesion;

        return drenarConPlazo(plazoMs, puertos, async senal => {
          // Cada fase vuelve a comprobar la señal antes y después de ceder el control.
          // Una resolución tardía de un puerto no puede iniciar la siguiente fase.
          async function paso<T>(accion: () => Promise<T>): Promise<T> {
            senal.throwIfAborted();
            const resultado = await accion();
            senal.throwIfAborted();
            return resultado;
          }

          if (!coincideMarca(marca, await paso(() => registro.leer(marca.destino)))) return retenida;
          if (await paso(() => puertos.bloquearTrabajo()) !== 'confirmado') return retenida;

          const [listeners, conexiones, pools, hijo, arbol] = await Promise.all([
            paso(() => puertos.cerrarListeners()), paso(() => puertos.cerrarConexiones()),
            paso(() => puertos.cerrarPools()), paso(() => puertos.cerrarHijo()), paso(() => puertos.cerrarArbol()),
          ]);
          if (listeners !== 'confirmado' || conexiones !== 'confirmado' || pools !== 'confirmado' ||
              !coincideProceso(esperados[0], hijo) || !arbolConfirmado(esperados, arbol)) return retenida;
          if (!catalogoSinActividad(await paso(() => puertos.inspeccionarCatalogo(marca)))) return retenida;

          if (!coincideMarca(marca, await paso(() => registro.leer(marca.destino)))) return retenida;
          if (await paso(() => sesion.liberarBloqueo(senal)) !== 'confirmado') return retenida;
          if (await paso(() => sesion.cerrar(senal)) !== 'confirmado') return retenida;
          return await paso(() => registro.retirarSiCoincide(marca, senal)) === true ? liberada : retenida;
        });
      });
    },
    recuperar(solicitud, puertos) {
      return conMarca(solicitud.marca, async marca => {
        const { orden } = solicitud;
        if (!identificadorExplicito(orden) || !coincideMarca(marca, await registro.leer(marca.destino))) return retenida;

        const revision = Object.freeze({ marca, orden });
        if (await puertos.autorizar(revision) !== true) return retenida;
        if (!recuperacionAcreditada(marca, await puertos.verificar(revision))) return retenida;
        return await registro.retirarSiCoincide(marca) === true ? liberada : retenida;
      });
    },
  };
}
