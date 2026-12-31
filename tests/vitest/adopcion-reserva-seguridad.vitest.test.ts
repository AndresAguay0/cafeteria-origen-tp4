import { EventEmitter } from 'node:events';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  acreditarParticipante, arrancarParticipante, ejecutarEntrada,
  type Acreditacion, type EntradaRunner, type SolicitudParticipante,
} from '../../scripts/testing/bootstrap-reserva';
import { capacidadesSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
import type { SesionControlVerificable } from '../../scripts/testing/sesion-control';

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
vi.mock('../../src/config', () => bloquear('configuración de la aplicación'));
vi.mock('../../tests/seguridad-graphql.test', () => bloquear('suite histórica de GraphQL'));
vi.mock('../../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
vi.mock('../../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));

beforeEach(() => {
  accesos.length = 0;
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

const falla30 = 'tests/seguridad-graphql.test.ts';
const csrfTp4 = 'tests/seguridad.test.ts';
const cookies = 'tests/seguridad-sesion-cookies.test.ts';
const solicitud: SolicitudParticipante = {
  ejecucion: 'ejecucion-simulada', destino: { instancia: 'instancia-simulada', base: 'base-simulada' },
  proceso: { pid: 101, inicio: '123' }, modo: 'test', seleccion: ['suite-simulada.ts'],
  capacidades: ['leer', 'preparar', 'escuchar'],
};
const entorno = { NODE_ENV: 'test', DB_NAME: solicitud.destino.base };
const rechazo = { codigoSalida: 1 };

function prepararBootstrap(asignada = solicitud) {
  const perdido = new AbortController();
  const traza: string[] = [];
  const canal = {
    etiqueta: 'canal-simulado', desconexion: perdido.signal,
    solicitar: vi.fn(async (presentada: SolicitudParticipante): Promise<Acreditacion> => {
      const respuesta = acreditarParticipante({
        marcaPropia: true, bloqueoVigente: true, asignado: { ...asignada, canal },
      }, canal, presentada, { estado: () => 'activo', registrar() {} });
      if (respuesta.aceptada) traza.push('acreditación IPC');
      return respuesta;
    }),
  };
  const instalarGuarda = vi.fn(async () => { traza.push('instalar guarda'); });
  const cargarSuite = vi.fn(async (_archivos: readonly string[]) => { traza.push('solicitar carga'); });
  return { perdido, traza, canal, instalarGuarda, cargarSuite };
}

it('CA-15/CA-25: la pérdida durante la guarda impide solicitar la carga', async () => {
  const efectos = prepararBootstrap();
  efectos.instalarGuarda.mockImplementationOnce(async () => {
    efectos.traza.push('instalar guarda');
    await Promise.resolve();
    efectos.perdido.abort();
  });

  expect(await arrancarParticipante({ solicitud, entorno }, efectos)).toEqual(rechazo);
  expect(efectos.traza).toEqual(['acreditación IPC', 'instalar guarda']);
  expect(efectos.cargarSuite).not.toHaveBeenCalled();
});

it('CA-15/CA-25: la pérdida durante la carga impide informar éxito del bootstrap', async () => {
  const efectos = prepararBootstrap();
  efectos.cargarSuite.mockImplementationOnce(async () => {
    efectos.traza.push('solicitar carga');
    await Promise.resolve();
    efectos.perdido.abort();
    efectos.traza.push('carga resuelta tras pérdida');
  });

  const salida = await arrancarParticipante({ solicitud, entorno }, efectos);
  expect(efectos.traza).toEqual([
    'acreditación IPC', 'instalar guarda', 'solicitar carga', 'carga resuelta tras pérdida',
  ]);
  expect(salida).toEqual(rechazo);
});

const autorizada: EntradaRunner = {
  recorrido: 'reservado', entorno, heredado: {}, seleccion: [falla30], precargas: [],
};
const solicitudesInvalidas: [string, Partial<EntradaRunner>][] = [
  ['selección ausente', { seleccion: [] }],
  ['archivo desconocido', { seleccion: ['suite-ajena.ts'] }],
  ['archivo duplicado', { seleccion: [falla30, falla30] }],
  ['selección ampliada', { seleccion: [falla30, csrfTp4] }],
  ['precarga explícita ajena', { precargas: ['precarga-ajena'] }],
  ['precarga heredada', { heredado: { NODE_OPTIONS: '--require=precarga-ajena' } }],
  ['configuración de destino ajena', { heredado: { PGHOST: 'destino-ajeno' } }],
  ['modo incompatible', { entorno: { ...entorno, NODE_ENV: 'development' } }],
  ['descubrimiento global', { seleccion: ['tests/**/*.test.ts'] }],
  ['runner general', { seleccion: ['npm test'] }],
  ['runner de seguridad', { seleccion: ['test:seguridad'] }],
];

it.each(solicitudesInvalidas)('CA-16/CA-25: rechaza %s antes de llamar al puerto de lanzamiento', async (_, cambios) => {
  const lanzar = vi.fn(async () => ({ codigoSalida: 0 as const }));
  expect(await ejecutarEntrada({ ...autorizada, ...cambios }, {
    seleccionReservada: autorizada.seleccion, entornoReservado: entorno, precargasPermitidas: [],
  }, lanzar)).toEqual(rechazo);
  expect(lanzar).not.toHaveBeenCalled();
});

it.each(['ausente', 'denegada', 'ajena', 'perdida'] as const)(
  'CA-16/CA-25: una solicitud directa con acreditación %s queda sin guarda ni carga', async estado => {
    const presentada = { ...solicitud, seleccion: [falla30] };
    const efectos = prepararBootstrap(presentada);
    if (estado === 'denegada') efectos.canal.solicitar.mockResolvedValueOnce({ aceptada: false });
    if (estado === 'ajena') efectos.canal.solicitar.mockResolvedValueOnce({ aceptada: true, participante: solicitud });
    if (estado === 'perdida') efectos.perdido.abort();

    const salida = await arrancarParticipante({ solicitud: presentada, entorno }, {
      ...efectos, canal: estado === 'ausente' ? undefined : efectos.canal,
    });
    expect(salida).toEqual(rechazo);
    expect(efectos.traza).toEqual([]);
    expect(efectos.instalarGuarda).not.toHaveBeenCalled();
    expect(efectos.cargarSuite).not.toHaveBeenCalled();
  },
);

it.each([
  ['CA-17', 'falla 30 sin change, capacidad de autorización ni inventario de criterios y roles', falla30],
  ['CA-18', 'CSRF TP4 sin acreditar su grafo', csrfTp4],
  ['CA-18', 'cookies sin acreditar su grafo', cookies],
])('%s/CA-25: deniega %s antes de pedir la carga', async (_, __, archivo) => {
  const presentada = { ...solicitud, seleccion: [archivo] };
  const efectos = prepararBootstrap(presentada);

  const salida = await arrancarParticipante({ solicitud: presentada, entorno }, efectos);
  expect(efectos.cargarSuite.mock.calls, 'Traza: ' + efectos.traza.join(' → ')).toEqual([]);
  expect(salida).toEqual(rechazo);
});

async function canalEnMemoria() {
  const { escribirPiloto, mensajesPiloto, objeto } = await import('../../scripts/testing/control-piloto-docker');
  const { conectarCanalControlPiloto } = await import('../../scripts/testing/entrada-piloto-docker');
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const proceso = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough() });
  const traza: string[] = [];
  const responder = (async () => {
    for await (const peticion of mensajesPiloto(stdin)) {
      if (!objeto(peticion) || typeof peticion.tipo !== 'string') throw new Error('Petición IPC inválida');
      traza.push(peticion.tipo);
      const respuestas = new Map<string, object>([
        ['inicio', { listo: true }], ['lanzar', { proceso: solicitud.proceso }], ['salir', { fin: true }],
      ]);
      const resultado = respuestas.get(peticion.tipo) ?? bloquear(`IPC inesperado: ${peticion.tipo}`);
      await escribirPiloto(stdout, { id: peticion.id, ok: true, resultado });
      if (peticion.tipo === 'salir') break;
    }
  })().finally(() => {
    stdout.end();
    proceso.emit('close', 0, null);
  });
  const canal = await conectarCanalControlPiloto(proceso, undefined, async () => undefined, async () => true);
  return { canal, traza, async cerrar() { await canal.cerrarCanal(); await responder; } };
}

it.each([seleccionPilotoDocker, seleccionPedidosDocker])(
  'CA-16/CA-25: el canal de $archivo conserva el alcance asignado ante solicitudes directas', async seleccion => {
    const { canal, traza, cerrar } = await canalEnMemoria();
    const { proceso, ...base } = solicitud;
    const plan = { ...base, seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion) };
    const asignada = { ...plan, proceso };
    const marca = { destino: plan.destino, ejecucion: plan.ejecucion, revision: 'revision-simulada' };
    const sesion: SesionControlVerificable = {
      perdida: new AbortController().signal, identidadBackend: () => undefined,
      validarDestino: async () => true, intentarBloqueo: async () => true,
      verificarBloqueo: async () => undefined, liberarBloqueo: async () => undefined, cerrar: async () => undefined,
    };
    try {
      const { efectos } = await canal.participante({ solicitud: plan, sesion, marca });
      const acreditar = efectos.canal?.solicitar;
      if (!acreditar) throw new Error('El canal no entregó el puerto de acreditación');

      expect(await acreditar(asignada)).toEqual({ aceptada: true, participante: asignada });
      const ajenas = [seleccionPilotoDocker.archivo, seleccionPedidosDocker.archivo, falla30, csrfTp4, cookies]
        .filter(archivo => archivo !== seleccion.archivo);
      const respuestas = await Promise.all(ajenas.map(async archivo => ({
        archivo, aceptada: (await acreditar({ ...asignada, seleccion: [archivo] })).aceptada,
      })));
      expect(traza).toEqual(['inicio', 'lanzar']);
      expect(respuestas).toEqual(ajenas.map(archivo => ({ archivo, aceptada: false })));
    } finally {
      await cerrar();
    }
  },
);
