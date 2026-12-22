import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { expect, it, vi } from 'vitest';
import type { ConexionReservada } from '../../src/testing/operaciones-reserva';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { MarcaPersistente, PuertosDrenaje } from '../../scripts/testing/cierre-reserva';
import type { ReservaParticipantes, SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
import type { RegistroReserva } from '../../scripts/testing/reserva-exclusiva';

const { accesos, bloquear } = vi.hoisted(() => {
  const accesos: string[] = [];
  function bloquear(recurso: string): never {
    accesos.push(recurso);
    throw new Error(`Acceso fuera de los dobles de reserva: ${recurso}`);
  }
  return { accesos, bloquear };
});

function centinelasPg() {
  class Pool {
    constructor() { bloquear('pg.Pool: constructor'); }
    query() { bloquear('pg.Pool: query'); }
    connect() { bloquear('pg.Pool: connect'); }
  }
  class Client {
    constructor() { bloquear('pg.Client: constructor'); }
    query() { bloquear('pg.Client: query'); }
    connect() { bloquear('pg.Client: connect'); }
  }
  return { Pool, Client, default: { Pool, Client } };
}

vi.mock('node:child_process', () => {
  const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
    .map(metodo => [metodo, () => bloquear(`node:child_process.${metodo}`)]));
  return { ...metodos, default: metodos };
});

vi.mock('../../scripts/test-db', () => bloquear('runner de base de datos'));
vi.mock('../../scripts/test-aggregate', () => bloquear('runner agregado'));
vi.mock('../../scripts/e2e/comando', () => bloquear('runner de E2E'));
vi.mock('../../scripts/e2e/bloqueo', () => bloquear('adaptador de bloqueo PostgreSQL'));
vi.mock('../../scripts/e2e/servidor', () => bloquear('servidor de E2E'));
vi.mock('../../src/db', () => bloquear('adaptador PostgreSQL de la aplicación'));
vi.mock('../../src/config', () => bloquear('configuración operativa de la aplicación'));
vi.mock('dotenv', () => bloquear('carga de archivos de entorno'));
vi.mock('dotenv/config', () => bloquear('precarga de archivos de entorno'));

it('CA-14: admisión, bootstrap, operación, pérdida y cierre solo usan los puertos simulados', async () => {
  // Se interceptan también los límites de transporte, aunque no intervenga pg.
  vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('net.Socket.connect'));
  vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('net.Server.listen'));
  vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
  vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));

  const traza: string[] = [];
  try {
    // Se instala después del setup de Vitest; así también se detecta un Pool que la
    // guarda general habría bloqueado sin dejar rastro en este recorrido.
    const pgSimulado = centinelasPg();
    vi.doMock('pg', () => pgSimulado);
    const pg = await import('pg');
    expect(pg.Pool).toBe(pgSimulado.Pool);
    expect(pg.Client).toBe(pgSimulado.Client);

    const { ejecutarConReserva } = await import('../../scripts/testing/reserva-exclusiva');
    const { acreditarParticipante, arrancarParticipante } = await import('../../scripts/testing/bootstrap-reserva');
    const { crearGuardaOperaciones } = await import('../../src/testing/operaciones-reserva');
    const { crearSupervisorCierre } = await import('../../scripts/testing/cierre-reserva');
    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const perfil = { tipo: 'local', destino, ruta, servicio: 'servicio-simulado', ambito: 'grupo-simulado' } as const;
    const modo = { NODE_ENV: 'test', DB_NAME: destino.base };
    const ejecucion = 'ca14-simulada';
    const hijo = { pid: 101, inicio: 'inicio-hijo-simulado' };
    const solicitud: SolicitudParticipante = {
      ejecucion, destino, proceso: hijo, modo: 'test', seleccion: ['fixture-aislada'], capacidades: ['preparar'],
    };
    const desconexion = new AbortController();
    const canalAsignado = { etiqueta: 'canal-simulado', desconexion: desconexion.signal };
    let marca: MarcaPersistente | undefined;
    let bloqueoPropio = false;
    const registro: RegistroReserva = {
      async intentarCrear(identidad, titular) {
        expect(identidad).toEqual(destino);
        if (marca) return false;
        traza.push('marca simulada');
        marca = { destino: identidad, ejecucion: titular, revision: 'revision-simulada' };
        return true;
      },
      async retirarPropia() { return bloquear('retiro sin revisión'); },
    };
    const sesion = {
      async validarDestino(identidad: typeof destino) {
        return identidad.instancia === destino.instancia && identidad.base === destino.base;
      },
      async intentarBloqueo(clave: readonly [number, number]) {
        expect(clave).toEqual([0x454245, 1]);
        traza.push('bloqueo simulado');
        bloqueoPropio = true;
        return true;
      },
      async liberarBloqueo() {
        expect(bloqueoPropio).toBe(true);
        bloqueoPropio = false;
        traza.push('liberar bloqueo simulado');
        return 'confirmado' as const;
      },
      async cerrar() { traza.push('cerrar sesión simulada'); return 'confirmado' as const; },
    };

    const perdida = new AbortController();
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
      superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };
    const cliente: ConexionReservada = {
      async identificar() { return { destino, ruta }; },
      async query(sql) {
        expect(sql).toContain('pg_catalog.pg_roles');
        traza.push('catálogo simulado');
        return { rows: [catalogo] };
      },
      async enviar() { traza.push('despacho simulado'); },
      async devolver() { traza.push('devolver doble'); },
    };
    const guarda = crearGuardaOperaciones({
      ejecucion, participante: 'hijo-simulado', destino, ruta, usuario: 'origen_test_app', capacidades: ['preparacion'],
    }, {
      sesion: {
        perdida: perdida.signal,
        async comprobar(peticion) { return peticion.cliente === cliente ? 'vigente' : 'no-registrado'; },
        invalidar(motivo) { traza.push(`invalidar:${motivo}`); },
      },
      retenerBarrera() { throw new Error('Se esperaba que el despacho quedara confirmado'); },
      diagnosticar() {},
    });

    expect(await ejecutarConReserva({ ejecucion, ruta, perfil }, {
      registro,
      async inventarioLocal() {
        traza.push('inventario simulado');
        return { ...perfil, esquemaPreparado: true, accesoRestringidoVigente: true, accesoExternoObservable: false };
      },
      async inventarioDocker() { return bloquear('inventario Docker'); },
      async conectarControl() {
        traza.push('conexión de control simulada');
        return {
          ...sesion,
          async liberarBloqueo() { await sesion.liberarBloqueo(); },
          async cerrar() { await sesion.cerrar(); },
        };
      },
      async ejecutarSuite() {
        const reserva: ReservaParticipantes = {
          marcaPropia: marca?.ejecucion === ejecucion, bloqueoVigente: bloqueoPropio,
          asignado: { ...solicitud, canal: canalAsignado },
        };
        const salida = await arrancarParticipante({ solicitud, entorno: modo }, {
          canal: {
            desconexion: desconexion.signal,
            async solicitar(recibida) {
              return acreditarParticipante(reserva, canalAsignado, recibida, {
                estado: proceso => proceso.pid === hijo.pid && proceso.inicio === hijo.inicio ? 'activo' : 'desconocido',
                registrar() { traza.push('proceso registrado'); },
              });
            },
          },
          async instalarGuarda() { traza.push('instalar guarda simulada'); },
          async cargarSuite() {
            const { traza: efectos } = await import('./fixtures/reserva-bootstrap/efectos');
            const suite = await import('./fixtures/reserva-bootstrap/suite');
            suite.ejecutar();
            expect(efectos).toContain('evaluar módulo de suite');
            traza.push('fixture evaluada');
            const op = { proposito: 'preparacion', sql: 'INSERT INTO fixture_simulada VALUES ($1)', parametros: ['fila-simulada'] } as const;
            const fuente = { via: 'prestamo', async adquirir() { traza.push('adquirir doble'); return cliente; } } as const;
            expect(await guarda.ejecutar(op, fuente)).toEqual({ estado: 'confirmada' });
            perdida.abort('canal');
            expect(await guarda.ejecutar(op, fuente)).toEqual({ estado: 'rechazada', motivo: 'reserva' });
          },
        });
        expect(salida).toEqual({ codigoSalida: 0 });
      },
    })).toEqual({ admitida: true });

    if (!marca) throw new Error('Falta la marca del doble');
    const supervisor = crearSupervisorCierre({
      async leer() { return marca; },
      async retirarSiCoincide(esperada, cancelacion) {
        if (cancelacion?.aborted || marca?.revision !== esperada.revision || marca.ejecucion !== esperada.ejecucion) return false;
        marca = undefined;
        traza.push('retirar marca simulada');
        return true;
      },
    });
    const puertos: PuertosDrenaje = {
      supervisorPerdido: new AbortController().signal,
      reloj: { programar() { return () => undefined; } },
      async bloquearTrabajo() { traza.push('bloquear trabajo simulado'); return 'confirmado'; },
      async cerrarHijo() { return hijo; },
      async cerrarArbol() { return { raiz: hijo, cobertura: 'completa', cerrados: [hijo], pendientes: [] }; },
      async cerrarListeners() { return 'confirmado'; },
      async cerrarPools() { return 'confirmado'; },
      async cerrarConexiones() { return 'confirmado'; },
      async inspeccionarCatalogo() { return { visibilidad: 'completa', activos: [], actividad: 'ninguna' }; },
      sesion: { ...sesion, bloqueoPerdido: new AbortController().signal },
    };
    expect(await supervisor.drenar({ marca, hijo, descendientes: [], backends: [] }, 100, puertos)).toEqual({ estado: 'liberada' });
    expect(marca).toBeUndefined();
    expect(traza).toEqual([
      'inventario simulado', 'marca simulada', 'conexión de control simulada', 'bloqueo simulado',
      'proceso registrado', 'instalar guarda simulada', 'fixture evaluada', 'adquirir doble',
      'catálogo simulado', 'despacho simulado', 'devolver doble', 'invalidar:canal',
      'bloquear trabajo simulado', 'liberar bloqueo simulado', 'cerrar sesión simulada', 'retirar marca simulada',
    ]);
  } finally {
    // También falla si algún núcleo captura el error del centinela y oculta el intento.
    expect(accesos).toEqual([]);
  }
});
