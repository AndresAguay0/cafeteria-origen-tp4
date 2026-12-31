import { expect, it, vi } from 'vitest';
import {
  crearPreflightPilotoDocker,
  type CustodiaRegistroPiloto, type PuertosPreflightPilotoDocker, type SondaPreflightPiloto,
} from '../../scripts/testing/preflight-piloto-docker';
import type { InventarioDocker, PerfilTesting } from '../../src/testing/reserva-exclusiva';

const directorio = '/var/lib/reserva-piloto/marcas';
const perfil = {
  tipo: 'docker', destino: { instancia: 'instancia-piloto', base: 'origen_test' },
  ruta: { host: 'db-test', puerto: 5432 }, daemon: 'daemon-piloto', proyecto: 'piloto-uno',
  contenedor: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
  miembros: ['postgres-uno', 'control-uno'], observadores: [],
} as const satisfies PerfilTesting;
const inventario = {
  destino: perfil.destino, ruta: perfil.ruta, daemon: perfil.daemon, proyecto: perfil.proyecto,
  contenedor: perfil.contenedor, contenedorDestinoEfectivo: perfil.contenedor,
  red: perfil.red, volumen: perfil.volumen, miembros: perfil.miembros, observadores: perfil.observadores,
  direccionPostgres: '172.28.0.2', postgresPublicado: false, esquemaPreparado: true,
  appPreexistenteActiva: false, compartidoConDesarrollo: false, accesoRestringidoVigente: true,
} satisfies InventarioDocker;
const custodia = {
  sistema: 'linux', filesystem: 'local', esDirectorio: true, rutaReal: directorio,
  propietarioUid: 1001, uidSupervisor: 1001, modo: 0o700,
  fueraDelCheckout: true, ajenoAlProyecto: true, expuestoAContenedores: false,
} satisfies CustodiaRegistroPiloto;
const sesion = { direccion: inventario.direccionPostgres, puerto: 5432, base: 'origen_test', soloLectura: true };

function escenario() {
  const traza: string[] = [];
  const observarSesion = vi.fn<SondaPreflightPiloto['observarSesion']>(async () => {
    traza.push('sesión');
    return sesion;
  });
  const leerCatalogo = vi.fn<SondaPreflightPiloto['leerCatalogo']>(async () => {
    traza.push('catálogo');
    return { esquemaVerificado: true, catalogoVacio: true };
  });
  const cerrar = vi.fn<SondaPreflightPiloto['cerrar']>(async () => {
    traza.push('cierre confirmado');
    return 'confirmado';
  });
  const observarCustodia = vi.fn<PuertosPreflightPilotoDocker['observarCustodia']>(async () => {
    traza.push('custodia');
    return custodia;
  });
  const abrirSonda = vi.fn<PuertosPreflightPilotoDocker['abrirSonda']>(async () => {
    traza.push('abrir');
    return { observarSesion, leerCatalogo, cerrar };
  });
  const preflight = crearPreflightPilotoDocker(directorio, { observarCustodia, abrirSonda });
  return {
    traza, observarCustodia, abrirSonda, observarSesion, leerCatalogo, cerrar,
    ejecutar: (observado: InventarioDocker = inventario) => preflight(perfil, 'ejecucion-uno', observado),
  };
}

it('CA-2/CA-8: acredita el inventario y usa una sola sonda de lectura hasta confirmar el cierre', async () => {
  const caso = escenario();
  await expect(caso.ejecutar()).resolves.toEqual({
    proyecto: perfil.proyecto,
    identidades: { postgres: perfil.contenedor, control: 'control-uno', red: perfil.red, volumen: perfil.volumen },
    registroHost: { custodiaAcreditada: true, filesystemLocal: true, permisosPrivados: true },
    esquemaVerificado: true, catalogoVacio: true,
  });
  expect(caso.observarCustodia).toHaveBeenCalledWith(directorio);
  expect(caso.abrirSonda).toHaveBeenCalledExactlyOnceWith({
    inventario, destino: perfil.destino, ruta: perfil.ruta,
    direccionPostgres: inventario.direccionPostgres, soloLectura: true,
  });
  expect(caso.traza).toEqual(['custodia', 'abrir', 'sesión', 'catálogo', 'cierre confirmado']);
});

it.each([
  { proyecto: 'otro' }, { daemon: 'otro' }, { contenedorDestinoEfectivo: 'otro' },
  { red: 'otra' }, { volumen: 'otro' }, { miembros: ['postgres-uno'] },
  { direccionPostgres: undefined }, { accesoRestringidoVigente: false },
] satisfies InventarioDocker[])('CA-2: rechaza inventario discordante o incompleto (%j) antes de comprobar la custodia o conectar', async cambio => {
  const caso = escenario();
  await expect(caso.ejecutar({ ...inventario, ...cambio })).rejects.toThrow();
  expect(caso.observarCustodia).not.toHaveBeenCalled();
  expect(caso.abrirSonda).not.toHaveBeenCalled();
});

it.each([
  { sistema: 'win32' }, { filesystem: 'remoto' }, { filesystem: undefined },
  { modo: 0o750 }, { propietarioUid: 2000 }, { rutaReal: '/otro/directorio' }, { esDirectorio: false },
  { fueraDelCheckout: false }, { ajenoAlProyecto: false }, { expuestoAContenedores: true },
] satisfies CustodiaRegistroPiloto[])('CA-2/CA-13: custodia incompatible o incompleta (%j) impide abrir la sonda', async cambio => {
  const caso = escenario();
  caso.observarCustodia.mockResolvedValueOnce({ ...custodia, ...cambio });
  await expect(caso.ejecutar()).rejects.toThrow();
  expect(caso.observarCustodia).toHaveBeenCalledOnce();
  expect(caso.abrirSonda).not.toHaveBeenCalled();
});

it.each([
  { direccion: '172.28.0.3' }, { puerto: 5433 }, { base: 'otra-base' }, { soloLectura: false }, {},
])('CA-8: sesión incompatible o no acreditada (%j) se cierra sin leer el catálogo', async evidencia => {
  const caso = escenario();
  caso.observarSesion.mockResolvedValueOnce(evidencia);
  await expect(caso.ejecutar()).rejects.toThrow();
  expect(caso.leerCatalogo).not.toHaveBeenCalled();
  expect(caso.cerrar).toHaveBeenCalledOnce();
});

it.each([
  { esquemaVerificado: false, catalogoVacio: true },
  { esquemaVerificado: true, catalogoVacio: false },
  { esquemaVerificado: true }, undefined,
])('CA-2/CA-8: evidencia de catálogo insuficiente (%j) no se acredita y la sonda se cierra', async evidencia => {
  const caso = escenario();
  caso.leerCatalogo.mockResolvedValueOnce(evidencia);
  await expect(caso.ejecutar()).rejects.toThrow();
  expect(caso.leerCatalogo).toHaveBeenCalledOnce();
  expect(caso.cerrar).toHaveBeenCalledOnce();
});

it('CA-11/CA-13: un fallo de lectura intenta cerrar y no expone el detalle del transporte', async () => {
  const caso = escenario();
  const detalle = 'detalle interno de la conexión simulada';
  caso.leerCatalogo.mockRejectedValueOnce(new Error(detalle));
  const error = await caso.ejecutar().catch((causa: unknown) => causa);
  expect(error).toBeInstanceOf(Error);
  expect(String(error)).not.toContain(detalle);
  expect(caso.cerrar).toHaveBeenCalledOnce();
});

it('CA-13: incluso con esquema y catálogo válidos, un cierre incierto impide acreditar el destino', async () => {
  const caso = escenario();
  caso.cerrar.mockResolvedValueOnce('incierto');
  await expect(caso.ejecutar()).rejects.toThrow();
  expect(caso.leerCatalogo).toHaveBeenCalledOnce();
  expect(caso.cerrar).toHaveBeenCalledOnce();
});
