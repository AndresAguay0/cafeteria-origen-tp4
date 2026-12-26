import { expect, it, vi } from 'vitest';
import * as registro from '../../scripts/testing/registro-seguridad-tp4';
import { contratoCubreSeleccion, copiarInventarioAutorizado } from '../../scripts/testing/admision-seguridad';
import { acreditarGrafoTp4 } from '../../scripts/testing/grafo-seguridad-tp4';
import * as autenticacion from '../autenticacion-tp4-reservada';
import type { Sesion } from '../../src/tipos';

const seleccion = {
  cambio: 'migracion-csrf-token-graphql',
  archivo: 'tests/reservados/seguridad-csrf-ca31.test.ts',
  bloque: 'Seguridad · Migración CSRF reservada',
  capacidades: ['imagenes-ruta'], revision: 'a'.repeat(40), perfil: 'privado',
};

it('CA-27: reconoce exclusivamente el inventario de CA-31 y bloquea el grafo pendiente antes de leer', async () => {
  expect(contratoCubreSeleccion(seleccion)).toBe(true);
  const inventario = registro.inventarioSeguridadCa31(seleccion)!;
  expect(inventario.map(caso => caso.criterio)).toEqual(['CA-31']);
  expect(copiarInventarioAutorizado(seleccion, inventario)).toEqual(inventario);
  expect(copiarInventarioAutorizado(seleccion, [...inventario, ...inventario])).toBeUndefined();
  expect(contratoCubreSeleccion({ ...seleccion, cambio: registro.cambioTp4 })).toBe(false);
  const leer = vi.fn();
  expect(await acreditarGrafoTp4(seleccion, leer, new AbortController().signal)).toBeUndefined();
  expect(leer).not.toHaveBeenCalled();
});

function sesiones() {
  const usuario = { id: 1, username: 'fx_propio', rol: 'admin' as const, nombre: null };
  const almacen = new Map<string, Sesion>();
  const control = autenticacion.controlSesionesCa31(almacen, usuario);
  function alta(sid: string) {
    almacen.set(sid, { usuario, csrfToken: sid, creadaEn: Date.now(), expiraEn: null });
  }
  return { control, alta, almacen };
}

it('CA-28: atribuye una sesión distinta a cada login y conserva ambas vigentes', () => {
  const { control, alta } = sesiones();
  const primera = control.iniciar();
  alta('A');
  expect(primera.confirmar('A')[0]).toBe('A');
  const segunda = control.iniciar();
  alta('B');
  expect(segunda.confirmar('B')[0]).toBe('B');
  expect(control.comprobar().map(([sid]) => sid)).toEqual(['A', 'B']);
});

it('CA-30: concilia un alta sin respuesta y rechaza duplicados o residuos', () => {
  const { control, alta, almacen } = sesiones();
  const primera = control.iniciar();
  alta('A');
  expect(primera.confirmar()[0]).toBe('A');
  const segunda = control.iniciar();
  alta('B');
  expect(() => segunda.confirmar('A')).toThrow();
  expect(() => control.comprobarBaja()).toThrow();
  expect([...almacen.keys()]).toEqual(['A', 'B']);
});

it('CA-29: espera el trabajo asociado antes de entregar la respuesta y retiene si el fin es incierto', async () => {
  let terminar!: () => void;
  const trabajo = new Promise<void>(resolver => { terminar = resolver; });
  const retener = vi.fn();
  const observarArbol = vi.fn();
  const enviar = vi.fn(async () => 'respuesta');
  const pendiente = autenticacion.esperarPeticionCa31(enviar, () => trabajo, retener).then(observarArbol);
  await Promise.resolve();
  expect(observarArbol).not.toHaveBeenCalled();
  expect(retener).not.toHaveBeenCalled();
  terminar();
  await pendiente;
  expect(observarArbol).toHaveBeenCalledWith('respuesta');

  const original = new Error('respuesta perdida');
  const drenaje = new Error('trabajo incierto');
  await expect(autenticacion.esperarPeticionCa31(async () => { throw original; },
    async () => { throw drenaje; }, retener)).rejects.toMatchObject({ errors: [original, drenaje] });
  expect(retener).toHaveBeenCalledOnce();
});
