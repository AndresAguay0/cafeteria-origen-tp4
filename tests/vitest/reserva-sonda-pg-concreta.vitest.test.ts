import { afterEach, expect, it, vi } from 'vitest';
import type { ClientConfig } from 'pg';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { CredencialesSondaPreflight } from '../../scripts/testing/sonda-postgres-preflight';

const inventario = {
  destino: { instancia: 'instancia-piloto', base: 'origen_test' },
  ruta: { host: 'db-test', puerto: 5432 }, direccionPostgres: '172.28.0.2',
  postgresPublicado: false, compartidoConDesarrollo: false, appPreexistenteActiva: false,
  esquemaPreparado: true, accesoRestringidoVigente: true, daemon: 'daemon-uno', proyecto: 'piloto-uno',
  contenedor: 'postgres-uno', contenedorDestinoEfectivo: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
  miembros: ['postgres-uno', 'control-uno'], observadores: [],
} satisfies InventarioDocker;
const credenciales = { usuario: 'origen_test_app', password: 'valor-ficticio-de-prueba' };
const identidad = {
  direccion: inventario.direccionPostgres, puerto: 5432, base: 'origen_test',
  usuario: 'origen_test_app', usuarioSesion: 'origen_test_app', soloLectura: true,
};
const tablas = ['usuarios', 'productos', 'pedidos', 'pedido_items', 'comentarios'];
const inicioLectura = /^BEGIN\b.*\bREAD ONLY\b/i;
const esquema = /pg_catalog\.pg_class|information_schema\.tables/i;
const catalogo = /\bFROM\s+public\.productos\b/i;
const interno = 'detalle interno simulado del driver';
type Fila = Record<string, unknown>;

async function preparar() {
  vi.resetModules();
  const conectar = vi.fn(async () => undefined);
  const cerrar = vi.fn<() => Promise<void>>(async () => undefined);
  const configuraciones: ClientConfig[] = [];
  let sesion: Fila[] = [identidad];
  let relaciones = tablas.map(tabla => ({ esquema: 'public', tabla }));
  let vacio: unknown = true;
  const query = vi.fn(async (sql: string): Promise<{ rows: Fila[] }> => {
    if (inicioLectura.test(sql.trim()) || /^ROLLBACK\b/i.test(sql.trim())) return { rows: [] };
    if (/inet_server_addr\s*\(/i.test(sql)) return { rows: sesion };
    if (esquema.test(sql)) return { rows: relaciones };
    if (catalogo.test(sql)) return { rows: [{ catalogoVacio: vacio }] };
    throw new Error(interno);
  });
  class ClientSimulado {
    readonly connect = conectar;
    readonly end = cerrar;
    readonly query = query;
    on(_evento: string, _listener: (...args: unknown[]) => void) { return this; }
    constructor(configuracion: ClientConfig) { configuraciones.push(configuracion); }
  }
  vi.doMock('pg', () => ({ Client: ClientSimulado, default: { Client: ClientSimulado } }));
  const modulo = await import('../../scripts/testing/sonda-postgres-preflight');
  const puertos = modulo.crearPuertosPgSondaPreflight();
  return {
    abrir: (observado: InventarioDocker = inventario, acceso: CredencialesSondaPreflight = credenciales) =>
      modulo.abrirSondaPostgresPreflight(observado, acceso, puertos),
    configurarSesion: (filas: Fila[]) => { sesion = filas; },
    quitarTabla: () => { relaciones = relaciones.filter(fila => fila.tabla !== 'pedido_items'); },
    configurarVacio: (valor: unknown) => { vacio = valor; },
    configuraciones, conectar, cerrar, query,
    sql: () => query.mock.calls.map(([sql]) => sql.trim()),
  };
}

afterEach(() => {
  vi.doUnmock('pg');
  vi.resetModules();
});

it('CA-2/CA-8/CA-12: acredita sesión en una transacción de solo lectura antes de consultar el DDL y productos', async () => {
  const c = await preparar();
  const sonda = await c.abrir();
  await expect(sonda.observarSesion()).resolves.toMatchObject({
    direccion: identidad.direccion, puerto: identidad.puerto, base: identidad.base,
    usuario: identidad.usuario, soloLectura: true,
  });
  await expect(sonda.leerCatalogo()).resolves.toEqual({ esquemaVerificado: true, catalogoVacio: true });
  await expect(sonda.cerrar()).resolves.toBe('confirmado');
  expect(c.configuraciones).toEqual([expect.objectContaining({
    host: inventario.direccionPostgres, port: 5432, database: 'origen_test',
    user: credenciales.usuario, password: credenciales.password,
  })]);
  const [begin, verificar, verificarEsquema, verificarCatalogo] = c.sql();
  expect(begin).toMatch(inicioLectura);
  for (const expresion of [/inet_server_addr/i, /inet_server_port/i, /current_database/i,
    /current_user/i, /session_user/i, /transaction_read_only/i]) expect(verificar).toMatch(expresion);
  expect(verificarEsquema).toMatch(esquema);
  expect(verificarCatalogo).toMatch(catalogo);
  expect(c.conectar).toHaveBeenCalledOnce();
  expect(c.cerrar).toHaveBeenCalledOnce();
});

it.each([
  [{ direccionPostgres: undefined }, credenciales],
  [{ direccionPostgres: 'db-test' }, credenciales],
  [{}, { usuario: 'postgres', password: credenciales.password }],
  [{}, { usuario: credenciales.usuario }],
] satisfies [InventarioDocker, CredencialesSondaPreflight][])(
  'CA-8: no construye pg.Client si faltan IP o credenciales del rol autorizado (%j)', async (cambio, acceso) => {
    const c = await preparar();
    await expect(c.abrir({ ...inventario, ...cambio }, acceso)).rejects.toThrow();
    expect(c.configuraciones).toHaveLength(0);
  },
);

it.each([
  [{ ...identidad, direccion: '172.28.0.3' }],
  [{ ...identidad, puerto: 5433 }],
  [{ ...identidad, base: 'otra' }],
  [{ ...identidad, usuario: 'otro' }],
  [{ ...identidad, usuarioSesion: 'otro' }],
  [{ ...identidad, soloLectura: false }],
  [identidad, identidad],
].map(filas => ({ filas })))('CA-8: identidad de sesión incompatible o ambigua impide leer el catálogo (%j)', async ({ filas }) => {
  const c = await preparar();
  c.configurarSesion(filas);
  await expect((async () => {
    const sonda = await c.abrir();
    try {
      await sonda.observarSesion();
      await sonda.leerCatalogo();
    } finally { await sonda.cerrar(); }
  })()).rejects.toThrow();
  expect(c.sql().some(sql => esquema.test(sql) || catalogo.test(sql))).toBe(false);
  expect(c.cerrar).toHaveBeenCalledOnce();
});

it.each(['tabla ausente', 'catálogo no vacío', 'respuesta ambigua', 'error del driver'])(
  'CA-2/CA-11/CA-13: %s impide acreditar y cierra sin divulgar el error', async fallo => {
    const c = await preparar();
    const sonda = await c.abrir();
    await sonda.observarSesion();
    if (fallo === 'tabla ausente') c.quitarTabla();
    if (fallo === 'catálogo no vacío') c.configurarVacio(false);
    if (fallo === 'respuesta ambigua') c.configurarVacio('true');
    if (fallo === 'error del driver') c.query.mockRejectedValueOnce(new Error(interno));
    const resultado = sonda.leerCatalogo();
    await expect(resultado).rejects.toThrow();
    await expect(resultado).rejects.not.toThrow(interno);
    await expect(sonda.cerrar()).resolves.toBe('confirmado');
    expect(c.cerrar).toHaveBeenCalledOnce();
  },
);

it('CA-13: si falla la apertura se intenta cerrar el mismo cliente', async () => {
  const c = await preparar();
  c.conectar.mockRejectedValueOnce(new Error(interno));
  const apertura = c.abrir();
  await expect(apertura).rejects.toThrow();
  await expect(apertura).rejects.not.toThrow(interno);
  expect(c.cerrar).toHaveBeenCalledOnce();
  expect(c.query).not.toHaveBeenCalled();
});

it('CA-13: si el driver no confirma el cierre se rechaza sin reintentar', async () => {
  const c = await preparar();
  const sonda = await c.abrir();
  c.cerrar.mockRejectedValueOnce(new Error(interno));
  await expect(sonda.cerrar()).rejects.toThrow();
  await expect(sonda.cerrar()).rejects.not.toThrow(interno);
  expect(c.cerrar).toHaveBeenCalledOnce();
});
