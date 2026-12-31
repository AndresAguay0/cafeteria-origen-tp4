import { expect, it, vi } from 'vitest';
import {
  crearObservadorCustodiaRegistroLinux,
  type EvidenciaDirectorioRegistro,
  type EvidenciaMontajesProyecto,
  type PuertosCustodiaRegistroLinux,
} from '../../scripts/testing/custodia-registro-piloto';

const ruta = '/var/lib/reserva-piloto/marcas';
const proyecto = 'piloto-uno';
const evidencia = {
  sistema: 'linux', uidEfectivo: 1001, rutaSolicitada: ruta, rutaReal: ruta,
  existe: true, esDirectorio: true, tieneEnlacesSimbolicos: false, filesystem: 'local',
  propietarioUid: 1001, modo: 0o700, fueraDelCheckout: true, ajenoAlProyecto: true,
} satisfies EvidenciaDirectorioRegistro;
const montajes = { inventarioCompleto: true, rutasHostMontadas: ['/var/lib/postgresql/data'] } satisfies EvidenciaMontajesProyecto;

function caso() {
  const inspeccionarDirectorio = vi.fn<PuertosCustodiaRegistroLinux['inspeccionarDirectorio']>(async () => evidencia);
  const observarMontajesProyecto = vi.fn<PuertosCustodiaRegistroLinux['observarMontajesProyecto']>(async () => montajes);
  const observar = crearObservadorCustodiaRegistroLinux(ruta, proyecto, { inspeccionarDirectorio, observarMontajesProyecto });
  return { observar, inspeccionarDirectorio, observarMontajesProyecto };
}

it('CA-13: acredita directorio real local, propietario efectivo y modo privado fuera del checkout y proyecto', async () => {
  const c = caso();
  await expect(c.observar(ruta)).resolves.toEqual({
    sistema: 'linux', filesystem: 'local', esDirectorio: true, rutaReal: ruta,
    propietarioUid: 1001, uidSupervisor: 1001, modo: 0o700,
    fueraDelCheckout: true, ajenoAlProyecto: true, expuestoAContenedores: false,
  });
  expect(c.inspeccionarDirectorio).toHaveBeenCalledExactlyOnceWith(ruta);
  expect(c.observarMontajesProyecto).toHaveBeenCalledExactlyOnceWith(proyecto);
});

it.each([
  { sistema: 'win32' }, { uidEfectivo: undefined }, { propietarioUid: 2000 }, { modo: 0o750 },
  { filesystem: 'remoto' }, { filesystem: 'desconocido' }, { rutaReal: '/var/lib/otro' },
  { rutaSolicitada: '/otra' }, { existe: false }, { esDirectorio: false },
  { tieneEnlacesSimbolicos: true }, { fueraDelCheckout: false }, { ajenoAlProyecto: false },
] satisfies EvidenciaDirectorioRegistro[])('CA-13: rechaza evidencia incompleta o insegura del directorio (%j)', async cambio => {
  const c = caso();
  c.inspeccionarDirectorio.mockResolvedValueOnce({ ...evidencia, ...cambio });
  await expect(c.observar(ruta)).rejects.toThrow();
});

it.each([
  undefined,
  { inventarioCompleto: false, rutasHostMontadas: [] },
  { inventarioCompleto: true },
  { inventarioCompleto: true, rutasHostMontadas: [ruta] },
] satisfies (EvidenciaMontajesProyecto | undefined)[])('CA-13: rechaza inventario de montajes ausente, incompleto o que expone el registro (%j)', async observacion => {
  const c = caso();
  c.observarMontajesProyecto.mockResolvedValueOnce(observacion);
  await expect(c.observar(ruta)).rejects.toThrow();
});

it('CA-13: no atribuye custodia cuando la inspección del host falla', async () => {
  const c = caso();
  c.inspeccionarDirectorio.mockRejectedValueOnce(new Error('detalle host sensible'));
  const error = await c.observar(ruta).catch((causa: unknown) => causa);
  expect(error).toBeInstanceOf(Error);
  expect(String(error)).not.toContain('detalle host sensible');
  expect(c.observarMontajesProyecto).not.toHaveBeenCalled();
});
