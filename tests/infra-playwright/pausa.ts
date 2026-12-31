import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';

// Bloquea una operación del doble hasta que el test inspeccione los efectos.
export function pausa() {
  let anunciar!: () => void;
  let continuar!: () => void;
  const inicio = new Promise<void>(resolve => { anunciar = resolve; });
  const permiso = new Promise<void>(resolve => { continuar = resolve; });
  return {
    esperar() {
      anunciar();
      return permiso;
    },
    async comprobar<T>(ejecucion: Promise<T>, revisar: () => void | Promise<void>) {
      let termino = false;
      const fin = ejecucion.then(() => { termino = true; });
      try {
        await Promise.race([inicio, fin]);
        // Deja avanzar las continuaciones que omitieron await, sin pausas fijas.
        await setImmediate();
        assert.equal(termino, false, 'La ejecución terminó antes de resolver la operación');
        await revisar();
      } finally {
        continuar();
        await fin;
      }
      return ejecucion;
    },
  };
}
