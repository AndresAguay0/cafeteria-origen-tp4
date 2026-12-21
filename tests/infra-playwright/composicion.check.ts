import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lanzar } from '../../scripts/e2e/lanzador';
import { prepararYRecorrer } from '../../scripts/e2e/controlador';
import { escenario, otro } from './integracion';
import { pausa } from './pausa';

function composicion() {
  const e = escenario();
  const control = {
    ...e.control,
    enviar: e.enviar,
    casos: [{
      async contexto() {
        e.pasos.push('contexto');
        return { async cerrar() { e.pasos.push('cerrar contexto'); } };
      },
      async recorrer() { e.pasos.push('recorrer'); },
    }],
    async navegador() {
      return {
        fin: e.opciones.fin.navegador,
        async cerrar() { await e.opciones.cierre('navegador'); },
        // Ruta antigua que podría informar éxito sin preparar el caso.
        async ejecutar() { e.pasos.push('alternativa'); return 0; },
      };
    },
  };
  return { ...e, control };
}

for (const falta of ['casos', 'enviar', 'origen', 'fin servidor', 'fin navegador']) {
  test('CA-4 CA-6 CA-7: sin ' + falta + ' no se delega la ejecución al doble anterior', async () => {
    const e = composicion();
    // Simular un adaptador incompleto en el límite de ejecución de JavaScript.
    if (falta === 'casos' || falta === 'enviar') Reflect.deleteProperty(e.control, falta);
    if (falta === 'origen' || falta === 'fin servidor') {
      const iniciar = e.control.iniciar;
      e.control.iniciar = async () => {
        const servidor = await iniciar();
        Reflect.deleteProperty(servidor, falta === 'origen' ? 'origen' : 'fin');
        return servidor;
      };
    }
    if (falta === 'fin navegador') {
      const abrir = e.control.navegador;
      e.control.navegador = async () => {
        const navegador = await abrir();
        Reflect.deleteProperty(navegador, 'fin');
        return navegador;
      };
    }
    const resultado = await lanzar(e.control);
    assert.ok(!e.pasos.includes('alternativa'));
    assert.ok(!e.pasos.includes('contexto'));
    assert.deepEqual(e.destinos, []);
    if (falta === 'origen') assert.ok(!e.pasos.includes('sonda'));
    assert.ok(resultado.salida > 0);
  });
}

test('CA-7: con procesos de integración y sin casos ni transporte el éxito antiguo no basta', async () => {
  const e = escenario();
  const abrir = e.control.navegador;
  e.control.navegador = async (...args) => ({
    ...await abrir(...args),
    async ejecutar() { return 0; },
  });
  const resultado = await lanzar(e.control);
  assert.deepEqual(e.destinos, []);
  assert.ok(resultado.salida > 0);
});

test('CA-4 CA-9: una llamada directa con señal de ejecución requiere origen verificado', async () => {
  const e = escenario();
  // Misma forma que el adaptador de integración cuando ejecutar(signal) omite el segundo argumento.
  const navegador = await e.control.navegador({}, []);
  const salida = await navegador.ejecutar(e.control.signal);
  await navegador.cerrar();
  assert.deepEqual(e.destinos, []);
  assert.ok(!e.pasos.includes('contexto'));
  assert.ok(salida > 0);
});

test('CA-4 CA-9: el controlador rechaza un origen verificado distinto sin depender del lanzador', async () => {
  const e = escenario();
  const caso = {
    origen: otro, origenVerificado: e.control.origen, signal: e.control.signal,
    token: e.env.TEST_RESET_TOKEN, enviar: e.enviar,
    async contexto() {
      e.pasos.push('contexto');
      return { async cerrar() {} };
    },
    async recorrer() { e.pasos.push('recorrer'); },
  };
  const resultado = await prepararYRecorrer(caso);
  assert.deepEqual(e.destinos, []);
  assert.ok(!e.pasos.includes('contexto'));
  assert.ok(resultado.salida > 0);
});

test('CA-4 CA-9: cambiar el origen tras la sonda no redirige la preparación automática', async () => {
  const e = composicion();
  const verificado = e.control.origen;
  const consultar = e.control.consultar;
  e.control.consultar = async (...args) => {
    const respuesta = await consultar(...args);
    e.control.origen = otro;
    return respuesta;
  };
  const resultado = await lanzar(e.control);
  assert.ok(e.pasos.includes('sonda'));
  assert.ok(e.destinos.every(url => url === verificado + '/graphql'));
  if (resultado.salida === 0) {
    assert.deepEqual(e.destinos, Array(2).fill(verificado + '/graphql'));
    assert.ok(e.pasos.includes('recorrer'));
  } else {
    assert.ok(!e.pasos.includes('contexto'));
  }
  assert.ok(!e.pasos.includes('alternativa'));
});

test('CA-7 CA-8: el éxito del ejecutor anterior no sustituye un reset denegado', async () => {
  const e = composicion();
  e.opciones.tokenEsperado = e.env.EXTRA;
  const resultado = await lanzar(e.control);
  assert.deepEqual(e.destinos, [e.control.origen + '/graphql']);
  assert.ok(e.pasos.includes('resetear'));
  assert.ok(!e.pasos.some(p => ['alternativa', 'contexto', 'recorrer', 'sembrar'].includes(p)));
  assert.ok(resultado.salida > 0);
});

for (const proceso of ['servidor', 'navegador'] as const) {
  test('CA-6: cerrar resuelto no confirma la salida de ' + proceso + ' en composición automática',
    { timeout: 3000 }, async () => {
      const e = composicion();
      const barrera = pausa();
      // El aviso de fin se mantiene pendiente aunque la solicitud de cierre ya se aceptó.
      let anunciar!: () => void;
      const solicitado = new Promise<void>(resolve => { anunciar = resolve; });
      e.opciones.fin[proceso] = solicitado.then(() => barrera.esperar());
      e.opciones.cierre = async actual => {
        if (actual === proceso) anunciar();
      };
      const resultado = await barrera.comprobar(lanzar(e.control), () => {
        assert.ok(!e.pasos.includes('liberar') && !e.pasos.includes('bloqueo:desconectar'));
      });
      assert.equal(resultado.salida, 0);
      assert.deepEqual(e.pasos.filter(p => ['resetear', 'sembrar', 'contexto', 'recorrer',
        'cerrar contexto', 'alternativa', 'liberar', 'bloqueo:desconectar'].includes(p)),
      ['resetear', 'sembrar', 'contexto', 'recorrer', 'cerrar contexto', 'liberar', 'bloqueo:desconectar']);
    });
}
