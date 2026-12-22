import { identificadorExplicito, type DestinoCanonico } from '../../src/testing/reserva-exclusiva';
import type { MarcaPersistente, RegistroCierreReserva } from './cierre-reserva';
import type { RegistroReserva } from './reserva-exclusiva';

export interface AlmacenMarcas {
  // El almacén pertenece a la autoridad del destino, no al checkout ni al supervisor efímero.
  crearExclusiva(clave: string, documento: string): Promise<'creada' | 'ocupada' | 'incierta'>;
  leer(clave: string): Promise<
    { readonly estado: 'presente'; readonly documento: string } | { readonly estado: 'ausente' | 'incierta' }
  >;
  // La comparación y el retiro son indivisibles. Una cancelación observada antes del
  // cambio, o un resultado incierto, no debe aplicar un retiro diferido.
  retirarSiIgual(clave: string, documento: string, cancelacion?: AbortSignal): Promise<'retirada' | 'no-coincide' | 'incierta'>;
}

function claveDestino(destino: DestinoCanonico): string {
  if (!identificadorExplicito(destino?.instancia) || !identificadorExplicito(destino.base)) {
    throw new Error('El registro requiere un destino canónico explícito.');
  }
  return JSON.stringify([destino.instancia, destino.base]);
}

function serializar({ destino, ejecucion, revision }: MarcaPersistente): string {
  if (!identificadorExplicito(ejecucion) || !identificadorExplicito(revision)) {
    throw new Error('La ejecución y la revisión de la marca deben ser explícitas.');
  }
  return JSON.stringify({ destino: { instancia: destino.instancia, base: destino.base }, ejecucion, revision });
}

function decodificar(clave: string, documento: string): MarcaPersistente {
  try {
    const marca: Partial<MarcaPersistente> | null = JSON.parse(documento);
    if (marca?.destino && identificadorExplicito(marca.ejecucion) && identificadorExplicito(marca.revision)) {
      const propia: MarcaPersistente = {
        destino: { instancia: marca.destino.instancia, base: marca.destino.base },
        ejecucion: marca.ejecucion, revision: marca.revision,
      };
      // Solo aceptamos la representación canónica que comparamos en el retiro.
      // Así un documento duplicado, extendido o discordante no se interpreta como una marca sana.
      if (claveDestino(propia.destino) === clave && serializar(propia) === documento) return propia;
    }
  } catch {
    // No se incluye el documento del almacén en el error.
  }
  throw new Error('El registro persistente contiene una marca no acreditada.');
}

export function crearRegistroPersistente(
  almacen: AlmacenMarcas,
  // La autoridad emite revisiones nuevas que no se reutilizan entre supervisores.
  nuevaRevision: () => string,
): RegistroReserva & RegistroCierreReserva {
  const propias = new Map<string, { readonly ejecucion: string; readonly documento: string }>();

  async function retirar(clave: string, documento: string, cancelacion?: AbortSignal): Promise<boolean> {
    if (cancelacion?.aborted) return false;
    let resultado: Awaited<ReturnType<AlmacenMarcas['retirarSiIgual']>>;
    try {
      resultado = await almacen.retirarSiIgual(clave, documento, cancelacion);
    } catch {
      throw new Error('No se pudo confirmar el retiro de la marca.');
    }
    if (cancelacion?.aborted || resultado === 'no-coincide') return false;
    if (resultado !== 'retirada') throw new Error('El resultado del retiro de la marca es incierto.');
    if (propias.get(clave)?.documento === documento) propias.delete(clave);
    return true;
  }

  return {
    async intentarCrear(destino, ejecucion) {
      const clave = claveDestino(destino);
      const identidad = { instancia: destino.instancia, base: destino.base };
      const documento = serializar({ destino: identidad, ejecucion, revision: nuevaRevision() });
      let resultado: Awaited<ReturnType<AlmacenMarcas['crearExclusiva']>>;
      try {
        resultado = await almacen.crearExclusiva(clave, documento);
      } catch {
        throw new Error('No se pudo confirmar la creación de la marca.');
      }
      if (resultado === 'ocupada') return false;
      if (resultado !== 'creada') throw new Error('El resultado de la creación de la marca es incierto.');
      propias.set(clave, { ejecucion, documento });
      return true;
    },
    async leer(destino) {
      const clave = claveDestino(destino);
      let lectura: Awaited<ReturnType<AlmacenMarcas['leer']>>;
      try {
        lectura = await almacen.leer(clave);
      } catch {
        throw new Error('No se pudo leer la marca persistente.');
      }
      if (lectura.estado === 'ausente') return undefined;
      if (lectura.estado !== 'presente') throw new Error('La lectura de la marca persistente es incierta.');
      return decodificar(clave, lectura.documento);
    },
    async retirarPropia(destino, ejecucion) {
      const clave = claveDestino(destino);
      const propia = propias.get(clave);
      if (!propia || propia.ejecucion !== ejecucion) return false;
      return retirar(clave, propia.documento);
    },
    async retirarSiCoincide(esperada, cancelacion) {
      if (cancelacion?.aborted) return false;
      return retirar(claveDestino(esperada.destino), serializar(esperada), cancelacion);
    },
  };
}
