import { resolve } from 'node:path';
import { finished } from 'node:stream/promises';
import { run } from 'node:test';
import type { EventoSeguridadNode } from './registro-seguridad-node';

export async function ejecutarRegistroNode(raiz: string, archivo: string, signal: AbortSignal) {
  const observados: EventoSeguridadNode[] = [];
  const eventos = run({ files: [resolve(raiz, archivo)], isolation: 'none', concurrency: 1, signal });
  for (const tipo of ['test:start', 'test:pass', 'test:fail'] as const) {
    eventos.on(tipo, evento => {
      observados.push({ type: tipo, file: evento.file, name: evento.name, nesting: evento.nesting,
        ...('testNumber' in evento && { testNumber: evento.testNumber, suite: evento.details.type === 'suite',
          skip: evento.skip, todo: evento.todo }) });
    });
  }
  const fin = finished(eventos, { cleanup: true });
  eventos.resume();
  // Node cierra el stream sin aislamiento en beforeExit. IPC sigue disponible para autorizar el trabajo.
  const ipc = process.channel;
  ipc?.unref();
  try { await fin; }
  finally { if (process.connected) ipc?.ref(); }
  signal.throwIfAborted();
  return observados;
}
