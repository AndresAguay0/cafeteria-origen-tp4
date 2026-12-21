import { channel } from 'node:diagnostics_channel';
import { Server } from 'node:http';
import { validarEntornoTesting } from '../../src/testing/arranque';

// Observar el listen de Express solo en este proceso. No se añade ninguna ruta al servidor.
async function iniciar() {
  if (!process.send || !process.connected) throw new Error();
  const { host } = validarEntornoTesting(process.env);
  if (host !== '127.0.0.1') throw new Error();
  const { iniciarTesting } = await import('../../src/testing/servidor');
  const { pool } = await import('../../src/db');
  let propio: Server | undefined;
  const escucha = channel('tracing:net.server.listen:asyncStart');
  function observar(evento: unknown) {
    if (!evento || typeof evento !== 'object' || !('server' in evento) ||
        !(evento.server instanceof Server)) return;
    const servidor = evento.server;
    propio = servidor;
    escucha.unsubscribe(observar);
    servidor.once('listening', () => {
      const direccion = servidor.address();
      if (!direccion || typeof direccion === 'string' || direccion.address !== host ||
          direccion.port !== Number(process.env.PORT)) process.exit(1);
      process.send?.({ listo: true, pid: process.pid, puerto: direccion.port });
    });
    servidor.on('connection', socket => {
      // El controlador coteja el puerto local de su socket antes de escribir en él.
      process.send?.({ conexion: socket.remotePort });
    });
  }
  escucha.subscribe(observar);
  process.once('disconnect', () => process.exit(1));
  process.once('message', mensaje => {
    if (mensaje !== 'cerrar' || !propio) process.exit(1);
    propio.close(error => {
      pool.end().then(() => process.exit(error ? 1 : 0), () => process.exit(1));
    });
    propio.closeAllConnections();
  });
  await iniciarTesting();
}

void iniciar().catch(() => process.exit(1));
