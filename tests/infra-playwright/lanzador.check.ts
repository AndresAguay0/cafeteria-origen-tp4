import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { once } from 'node:events';
import type { Control } from '../../scripts/e2e/contratos';
import { lanzar } from '../../scripts/e2e/lanzador';
import { pausa } from './pausa';

const marca = () => randomBytes(32).toString('hex');
function terminacion() {
  let confirmar!: () => void;
  const fin = new Promise<void>(resolve => { confirmar = resolve; });
  return { fin, confirmar };
}

function escenario(bloqueo = { ocupado: false }, esperar: (paso: string) => Promise<void> = async () => {}) {
  const secretos = {
    DB_PASSWORD: marca(), SESSION_SECRET: marca(), TEST_RESET_TOKEN: marca(),
    TEST_CLIENT_PASSWORD: marca(), TEST_BARISTA_PASSWORD: marca(), EXTRA: marca(),
  };
  const pasos: string[] = [];
  const interrumpir = new AbortController();
  const expuesto: unknown[] = [];
  const servidor = terminacion();
  const navegador = terminacion();
  const actividad = {
    async ejecutar() { pasos.push('casos'); await esperar('casos'); return 0; },
  };
  const caso = {
    async contexto() { return { async cerrar() {} }; },
    async recorrer() {
      if (await actividad.ejecutar() !== 0) throw new Error('Caso fallido');
    },
  };
  const control: Control & { casos: typeof caso[]; enviar: typeof fetch } = {
    casos: [caso],
    async enviar(url, opciones) {
      const solicitud = new Request(url, opciones);
      const cuerpo: unknown = await solicitud.json();
      if (!cuerpo || typeof cuerpo !== 'object' || !('query' in cuerpo) ||
          typeof cuerpo.query !== 'string') return new Response(null, { status: 400 });
      const { query } = cuerpo;
      const etapa = /\b(resetear|sembrar)\b/.exec(query)?.[1];
      if (!etapa || solicitud.headers.get('X-Test-Token') !== secretos.TEST_RESET_TOKEN) {
        return new Response(null, { status: 403 });
      }
      return Response.json({ data: { [etapa]: true } });
    },
    entorno: { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '5432',
      DB_NAME: 'origen_test', DB_USER: 'origen_test_app', ...secretos },
    puertoAutorizado: 5432, origen: 'http://127.0.0.1:45001',
    signal: interrumpir.signal, plazoMs: 50,
    async conectar() {
      pasos.push('conectar');
      return {
        perdida: new AbortController().signal,
        async validar() { pasos.push('validar'); await esperar('validar'); return true; },
        async bloquear() {
          pasos.push('bloquear');
          await esperar('bloquear');
          if (bloqueo.ocupado) return false;
          bloqueo.ocupado = true;
          return true;
        },
        async liberar() { pasos.push('liberar'); await esperar('liberar'); bloqueo.ocupado = false; },
        async cerrar() { pasos.push('desconectar'); await esperar('desconectar'); },
      };
    },
    async iniciar() {
      pasos.push('iniciar');
      return {
        listo: Promise.resolve(true), origen: control.origen,
        caida: new AbortController().signal, fin: servidor.fin,
        async cerrar() {
          pasos.push('detener');
          await esperar('detener');
          servidor.confirmar();
        },
      };
    },
    async consultar(url, opciones) {
      pasos.push('sonda');
      const solicitud = new Request(url, opciones);
      expuesto.push(solicitud.url, Array.from(solicitud.headers), await solicitud.text());
      return Response.json({ data: { yo: null } });
    },
    async navegador(env, args) {
      expuesto.push(env, args);
      pasos.push('abrir');
      return {
        fin: navegador.fin,
        ejecutar: actividad.ejecutar,
        async cerrar() {
          pasos.push('cerrar');
          await esperar('cerrar');
          navegador.confirmar();
        },
      };
    },
  };
  return { control, pasos, secretos, expuesto, interrumpir, actividad };
}

const campos = Object.keys(escenario().control.entorno).filter(campo => campo !== 'EXTRA');
for (const campo of campos) {
  for (const valor of [undefined, ' ']) {
    test('CA-2: antes de conectar rechaza ' + campo + (valor ? ' vacío' : ' ausente'), async () => {
      const { control, pasos } = escenario();
      if (valor) control.entorno[campo] = valor;
      else delete control.entorno[campo];
      const resultado = await lanzar(control);
      assert.deepEqual(pasos, []);
      assert.equal(resultado.etapa, 'configuracion');
      assert.ok(resultado.salida > 0);
    });
  }
}
for (const [campo, valor] of [
  ['NODE_ENV', 'development'], ['DB_HOST', 'db-test'], ['DB_HOST', 'externo.invalid'],
  ['DB_NAME', 'origen'], ['DB_USER', 'postgres'], ['DB_PORT', '5433'],
  ['DB_PORT', '5432x'], ['TEST_RESET_TOKEN', marca().slice(1)], ['SESSION_SECRET', 'igual'],
]) {
  test('CA-2: rechaza ' + campo + ' inseguro (' + (campo.includes('TOKEN') ? 'formato' : valor) + ')', async () => {
    const { control, pasos } = escenario();
    control.entorno[campo] = valor === 'igual' ? control.entorno.TEST_RESET_TOKEN : valor;
    const resultado = await lanzar(control);
    assert.deepEqual(pasos, []);
    assert.equal(resultado.etapa, 'configuracion');
    assert.ok(resultado.salida > 0);
  });
}

test('CA-3: el veto del verificador impide bloquear y arrancar', async () => {
  const { control, pasos } = escenario();
  const conectar = control.conectar;
  control.conectar = async () => ({ ...await conectar(), async validar() {
    pasos.push('veto');
    return false;
  } });
  const resultado = await lanzar(control);
  assert.deepEqual(pasos, ['conectar', 'veto', 'desconectar']);
  assert.ok(resultado.salida > 0);
});

test('CA-4: puerto ocupado, el listener ajeno sigue vivo y sin tráfico', async t => {
  let conexiones = 0;
  const ajeno = createServer(socket => { conexiones++; socket.destroy(); });
  t.after(async () => { await ajeno[Symbol.asyncDispose](); });
  ajeno.listen(0, '127.0.0.1');
  await once(ajeno, 'listening');
  const direccion = ajeno.address();
  assert.ok(direccion && typeof direccion !== 'string');
  const { control, pasos } = escenario();
  control.origen = 'http://127.0.0.1:' + direccion.port;
  control.iniciar = async () => {
    const propio = createServer();
    const listo = new Promise<boolean>((resolve, reject) => {
      propio.once('error', error => {
        if ('code' in error && error.code === 'EADDRINUSE') {
          pasos.push('ocupado');
          resolve(false);
        } else reject(error);
      });
      propio.listen(direccion.port, '127.0.0.1', () => resolve(true));
    });
    return { listo, cerrar: async () => { if (propio.listening) await propio[Symbol.asyncDispose](); } };
  };
  const resultado = await lanzar(control);
  assert.ok(ajeno.listening);
  assert.equal(conexiones, 0);
  assert.deepEqual(pasos, ['conectar', 'validar', 'bloquear', 'ocupado', 'liberar', 'desconectar']);
  assert.ok(resultado.salida > 0);
});

test('CA-4: vence el plazo sin señal propia y sin sonda', { timeout: 2000 }, async () => {
  const { control, pasos } = escenario();
  control.iniciar = async () => ({
    listo: new Promise<boolean>(() => {}),
    async cerrar() { pasos.push('detener'); },
  });
  const resultado = await lanzar(control);
  assert.deepEqual(pasos, ['conectar', 'validar', 'bloquear', 'detener', 'liberar', 'desconectar']);
  assert.ok(resultado.salida > 0);
});

test('CA-5: la segunda invocación no arranca ni libera el bloqueo de la primera', { timeout: 2000 }, async () => {
  const bloqueo = { ocupado: false };
  const primera = escenario(bloqueo);
  const segunda = escenario(bloqueo);
  let segundaSalida: number | undefined;
  let retenido = false;
  primera.actividad.ejecutar = async () => {
    segundaSalida = (await lanzar(segunda.control)).salida;
    retenido = bloqueo.ocupado;
    return 0;
  };
  const resultado = await lanzar(primera.control);
  assert.deepEqual(segunda.pasos, ['conectar', 'validar', 'bloquear', 'desconectar']);
  assert.ok(retenido && segundaSalida && segundaSalida > 0);
  assert.equal(resultado.salida, 0);
  assert.equal(bloqueo.ocupado, false);
});

for (const modo of ['éxito', 'fallo', 'excepción', 'interrupción']) {
  test('CA-6: salida y cierre tras ' + modo, async () => {
    const { control, pasos, interrumpir, actividad } = escenario();
    actividad.ejecutar = async () => {
      pasos.push('casos');
      if (modo === 'interrupción') interrumpir.abort();
      if (modo === 'excepción') throw new Error('fallo controlado');
      return modo === 'fallo' ? 1 : 0;
    };
    const resultado = await lanzar(control);
    assert.deepEqual(pasos, ['conectar', 'validar', 'bloquear', 'iniciar', 'sonda',
      'abrir', 'casos', 'cerrar', 'detener', 'liberar', 'desconectar']);
    assert.ok(modo === 'éxito' ? resultado.salida === 0 : resultado.salida > 0);
  });
}

const secuencia = ['conectar', 'validar', 'bloquear', 'iniciar', 'sonda', 'abrir',
  'casos', 'cerrar', 'detener', 'liberar', 'desconectar'];

for (const [ca, paso] of [
  [3, 'validar'], [5, 'bloquear'], [5, 'casos'], [6, 'cerrar'],
  [6, 'detener'], [6, 'liberar'], [6, 'desconectar'],
] as const) {
  test(`CA-${ca}: espera a completar ${paso} antes de avanzar`, { timeout: 3000 }, async () => {
    const barrera = pausa();
    const bloqueo = { ocupado: false };
    const { control, pasos } = escenario(bloqueo, async actual => {
      if (actual === paso) await barrera.esperar();
    });
    const resultado = await barrera.comprobar(lanzar(control), async () => {
      const prefijo = secuencia.slice(0, secuencia.indexOf(paso) + 1);
      assert.deepEqual(pasos, prefijo);
      if (['casos', 'cerrar', 'detener', 'liberar'].includes(paso)) {
        assert.ok(bloqueo.ocupado);
        const segunda = escenario(bloqueo);
        assert.ok((await lanzar(segunda.control)).salida > 0);
        assert.deepEqual(segunda.pasos, ['conectar', 'validar', 'bloquear', 'desconectar']);
        assert.ok(bloqueo.ocupado);
        assert.deepEqual(pasos, prefijo);
      }
    });
    assert.equal(resultado.salida, 0);
    assert.deepEqual(pasos, secuencia);
    assert.equal(bloqueo.ocupado, false);
  });
}

test('CA-9: sonda, entorno y argumentos de navegador sin secretos', async () => {
  const { control, expuesto, secretos, pasos } = escenario();
  const resultado = await lanzar(control);
  const texto = JSON.stringify([expuesto, resultado]);
  assert.equal(Object.values(secretos).some(valor => texto.includes(valor)), false);
  assert.ok(pasos.includes('sonda') && pasos.includes('abrir'));
  assert.equal(resultado.salida, 0);
});
