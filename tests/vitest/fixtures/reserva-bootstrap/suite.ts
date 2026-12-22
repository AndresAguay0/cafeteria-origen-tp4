import { escuchar, preparar } from './app';
import { traza } from './efectos';

traza.push('evaluar módulo de suite');

export function ejecutar() {
  preparar();
  escuchar();
}
