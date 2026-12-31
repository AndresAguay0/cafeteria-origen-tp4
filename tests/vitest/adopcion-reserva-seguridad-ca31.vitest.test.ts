import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import * as registro from '../../scripts/testing/registro-seguridad-tp4';
import { contratoCubreSeleccion, copiarInventarioAutorizado } from '../../scripts/testing/admision-seguridad';
import { acreditarGrafoTp4, modulosSeguridadTp4 } from '../../scripts/testing/grafo-seguridad-tp4';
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

it('CA-27: conserva el inventario y la constancia propios de CA-73 y CA-74', async () => {
  const { inventarioSeguridadDocker, leerConstanciaSeguridadTp4 } = await import('../../scripts/testing/admision-seguridad');
  const tp4 = { ...seleccion, cambio: registro.cambioTp4, archivo: 'tests/seguridad.test.ts',
    bloque: 'Seguridad · Validación de entrada' };
  const vigencia = new Date(Date.now() + 60_000).toISOString();

  expect(registro.registroSeguridadCa31(seleccion)).toMatchObject({
    rol: 'ADMIN',
    casos: [{ numero: 1, titulo: 'CA-31: rechaza el token CSRF de otra sesión ADMIN y acepta el propio' }],
  });
  expect(leerConstanciaSeguridadTp4(seleccion, vigencia)).toBeUndefined();
  expect(inventarioSeguridadDocker(seleccion)).toBeUndefined();
  expect(leerConstanciaSeguridadTp4(tp4, vigencia)?.seleccion).toEqual(tp4);
  expect(inventarioSeguridadDocker(tp4)?.map(caso => caso.criterio)).toEqual(['CA-73', 'CA-74']);
  const modulosTp4 = modulosSeguridadTp4(tp4);
  expect(modulosTp4).toContain(tp4.archivo);
  expect(modulosTp4).not.toContain(seleccion.archivo);
  const vigenciaGrafo = new AbortController().signal;
  await expect(acreditarGrafoTp4(tp4, ruta => readFile(ruta, 'utf8'), vigenciaGrafo)).resolves.toEqual(modulosTp4);
  await expect(acreditarGrafoTp4(tp4, async ruta => {
    const fuente = await readFile(ruta, 'utf8');
    return ruta === tp4.archivo ? fuente + '\n// fuente alterada' : fuente;
  }, vigenciaGrafo)).resolves.toBeUndefined();
});

it('CA-30: acredita el retiro de las dos sesiones conservando la previa', () => {
  const usuario = { id: 1, username: 'fx_propio', rol: 'admin' as const, nombre: null };
  const sesion = { usuario, csrfToken: 'A', creadaEn: Date.now(), expiraEn: null };
  const previa = { ...sesion, usuario: { ...usuario, id: 2, username: 'ajeno' }, csrfToken: 'previo' };
  const almacen = new Map([['ajena', previa]]);
  const control = autenticacion.controlSesionesCa31(almacen, usuario);
  const primera = control.iniciar();
  almacen.set('A', sesion);
  primera.confirmar('A');
  const segunda = control.iniciar();
  almacen.set('B', { ...sesion, csrfToken: 'B' });
  segunda.confirmar('B');

  almacen.delete('A');
  expect(() => control.comprobarBaja()).toThrow();
  almacen.delete('B');
  expect(() => control.comprobarBaja()).not.toThrow();
  expect(almacen.get('ajena')).toBe(previa);
});

it('CA-27: un inventario de CA-31 sin grafo acreditado no instala la guarda ni carga la suite', async () => {
  const { arrancarParticipante } = await import('../../scripts/testing/bootstrap-reserva');
  const inventario = registro.inventarioSeguridadCa31(seleccion)!;
  const instalarGuarda = vi.fn();
  const acreditarRecursos = vi.fn();
  const escucharPrivado = vi.fn();
  const cargarSuite = vi.fn();
  const leer = vi.fn();
  const solicitar = vi.fn(async (participante: import('../../scripts/testing/bootstrap-reserva').SolicitudParticipante) =>
    ({ aceptada: true as const, participante }));
  const desconexion = new AbortController().signal;

  const salida = await arrancarParticipante({
    entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
    solicitud: {
      ejecucion: 'ca31-simulada', proceso: { pid: 101, inicio: '123' }, modo: 'test',
      destino: { instancia: 'privada-simulada', base: 'origen_test' },
      capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
    },
  }, {
    canal: { solicitar, desconexion },
    admisionSeguridad: {
      inventario, modulosAutorizados: [seleccion.archivo], acreditarRecursos, escucharPrivado,
      async acreditarGrafo() {
        expect(await acreditarGrafoTp4(seleccion, leer, desconexion)).toBeUndefined();
        return undefined;
      },
    },
    instalarGuarda, cargarSuite,
  });
  expect(salida).toEqual({ codigoSalida: 1 });
  expect(solicitar).toHaveBeenCalledOnce();
  for (const efecto of [leer, instalarGuarda, acreditarRecursos, escucharPrivado, cargarSuite]) {
    expect(efecto).not.toHaveBeenCalled();
  }
});
