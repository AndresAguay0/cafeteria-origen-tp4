import { AsyncLocalStorage } from 'node:async_hooks';

// Las continuaciones conservan la señal del ámbito en que se iniciaron.
export const vigenciaHttpReservada = new AsyncLocalStorage<AbortSignal>();
