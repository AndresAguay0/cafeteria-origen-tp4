import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { parse, Kind } from 'graphql';
import type { Caso, Etapa } from '../../scripts/e2e/contratos';
import { prepararYRecorrer } from '../../scripts/e2e/controlador';
import { pausa } from './pausa';

const etapas: Etapa[] = ['resetear', 'sembrar'];
type Estado = { cookies: string[]; local: Map<string, string> };
type Responder = (etapa: Etapa) => Response | Promise<Response>;
const exito: Responder = etapa => Response.json({ data: { [etapa]: true } }, { status: 201 });

function fixture(responder = exito) {
  const token = randomBytes(32).toString('hex');
  const pasos: string[] = [];
  const solicitudes: Request[] = [];
  const cuerpos: string[] = [];
  const origenVerificado = 'http://127.0.0.1:45001';
  const caso: Caso<Estado> & { origenVerificado: string; signal: AbortSignal } = {
    token, origen: origenVerificado, origenVerificado, signal: new AbortController().signal,
    async enviar(url, opciones) {
      const request = new Request(url, opciones);
      solicitudes.push(request);
      const cuerpo = await request.text();
      cuerpos.push(cuerpo);
      const documento = parse(JSON.parse(cuerpo).query);
      assert.equal(documento.definitions.length, 1);
      const operacion = documento.definitions[0];
      assert.ok(operacion.kind === Kind.OPERATION_DEFINITION && operacion.operation === 'mutation');
      const campos = operacion.selectionSet.selections;
      assert.equal(campos.length, 1);
      assert.ok(campos[0].kind === Kind.FIELD);
      const nombre = campos[0].name.value;
      assert.ok(nombre === 'resetear' || nombre === 'sembrar');
      pasos.push(nombre);
      return responder(nombre);
    },
    async contexto() {
      pasos.push('contexto');
      return { cookies: [], local: new Map(), async cerrar() { pasos.push('cerrar'); } };
    },
    async recorrer() { pasos.push('pedido', 'navegar'); },
  };
  return { caso, pasos, solicitudes, cuerpos };
}

for (const cantidad of [1, 2]) {
  test('CA-7: dos POST separados antes de cada caso, cantidad ' + cantidad, async () => {
    const { caso, pasos, solicitudes } = fixture();
    for (let i = 0; i < cantidad; i++) {
      const resultado = await prepararYRecorrer(caso);
      assert.equal(resultado.salida, 0);
    }
    assert.deepEqual(pasos, Array(cantidad).fill([...etapas, 'contexto', 'pedido', 'navegar', 'cerrar']).flat());
    assert.equal(solicitudes.length, cantidad * 2);
    for (const request of solicitudes) {
      assert.equal(request.method, 'POST');
      assert.ok(request.url === caso.origen + '/graphql');
      assert.match(request.headers.get('content-type') ?? '', /^application\/json\b/i);
      assert.ok(['manual', 'error'].includes(request.redirect));
    }
  });
}

const secuencia = [...etapas, 'contexto', 'pedido', 'navegar', 'cerrar'];
for (const etapa of etapas) {
  for (const espera of ['transporte', 'cuerpo']) {
    test(`CA-7: espera el ${espera} de ${etapa} antes de avanzar`, { timeout: 3000 }, async () => {
      const barrera = pausa();
      const { caso, pasos, solicitudes } = fixture(async actual => {
        if (actual !== etapa) return exito(actual);
        if (espera === 'transporte') {
          await barrera.esperar();
          return exito(actual);
        }
        // Las cabeceras ya están disponibles, pero aún falta el JSON.
        return new Response(new ReadableStream<Uint8Array>({
          async start(flujo) {
            await barrera.esperar();
            flujo.enqueue(new TextEncoder().encode(JSON.stringify({ data: { [actual]: true } })));
            flujo.close();
          },
        }), { headers: { 'content-type': 'application/json' } });
      });
      const resultado = await barrera.comprobar(prepararYRecorrer(caso), () => {
        const esperadas = etapas.slice(0, etapas.indexOf(etapa) + 1);
        assert.deepEqual(pasos, esperadas);
        assert.equal(solicitudes.length, esperadas.length);
      });
      assert.equal(resultado.salida, 0);
      assert.deepEqual(pasos, secuencia);
    });
  }
}

for (const paso of ['contexto', 'cerrar']) {
  test(`CA-10: espera a completar ${paso} antes de continuar`, { timeout: 3000 }, async () => {
    const barrera = pausa();
    const { caso, pasos } = fixture();
    const crear = caso.contexto;
    caso.contexto = async () => {
      const contexto = await crear();
      if (paso === 'contexto') await barrera.esperar();
      return {
        ...contexto,
        async cerrar() {
          await contexto.cerrar();
          if (paso === 'cerrar') await barrera.esperar();
        },
      };
    };
    const resultado = await barrera.comprobar(prepararYRecorrer(caso), () => {
      assert.deepEqual(pasos, secuencia.slice(0, secuencia.indexOf(paso) + 1));
    });
    assert.equal(resultado.salida, 0);
    assert.deepEqual(pasos, secuencia);
  });
}

const fallos: [string, Responder, string?][] = [
  ['transporte', () => { throw new TypeError('sin transporte'); }],
  ['HTTP 500 con true', etapa => new Response(JSON.stringify({ data: { [etapa]: true } }), { status: 500 })],
  ['redirección', () => Response.redirect('https://ajeno.invalid/', 307)],
  ['JSON inválido', () => new Response('{')],
  ['sin data', () => Response.json({})],
  ['data nula', () => Response.json({ data: null })],
  ['campo equivocado', etapa => Response.json({ data: { [etapa === 'resetear' ? 'sembrar' : 'resetear']: true } })],
  ['errors sin código', etapa => Response.json({ data: { [etapa]: true }, errors: [{ message: 'error' }] })],
];
for (const valor of [false, null, 1, 'true', [true], {}]) {
  fallos.push(['valor ' + JSON.stringify(valor), etapa => Response.json({ data: { [etapa]: valor } })]);
}
for (const codigo of ['FORBIDDEN', 'INTERNAL_SERVER_ERROR']) {
  fallos.push([codigo, etapa => Response.json({
    data: { [etapa]: true }, errors: [{ message: 'error', extensions: { code: codigo } }],
  }), codigo]);
}

for (const etapa of etapas) {
  for (const [motivo, fallo, codigo] of fallos) {
    test('CA-8: corta sin reintentar ante ' + motivo + ' en ' + etapa, async () => {
      const { caso, pasos, solicitudes } = fixture(actual => actual === etapa ? fallo(actual) : exito(actual));
      const resultado = await prepararYRecorrer(caso);
      const esperadas = etapas.slice(0, etapas.indexOf(etapa) + 1);
      assert.deepEqual(pasos, esperadas);
      assert.equal(solicitudes.length, esperadas.length);
      assert.ok(resultado.salida > 0);
      assert.equal(resultado.etapa, etapa);
      if (codigo) assert.equal(resultado.codigo, codigo);
    });
  }
}

for (const falla of [false, true]) {
  test('CA-9: token exclusivo de X-Test-Token y diagnóstico saneado en ' + (falla ? 'fallo' : 'éxito'), async t => {
    const centinela = randomBytes(24).toString('hex');
    const { caso, solicitudes, cuerpos } = fixture(etapa => {
      if (falla && etapa === 'sembrar') return Response.json({
        errors: [{ message: centinela, extensions: { code: 'FORBIDDEN' } }],
      }, { headers: { 'set-cookie': 'sid=' + centinela } });
      return exito(etapa);
    });
    const registros: unknown[] = [];
    for (const metodo of ['log', 'error', 'warn', 'info', 'debug'] as const) {
      t.mock.method(console, metodo, (...args: unknown[]) => { registros.push(args); });
    }
    const resultado = await prepararYRecorrer(caso);
    assert.equal(solicitudes.length, 2);
    for (const request of solicitudes) {
      assert.ok(request.url === caso.origen + '/graphql');
      assert.ok(request.headers.get('X-Test-Token') === caso.token);
      assert.ok(request.redirect !== 'follow');
      request.headers.forEach((valor, clave) => {
        if (clave !== 'x-test-token') assert.ok(!valor.includes(caso.token));
      });
    }
    const texto = JSON.stringify([resultado, registros, cuerpos]);
    assert.ok(!texto.includes(centinela) && !texto.includes(caso.token));
    assert.ok(falla ? resultado.salida > 0 : resultado.salida === 0);
  });
}

for (const orden of [['cliente', 'barra'], ['barra', 'cliente']]) {
  test('CA-10: contexto vacío y cierre entre ' + orden.join(' y '), async () => {
    const { caso, pasos } = fixture();
    const estados: Estado[] = [];
    for (const nombre of orden) {
      caso.recorrer = async estado => {
        estados.push(estado);
        pasos.push(nombre, estado.cookies.length || estado.local.size ? 'heredado' : 'limpio');
        estado.cookies.push('sid');
        estado.local.set('carrito', nombre);
      };
      await prepararYRecorrer(caso);
    }
    assert.deepEqual(pasos, orden.flatMap(nombre => [...etapas, 'contexto', nombre, 'limpio', 'cerrar']));
    assert.notEqual(estados[0], estados[1]);
  });
}
