import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import type { Sesion } from '../src/tipos';
import { observarContinuidadAdmin } from './autenticacion-tp4-reservada';
import { crearDobleConexionTp4 } from './conexion-tp4-reservada';
import { conciliarPngTp4, imagenCa74 } from './imagenes-tp4-reservadas';
import { registroNodeTp4Reservado, tomarRegistroTp4Reservado } from './registro-tp4-reservado';
import { vigenciaHttpReservada } from '../src/testing/vigencia-http-reservada';

for (const variante of ['desaparecida', 'sustituida', 'vencida', 'mutada'] as const) {
  test(`Regresión CA-72: rechaza una sesión ADMIN ${variante}`, () => {
    const sesion: Sesion = {
      usuario: { id: 7, username: 'sintetico', rol: 'admin', nombre: null },
      csrfToken: 'token-sintetico', creadaEn: 1, expiraEn: 10,
    };
    const almacen = new Map([['sid-sintetica', sesion]]);
    const comprobar = observarContinuidadAdmin(almacen, 'sid-sintetica', sesion);
    comprobar(5);
    if (variante === 'desaparecida') almacen.delete('sid-sintetica');
    if (variante === 'sustituida') almacen.set('sid-sintetica', structuredClone(sesion));
    if (variante === 'mutada') sesion.csrfToken = 'otro-token-sintetico';
    assert.throws(() => comprobar(variante === 'vencida' ? 10 : 5), /La sesión ADMIN dejó de estar vigente o cambió/);
  });
}

test('Regresión CA-75/76: el doble de precarga registra el mismo trabajo que drena y reinicia cada calibración', async () => {
  const doble = crearDobleConexionTp4(true);
  const argumentos = ['ping', ['-c', '3', '127.0.0.1'], { shell: false }];
  assert.throws(() => doble.spawn(...argumentos), /requiere seguimiento/);
  for (const ca of ['CA-75', 'CA-76'] as const) {
    doble.iniciarCalibracion();
    const trabajos: Promise<void>[] = [];
    await doble.atenderConRegistro(registrado => {
      assert.equal(registrado, doble.trabajosPendientes()[0]);
      trabajos.push(registrado);
    }, async () => {
      doble.spawn(...argumentos);
      assert.throws(() => doble.iniciarCalibracion(), /trabajo pendiente/);
    });
    assert.equal(trabajos.length, 1);
    await trabajos[0];
    doble.comprobarCalibracionYReiniciar({
      status: 200,
      body: { data: { probarConexion: { comando: 'ping -c 3 127.0.0.1', salida: 'Respuesta simulada de ping\n', error: null } } },
    });
    doble.comprobarRechazo(ca, { status: 200, body: { data: null, errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }] } });
  }
});

test('Regresión TP4: el inventario físico fija dos casos directos por bloque ADMIN y falla cerrado sin registro', () => {
  const archivo = 'tests/seguridad.test.ts';
  for (const [capacidad, bloque, criterios] of [
    ['imagenes-ruta', 'Seguridad · Validación de entrada', ['CA-73', 'CA-74']],
    ['administracion', 'Seguridad · Inyección de comandos', ['CA-75', 'CA-76']],
  ] as const) {
    const seleccion = {
      cambio: 'adaptacion-tests-tp4-csrf-graphql', archivo, bloque, capacidades: [capacidad],
      revision: 'revision-simulada', perfil: 'perfil-simulado',
    };
    const registro = registroNodeTp4Reservado(seleccion);
    assert.deepEqual(registro?.casos.map(({ caso, numero }) => [caso.criterio, caso.tipo, numero]),
      criterios.map((criterio, indice) => [criterio, 'caso', indice + 1]));
    assert.equal(registroNodeTp4Reservado({ ...seleccion, bloque: 'Ajeno' }), undefined);
  }
  assert.equal(tomarRegistroTp4Reservado(archivo), undefined);
  vigenciaHttpReservada.run(new AbortController().signal, () => {
    assert.throws(() => tomarRegistroTp4Reservado(archivo), /Falta el registro reservado/);
  });
});

const respuestaValida = {
  status: 200, body: { data: { probarConexion: { comando: 'ping -c 3 127.0.0.1', salida: 'Respuesta simulada de ping\n', error: null } } },
};
const respuestaRechazo = { status: 200, body: { data: null, errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }] } };

function iniciarCalibracion(doble: ReturnType<typeof crearDobleConexionTp4>) {
  doble.spawn('ping', ['-c', '3', '127.0.0.1'], { shell: false });
  return Promise.all(doble.trabajosPendientes());
}

test('Regresión CA-75/76: exige calibración antes del rechazo', () => {
  const doble = crearDobleConexionTp4();
  assert.throws(() => doble.comprobarRechazo('CA-75', respuestaRechazo), /Falta una calibración exitosa/);
});

test('Regresión CA-75/76: una calibración incompleta o fallida no habilita el rechazo', async () => {
  const doble = crearDobleConexionTp4();
  const pendiente = iniciarCalibracion(doble);
  assert.throws(() => doble.comprobarCalibracionYReiniciar(respuestaValida), /sigue pendiente/);
  assert.throws(() => doble.comprobarRechazo('CA-75', respuestaRechazo), /Falta una calibración exitosa/);
  await pendiente;
  assert.throws(() => doble.comprobarCalibracionYReiniciar(respuestaRechazo));
  assert.throws(() => doble.comprobarRechazo('CA-75', respuestaRechazo), /Falta una calibración exitosa/);
});

test('Regresión CA-75/76: la calibración válida habilita el rechazo en cada instancia independiente', async () => {
  for (const criterio of ['CA-75', 'CA-76'] as const) {
    const doble = crearDobleConexionTp4();
    await iniciarCalibracion(doble);
    doble.comprobarCalibracionYReiniciar(respuestaValida);
    doble.comprobarRechazo(criterio, respuestaRechazo);
  }
});

test('Regresión CA-75/76: un rechazo consume la calibración', async () => {
  const doble = crearDobleConexionTp4();
  await iniciarCalibracion(doble);
  doble.comprobarCalibracionYReiniciar(respuestaValida);
  doble.comprobarRechazo('CA-75', respuestaRechazo);
  assert.throws(() => doble.comprobarRechazo('CA-76', respuestaRechazo), /Falta una calibración exitosa/);
});

for (const [variante, identidad, observada] of [
  ['vacía', '', ''], ['en blanco', '   ', '   '], ['discordante', ' archivo ', 'archivo'],
] as const) {
  test(`Regresión CA-74: rechaza una identidad de archivo ${variante}`, () => {
    const raizCanonica = resolve('arbol-sintetico');
    const rutaReal = resolve(raizCanonica, `${'a'.repeat(32)}.png`);
    const entrada = { rutaReal, identidad: 'archivo', tipo: 'regular' as const, enlaces: 1,
      contenido: Buffer.from(imagenCa74.contenidoBase64, 'base64') };
    const evidencia = {
      raizCanonica, anterior: new Map(), posterior: new Map([[rutaReal, entrada]]),
      intentosExternos: 0, escriturasInternas: 1, creacionesDelIntento: [{ rutaReal, identidad: 'archivo' }],
    };
    assert.equal(conciliarPngTp4(evidencia), entrada);
    assert.throws(() => conciliarPngTp4({
      ...evidencia, posterior: new Map([[rutaReal, { ...entrada, identidad }]]),
      creacionesDelIntento: [{ rutaReal, identidad: observada }],
    }), /No se acreditó un archivo regular propio/);
  });
}
