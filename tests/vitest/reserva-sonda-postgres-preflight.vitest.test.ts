import { expect, it, vi } from 'vitest';
import { abrirSondaPostgresPreflight, type ClienteSondaPreflight, type PuertosSondaPostgresPreflight } from '../../scripts/testing/sonda-postgres-preflight';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';

const inventario = {
  destino: { instancia: 'instancia-piloto', base: 'origen_test' },
  ruta: { host: 'db-test', puerto: 5432 }, direccionPostgres: '172.28.0.2',
  postgresPublicado: false, compartidoConDesarrollo: false, appPreexistenteActiva: false,
  esquemaPreparado: true, accesoRestringidoVigente: true, daemon: 'daemon-piloto', proyecto: 'piloto-uno',
  contenedor: 'postgres-uno', contenedorDestinoEfectivo: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
  miembros: ['postgres-uno', 'control-uno'], observadores: [],
} satisfies InventarioDocker;
const credenciales = { usuario: 'origen_test_app', password: 'secreto-simulado-no-real' } as const;
const identidad = { direccion: '172.28.0.2', puerto: 5432, base: 'origen_test', usuario: 'origen_test_app', soloLectura: true };

function caso() {
  const conectar = vi.fn<ClienteSondaPreflight['conectar']>(async () => undefined);
  const observarSesion = vi.fn<ClienteSondaPreflight['observarSesion']>(async () => identidad);
  const leerCatalogo = vi.fn<ClienteSondaPreflight['leerCatalogo']>(async () => ({ esquemaVerificado: true, catalogoVacio: true }));
  const cerrar = vi.fn<ClienteSondaPreflight['cerrar']>(async () => 'confirmado');
  const cliente: ClienteSondaPreflight = { conectar, observarSesion, leerCatalogo, cerrar };
  const crearCliente = vi.fn<PuertosSondaPostgresPreflight['crearCliente']>(() => cliente);
  return { abrir: () => abrirSondaPostgresPreflight(inventario, credenciales, { crearCliente }), crearCliente, conectar, observarSesion, leerCatalogo, cerrar };
}

it('CA-8: abre una conexión dedicada de solo lectura con credenciales explícitas al destino IP acreditado', async () => {
  const c = caso();
  const sonda = await c.abrir();
  expect(c.crearCliente).toHaveBeenCalledExactlyOnceWith({
    direccion: inventario.direccionPostgres, puerto: 5432, base: 'origen_test',
    usuario: 'origen_test_app', password: credenciales.password,
    dedicada: true, soloLectura: true, ssl: false,
  });
  await expect(sonda.observarSesion()).resolves.toEqual(identidad);
  expect(c.conectar).toHaveBeenCalledOnce();
});

it.each([
  { direccionPostgres: undefined }, { direccionPostgres: 'db-test' }, { postgresPublicado: true },
  { compartidoConDesarrollo: true }, { accesoRestringidoVigente: false },
] satisfies Partial<InventarioDocker>[])('CA-2/CA-8: no construye cliente ante inventario no acreditado (%j)', async cambio => {
  const c = caso();
  await expect(abrirSondaPostgresPreflight({ ...inventario, ...cambio }, credenciales, { crearCliente: c.crearCliente })).rejects.toThrow();
  expect(c.crearCliente).not.toHaveBeenCalled();
});

it.each([
  { usuario: '' }, { usuario: 'otro_rol' }, { password: '' }, { password: undefined },
] as const)('CA-8: exige rol de testing y contraseña explícita antes de crear el cliente (%j)', async cambio => {
  const c = caso();
  const entrada = { ...credenciales, ...cambio };
  await expect(abrirSondaPostgresPreflight(inventario, entrada, { crearCliente: c.crearCliente })).rejects.toThrow();
  expect(c.crearCliente).not.toHaveBeenCalled();
});

it.each([
  { direccion: '172.28.0.3' }, { puerto: 5433 }, { base: 'otra' },
  { usuario: 'otro_rol' }, { soloLectura: false }, undefined,
])('CA-8: rechaza identidad efectiva o privilegio incompatibles sin consultar catálogo (%j)', async evidencia => {
  const c = caso();
  c.observarSesion.mockResolvedValueOnce(evidencia);
  const sonda = await c.abrir();
  await expect(sonda.observarSesion()).resolves.toBe(evidencia);
  await expect(sonda.leerCatalogo()).rejects.toThrow();
  expect(c.leerCatalogo).not.toHaveBeenCalled();
  await sonda.cerrar();
});

it('CA-2: acredita esquema verificado y catálogo vacío por evidencia de solo lectura', async () => {
  const c = caso();
  const sonda = await c.abrir();
  await sonda.observarSesion();
  await expect(sonda.leerCatalogo()).resolves.toEqual({ esquemaVerificado: true, catalogoVacio: true });
});

it.each([
  { esquemaVerificado: false, catalogoVacio: true }, { esquemaVerificado: true, catalogoVacio: false },
  { catalogoVacio: true }, undefined,
])('CA-2: rechaza pruebas de esquema o catálogo incompletas (%j)', async evidencia => {
  const c = caso();
  c.leerCatalogo.mockResolvedValueOnce(evidencia);
  const sonda = await c.abrir();
  await sonda.observarSesion();
  await expect(sonda.leerCatalogo()).rejects.toThrow();
});

it('CA-11/CA-13: cierra una vez después de error y no filtra errores crudos', async () => {
  const c = caso();
  c.leerCatalogo.mockRejectedValueOnce(new Error('SQL y secreto de transporte'));
  const sonda = await c.abrir();
  await sonda.observarSesion();
  const error = await sonda.leerCatalogo().catch((causa: unknown) => causa);
  expect(error).toBeInstanceOf(Error);
  expect(String(error)).not.toContain('SQL y secreto de transporte');
  await sonda.cerrar();
  expect(c.cerrar).toHaveBeenCalledOnce();
});

it('CA-13: rechaza un cierre incierto y no permite abrir o consultar de nuevo', async () => {
  const c = caso();
  c.cerrar.mockResolvedValueOnce('incierto');
  const sonda = await c.abrir();
  await expect(sonda.cerrar()).rejects.toThrow();
  await expect(sonda.leerCatalogo()).rejects.toThrow();
  expect(c.cerrar).toHaveBeenCalledOnce();
});
