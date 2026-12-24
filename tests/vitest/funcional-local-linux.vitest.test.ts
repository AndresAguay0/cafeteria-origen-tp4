import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { expect, it, vi, afterEach } from 'vitest';
import { crearSupervisorCierre } from '../../scripts/testing/cierre-reserva';
import { crearRegistroPersistente, type AlmacenMarcas } from '../../scripts/testing/registro-persistente';
import { ejecutarFuncionalLocal } from '../../scripts/testing/runner-funcional-local';

const dobles = vi.hoisted(() => ({
  abrir: vi.fn(), ambito: vi.fn(), conectar: vi.fn(), almacen: vi.fn(), fork: vi.fn(),
  windows: vi.fn(), identificar: vi.fn(),
}));
vi.mock('../../scripts/testing/custodia-postgres-local', async importar => ({
  ...await importar<typeof import('../../scripts/testing/custodia-postgres-local')>(),
  abrirCustodiaLocal: dobles.abrir,
}));
vi.mock('../../scripts/testing/vigilancia-local', () => ({
  vigilarArbolLocal: dobles.windows, identificarProcesoLocal: dobles.identificar,
}));
vi.mock('../../scripts/testing/vigilancia-local-linux', () => ({
  abrirAmbitoLinux: dobles.ambito, identificarProcesoLinux: dobles.identificar,
}));
vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.conectar }));
vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresControlLocal: vi.fn() }));
vi.mock('node:child_process', () => ({ fork: dobles.fork }));

const archivos: string[] = JSON.parse(readFileSync('scripts/testing/inventario-funcional-aprobado.json', 'utf8'));
const destino = { instancia: '/var/lib/postgresql/16/origen', base: 'origen_test' } as const;
const ruta = { host: '127.0.0.1', puerto: 15432 };
const perfil = { tipo: 'local', destino, ruta, servicio: 'postgresql@16-origen.service', ambito: 'pedidos-ca19-ca20' } as const;
const entorno = { NODE_ENV: 'test', DB_HOST: ruta.host, DB_PORT: String(ruta.puerto),
  DB_NAME: destino.base, DB_USER: 'origen_test_app', DB_PASSWORD: 'doble', SESSION_SECRET: 'doble' };
const entornoNpm = { ...entorno, PATH: '/origen/node_modules/.bin:/usr/bin:/bin', npm_lifecycle_event: 'test' };
const execArgv = process.execArgv;

afterEach(() => {
  process.execArgv = execArgv;
  vi.resetAllMocks();
});

function escenario(sistema: 'linux' | 'win32' = 'linux', historicoSinBackends = true) {
  process.execArgv = ['--import', 'tsx'];
  const eventos: string[] = [];
  let documento: string | undefined;
  const almacen: AlmacenMarcas = {
    async crearExclusiva(_clave, marca) {
      if (documento) return 'ocupada';
      documento = marca;
      eventos.push('marca');
      return 'creada';
    },
    async leer() { return documento ? { estado: 'presente', documento } : { estado: 'ausente' }; },
    async retirarSiIgual(_clave, actual) {
      if (actual !== documento) return 'no-coincide';
      documento = undefined;
      eventos.push('retiro');
      return 'retirada';
    },
  };
  const cambio = new AbortController();
  const verificar = vi.fn(async () => { eventos.push('custodia'); });
  dobles.almacen.mockReturnValue(almacen);
  dobles.abrir.mockResolvedValue({
    sistema, participante: { uid: 1234, gid: 1234 }, perfil, registro: '/var/lib/origen-testing/reservas',
    inventario: { ...perfil, accesoExternoObservable: false, accesoRestringidoVigente: true, esquemaPreparado: true },
    verificar, vigenteAhora: () => true,
  });
  dobles.conectar.mockImplementation(async () => {
    const reservada = dobles.conectar.mock.calls.length === 1;
    eventos.push('conexión');
    return {
      perdida: new AbortController().signal,
      validarDestino: async () => true, intentarBloqueo: async () => true,
      verificarBloqueo: async () => undefined,
      sinOtrosBackends: async () => reservada || historicoSinBackends, backendsParticipante: async () => [],
      async liberarBloqueo() { eventos.push('liberación'); },
      async cerrar() { eventos.push('cierre control'); },
    };
  });
  const identidad = { pid: 41, inicio: '123' };
  const hijo = new EventEmitter();
  Object.assign(hijo, {
    pid: identidad.pid, connected: true,
    disconnect() { this.connected = false; hijo.emit('disconnect'); },
    kill() {},
    send(mensaje: { tipo?: string; id?: number }) {
      if (mensaje.tipo === 'ejecutar') {
        eventos.push('pedidos');
        queueMicrotask(() => hijo.emit('message', { id: 1, proposito: 'acreditar' }));
      } else if (mensaje.id === 1) {
        queueMicrotask(() => hijo.emit('message', { id: 2, proposito: 'completado' }));
      } else if (mensaje.id === 2) {
        queueMicrotask(() => hijo.emit('close', 0, null));
      }
    },
  });
  dobles.identificar.mockResolvedValue(identidad);
  dobles.fork.mockReturnValue(hijo);
  dobles.windows.mockResolvedValue({ perdida: new AbortController().signal, confirmar: async () => true });
  const historico = vi.fn(async (_argumentos: string[]) => {
    eventos.push('histórico Windows');
    return { success: true };
  });
  const ejecutarHistoricoLinux = vi.fn(async (argumentos: string[], _entorno: NodeJS.ProcessEnv) => {
    eventos.push('histórico Linux');
    await historico(argumentos);
    return true;
  });
  dobles.ambito.mockImplementation(async (tramo: 'reservado' | 'historico') => {
    eventos.push(`ámbito ${tramo}`);
    return {
      perdida: tramo === 'reservado' ? cambio.signal : new AbortController().signal,
      verificar: async () => undefined,
      async admitir() { eventos.push('hijo contenido'); return identidad; },
      opcionesFork: { execPath: '/bin/sh', execArgv: ['puerta simulada'], uid: 1234, gid: 1234 },
      ejecutar: ejecutarHistoricoLinux,
      async confirmar() { eventos.push(`cierre ${tramo}`); return !cambio.signal.aborted; },
    };
  });
  const registro = crearRegistroPersistente(almacen, () => 'revisión');
  return { eventos, cambio, hijo, verificar, historico, ejecutarHistoricoLinux, registro,
    ejecutar: (entrada: NodeJS.ProcessEnv = entorno) => ejecutarFuncionalLocal(archivos, entrada, historico) };
}

it('CA-6: Linux contiene pedidos y el complemento antes de operar y respeta el inventario y el orden de cierre', async () => {
  const caso = escenario();
  expect(await caso.ejecutar()).toBe(true);
  expect(dobles.windows).not.toHaveBeenCalled();
  expect(caso.eventos.filter(evento => evento !== 'custodia' && evento !== 'histórico Windows')).toEqual([
    'ámbito reservado', 'ámbito historico', 'marca', 'conexión', 'hijo contenido', 'pedidos',
    'cierre reservado', 'liberación', 'cierre control', 'retiro', 'marca', 'histórico Linux', 'cierre historico',
    'conexión', 'liberación', 'cierre control', 'retiro',
  ]);
  expect(caso.historico).toHaveBeenCalledExactlyOnceWith([
    '--import', 'tsx', '--test', '--test-concurrency=1', '--test-skip-pattern=^Pedidos reservados$', ...archivos,
  ]);
  expect(dobles.fork.mock.calls[0][2].env.NODE_ENV).toBe('test');
});

it('CA-6: el PATH de npm Linux queda en el supervisor y ambos tramos reciben el PATH autorizado', async () => {
  const caso = escenario();
  const entrada = { ...entornoNpm };
  const explicito = { ...entorno, PATH: '/usr/bin:/bin' };

  expect(await caso.ejecutar(entrada)).toBe(true);
  expect(dobles.abrir).toHaveBeenCalledExactlyOnceWith(entornoNpm);
  expect(entrada).toEqual(entornoNpm);
  expect(dobles.fork).toHaveBeenCalledExactlyOnceWith(expect.any(String), [], expect.objectContaining({ env: explicito }));
  expect(caso.ejecutarHistoricoLinux).toHaveBeenCalledExactlyOnceWith(
    ['--import', 'tsx', '--test', '--test-concurrency=1', '--test-skip-pattern=^Pedidos reservados$', ...archivos],
    explicito, expect.any(AbortSignal),
  );
});

it.each([
  ['destino PostgreSQL ajeno', { PGHOST: 'destino-ajeno' }],
  ['precarga heredada', { NODE_OPTIONS: '--import=precarga-ajena' }],
  ['alias de PATH', { Path: '/ruta-ajena' }],
])('CA-7: el PATH de npm Linux no oculta %s', async (_caso, variables) => {
  const caso = escenario();

  expect(await caso.ejecutar({ ...entornoNpm, ...variables })).toBe(false);
  expect(dobles.conectar).not.toHaveBeenCalled();
  expect(dobles.fork).not.toHaveBeenCalled();
  expect(caso.historico).not.toHaveBeenCalled();
});

it('CA-7: rechaza la falta de cobertura histórica antes de conectar o lanzar los casos reservados', async () => {
  const caso = escenario();
  dobles.ambito.mockImplementationOnce(async () => ({ confirmar: async () => true }))
    .mockRejectedValueOnce(new Error('systemd sin cobertura'));
  expect(await caso.ejecutar()).toBe(false);
  expect(dobles.conectar).not.toHaveBeenCalled();
  expect(dobles.fork).not.toHaveBeenCalled();
  expect(caso.historico).not.toHaveBeenCalled();
});

it('CA-8: la pérdida del ámbito retiene la marca e impide una segunda admisión hasta la recuperación autorizada', async () => {
  const caso = escenario();
  caso.hijo.on('message', () => {
    caso.cambio.abort();
    queueMicrotask(() => caso.hijo.emit('close', 1, null));
  });
  expect(await caso.ejecutar()).toBe(false);
  const marca = await caso.registro.leer(destino);
  expect(marca).toBeDefined();
  if (!marca) throw new Error('Falta la marca retenida.');
  expect(await caso.ejecutar()).toBe(false);
  expect(dobles.conectar).toHaveBeenCalledOnce();
  expect(caso.eventos).toContain('cierre reservado');
  expect(caso.historico).not.toHaveBeenCalled();

  const supervisor = crearSupervisorCierre(caso.registro);
  const verificar = async () => ({ marca, tipo: 'recursos-cerrados', ceseRecursos: 'confirmado',
    cierreSesion: 'confirmado', residuos: 'resueltos',
    catalogo: { activos: [], visibilidad: 'completa', actividad: 'ninguna' } } as const);
  expect((await supervisor.recuperar({ marca, orden: 'sin autorización' }, {
    autorizar: async () => false, verificar,
  })).estado).toBe('retenida');
  expect((await supervisor.recuperar({ marca, orden: 'orden de Ailén' }, {
    autorizar: async solicitud => solicitud.marca.revision === marca.revision, verificar,
  })).estado).toBe('liberada');
  expect(await caso.registro.leer(destino)).toBeUndefined();
});

it('CA-6: Windows conserva su supervisor y el lanzamiento histórico existentes', async () => {
  const caso = escenario('win32');
  expect(await caso.ejecutar()).toBe(true);
  expect(dobles.windows).toHaveBeenCalledTimes(2);
  expect(dobles.ambito).not.toHaveBeenCalled();
  expect(caso.historico).toHaveBeenCalledOnce();
});

it('CA-8: un backend histórico activo conserva la marca después del cierre del ámbito Linux', async () => {
  const caso = escenario('linux', false);
  expect(await caso.ejecutar()).toBe(false);
  expect(caso.eventos).toContain('cierre historico');
  expect(dobles.conectar).toHaveBeenCalledTimes(2);
  expect(await caso.registro.leer(destino)).toBeDefined();
});
