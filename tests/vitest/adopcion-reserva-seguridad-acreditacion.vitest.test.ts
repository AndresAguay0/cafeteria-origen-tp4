import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import {
  acreditarParticipante, arrancarParticipante, ejecutarEntrada,
  type EfectosBootstrap, type EntradaRunner, type Lanzamiento, type SeleccionCalificada, type SolicitudParticipante,
} from '../../scripts/testing/bootstrap-reserva';
import {
  capacidadesSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker,
} from '../../scripts/testing/supervisor-piloto-docker';
import type {
  CasoSeguridad, EvidenciaGrafoSeguridad, PuertosAdmisionSeguridad,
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

class Pool { constructor() { bloquear('pg.Pool'); } }
class Client { constructor() { bloquear('pg.Client'); } }


beforeEach(() => {
  expect(process.env.NODE_ENV).toBe('test');
  expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);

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
const csrfTp4 = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion', 'crear-pedido'],
  archivo: 'tests/seguridad.test.ts', bloque: 'bloque-simulado-csrf-tp4', revision, perfil,
};
const cookies = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
  archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies', revision, perfil,
};
const recorridos = [
  { criterio: 'CA-17', calificada: falla30 },
  { criterio: 'CA-18', calificada: csrfTp4 },
  { criterio: 'CA-18', calificada: cookies },
];
const entorno = { NODE_ENV: 'test', DB_NAME: 'base-simulada' };
const rechazo = { codigoSalida: 1 } as const;

function identidadCriterio({ cambio, archivo, bloque }: SeleccionCalificada, capacidad: string, criterio: string) {
  return { cambio, archivo, bloque, capacidad, criterio };
}

// Inventarios para probar los puertos simulados de cada selección, con identificadores contractuales.
const inventariosSimulados = new Map<string, readonly CasoSeguridad[]>([
  [falla30.archivo, [
    ...['CA-24', 'CA-25', 'CA-27', 'CA-28'].map(ca => ({ ...identidadCriterio(falla30, 'autorizacion', ca), tipo: 'caso' as const })),
    ...['CA-26', 'CA-29'].flatMap(ca => {
      const padre = identidadCriterio(falla30, 'autorizacion', ca);
      return [
        { ...padre, tipo: 'padre' as const },
        ...(['MOZO', 'BARISTA', 'ADMIN'] as const).map(rol => ({ ...padre, tipo: 'subcaso' as const, rol })),
      ];
    }),
  ]],
  [csrfTp4.archivo, [
    ...['CA-66', 'CA-67', 'CA-70', 'CA-71'].map(ca => ({ ...identidadCriterio(csrfTp4, 'sesion', ca), tipo: 'caso' as const })),
    { ...identidadCriterio(csrfTp4, 'crear-pedido', 'CA-72'), tipo: 'caso' },
  ]],
  [cookies.archivo, ['CA-1', 'CA-2', 'CA-3'].map(ca => ({ ...identidadCriterio(cookies, 'sesion-cookies', ca), tipo: 'caso' as const }))],
]);

function solicitudPara(calificada: SeleccionCalificada): SolicitudParticipante {
  return {
    ejecucion: 'ejecucion-simulada', destino: { instancia: 'instancia-simulada', base: entorno.DB_NAME },
    proceso: { pid: 101, inicio: '123' }, modo: 'test', seleccion: [calificada.archivo],
    capacidades: ['leer', 'preparar', 'escuchar'], seleccionCalificada: calificada,
  };
}

function entradaPara(calificada: SeleccionCalificada): EntradaRunner {
  return {
    recorrido: 'reservado', entorno, heredado: {}, seleccion: [calificada.archivo],
    precargas: [], seleccionCalificada: calificada
  };
}

function politicaPara(calificada: SeleccionCalificada) {
  return {
    seleccionReservada: [calificada.archivo], entornoReservado: entorno,
    precargasPermitidas: [], seleccionCalificada: calificada
  };
}

function puertosPara(asignada: SolicitudParticipante) {
  const traza: string[] = [];
  const control = new AbortController();
  const identidadCanal = { etiqueta: 'canal-simulado', desconexion: control.signal };
  const registro = {
    estado: () => 'activo' as const,
    registrar: vi.fn((_presentada: SolicitudParticipante) => { traza.push('acreditación IPC'); }),
  };
  const inventario = inventariosSimulados.get(asignada.seleccion[0]);
  if (!inventario) throw new Error('Falta el inventario simulado de la selección asignada');
  const alcance = { participante: asignada, inventario };
  const modulos = ['entrada-simulada'];
  const evidencia: EvidenciaGrafoSeguridad = { alcance, modulos, actividadNoReservada: [] };
  const resultados = inventario.map(caso => ({ caso, resultado: 'aprobado' as const }));
  const acreditarGrafo = vi.fn<NonNullable<PuertosAdmisionSeguridad['acreditarGrafo']>>(async () => {
    traza.push('acreditar carga');
    return evidencia;
  });
  const efectos = {
    canal: {
      desconexion: identidadCanal.desconexion,
      solicitar: vi.fn(async (presentada: SolicitudParticipante) => acreditarParticipante({
        marcaPropia: true, bloqueoVigente: true, asignado: { ...asignada, canal: identidadCanal },
      }, identidadCanal, presentada, registro)),
      solicitarEscuchaPrivada: vi.fn(async () => {
        traza.push('autorizar escucha');
        return { autorizada: true as const, alcance };
      }),
    },
    admisionSeguridad: {
      inventario, modulosAutorizados: modulos, acreditarGrafo,
      escucharPrivado: vi.fn(async () => { traza.push('escucha simulada'); }),
    },
    instalarGuarda: vi.fn<EfectosBootstrap['instalarGuarda']>(async () => { traza.push('instalar guarda'); }),
    cargarSuite: vi.fn<EfectosBootstrap['cargarSuite']>(async () => {
      traza.push('solicitar carga');
      return resultados;
    }),
  } satisfies EfectosBootstrap;
  return { alcance, control, efectos, evidencia, registro, resultados, traza };
}

function diferida<T>() {
  let resolver: (valor: T) => void = () => { throw new Error('Promesa sin inicializar'); };
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

it.each(recorridos)('$criterio/CA-25: admite por su propia acreditación la selección de $calificada.archivo', async ({ calificada }) => {
  const asignada = solicitudPara(calificada);
  const { alcance, control, efectos, registro, resultados, traza } = puertosPara(asignada);

  const salida = await ejecutarEntrada(entradaPara(calificada), politicaPara(calificada), lanzamiento =>
    arrancarParticipante({
      entorno: lanzamiento.entorno, solicitud: {
        ...asignada, seleccion: lanzamiento.seleccion, seleccionCalificada: lanzamiento.seleccionCalificada,
      }
    }, efectos));

  expect(registro.registrar).toHaveBeenCalledExactlyOnceWith(asignada);
  expect(efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(alcance, control.signal);
  expect(salida, traza.join(' → ')).toEqual({ codigoSalida: 0, resultados });
  expect(traza).toEqual([
    'acreditación IPC', 'acreditar carga', 'instalar guarda', 'autorizar escucha', 'escucha simulada', 'solicitar carga',
  ]);
  expect(efectos.instalarGuarda).toHaveBeenCalledExactlyOnceWith(asignada);
  expect(efectos.cargarSuite).toHaveBeenCalledExactlyOnceWith([calificada.archivo]);
});

const cambios: readonly (readonly [string, SeleccionCalificada])[] = [
  ['otro change', { ...csrfTp4, cambio: falla30.cambio }],
  ['capacidad omitida', { ...csrfTp4, capacidades: ['sesion'] }],
  ['capacidad ampliada', { ...csrfTp4, capacidades: [...csrfTp4.capacidades, 'administracion'] }],
  ['capacidad duplicada', { ...csrfTp4, capacidades: [...csrfTp4.capacidades, 'sesion'] }],
  ['capacidad incompatible con el archivo', { ...csrfTp4, capacidades: cookies.capacidades }],
  ['otro archivo con el mismo change', { ...csrfTp4, archivo: cookies.archivo }],
  ['otro bloque', { ...csrfTp4, bloque: 'bloque-ajeno' }],
  ['otra revisión', { ...csrfTp4, revision: 'revision-ajena' }],
  ['otro perfil', { ...csrfTp4, perfil: 'perfil-ajeno' }],
];

it.each(cambios)('CA-16/CA-25: rechaza un descriptor con %s en la entrada y ante la asignación IPC', async (_, calificada) => {
  const lanzar = vi.fn(async () => ({ codigoSalida: 0 as const }));
  const { efectos, traza } = puertosPara(solicitudPara(csrfTp4));

  expect(await ejecutarEntrada(entradaPara(calificada), politicaPara(csrfTp4), lanzar)).toEqual(rechazo);
  expect(await efectos.canal.solicitar(solicitudPara(calificada))).toEqual({ aceptada: false });
  expect(lanzar).not.toHaveBeenCalled();
  expect(traza).toEqual([]);
});

it.each([
  { autorizada: falla30, ajena: csrfTp4 },
  { autorizada: csrfTp4, ajena: cookies },
  { autorizada: cookies, ajena: csrfTp4 },
])('CA-16/CA-18/CA-25: la selección de $autorizada.archivo no acredita $ajena.archivo', async ({ autorizada, ajena }) => {
  const { efectos, traza } = puertosPara(solicitudPara(autorizada));

  expect(await arrancarParticipante({ entorno, solicitud: solicitudPara(ajena) }, efectos)).toEqual(rechazo);
  expect(efectos.canal.solicitar).toHaveBeenCalledExactlyOnceWith(solicitudPara(ajena));
  expect(efectos.admisionSeguridad.acreditarGrafo).not.toHaveBeenCalled();
  expect(traza).toEqual([]);
});

it.each([csrfTp4, cookies])('CA-18/CA-25: una negativa del puerto de carga de $archivo impide guarda y carga', async calificada => {
  const asignada = solicitudPara(calificada);
  const { efectos, traza } = puertosPara(asignada);
  efectos.admisionSeguridad.acreditarGrafo.mockImplementationOnce(async () => {
    traza.push('acreditar carga: denegada');
    return undefined;
  });

  expect(await arrancarParticipante({ entorno, solicitud: asignada }, efectos)).toEqual(rechazo);
  expect(traza).toEqual(['acreditación IPC', 'acreditar carga: denegada']);
  expect(efectos.instalarGuarda).not.toHaveBeenCalled();
  expect(efectos.cargarSuite).not.toHaveBeenCalled();
});

it('CA-16/CA-18/CA-25: una respuesta IPC positiva para otra revisión no llega al verificador de carga', async () => {
  const solicitud = solicitudPara(cookies);
  const { efectos, traza } = puertosPara(solicitud);
  const ajena = solicitudPara({ ...cookies, revision: 'revision-ajena' });
  efectos.canal.solicitar.mockResolvedValueOnce({ aceptada: true, participante: ajena });

  expect(await arrancarParticipante({ entorno, solicitud }, efectos)).toEqual(rechazo);
  expect(efectos.canal.solicitar).toHaveBeenCalledExactlyOnceWith(solicitud);
  expect(efectos.admisionSeguridad.acreditarGrafo).not.toHaveBeenCalled();
  expect(traza).toEqual([]);
});

it('CA-15/CA-18/CA-25: la desconexión durante la acreditación de carga invalida su confirmación tardía', async () => {
  const asignada = solicitudPara(cookies);
  const { alcance, control, efectos, evidencia, traza } = puertosPara(asignada);
  const iniciada = diferida<AbortSignal>();
  const pendiente = diferida<EvidenciaGrafoSeguridad | undefined>();
  efectos.admisionSeguridad.acreditarGrafo.mockImplementationOnce(async (_, vigencia) => {
    traza.push('acreditación de carga pendiente');
    iniciada.resolver(vigencia);
    const resultado = await pendiente.promesa;
    traza.push('acreditación de carga confirmada tras desconexión');
    return resultado;
  });

  const arranque = arrancarParticipante({ entorno, solicitud: asignada }, efectos);
  try {
    expect(await Promise.race([iniciada.promesa, arranque])).toBe(control.signal);
    expect(efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(alcance, control.signal);
    expect(traza).toEqual(['acreditación IPC', 'acreditación de carga pendiente']);
    control.abort();
    pendiente.resolver(evidencia);
    expect(await arranque).toEqual(rechazo);
    expect(traza).toEqual([
      'acreditación IPC', 'acreditación de carga pendiente', 'acreditación de carga confirmada tras desconexión',
    ]);
    expect(efectos.instalarGuarda).not.toHaveBeenCalled();
    expect(efectos.cargarSuite).not.toHaveBeenCalled();
  } finally {
    pendiente.resolver(undefined);
    await arranque;
  }
});

it('CA-16/CA-25: el verificador de carga recibe la asignación congelada pese a cambios en las referencias originales', async () => {
  const mutable = structuredClone(csrfTp4);
  const solicitud = solicitudPara(mutable);
  const asignada = structuredClone(solicitud);
  const { alcance, control, efectos, resultados, traza } = puertosPara(asignada);
  const acreditar = efectos.canal.solicitar.getMockImplementation();
  if (!acreditar) throw new Error('Falta el puerto IPC simulado');
  efectos.canal.solicitar.mockImplementationOnce(async presentada => {
    await Promise.resolve();
    mutable.bloque = 'otro-bloque';
    mutable.capacidades.push('administracion');
    Reflect.set(solicitud.seleccion, 0, cookies.archivo);
    return acreditar(presentada);
  });

  const salida = await arrancarParticipante({ entorno, solicitud }, efectos);
  const grafo = efectos.admisionSeguridad.acreditarGrafo;
  expect(grafo).toHaveBeenCalledExactlyOnceWith(alcance, control.signal);
  const [[{ participante: entregada }]] = grafo.mock.calls;
  expect(Object.isFrozen(entregada)).toBe(true);
  expect(Object.isFrozen(entregada.seleccion)).toBe(true);
  expect(Object.isFrozen(entregada.seleccionCalificada)).toBe(true);
  expect(Object.isFrozen(entregada.seleccionCalificada?.capacidades)).toBe(true);
  expect(salida, traza.join(' → ')).toEqual({ codigoSalida: 0, resultados });
  expect(traza).toEqual([
    'acreditación IPC', 'acreditar carga', 'instalar guarda', 'autorizar escucha', 'escucha simulada', 'solicitar carga',
  ]);
});

const cambiosAlLanzar: readonly (readonly [string, (lanzamiento: Lanzamiento) => boolean])[] = [
  ['el archivo de la lista validada', lanzamiento => Reflect.set(lanzamiento.seleccion, 0, cookies.archivo)],
  ['el descriptor completo', lanzamiento => Reflect.set(lanzamiento, 'seleccionCalificada', cookies)],
];

it.each(cambiosAlLanzar)('CA-16/CA-25: la asignación validada impide sustituir %s en el puerto de lanzamiento', async (_, modificar) => {
  const intentos: boolean[] = [];
  const alcance: unknown[] = [];
  const salida = await ejecutarEntrada(entradaPara(csrfTp4), politicaPara(csrfTp4), async lanzamiento => {
    intentos.push(modificar(lanzamiento));
    alcance.push({ seleccion: lanzamiento.seleccion, calificada: lanzamiento.seleccionCalificada });
    return { codigoSalida: 0 };
  });

  expect(salida).toEqual({ codigoSalida: 0 });
  expect({ intentos, alcance }).toEqual({
    intentos: [false], alcance: [{ seleccion: [csrfTp4.archivo], calificada: csrfTp4 }],
  });
});

it.each([seleccionPilotoDocker, seleccionPedidosDocker])(
  'CA-16/CA-25: una acreditación de seguridad no autoriza el piloto de $archivo', async piloto => {
    const asignada = solicitudPara(falla30);
    const { efectos, traza } = puertosPara(asignada);
    const { seleccionCalificada: _, ...base } = asignada;
    const solicitudPiloto = { ...base, seleccion: [piloto.archivo], capacidades: capacidadesSeleccionPiloto(piloto) };

    expect(await arrancarParticipante({ entorno, solicitud: solicitudPiloto }, efectos)).toEqual(rechazo);
    expect(efectos.canal.solicitar).toHaveBeenCalledExactlyOnceWith(solicitudPiloto);
    expect(traza).toEqual([]);
  },
);

it.each(['historico', 'aislado'] as const)(
  'CA-16/CA-25: una selección calificada no puede reutilizarse por el recorrido %s', async recorrido => {
    const lanzar = vi.fn(async () => ({ codigoSalida: 0 as const }));
    expect(await ejecutarEntrada({ ...entradaPara(cookies), recorrido }, politicaPara(cookies), lanzar)).toEqual(rechazo);
    expect(lanzar).not.toHaveBeenCalled();
  },
);
