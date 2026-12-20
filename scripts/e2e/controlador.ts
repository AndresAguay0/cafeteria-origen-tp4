import type { Caso, Resultado } from './contratos';

// Entrada compartida con los futuros recorridos. Inerte durante la fase roja.
export async function prepararYRecorrer<T>(_caso: Caso<T>): Promise<Resultado> {
  return { salida: -1, etapa: 'pendiente' };
}
