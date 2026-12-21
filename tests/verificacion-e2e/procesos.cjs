// Prueba del supervisor de Windows sin PostgreSQL, servidores, tsx ni Playwright.
const { spawn, spawnSync } = require('node:child_process');
const { createInterface } = require('node:readline');

if (process.argv[2] === 'trabajador') {
  setTimeout(() => {}, 2500);
} else if (process.argv[2] === 'padre') {
  const hijo = spawn(process.execPath, [__filename, 'trabajador'], {
    stdio: 'ignore', detached: true, windowsHide: true,
  });
  hijo.once('error', () => { process.exitCode = 1; });
  hijo.once('spawn', () => {
    hijo.unref();
    process.exitCode = 23;
  });
} else {
  const canal = createInterface({ input: process.stdin });
  const plazo = setTimeout(() => process.exit(1), 20000);
  canal.once('close', () => clearTimeout(plazo));
  let pendiente = false;
  canal.on('line', linea => {
    if (linea !== 'OK') process.exit(1);
    if (!pendiente) {
      const padre = spawnSync(process.execPath, [__filename, 'padre'], { stdio: 'ignore', timeout: 5000 });
      if (padre.status !== 23) process.exit(1);
      pendiente = true;
      console.log('DRENAJE');
    } else {
      clearTimeout(plazo);
      console.log('FIN');
      canal.close();
    }
  });
  console.log('BASE');
}
