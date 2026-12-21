'use strict';

const { run } = require('node:test');
const { channel } = require('node:diagnostics_channel');
const { workerData, parentPort } = require('node:worker_threads');

const { archivo, suite, titulo } = workerData;
const escapar = texto => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const control = new AbortController();

// En este Worker solo run() inicia un proceso. Conservar su objeto hasta
// 'close' permite terminar únicamente ese archivo, sin buscar ni reutilizar PID.
const canal = channel('child_process');
let hijo;
let forzar;
let cierre;
function terminar() {
  if (hijo && !cierre) hijo.kill('SIGKILL');
}
function cancelar() {
  control.abort();
  if (!cierre) forzar = setTimeout(terminar, 250);
}
function registrar({ process: proceso }) {
  canal.unsubscribe(registrar);
  hijo = proceso;
  hijo.once('spawn', () => {
    if (control.signal.aborted) terminar();
  });
  hijo.once('close', (codigo, senal) => {
    clearTimeout(forzar);
    cierre = { codigo, senal };
    finalizar();
  });
}
canal.subscribe(registrar);
parentPort.once('message', cancelar);
process.once('exit', terminar);

const eventos = run({
  files: [archivo],
  execArgv: ['--import', 'tsx'],
  testNamePatterns: [new RegExp('^' + escapar(suite + ' ' + titulo) + '$')],
  signal: control.signal,
});

let cuerpos = 0;
let hojas = 0;
let suites = 0;
let finArchivo = false;
let fin = false;
let terminado = false;
let fallo;
eventos.on('data', ({ type, data }) => {
  if (type === 'test:stderr' && /^\[pg\] (instalado|cierre|bloqueado|fallo) pid=\d+ intentos=\d+\n$/.test(data.message)) {
    process.stderr.write(data.message);
  }
  if (type === 'test:diagnostic' && data.message === 'development ' + titulo) cuerpos++;
  if (type === 'test:fail') {
    const tipo = data.details.error?.failureType;
    fallo ??= tipo === 'hookFailed' ? 'hook' : data.name === titulo ? 'prueba' : 'archivo';
  }
  if (type === 'test:pass') {
    if (data.file !== archivo) fallo ??= 'identidad';
    if (data.skip !== undefined) fallo ??= 'omitida';
    if (data.todo !== undefined) fallo ??= 'pendiente';
    if (data.details.type === 'suite' && data.nesting === 0 && data.name === suite) suites++;
    else if (data.details.type === 'test' && data.nesting === 1 && data.name === titulo) hojas++;
    else if (data.name !== archivo || data.nesting !== 0) fallo ??= 'otra hoja';
  }
  if (type === 'test:summary') {
    if (data.file === archivo) finArchivo = data.success;
    else if (!data.file) fin = data.success;
    else fallo ??= 'resumen';
  }
});

function motivo() {
  if (control.signal.aborted) return 'cancelación';
  if (cierre.senal) return 'señal';
  if (!finArchivo && !hojas && cierre.codigo !== 0 && fallo === 'archivo') return 'interrupción antes del resultado';
  if (fallo === 'hook' || fallo === 'prueba') return fallo;
  if (cierre.codigo !== 0) return 'salida';
  if (!finArchivo || !fin || fallo === 'archivo') return 'cierre';
  if (fallo) return fallo;
  if (hojas === 0) return 'sin coincidencias';
  if (hojas !== 1 || suites !== 1) return 'duplicación';
  if (cuerpos !== 1) return cuerpos ? 'confirmación duplicada' : 'confirmación ausente';
  return null;
}

function finalizar() {
  if (!terminado || !cierre) return;
  parentPort.postMessage({ titulo, fallo: motivo() });
  parentPort.close();
}
eventos.once('end', () => {
  terminado = true;
  if (!hijo) {
    canal.unsubscribe(registrar);
    parentPort.close();
  } else finalizar();
});
