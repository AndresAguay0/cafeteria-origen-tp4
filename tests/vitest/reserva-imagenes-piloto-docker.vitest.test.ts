import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';

interface ServicioPiloto {
  readonly build?: { readonly context: string; readonly dockerfile: string; readonly args?: unknown; readonly secrets?: unknown };
  readonly volumes?: readonly (string | { readonly type: string; readonly source: string; readonly target: string })[];
  readonly volumes_from?: readonly unknown[];
}

function manifiesto(): {
  readonly services: Readonly<Record<string, ServicioPiloto>>;
  readonly volumes: Readonly<Record<string, unknown>>;
} {
  return parse(readFileSync('docker-compose.reserva-piloto.yml', 'utf8'));
}

const recetas = [
  ['db-test', 'docker/testing/piloto-postgres.Dockerfile'],
  ['control-piloto', 'docker/testing/piloto-control.Dockerfile'],
] as const;

it('CA-2/CA-13: solo PostgreSQL monta el volumen de datos gestionado por el proyecto', () => {
  const { services, volumes } = manifiesto();
  const db = services['db-test'];
  expect(db.volumes?.map(montaje => typeof montaje === 'string' ? montaje : (
    montaje.type === 'volume' ? `${montaje.source}:${montaje.target}` : montaje
  ))).toEqual(['datos_piloto:/var/lib/postgresql/data']);
  expect(services['control-piloto'].volumes ?? []).toEqual([]);
  for (const servicio of Object.values(services)) expect(servicio.volumes_from ?? []).toEqual([]);
  expect(volumes).toEqual({ datos_piloto: { driver: 'local' } });
});

it.each(recetas)('CA-2/CA-11: %s construye una imagen desde un contexto de inclusión explícita', (servicio, archivo) => {
  const build = manifiesto().services[servicio].build;
  expect(build).toMatchObject({ context: '.', dockerfile: archivo });
  expect(build?.args).toBeUndefined();
  expect(build?.secrets).toBeUndefined();
  const exclusiones = readFileSync(`${archivo}.dockerignore`, 'utf8').split(/\r?\n/)
    .map(linea => linea.trim()).filter(linea => linea && !linea.startsWith('#'));
  expect(exclusiones[0]).toBe('**');
  expect(exclusiones.some(linea => linea.startsWith('!'))).toBe(true);
  for (const inclusion of exclusiones.filter(linea => linea.startsWith('!'))) {
    expect(inclusion).not.toMatch(/\.env|\.git|\bdocs\b|secret|credential|password|[?*\[]/i);
  }
  const receta = readFileSync(archivo, 'utf8');
  expect(receta).not.toMatch(/^\s*(?:ADD\s|COPY\s+(?:\.|\*)\s)|\.env|\.git|PILOTO_DB_.*PASSWORD/im);
  if (servicio === 'db-test') {
    expect(receta).toMatch(/^COPY\s+docker\/testing\/preparar\.sql\s+\/docker-entrypoint-initdb\.d\/01-preparar\.sql$/m);
    expect(receta).toMatch(/^COPY\s+docker\/initdb\/01-esquema\.sql\s+\/initdb\/01-esquema\.sql$/m);
    expect(receta).not.toMatch(/^\s*COPY\b.*seed/im);
  } else {
    expect(receta).toMatch(/^COPY\b.*package-lock\.json/m);
    expect(receta).toMatch(/^RUN\b.*npm ci\b/m);
    for (const ruta of ['src', 'scripts/testing']) expect(receta).toContain(ruta);
  }
});

it('CA-27: la imagen de control incluye la dependencia de arranque del piloto de CA-31', () => {
  const [, archivo] = recetas[1];
  const receta = readFileSync(archivo, 'utf8');
  const exclusiones = readFileSync(`${archivo}.dockerignore`, 'utf8').split(/\r?\n/);

  expect(receta).toMatch(/^COPY[ \t]+tests[ \t]+\.\/tests\r?$/m);
  expect(exclusiones).toContain('!tests/adopcion-reserva-migracion-funcional-tp4.ts');
});

it('CA-31 retirada REST: la imagen del piloto incluye la limpieza transaccional de pedidos', () => {
  const exclusiones = readFileSync('docker/testing/piloto-control.Dockerfile.dockerignore', 'utf8').split(/\r?\n/);
  expect(exclusiones).toContain('!tests/limpieza-transaccional-pedidos.ts');
});
