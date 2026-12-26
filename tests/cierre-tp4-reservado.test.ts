import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sesion } from '../src/tipos';
import { esperarRespuestaObservada, vencimientoSid } from './autenticacion-tp4-reservada';
import { atenderConSeguimiento, comprobarAlmacen, fotografiarAlmacen } from './sesion-tp4-reservada';

test('Regresión TP4: registra el handler antes de invocarlo y conserva su rechazo', async () => {
  const registrados: Promise<unknown>[] = [];
  const original = new Error('Fallo simulado del handler');
  const atencion = atenderConSeguimiento(() => {
    assert.equal(registrados.length, 1);
    throw original;
  }, trabajo => registrados.push(trabajo));
  assert.equal(registrados[0], atencion);
  await assert.rejects(atencion, error => error === original);
});

test('Regresión TP4: la captura espera el handler y conserva ambos errores si falla el envío', async () => {
  let confirmar!: () => void;
  const handler = new Promise<void>(resolver => { confirmar = resolver; });
  let capturada = false;
  const captura = esperarRespuestaObservada(async () => 201, () => handler).then(respuesta => {
    capturada = true;
    return respuesta;
  });
  await new Promise<void>(resolver => setImmediate(resolver));
  assert.equal(capturada, false);
  confirmar();
  assert.equal(await captura, 201);

  const original = new Error('Respuesta perdida simulada');
  const drenaje = new Error('Fin del handler incierto');
  await assert.rejects(esperarRespuestaObservada(
    async () => { throw original; }, async () => { throw drenaje; },
  ), error => error instanceof AggregateError && error.errors[0] === original && error.errors[1] === drenaje);
});

test('Regresión TP4: exige evidencia válida de vencimiento y aplica la precedencia de Max-Age', () => {
  const ahora = Date.UTC(2026, 0, 1);
  const pasado = 'Expires=Thu, 01 Jan 1970 00:00:00 GMT';
  const futuro = 'Expires=Fri, 01 Jan 2027 00:00:00 GMT';
  for (const invalido of ['Max-Age=', 'Max-Age=0x0', 'Max-Age=-0.5']) {
    assert.equal(vencimientoSid([invalido], ahora), false);
    assert.equal(vencimientoSid([invalido, pasado], ahora), true);
  }
  assert.equal(vencimientoSid(['Max-Age=1', pasado], ahora), false);
  assert.equal(vencimientoSid(['Max-Age=0', futuro], ahora), true);
  assert.equal(vencimientoSid(['Max-Age=-1'], ahora), true);
  assert.equal(vencimientoSid([pasado], ahora), true);
  assert.equal(vencimientoSid([futuro], ahora), false);
  assert.equal(vencimientoSid(['Expires=inválido'], ahora), false);
});

test('Regresión TP4: detecta mutaciones y cambios de entradas en sesiones ajenas', () => {
  const original: Sesion = {
    usuario: { id: -1, username: 'sintetico', rol: 'barista', nombre: null },
    csrfToken: 'valor-sintetico', creadaEn: 1, expiraEn: 2,
  };
  const almacen = new Map([['ajena', original]]);
  const previo = fotografiarAlmacen(almacen);
  comprobarAlmacen(almacen, previo);
  original.expiraEn = 3;
  assert.throws(() => comprobarAlmacen(almacen, previo), /Cambió una sesión ajena/);
  original.expiraEn = 2;
  original.usuario.rol = 'admin';
  assert.throws(() => comprobarAlmacen(almacen, previo), /Cambió una sesión ajena/);
  original.usuario.rol = 'barista';
  original.usuario.username = 'otra-identidad';
  assert.throws(() => comprobarAlmacen(almacen, previo), /Cambió una sesión ajena/);
  original.usuario.username = 'sintetico';
  original.csrfToken = 'otro-valor-sintetico';
  assert.throws(() => comprobarAlmacen(almacen, previo), /Cambió una sesión ajena/);
  original.csrfToken = 'valor-sintetico';
  original.creadaEn = 0;
  assert.throws(() => comprobarAlmacen(almacen, previo), /Cambió una sesión ajena/);
  original.creadaEn = 1;
  assert.throws(() => comprobarAlmacen(new Map([['ajena', structuredClone(original)]]), previo), /Cambió una sesión ajena/);
  assert.throws(() => comprobarAlmacen(new Map(), previo), /Cambió una sesión ajena/);
  almacen.set('otra', structuredClone(original));
  assert.throws(() => comprobarAlmacen(almacen, previo), /sin propiedad acreditada/);
});
