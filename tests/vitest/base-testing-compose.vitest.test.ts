import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

type Recurso = { name?: string; external?: boolean } | null;
interface Servicio {
  container_name?: string;
  network_mode?: string;
  networks?: string[] | Record<string, unknown>;
  environment?: Record<string, string> | string[];
  ports?: (string | { host_ip?: string })[];
  volumes?: (string | { type: string; source: string; target: string })[];
}
interface Compose {
  name?: string;
  services: Record<string, Servicio>;
  networks?: Record<string, Recurso>;
  volumes?: Record<string, Recurso>;
}

function entorno(servicio: Servicio) {
  const vars = servicio.environment ?? {};
  if (!Array.isArray(vars)) return vars;
  return Object.fromEntries(vars.map(linea => linea.split(/=(.*)/s, 2)));
}

function redes(servicio: Servicio) {
  expect(servicio.network_mode).toBeUndefined();
  const lista = servicio.networks ?? ['default'];
  return Array.isArray(lista) ? lista : Object.keys(lista);
}

it('CA-13: compose separado aísla app-test, db-test, datos y red sin publicar PostgreSQL', () => {
  const archivos = readdirSync('.').filter(f => /^(docker-)?compose[.-]test(ing)?\.ya?ml$/i.test(f));
  expect(archivos, 'Falta el compose de testing separado de la tarea 4.5').toHaveLength(1);
  const compose: Compose = parse(readFileSync(archivos[0], 'utf8'));
  const app = compose.services['app-test'];
  const db = compose.services['db-test'];
  expect(app).toBeDefined();
  expect(db).toBeDefined();
  expect(compose.services.app).toBeUndefined();
  expect(compose.services.db).toBeUndefined();
  expect(compose.name?.trim()).toBeTruthy();
  expect(compose.name).not.toBe('trabajo-practico-4');
  for (const servicio of [app, db]) {
    expect(['origen_db', 'origen_app']).not.toContain(servicio.container_name);
  }

  const variables = entorno(app);
  expect(variables.NODE_ENV).toBe('test');
  expect(variables.DB_HOST).toBe('db-test');
  expect(String(variables.DB_PORT)).toBe('5432');
  expect(variables.DB_NAME).toBe('origen_test');
  expect(variables.DB_USER).toBe('origen_test_app');
  expect(entorno(db).POSTGRES_DB).toBe('origen_test');
  // POSTGRES_USER inicializa el administrador de la imagen oficial.
  expect(entorno(db).POSTGRES_USER).not.toBe(variables.DB_USER);
  for (const clave of ['DB_PASSWORD', 'TEST_RESET_TOKEN', 'SESSION_SECRET', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) {
    expect(/^\$\{[A-Z_][A-Z0-9_]*:\?[^}]*\}$/.test(variables[clave]), clave).toBe(true);
  }
  expect(db.ports ?? []).toHaveLength(0);
  for (const puerto of app.ports ?? []) {
    const ip = typeof puerto === 'string' ? puerto.split(':')[0] : puerto.host_ip;
    expect(ip).toBe('127.0.0.1');
  }

  const red = redes(app);
  expect(red).toHaveLength(1);
  expect(redes(db)).toEqual(red);
  const recurso = compose.networks?.[red[0]];
  expect(recurso?.external).not.toBe(true);
  expect([red[0], recurso?.name]).not.toContain('red_origen');
  for (const [nombre, servicio] of Object.entries(compose.services)) {
    if (nombre !== 'app-test' && nombre !== 'db-test') expect(redes(servicio)).not.toContain(red[0]);
  }

  const montajes = (db.volumes ?? []).map(v => {
    if (typeof v !== 'string') return v;
    const [source, target] = v.split(':');
    return { source, target, type: 'volume' };
  });
  const datos = montajes.filter(v => v.target === '/var/lib/postgresql/data');
  expect(datos).toHaveLength(1);
  const { source, type } = datos[0];
  expect(type).toBe('volume');
  expect(Object.hasOwn(compose.volumes ?? {}, source)).toBe(true);
  const volumen = compose.volumes?.[source];
  expect(volumen?.external).not.toBe(true);
  expect([source, volumen?.name]).not.toContain('datos_origen');
  expect(volumen?.name).not.toBe('trabajo-practico-4_datos_origen');
});
