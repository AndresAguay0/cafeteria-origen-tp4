import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';
import type { CasoSeguridad, PuertosAdmisionSeguridad } from '../../scripts/testing/admision-seguridad';
import {
  arrancarParticipante, type EfectosBootstrap, type EntradaParticipante,
} from '../../scripts/testing/bootstrap-reserva';

const spawnOriginal = childProcess.spawn;

afterEach(() => {
  childProcess.spawn = spawnOriginal;
  syncBuiltinESMExports();
});

function preparar() {
  const seleccion = {
    cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['administracion'],
    archivo: 'tests/seguridad.test.ts', bloque: 'conexion-simulada',
    revision: 'revision-simulada', perfil: 'perfil-simulado',
  };
  const inventario: CasoSeguridad[] = ['CA-75', 'CA-76'].map(criterio => ({
    archivo: seleccion.archivo, cambio: seleccion.cambio, bloque: seleccion.bloque,
    capacidad: 'administracion', criterio, tipo: 'caso',
  }));
  const entrada: EntradaParticipante = {
    entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
    solicitud: {
      ejecucion: 'ejecucion-simulada', modo: 'test', destino: { instancia: 'instancia-simulada', base: 'origen_test' },
      proceso: { pid: process.pid, inicio: 'inicio-simulado' }, capacidades: ['leer', 'preparar', 'escuchar'],
      seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
    },
  };
  const control = new AbortController();
  const traza: string[] = [];
  const spawn = vi.fn(() => ({ simulado: true }));
  const trabajosPendientes = vi.fn<() => readonly Promise<void>[]>(() => []);
  const cargarDobleConexionTp4 = vi.fn(async () => {
    traza.push('cargar el doble');
    return { spawn, trabajosPendientes };
  });
  const modulos = ['suite-simulada', 'doble-simulado'];
  const acreditarRecursos = vi.fn<NonNullable<PuertosAdmisionSeguridad['acreditarRecursos']>>(async () => {
    traza.push('acreditar recursos');
    return 'confirmado';
  });
  const confirmarFinCasos = vi.fn<NonNullable<PuertosAdmisionSeguridad['confirmarFinCasos']>>(async () => {
    traza.push('confirmar drenaje');
    return 'confirmado';
  });
  let enlace: typeof childProcess.spawn | undefined;
  const escucharPrivado = vi.fn(async () => {
    traza.push('cargar aplicación y ruta simuladas');
    enlace = childProcess.spawn;
  });
  const cargarSuite = vi.fn<EfectosBootstrap['cargarSuite']>(async () => {
    traza.push('ejecutar suite simulada');
    return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
  });

  function ejecutar(cambios: Partial<PuertosAdmisionSeguridad> = {}) {
    const puertos = {
      inventario, modulosAutorizados: modulos, acreditarRecursos, cargarDobleConexionTp4,
      escucharPrivado, confirmarFinCasos,
      abrirCasoHttp() { throw new Error('La suite simulada no solicita HTTP.'); },
      async acreditarGrafo(alcance: Parameters<NonNullable<PuertosAdmisionSeguridad['acreditarGrafo']>>[0]) {
        traza.push('acreditar grafo');
        return { alcance, modulos, actividadNoReservada: [] };
      },
      ...cambios,
    };
    return arrancarParticipante(entrada, {
      canal: {
        desconexion: control.signal,
        async solicitar(participante) { return { aceptada: true, participante }; },
        async solicitarEscuchaPrivada(alcance) { traza.push('autorizar escucha'); return { autorizada: true, alcance }; },
      },
      admisionSeguridad: puertos,
      async instalarGuarda() { traza.push('instalar guarda'); },
      cargarSuite,
    });
  }
  return {
    ejecutar, entrada, inventario, traza, control, spawn, trabajosPendientes, cargarDobleConexionTp4, acreditarRecursos,
    escucharPrivado, confirmarFinCasos, cargarSuite, enlace: () => enlace,
  };
}

it('CA-75: precarga el enlace observado por la ruta y lo restaura después del drenaje', async () => {
  const f = preparar();
  let resolverDrenaje!: (valor: 'confirmado') => void;
  let observarDrenaje!: () => void;
  const inicioDrenaje = new Promise<void>(resolve => { observarDrenaje = resolve; });
  const drenaje = new Promise<'confirmado'>(resolve => { resolverDrenaje = resolve; });
  f.cargarSuite.mockImplementationOnce(async () => {
    const enlace = f.enlace();
    if (!enlace || enlace === spawnOriginal) throw new Error('Falta el enlace del doble.');
    expect(enlace('comando-simulado')).toEqual({ simulado: true });
    return f.inventario.map(caso => ({ caso, resultado: 'fallido' }));
  });
  f.confirmarFinCasos.mockImplementationOnce(async () => {
    observarDrenaje();
    return drenaje;
  });
  const salida = f.ejecutar();
  try {
    expect(await Promise.race([inicioDrenaje.then(() => 'drenaje'), salida.then(() => 'salida')])).toBe('drenaje');
    expect(f.traza).toEqual([
      'acreditar grafo', 'instalar guarda', 'acreditar recursos', 'cargar el doble',
      'autorizar escucha', 'cargar aplicación y ruta simuladas',
    ]);
    expect(childProcess.spawn).toBe(f.enlace());
    expect(f.spawn).toHaveBeenCalledExactlyOnceWith('comando-simulado');
  } finally {
    resolverDrenaje('confirmado');
    await salida;
  }
  expect(await salida).toEqual({ codigoSalida: 1 });
  expect(childProcess.spawn).toBe(spawnOriginal);
  expect(() => f.enlace()?.('comando-simulado')).toThrow();
  expect(f.spawn).toHaveBeenCalledTimes(1);
});

it('CA-76: exige el puerto de drenaje antes de permitir la carga', async () => {
  const f = preparar();

  expect(await f.ejecutar({ confirmarFinCasos: undefined })).toEqual({ codigoSalida: 1 });
  expect(f.cargarDobleConexionTp4).not.toHaveBeenCalled();
  expect(f.escucharPrivado).not.toHaveBeenCalled();
  expect(f.cargarSuite).not.toHaveBeenCalled();
});

it('CA-75/CA-76: sin ciclo HTTP acreditable rechaza antes de preparar o precargar', async () => {
  const f = preparar();

  expect(await f.ejecutar({ abrirCasoHttp: undefined })).toEqual({ codigoSalida: 1 });
  expect(f.traza).toEqual(['acreditar grafo']);
  expect(f.cargarSuite).not.toHaveBeenCalled();
  expect(childProcess.spawn).toBe(spawnOriginal);
});

it('CA-75/CA-76: el doble queda instalado solo en el participante acreditado', async () => {
  const f = preparar();
  const ajeno = preparar();
  f.cargarSuite.mockImplementationOnce(async () => {
    expect(await ajeno.ejecutar()).toEqual({ codigoSalida: 1 });
    expect(ajeno.escucharPrivado).not.toHaveBeenCalled();
    expect(childProcess.spawn).toBe(f.enlace());
    return f.inventario.map(caso => ({ caso, resultado: 'aprobado' }));
  });

  expect(await f.ejecutar()).toEqual({
    codigoSalida: 0, resultados: f.inventario.map(caso => ({ caso, resultado: 'aprobado' })),
  });
  expect(childProcess.spawn).toBe(spawnOriginal);
});

it('CA-75/CA-76: revocar la admisión durante la precarga impide cambiar spawn y cargar la aplicación', async () => {
  const f = preparar();
  f.cargarDobleConexionTp4.mockImplementationOnce(async () => {
    f.control.abort();
    return { spawn: f.spawn, trabajosPendientes: f.trabajosPendientes };
  });

  expect(await f.ejecutar()).toEqual({ codigoSalida: 1 });
  expect(f.cargarDobleConexionTp4).toHaveBeenCalledOnce();
  expect(f.escucharPrivado).not.toHaveBeenCalled();
  expect(childProcess.spawn).toBe(spawnOriginal);
});

it('CA-75/CA-76: el drenaje incierto conserva el enlace sin delegar nuevas llamadas', async () => {
  const f = preparar();
  f.confirmarFinCasos.mockResolvedValueOnce('incierto');

  expect(await f.ejecutar()).toEqual({ codigoSalida: 1 });
  expect(childProcess.spawn).not.toBe(spawnOriginal);
  expect(() => childProcess.spawn('comando-simulado')).toThrow();
  expect(f.spawn).not.toHaveBeenCalled();
});
