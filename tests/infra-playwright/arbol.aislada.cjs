const assert = require('node:assert/strict');
const { test } = require('node:test');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const { setTimeout: esperar } = require('node:timers/promises');
const { compileFunction } = require('node:vm');
const ts = require('typescript');

// Como en entrada.aislada.cjs, cargar los módulos del proyecto sin tsx. Solo se
// sustituyen las fronteras externas. Nunca cargar el CLI, Chromium ni pg.
const codigo = new Map();
function cargar(ruta, dobles = {}) {
  const archivo = resolve(__dirname, ruta + '.ts');
  if (!codigo.has(archivo)) {
    const js = ts.transpileModule(readFileSync(archivo, 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    codigo.set(archivo, compileFunction(js, ['require', 'exports', '__dirname', 'module', 'process'], { filename: archivo }));
  }
  function importar(id) {
    if (Object.hasOwn(dobles, id)) return dobles[id];
    if (id.startsWith('.')) return cargar(resolve(dirname(archivo), id), dobles);
    if (['node:crypto', 'node:fs', 'node:path', 'graphql', 'zod'].includes(id)) return require(id);
    throw new Error('Importación no prevista: ' + id);
  }
  importar.resolve = id => {
    assert.equal(id, '@playwright/test/cli');
    return 'cli-senuelo';
  };
  const exportado = {};
  codigo.get(archivo)(importar, exportado, dirname(archivo), { exports: exportado }, dobles['node:process'] ?? process);
  return exportado;
}

const { lanzar } = cargar('../../scripts/e2e/lanzador');
const { escenario } = cargar('./integracion');

test('CA-6: una marca previa impide reiniciar sin retirarla ni crear temporales', async () => {
  const operaciones = [];
  const { ejecutar } = cargar('../../scripts/e2e/comando', {
    'node:process': { env: { ...escenario().env, PORT: '45001' } },
    './reserva': { reserva: { puerto: 5432, archivos: ['aislado.e2e.ts'] } },
    'node:os': { tmpdir: () => __dirname },
    'node:fs': {
      lstatSync: () => ({ isDirectory: () => true, isFile: () => true }),
      mkdirSync(ruta) {
        operaciones.push(ruta);
        throw Object.assign(new Error(), { code: 'EEXIST' });
      },
      rmdirSync: () => operaciones.push('retirar'),
      mkdtempSync: () => operaciones.push('temporal'),
    },
  });
  const resultado = await ejecutar([], new AbortController().signal);
  assert.equal(resultado.salida, 1);
  assert.equal(resultado.bloqueoOperativo, true);
  assert.match(resultado.etapa, /bloqueo operativo local/);
  assert.deepEqual(operaciones, [resolve(__dirname, '../../.e2e-en-curso')]);
});

function senuelo(rol, trabajador = false) {
  const modo = trabajador === 'tardio' ? 'tardio' : trabajador ? 'si' : 'no';
  const hijo = fork(join(__dirname, 'senuelo.cjs'), [rol, modo], {
    env: { SystemRoot: process.env.SystemRoot }, execArgv: [], silent: true, windowsHide: true,
  });
  const fin = once(hijo, 'close');
  const listo = once(hijo, 'message').then(([mensaje]) => mensaje.pid);
  async function cerrar() {
    if (hijo.connected) hijo.send('terminar');
    await fin;
  }
  return { hijo, listo, fin, cerrar };
}

// La señal 0 solo comprueba existencia. No enviar señales de terminación por PID.
function vivo(pid) {
  assert.ok(Number.isInteger(pid) && pid > 0);
  try { return process.kill(pid, 0); } catch (error) {
    if (error.code !== 'ESRCH') throw error;
    return false;
  }
}

async function esperarSalida(pid) {
  const limite = performance.now() + 6000;
  while (vivo(pid) && performance.now() < limite) await esperar(50);
  assert.equal(vivo(pid), false, 'El trabajador señuelo no terminó por sí mismo');
}

async function observar(arbol, modo) {
  const reserva = {};
  const e = escenario(reserva);
  const corte = new AbortController();
  const ajeno = senuelo('ajeno');
  const muestras = [];
  let cli, navegador, pid, abierto;
  const adaptador = cargar('../../scripts/e2e/playwright', {
    'node:child_process': {
      // El supervisor nativo observa a los señuelos. Solo el CLI se sustituye.
      execFile: require('node:child_process').execFile,
      spawn(bin, args) {
        assert.equal(bin, process.execPath);
        assert.equal(args[0], 'cli-senuelo');
        assert.ok(!args.includes('--list'));
        cli = senuelo(modo, arbol === 'tardio' ? 'tardio' : arbol === 'CLI');
        return cli.hijo;
      },
    },
    '@playwright/test': { chromium: {
      async launchServer() {
        navegador = senuelo('navegador', arbol === 'Chromium');
        const trabajador = await navegador.listo;
        if (arbol === 'Chromium') pid = trabajador;
        return {
          process: () => navegador.hijo,
          wsEndpoint: () => 'ws://127.0.0.1:45002',
          close: navegador.cerrar,
          kill: navegador.cerrar,
        };
      },
    } },
  });

  function registrar(paso) {
    muestras.push({ paso, ocupado: Boolean(reserva.titular), vivo: pid ? vivo(pid) : null });
  }
  const control = {
    ...e.control, signal: corte.signal, enviar: e.enviar,
    async conectar() {
      const conexion = await e.control.conectar();
      return {
        ...conexion,
        async liberar() { registrar('liberar'); await conexion.liberar(); },
        async cerrar() { registrar('desconectar'); await conexion.cerrar(); },
      };
    },
    async navegador() {
      abierto = await adaptador.abrirNavegador({}, __dirname);
      if (arbol !== 'sin confirmacion') return abierto;
      // El observador del árbol deja de poder certificar la salida.
      const fin = abierto.fin.then(() => { throw new Error('Observador no disponible'); });
      fin.catch(() => {}); // El lanzador debe consumir el rechazo incluso tras otro fallo.
      return { ...abierto, fin };
    },
    casos: [{
      async contexto() { return { async cerrar() {} }; },
      async recorrer(_, signal) {
        const ejecucion = adaptador.ejecutarPlaywright('aislado.e2e.ts', e.control.origen,
          {}, signal, abierto.servidor);
        const trabajador = await cli.listo;
        if (arbol === 'CLI' || arbol === 'tardio') pid = trabajador;
        if (modo === 'interrupcion') corte.abort();
        await ejecucion;
      },
    }],
  };

  try {
    await ajeno.listo;
    const resultado = await lanzar(control);
    registrar('retorno');
    assert.ok(cli && navegador, 'Debe alcanzarse la ejecución real de ambos adaptadores');
    assert.equal(navegador.hijo.exitCode, 0);
    if (modo === 'interrupcion') {
      assert.ok(corte.signal.aborted);
      assert.ok(cli.hijo.signalCode || cli.hijo.exitCode !== 0);
    } else {
      assert.equal(cli.hijo.exitCode, modo === 'exito' ? 0 : 23);
    }
    assert.ok(ajeno.hijo.connected, 'El proceso ajeno debe seguir conectado');
    const respuesta = once(ajeno.hijo, 'message', { signal: AbortSignal.timeout(2000) });
    ajeno.hijo.send('ping');
    const [mensaje, recurso] = await respuesta;
    assert.equal(mensaje, 'vivo');
    assert.equal(recurso, undefined);
    return { resultado, muestras };
  } finally {
    // Limpieza del arnés después de tomar las muestras. El trabajador expira solo.
    await Promise.all([ajeno.cerrar(), navegador?.cerrar(), cli?.cerrar()]);
    if (pid) await esperarSalida(pid);
  }
}

test('CA-6: FinNoConfirmado conserva la sesión y su bloqueo con un descendiente vivo',
  { timeout: 15000 }, async () => {
    const reserva = {};
    const e = escenario(reserva);
    const padre = senuelo('navegador', true);
    const pid = await padre.listo;
    const anticipados = [];
    let dedicada;
    let titular;
    let vivoAlRechazar = false;
    let desconectada = false;
    const control = {
      ...e.control, enviar: e.enviar,
      async conectar() {
        dedicada = await e.control.conectar();
        return {
          ...dedicada,
          async liberar() {
            anticipados.push('liberar');
            await dedicada.liberar();
          },
          async cerrar() {
            await dedicada.cerrar();
            desconectada = true;
            // PostgreSQL suelta los advisory locks de la sesión al desconectar.
            if (reserva.titular === titular) delete reserva.titular;
            anticipados.push('desconectar');
          },
        };
      },
      async navegador() {
        titular = reserva.titular;
        const fin = padre.fin.then(() => {
          vivoAlRechazar = vivo(pid);
          throw new Error('Árbol sin confirmar');
        });
        fin.catch(() => {});
        return { fin, cerrar: padre.cerrar };
      },
      casos: [{ async contexto() { return { async cerrar() {} }; }, async recorrer() {} }],
    };
    try {
      const resultado = await lanzar(control);
      assert.ok(resultado.salida > 0);
      assert.match(resultado.etapa, /cierre sin confirmar/);
      assert.equal(resultado.bloqueoOperativo, true);
      assert.match(resultado.etapa, /bloqueo operativo/);
      assert.ok(titular && padre.hijo.exitCode === 0);
      assert.ok(vivoAlRechazar);
      // El observador nunca emitió una confirmación posterior.
      const segunda = await escenario(reserva).control.conectar();
      try {
        assert.ok(await segunda.validar());
        const adquirio = await segunda.bloquear();
        if (adquirio) await segunda.liberar();
        assert.deepEqual({ anticipados, desconectada, adquirio, retenido: reserva.titular === titular },
          { anticipados: [], desconectada: false, adquirio: false, retenido: true });
      } finally { await segunda.cerrar(); }
    } finally {
      await padre.cerrar();
      await esperarSalida(pid);
      if (dedicada && !desconectada) {
        if (reserva.titular === titular) await dedicada.liberar();
        await dedicada.cerrar();
      }
    }
  });

test('CA-6: tras el plazo conserva el bloqueo hasta confirmar y luego libera y desconecta',
  { timeout: 30000 }, async t => {
    const aviso = t.mock.method(console, 'error', () => {});
    const { resultado, muestras } = await observar('tardio', 'fallo');
    assert.match(resultado.etapa, /recorrido/);
    assert.equal(resultado.salida, 1);
    assert.ok(!resultado.bloqueoOperativo);
    assert.ok(aviso.mock.calls.some(llamada => /bloqueo operativo/i.test(llamada.arguments[0])));
    assert.deepEqual(muestras, [
      { paso: 'liberar', ocupado: true, vivo: false },
      { paso: 'desconectar', ocupado: false, vivo: false },
      { paso: 'retorno', ocupado: false, vivo: false },
    ]);
  });

for (const modo of ['exito', 'fallo', 'interrupcion']) {
  test('CA-6: el proceso ajeno responde tras ' + modo, { timeout: 20000 }, async () => {
    const { resultado } = await observar('sin trabajador', modo);
    assert.equal(resultado.salida === 0, modo === 'exito');
  });

  for (const arbol of ['CLI', 'Chromium']) {
    test('CA-6: conserva el bloqueo hasta salir el descendiente de ' + arbol + ' en ' + modo,
      { timeout: 20000 }, async () => {
        const { resultado, muestras } = await observar(arbol, modo);
        assert.equal(resultado.salida === 0, modo === 'exito');
        assert.deepEqual(muestras, [
          { paso: 'liberar', ocupado: true, vivo: false },
          { paso: 'desconectar', ocupado: false, vivo: false },
          { paso: 'retorno', ocupado: false, vivo: false },
        ]);
      });
  }

  test('CA-6: comunica el cierre sin confirmar incluso tras ' + modo, { timeout: 20000 }, async () => {
    const { resultado, muestras } = await observar('sin confirmacion', modo);
    assert.ok(resultado.salida > 0);
    assert.match(resultado.etapa ?? '', /cerrar|cierre/i);
    if (modo === 'fallo') assert.match(resultado.etapa, /recorrido/);
    if (modo === 'interrupcion') assert.match(resultado.etapa, /interrupcion/);
    assert.ok(!muestras.some(muestra => muestra.paso === 'liberar'));
  });
}
