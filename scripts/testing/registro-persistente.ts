import type { RegistroCierreReserva } from './cierre-reserva';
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

export function crearRegistroPersistente(
  _almacen: AlmacenMarcas,
  _nuevaRevision: () => string,
): RegistroReserva & RegistroCierreReserva {
  return {
    async intentarCrear() { throw new Error('RED de reserva: creación persistente aún sin implementar.'); },
    async leer() { throw new Error('RED de reserva: lectura persistente aún sin implementar.'); },
    async retirarPropia() { throw new Error('RED de reserva: retiro propio aún sin implementar.'); },
    async retirarSiCoincide() { throw new Error('RED de reserva: retiro por revisión aún sin implementar.'); },
  };
}
