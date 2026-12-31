import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
import type { CanalParticipante, EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import { archivoFalla30, bloqueFalla30, casosFalla30 } from '../../scripts/testing/registro-falla-30';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import { leerConstanciaFalla30 } from '../../scripts/testing/admision-seguridad';
import { crearProyectoComposePiloto } from '../../scripts/testing/transporte-comandos-docker';
import type { observarHttpTp4 } from '../../scripts/testing/http-seguridad-tp4';

const dobles = vi.hoisted(() => ({
  falloNode: false,
  traza: [] as string[],
  instalar: vi.fn(),
  fachada: vi.fn(),
  poolApp: { end: vi.fn() },
  cargar: vi.fn(),
  correr: vi.fn(),
  abrirCaso: vi.fn(),
}));
vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({
  instalarProveedorReservado: dobles.instalar, crearPoolReservado: dobles.fachada,
}));
vi.mock('../../src/db', () => ({ pool: dobles.poolApp }));
vi.mock('../../tests/falla-30', () => ({ conAccesosFalla30: dobles.cargar, abrirCasoHttp: dobles.abrirCaso }));
vi.mock('node:test', () => ({ run: dobles.correr }));

const raiz = resolve(__dirname, '../..');
const seleccion = {
  archivo: archivoFalla30, bloque: bloqueFalla30, cambio: 'verificacion-autorizacion-campos',
  capacidades: ['autorizacion'], revision: 'a'.repeat(40), perfil: 'docker-privado',
};
const entrada: EntradaParticipante = {
  entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
  solicitud: {
    ejecucion: 'prueba-falla-30', modo: 'test', destino: { instancia: 'privada', base: 'origen_test' },
    proceso: { pid: 25, inicio: '100' }, seleccion: [archivoFalla30],
    seleccionCalificada: seleccion, capacidades: ['preparar', 'leer', 'escuchar'],
  },
};

function instanciar(confirmacion: 'confirmado' | 'incierto' = 'confirmado') {
  const desconexion = new AbortController().signal;
  const retener = vi.fn();
  const canal: CanalParticipante = {
    desconexion,
    async solicitar(participante) {
      dobles.traza.push('acreditar');
      return { aceptada: true, participante };
    },
    async solicitarEscuchaPrivada(alcance) {
      dobles.traza.push('escucha');
      return { autorizada: true, alcance };
    },
  };
  const base: Omit<InstalacionProveedorReservado, 'proposito'> = {
    contexto: {
      ejecucion: entrada.solicitud.ejecucion, participante: '25', destino: entrada.solicitud.destino,
      ruta: { host: 'db-test', puerto: 5432 }, usuario: 'origen_test_app',
      capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'],
    },
    acreditarParticipante: vi.fn(async () => true),
    adquirir: vi.fn(async () => { throw new Error('conexión inesperada'); }),
    puertos: {
      sesion: { perdida: desconexion, comprobar: async () => 'vigente', invalidar: vi.fn() },
      retenerBarrera: retener, diagnosticar: vi.fn(),
    },
  };
  dobles.cargar.mockImplementation(async (_alcance, _accesos, puertos, registrar) => {
    expect(puertos).toBe(base.puertos);
    expect(vigenciaHttpReservada.getStore()?.aborted).toBe(false);
    dobles.traza.push('ciclo');
    return registrar(async () => {
      expect(vigenciaHttpReservada.getStore()).toBeUndefined();
      dobles.traza.push('confirmar');
      return confirmacion;
    });
  });
  return { canal, base, retener };
}

beforeEach(() => {
  vi.clearAllMocks();
  dobles.falloNode = false;
  dobles.traza.length = 0;
  dobles.instalar.mockImplementation(({ proposito }) => dobles.traza.push(proposito));
  dobles.fachada.mockImplementation(({ proposito }) => {
    dobles.traza.push(proposito);
    return { end: async () => { dobles.traza.push('cerrar-' + proposito); } };
  });
  dobles.poolApp.end.mockImplementation(async () => { dobles.traza.push('cerrar-app'); });
  dobles.correr.mockImplementation(() => {
    expect(vigenciaHttpReservada.getStore()?.aborted).toBe(false);
    dobles.traza.push('node');
    const fuente = new Readable({ read() {} });
    const file = resolve(raiz, archivoFalla30);
    function caso(nombre: string, nesting: number, testNumber: number, hijos = () => {}, suite = false) {
      const datos = { file, name: nombre, nesting, testNumber, details: { type: suite ? 'suite' : 'test' } };
      fuente.emit('test:start', datos);
      hijos();
      const fallo = dobles.falloNode && (nombre === bloqueFalla30 || nombre.startsWith('CA-24:'));
      fuente.emit(fallo ? 'test:fail' : 'test:pass', datos);
    }
    queueMicrotask(() => {
      caso(bloqueFalla30, 0, 1, () => {
        for (const registro of casosFalla30.filter(c => c.tipo !== 'subcaso')) {
          caso(registro.titulo, 1, registro.numero, () => {
            for (const hijo of casosFalla30.filter(c => c.tipo === 'subcaso' && c.criterio === registro.criterio)) {
              caso(hijo.titulo, 2, hijo.numero);
            }
          });
        }
      }, true);
      fuente.push(null);
    });
    return fuente;
  });
});

describe('Participante de falla 30 con puertos aislados', () => {
  it('CA-20: el POST de falla 30 registra y drena el trabajo del Apollo CommonJS', async () => {
    const { ejecutarParticipanteFalla30 } = await import('../../scripts/testing/participante-falla-30');
    // La app bajo tsx usa esta exportación, igual que src/graphql/servidor.ts.
    const { ApolloServer, HeaderMap }: typeof import('@apollo/server') = require('@apollo/server');
    const apollo = new ApolloServer({ typeDefs: 'type Query { ejemplo: String }' });
    const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest').mockResolvedValue({
      headers: new HeaderMap(), body: { kind: 'complete', string: '{"data":{"ejemplo":null}}' },
    });
    const req = new IncomingMessage(new Socket());
    req.method = 'POST';
    req.url = '/graphql';
    const res = new ServerResponse(req);
    res.setHeader('Content-Type', 'application/json');
    const { canal, base, retener } = instanciar();
    const trabajos: Promise<unknown>[] = [];
    const confirmar = vi.fn(async () => 'confirmado');
    dobles.cargar.mockImplementation(async (
      _alcance, _accesos, _puertos, registrar, atender: ReturnType<typeof observarHttpTp4>['atender'],
    ) => {
      await atender({ req, res }, () => {
        void apollo.executeHTTPGraphQLRequest({
          httpGraphQLRequest: {
            method: 'POST', headers: new HeaderMap(), search: '', body: { query: '{ ejemplo }' },
          },
          context: async () => ({}),
        }).then(() => res.emit('finish'));
      }, trabajo => trabajos.push(trabajo));
      return registrar(confirmar);
    });

    try {
      const salida = await ejecutarParticipanteFalla30(entrada, canal, base);
      expect(ejecutar).toHaveBeenCalledOnce();
      expect(retener).not.toHaveBeenCalled();
      expect(await Promise.allSettled(trabajos)).toEqual([
        { status: 'fulfilled', value: [undefined] },
        { status: 'fulfilled', value: undefined },
      ]);
      expect(salida.codigoSalida).toBe(0);
      expect(confirmar).toHaveBeenCalledOnce();
    } finally {
      ejecutar.mockRestore();
    }
  });

  it('CA-15/17: instala la guarda, ejecuta Node en el ámbito y confirma fuera del ciclo', async () => {
    const { ejecutarParticipanteFalla30 } = await import('../../scripts/testing/participante-falla-30');
    const { canal, base } = instanciar();
    const salida = await ejecutarParticipanteFalla30(entrada, canal, base);
    expect(salida.codigoSalida).toBe(0);
    if (salida.codigoSalida === 0) expect(salida.resultados).toHaveLength(12);
    expect(dobles.correr).toHaveBeenCalledWith(expect.objectContaining({
      files: [resolve(raiz, archivoFalla30)], isolation: 'none', concurrency: 1,
    }));
    expect(dobles.traza).toEqual([
      'acreditar', 'peticion', 'escucha', 'preparacion', 'persistencia', 'limpieza', 'ciclo', 'node', 'confirmar',
      'cerrar-app', 'cerrar-preparacion', 'cerrar-persistencia', 'cerrar-limpieza',
    ]);
    expect(base.adquirir).not.toHaveBeenCalled();
  });

  it('CA-16: una escucha denegada impide cargar el consumidor y ejecutar Node', async () => {
    const { ejecutarParticipanteFalla30 } = await import('../../scripts/testing/participante-falla-30');
    const { canal, base } = instanciar();
    const salida = await ejecutarParticipanteFalla30(entrada, {
      ...canal, solicitarEscuchaPrivada: async () => ({ autorizada: false }),
    }, base);
    expect(salida.codigoSalida).toBe(1);
    expect(dobles.cargar).not.toHaveBeenCalled();
    expect(dobles.correr).not.toHaveBeenCalled();
    expect(dobles.fachada).not.toHaveBeenCalled();
  });

  it('CA-24: resultados aprobados con cierre incierto retienen la barrera', async () => {
    const { ejecutarParticipanteFalla30 } = await import('../../scripts/testing/participante-falla-30');
    const { canal, base, retener } = instanciar('incierto');
    expect((await ejecutarParticipanteFalla30(entrada, canal, base)).codigoSalida).toBe(1);
    expect(retener).toHaveBeenCalledWith('cierre');
    expect(dobles.poolApp.end).toHaveBeenCalledOnce();
  });

  it('CA-17/26: conserva el resultado individual de una aserción fallida sin acreditar el recorrido', async () => {
    const { ejecutarParticipanteFalla30 } = await import('../../scripts/testing/participante-falla-30');
    dobles.falloNode = true;
    const { canal, base } = instanciar();
    const salida = await ejecutarParticipanteFalla30(entrada, canal, base);
    expect(salida.codigoSalida).toBe(1);
    expect(salida.resultados).toHaveLength(12);
    expect(salida.resultados?.filter(r => r.resultado === 'fallido').map(r => r.caso.criterio)).toEqual(['CA-24']);
    expect(dobles.traza).not.toContain('confirmar');
  });

  it('CA-16/26: una constancia exacta todavía no habilita la ejecución operativa', async () => {
    const autorizacion = leerConstanciaFalla30(seleccion, new Date(Date.now() + 60_000).toISOString());
    expect(autorizacion).toBeDefined();
    expect(leerConstanciaFalla30({ ...seleccion, capacidades: ['sesion-cookies'] },
      new Date(Date.now() + 60_000).toISOString())).toBeUndefined();
    await expect(crearProyectoComposePiloto({
      contexto: 'no-invocar', daemonId: 'no-invocar', proyecto: 'no-invocar', checkout: '/no-invocar',
      autorizacionSeguridadE: autorizacion,
    })).rejects.toThrow('deshabilitada');
  });
});
