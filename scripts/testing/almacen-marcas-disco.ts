import type { AlmacenMarcas } from './registro-persistente';

export function crearAlmacenMarcasDisco(_directorio: string): AlmacenMarcas {
  return {
    async crearExclusiva() { return 'incierta'; },
    async leer() { return { estado: 'incierta' }; },
    async retirarSiIgual() { return 'incierta'; },
  };
}
