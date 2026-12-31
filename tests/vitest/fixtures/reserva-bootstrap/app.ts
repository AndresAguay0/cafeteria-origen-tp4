import { traza } from './efectos';

traza.push('evaluar módulo de aplicación simulado');
const poolSimulado = {
  preparar() { traza.push('preparar en hook'); },
};
traza.push('construir pool simulado');

export function preparar() {
  poolSimulado.preparar();
}

export function escuchar() {
  traza.push('escuchar con servidor simulado');
}
