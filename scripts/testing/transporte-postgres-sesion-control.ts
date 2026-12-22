import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { PuertosSesionControl } from './sesion-control';

// Superficie RED: el adaptador concreto queda pendiente de implementar.
// Mantenerlo no operativo impide habilitar accidentalmente una conexión real.
export function crearPuertosPostgresSesionControl(_inventario: InventarioDocker): PuertosSesionControl {
  throw new Error('El transporte PostgreSQL de sesión de control todavía no está implementado.');
}
