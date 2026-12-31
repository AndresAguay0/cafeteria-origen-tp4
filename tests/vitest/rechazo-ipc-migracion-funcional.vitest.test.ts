import { fork } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { crearAlmacenMarcasDisco } from '../../scripts/testing/almacen-marcas-disco';
import { abrirCustodiaLocal } from '../../scripts/testing/custodia-postgres-local';
import { ejecutarMigracionFuncionalLocal } from '../../scripts/testing/runner-funcional-local';
import { conectarSesionControl } from '../../scripts/testing/sesion-control';
import { abrirAmbitoLinux } from '../../scripts/testing/vigilancia-local-linux';
import { ambitoMigracionFuncional } from '../adopcion-reserva-migracion-funcional-tp4';
import { titulosMigracion } from '../migracion-funcional-recorrido';

vi.mock('node:child_process', async importar => ({ ...await importar<typeof import('node:child_process')>(), fork: vi.fn() }));
vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: vi.fn() }));
vi.mock('../../scripts/testing/custodia-postgres-local', async importar => ({
  ...await importar<typeof import('../../scripts/testing/custodia-postgres-local')>(), abrirCustodiaLocal: vi.fn(),
}));
vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: vi.fn() }));
vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresControlLocal: vi.fn() }));
vi.mock('../../scripts/testing/vigilancia-local-linux', () => ({ abrirAmbitoLinux: vi.fn() }));

it('CA-AM-7, CA-AM-9 y CA-AM-10: acepta persistencia tras CA-3 y conserva evidencia y marca si se deniega la siguiente lectura', async () => {
  const perfil = { tipo: 'local', ambito: ambitoMigracionFuncional, servicio: 'postgres-prueba',
    destino: { instancia: 'instancia-prueba', base: 'origen_test' }, ruta: { host: '127.0.0.1', puerto: 15432 } } as const;
  const identidad = { pid: 21, inicio: 'inicio-prueba' };
  const verificar = async () => {};
  const traza: string[] = [];
  const retiro = vi.fn(async () => 'retirada' as const);
  let documento: string | undefined;
  vi.mocked(crearAlmacenMarcasDisco).mockReturnValue({
    async crearExclusiva(_clave, nueva) { documento = nueva; return 'creada'; },
    async leer() { return documento ? { estado: 'presente', documento } : { estado: 'ausente' }; },
    retirarSiIgual: retiro,
  });
  vi.mocked(abrirCustodiaLocal).mockResolvedValue({ sistema: 'linux', perfil,
    participante: { uid: 1001, gid: 1001 }, registro: 'registro-simulado',
    inventario: { ...perfil, accesoExternoObservable: false, accesoRestringidoVigente: true, esquemaPreparado: true },
    verificar, vigenteAhora: () => true,
  });
  vi.mocked(abrirAmbitoLinux).mockResolvedValue({ perdida: new AbortController().signal, verificar,
    confirmar: async () => true, admitir: async () => identidad, ejecutar: async () => false,
    opcionesFork: { execPath: 'simulado', execArgv: [] },
  });

  const peticiones = [
    { proposito: 'acreditar' }, { proposito: 'escuchar' },
    ...titulosMigracion.slice(0, 3).map(nombre => ({ proposito: 'resultado-migracion',
      resultadoMigracion: { nombre, aprobado: true, omitido: false, nivel: 0 } })),
    { proposito: 'vigencia' }, { proposito: 'peticion' },
    { proposito: 'vigencia' }, { proposito: 'persistencia' },
    { proposito: 'vigencia' }, { proposito: 'persistencia', detalle: 'dato-no-publicable' },
  ];
  let cursor = 0;
  vi.mocked(conectarSesionControl).mockResolvedValue({
    perdida: new AbortController().signal, identidadBackend: () => ({ pid: 22, inicio: 'control-prueba' }),
    validarDestino: async () => true, verificarBloqueo: verificar, intentarBloqueo: async () => true,
    sinOtrosBackends: async () => true,
    async backendsParticipante() {
      if (cursor === peticiones.length) throw new Error('detalle-de-control-no-publicable');
      return [];
    },
    liberarBloqueo: verificar, cerrar: verificar,
  });

  const acuses: string[] = [];
  const proceso = Object.assign(new EventEmitter(), {
    pid: identidad.pid, connected: true,
    send(mensaje: { id?: number }, confirmar: (error: null) => void) {
      if (mensaje.id !== undefined) acuses.push(peticiones[mensaje.id - 1].proposito);
      confirmar(null);
      queueMicrotask(() => {
        const peticion = peticiones[cursor];
        if (peticion) proceso.emit('message', { ...peticion, id: ++cursor });
        else proceso.emit('close', 0, null);
      });
      return true;
    },
    disconnect() { proceso.connected = false; traza.push('desconexión'); proceso.emit('disconnect'); },
    kill(senal: string) { traza.push(senal); proceso.emit('close', null, senal); return true; },
  });
  vi.mocked(fork).mockImplementation(() => proceso as unknown as ReturnType<typeof fork>);
  const salida = vi.spyOn(console, 'log').mockImplementation(mensaje => traza.push(mensaje));
  const error = vi.spyOn(console, 'error').mockImplementation(mensaje => traza.push(mensaje));
  const precargas = process.execArgv;
  process.execArgv = ['--import', 'tsx'];
  try {
    expect(await ejecutarMigracionFuncionalLocal({
      NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '15432', DB_NAME: 'origen_test',
      DB_USER: 'origen_test_app', DB_PASSWORD: 'base-simulada', SESSION_SECRET: 'sesion-simulada',
      ORIGEN_RESERVA_LOCAL: 'constancia-simulada',
    })).toBe(false);
    expect(acuses).toEqual(peticiones.slice(0, -1).map(({ proposito }) => proposito));
    expect(documento).toBeDefined();
    expect(retiro).not.toHaveBeenCalled();
    expect(traza).toEqual([
      ...titulosMigracion.slice(0, 3).map(nombre => `${nombre} · aprobado`),
      'Migración funcional · rechazo IPC · backends · persistencia · último resultado CA-3',
      'desconexión', 'SIGKILL', 'La activación funcional local no se completó.',
    ]);
  } finally {
    process.execArgv = precargas;
    salida.mockRestore();
    error.mockRestore();
  }
});
