import { EventEmitter } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import { PassThrough } from 'node:stream';
import supertest from 'supertest';
import { expect, it, vi } from 'vitest';
import { crearSupervisorCierre, type MarcaPersistente } from '../../scripts/testing/cierre-reserva';
import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
import type { SolicitudPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
import { abrirCasoSupertestSeguridad } from '../../scripts/testing/transporte-http-seguridad';
import { sesiones } from '../../src/middleware/sesion';

const dobles = vi.hoisted(() => ({
  fork: vi.fn(), leerProceso: vi.fn(), listarProcesos: vi.fn(), detenerEsbuild: vi.fn(), sonda: vi.fn(), control: vi.fn(),
}));
vi.mock('node:child_process', () => ({ fork: dobles.fork }));
vi.mock('node:fs/promises', async importar => ({
  ...await importar<typeof import('node:fs/promises')>(), readFile: dobles.leerProceso, readdir: dobles.listarProcesos,
}));
vi.mock('node:process', () => ({ platform: 'linux' }));
vi.mock('esbuild', () => ({ stop: dobles.detenerEsbuild }));
vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
  abrirSondaPostgresPreflight: dobles.sonda, crearPuertosPgSondaPreflight: () => ({}),
}));
vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.control }));
vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: 'db-test', puerto: 5432 };
const marca = { destino, ejecucion: 'recorrido-e-simulado', revision: 'revision-simulada' };
const inventario = { destino, ruta, proyecto: marca.ejecucion, direccionPostgres: '172.28.0.2' };
const perfil = {
  tipo: 'docker', destino, ruta, daemon: 'daemon-simulado', proyecto: marca.ejecucion,
  contenedor: 'postgres-simulado', red: 'red-simulada', volumen: 'volumen-simulado',
  miembros: ['postgres-simulado', 'control-simulado'], observadores: [],
} as const;

// Esta identidad solo existe en el doble de la autoridad. No registra una selección operativa.
const seleccion = {
  cambio: 'adopcion-reserva-seguridad', capacidades: ['sesion-cookies'],
  archivo: 'recorrido-e-simulado', bloque: 'bloque-e-simulado',
  revision: marca.revision, perfil: 'perfil-e-simulado',
};
const plan: SolicitudPilotoDocker['solicitud'] = {
  destino, ejecucion: marca.ejecucion, modo: 'test',
  seleccion: [seleccion.archivo], capacidades: ['leer', 'preparar', 'escuchar'], seleccionCalificada: seleccion,
};

it.each([true, false, 'retencion TP4'] as const)(
  'CA-15/CA-24/CA-25: la entrada transmite la selección de E por IPC y cierra según su confirmación explícita (%s)',
  async acreditaFin => {
    const esTp4 = acreditaFin === 'retencion TP4';
    const seleccionTp4 = { ...seleccion, cambio: 'adaptacion-tests-tp4-csrf-graphql',
      capacidades: ['sesion'], archivo: 'tests/seguridad.test.ts', bloque: 'Seguridad · Token CSRF GraphQL reservado',
      revision: 'a'.repeat(40) };
    const solicitud = esTp4 ? { ...plan, seleccion: [seleccionTp4.archivo], seleccionCalificada: seleccionTp4 } : plan;
    const traza: string[] = [];
    let persistida: MarcaPersistente | undefined = marca;
    const sesionRemota = {
      perdida: new AbortController().signal,
      async validarDestino() { return true; },
      identidadBackend: () => ({ pid: 42, inicio: 'inicio-simulado' }),
      async intentarBloqueo() { traza.push('adquirir bloqueo'); return true; },
      async verificarBloqueo() {},
      async sinOtrosBackends() { traza.push('confirmar catálogo sin actividad'); return true; },
      async liberarBloqueo() { traza.push('liberar bloqueo'); },
      async cerrar() { traza.push('cerrar sesión de control'); },
    };
    dobles.sonda.mockResolvedValue({
      observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
      leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
      cerrar: async () => 'confirmado',
    });
    dobles.control.mockResolvedValue(sesionRemota);
    dobles.leerProceso.mockResolvedValue(`777 (node) S ${'0 '.repeat(18)}9876 0`);
    dobles.listarProcesos.mockResolvedValue([]);
    const orden = diferida<object>();
    const acreditacion = diferida<unknown>();
    const confirmacion = diferida<unknown>();
    const hijo = Object.assign(new EventEmitter(), {
      pid: 777, exitCode: null as number | null, signalCode: null, connected: true,
      send(mensaje: { tipo?: string; id?: number; autorizado?: boolean }, responder: (error: Error | null) => void) {
        responder(null);
        if (mensaje.tipo === 'ejecutar') orden.resolver(mensaje);
        if (mensaje.id === 1) acreditacion.resolver(mensaje.autorizado);
        if (mensaje.id === 2) confirmacion.resolver(mensaje.autorizado);
      },
      disconnect() { hijo.connected = false; hijo.emit('disconnect'); },
      kill: vi.fn(),
    });
    dobles.fork.mockImplementation(() => { traza.push('asignar hijo IPC'); return hijo; });

    const proceso = Object.assign(new EventEmitter(), {
      stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
    });
    const control = servirControlPiloto(proceso.stdin, proceso.stdout, {
      NODE_ENV: 'test', DB_USER: 'origen_test_app', DB_PASSWORD: marca.ejecucion,
      DB_NAME: destino.base, DB_HOST: ruta.host, DB_PORT: String(ruta.puerto),
      ...(esTp4 && { PILOTO_AUTORIZACION_E: JSON.stringify({ seleccion: seleccionTp4, vigenteHasta: '2099-01-01' }) }),
    }, esTp4 ? undefined : solicitud);
    void control.then(
      () => { proceso.stdout.end(); proceso.emit('close', 0, null); },
      () => { proceso.stdout.end(); proceso.emit('close', 1, null); },
    );
    const canal = await conectarCanalControlPiloto(proceso, async () => true, async () => {},
      async observada => observada.ejecucion === persistida?.ejecucion && observada.revision === persistida.revision, solicitud);
    try {
      await canal.abrirSonda({
        inventario, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true,
      });
      const sesion = await canal.conectarControl(perfil, inventario);
      expect(await sesion.intentarBloqueo([0x454245, 1])).toBe(true);
      const asignacion = await Promise.resolve(canal.participante({ marca, sesion, solicitud })).catch((error: unknown) => {
        throw new Error(`La entrada no entregó al control IPC el plan acreditado de E. Traza: ${traza.join(' → ')}`, { cause: error });
      });
      const carga = asignacion.efectos.cargarSuite(solicitud.seleccion)
        .then(() => ({ correcta: true as const }), (error: unknown) => ({ correcta: false as const, error }));
      expect(await Promise.race([orden.promesa, carga])).toMatchObject({
        tipo: 'ejecutar', solicitud: { ...solicitud, proceso: { pid: 777, inicio: '9876' } },
      });
      hijo.emit('message', { id: 1, proposito: 'acreditar' });
      expect(await Promise.race([acreditacion.promesa, carga])).toBe(true);
      const falloInicial = { criterio: 'CA-67', variante: 'destruida', origen: 'consumidor', etapa: 'peticion', categoria: 'asercion' };
      const primeraRetencion = { criterio: 'CA-67', variante: 'destruida', origen: 'consumidor', etapa: 'drenaje', categoria: 'no-confirmado' };
      const limpieza = { criterio: 'CA-67', variante: 'destruida', origen: 'consumidor', etapa: 'limpieza', categoria: 'reserva-perdida' };
      if (esTp4) {
        hijo.emit('message', { id: 2, proposito: 'retener', motivo: 'limpieza-pendiente',
          diagnostico: { falloInicial: { ...falloInicial, mensaje: 'dato-privado' }, primeraRetencion, posteriores: [] } });
        hijo.emit('message', { id: 3, proposito: 'diagnostico-retencion', posteriores: [
          { ...limpieza, sql: 'dato-privado' }, { ...limpieza, criterio: 'CA-999', categoria: 'dato-privado' },
        ] });
        hijo.emit('message', { id: 4, proposito: 'completado' });
      } else if (acreditaFin) {
        hijo.emit('message', { id: 2, proposito: 'completado' });
        expect(await Promise.race([confirmacion.promesa, carga])).toBe(true);
      }
      hijo.exitCode = 0;
      hijo.disconnect();
      hijo.emit('exit', 0, null);
      hijo.emit('close', 0, null);
      const salida = await carga;
      expect(salida.correcta).toBe(acreditaFin === true);
      if (esTp4) {
        expect(salida).toMatchObject({ error: { retencion: 'limpieza-pendiente' } });
        expect(!salida.correcta && (salida.error as { diagnostico?: unknown }).diagnostico).toEqual({
          falloInicial, primeraRetencion, posteriores: [limpieza],
        });
      }

      const contexto = { marca, sesion, solicitud: { ...solicitud, proceso: asignacion.proceso } };
      const supervisor = crearSupervisorCierre({
        async leer() { return persistida; },
        async retirarSiCoincide(esperada) {
          expect(esperada).toEqual(persistida);
          traza.push('retirar marca propia');
          persistida = undefined;
          return true;
        },
      });
      const resultado = await supervisor.drenar(canal.recorrido(contexto), 2000, canal.drenaje(contexto));
      expect(resultado).toEqual({ estado: acreditaFin === true ? 'liberada' : 'retenida' });
      expect(persistida).toBe(acreditaFin === true ? undefined : marca);
      if (acreditaFin === true) {
        expect(traza.slice(-4)).toEqual(['confirmar catálogo sin actividad', 'liberar bloqueo', 'cerrar sesión de control', 'retirar marca propia']);
      }
    } finally {
      await Promise.allSettled([canal.cerrarCanal(), control]);
    }
  },
);

it('CA-19/CA-23/CA-25: el participante entrega a Supertest el listener Node acreditado y el almacén efectivo', async () => {
  const traza: string[] = [];
  const servidor = createServer();
  const escuchar = vi.spyOn(servidor, 'listen').mockImplementation(() => {
    traza.push('escuchar en servidor Node simulado');
    queueMicrotask(() => servidor.emit('listening'));
    return servidor;
  });
  vi.spyOn(servidor, 'address').mockReturnValue({ address: '127.0.0.1', family: 'IPv4', port: 15430 });
  vi.spyOn(servidor, 'close').mockImplementation(callback => {
    traza.push('cerrar servidor Node simulado');
    queueMicrotask(() => { servidor.emit('close'); callback?.(); });
    return servidor;
  });
  const crearServidor = vi.fn((atender: RequestListener) => {
    servidor.on('request', atender);
    return servidor;
  });
  const crearAgente = vi.fn((destino: string | typeof servidor) => supertest.agent(destino));
  const caso = await abrirCasoSupertestSeguridad({ tipo: 'anonimo' }, new AbortController().signal, {
    almacenSesiones: sesiones, crearServidor, crearAgente, async atender() {},
  }, async () => {});

  expect(escuchar, traza.join(' → ') || 'Falta conectar el listener Node con el transporte de seguridad.').toHaveBeenCalledOnce();
  expect(escuchar.mock.calls[0]?.slice(0, 2)).toEqual([0, '127.0.0.1']);
  expect(crearServidor).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
  expect(crearAgente).toHaveBeenCalledOnce();
  expect(crearAgente.mock.calls[0]?.[0]).toBe('http://127.0.0.1:15430');
  expect(caso?.cliente).toBe(crearAgente.mock.results[0]?.value);
  expect(caso?.almacenSesiones).toBe(sesiones);
  await expect(caso?.cerrarListener()).resolves.toBe('confirmado');
});
