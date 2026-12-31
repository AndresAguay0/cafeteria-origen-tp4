import fs from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { expect, test } from 'vitest';

const virtual = path.posix;
const raizFixture = '/proyecto';
const app = 'src/app.ts';
const carga = 'src/routes/admin.routes.ts';
const esquema = 'src/graphql/schema.graphql';
const diagnostico = 'src/routes/debug.routes.ts';
const archivoChecklist = 'scripts/check-security.ts';
const checklist = ts.transpileModule(fs.readFileSync(archivoChecklist, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

function cambiar(archivo: string, original: string, nuevo = '') {
  const texto = fs.readFileSync(archivo, 'utf8').replaceAll('\r\n', '\n');
  expect(texto.split(original), archivo + ' debe contener el fragmento de control una sola vez').toHaveLength(2);
  return texto.replace(original, nuevo);
}

function ejecutarChecklist(cambios: Readonly<Record<string, string>> = {}) {
  const stdout: string[] = [];
  const proceso = { stdout: { isTTY: false }, exitCode: 0 };
  const remapear = (ruta: string) => {
    const relativa = virtual.relative(raizFixture, ruta);
    if (relativa === 'src' || relativa.startsWith('src/') || ['Dockerfile', 'docker-compose.yml'].includes(relativa)) {
      return relativa;
    }
    throw new Error('Lectura fuera de la fixture estática: ' + relativa);
  };
  const fsFixture = {
    existsSync(ruta: string) {
      const relativa = remapear(ruta);
      return Object.hasOwn(cambios, relativa) || fs.existsSync(relativa);
    },
    statSync(ruta: string) {
      const relativa = remapear(ruta);
      return Object.hasOwn(cambios, relativa) ? { isFile: () => true } : fs.statSync(relativa);
    },
    readFileSync(ruta: string) {
      const relativa = remapear(ruta);
      return cambios[relativa] ?? fs.readFileSync(relativa, 'utf8');
    },
    readdirSync(ruta: string) {
      const relativa = remapear(ruta);
      const entradas = fs.readdirSync(relativa, { withFileTypes: true });
      const entradasVirtuales = Object.keys(cambios)
        .filter(archivo => virtual.dirname(archivo) === relativa &&
          !entradas.some(entrada => entrada.name === virtual.basename(archivo)))
        .map(archivo => ({ name: virtual.basename(archivo), isDirectory: () => false }));
      return [...entradas, ...entradasVirtuales];
    },
  };
  runInNewContext(checklist, {
    __dirname: virtual.join(raizFixture, 'scripts'),
    exports: {},
    console: { log: (linea: string) => stdout.push(linea ?? '') },
    process: proceso,
    require(modulo: string) {
      if (modulo === 'fs' || modulo === 'node:fs') return fsFixture;
      if (modulo === 'path' || modulo === 'node:path') return virtual;
      throw new Error('El checklist aislado no puede cargar ' + modulo);
    },
  }, { filename: archivoChecklist, timeout: 3000 });

  const controles = new Map<string, string>();
  for (const linea of stdout) {
    const registro = /^\s*([✔✘○])\s+([A-Z]+-\d+)\s/.exec(linea);
    if (!registro) continue;
    const [, estado, id] = registro;
    expect(controles.has(id), 'control repetido ' + id).toBe(false);
    controles.set(id, estado);
  }
  return { controles, salida: proceso.exitCode };
}

const fixtureDiagnosticoProtegido = [
  "import { Router } from 'express';",
  "import { requiereSesion, requiereRol } from '../middleware/auth';",
  'const router = Router();',
  "router.get('/', requiereSesion, requiereRol('admin'), (_req, res) => res.json({ ok: true }));",
  'export default router;',
].join('\n');

test('CA-29/31: acredita la retirada del diagnóstico y los controles vigentes de imágenes', () => {
  const { controles } = ejecutarChecklist();
  for (const id of ['CFG-03', 'CFG-04', 'AUTH-14', 'CSRF-01', 'CSRF-03', 'VAL-04', 'VAL-05']) {
    expect.soft(controles.get(id), id).toBe('✔');
  }
});

test('CA-29/31: detecta un diagnóstico todavía montado en el árbol de comprobación', () => {
  const { controles, salida } = ejecutarChecklist({
    [app]: cambiar(app, "  app.use('/api', rutaNoEncontrada);", [
      "  app.use('/api/_diagnostico', diagnostico);",
      "  app.use('/api', rutaNoEncontrada);",
    ].join('\n')).replace("import config from './config';", [
      "import config from './config';",
      "import diagnostico from './routes/debug.routes';",
    ].join('\n')),
    [diagnostico]: fixtureDiagnosticoProtegido,
  });
  expect(controles.get('CFG-03')).toBe('✘');
  expect(salida).toBe(1);
});

test('CA-29/31: detecta una operación de diagnóstico todavía publicada en el esquema de la fixture', () => {
  const { controles, salida } = ejecutarChecklist({
    [diagnostico]: fixtureDiagnosticoProtegido,
    [esquema]: cambiar(esquema, 'type Query {', 'type Query {\n  diagnostico: String'),
  });
  expect(controles.get('CFG-04')).toBe('✘');
  expect(salida).toBe(1);
});

test.each([
  ['sesión', 'AUTH-14', app, "    requiereSesion,\n"],
  ['rol ADMIN', 'AUTH-14', app, "    requiereRol('admin'),\n"],
  ['CSRF de la subida', 'CSRF-01', app, "    proteccionCsrf,\n"],
  ['origen de la subida', 'CSRF-03', app, "    proteccionCsrf,\n"],
  ['extensión permitida', 'VAL-04', carga, '    if (!extensionesPermitidas.includes(extension)) {\n' +
    '      return res.status(400).json({\n' +
    "        error: 'Formato de archivo no permitido.',\n" +
    '      });\n    }\n'],
  ['tamaño máximo', 'VAL-05', carga, ' || buffer.length > MAX_FILE_BYTES'],
] as const)('CA-31: detecta cuando falta %s en la fixture de imágenes', (_caso, id, archivo, fragmento) => {
  const referencia = ejecutarChecklist().controles;
  const mutado = ejecutarChecklist({ [archivo]: cambiar(archivo, fragmento) });
  expect.soft(referencia.get(id), 'El control debe aprobar con la implementación vigente').toBe('✔');
  const resultado = expect(mutado.controles.get(id), 'El mismo control debe fallar si falta la protección');
  if (id === 'CSRF-03') {
    resultado.toMatch(/^[✘○]$/);
  } else {
    resultado.toBe('✘');
    expect(mutado.salida).toBe(1);
  }
});
