// Cada padre anuncia el PID de su trabajador antes de poder salir.
const { spawn } = require('node:child_process');
const { join } = require('node:path');

const [rol, conTrabajador] = process.argv.slice(2);
if (!process.send) process.exit(2);
const limite = setTimeout(() => process.exit(3), 20000);
process.once('disconnect', () => process.exit(4));
process.on('message', mensaje => {
  if (mensaje === 'ping') return process.send('vivo');
  if (mensaje !== 'terminar') process.exit(5);
  clearTimeout(limite);
  process.exit(0);
});

function anunciar(pid) {
  process.send({ pid }, () => {
    if (rol === 'exito') process.stdout.write('E2E_OK', () => process.exit(0));
    if (rol === 'fallo') process.exit(23);
    // El CLI interrumpido espera la señal del adaptador. El navegador espera su cierre.
  });
}

if (conTrabajador === 'si' || conTrabajador === 'tardio') {
  const args = conTrabajador === 'tardio'
    ? ['-e', 'setTimeout(() => {}, 13000)']
    : [join(__dirname, '../verificacion-e2e/procesos.cjs'), 'trabajador'];
  const hijo = spawn(process.execPath, args, {
    detached: true, windowsHide: true, stdio: 'ignore', env: { SystemRoot: process.env.SystemRoot },
  });
  hijo.once('error', () => process.exit(6));
  hijo.once('spawn', () => {
    hijo.unref();
    anunciar(hijo.pid);
  });
} else {
  anunciar(null);
}
