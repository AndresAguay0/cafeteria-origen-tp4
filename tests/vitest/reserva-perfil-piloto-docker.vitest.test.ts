import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';

type Recurso = { readonly external?: boolean; readonly name?: string };
type Montaje = { readonly type: string; readonly source: string; readonly target: string; readonly read_only?: boolean };
interface Servicio {
  readonly networks: readonly string[];
  readonly environment?: Readonly<Record<string, string>>;
  readonly volumes?: readonly (string | Montaje)[];
  readonly ports?: readonly unknown[];
  readonly network_mode?: string;
  readonly privileged?: boolean;
  readonly cap_add?: readonly string[];
  readonly env_file?: unknown;
  readonly volumes_from?: readonly string[];
  readonly devices?: readonly string[];
  readonly container_name?: string;
}
interface ComposePiloto {
  readonly name?: string;
  readonly services: Readonly<Record<string, Servicio>>;
  readonly networks: Readonly<Record<string, Recurso & { readonly internal?: boolean }>>;
  readonly volumes: Readonly<Record<string, Recurso | null>>;
}

function leerPerfil(): ComposePiloto {
  const archivo = 'docker-compose.reserva-piloto.yml';
  expect(existsSync(archivo), 'Falta el manifiesto independiente del piloto Docker').toBe(true);
  return parse(readFileSync(archivo, 'utf8'));
}

function montajes(servicio: Servicio): readonly Montaje[] {
  return (servicio.volumes ?? []).map(montaje => {
    if (typeof montaje !== 'string') return montaje;
    const [source, target, modo] = montaje.split(':');
    return { source, target, type: source.startsWith('.') ? 'bind' : 'volume', read_only: modo === 'ro' };
  });
}

it('CA-2: PostgreSQL y control comparten solo una red interna y no publican puertos', () => {
  const { services, networks } = leerPerfil();
  expect(Object.keys(services).sort()).toEqual(['control-piloto', 'db-test']);
  const red = services['db-test'].networks;
  expect(red).toHaveLength(1);
  expect(services['control-piloto'].networks).toEqual(red);
  expect(networks[red[0]]?.internal).toBe(true);
  for (const servicio of Object.values(services)) {
    expect(servicio.ports ?? []).toEqual([]);
    expect(servicio.network_mode).toBeUndefined();
  }
});

it('CA-2: el proyecto de cada ejecución es dueño de su red y del volumen de datos', () => {
  const perfil = leerPerfil();
  expect(perfil.name).toBeUndefined();
  const db = perfil.services['db-test'];
  const red = perfil.networks[db.networks[0]];
  expect(red).toBeDefined();
  expect(red.name).toBeUndefined();
  expect(red.external).not.toBe(true);
  const datos = montajes(db).filter(({ target }) => target === '/var/lib/postgresql/data');
  expect(datos).toHaveLength(1);
  expect(datos[0].type).toBe('volume');
  expect(Object.hasOwn(perfil.volumes, datos[0].source)).toBe(true);
  const volumen = perfil.volumes[datos[0].source];
  expect(volumen?.name).toBeUndefined();
  expect(volumen?.external).not.toBe(true);
  for (const servicio of Object.values(perfil.services)) expect(servicio.container_name).toBeUndefined();
});

it('CA-2/CA-9: la imagen incorpora el esquema y el preparador, sin montar SQL ni instalar seed', () => {
  const db = leerPerfil().services['db-test'];
  expect(montajes(db)).toEqual([
    { type: 'volume', source: 'datos_piloto', target: '/var/lib/postgresql/data', read_only: false },
  ]);
  const receta = readFileSync('docker/testing/piloto-postgres.Dockerfile', 'utf8');
  expect(receta.split(/\r?\n/).filter(linea => /^(COPY|ADD)\b/i.test(linea))).toEqual([
    'COPY docker/testing/preparar.sql /docker-entrypoint-initdb.d/01-preparar.sql',
    'COPY docker/initdb/01-esquema.sql /initdb/01-esquema.sql',
  ]);
});

it('CA-2/CA-8: exige claves explícitas del piloto y entrega al control solo la del rol dedicado', () => {
  const { services } = leerPerfil();
  const db = services['db-test'].environment ?? {};
  const control = services['control-piloto'].environment ?? {};
  expect(db.POSTGRES_DB).toBe('origen_test');
  expect(db.POSTGRES_USER).toBe('origen_test_admin');
  expect(db.POSTGRES_PASSWORD).toMatch(/^\$\{PILOTO_DB_ADMIN_PASSWORD:\?[^}]+\}$/);
  expect(db.DB_PASSWORD).toMatch(/^\$\{PILOTO_DB_PASSWORD:\?[^}]+\}$/);
  expect(control.DB_PASSWORD).toMatch(/^\$\{PILOTO_DB_PASSWORD:\?[^}]+\}$/);
  expect(control).toMatchObject({ DB_HOST: 'db-test', DB_NAME: 'origen_test', DB_USER: 'origen_test_app' });
  expect(String(control.DB_PORT)).toBe('5432');
  expect(Object.values(control).join('\n')).not.toContain('PILOTO_DB_ADMIN_PASSWORD');
  expect(Object.keys(control)).not.toContain('TEST_RESET_TOKEN');
});

it('CA-2/CA-13: el control no recibe montajes del host, credenciales heredadas ni acceso a Docker', () => {
  const control = leerPerfil().services['control-piloto'];
  expect(montajes(control)).toEqual([]);
  expect(control.volumes_from ?? []).toEqual([]);
  expect(control.devices ?? []).toEqual([]);
  expect(control.cap_add ?? []).toEqual([]);
  expect(control.privileged).not.toBe(true);
  expect(control.env_file).toBeUndefined();
  expect(Object.keys(control.environment ?? {}).filter(clave => clave.startsWith('DOCKER_'))).toEqual([]);
});
