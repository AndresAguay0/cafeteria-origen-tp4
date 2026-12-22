import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClienteSesionControl, ConfiguracionConexionControl, DestinoSesionControl } from '../../scripts/testing/sesion-control';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';

const destino = {
  destino: { instancia: 'instancia-test', base: 'origen_test' },
  ruta: { host: 'db-test', puerto: 5432 },
  usuario: 'origen_test_app',
  password: 'credencial-simulada-no-real',
} satisfies DestinoSesionControl;

const inventario = {
  destino: destino.destino,
  ruta: destino.ruta,
  daemon: 'daemon-simulado', proyecto: 'proyecto-test', contenedor: 'postgres-test',
  red: 'red-privada', volumen: 'volumen-test', miembros: ['postgres-test'], observadores: [],
  contenedorDestinoEfectivo: 'postgres-test', postgresPublicado: false,
  compartidoConDesarrollo: false, esquemaPreparado: true, accesoRestringidoVigente: true,
  appPreexistenteActiva: false,
  direccionPostgres: '172.28.0.2',
} satisfies InventarioDocker;

interface RespuestaDestino {
  readonly host: string | null;
  readonly puerto: number | null;
  readonly base: string;
}

interface ClienteSimulado {
  readonly connect: ReturnType<typeof vi.fn>;
  readonly end: ReturnType<typeof vi.fn>;
  readonly query: ReturnType<typeof vi.fn>;
  readonly on: ReturnType<typeof vi.fn>;
}

function diferida() {
  let resolver: () => void = () => { throw new Error('Promesa sin inicializar'); };
  const promesa = new Promise<void>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

async function prepararTransporte(
  respuesta: unknown = {
    host: '172.28.0.2',
    puerto: 5432,
    base: 'origen_test',
  },
  inventarioControl: InventarioDocker = inventario,
) {
  vi.resetModules();
  const clientes: ClienteSimulado[] = [];
  const configuraciones: unknown[] = [];
  class ClientSimulado {
    readonly connect = vi.fn(async () => undefined);
    readonly end = vi.fn(async () => undefined);
    readonly query = vi.fn(async () => ({ rows: [respuesta] }));
    readonly on = vi.fn((_evento: string, _listener: () => void) => undefined);
    constructor(config: unknown) { configuraciones.push(config); clientes.push(this); }
  }
  vi.doMock('pg', () => ({ Client: ClientSimulado, default: { Client: ClientSimulado } }));
  const modulo = await import('../../scripts/testing/transporte-postgres-sesion-control');
  const puertos = modulo.crearPuertosPostgresSesionControl(inventarioControl);
  const configuracion = {
    ...destino, dedicada: true, options: '-c default_transaction_read_only=on',
  } satisfies ConfiguracionConexionControl;
  return { puertos, clientes, configuraciones, configuracion };
}

async function crearTransporte(
  respuesta: unknown = {
    host: '172.28.0.2',
    puerto: 5432,
    base: 'origen_test',
  },
  inventarioControl: InventarioDocker = inventario,
) {
  const preparado = await prepararTransporte(respuesta, inventarioControl);
  const { puertos, clientes, configuraciones, configuracion } = preparado;
  const cliente = puertos.crearCliente(configuracion);
  return { puertos, cliente, clientes, configuraciones };
}

beforeEach(() => { vi.resetModules(); vi.doUnmock('pg'); });
afterEach(() => { vi.useRealTimers(); });

describe('transporte PostgreSQL de sesión de control (RED aislado)', () => {
  it('control 2.2: construye un único pg.Client dedicado con lectura explícita y sin activar reconexión', async () => {
    const caso = await crearTransporte();
    expect(caso.clientes).toHaveLength(1);
    expect(caso.configuraciones).toEqual([expect.objectContaining({
      host: 'db-test', port: 5432, database: 'origen_test', user: 'origen_test_app',
      password: 'credencial-simulada-no-real',
      options: '-c default_transaction_read_only=on',
    })]);
    await caso.cliente.connect();
    expect(caso.clientes[0]?.connect).toHaveBeenCalledTimes(1);
  });

  it('control 2.2: acredita dirección, puerto y current_database desde la sesión efectiva', async () => {
    const caso = await crearTransporte();
    await caso.cliente.connect();
    await expect(caso.cliente.identificarDestino()).resolves.toEqual({ destino: destino.destino, ruta: destino.ruta });
    expect(caso.clientes[0]?.query).toHaveBeenCalledTimes(1);
    const [sql, parametros] = caso.clientes[0]?.query.mock.calls[0] ?? [];
    expect(String(sql)).toContain('inet_server_addr()');
    expect(String(sql)).toContain('inet_server_port()');
    expect(String(sql)).toContain('current_database()');
    expect(parametros).toBeUndefined();
  });

  it.each([
    ['host efectivo discordante', { host: 'otro-host', puerto: 5432, base: 'origen_test' }],
    ['puerto efectivo discordante', { host: 'db-test', puerto: 55432, base: 'origen_test' }],
    ['base efectiva discordante', { host: 'db-test', puerto: 5432, base: 'otra_base' }],
    ['dirección no observable', { host: null, puerto: 5432, base: 'origen_test' }],
    ['puerto no observable', { host: 'db-test', puerto: null, base: 'origen_test' }],
    ['respuesta ambigua', [{ host: 'db-test', puerto: 5432, base: 'origen_test' }, { host: 'db-test', puerto: 5432, base: 'origen_test' }]],
  ])('control 2.2: no acredita %s contra el inventario Docker del supervisor', async (_caso, respuesta) => {
    const caso = await crearTransporte(respuesta);
    await caso.cliente.connect();
    await expect(caso.cliente.identificarDestino()).resolves.toBeUndefined();
  });

  it('control 2.2: una consulta de evidencia fallida no cae a la ruta solicitada como valor por defecto', async () => {
    const caso = await crearTransporte();
    await caso.cliente.connect();
    caso.clientes[0]!.query.mockRejectedValueOnce(new Error('fallo de catálogo simulado'));
    await expect(caso.cliente.identificarDestino()).resolves.toBeUndefined();
  });

  it('control 2.2: propaga señales de pérdida y no registra reconexiones al perder el socket', async () => {
    const caso = await crearTransporte();
    const errores = new Set<() => void>();
    caso.clientes[0]!.on.mockImplementation((evento: string, listener: () => void) => {
      if (evento === 'error') errores.add(listener);
    });
    const cliente = caso.cliente as ClienteSesionControl & { on: ClienteSesionControl['on'] };
    const perdida = vi.fn();
    cliente.on('error', perdida);
    for (const listener of errores) listener();
    expect(perdida).toHaveBeenCalledTimes(1);
    expect(caso.clientes[0]?.connect).toHaveBeenCalledTimes(0);
  });

  it('control 2.2: vigila mediante el programador inyectado y detiene la vigilancia al cerrar', async () => {
    const caso = await crearTransporte();
    vi.useFakeTimers();
    const verificar = vi.fn(async () => undefined);
    const cancelar = caso.puertos.programarVerificacion(verificar);
    await vi.advanceTimersByTimeAsync(1000);
    expect(verificar).toHaveBeenCalledTimes(1);
    cancelar();
    await vi.advanceTimersByTimeAsync(1000);
    expect(verificar).toHaveBeenCalledTimes(1);
  });

  it('control 2.2: espera confirmación de end antes de resolver el cierre', async () => {
    const caso = await crearTransporte();
    const cierre = diferida();
    caso.clientes[0]!.end.mockReturnValueOnce(cierre.promesa);
    let confirmado = false;
    const pendiente = caso.cliente.end().then(() => { confirmado = true; });
    await Promise.resolve();
    expect(confirmado).toBe(false);
    cierre.resolver();
    await pendiente;
    expect(confirmado).toBe(true);
  });
});

describe('CA-8: credenciales explícitas del transporte PostgreSQL', () => {
  it.each([
    ['ausente', { password: undefined }],
    ['vacía', { password: '' }],
    ['rol no autorizado', { usuario: 'origen_test_control' }],
  ])('rechaza credencial %s antes de construir pg.Client', async (_caso, reemplazos) => {
    const preparado = await prepararTransporte();
    const configuracion = { ...preparado.configuracion, ...reemplazos } as ConfiguracionConexionControl;
    let error: unknown;
    try {
      preparado.puertos.crearCliente(configuracion);
    } catch (observado) {
      error = observado;
    }
    expect(error).toBeInstanceOf(Error);
    expect(preparado.clientes).toHaveLength(0);
    expect(String(error)).not.toContain('credencial-simulada-no-real');
  });

  it('CA-8: pasa la contraseña explícita al cliente sin usar los fallbacks de pg', async () => {
    const preparado = await crearTransporte();
    expect(preparado.configuraciones[0]).toEqual(expect.objectContaining({
      user: 'origen_test_app',
      password: 'credencial-simulada-no-real',
    }));
  });
});

describe('CA-2 y CA-8: evidencia efectiva del transporte PostgreSQL', () => {
  const inventarioConDireccion = {
    ...inventario,
    direccionPostgres: '172.28.0.2',
  };

  it('CA-8: acredita la IP efectiva observada por Docker', async () => {
    const caso = await crearTransporte({
      host: '172.28.0.2',
      puerto: 5432,
      base: 'origen_test',
    }, inventarioConDireccion);

    await caso.cliente.connect();

    await expect(
      caso.cliente.identificarDestino()
    ).resolves.toEqual({
      destino: destino.destino,
      ruta: destino.ruta,
    });
  });

  it('CA-8: un alias DNS no acredita la dirección efectiva', async () => {
    const caso = await crearTransporte({
      host: 'db-test',
      puerto: 5432,
      base: 'origen_test',
    }, inventarioConDireccion);

    await caso.cliente.connect();

    await expect(
      caso.cliente.identificarDestino()
    ).resolves.toBeUndefined();
  });

  it('CA-8: rechaza una dirección efectiva diferente', async () => {
    const caso = await crearTransporte({
      host: '172.28.0.3',
      puerto: 5432,
      base: 'origen_test',
    }, inventarioConDireccion);

    await caso.cliente.connect();

    await expect(
      caso.cliente.identificarDestino()
    ).resolves.toBeUndefined();
  });

  it('CA-8: rechaza una IP sin evidencia autorizada antes de conectar', async () => {
    const inventarioSinDireccion = {
      ...inventario,
      direccionPostgres: undefined,
    };

    await expect(crearTransporte({
      host: '172.28.0.2',
      puerto: 5432,
      base: 'origen_test',
    }, inventarioSinDireccion)).rejects.toThrow(
      'La sesión de control no coincide con la evidencia Docker autorizada.'
    );
  });
});
