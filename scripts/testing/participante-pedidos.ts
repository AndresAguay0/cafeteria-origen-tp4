import { resolve } from 'node:path';
import { run } from 'node:test';
import { finished } from 'node:stream/promises';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import { arrancarPedidosReservados } from '../../tests/adopcion-reserva-pedidos';
import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';

const archivo = resolve(__dirname, '../../tests/pedidos.test.ts');
const esperados = [
  { nombre: 'CA-19: REST acepta 100 unidades y calcula el total', nivel: 1 },
  { nombre: 'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', nivel: 1 },
  { nombre: 'sin mesa', nivel: 2 },
  { nombre: 'sin cliente', nivel: 2 },
] as const;

// Entrada del participante para un supervisor que ya acreditó el destino.
// Ningún perfil operativo registra esta entrada.
export function ejecutarParticipantePedidos(
  entrada: EntradaParticipante,
  canal: CanalParticipante,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
) {
  return arrancarPedidosReservados(entrada, canal, instalacion, async () => {
    const errores: unknown[] = [];
    const pendientes = new Set(esperados);
    // Comparte el proceso que instaló el proveedor. El grupo histórico se
    // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
    const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
    eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
    eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
      if (details.type === 'suite') return;
      const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
      if (!esperado || skip || todo || !pendientes.delete(esperado)) {
        errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
      }
    });
    const fin = finished(eventos, { cleanup: true });
    eventos.resume();
    await fin;
    if (pendientes.size) errores.push(new Error('La selección reservada de pedidos no ejecutó todos sus casos.'));
    if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
  });
}
