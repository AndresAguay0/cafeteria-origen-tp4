import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acreditarGrafoParticipante, acreditarParticipante, arrancarParticipante, prepararAdmisionSeguridad,
  type CanalParticipante, type EfectosBootstrap, type SeleccionCalificada, type SolicitudParticipante,
} from '../../scripts/testing/bootstrap-reserva';
import type {
  AcreditacionEscuchaSeguridad, AlcanceSeguridad, CasoSeguridad, EvidenciaGrafoSeguridad, ObservarResultadosSeguridad,
  PuertosAdmisionSeguridad, ResultadoCasoSeguridad,
} from '../../scripts/testing/admision-seguridad';

const { accesos, bloquear } = vi.hoisted(() => {
  const accesos: string[] = [];
  function bloquear(recurso: string): never {
    accesos.push(recurso);
    throw new Error(`Efecto externo durante la prueba: ${recurso}`);
  }
  return { accesos, bloquear };
});

vi.mock('node:child_process', () => {
  const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
    .map(nombre => [nombre, () => bloquear(`node:child_process.${nombre}`)]));
  return { ...metodos, default: metodos };
});
vi.mock('../../src/app', () => bloquear('aplicación real'));
vi.mock('../../src/db', () => bloquear('pool de la aplicación'));
vi.mock('../../tests/seguridad-graphql.test', () => bloquear('suite histórica de GraphQL'));
vi.mock('../../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
vi.mock('../../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));

beforeEach(() => {
  expect(process.env.NODE_ENV).toBe('test');
  expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
  class Pool { constructor() { bloquear('pg.Pool'); } }
  class Client { constructor() { bloquear('pg.Client'); } }
  vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));
  vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('net.Socket.connect'));
  vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('net.Server.listen'));
  vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
  vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
});
afterEach(() => {
  vi.doUnmock('pg');
  expect(accesos).toEqual([]);
});

const revision = 'revision-simulada';
const perfil = 'perfil-simulado';
const falla30 = {
  cambio: 'verificacion-autorizacion-campos', capacidades: ['autorizacion'],
  archivo: 'tests/seguridad-graphql.test.ts', bloque: 'bloque-simulado-falla-30', revision, perfil,
};
const tp4 = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion'],
  archivo: 'tests/seguridad.test.ts', bloque: 'Seguridad · Token CSRF GraphQL reservado', revision, perfil,
};
const cookies = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
  archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies', revision, perfil,
};

function criterio(seleccion: SeleccionCalificada, capacidad: string, criterio: string) {
  const { cambio, archivo, bloque } = seleccion;
  return { cambio, archivo, bloque, capacidad, criterio };
}

const inventarioFalla30: readonly CasoSeguridad[] = [
  ...['CA-24', 'CA-25', 'CA-27', 'CA-28'].map(ca => ({ ...criterio(falla30, 'autorizacion', ca), tipo: 'caso' as const })),
  ...['CA-26', 'CA-29'].flatMap(ca => {
    const padre = criterio(falla30, 'autorizacion', ca);
    return [
      { ...padre, tipo: 'padre' as const },
      ...(['MOZO', 'BARISTA', 'ADMIN'] as const).map(rol => ({ ...padre, tipo: 'subcaso' as const, rol })),
    ];
  }),
];
// Ejemplos lógicos para los puertos simulados, sin registrar títulos ni jerarquías físicas de Node.
const inventarioTp4 = ['CA-66', 'CA-67', 'CA-70', 'CA-71']
  .map(ca => ({ ...criterio(tp4, 'sesion', ca), tipo: 'caso' as const }));
const inventarioCookies = [
  { ...criterio(cookies, 'sesion-cookies', 'CA-1'), tipo: 'caso' },
  { ...criterio(cookies, 'sesion-cookies', 'CA-2'), tipo: 'caso' },
  { ...criterio(cookies, 'sesion-cookies', 'CA-3'), tipo: 'caso' },
] as const;
const entorno = { NODE_ENV: 'test', DB_NAME: 'base-simulada' };
const rechazo = { codigoSalida: 1 } as const;

function escenario(seleccion: SeleccionCalificada, inventario: readonly CasoSeguridad[]) {
  const participante: SolicitudParticipante = {
    ejecucion: 'ejecucion-simulada', proceso: { pid: 101, inicio: '123' }, modo: 'test',
    destino: { instancia: 'instancia-simulada', base: entorno.DB_NAME },
    capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
  };
  const alcance = { participante, inventario } satisfies AlcanceSeguridad;
  const control = new AbortController();
  const identidadCanal = { etiqueta: 'canal-simulado', desconexion: control.signal };
  const traza: string[] = [];
  const canal = {
    desconexion: control.signal,
    async solicitar(presentada) {
      return acreditarParticipante({
        marcaPropia: true, bloqueoVigente: true, asignado: { ...participante, canal: identidadCanal },
      }, identidadCanal, presentada, {
        estado: () => 'activo', registrar() { traza.push('acreditación IPC'); },
      });
    },
    solicitarEscuchaPrivada: vi.fn<NonNullable<CanalParticipante['solicitarEscuchaPrivada']>>(async () => {
      traza.push('autorizar escucha');
      return { autorizada: true, alcance };
    }),
  } satisfies CanalParticipante;
  const evidencia: EvidenciaGrafoSeguridad = { alcance, modulos: ['entrada-simulada'], actividadNoReservada: [] };
  const admisionSeguridad = {
    inventario, modulosAutorizados: ['entrada-simulada'],
    acreditarGrafo: vi.fn<NonNullable<PuertosAdmisionSeguridad['acreditarGrafo']>>(async () => {
      traza.push('solicitar evidencia del grafo');
      return evidencia;
    }),
    escucharPrivado: vi.fn(async () => { traza.push('escucha simulada'); }),
  } satisfies PuertosAdmisionSeguridad;
  const resultados = inventario.map(caso => ({ caso, resultado: 'aprobado' as const }));
  const efectos = {
    canal, admisionSeguridad,
    instalarGuarda: vi.fn(async () => { traza.push('instalar guarda'); }),
    cargarSuite: vi.fn<EfectosBootstrap['cargarSuite']>(async () => {
      traza.push('cargar y observar');
      return resultados;
    }),
  } satisfies EfectosBootstrap;
  const entrada = { solicitud: participante, entorno };
  const arrancar = (puertos: EfectosBootstrap = efectos) => arrancarParticipante(entrada, puertos);
  const acreditarGrafo = () => acreditarGrafoParticipante(entrada, efectos);
  const prepararAdmision = (puertos: EfectosBootstrap = efectos) => prepararAdmisionSeguridad(entrada, puertos);
  return { alcance, evidencia, resultados, control, traza, efectos, arrancar, acreditarGrafo, prepararAdmision };
}

const recorridos = [
  { ca: 'CA-17', seleccion: falla30, inventario: inventarioFalla30 },
  { ca: 'CA-18', seleccion: tp4, inventario: inventarioTp4 },
  { ca: 'CA-18', seleccion: cookies, inventario: inventarioCookies },
];

it.each(recorridos)('$ca/CA-15/CA-25: acredita por separado el grafo de $seleccion.archivo antes de los efectos', async ({ seleccion, inventario }) => {
  const f = escenario(seleccion, inventario);
  const acreditada = await f.acreditarGrafo();

  expect(acreditada).toEqual(f.evidencia);
  expect(f.efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(f.traza).toEqual(['acreditación IPC', 'solicitar evidencia del grafo']);
  expect(f.efectos.canal.solicitarEscuchaPrivada).not.toHaveBeenCalled();
  expect(f.efectos.instalarGuarda).not.toHaveBeenCalled();
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
});

it.each([
  { capacidad: 'imagenes-ruta', bloque: 'Seguridad · Validación de entrada', criterios: ['CA-73', 'CA-74'] },
  { capacidad: 'administracion', bloque: 'Seguridad · Inyección de comandos', criterios: ['CA-75', 'CA-76'] },
])('CA-18/CA-25: $capacidad se acredita sin seleccionar las otras capacidades de TP4', async ({ capacidad, bloque, criterios }) => {
  const seleccion = { ...tp4, bloque, capacidades: [capacidad] };
  const f = escenario(seleccion, criterios.map(ca => ({ ...criterio(seleccion, capacidad, ca), tipo: 'caso' })));
  expect(await f.acreditarGrafo()).toEqual(f.evidencia);
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
});

it.each([
  { motivo: 'CA-68 en el grafo persistente', seleccion: tp4,
    inventario: [...inventarioTp4, { ...criterio(tp4, 'sesion', 'CA-68'), tipo: 'caso' as const }] },
  { motivo: 'cookies sin CA-3', seleccion: cookies, inventario: inventarioCookies.slice(0, 2) },
  { motivo: 'cookie histórica', seleccion: cookies,
    inventario: [...inventarioCookies, { ...criterio(cookies, 'sesion-cookies', 'CA-4'), tipo: 'caso' as const }] },
  { motivo: 'CA-72 retirado del registro vigente', seleccion: tp4,
    inventario: [...inventarioTp4, { ...criterio(tp4, 'crear-pedido', 'CA-72'), tipo: 'caso' as const }] },
])('CA-18/CA-25: rechaza $motivo aunque el registro y la evidencia coincidan', async ({ seleccion, inventario }) => {
  const f = escenario(seleccion, inventario);
  expect(await f.acreditarGrafo()).toBeUndefined();
  expect(f.efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
});

it('CA-16/CA-25: congela el registro antes de esperar IPC y acredita una copia independiente de la evidencia', async () => {
  const inventario = inventarioTp4.map(caso => ({ ...caso }));
  const f = escenario(tp4, inventario);
  const modulos = f.efectos.admisionSeguridad.modulosAutorizados;
  const evidencia = structuredClone(f.evidencia);
  const estadoOriginal = structuredClone(evidencia);
  const solicitar = f.efectos.canal.solicitar;
  vi.spyOn(f.efectos.canal, 'solicitar').mockImplementationOnce(async presentada => {
    await Promise.resolve();
    inventario.pop();
    modulos.push('modulo-ajeno');
    return solicitar(presentada);
  });
  f.efectos.admisionSeguridad.acreditarGrafo.mockResolvedValueOnce(evidencia);

  const acreditada = await f.acreditarGrafo();
  expect(acreditada).toEqual(estadoOriginal);
  if (!acreditada) throw new Error('Falta evidencia acreditada');
  for (const estructura of [acreditada, acreditada.alcance, acreditada.alcance.participante,
    acreditada.alcance.inventario, ...acreditada.alcance.inventario, acreditada.modulos, acreditada.actividadNoReservada]) {
    expect(Object.isFrozen(estructura)).toBe(true);
  }
  Reflect.set(evidencia.modulos, 0, 'otro-modulo');
  Reflect.set(evidencia.alcance.inventario[0], 'bloque', 'bloque-ajeno');
  expect(acreditada).toEqual(estadoOriginal);
});

it.each(recorridos)('$ca/CA-15/CA-25: admite el grafo acreditado de $seleccion.archivo y entrega sus resultados', async ({ seleccion, inventario }) => {
  const f = escenario(seleccion, inventario);
  const salida = await f.arrancar();

  expect(f.efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(salida, f.traza.join(' → ')).toEqual({ codigoSalida: 0, resultados: f.resultados });
  expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(f.efectos.admisionSeguridad.escucharPrivado).toHaveBeenCalledExactlyOnceWith(f.alcance);
  expect(f.efectos.cargarSuite).toHaveBeenCalledExactlyOnceWith([seleccion.archivo]);
  expect(f.traza.slice(0, 3)).toEqual(['acreditación IPC', 'solicitar evidencia del grafo', 'instalar guarda']);
  expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledBefore(f.efectos.admisionSeguridad.escucharPrivado);
  expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledBefore(f.efectos.cargarSuite);
  expect(f.efectos.admisionSeguridad.escucharPrivado).toHaveBeenCalledBefore(f.efectos.cargarSuite);
});

const homonimo = { ...inventarioFalla30[0], bloque: 'bloque-historico' };
const introspeccion = { ...inventarioFalla30[0], bloque: 'introspeccion', criterio: 'CA-25' };
const inventariosIncorrectos = [
  { motivo: 'criterio omitido', inventario: inventarioFalla30.slice(1) },
  { motivo: 'padre omitido', inventario: inventarioFalla30.filter(caso => caso.tipo !== 'padre' || caso.criterio !== 'CA-29') },
  { motivo: 'rol omitido', inventario: inventarioFalla30.filter(caso => caso.tipo !== 'subcaso' || caso.criterio !== 'CA-26' || caso.rol !== 'MOZO') },
  { motivo: 'rol duplicado', inventario: [...inventarioFalla30, { ...criterio(falla30, 'autorizacion', 'CA-29'), tipo: 'subcaso', rol: 'ADMIN' }] },
  { motivo: 'criterio duplicado', inventario: [...inventarioFalla30, inventarioFalla30[0]] },
  { motivo: 'caso homónimo', inventario: [homonimo, ...inventarioFalla30.slice(1)] },
  { motivo: 'introspección', inventario: [...inventarioFalla30, introspeccion] },
  { motivo: 'criterio ajeno', inventario: [...inventarioFalla30, { ...criterio(falla30, 'autorizacion', 'CA-30'), tipo: 'caso' }] },
] as const satisfies readonly { motivo: string; inventario: readonly CasoSeguridad[] }[];

it.each(inventariosIncorrectos)('CA-17/CA-25: una selección de falla 30 con $motivo queda sin carga', async ({ inventario }) => {
  // La asignación y el grafo coinciden entre sí, pero el registro propuesto no cumple falla 30.
  const f = escenario(falla30, inventario);
  expect(await f.arrancar()).toEqual(rechazo);
  expect(f.efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
  expect(await f.acreditarGrafo()).toBeUndefined();
});

const actividadExcluida = ['hook-historico', 'preparacion-global', 'limpieza-global', 'solo-dobles'] as const;
it.each(recorridos.slice(1).flatMap(recorrido => actividadExcluida.map(actividad => ({ ...recorrido, actividad }))))(
  'CA-18/CA-25: $seleccion.archivo queda sin carga si el grafo contiene $actividad', async ({ seleccion, inventario, actividad }) => {
    const f = escenario(seleccion, inventario);
    const grafo = f.efectos.admisionSeguridad.acreditarGrafo;
    grafo.mockResolvedValue({ ...f.evidencia, actividadNoReservada: [actividad] });

    expect(await f.arrancar()).toEqual(rechazo);
    expect(grafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    expect(await f.acreditarGrafo()).toBeUndefined();
  },
);

const discrepancias: [string, (f: ReturnType<typeof escenario>) => EvidenciaGrafoSeguridad][] = [
  ['otra ejecución', f => ({ ...f.evidencia, alcance: { ...f.alcance, participante: { ...f.alcance.participante, ejecucion: 'ajena' } } })],
  ['otro PID e inicio', f => ({ ...f.evidencia, alcance: { ...f.alcance, participante: { ...f.alcance.participante, proceso: { pid: 102, inicio: '124' } } } })],
  ['otro destino', f => ({ ...f.evidencia, alcance: { ...f.alcance, participante: { ...f.alcance.participante, destino: { instancia: 'ajena', base: 'otra-base' } } } })],
  ['otro modo', f => {
    const participante = { ...f.alcance.participante };
    Reflect.set(participante, 'modo', 'development');
    return { ...f.evidencia, alcance: { ...f.alcance, participante } };
  }],
  ['otras capacidades del participante', f => ({ ...f.evidencia, alcance: { ...f.alcance, participante: { ...f.alcance.participante, capacidades: ['leer'] } } })],
  ['otro inventario', f => ({ ...f.evidencia, alcance: { ...f.alcance, inventario: [] } })],
  ['módulo ajeno al grafo', f => ({ ...f.evidencia, modulos: [...f.evidencia.modulos, 'modulo-ajeno'] })],
  ['módulo omitido', f => ({ ...f.evidencia, modulos: [] })],
  ['módulo duplicado', f => ({ ...f.evidencia, modulos: [...f.evidencia.modulos, ...f.evidencia.modulos] })],
  ['la autorización completa de cookies', () => escenario(cookies, inventarioCookies).evidencia],
];
const cambiosCalificados: readonly [string, Partial<SeleccionCalificada>][] = [
  ['otra revisión', { revision: 'revision-ajena' }], ['otro perfil', { perfil: 'perfil-ajeno' }],
  ['otro archivo', { archivo: cookies.archivo }], ['otro bloque', { bloque: 'bloque-ajeno' }],
  ['otra capacidad', { capacidades: ['administracion'] }],
];
for (const [motivo, cambio] of cambiosCalificados) {
  discrepancias.push([motivo, f => ({ ...f.evidencia, alcance: {
    ...f.alcance, participante: { ...f.alcance.participante, seleccionCalificada: { ...tp4, ...cambio } },
  } })]);
}

it.each(discrepancias)('CA-16/CA-18/CA-25: la evidencia con %s queda sin carga', async (_, evidencia) => {
  const f = escenario(tp4, inventarioTp4);
  f.efectos.admisionSeguridad.acreditarGrafo.mockResolvedValue(evidencia(f));
  expect(await f.arrancar()).toEqual(rechazo);
  expect(f.efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
  expect(await f.acreditarGrafo()).toBeUndefined();
});

it('CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana', async () => {
  const f = escenario(cookies, inventarioCookies);
  const acreditarCarga = vi.fn(async () => true);
  const puertosAnteriores = { ...f.efectos, acreditarCarga, admisionSeguridad: {
    ...f.efectos.admisionSeguridad, acreditarGrafo: undefined,
  } };
  expect(await f.arrancar(puertosAnteriores)).toEqual(rechazo);
  expect(acreditarCarga).not.toHaveBeenCalled();
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
});

it('CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga', async () => {
  const f = escenario(cookies, inventarioCookies);
  const { admisionSeguridad: _, ...sinEvidencia } = f.efectos;
  const acreditarCarga = vi.fn(async () => true);
  const puertosAnteriores = { ...sinEvidencia, acreditarCarga };

  const salida = await f.arrancar(puertosAnteriores);

  expect({
    salida,
    guardas: f.efectos.instalarGuarda.mock.calls.length,
    cargas: f.efectos.cargarSuite.mock.calls.length,
  }, f.traza.join(' → ')).toEqual({ salida: rechazo, guardas: 0, cargas: 0 });
});

it('CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión', async () => {
  const f = escenario(cookies, inventarioCookies);
  const grafo = f.efectos.admisionSeguridad.acreditarGrafo;
  grafo.mockImplementationOnce(async () => {
    await Promise.resolve();
    f.control.abort();
    return f.evidencia;
  });

  expect(await f.acreditarGrafo()).toBeUndefined();
  expect(grafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
});

it('CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga', async () => {
  const f = escenario(cookies, inventarioCookies);
  const grafo = f.efectos.admisionSeguridad.acreditarGrafo;
  grafo.mockImplementationOnce(async () => {
    await Promise.resolve();
    f.control.abort();
    return f.evidencia;
  });

  expect(await f.arrancar()).toEqual(rechazo);
  expect(grafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  expect(f.efectos.instalarGuarda).not.toHaveBeenCalled();
  expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
});

function diferida<T>() {
  let resolver: (valor: T) => void = () => { throw new Error('Promesa sin inicializar'); };
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

async function preparar(f: ReturnType<typeof escenario>, puertos: EfectosBootstrap = f.efectos) {
  const admision = await f.prepararAdmision(puertos);
  expect(admision?.evidencia).toEqual(f.evidencia);
  if (!admision) throw new Error('El escenario no alcanzó la acreditación previa del grafo');
  return admision;
}

describe('Observaciones de la ejecución acreditada', () => {
  it('CA-17/CA-25: emite éxito con todos los casos, padres y roles acreditados', async () => {
    const f = escenario(falla30, inventarioFalla30);
    const admision = await preparar(f);
    const observar = vi.fn<ObservarResultadosSeguridad>(async () => f.resultados);

    const salida = await admision.observarResultados(observar);
    expect(observar).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    expect(salida).toEqual({ codigoSalida: 0, resultados: f.resultados });
  });

  it('CA-17/CA-25: el resultado acreditado permanece congelado e independiente del observador', async () => {
    const f = escenario(falla30, inventarioFalla30);
    const admision = await preparar(f);
    const observados = structuredClone(f.resultados);
    const salida = await admision.observarResultados(async () => observados);

    expect(salida).toEqual({ codigoSalida: 0, resultados: f.resultados });
    if (salida.codigoSalida !== 0 || !salida.resultados) throw new Error('Faltan los resultados acreditados');
    expect(Object.isFrozen(salida.resultados)).toBe(true);
    expect(salida.resultados.every(resultado => Object.isFrozen(resultado) && Object.isFrozen(resultado.caso))).toBe(true);
    Reflect.set(observados[0], 'resultado', 'fallido');
    Reflect.set(observados[0].caso, 'bloque', 'bloque-ajeno');
    observados.pop();
    expect(salida.resultados).toEqual(f.resultados);
  });

  const identidadesIncorrectas = [
    ['con criterio ajeno', { criterio: 'CA-30' }],
    ['con capacidad ajena', { capacidad: 'sesion' }],
    ['con archivo ajeno', { archivo: cookies.archivo }],
    ['con cambio ajeno', { cambio: cookies.cambio }],
    ['con otro bloque', { bloque: cookies.bloque }],
  ] as const;
  const resultadosIncorrectos: readonly (readonly [string, (resultados: readonly ResultadoCasoSeguridad[]) => readonly ResultadoCasoSeguridad[]])[] = [
    ['omitido', resultados => resultados.slice(1)],
    ['duplicado', resultados => [...resultados, resultados[0]]],
    ['padre omitido', resultados => resultados.filter(({ caso }) => caso.tipo !== 'padre' || caso.criterio !== 'CA-29')],
    ['rol omitido', resultados => resultados.filter(({ caso }) => caso.tipo !== 'subcaso' || caso.rol !== 'ADMIN')],
    ['rol duplicado', resultados => [...resultados, ...resultados.filter(({ caso }) => caso.tipo === 'subcaso' && caso.rol === 'ADMIN')]],
    ['CA-26 incompleto', resultados => resultados.filter(({ caso }) => caso.tipo !== 'subcaso' || caso.criterio !== 'CA-26' || caso.rol !== 'MOZO')],
    ['CA-29 incompleto', resultados => resultados.filter(({ caso }) => caso.tipo !== 'subcaso' || caso.criterio !== 'CA-29' || caso.rol !== 'BARISTA')],
    ['homónimo', resultados => [...resultados, { caso: homonimo, resultado: 'aprobado' }]],
    ['de introspección', resultados => [...resultados, { caso: introspeccion, resultado: 'aprobado' }]],
    ['fallido', resultados => [{ ...resultados[0], resultado: 'fallido' }, ...resultados.slice(1)]],
    ['skip', resultados => [{ ...resultados[0], resultado: 'skip' }, ...resultados.slice(1)]],
    ['todo', resultados => [{ ...resultados[0], resultado: 'todo' }, ...resultados.slice(1)]],
    ...identidadesIncorrectas.map(([motivo, cambio]) => [motivo, (resultados: readonly ResultadoCasoSeguridad[]) => [
      { ...resultados[0], caso: { ...resultados[0].caso, ...cambio } }, ...resultados.slice(1),
    ]] as const),
  ];
  it.each(resultadosIncorrectos)('CA-17/CA-25: rechaza un resultado %s en la observación', async (_, alterar) => {
    const f = escenario(falla30, inventarioFalla30);
    const admision = await preparar(f);
    const observar = vi.fn<ObservarResultadosSeguridad>(async () => alterar(f.resultados));

    expect(await admision.observarResultados(observar)).toEqual(rechazo);
    expect(observar).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
  });

  it('CA-15/CA-17/CA-25: la pérdida de vigencia con resultados pendientes impide informar éxito', async () => {
    const f = escenario(falla30, inventarioFalla30);
    const admision = await preparar(f);
    const iniciada = diferida<void>();
    const pendiente = diferida<readonly ResultadoCasoSeguridad[]>();
    const observar = vi.fn<ObservarResultadosSeguridad>(() => {
      iniciada.resolver();
      return pendiente.promesa;
    });

    const salida = admision.observarResultados(observar);
    try {
      expect(await Promise.race([iniciada.promesa, salida])).toBeUndefined();
      expect(observar).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
      f.control.abort();
      pendiente.resolver(f.resultados);
      expect(await salida).toEqual(rechazo);
    } finally {
      pendiente.resolver(f.resultados);
      await salida;
    }
  });
});

describe('Escucha sobre el grafo acreditado', () => {
  it('CA-15/CA-16/CA-25: habilita la escucha solo con permiso del mismo canal y alcance', async () => {
    const f = escenario(cookies, inventarioCookies);
    const admision = await preparar(f);

    const habilitada = await admision.habilitarEscuchaPrivada();
    expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    expect({ habilitada, escuchas: f.efectos.admisionSeguridad.escucharPrivado.mock.calls, traza: f.traza }).toEqual({
      habilitada: true, escuchas: [[f.alcance]],
      traza: ['acreditación IPC', 'solicitar evidencia del grafo', 'instalar guarda', 'autorizar escucha', 'escucha simulada'],
    });
  });

  it('CA-15/CA-25: acreditar el grafo no habilita la escucha si el canal carece del propósito específico', async () => {
    const f = escenario(cookies, inventarioCookies);
    const admision = await preparar(f, { ...f.efectos, canal: { ...f.efectos.canal, solicitarEscuchaPrivada: undefined } });
    expect(await admision.habilitarEscuchaPrivada()).toBe(false);
    expect(f.efectos.instalarGuarda).toHaveBeenCalledOnce();
    expect(f.efectos.admisionSeguridad.escucharPrivado).not.toHaveBeenCalled();
    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
  });

  it.each(['denegada', 'ajena', 'para otro inventario', 'perdida durante la consulta'] as const)(
    'CA-15/CA-25: la autorización de escucha %s impide escuchar', async estado => {
      const f = escenario(tp4, inventarioTp4);
      let alcance = f.alcance;
      if (estado === 'ajena') alcance = escenario(cookies, inventarioCookies).alcance;
      if (estado === 'para otro inventario') alcance = { ...alcance, inventario: alcance.inventario.slice(1) };
      const permiso: AcreditacionEscuchaSeguridad = estado === 'denegada' ? { autorizada: false } : { autorizada: true, alcance };
      const consultar = f.efectos.canal.solicitarEscuchaPrivada;
      consultar.mockImplementationOnce(async () => {
        await Promise.resolve();
        if (estado === 'perdida durante la consulta') f.control.abort();
        return permiso;
      });

      const admision = await preparar(f);
      expect(await admision.habilitarEscuchaPrivada()).toBe(false);
      expect(consultar).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
      expect(f.efectos.admisionSeguridad.escucharPrivado).not.toHaveBeenCalled();
      expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    },
  );

  it('CA-15/CA-25: la pérdida durante la instalación de la guarda impide pedir permiso de escucha', async () => {
    const f = escenario(cookies, inventarioCookies);
    const admision = await preparar(f);
    f.efectos.instalarGuarda.mockImplementationOnce(async () => {
      await Promise.resolve();
      f.control.abort();
    });

    expect(await admision.habilitarEscuchaPrivada()).toBe(false);
    expect(f.efectos.instalarGuarda).toHaveBeenCalledOnce();
    expect(f.efectos.canal.solicitarEscuchaPrivada).not.toHaveBeenCalled();
    expect(f.efectos.admisionSeguridad.escucharPrivado).not.toHaveBeenCalled();
  });

  it('CA-15/CA-25: la pérdida después de resolver el permiso y antes de escuchar impide habilitar la escucha', async () => {
    const f = escenario(cookies, inventarioCookies);
    const admision = await preparar(f);
    const consultada = diferida<void>();
    const permiso = diferida<AcreditacionEscuchaSeguridad>();
    const consultar = f.efectos.canal.solicitarEscuchaPrivada;
    consultar.mockImplementationOnce(() => {
      consultada.resolver();
      return permiso.promesa;
    });

    const escucha = admision.habilitarEscuchaPrivada();
    try {
      expect(await Promise.race([consultada.promesa, escucha])).toBeUndefined();
      permiso.resolver({ autorizada: true, alcance: f.alcance });
      f.control.abort();
      expect(await escucha).toBe(false);
      expect(consultar).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
      expect(f.efectos.admisionSeguridad.escucharPrivado).not.toHaveBeenCalled();
    } finally {
      permiso.resolver({ autorizada: false });
      await escucha;
    }
  });

  it('CA-15/CA-16/CA-25: el alcance no permite volver a pedir ni habilitar la escucha tras perder la reserva', async () => {
    const f = escenario(cookies, inventarioCookies);
    const admision = await preparar(f);
    await admision.habilitarEscuchaPrivada();
    expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
    const escuchasAntes = f.efectos.admisionSeguridad.escucharPrivado.mock.calls.length;
    f.control.abort();

    expect(await admision.habilitarEscuchaPrivada()).toBe(false);
    expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledOnce();
    expect(f.efectos.admisionSeguridad.escucharPrivado).toHaveBeenCalledTimes(escuchasAntes);
  });

  it('CA-15/CA-16/CA-25: la misma continuación no duplica la guarda, la consulta ni la escucha', async () => {
    const f = escenario(cookies, inventarioCookies);
    const admision = await preparar(f);

    expect(await Promise.all([admision.habilitarEscuchaPrivada(), admision.habilitarEscuchaPrivada()])).toEqual([true, false]);
    expect(f.efectos.instalarGuarda).toHaveBeenCalledOnce();
    expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledOnce();
    expect(f.efectos.admisionSeguridad.escucharPrivado).toHaveBeenCalledOnce();
  });

  it.each([
    { motivo: 'incompleto', inventario: inventarioCookies.slice(1) },
    { motivo: 'duplicado', inventario: [...inventarioCookies, inventarioCookies[0]] },
  ])('CA-15/CA-16/CA-25: el permiso con un inventario $motivo bloquea escucha y carga en el arranque integral', async ({ inventario }) => {
    const f = escenario(cookies, inventarioCookies);
    f.efectos.canal.solicitarEscuchaPrivada.mockResolvedValueOnce({ autorizada: true, alcance: { ...f.alcance, inventario } });

    expect(await f.arrancar()).toEqual(rechazo);
    expect(f.efectos.canal.solicitarEscuchaPrivada).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
    expect(f.efectos.admisionSeguridad.escucharPrivado).not.toHaveBeenCalled();
    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
  });

  it('CA-15/CA-25: perder la vigencia al completar la escucha bloquea la carga integral', async () => {
    const f = escenario(cookies, inventarioCookies);
    f.efectos.admisionSeguridad.escucharPrivado.mockImplementationOnce(async () => {
      await Promise.resolve();
      f.control.abort();
    });

    expect(await f.arrancar()).toEqual(rechazo);
    expect(f.efectos.admisionSeguridad.escucharPrivado).toHaveBeenCalledExactlyOnceWith(f.alcance);
    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
  });
});
