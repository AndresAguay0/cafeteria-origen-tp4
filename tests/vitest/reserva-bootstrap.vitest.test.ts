import { expect, it, vi } from 'vitest';
import {
  acreditarParticipante, arrancarParticipante, ejecutarEntrada,
} from '../../scripts/testing/bootstrap-reserva';
import type {
  Acreditacion, CanalParticipante, EfectosBootstrap, EntradaParticipante, EntradaRunner,
  IdentidadCanal, IdentidadProceso, Lanzamiento, PoliticaEntrada, RegistroParticipantes,
  ReservaParticipantes, SalidaBootstrap, SolicitudParticipante,
} from '../../scripts/testing/bootstrap-reserva';

const seleccionado = ['suite-simulada.ts'] as const;
const entorno = Object.freeze({ NODE_ENV: 'test', DB_NAME: 'base-simulada' });
const asignado = {
  ejecucion: 'corrida-A', destino: { instancia: 'instancia-simulada', base: 'base-simulada' },
  proceso: { pid: 101, inicio: 'inicio-A' }, modo: 'test', seleccion: seleccionado,
  capacidades: ['preparar', 'escuchar'],
} as const satisfies SolicitudParticipante;
const canalAsignado: IdentidadCanal = { etiqueta: 'canal-A' };
const reserva = {
  marcaPropia: true, bloqueoVigente: true, asignado: { ...asignado, canal: canalAsignado },
} satisfies ReservaParticipantes;
const entradaHijo = { solicitud: asignado, entorno } satisfies EntradaParticipante;
const exito = { codigoSalida: 0 } as const;
const fallo = { codigoSalida: 1 } as const;

function registroSimulado(estadoInicial: 'activo' | 'terminado' = 'activo') {
  const registrados: SolicitudParticipante[] = [];
  const estados = new Map<string, { pid: number; estado: 'activo' | 'terminado' }>([
    [asignado.proceso.inicio, { pid: asignado.proceso.pid, estado: estadoInicial }],
  ]);
  const puerto: RegistroParticipantes = {
    estado({ pid, inicio }: IdentidadProceso) {
      const conocido = estados.get(inicio);
      return conocido?.pid === pid ? conocido.estado : 'desconocido';
    },
    registrar(solicitud) { registrados.push(solicitud); },
  };
  return { puerto, registrados };
}

function ipcSimulado(responder: (solicitud: SolicitudParticipante) => Acreditacion | Promise<Acreditacion>) {
  const desconexion = new AbortController();
  const solicitudes: SolicitudParticipante[] = [];
  const canal: CanalParticipante = {
    desconexion: desconexion.signal,
    async solicitar(solicitud) {
      solicitudes.push(solicitud);
      return responder(solicitud);
    },
  };
  return { canal, solicitudes, desconectar: () => desconexion.abort() };
}

async function fixture() {
  // Se vuelve a evaluar el grafo del módulo en cada caso que llegue a importarlo.
  vi.resetModules();
  const { traza } = await import('./fixtures/reserva-bootstrap/efectos');
  const efectos = (canal?: CanalParticipante): EfectosBootstrap => ({
    canal,
    async instalarGuarda(participante) {
      expect(participante).toEqual(asignado);
      traza.push('instalar guarda');
    },
    async cargarSuite(seleccion) {
      expect(seleccion).toEqual(seleccionado);
      traza.push('solicitar importación');
      const suite = await import('./fixtures/reserva-bootstrap/suite');
      suite.ejecutar();
    },
  });
  return { efectos, traza };
}

const sinCanal: readonly (readonly [string, EntradaParticipante])[] = [
  ['ningún canal', entradaHijo],
  ['una referencia copiada con todos los datos correctos', { ...entradaHijo, referenciaCopiada: asignado }],
  ['señales heredadas de reserva', {
    ...entradaHijo, entorno: { ...entorno, TEST_RESERVA: '1', RESERVA_EJECUCION: asignado.ejecucion },
  }],
];

it.each(sinCanal)('CA-3: rechaza un arranque con %s y sin canal delegado', async (_, entrada) => {
  const { traza, efectos } = await fixture();
  expect(await arrancarParticipante(entrada, efectos())).toEqual(fallo);
  expect(traza).toEqual([]);
});

const acreditacionesAjenas: readonly (readonly [string, SolicitudParticipante])[] = [
  ['otra ejecución', { ...asignado, ejecucion: 'corrida-anterior' }],
  ['otro destino', { ...asignado, destino: { ...asignado.destino, base: 'otra-base' } }],
  ['otro proceso', { ...asignado, proceso: { ...asignado.proceso, inicio: 'inicio-ajeno' } }],
  ['otra capacidad', { ...asignado, capacidades: ['leer'] }],
  ['otra selección', { ...asignado, seleccion: ['suite-ajena.ts'] }],
];

it.each(acreditacionesAjenas)('CA-3/CA-4: descarta una respuesta para %s antes de producir efectos', async (_, participante) => {
  const { traza, efectos } = await fixture();
  const ipc = ipcSimulado(() => ({ aceptada: true, participante }));
  expect(await arrancarParticipante(entradaHijo, efectos(ipc.canal))).toEqual(fallo);
  expect(ipc.solicitudes).toEqual([asignado]);
  expect(traza).toEqual([]);
});

const ordenCompleto = [
  'acreditación emitida', 'instalar guarda', 'solicitar importación',
  'evaluar módulo de aplicación simulado', 'construir pool simulado',
  'evaluar módulo de suite', 'preparar en hook', 'escuchar con servidor simulado',
];

it('CA-4: el supervisor acredita y registra al participante del canal asignado antes de cargar su ruta', async () => {
  const { traza, efectos } = await fixture();
  const registro = registroSimulado();
  const ipc = ipcSimulado(solicitud => {
    const respuesta = acreditarParticipante(reserva, canalAsignado, solicitud, registro.puerto);
    expect(respuesta).toEqual({ aceptada: true, participante: asignado });
    expect(registro.registrados).toEqual([asignado]);
    expect(traza).toEqual([]);
    traza.push('acreditación emitida');
    return respuesta;
  });

  expect(await arrancarParticipante(entradaHijo, efectos(ipc.canal))).toEqual(exito);
  expect(ipc.solicitudes).toEqual([asignado]);
  expect(traza).toEqual(ordenCompleto);
});

const noAutorizados: readonly (readonly [string, {
  canal?: IdentidadCanal;
  solicitud?: SolicitudParticipante;
  estado?: 'terminado';
  reserva?: ReservaParticipantes;
}])[] = [
  ['un canal distinto aunque copie su etiqueta', { canal: { ...canalAsignado } }],
  ['un PID desconocido', { solicitud: { ...asignado, proceso: { ...asignado.proceso, pid: 102 } } }],
  ['un PID reutilizado', { solicitud: { ...asignado, proceso: { ...asignado.proceso, inicio: 'otro-inicio' } } }],
  ['un proceso terminado', { estado: 'terminado' }],
  ['una capacidad no asignada', { solicitud: { ...asignado, capacidades: [...asignado.capacidades, 'leer'] } }],
  ['otra ejecución con el mismo proceso', { solicitud: { ...asignado, ejecucion: 'corrida-B' } }],
  ['otro destino con el mismo proceso', { solicitud: { ...asignado, destino: { ...asignado.destino, instancia: 'otra' } } }],
  ['otra selección con el mismo proceso', { solicitud: { ...asignado, seleccion: [...seleccionado, 'extra.ts'] } }],
  ['una reserva sin marca propia', { reserva: { ...reserva, marcaPropia: false } }],
  ['una reserva sin bloqueo vigente', { reserva: { ...reserva, bloqueoVigente: false } }],
];

it.each(noAutorizados)('CA-4: deniega %s sin registrar al participante', (_, caso) => {
  const registro = registroSimulado(caso.estado);
  expect(acreditarParticipante(
    caso.reserva ?? reserva, caso.canal ?? canalAsignado, caso.solicitud ?? asignado, registro.puerto,
  )).toEqual({ aceptada: false });
  expect(registro.registrados).toEqual([]);
});

function diferida<T>() {
  let resolver: (valor: T) => void = () => { throw new Error('Promesa sin inicializar'); };
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

it.each(['aceptada', 'denegada', 'tardía tras desconexión'] as const)(
  'CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego %s', async estado => {
    const { traza, efectos } = await fixture();
    const consultada = diferida<'consulta'>();
    const respuesta = diferida<Acreditacion>();
    const autorizacion = { aceptada: true, participante: asignado } as const;
    const ipc = ipcSimulado(() => {
      consultada.resolver('consulta');
      return respuesta.promesa;
    });
    const arranque = arrancarParticipante(entradaHijo, efectos(ipc.canal));
    try {
      expect(await Promise.race([consultada.promesa, arranque.then(() => 'arranque terminado')])).toBe('consulta');
      expect(traza).toEqual([]);

      if (estado === 'tardía tras desconexión') {
        ipc.desconectar();
        expect(await arranque).toEqual(fallo);
        respuesta.resolver(autorizacion);
        await respuesta.promesa;
        expect(traza).toEqual([]);
      } else if (estado === 'denegada') {
        respuesta.resolver({ aceptada: false });
        expect(await arranque).toEqual(fallo);
        expect(traza).toEqual([]);
      } else {
        traza.push('acreditación emitida');
        respuesta.resolver(autorizacion);
        expect(await arranque).toEqual(exito);
        expect(traza).toEqual(ordenCompleto);
      }
    } finally {
      respuesta.resolver({ aceptada: false });
      await Promise.allSettled([arranque]);
    }
  },
);

it('CA-3: rechaza un canal que ya estaba desconectado sin enviar la solicitud', async () => {
  const { traza, efectos } = await fixture();
  const ipc = ipcSimulado(() => ({ aceptada: true, participante: asignado }));
  ipc.desconectar();
  expect(await arrancarParticipante(entradaHijo, efectos(ipc.canal))).toEqual(fallo);
  expect(ipc.solicitudes).toEqual([]);
  expect(traza).toEqual([]);
});

const precargas = ['precarga-bootstrap-aprobada'] as const;
const politica = {
  seleccionReservada: seleccionado, entornoReservado: entorno, precargasPermitidas: precargas,
} satisfies PoliticaEntrada;
const entrada = {
  recorrido: 'reservado', entorno, heredado: Object.freeze({ TERM: 'simulado' }),
  seleccion: seleccionado, precargas,
} as const satisfies EntradaRunner;

const entradasRechazadas: readonly (readonly [string, Partial<EntradaRunner>])[] = [
  ['modo ausente', { entorno: { DB_NAME: 'base-simulada' } }],
  ['modo incompatible', { entorno: { ...entorno, NODE_ENV: 'development' } }],
  ['modo test solo heredado', { entorno: {}, heredado: entorno }],
  ['selección ampliada', { seleccion: [...seleccionado, 'otra-suite.ts'] }],
  ['selección vacía', { seleccion: [] }],
  ['destino explícito distinto', { entorno: { ...entorno, DB_NAME: 'base-ajena' } }],
  ['destino incompatible heredado', { heredado: { DB_NAME: 'base-ajena' } }],
  ['precarga heredada en NODE_OPTIONS', { heredado: { NODE_OPTIONS: '--require=precarga-ajena' } }],
  ['precarga explícita no autorizada', { precargas: [...precargas, 'precarga-ajena'] }],
];

it.each(entradasRechazadas)('CA-6/CA-7: rechaza %s antes de lanzar procesos o importar', async (_, diferencia) => {
  const solicitud = { ...entrada, ...diferencia };
  const original = structuredClone(solicitud);
  const lanzar = vi.fn(async (_config: Lanzamiento): Promise<SalidaBootstrap> => exito);
  expect(await ejecutarEntrada(solicitud, politica, lanzar)).toEqual(fallo);
  expect(lanzar).not.toHaveBeenCalled();
  expect(solicitud).toEqual(original);
});

it('CA-7: conserva la selección, el modo y el entorno explícito de cada recorrido', async () => {
  const historico = {
    ...entrada, recorrido: 'historico', entorno: Object.freeze({ NODE_ENV: 'development', ESCENARIO: 'histórico' }),
    seleccion: ['delegacion-historica.ts'], precargas: ['precarga-historica'],
  } as const satisfies EntradaRunner;
  const aislado = {
    ...entrada, recorrido: 'aislado', entorno: Object.freeze({ NODE_ENV: 'test' }),
    seleccion: ['suite-aislada.ts'], precargas: [],
  } as const satisfies EntradaRunner;
  const lanzar = vi.fn(async (_config: Lanzamiento): Promise<SalidaBootstrap> => exito);
  const padreOriginal = structuredClone(entrada);

  for (const recorrido of [entrada, historico, aislado]) {
    expect(await ejecutarEntrada(recorrido, politica, lanzar)).toEqual(exito);
  }

  expect(lanzar.mock.calls).toEqual([entrada, historico, aislado].map(recorrido => [{
    recorrido: recorrido.recorrido, entorno: recorrido.entorno,
    seleccion: recorrido.seleccion, precargas: recorrido.precargas,
  }]));
  expect(entrada).toEqual(padreOriginal);
});

it('CA-7: conserva la salida fallida del proceso y no reintenta con otra selección', async () => {
  const lanzar = vi.fn(async (_config: Lanzamiento): Promise<SalidaBootstrap> => fallo);
  expect(await ejecutarEntrada(entrada, politica, lanzar)).toEqual(fallo);
  expect(lanzar).toHaveBeenCalledExactlyOnceWith({
    recorrido: 'reservado', entorno, seleccion: seleccionado, precargas,
  });
});

it('CA-7: el hijo arranca con el entorno explícito y la selección que entrega el padre', async () => {
  const { traza, efectos } = await fixture();
  const registro = registroSimulado();
  const ipc = ipcSimulado(solicitud => {
    const respuesta = acreditarParticipante(reserva, canalAsignado, solicitud, registro.puerto);
    traza.push('acreditación emitida');
    return respuesta;
  });
  const lanzar = vi.fn(async (config: Lanzamiento) => {
    expect(config.entorno).toEqual(entorno);
    expect(config.seleccion).toEqual(seleccionado);
    return arrancarParticipante({
      entorno: config.entorno, solicitud: { ...asignado, seleccion: config.seleccion },
    }, efectos(ipc.canal));
  });

  expect(await ejecutarEntrada(entrada, politica, lanzar)).toEqual(exito);
  expect(lanzar).toHaveBeenCalledTimes(1);
  expect(traza).toEqual(ordenCompleto);
});

it('CA-7: el hijo rechaza un modo incompatible aunque la respuesta del canal sea válida', async () => {
  const { traza, efectos } = await fixture();
  const ipc = ipcSimulado(() => ({ aceptada: true, participante: asignado }));
  expect(await arrancarParticipante({
    ...entradaHijo, entorno: { ...entorno, NODE_ENV: 'development' },
  }, efectos(ipc.canal))).toEqual(fallo);
  expect(traza).toEqual([]);
});
