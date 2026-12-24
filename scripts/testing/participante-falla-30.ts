import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { finished } from 'node:stream/promises';
import { run } from 'node:test';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import { vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
import type { AlcanceSeguridad, PuertosAdmisionSeguridad, ResultadoCasoSeguridad } from './admision-seguridad';
import { arrancarParticipante, type CanalParticipante, type EntradaParticipante, type SalidaBootstrap } from './bootstrap-reserva';
import { acreditarFuentesFalla30, modulosFalla30 } from './grafo-falla-30';
import { archivoFalla30, inventarioFalla30, observarFalla30, type EventoFalla30 } from './registro-falla-30';
import { conTransportePostgresReservado } from './transporte-postgres-reservado';

const raiz = resolve(__dirname, '../..');

async function ejecutarNode(
  raiz: string, signal: AbortSignal, registrar: (resultados: readonly ResultadoCasoSeguridad[]) => void,
) {
  const observados: EventoFalla30[] = [];
  const eventos = run({ files: [resolve(raiz, archivoFalla30)], isolation: 'none', concurrency: 1, signal });
  for (const tipo of ['test:start', 'test:pass', 'test:fail'] as const) {
    eventos.on(tipo, evento => {
      observados.push({ type: tipo, file: evento.file, name: evento.name, nesting: evento.nesting,
        ...('testNumber' in evento && { testNumber: evento.testNumber, suite: evento.details.type === 'suite',
          skip: evento.skip, todo: evento.todo }) });
    });
  }
  const fin = finished(eventos, { cleanup: true });
  eventos.resume();
  // El stream sin aislamiento cierra en beforeExit. Mantener IPC disponible
  // para autorizaciones en curso sin que su listener impida llegar a ese evento.
  const ipc = process.channel;
  ipc?.unref();
  try { await fin; }
  finally { if (process.connected) ipc?.ref(); }
  signal.throwIfAborted();
  return observarFalla30(raiz, observados, registrar);
}

const propositos = ['preparacion', 'persistencia', 'limpieza'] as const;
type Fachada = ReturnType<typeof import('../../src/testing/proveedor-conexiones-reservadas').crearPoolReservado>;

export async function ejecutarParticipanteFalla30(
  entrada: EntradaParticipante, canal: CanalParticipante, base: Omit<InstalacionProveedorReservado, 'proposito'>,
): Promise<SalidaBootstrap> {
  const inventario = inventarioFalla30(entrada.solicitud.seleccionCalificada);
  if (!inventario) return { codigoSalida: 1 };
  const pools: Fachada[] = [];
  let alcance: AlcanceSeguridad | undefined;
  let consumidor: typeof import('../../tests/falla-30') | undefined;
  let cierre: PuertosAdmisionSeguridad['confirmarFinCasos'];
  let observados: readonly ResultadoCasoSeguridad[] | undefined;
  let proveedor: typeof import('../../src/testing/proveedor-conexiones-reservadas') | undefined;
  try {
    const salida = await arrancarParticipante(entrada, {
      canal,
      async instalarGuarda() {
        proveedor = await import('../../src/testing/proveedor-conexiones-reservadas');
        canal.desconexion.throwIfAborted();
        proveedor.instalarProveedorReservado({ ...base, proposito: 'peticion' });
      },
      admisionSeguridad: {
        inventario, modulosAutorizados: modulosFalla30,
        async acreditarGrafo(solicitado, vigencia) {
          const fuentes = await acreditarFuentesFalla30(ruta => readFile(resolve(raiz, ruta), 'utf8'), vigencia);
          if (fuentes) return { alcance: solicitado, modulos: fuentes.modulos, actividadNoReservada: [] };
        },
        async escucharPrivado(acreditado) {
          alcance = acreditado;
          consumidor = await import('../../tests/falla-30');
        },
        abrirCasoHttp(usuario) {
          if (!consumidor) throw new Error('Caso HTTP fuera del participante de falla 30.');
          return consumidor.abrirCasoHttp(usuario);
        },
        async confirmarFinCasos(acreditado, vigencia) {
          if (await cierre?.(acreditado, vigencia) === 'confirmado') return 'confirmado';
          base.puertos.retenerBarrera('cierre');
          return 'incierto';
        },
      },
      async cargarSuite() {
        const ambito = vigenciaHttpReservada.getStore();
        const crearPool = proveedor?.crearPoolReservado;
        if (!ambito || !consumidor || !alcance || !crearPool) throw new Error('Falta acreditar el participante de falla 30.');
        ambito.throwIfAborted();
        const guardarPool = (pool: Fachada) => { pools.push(pool); return pool; };
        const poolApp = (await import('../../src/db')).pool;
        guardarPool(poolApp);
        ambito.throwIfAborted();
        const [preparacion, persistencia, limpieza] = propositos.map(proposito =>
          guardarPool(crearPool({ ...base, proposito })));
        return consumidor.conAccesosFalla30(alcance, { preparacion, persistencia, limpieza }, base.puertos, async confirmar => {
          cierre = confirmar;
          return ejecutarNode(raiz, ambito, resultados => { observados = resultados; });
        });
      },
    });
    return salida.codigoSalida === 1 && observados ? { ...salida, resultados: observados } : salida;
  } finally {
    const cierres = await Promise.allSettled(pools.map(pool => pool.end()));
    if (cierres.some(resultado => resultado.status === 'rejected')) {
      base.puertos.retenerBarrera('cierre');
      throw new Error('No se confirmó el cierre de los pools de falla 30.');
    }
  }
}

export async function ejecutarParticipanteFalla30Postgres(
  entrada: EntradaParticipante, canal: CanalParticipante, inventario: InventarioDocker,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir' | 'contexto'> & {
    contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
  },
): Promise<SalidaBootstrap> {
  const password = entrada.entorno.DB_PASSWORD;
  if (!password || !inventarioFalla30(entrada.solicitud.seleccionCalificada)) return { codigoSalida: 1 };
  let salida: SalidaBootstrap = { codigoSalida: 1 };
  await conTransportePostgresReservado(inventario, password, {
    ...instalacion, contexto: { ...instalacion.contexto, capacidades: [...propositos, 'peticion'] },
  }, async base => {
    salida = await ejecutarParticipanteFalla30(entrada, canal, base);
  });
  return salida;
}
