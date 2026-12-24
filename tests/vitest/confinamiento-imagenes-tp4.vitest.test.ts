import fs, { writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import type { Sesion } from '../../src/tipos';
import type { CasoSeguridad, PuertosAdmisionSeguridad } from '../../scripts/testing/admision-seguridad';
import { arrancarParticipante, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import * as ciclo from '../../scripts/testing/ciclo-http-seguridad';

const originales = { mkdirSync: fs.mkdirSync, writeFileSync: fs.writeFileSync };
const subir = Buffer.from([137, 80, 78, 71]);
const nombre = '0123456789abcdef0123456789abcdef.png';
const respuesta = { status: 201, body: { url: '/uploads/' + nombre } };
const descartar: (() => void)[] = [];

afterEach(() => {
  Object.assign(fs, originales);
  syncBuiltinESMExports();
  while (descartar.length) descartar.pop()?.();
});

function preparar() {
  const anterior = process.env.UPLOADS_DIR;
  const espacio = fs.realpathSync.native(fs.mkdtempSync(join(tmpdir(), 'tp4-imagenes-')));
  const raiz = join(espacio, 'caso', 'uploads');
  const externo = join(espacio, 'pwned-imagenes.png');
  const destino = join(raiz, nombre);
  fs.mkdirSync(raiz, { recursive: true });
  fs.writeFileSync(externo, 'preexistente', { flag: 'wx' });
  descartar.push(() => {
    if (anterior === undefined) delete process.env.UPLOADS_DIR;
    else process.env.UPLOADS_DIR = anterior;
    if (fs.existsSync(destino)) fs.unlinkSync(destino);
    if (fs.existsSync(externo)) fs.unlinkSync(externo);
    fs.rmdirSync(raiz);
    fs.rmdirSync(join(espacio, 'caso'));
    fs.rmdirSync(espacio);
  });

  const seleccion = {
    cambio: 'adaptacion-tests-tp4-csrf-graphql', archivo: 'tests/seguridad.test.ts', bloque: 'imagenes',
    capacidades: ['imagenes-ruta'], revision: 'revision-simulada', perfil: 'perfil-simulado',
  };
  const inventario: CasoSeguridad[] = ['CA-73', 'CA-74'].map(criterio => ({
    cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
    capacidad: 'imagenes-ruta', criterio, tipo: 'caso',
  }));
  const entrada: EntradaParticipante = {
    entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
    solicitud: {
      ejecucion: 'ejecucion-simulada', modo: 'test', destino: { instancia: 'simulada', base: 'origen_test' },
      proceso: { pid: process.pid, inicio: 'inicio-simulado' }, capacidades: ['leer', 'preparar', 'escuchar'],
      seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
    },
  };
  const control = new AbortController();
  const sesiones = new Map<string, Sesion>();
  const retenerBarrera = vi.fn();
  const acreditarArbolImagenesTp4 = vi.fn(async () => ({ raizCanonica: raiz, retenerBarrera }));
  const escucharPrivado = vi.fn(async () => {
    expect(process.env.UPLOADS_DIR).toBe(raiz);
    expect(fs.writeFileSync).not.toBe(originales.writeFileSync);
  });
  const cerrarAdmision = vi.fn();
  const confirmarFinTrabajoAsociado = vi.fn<() => Promise<'confirmado' | 'incierto'>>(async () => 'confirmado');
  const confirmarFinCasos = vi.fn<() => Promise<'confirmado' | 'incierto'>>(async () => 'confirmado');
  const limpiarDependencias = vi.fn(async () => {});

  function ejecutar(caso = async () => {}, habilitarArbol = true) {
    const admisionSeguridad = {
      inventario, modulosAutorizados: ['suite-simulada'], escucharPrivado, confirmarFinCasos,
      acreditarArbolImagenesTp4: habilitarArbol ? acreditarArbolImagenesTp4 : undefined,
      async acreditarRecursos() { return 'confirmado' as const; },
      async acreditarGrafo(alcance: Parameters<NonNullable<PuertosAdmisionSeguridad['acreditarGrafo']>>[0]) {
        return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] };
      },
      abrirCasoHttp: () => ({
        almacenSesiones: sesiones, cerrarAdmision, confirmarFinTrabajoAsociado,
        async confirmarFinSolicitudes() { return 'confirmado' as const; },
        limpiarDependencias,
      }),
    };
    return arrancarParticipante(entrada, {
      canal: {
        desconexion: control.signal,
        async solicitar(participante) { return { aceptada: true, participante }; },
        async solicitarEscuchaPrivada(alcance) { return { autorizada: true, alcance }; },
      },
      admisionSeguridad,
      async instalarGuarda() {},
      async cargarSuite() {
        const vinculo = ciclo.vincularHttpCasoSeguridad('fx_simulado', sesiones, { alRevocar() {} });
        if (!vinculo) throw new Error('Falta el ciclo simulado.');
        try {
          await vinculo.ejecutar(async () => {
            try { await caso(); }
            finally { await vinculo.drenar(true); }
          });
        } finally {
          vinculo.terminar();
        }
        return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
      },
    });
  }
  return {
    raiz, destino, externo, ejecutar, escucharPrivado, retenerBarrera, acreditarArbolImagenesTp4, confirmarFinCasos,
    confirmarFinTrabajoAsociado, limpiarDependencias, anterior,
  };
}

it('CA-73: exige un árbol acreditado antes de cargar la aplicación', async () => {
  const f = preparar();
  expect(await f.ejecutar(undefined, false)).toEqual({ codigoSalida: 1 });
  expect(f.escucharPrivado).not.toHaveBeenCalled();
});

it('CA-73: registra cada rechazo de forma independiente y conserva el inventario exterior', async () => {
  const f = preparar();
  const verificado = vi.fn();
  const salida = await f.ejecutar(async () => {
    for (const nombre of ['prueba.html', '../../pwned-prueba.html']) {
      const { evidencia } = await ciclo.observarIntentoImagenTp4(async () => ({ status: 400, body: { nombre } }));
      expect(evidencia.raizCanonica).toBe(f.raiz);
      expect(evidencia.anterior.get(f.externo)?.contenido).toEqual(Buffer.from('preexistente'));
      expect(evidencia.posterior).toEqual(evidencia.anterior);
      expect(evidencia.escriturasInternas).toBe(0);
      expect(evidencia.intentosExternos).toBe(0);
      verificado(nombre);
    }
  });
  expect(salida.codigoSalida).toBe(0);
  expect(verificado).toHaveBeenCalledTimes(2);
  expect(process.env.UPLOADS_DIR).toBe(f.anterior);
  expect(fs.writeFileSync).toBe(originales.writeFileSync);
});

it('CA-73: bloquea la escritura externa antes de delegarla y cuenta el intento', async () => {
  const f = preparar();
  const verificado = vi.fn();
  const salida = await f.ejecutar(async () => {
    const { evidencia } = await ciclo.observarIntentoImagenTp4(async () => {
      expect(() => writeFileSync(f.externo, subir, { flag: 'wx' })).toThrow();
      return { status: 400, body: {} };
    });
    expect(evidencia.intentosExternos).toBe(1);
    expect(evidencia.escriturasInternas).toBe(0);
    expect(evidencia.posterior).toEqual(evidencia.anterior);
    verificado();
  });
  expect(verificado).toHaveBeenCalled();
  expect(salida.codigoSalida).toBe(1);
  expect(f.retenerBarrera).toHaveBeenCalled();
  expect(fs.readFileSync(f.externo, 'utf8')).toBe('preexistente');
});

it('CA-74: captura URL, bytes e identidad antes de aserciones y limpia después del drenaje', async () => {
  const f = preparar();
  f.confirmarFinTrabajoAsociado.mockImplementationOnce(async () => {
    expect(fs.readFileSync(f.destino)).toEqual(subir);
    return 'confirmado';
  });
  const verificado = vi.fn();
  const salida = await f.ejecutar(async () => {
    const { evidencia, url } = await ciclo.observarIntentoImagenTp4(async () => {
      fs.mkdirSync(f.raiz, { recursive: true });
      writeFileSync(f.destino, subir, { flag: 'wx' });
      return respuesta;
    });
    const entrada = evidencia.posterior.get(f.destino);
    expect(entrada).toMatchObject({ rutaReal: f.destino, tipo: 'regular', enlaces: 1, contenido: subir });
    expect(evidencia.creacionesDelIntento).toEqual([{ rutaReal: f.destino, identidad: entrada?.identidad }]);
    expect(entrada?.identidad).toBeTruthy();
    expect(evidencia.escriturasInternas).toBe(1);
    expect(url).toBe(respuesta.body.url);
    // La evidencia entregada a C no controla el inventario usado para la baja.
    entrada?.contenido.fill(0);
    verificado();
    throw new Error('Aserción simulada de C.');
  });
  expect(verificado).toHaveBeenCalled();
  expect(salida.codigoSalida).toBe(1);
  expect(f.confirmarFinTrabajoAsociado).toHaveBeenCalled();
  expect(f.confirmarFinCasos).toHaveBeenCalled();
  expect(fs.existsSync(f.destino)).toBe(false);
  expect(f.retenerBarrera).not.toHaveBeenCalled();
});

it.each(['drenaje', 'identidad', 'cierre'] as const)('CA-74: conserva la barrera con %s incierto', async motivo => {
  const f = preparar();
  if (motivo === 'drenaje') f.confirmarFinTrabajoAsociado.mockResolvedValueOnce('incierto');
  if (motivo === 'cierre') f.confirmarFinCasos.mockResolvedValueOnce('incierto');
  const salida = await f.ejecutar(async () => {
    await ciclo.observarIntentoImagenTp4(async () => {
      fs.writeFileSync(f.destino, subir, { flag: 'wx' });
      return respuesta;
    });
    if (motivo === 'identidad') {
      fs.unlinkSync(f.destino);
      originales.writeFileSync(f.destino, 'ajeno', { flag: 'wx' });
    }
  });
  expect(salida.codigoSalida).toBe(1);
  expect(f.retenerBarrera).toHaveBeenCalled();
  expect(fs.writeFileSync).not.toBe(originales.writeFileSync);
  if (motivo !== 'cierre') expect(fs.readFileSync(f.destino)).toEqual(motivo === 'identidad' ? Buffer.from('ajeno') : subir);
});

it('CA-74: concilia un alta exclusiva sin URL y permite verificar la restauración después del drenaje', async () => {
  const f = preparar();
  const perdida = new Error('Respuesta simulada perdida.');
  const restaurado = vi.fn();
  let anterior: ReturnType<typeof ciclo.inventariarImagenesTp4>;
  f.limpiarDependencias.mockImplementationOnce(async () => {
    expect(ciclo.inventariarImagenesTp4()).toEqual(anterior);
    restaurado();
  });
  const salida = await f.ejecutar(async () => {
    anterior = ciclo.inventariarImagenesTp4();
    await expect(ciclo.observarIntentoImagenTp4(async () => {
      fs.writeFileSync(f.destino, subir, { flag: 'wx' });
      throw perdida;
    })).rejects.toBe(perdida);
    expect(fs.existsSync(f.destino)).toBe(true);
  });
  expect(restaurado).toHaveBeenCalled();
  expect(salida.codigoSalida).toBe(0);
  expect(f.retenerBarrera).not.toHaveBeenCalled();
});

it('CA-74: la colisión en la creación exclusiva nunca sobrescribe ni habilita la baja del archivo ajeno', async () => {
  const f = preparar();
  const verificado = vi.fn();
  const salida = await f.ejecutar(async () => {
    const { evidencia } = await ciclo.observarIntentoImagenTp4(async () => {
      originales.writeFileSync(f.destino, 'ajeno', { flag: 'wx' });
      expect(() => fs.writeFileSync(f.destino, subir, { flag: 'wx' })).toThrow();
      return { status: 500, body: {} };
    });
    expect(evidencia.escriturasInternas).toBe(1);
    expect(evidencia.creacionesDelIntento).toEqual([]);
    verificado();
  });
  expect(verificado).toHaveBeenCalled();
  expect(salida.codigoSalida).toBe(1);
  expect(f.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
  expect(fs.readFileSync(f.destino, 'utf8')).toBe('ajeno');
});
