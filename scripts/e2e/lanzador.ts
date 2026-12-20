import type { Control, Resultado } from './contratos';

// Entrada compartida con el futuro comando E2E. Inerte durante la fase roja.
export async function lanzar(_control: Control): Promise<Resultado> {
  return { salida: -1, etapa: 'pendiente' };
}
