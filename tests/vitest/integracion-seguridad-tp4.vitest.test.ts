import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { relative, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { copiarInventarioAutorizado, inventarioSeguridadDocker } from '../../scripts/testing/admision-seguridad';
import type { EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import { ejecutarHijoPiloto } from '../../scripts/testing/control-piloto-docker';
import { ejecutarEntradaPilotoDocker } from '../../scripts/testing/entrada-piloto-docker';
import { credencialesGraphqlTp4, observarHttpTp4 } from '../../scripts/testing/http-seguridad-tp4';
import * as admisionSeguridad from '../../scripts/testing/admision-seguridad';
import { ejecutarParticipanteSeguridadTp4 } from '../../scripts/testing/participante-seguridad-tp4';
import { archivoFalla30, bloqueFalla30 } from '../../scripts/testing/registro-falla-30';
import { archivoCa31, bloqueCa31, cambioCa31, registroSeguridadCa31, registroSeguridadTp4 } from '../../scripts/testing/registro-seguridad-tp4';
import { ejecutarRunnerSeguridad } from '../../scripts/testing/runner-seguridad';
import { anotarFalloReservaTp4, conCasoDiagnosticoTp4, conCausaRetencionTp4, conVarianteDiagnosticoTp4, vigenciaHttpReservada }
  from '../../src/testing/vigencia-http-reservada';

// Las simulaciones conservan las fuentes exactas de la revisión histórica.
const revisionAcreditada = 'fbd9022d249ee0526914eb4aaf28bb7cc4324097';
const fixture = JSON.parse(gunzipSync(readFileSync(
  resolve(process.cwd(), 'tests/vitest/fixtures/ca31-fuentes-fbd9022.json.gz')
)).toString('utf8')) as {
  revision: string;
  fuentes: Record<string, string>;
};

if (fixture.revision !== revisionAcreditada) {
  throw new Error('Revisión histórica de CA-31 inválida.');
}

const fuentesAcreditadas = new Map(Object.entries(fixture.fuentes));
let leerFuentesAcreditadas = false;

function rutaEnRevisionAcreditada(ruta: string) {
  return fuentesAcreditadas.has(relative(process.cwd(), ruta).split(String.fromCharCode(92)).join('/'));
}

function leerFuenteAcreditada(ruta: string) {
  const fuente = fuentesAcreditadas.get(ruta);
  if (fuente === undefined) throw new Error('Fuente histórica ausente: ' + ruta);
  return fuente;
}

const precarga = vi.hoisted(() => ({ spawn: vi.fn(), archivos: vi.fn() }));
vi.mock('../../scripts/testing/precarga-conexion-tp4', () => ({ precargarSpawnConexionTp4: precarga.spawn }));
vi.mock('../../scripts/testing/confinamiento-imagenes-tp4', () => ({ precargarArchivosTp4: precarga.archivos }));
vi.mock('node:fs/promises', async importar => {
  const fs = await importar<typeof import('node:fs/promises')>();
  return {
    ...fs,
    realpath: (ruta: string) => leerFuentesAcreditadas && rutaEnRevisionAcreditada(ruta) ? Promise.resolve(ruta) : fs.realpath(ruta),
    readFile: (ruta: string, encoding: BufferEncoding) => {
      if (ruta === '/proc/777/stat') return Promise.resolve(`777 (node) S ${'0 '.repeat(18)}9876 0`);
      if (leerFuentesAcreditadas && rutaEnRevisionAcreditada(ruta)) {
        return Promise.resolve(leerFuenteAcreditada(relative(process.cwd(), ruta).replaceAll('\\', '/')));
      }
      return fs.readFile(ruta, encoding);
    },
  };
});

const cambio = 'adaptacion-tests-tp4-csrf-graphql';
const comunes = { cambio, revision: '1'.repeat(40), perfil: 'perfil-acreditado' };
const selecciones = [
  ['sesion', 'Seguridad · Token CSRF GraphQL reservado', ['CA-66', 'CA-67', 'CA-70', 'CA-71']],
  ['imagenes-ruta', 'Seguridad · Validación de entrada', ['CA-73', 'CA-74']],
  ['administracion', 'Seguridad · Inyección de comandos', ['CA-75', 'CA-76']],
  ['sesion-cookies', 'Seguridad · Cookies mal codificadas', ['CA-1', 'CA-2', 'CA-3']],
] as const;

function seleccionDe([capacidad, bloque]: readonly [string, string, readonly string[]]) {
  const archivo = capacidad === 'sesion-cookies' ? 'tests/seguridad-sesion-cookies.test.ts' : 'tests/seguridad.test.ts';
  return { ...comunes, capacidades: [capacidad], bloque, archivo };
}

function simularParticipante(seleccion: ReturnType<typeof seleccionDe>, alteracion = '') {
  const traza: string[] = [];
  const registro = (registroSeguridadCa31(seleccion) ?? registroSeguridadTp4(seleccion))!;
  const entrada: EntradaParticipante = {
    entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
    solicitud: { proceso: { pid: process.pid, inicio: '123' }, destino: { instancia: 'simulada', base: 'origen_test' },
      ejecucion: 'simulada', modo: 'test', seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
      capacidades: seleccion.capacidades[0] === 'sesion-cookies' ? ['escuchar'] : ['leer', 'preparar', 'escuchar'] },
  };
  const desconexion = new AbortController().signal;
  const pool = { end: vi.fn(async () => { traza.push('cerrar pool'); }) } as unknown as
    Awaited<ReturnType<NonNullable<Parameters<typeof ejecutarParticipanteSeguridadTp4>[4]>['cargarPoolApp']>>;
  const referido = {
    alcance: undefined as Parameters<ReturnType<typeof import('../../tests/registro-tp4-reservado').prepararRegistroTp4Reservado>['confirmarFinCasosAdmin']>[0] | undefined,
    accesos: false,
  };
  const base = {
    contexto: { ejecucion: 'simulada', participante: String(process.pid), destino: entrada.solicitud.destino,
      ruta: { host: 'simulado', puerto: 5432 }, usuario: 'origen_test_app', capacidades: [] },
    acreditarParticipante: vi.fn(async () => true),
    adquirir: vi.fn(async () => { throw new Error('Conexión prohibida en la prueba aislada.'); }),
    puertos: { sesion: { perdida: desconexion, invalidar: vi.fn(), comprobar: vi.fn(async () => 'vigente' as const) },
      retenerBarrera: vi.fn(), diagnosticar: vi.fn() },
  };
  const restaurarPrecarga = vi.fn((fin: 'confirmado' | 'incierto') => { traza.push('cerrar precarga'); return fin; });
  precarga.spawn.mockImplementationOnce(async (_, __, cargar) => { await cargar(); return restaurarPrecarga; });
  precarga.archivos.mockReturnValueOnce({ cerrar: restaurarPrecarga });
  const resultado = () => ejecutarParticipanteSeguridadTp4(entrada, {
    desconexion,
    async solicitar(participante) { traza.push('IPC admisión'); return { aceptada: true, participante }; },
    async solicitarEscuchaPrivada(alcance) { traza.push('IPC escucha'); return { autorizada: true, alcance }; },
  }, base, {
    async acreditarRecursos() { traza.push('recursos'); return 'confirmado'; },
    async acreditarArbolImagenesTp4() { traza.push('árbol'); return { raizCanonica: 'simulada', retenerBarrera: vi.fn() }; },
  }, {
    async leer(ruta) {
      if (ruta === seleccion.archivo) traza.push('grafo');
      const usaRevisionHistorica = seleccion.cambio === cambioCa31 && alteracion !== 'huellas-pendientes';
      const fuente = usaRevisionHistorica ? leerFuenteAcreditada(ruta) : await readFile(ruta, 'utf8');
      return ruta === seleccion.archivo && alteracion === 'grafo' ? fuente + '\n// cambio' : fuente;
    },
    precargado: ruta => ruta === 'src/app.ts' && alteracion === 'precarga',
    async cargarProveedor() {
      return { instalarProveedorReservado: () => { traza.push('guarda'); }, crearPoolReservado: () => pool,
        fijarProveedorReservado: vi.fn(), obtenerAccesoFixtureUsuario: vi.fn() };
    },
    async cargarRegistro() {
      traza.push('registro');
      return {
        tomarRegistroTp4Reservado: vi.fn(),
        registroNodeTp4Reservado: () => alteracion === 'inventario'
          ? Object.assign({}, registro, { casos: registro.casos.slice(1) }) : registro,
        prepararRegistroTp4Reservado: () => ({
          abrirCasoHttp: vi.fn(() => { throw new Error('HTTP real prohibido.'); }),
          async cargarDobleConexionTp4() { traza.push('doble C'); return { spawn: vi.fn(), trabajosPendientes: () => [] }; },
          async confirmarFinCasosAdmin(alcance) {
            traza.push('fin C');
            return alcance === referido.alcance && alteracion !== 'cierre' ? 'confirmado' : 'incierto';
          },
          async conRegistro(alcance, _, __, accesos, cargarSuite) {
            referido.alcance = alcance;
            referido.accesos = !!accesos;
            return cargarSuite();
          },
        }),
      };
    },
    async cargarApollo() { return { executeHTTPGraphQLRequest: vi.fn() }; },
    async cargarPoolApp() { return pool; },
    async cargarAplicacion() { traza.push('app doble'); return { app: vi.fn(), sesiones: new Map() }; },
    crearServidor: vi.fn(() => { throw new Error('Socket prohibido en la prueba aislada.'); }),
    async ejecutarRegistro(raiz, archivo) {
      traza.push('Node doble');
      const file = resolve(raiz, archivo);
      const suite = { file, name: registro.bloque, nesting: 0, suite: true, testNumber: 1 };
      return [{ ...suite, type: 'test:start' }, ...registro.casos.flatMap(({ titulo, numero }) => {
        const caso = { file, name: titulo, nesting: 1, testNumber: numero };
        return [{ ...caso, type: 'test:start' as const }, { ...caso, type: 'test:pass' as const }];
      }), { ...suite, type: 'test:pass' }];
    },
  });
  return { resultado, traza, base, referido };
}

const seleccionCa31 = { ...comunes, cambio: cambioCa31, archivo: archivoCa31, bloque: bloqueCa31,
  capacidades: ['imagenes-ruta'] };

describe('Integración reservada CA-31', () => {
  it('CA-27: la entrada exige la constancia propia de CA-31 antes de consultar la autoridad', async () => {
    const autorizarDaemon = vi.fn(async () => false);
    const conectarProyecto = vi.fn();
    const rutas = { checkout: process.cwd(), directorioProyecto: 'simulado', directorioRegistro: 'simulado',
      contexto: 'simulado', daemonId: 'simulado' };
    const vigenteHasta = new Date(Date.now() + 60_000).toISOString();
    const ejecutar = (seleccion: typeof seleccionCa31) => ejecutarEntradaPilotoDocker(rutas,
      { autorizarDaemon, conectarProyecto }, '--seguridad-ca31', { seleccion, vigenteHasta });
    await expect(ejecutar(seleccionDe(selecciones[1]))).rejects.toThrow('La constancia no corresponde');
    expect(autorizarDaemon).not.toHaveBeenCalled();
    await expect(ejecutar(seleccionCa31)).rejects.toThrow('Falta acreditar el grafo de CA-31');
    expect(autorizarDaemon).not.toHaveBeenCalled();
    leerFuentesAcreditadas = true;
    try {
      await expect(ejecutar(seleccionCa31)).rejects.toThrow('Falta acreditar la autoridad Docker');
      expect(autorizarDaemon).toHaveBeenCalledOnce();
    } finally {
      leerFuentesAcreditadas = false;
    }
    expect(conectarProyecto).not.toHaveBeenCalled();
  });

  it('CA-27: coteja el registro del consumidor con el inventario exclusivo de CA-31', async () => {
    const { registroNodeTp4Reservado } = await import('../registro-tp4-reservado');
    expect(registroNodeTp4Reservado(seleccionCa31)).toEqual(registroSeguridadCa31(seleccionCa31));
  });

  it('CA-27: el punto de entrada del hijo de CA-31 no precarga el catálogo ni la migración funcional', () => {
    const hijo = spawnSync(process.execPath, ['--import', 'tsx', '--eval', `
      const assert = require('node:assert/strict');
      require('./scripts/testing/control-piloto-docker.ts');
      for (const archivo of ['./src/catalogo.ts', './tests/adopcion-reserva-migracion-funcional-tp4.ts']) {
        assert.equal(Object.hasOwn(require.cache, require.resolve(archivo)), false, 'Precarga de ' + archivo);
      }
    `], { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test' }, timeout: 8000 });
    expect(hijo.error).toBeUndefined();
    expect(hijo.status, hijo.stderr).toBe(0);
  }, 10_000);

  it('CA-27: Node registra un describe y un caso directo del archivo físico de CA-31', () => {
    const hijo = spawnSync(process.execPath, ['--import', 'tsx', '--eval', `
      const assert = require('node:assert/strict');
      const { archivoCa31, registroSeguridadCa31 } = require('./scripts/testing/registro-seguridad-tp4.ts');
      const { ejecutarRegistroNode } = require('./scripts/testing/ejecutar-registro-node.ts');
      const { observarRegistroSeguridad } = require('./scripts/testing/registro-seguridad-node.ts');
      const { conRegistroCa31 } = require('./tests/imagenes-csrf-ca31.ts');
      const { vigenciaHttpReservada } = require('./src/testing/vigencia-http-reservada.ts');
      const seleccionCalificada = ${JSON.stringify(seleccionCa31)};
      const registro = registroSeguridadCa31(seleccionCalificada);
      const inventario = registro.casos.map(({ caso }) => caso);
      const signal = new AbortController().signal;
      const raiz = process.cwd();
      let llamadas = 0;
      process.exitCode = 1;
      vigenciaHttpReservada.run(signal, () => conRegistroCa31({ participante: { seleccionCalificada }, inventario }, {
        async conImagenesCa31({ nombre }) {
          assert.equal(nombre, 'ca31.png');
          llamadas++;
          throw new Error('Fin del cotejo aislado antes del transporte.');
        },
      }, () => ejecutarRegistroNode(raiz, archivoCa31, signal))).then(eventos => {
        assert.deepEqual(observarRegistroSeguridad(raiz, registro, eventos), [
          { caso: inventario[0], resultado: 'fallido' },
        ]);
        assert.equal(llamadas, 1);
        process.exitCode = 0;
      }).catch(error => { console.error(error); process.exitCode = 1; });
    `], { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test' }, timeout: 8000 });
    expect(hijo.error).toBeUndefined();
    expect(hijo.status, hijo.stderr).toBe(0);
  }, 10_000);

  it('CA-27: el participante despacha CA-31 por selección calificada y observa solo su caso', async () => {
    const f = simularParticipante(seleccionCa31);
    expect(await f.resultado()).toMatchObject({ codigoSalida: 0, resultados: [
      { caso: { cambio: cambioCa31, criterio: 'CA-31' }, resultado: 'aprobado' },
    ] });
    expect(f.traza).toContain('Node doble');
    expect(f.referido.accesos).toBe(false);
    expect(f.base.adquirir).not.toHaveBeenCalled();
  });

  it('CA-31: rechaza las fuentes de esta revisión antes de la guarda mientras falta su acreditación', async () => {
    const f = simularParticipante(seleccionCa31, 'huellas-pendientes');
    expect(await f.resultado()).toEqual({ codigoSalida: 1 });
    expect(f.traza).not.toContain('guarda');
    expect(f.traza).not.toContain('IPC escucha');
    expect(f.base.adquirir).not.toHaveBeenCalled();
  });

  it('CA-27: rechaza una modificación de la suite antes de instalar la guarda', async () => {
    const f = simularParticipante(seleccionCa31, 'grafo');
    expect(await f.resultado()).toEqual({ codigoSalida: 1 });
    expect(f.traza).toEqual(['IPC admisión', 'grafo']);
  });

  it('CA-30: conserva la barrera cuando CA-31 no confirma su cierre', async () => {
    const f = simularParticipante(seleccionCa31, 'cierre');
    expect(await f.resultado()).toMatchObject({ codigoSalida: 1 });
    expect(f.traza).toContain('fin C');
    expect(f.base.puertos.retenerBarrera).toHaveBeenCalledWith('cierre');
  });

  it('CA-28/CA-29/CA-30: vincula la composición de CA-31 al registro y exige que termine el caso', async () => {
    const { prepararRegistroTp4Reservado } = await import('../registro-tp4-reservado');
    const { exigirRegistroCa31 } = await import('../imagenes-csrf-ca31');
    const registro = prepararRegistroTp4Reservado();
    const vigencia = new AbortController().signal;
    const alcance = {
      participante: { modo: 'test' as const, seleccionCalificada: seleccionCa31, seleccion: [archivoCa31],
        ejecucion: 'simulada', proceso: { pid: process.pid, inicio: '123' },
        destino: { instancia: 'simulada', base: 'origen_test' }, capacidades: ['leer', 'preparar', 'escuchar'] as const },
      inventario: registroSeguridadCa31(seleccionCa31)!.casos.map(({ caso }) => caso),
    };
    const escuchar = vi.fn();
    await vigenciaHttpReservada.run(vigencia, () => registro.conRegistro(alcance, {
      almacenSesiones: new Map(), escuchar, atender: vi.fn(),
    }, { retenerBarrera: vi.fn(), sesion: { perdida: vigencia, invalidar: vi.fn(), comprobar: vi.fn() } },
    undefined, async () => {
      const activo = exigirRegistroCa31();
      expect(activo.registro).toEqual(registroSeguridadCa31(seleccionCa31));
      expect(activo.composicion.conImagenesCa31).toBeTypeOf('function');
    }));
    expect(exigirRegistroCa31).toThrow('Falta el registro reservado de CA-31');
    expect(await registro.confirmarFinCasosAdmin(alcance, vigencia)).toBe('incierto');
    expect(escuchar).not.toHaveBeenCalled();
  });
});

describe('Integración reservada TP4', () => {
  it('CA-20/CA-66: el POST de la sesión vigente registra trabajo en el Apollo de la app', () => {
    // Vitest no reproduce por sí mismo la resolución ESM/CommonJS del participante.
    const hijo = spawnSync(process.execPath, ['--import', 'tsx', '--eval', `
      const assert = require('node:assert/strict');
      const { createServer } = require('node:http');
      const { Pool, Client } = require('pg');
      for (const Tipo of [Pool, Client]) {
        Tipo.prototype.query = Tipo.prototype.connect = () => assert.fail('SQL prohibido en CA-66');
      }
      const request = require('supertest');
      const { observarHttpTp4 } = require('./scripts/testing/http-seguridad-tp4.ts');
      const { cargarPrototipoApolloTp4 } = require('./scripts/testing/participante-seguridad-tp4.ts');
      const { crearEscuchaHttpSeguridad } = require('./scripts/testing/transporte-http-seguridad.ts');
      const { obtenerCsrfToken, tokenCsrf } = require('./tests/transporte-csrf-tp4.ts');

      async function comprobar() {
        const causas = [];
        const trabajos = [];
        const vigencia = new AbortController();
        const http = observarHttpTp4('sesion', vigencia.signal, causa => causas.push(causa));
        const restaurar = http.observarApollo(await cargarPrototipoApolloTp4());
        const { default: { default: app } } = await import('./src/app.ts');
        const { sesiones } = require('./src/middleware/sesion.ts');
        const creadaEn = Date.now();
        const sesion = { usuario: { id: -1, username: 'sintetica', rol: 'barista', nombre: null },
          csrfToken: 'token-sintetico', creadaEn, expiraEn: creadaEn + 60_000 };
        sesiones.set('sintetica', sesion);
        const escuchar = crearEscuchaHttpSeguridad(createServer, () => vigencia.abort());
        const listener = await escuchar({ host: '127.0.0.1', puerto: 0 },
          peticion => http.atender(peticion, app, trabajo => trabajos.push(trabajo),
            { query: obtenerCsrfToken, operationName: 'ObtenerCsrfToken' }));
        try {
          const origen = listener.origen.origin;
          assert.equal(await tokenCsrf(request(origen), 'sid=sintetica', origen), sesion.csrfToken);
          assert.equal(trabajos.length, 1);
          const fin = await Promise.allSettled(trabajos);
          assert.deepEqual(causas, [], 'El POST respondió con el token pero el observador retuvo la petición');
          assert.deepEqual(fin, [{ status: 'fulfilled', value: undefined }]);
        } finally {
          assert.equal(await listener.cerrar(), 'confirmado');
          assert.equal(restaurar(), true);
          await app.detenerApollo();
        }
      }
      comprobar().catch(error => { console.error(error); process.exitCode = 1; });
    `], { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test' }, timeout: 6000 });
    expect(hijo.error).toBeUndefined();
    expect(hijo.status, hijo.stderr).toBe(0);
  }, 8000);

  it.each(selecciones)('CA-18: IPC reconoce el inventario exacto de %s', (capacidad, bloque, criterios) => {
    const archivo = capacidad === 'sesion-cookies' ? 'tests/seguridad-sesion-cookies.test.ts' : 'tests/seguridad.test.ts';
    const seleccion = { ...comunes, archivo, bloque, capacidades: [capacidad] };
    expect(inventarioSeguridadDocker(seleccion)).toEqual(criterios.map(criterio => ({
      cambio, archivo, bloque, capacidad, criterio, tipo: 'caso',
    })));
    expect(inventarioSeguridadDocker({ ...seleccion, bloque: 'bloque ajeno' })).toBeUndefined();
    expect(inventarioSeguridadDocker({ ...seleccion, capacidades: [capacidad, capacidad] })).toBeUndefined();
  });

  it('CA-18: títulos, jerarquía y orden coinciden con el registro vigente entregado por C', async () => {
    const { registroNodeTp4Reservado } = await import('../registro-tp4-reservado');
    for (const datos of selecciones) {
      const seleccion = seleccionDe(datos);
      expect(registroNodeTp4Reservado(seleccion)).toEqual(registroSeguridadTp4(seleccion));
    }
  });

  it('CA-18/CA-69: CA-69 de imágenes no se puede acreditar mediante el inventario de logout', () => {
    const [capacidad, bloque, criterios] = selecciones[0];
    const archivo = 'tests/seguridad.test.ts';
    const seleccion = { ...comunes, bloque, archivo, capacidades: [capacidad] };
    const casos = [...criterios, 'CA-69'].map(criterio => ({ cambio, archivo, bloque, capacidad, criterio, tipo: 'caso' as const }));
    expect(copiarInventarioAutorizado(seleccion, casos)).toBeUndefined();
  });

  it('CA-16/CA-23: la constancia operativa de TP4 autoriza solo el archivo, bloque y capacidad propios', () => {
    expect(admisionSeguridad).toHaveProperty('leerConstanciaSeguridadTp4');
    const leer = Reflect.get(admisionSeguridad, 'leerConstanciaSeguridadTp4') as
      (seleccion: unknown, vigencia: unknown) => unknown;
    const vigencia = '2099-01-01';
    const seleccion = seleccionDe(selecciones[3]);
    expect(leer(seleccion, vigencia)).toEqual({ seleccion, vigenteHasta: vigencia });
    expect(leer({ ...seleccion, capacidades: ['sesion'] }, vigencia)).toBeUndefined();
    expect(leer({ ...seleccion, bloque: selecciones[0][1] }, vigencia)).toBeUndefined();
    expect(leer(seleccion, '2000-01-01')).toBeUndefined();
  });

  it.each(selecciones)('CA-15/CA-18/CA-23: acredita y despacha %s con sus recursos', async (...datos) => {
    precarga.spawn.mockReset();
    precarga.archivos.mockReset();
    const seleccion = seleccionDe(datos);
    const f = simularParticipante(seleccion);
    const salida = await f.resultado();
    expect(salida.codigoSalida).toBe(0);
    expect(salida.resultados?.map(({ caso }) => caso.criterio)).toEqual(datos[2]);
    expect(f.traza.slice(0, 5)).toEqual(['IPC admisión', 'grafo', 'guarda', 'recursos', 'registro']);
    expect(f.traza.indexOf('IPC escucha')).toBeLessThan(f.traza.indexOf('app doble'));
    expect(f.referido.accesos).toBe(datos[0] === 'sesion');
    if (datos[0] === 'administracion' || datos[0] === 'imagenes-ruta') {
      expect(f.traza.indexOf(datos[0] === 'administracion' ? 'doble C' : 'árbol')).toBeLessThan(f.traza.indexOf('app doble'));
      expect(f.traza.indexOf('fin C')).toBeLessThan(f.traza.indexOf('cerrar precarga'));
    }
    expect(f.base.adquirir).not.toHaveBeenCalled();
  });

  it.each(['grafo', 'precarga', 'inventario'])('CA-16/CA-18: rechaza %s antes de la escucha y de la suite', async alteracion => {
    const f = simularParticipante(seleccionDe(selecciones[0]), alteracion);
    await expect(f.resultado()).resolves.toEqual({ codigoSalida: 1 });
    expect(f.traza).not.toContain('IPC escucha');
    expect(f.traza).not.toContain('Node doble');
  });

  it('CA-20/CA-24: el cierre incierto de C retiene la selección de imágenes', async () => {
    precarga.archivos.mockReset();
    const f = simularParticipante(seleccionDe(selecciones[1]), 'cierre');
    expect((await f.resultado()).codigoSalida).toBe(1);
    expect(f.base.puertos.retenerBarrera).toHaveBeenCalledWith('cierre');
  });

  it.each([true, false])('CA-16/CA-24: IPC requiere el inventario completo antes de confirmar cierre (%s)', async completo => {
    const seleccion = seleccionDe(selecciones[0]);
    const esperado = inventarioSeguridadDocker(seleccion)!;
    const planAutorizado = { destino: { instancia: 'simulada', base: 'origen_test' }, ejecucion: 'simulada', modo: 'test',
      seleccion: [seleccion.archivo], capacidades: ['leer', 'preparar', 'escuchar'], seleccionCalificada: seleccion } as const;
    const solicitud = { ...planAutorizado, proceso: { pid: 777, inicio: '9876' } };
    const ipc = Object.assign(new EventEmitter(), {
      pid: 777, env: { NODE_ENV: 'test', DB_NAME: 'origen_test', DB_PASSWORD: 'simulada' },
      send: vi.fn((mensaje: { id: number; proposito: string }, confirmar: (error: Error | null) => void) => {
        confirmar(null);
        queueMicrotask(() => ipc.emit('message', { id: mensaje.id, autorizado: true }));
      }),
    });
    const corrida = ejecutarHijoPiloto(ipc, {
      planAutorizado,
      async ejecutar(entrada, canal) {
        const inventario = completo ? esperado : esperado.slice(1);
        expect((await canal.solicitar(entrada.solicitud)).aceptada).toBe(true);
        const permiso = await canal.solicitarEscuchaPrivada?.({ participante: entrada.solicitud, inventario }, canal.desconexion);
        expect(permiso?.autorizada).toBe(completo);
        return { codigoSalida: 0, resultados: inventario.map(caso => ({ caso, resultado: 'aprobado' })) };
      },
    });
    ipc.emit('message', { tipo: 'ejecutar', solicitud, inventario: {
      destino: solicitud.destino, proyecto: solicitud.ejecucion, ruta: { host: 'db-test', puerto: 5432 },
    } });
    if (completo) await expect(corrida).resolves.toBeUndefined();
    else await expect(corrida).rejects.toThrow();
    expect(ipc.send.mock.calls.map(([mensaje]) => mensaje.proposito)).toEqual(completo
      ? ['acreditar', 'escuchar', 'completado'] : ['acreditar']);
  });

  it('CA-20/CA-21: un socket perdido no acredita el trabajo GraphQL ni habilita SQL tardío', async () => {
    const retener = vi.fn();
    const http = observarHttpTp4('sesion', new AbortController().signal, retener);
    const req = { method: 'POST', url: '/graphql', body: { operationName: 'ObtenerCsrfToken' } } as unknown as IncomingMessage;
    const res = new EventEmitter() as unknown as ServerResponse;
    const registrar = vi.fn((trabajo: Promise<unknown>) => { void trabajo.catch(() => {}); });
    const atencion = http.atender({ req, res }, () => {
      expect(http.permitePeticionSql()).toBe(false);
      res.emit('close');
    }, registrar);
    await expect(atencion).rejects.toThrow('fin del handler');
    expect(registrar).toHaveBeenCalledOnce();
    expect(retener).toHaveBeenCalledOnce();
  });

  it('CA-20: GraphQL espera a Apollo aunque ya haya salido la respuesta HTTP', async () => {
    const retener = vi.fn();
    const http = observarHttpTp4('sesion-cookies', new AbortController().signal, retener);
    let terminar!: () => void;
    const resolver = vi.fn(() => new Promise<void>(resolve => { terminar = resolve; }));
    const apollo = { executeHTTPGraphQLRequest: resolver } as unknown as Parameters<typeof http.observarApollo>[0];
    const restaurar = http.observarApollo(apollo);
    const req = { method: 'POST', url: '/graphql' } as unknown as IncomingMessage;
    const res = new EventEmitter() as unknown as ServerResponse;
    const cuerpo = { query: 'query YoReservado { yo { usuario } }', operationName: 'YoReservado' };
    const fin = vi.fn();
    const atencion = http.atender({ req, res }, () => {
      req.url = '/';
      Reflect.apply(apollo.executeHTTPGraphQLRequest, apollo, [{ httpGraphQLRequest: { body: cuerpo } }]);
      res.emit('finish');
    }, vi.fn(), cuerpo).then(fin);
    await Promise.resolve();
    expect(fin).not.toHaveBeenCalled();
    expect(restaurar()).toBe(false);
    terminar();
    await atencion;
    expect(fin).toHaveBeenCalledOnce();
    expect(restaurar()).toBe(true);
    expect(retener).not.toHaveBeenCalled();
  });

  it('CA-20: admite SQL solo durante el login GraphQL exacto del plan', async () => {
    const retener = vi.fn();
    const http = observarHttpTp4('sesion', new AbortController().signal, retener);
    const cuerpo = credencialesGraphqlTp4('fixture', 'clave-simulada');
    const ejecutar = vi.fn(async () => { expect(http.permitePeticionSql()).toBe(true); });
    const apollo = { executeHTTPGraphQLRequest: ejecutar } as unknown as Parameters<typeof http.observarApollo>[0];
    const restaurar = http.observarApollo(apollo);
    const req = { method: 'POST', url: '/graphql', body: cuerpo } as unknown as IncomingMessage;
    const res = new EventEmitter() as unknown as ServerResponse;

    expect(http.permitePeticionSql()).toBe(false);
    await http.atender({ req, res }, () => {
      Reflect.apply(apollo.executeHTTPGraphQLRequest, apollo, [{ httpGraphQLRequest: { body: cuerpo } }]);
      res.emit('finish');
      expect(http.permitePeticionSql()).toBe(false);
    }, vi.fn(), cuerpo);
    expect(ejecutar).toHaveBeenCalledOnce();
    expect(retener).not.toHaveBeenCalled();
    expect(restaurar()).toBe(true);
  });

  it('CA-20: rechaza un cuerpo GraphQL ajeno al plan antes de ejecutar Apollo o admitir SQL', async () => {
    const retener = vi.fn();
    const http = observarHttpTp4('sesion', new AbortController().signal, retener);
    const cuerpo = credencialesGraphqlTp4('fixture', 'clave-simulada');
    const sustituido = credencialesGraphqlTp4('otra-fixture', 'clave-simulada');
    const ejecutar = vi.fn();
    const apollo = { executeHTTPGraphQLRequest: ejecutar } as unknown as Parameters<typeof http.observarApollo>[0];
    const restaurar = http.observarApollo(apollo);
    const req = { method: 'POST', url: '/graphql', body: sustituido } as unknown as IncomingMessage;
    const res = new EventEmitter() as unknown as ServerResponse;

    await expect(http.atender({ req, res }, () => {
      expect(http.permitePeticionSql()).toBe(false);
      expect(() => Reflect.apply(apollo.executeHTTPGraphQLRequest, apollo, [
        { httpGraphQLRequest: { body: sustituido } },
      ])).toThrow('difieren del plan HTTP');
      res.emit('close');
    }, trabajo => { void trabajo.catch(() => {}); }, cuerpo)).rejects.toThrow('fin del handler');
    expect(ejecutar).not.toHaveBeenCalled();
    expect(retener).toHaveBeenCalledOnce();
    expect(restaurar()).toBe(true);
  });

  it('CA-20: clasifica el cierre prematuro sin transmitir datos de la petición', async () => {
    const retener = vi.fn();
    const http = observarHttpTp4('sesion', new AbortController().signal, retener);
    const req = { method: 'POST', url: '/graphql', headers: { cookie: 'dato-privado' } } as unknown as IncomingMessage;
    const res = new EventEmitter() as unknown as ServerResponse;
    await expect(http.atender({ req, res }, () => { res.emit('close'); },
      trabajo => { void trabajo.catch(() => {}); })).rejects.toThrow();
    expect(retener).toHaveBeenCalledExactlyOnceWith({
      origen: 'observador-http', etapa: 'peticion', categoria: 'respuesta-incompleta',
    });
  });

  it('CA-20/CA-22/CA-26: el hijo conserva origen y variante y comunica el cierre posterior tras revocar', async () => {
    const seleccion = seleccionDe(selecciones[0]);
    const planAutorizado = { destino: { instancia: 'simulada', base: 'origen_test' }, ejecucion: 'simulada',
      modo: 'test', seleccion: [seleccion.archivo], capacidades: ['leer', 'preparar', 'escuchar'],
      seleccionCalificada: seleccion } as const;
    const solicitud = { ...planAutorizado, proceso: { pid: 777, inicio: '9876' } };
    const ipc = Object.assign(new EventEmitter(), {
      pid: 777, env: { NODE_ENV: 'test', DB_NAME: 'origen_test', DB_PASSWORD: 'simulada' },
      send: vi.fn((mensaje: { id: number; proposito: string }, confirmar: (error: Error | null) => void) => {
        confirmar(null);
        if (mensaje.proposito === 'acreditar') queueMicrotask(() => ipc.emit('message', { id: mensaje.id, autorizado: true }));
      }),
    });
    const inicial = { origen: 'consumidor', etapa: 'peticion', categoria: 'asercion' } as const;
    const drenaje = { origen: 'consumidor', etapa: 'drenaje', categoria: 'no-confirmado' } as const;
    const cierre = { origen: 'participante', etapa: 'cierre', categoria: 'no-confirmado' } as const;
    const corrida = ejecutarHijoPiloto(ipc, {
      planAutorizado,
      async ejecutar(entrada, canal, _inventario, { puertos }) {
        expect((await canal.solicitar(entrada.solicitud)).aceptada).toBe(true);
        conCasoDiagnosticoTp4('CA-67', () => conVarianteDiagnosticoTp4('destruida', () => {
          const clasificacion = { ...inicial, cabeceras: 'dato-privado' };
          anotarFalloReservaTp4(clasificacion);
          conCausaRetencionTp4(drenaje, () => puertos.retenerBarrera('limpieza-pendiente'));
          expect(canal.desconexion.aborted).toBe(true);
          conCausaRetencionTp4(cierre, () => puertos.retenerBarrera('cierre'));
        }));
        return { codigoSalida: 1 };
      },
    });
    ipc.emit('message', { tipo: 'ejecutar', solicitud, inventario: {
      destino: solicitud.destino, proyecto: solicitud.ejecucion, ruta: { host: 'db-test', puerto: 5432 },
    } });
    await expect(corrida).rejects.toThrow();
    const identidad = { criterio: 'CA-67', variante: 'destruida' };
    expect(ipc.send.mock.calls.map(([mensaje]) => mensaje)).toEqual([
      { id: 1, proposito: 'acreditar' },
      { id: 2, proposito: 'retener', motivo: 'limpieza-pendiente', diagnostico: {
        primeraRetencion: { ...drenaje, ...identidad }, falloInicial: { ...inicial, ...identidad }, posteriores: [],
      } },
      { id: 3, proposito: 'diagnostico-retencion', posteriores: [{ ...cierre, ...identidad }] },
    ]);
  });

  it.each(['close', 'aborted'] as const)(
    'CA-20/CA-24: falla 30 conserva la observación de Apollo tras %s mientras siguen la transacción y el loader',
    async evento => {
      const retener = vi.fn();
      const http = observarHttpTp4('autorizacion', new AbortController().signal, retener);
      let confirmarTransaccion!: () => void;
      let confirmarLoader!: () => void;
      const transaccion = new Promise<void>(resolve => { confirmarTransaccion = resolve; });
      const loader = new Promise<void>(resolve => { confirmarLoader = resolve; });
      const apollo = {
        executeHTTPGraphQLRequest: vi.fn(async () => { await transaccion; await loader; }),
      } as unknown as Parameters<typeof http.observarApollo>[0];
      const restaurar = http.observarApollo(apollo);
      const req = Object.assign(new EventEmitter(), { method: 'POST', url: '/graphql' }) as unknown as IncomingMessage;
      const res = new EventEmitter() as unknown as ServerResponse;
      const trabajos: Promise<unknown>[] = [];
      const atencion = http.atender({ req, res }, () => {
        Reflect.apply(apollo.executeHTTPGraphQLRequest, apollo, []);
        if (evento === 'close') res.emit(evento);
        else {
          req.emit(evento);
          res.emit('finish');
        }
      }, trabajo => { trabajos.push(trabajo); void trabajo.catch(() => {}); });
      const fallo = expect(atencion).rejects.toThrow();
      await Promise.resolve();
      const cierreDuranteTransaccion = restaurar();
      confirmarTransaccion();
      await Promise.resolve();
      const cierreDuranteLoader = restaurar();
      confirmarLoader();
      await fallo;
      await Promise.allSettled(trabajos);
      expect(cierreDuranteTransaccion).toBe(false);
      expect(cierreDuranteLoader).toBe(false);
      expect(retener).toHaveBeenCalledOnce();
      expect(restaurar()).toBe(true);
    },
  );

  it.each([
    'completa', 'rechazada', 'sin cierre', 'duplicada', 'incompleta', 'falla 30 rechazada',
    'resultado parcial de falla 30', 'resultado reservado duplicado', 'cierre histórico incierto',
  ])(
    'CA-1/CA-2/CA-4 y CA-17: batería %s', async estado => {
    const elegidas = selecciones.map(datos => ({ seleccion: seleccionDe(datos), vigenteHasta: '2099-01-01' }));
    const falla30 = { ...comunes, cambio: 'verificacion-autorizacion-campos', capacidades: ['autorizacion'],
      archivo: archivoFalla30, bloque: bloqueFalla30 };
    elegidas.push({ seleccion: falla30, vigenteHasta: '2099-01-01' });
    if (estado === 'duplicada') elegidas[3] = elegidas[4];
    if (estado === 'incompleta') elegidas.pop();
    const reservado = vi.fn(async ({ seleccion }: typeof elegidas[number]) => ({
      codigoSalida: estado === 'rechazada' || estado === 'falla 30 rechazada' && seleccion.cambio === falla30.cambio
        ? 1 as const : 0 as const,
      cierre: estado === 'sin cierre' ? 'retenida' as const : 'liberada' as const,
      resultados: inventarioSeguridadDocker(seleccion)?.filter(caso => !(estado === 'resultado parcial de falla 30' &&
        caso.cambio === falla30.cambio && caso.criterio === 'CA-29' && caso.tipo === 'subcaso' && caso.rol === 'ADMIN'))
        .map((caso, indice, inventario) => ({
          caso: estado === 'resultado reservado duplicado' && seleccion.capacidades[0] === 'sesion' && indice === 1
            ? inventario[0] : caso,
          resultado: 'aprobado' as const,
        })),
    }));
    const historico = vi.fn(async (argumentos: readonly string[]) => {
      expect(argumentos.filter(archivo => archivo === archivoFalla30)).toEqual([archivoFalla30]);
      return { codigoSalida: 0 as const, cierre: estado === 'cierre histórico incierto' ? 'incierto' as const : 'confirmado' as const };
    });
    await expect(ejecutarRunnerSeguridad({ revision: comunes.revision, autorizaciones: elegidas,
      acreditarHistorico: async () => true, ejecutarReservado: reservado, ejecutarHistorico: historico,
    })).resolves.toBe(estado === 'completa');
    const alcanzaHistorico = estado === 'completa' || estado === 'cierre histórico incierto';
    expect(historico).toHaveBeenCalledTimes(alcanzaHistorico ? 1 : 0);
    const despachos = alcanzaHistorico || estado === 'falla 30 rechazada' || estado === 'resultado parcial de falla 30' ? elegidas
      : estado === 'rechazada' || estado === 'sin cierre' || estado === 'resultado reservado duplicado' ? elegidas.slice(0, 1) : [];
    expect(reservado.mock.calls.map(([autorizacion]) => autorizacion)).toEqual(despachos);
  });
});
