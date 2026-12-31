const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');

const env = Object.fromEntries(Object.entries(process.env).filter(([nombre]) =>
  /^(SystemRoot|PATH|TEMP|TMP|ComSpec|PATHEXT|USERPROFILE|USERNAME|LOCALAPPDATA|HOME)$/i.test(nombre)
));
const resultado = spawnSync(process.execPath,
  ['--import', 'tsx', '--test', 'tests/infra-playwright/*.check.ts'],
  { cwd: resolve(__dirname, '../..'), env, stdio: 'inherit' });
if (resultado.error) throw resultado.error;
process.exitCode = resultado.status ?? 2;
