import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { PassThrough } from 'node:stream';
import { beforeEach, expect, it, vi } from 'vitest';
import { escribirPiloto, mensajesPiloto, servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
import { capacidadesSeleccionPiloto, seleccionPedidosDocker } from '../../scripts/testing/supervisor-piloto-docker';

const dobles = vi.hoisted(() => ({
  sonda: vi.fn(), sesion: vi.fn(), fork: vi.fn(), proc: vi.fn(), procesos: vi.fn(), detenerEsbuild: vi.fn(),
}));
vi.mock('esbuild', () => ({ stop: dobles.detenerEsbuild }));
vi.mock('node:child_process', async importar => ({
  ...await importar<typeof import('node:child_process')>(), fork: dobles.fork,
}));
vi.mock('node:fs/promises', async importar => ({
  ...await importar<typeof import('node:fs/promises')>(), readFile: dobles.proc, readdir: dobles.procesos,
}));
vi.mock('node:process', () => ({ platform: 'linux' }));
vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
  abrirSondaPostgresPreflight: dobles.sonda, crearPuertosPgSondaPreflight: () => ({}),
}));
vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.sesion }));
vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));

const destino = { instancia: 'instancia', base: 'origen_test' };
const ruta = { host: 'db-test', puerto: 5432 };
const inventario = { destino, ruta, direccionPostgres: '172.28.0.2' };
const perfil = {
  tipo: 'docker', destino, ruta, daemon: 'daemon', proyecto: 'piloto', contenedor: 'db',
  red: 'red', volumen: 'datos', miembros: ['db', 'control'], observadores: [],
} as const;
const entorno = {
  NODE_ENV: 'test', DB_USER: 'origen_test_app', DB_PASSWORD: 'credencial-ficticia',
  DB_NAME: 'origen_test', DB_HOST: 'db-test', DB_PORT: '5432',
};

function preparar() {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const proceso = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough() });
  const servidor = servirControlPiloto(stdin, stdout, entorno);
  void servidor.then(() => {
    stdout.end();
    proceso.emit('close', 0, null);
  }, () => {
    stdout.end();
    proceso.emit('close', 1, null);
  });
  return { proceso, servidor };
}

beforeEach(() => { vi.resetAllMocks(); });

it.each([false, true])('CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (%s)', async completado => {
  const inventarioPiloto = { ...inventario, proyecto: 'pedidos' };
  dobles.proc.mockResolvedValue(`777 (node) S ${'0 '.repeat(18)}9876 0`);
  dobles.sonda.mockResolvedValue({
    observarSesion: async () => ({}),
    leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
    cerrar: async () => 'confirmado',
  });
  dobles.sesion.mockResolvedValue({
    perdida: new AbortController().signal,
    validarDestino: async () => true,
    identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
    verificarBloqueo: async () => undefined,
    cerrar: async () => undefined,
  });
  const hijo = Object.assign(new EventEmitter(), {
    pid: 777, connected: true, exitCode: null, signalCode: null,
    send: vi.fn((_mensaje: object, callback: (error: Error | null) => void) => callback(null)),
    disconnect() { hijo.connected = false; hijo.emit('disconnect'); },
    kill: vi.fn(),
  });
  dobles.fork.mockReturnValue(hijo);
  const { proceso, servidor } = preparar();
  const respuestas = mensajesPiloto(proceso.stdout);
  let id = 0;
  async function rpc(tipo: string, datos: object = {}) {
    await escribirPiloto(proceso.stdin, { id: ++id, tipo, ...datos });
    const respuesta = (await respuestas.next()).value as { ok: boolean; resultado: unknown };
    expect(respuesta.ok).toBe(true);
    return respuesta.resultado;
  }
  try {
    await rpc('inicio');
    await rpc('sonda', { inventario: inventarioPiloto });
    await rpc('abrir', { inventario: inventarioPiloto });
    await rpc('lanzar', {
      marca: { destino, ejecucion: 'pedidos', revision: 'revision' },
      plan: {
        destino, ejecucion: 'pedidos', modo: 'test', seleccion: [seleccionPedidosDocker.archivo],
        capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker),
      },
    });
    await rpc('ejecutar');
    hijo.emit('message', { id: 1, proposito: 'acreditar' });
    await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ id: 1, autorizado: true }, expect.any(Function)));
    if (completado) {
      hijo.emit('message', { id: 2, proposito: 'completado' });
      await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ id: 2, autorizado: true }, expect.any(Function)));
    }
    const antesDeSalir = await rpc('estado');
    hijo.disconnect();
    hijo.emit('exit', 0, null);
    const despuesDeSalir = await rpc('estado');
    expect(despuesDeSalir).toMatchObject({ terminado: true, exitoso: completado });
    expect(antesDeSalir).toEqual({ completado, terminado: false, exitoso: false });
    expect(despuesDeSalir).toHaveProperty('completado', completado);
  } finally {
    proceso.stdin.end();
    await servidor;
  }
});

it('CA-8/CA-12: comunica evidencia de sonda cerrada y opera una sola sesión y bloqueo por el canal', async () => {
  const c = preparar();
  const sonda = {
    observarSesion: vi.fn(async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true })),
    leerCatalogo: vi.fn(async () => ({ esquemaVerificado: true, catalogoVacio: true })),
    cerrar: vi.fn(async () => 'confirmado'),
  };
  const sesion = {
    perdida: new AbortController().signal, validarDestino: vi.fn(async () => true),
    identidadBackend: () => ({ pid: 42, inicio: '2026-01-01T00:00:00Z' }),
    intentarBloqueo: vi.fn(async () => true), verificarBloqueo: vi.fn(async () => undefined),
    liberarBloqueo: vi.fn(async () => undefined), cerrar: vi.fn(async () => undefined),
  };
  dobles.sonda.mockResolvedValueOnce(sonda);
  dobles.sesion.mockResolvedValueOnce(sesion);
  const canal = await conectarCanalControlPiloto(c.proceso);
  const remota = await canal.abrirSonda({ inventario, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
  expect(sonda.cerrar).toHaveBeenCalledOnce();
  await expect(remota.cerrar()).resolves.toBe('confirmado');
  const control = await canal.conectarControl(perfil, inventario);
  await expect(control.intentarBloqueo([0x454245, 1])).resolves.toBe(true);
  await control.verificarBloqueo();
  await control.liberarBloqueo();
  await control.cerrar();
  expect(dobles.sesion).toHaveBeenCalledOnce();
  expect(sesion.cerrar).toHaveBeenCalledOnce();
  expect(sesion.intentarBloqueo).toHaveBeenCalledExactlyOnceWith([0x454245, 1]);
});

it('CA-8/CA-11: rechaza una orden ajena al protocolo antes de abrir conexiones', async () => {
  const c = preparar();
  c.proceso.stdin.write('{"id":1,"tipo":"inicio"}\n{"id":2,"tipo":"query"}\n');
  await expect(c.servidor).rejects.toThrow(/canal del control/);
  expect(dobles.sonda).not.toHaveBeenCalled();
  expect(dobles.sesion).not.toHaveBeenCalled();
});

it('CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC', async () => {
  const { fork: forkReal } = await vi.importActual<typeof import('node:child_process')>('node:child_process');
  const hijo = forkReal('-e', [`
    const assert = require('node:assert/strict');
    process.once('message', async ({ tipo }) => {
      assert.equal(tipo, 'ejecutar');
      process.on('message', () => {});
      await require('node:test').test('recorrido aislado', () => assert.ok(process.connected));
      // Una petición inválida hace que el controlador retire el canal.
      process.send({ id: 1, proposito: null });
    });
  `], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  const salida = once(hijo, 'exit');
  dobles.fork.mockReturnValue(hijo);
  dobles.proc.mockResolvedValue(`${hijo.pid} (node) S ${'0 '.repeat(18)}9876 0`);
  const inventarioPiloto = { ...inventario, proyecto: 'pedidos' };
  dobles.sonda.mockResolvedValue({
    observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
    leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
    cerrar: async () => 'confirmado',
  });
  dobles.sesion.mockResolvedValue({
    perdida: new AbortController().signal,
    validarDestino: async () => true,
    identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
    verificarBloqueo: async () => undefined,
    cerrar: async () => undefined,
  });
  const c = preparar();
  const canal = await conectarCanalControlPiloto(c.proceso, undefined, async () => {}, async () => true);
  try {
    await canal.abrirSonda({
      inventario: inventarioPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true,
    });
    const sesion = await canal.conectarControl(perfil, inventarioPiloto);
    const marca = { destino, ejecucion: 'pedidos', revision: 'revision' };
    const solicitud = { ejecucion: marca.ejecucion, destino, modo: 'test' as const,
      capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker), seleccion: [seleccionPedidosDocker.archivo] };
    const asignado = await canal.participante({ marca, sesion, solicitud });
    const resultado = asignado.efectos.cargarSuite(solicitud.seleccion).catch((error: unknown) => error);
    expect(await salida).toEqual([0, null]);
    const reloj = AbortSignal.timeout(1000);
    const observado = await Promise.race([resultado, once(reloj, 'abort').then(() => 'sigue pendiente')]);
    expect(observado).toEqual(expect.objectContaining({ message: expect.stringContaining('Falló la selección') }));
    const drenaje = canal.drenaje({ marca, sesion, solicitud: { ...solicitud, proceso: asignado.proceso } });
    await expect(drenaje.bloquearTrabajo()).resolves.toBe('incierto');
    expect(dobles.detenerEsbuild).not.toHaveBeenCalled();
  } finally {
    if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGKILL');
    await canal.cerrarCanal();
  }
}, 12_000);

it('CA-13: el vencimiento del cierre desvincula al host de un adjunto que sigue vivo', async () => {
  const proceso = spawn(process.execPath, ['-e', `
    const lineas = require('node:readline').createInterface({ input: process.stdin });
    lineas.on('line', linea => {
      const { id, tipo } = JSON.parse(linea);
      const resultado = tipo === 'inicio' ? { listo: true } : { fin: true };
      process.stdout.write(JSON.stringify({ id, ok: true, resultado }) + '\\n');
    });
    setInterval(() => {}, 1000);
  `], { stdio: 'pipe' });
  const unref = vi.spyOn(proceso, 'unref');
  try {
    const canal = await conectarCanalControlPiloto(proceso);
    await expect(canal.cerrarCanal()).rejects.toThrow(/canal del control/);
    expect(unref).toHaveBeenCalledOnce();
    expect(proceso.stdout.destroyed && proceso.stderr.destroyed).toBe(true);
  } finally {
    proceso.kill('SIGKILL');
  }
}, 15_000);

it.each([
  { escenario: 'el auxiliar se cierra', estado: 'sale', confirmado: true },
  { escenario: 'persiste un PID activo', estado: 'S', confirmado: false },
  { escenario: 'solo queda un zombie', estado: 'Z', confirmado: true },
  { escenario: 'el estado es desconocido', estado: '?', confirmado: false },
  { escenario: 'no se puede leer el estado', estado: 'error', confirmado: false },
  { escenario: 'el PID no coincide', estado: 'incompatible', confirmado: false },
  { escenario: 'queda un zombie y otro proceso activo', estado: 'mixto', confirmado: false },
])('CA-4/CA-13: verifica el drenaje si $escenario', async ({ confirmado, estado }) => {
  const c = preparar();
  const hijo = Object.assign(new EventEmitter(), {
    pid: 777, connected: true, exitCode: null, signalCode: null,
    send: vi.fn((mensaje: { tipo?: string; autorizado?: boolean }, callback: (error: Error | null) => void) => {
      callback(null);
      if (mensaje.tipo === 'ejecutar') queueMicrotask(() => hijo.emit('message', { id: 1, proposito: 'acreditar' }));
      if (mensaje.autorizado === true) queueMicrotask(() => {
        hijo.connected = false;
        hijo.emit('disconnect');
        hijo.emit('close', 0, null);
      });
    }),
  });
  dobles.fork.mockReturnValue(hijo);
  dobles.proc.mockImplementation(async (ruta: string) => {
    if (ruta === '/proc/777/stat') {
      return `777 (node) S ${'0 '.repeat(18)}9876 0`;
    }
    if (ruta === '/proc/888/stat') {
      if (estado === 'error') throw new Error('Lectura no confirmada');
      const pid = estado === 'incompatible' ? 999 : 888;
      const actual = estado === 'mixto' ? 'Z' :
        estado === 'sale' || estado === 'incompatible' ? 'S' : estado;
      return `${pid} (esbuild) ${actual} ${'0 '.repeat(18)}9877 0`;
    }
    if (ruta === '/proc/889/stat' && estado === 'mixto') {
      return `889 (node) S ${'0 '.repeat(18)}9878 0`;
    }
    throw new Error('PID desconocido');
  });
  dobles.procesos.mockResolvedValue([
    String(process.pid), '888', 'sys',
    ...(estado === 'mixto' ? ['889'] : []),
  ]);
  dobles.detenerEsbuild.mockImplementation(async () => {
    if (estado === 'sale') dobles.procesos
      .mockResolvedValueOnce([String(process.pid), '888', 'sys'])
      .mockResolvedValue([String(process.pid), 'sys']);
  });
  const destinoPiloto = { ...inventario, proyecto: 'ejecucion' };
  dobles.sonda.mockResolvedValue({
    observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
    leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
    cerrar: async () => 'confirmado',
  });
  let bloqueo = false;
  dobles.sesion.mockResolvedValue({
    perdida: new AbortController().signal, validarDestino: async () => true,
    identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
    async intentarBloqueo() { bloqueo = true; return true; },
    async verificarBloqueo() { if (!bloqueo) throw new Error('Sin bloqueo'); },
    async liberarBloqueo() { bloqueo = false; },
    sinOtrosBackends: async () => true, cerrar: async () => undefined,
  });
  const canal = await conectarCanalControlPiloto(c.proceso);
  try {
    await canal.abrirSonda({ inventario: destinoPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
    const sesion = await canal.conectarControl(perfil, destinoPiloto);
    expect(dobles.fork).not.toHaveBeenCalled();
    await sesion.intentarBloqueo([0x454245, 1]);
    const marca = { destino, ejecucion: 'ejecucion', revision: 'revision' };
    const plan = { ejecucion: marca.ejecucion, destino, modo: 'test', capacidades: ['leer'],
      seleccion: ['tests/integration/catalogo-variedades.integration.test.ts'] } as const;
    const asignado = await canal.participante({ marca, sesion, solicitud: plan });
    expect(asignado.proceso).toEqual({ pid: 777, inicio: '9876' });
    await asignado.efectos.cargarSuite(plan.seleccion);
    const recorrido = canal.drenaje({ marca, sesion, solicitud: { ...plan, proceso: asignado.proceso } });
    await expect(recorrido.bloquearTrabajo()).resolves.toBe(confirmado ? 'confirmado' : 'incierto');
    expect(dobles.detenerEsbuild).toHaveBeenCalledOnce();
    if (confirmado) {
      await expect(recorrido.inspeccionarCatalogo(marca)).resolves.toMatchObject({ visibilidad: 'completa', activos: [] });
      await sesion.liberarBloqueo();
      await sesion.cerrar();
    }
  } finally { await canal.cerrarCanal(); }
});
