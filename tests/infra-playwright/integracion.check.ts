import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { lanzar } from '../../scripts/e2e/lanzador';
import { escenario as escenarioBase, otro } from './integracion';
import type { Resultado } from '../../scripts/e2e/contratos';

// El escenario base sin composición sigue disponible para probar adaptadores incompletos.
function escenario(...args: Parameters<typeof escenarioBase>) {
  const e = escenarioBase(...args);
  const servidor = diferido();
  const navegador = diferido();
  e.opciones.fin = { servidor: servidor.promise, navegador: navegador.promise };
  const control = {
    ...e.control,
    async iniciar() {
      const proceso = await e.control.iniciar();
      return { ...proceso, async cerrar() { await proceso.cerrar(); servidor.resolve(); } };
    },
    async navegador(...params: Parameters<typeof e.control.navegador>) {
      const proceso = await e.control.navegador(...params);
      return { ...proceso, async cerrar() { await proceso.cerrar(); navegador.resolve(); } };
    },
    enviar: e.enviar,
    casos: [{
      get origen() { return e.opciones.destino; },
      async contexto() {
        e.pasos.push('contexto');
        return { async cerrar() { e.pasos.push('cerrar contexto'); } };
      },
      async recorrer() { e.pasos.push('recorrer'); },
    }],
    registrarResultado(resultado: Resultado) {
      e.resultados.push(resultado);
      e.expuesto.push(resultado);
    },
  };
  return { ...e, control };
}

test('CA-7 CA-10: el lanzador prepara los casos seleccionados aunque el navegador no prepare datos', async () => {
  const e = escenario();
  // Contrato de composición propuesto. Aquí el doble de navegador no llama al controlador.
  const control = {
    ...e.control,
    enviar: e.enviar,
    casos: ['cliente', 'barra'].map(nombre => ({
      async contexto() {
        e.pasos.push('abrir ' + nombre);
        return { async cerrar() { e.pasos.push('cerrar ' + nombre); } };
      },
      async recorrer() { e.pasos.push(nombre); },
    })),
    async navegador() {
      const fin = diferido();
      return {
        fin: fin.promise,
        async ejecutar() { return 0; },
        async cerrar() { await e.opciones.cierre('navegador'); fin.resolve(); },
      };
    },
  };
  const resultado = await lanzar(control);
  assert.deepEqual(e.pasos.filter(p => /^(resetear|sembrar)$|cliente|barra/.test(p)), [
    'resetear', 'sembrar', 'abrir cliente', 'cliente', 'cerrar cliente',
    'resetear', 'sembrar', 'abrir barra', 'barra', 'cerrar barra',
  ]);
  assert.deepEqual(e.destinos, Array(4).fill(control.origen + '/graphql'));
  assert.equal(resultado.salida, 0);
});

test('CA-5: otra invocación antes del primer reset no llega al transporte ni libera la reserva', async () => {
  const reserva = {};
  const primera = escenario(reserva);
  const segunda = escenario(reserva);
  const abrir = primera.control.navegador;
  let salida = -1;
  primera.control.navegador = async (...args) => {
    const navegador = await abrir(...args);
    // Competir tras abrir el navegador y antes del primer POST automático.
    salida = (await lanzar(segunda.control)).salida;
    return navegador;
  };
  assert.equal((await lanzar(primera.control)).salida, 0);
  assert.ok(salida > 0);
  assert.deepEqual(segunda.pasos, ['conectar', 'bloqueo:verificar', 'bloquear', 'bloqueo:desconectar']);
  assert.deepEqual(segunda.destinos, []);
  assert.equal(primera.destinos.length, 2);
  assert.deepEqual(reserva, {});
});

test('CA-2: una configuración de desarrollo no alcanza los adaptadores', async () => {
  const e = escenario();
  e.env.NODE_ENV = 'development';
  assert.ok((await lanzar(e.control)).salida > 0);
  assert.deepEqual(e.pasos, []);
});

for (const fase of ['bloqueo', 'servidor', 'resetear', 'sembrar'] as const) {
  for (const cambio of [{ database: 'otra' }, { username: 'otro' }, { session_username: 'otro' },
    { superuser: true }, { grantsFueraDeTesting: true }, { heredaPrivilegiosIncompatibles: true }]) {
    test('CA-3: veto por ' + Object.keys(cambio)[0] + ' en ' + fase, async () => {
      const e = escenario();
      e.cambios[fase] = cambio;
      assert.ok((await lanzar(e.control)).salida > 0);
      assert.ok(e.pasos.includes(fase + ':verificar'));
      assert.ok(e.pasos.includes(fase + ':desconectar'));
      assert.ok(!e.pasos.includes('contexto'));
      if (fase === 'bloqueo' || fase === 'servidor') {
        assert.ok(!e.pasos.includes(fase === 'bloqueo' ? 'bloquear' : 'escuchar'));
        assert.deepEqual(e.destinos, []);
      } else {
        assert.deepEqual(e.resultados, [{ salida: 1, etapa: fase, codigo: 'FORBIDDEN' }]);
        assert.deepEqual(e.pasos.filter(p => p.startsWith(fase + ':')),
          ['BEGIN', 'verificar', 'ROLLBACK', 'desconectar'].map(p => fase + ':' + p));
        assert.equal(e.destinos.length, fase === 'resetear' ? 1 : 2);
      }
    });
  }
}

test('CA-4: la confirmación de escucha en otro puerto no habilita la sonda', async () => {
  const e = escenario();
  e.opciones.escucha = otro;
  const resultado = await lanzar(e.control);
  assert.ok(e.pasos.includes('escuchar'));
  assert.ok(!e.pasos.includes('sonda'));
  assert.deepEqual(e.destinos, []);
  assert.ok(resultado.salida > 0);
});

test('CA-4 CA-9: el controlador no puede sustituir el origen verificado por otro loopback', async () => {
  const e = escenario();
  e.opciones.destino = otro;
  const resultado = await lanzar(e.control);
  assert.ok(e.pasos.includes('sonda'));
  assert.deepEqual(e.destinos, []);
  assert.ok(resultado.salida > 0);
});

for (const evento of ['perdida', 'caida'] as const) {
  test((evento === 'perdida' ? 'CA-5: pérdida del bloqueo' : 'CA-4: caída del servidor') +
    ' durante reset impide el segundo envío', async () => {
    const e = escenario();
    e.opciones.despuesDeReset = () => e[evento].abort();
    const resultado = await lanzar(e.control);
    assert.ok(e[evento].signal.aborted);
    assert.deepEqual(e.destinos, [e.control.origen + '/graphql']);
    assert.ok(!e.pasos.includes('contexto') && !e.pasos.includes('recorrer'));
    assert.ok(resultado.salida > 0);
  });
}

function diferido() {
  let resolve!: () => void;
  const promise = new Promise<void>(r => { resolve = r; });
  return { promise, resolve };
}

for (const proceso of ['servidor', 'navegador'] as const) {
  test('CA-6: tras error espera la salida efectiva de ' + proceso + ' antes de desbloquear',
    { timeout: 3000 }, async () => {
      const e = escenario();
      const intento = diferido();
      const fin = diferido();
      e.opciones.fin[proceso] = fin.promise;
      e.opciones.cierre = async actual => {
        if (actual === proceso) {
          intento.resolve();
          throw new Error(e.env.EXTRA);
        }
      };
      const ejecucion = lanzar(e.control);
      await Promise.race([intento.promise, ejecucion]);
      await setImmediate();
      const antes = [...e.pasos];
      fin.resolve();
      const resultado = await ejecucion;
      assert.ok(antes.includes('cerrar contexto'));
      assert.ok(!antes.includes('liberar') && !antes.includes('bloqueo:desconectar'));
      assert.deepEqual(e.pasos.slice(-2), ['liberar', 'bloqueo:desconectar']);
      assert.ok(resultado.salida > 0);
      assert.ok(!JSON.stringify(resultado).includes(e.env.EXTRA));
    });
}

test('CA-5 CA-7 CA-10: conserva la conexión dedicada durante ambos POST y hasta cerrar contexto', async () => {
  const e = escenario();
  assert.equal((await lanzar(e.control)).salida, 0);
  assert.deepEqual(e.destinos, Array(2).fill(e.control.origen + '/graphql'));
  assert.deepEqual(e.pasos, ['conectar', 'bloqueo:verificar', 'bloquear', 'iniciar',
    'servidor:verificar', 'servidor:desconectar', 'escuchar', 'sonda', 'abrir',
    ...['resetear', 'sembrar'].flatMap(p => [p, ...['BEGIN', 'verificar', 'escribir',
      'COMMIT', 'desconectar'].map(accion => p + ':' + accion)]),
    'contexto', 'recorrer', 'cerrar contexto', 'liberar', 'bloqueo:desconectar']);
});

test('CA-8 CA-9: token rechazado sin adquirir cliente ni divulgar diagnósticos', async t => {
  const e = escenario();
  e.opciones.tokenEsperado = e.env.EXTRA;
  for (const metodo of ['log', 'warn', 'error', 'debug', 'info'] as const) {
    t.mock.method(console, metodo, (...args: unknown[]) => { e.expuesto.push(args); });
  }
  const resultado = await lanzar(e.control);
  const texto = JSON.stringify([e.expuesto, resultado]);
  for (const [nombre, valor] of Object.entries(e.env)) {
    if (/PASSWORD|TOKEN|SECRET|EXTRA/.test(nombre)) assert.ok(!texto.includes(valor));
  }
  assert.deepEqual(e.resultados, [{ salida: 1, etapa: 'resetear', codigo: 'FORBIDDEN' }]);
  assert.deepEqual(e.destinos, [e.control.origen + '/graphql']);
  assert.ok(!e.pasos.some(p => p.startsWith('resetear:') || p === 'contexto'));
  assert.ok(resultado.salida > 0);
});
