import { expect, it, vi } from 'vitest';
import { inspeccionarDockerHost, type PuertosInspeccionDockerHost } from '../../scripts/testing/inspeccion-docker-host';
import { ejecutarConReserva } from '../../scripts/testing/reserva-exclusiva';
import type { InventarioDocker, PerfilTesting } from '../../src/testing/reserva-exclusiva';

const db = 'a'.repeat(64);
const control = 'b'.repeat(64);
const observador = 'c'.repeat(64);
const red = 'd'.repeat(64);
const ip = '172.28.0.2';
const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const perfil = {
  tipo: 'docker', destino, ruta: { host: 'db-test', puerto: 5432 },
  daemon: 'daemon-pruebas', proyecto: 'reserva-test',
  contenedor: db, red, volumen: 'reserva-test-datos',
  miembros: [db, control, observador],
  observadores: [{ id: observador, acceso: 'lectura' }],
} satisfies PerfilTesting;

const proyecto = '{{json (index .Labels "com.docker.compose.project")}}';
const proyectoContenedor = '{{json (index .Config.Labels "com.docker.compose.project")}}';
// Seleccionar campos en el daemon evita recibir y luego descartar Config.Env.
const formatoContenedor = `{"Id":{{json .Id}},"Proyecto":${proyectoContenedor},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"Networks":{{json .NetworkSettings.Networks}},"Ports":{{json .NetworkSettings.Ports}}}`;
const comandos = {
  daemon: ['info', '--format', '{{json .ID}}'],
  postgres: ['container', 'inspect', '--format', formatoContenedor, db],
  control: ['container', 'inspect', '--format', formatoContenedor, control],
  red: ['network', 'inspect', '--format',
    `{"Id":{{json .Id}},"Proyecto":${proyecto},"Internal":{{json .Internal}},"Containers":{{json .Containers}}}`, red],
  volumen: ['volume', 'inspect', '--format', `{"Name":{{json .Name}},"Proyecto":${proyecto}}`, perfil.volumen],
  montaje: ['container', 'inspect', '--format',
    '{{range .Mounts}}{{if and (eq .Type "volume") (eq .Destination "/var/lib/postgresql/data")}}{{println .Name}}{{end}}{{end}}', db],
  usuariosVolumen: ['container', 'ls', '--all', '--no-trunc', '--filter', `volume=${perfil.volumen}`, '--format', '{{.ID}}'],
  resolucion: ['exec', control, 'getent', 'ahostsv4', perfil.ruta.host],
} as const;

type Consulta = keyof typeof comandos;
type Respuesta = Awaited<ReturnType<PuertosInspeccionDockerHost['docker']['ejecutar']>>;
const salida = (stdout: string): Respuesta => ({ codigo: 0, stdout, stderr: '' });
const json = (valor: unknown) => salida(JSON.stringify(valor));

const conexion = (direccion: string) => ({
  NetworkMode: 'reserva-test_privada',
  Networks: { 'reserva-test_privada': { NetworkID: red, IPAddress: direccion } },
});
const postgres = {
  Id: db, Proyecto: perfil.proyecto, Running: true, ...conexion(ip), Ports: { '5432/tcp': null },
};
const supervisor = {
  Id: control, Proyecto: perfil.proyecto, Running: true, ...conexion('172.28.0.3'), Ports: {},
};
const redObservada = {
  Id: red, Proyecto: perfil.proyecto, Internal: true,
  Containers: {
    [db]: { IPv4Address: `${ip}/24` },
    [control]: { IPv4Address: '172.28.0.3/24' },
    [observador]: { IPv4Address: '172.28.0.4/24' },
  },
};
const volumen = { Name: perfil.volumen, Proyecto: perfil.proyecto };
const frontera = {
  destino, observadores: perfil.observadores,
  frontera: { esquemaPreparado: true, accesoRestringidoVigente: true, appPreexistenteActiva: false },
};
const respuestas: Record<Consulta, Respuesta> = {
  daemon: json(perfil.daemon), postgres: json(postgres), control: json(supervisor),
  red: json(redObservada), volumen: json(volumen), montaje: salida(`${perfil.volumen}\n`),
  usuariosVolumen: salida(`${db}\n`),
  resolucion: salida(`${ip} STREAM db-test\n${ip} DGRAM\n${ip} RAW\n`),
};

function escenario(
  cambios: Partial<typeof respuestas> = {},
  evidencia: Awaited<ReturnType<PuertosInspeccionDockerHost['observarFrontera']>> = frontera,
) {
  const ejecutar = vi.fn(async (args: readonly string[]) => {
    const consulta = (Object.keys(comandos) as Consulta[]).find(clave =>
      comandos[clave].length === args.length && comandos[clave].every((arg, i) => arg === args[i]),
    );
    if (!consulta) throw new Error('Comando Docker fuera de las proyecciones autorizadas.');
    return cambios[consulta] ?? respuestas[consulta];
  });
  const observarFrontera = vi.fn<PuertosInspeccionDockerHost['observarFrontera']>(async () => evidencia);
  return {
    ejecutar, observarFrontera,
    inspeccionar: () => inspeccionarDockerHost(perfil, control, { docker: { ejecutar }, observarFrontera }),
  };
}

async function verificarRechazo(inventario: InventarioDocker) {
  const crearMarca = vi.fn(async () => true);
  const conectarControl = vi.fn(async () => { throw new Error('Conexión inesperada'); });
  const ejecutarSuite = vi.fn(async () => undefined);
  const resultado = await ejecutarConReserva({ ejecucion: 'simulada', ruta: perfil.ruta, perfil }, {
    inventarioDocker: async () => inventario,
    inventarioLocal: async () => { throw new Error('Inventario local inesperado'); },
    registro: { intentarCrear: crearMarca, retirarPropia: async () => false },
    conectarControl, ejecutarSuite,
  });
  expect(resultado).toEqual({ admitida: false, etapa: 'perfil' });
  expect(crearMarca).not.toHaveBeenCalled();
  expect(conectarControl).not.toHaveBeenCalled();
  expect(ejecutarSuite).not.toHaveBeenCalled();
}

it('CA-2: proyecta el inventario efectivo y resuelve el alias desde el contenedor de control privado', async () => {
  const caso = escenario();
  expect(await caso.inspeccionar()).toEqual({
    destino, ruta: perfil.ruta, daemon: perfil.daemon, proyecto: perfil.proyecto,
    contenedor: db, red, volumen: perfil.volumen, miembros: perfil.miembros, observadores: perfil.observadores,
    contenedorDestinoEfectivo: db, direccionPostgres: ip, postgresPublicado: false,
    compartidoConDesarrollo: false, ...frontera.frontera,
  });
  for (const comando of Object.values(comandos)) {
    expect(caso.ejecutar).toHaveBeenCalledWith(comando);
  }
  const solicitudes = caso.ejecutar.mock.calls.map(([args]) => args.join(' '));
  expect(solicitudes.every(solicitud => !/\.Env\b|\bprintenv\b|\{\{json \.\}\}/i.test(solicitud))).toBe(true);
  expect(caso.observarFrontera).toHaveBeenCalledWith({
    daemon: perfil.daemon, proyecto: perfil.proyecto, contenedor: db, red, volumen: perfil.volumen, control,
  });
});

const incompatibles: readonly (readonly [string, Partial<typeof respuestas>])[] = [
  ['identidad del daemon ausente', { daemon: salida('') }],
  ['daemon distinto', { daemon: json('otro-daemon') }],
  ['contenedor PostgreSQL distinto', { postgres: json({ ...postgres, Id: 'otro-contenedor' }) }],
  ['proyecto de PostgreSQL distinto', { postgres: json({ ...postgres, Proyecto: 'desarrollo' }) }],
  ['red no interna', { red: json({ ...redObservada, Internal: false }) }],
  ['miembro externo en la red', { red: json({ ...redObservada, Containers: {
    ...redObservada.Containers, externo: { IPv4Address: '172.28.0.5/24' },
  } }) }],
  ['control fuera de la red de PostgreSQL', { control: json({ ...supervisor, Networks: {} }) }],
  ['PostgreSQL en modo de red host', { postgres: json({ ...postgres, NetworkMode: 'host' }) }],
  ['volumen de otro proyecto', { volumen: json({ ...volumen, Proyecto: 'desarrollo' }) }],
  ['volumen montado distinto', { montaje: salida('datos-desarrollo\n') }],
  ['otro contenedor usa el volumen', { usuariosVolumen: salida(`${db}\ncontenedor-desarrollo\n`) }],
  ['puerto publicado incluso en loopback', { postgres: json({
    ...postgres, Ports: { '5432/tcp': [{ HostIp: '127.0.0.1', HostPort: '15432' }] },
  }) }],
  ['publicaciones sin evidencia', { postgres: json({ ...postgres, Ports: undefined }) }],
  ['alias con varias direcciones', { resolucion: salida(`${ip} STREAM db-test\n172.28.0.9 STREAM db-test\n`) }],
  ['PostgreSQL también está conectado a una red ajena', { postgres: json({
    ...postgres, Networks: { ...postgres.Networks, ajena: { NetworkID: 'red-ajena', IPAddress: '172.29.0.2' } },
  }) }],
  ['control también está conectado a una red ajena', { control: json({
    ...supervisor, Networks: { ...supervisor.Networks, ajena: { NetworkID: 'red-ajena', IPAddress: '172.29.0.3' } },
  }) }],
  ['PostgreSQL tiene otra publicación aunque 5432/tcp siga privado', { postgres: json({
    ...postgres, Ports: { ...postgres.Ports, '5433/tcp': [{ HostIp: '127.0.0.1', HostPort: '15433' }] },
  }) }],
  ['control publica un puerto en el host', { control: json({
    ...supervisor, Ports: { '3000/tcp': [{ HostIp: '127.0.0.1', HostPort: '13000' }] },
  }) }],
  ['IP resuelta distinta a la observada en el contenedor', { resolucion: salida('172.28.0.9 STREAM db-test\n') }],
  ['IP del contenedor ausente aunque el alias resuelva', { postgres: json({ ...postgres, ...conexion('') }) }],
];

it.each(incompatibles)('CA-2: %s impide adquirir la reserva', async (_, cambios) => {
  await verificarRechazo(await escenario(cambios).inspeccionar());
});

it.each([
  ['observadores sin evidencia', { ...frontera, observadores: undefined }],
  ['observador con acceso escritor', { ...frontera, observadores: [{ id: observador, acceso: 'escritura' }] }],
  ['restricción de acceso sin vigencia', { ...frontera, frontera: { ...frontera.frontera, accesoRestringidoVigente: false } }],
  ['aplicación preexistente activa', { ...frontera, frontera: { ...frontera.frontera, appPreexistenteActiva: true } }],
  ['identidad de base solo declarada en el perfil', { ...frontera, destino: undefined }],
] as const)('CA-2: rechaza %s aun con topología coincidente', async (_, evidencia) => {
  await verificarRechazo(await escenario({}, evidencia).inspeccionar());
});

it('CA-2/CA-11: un fallo del transporte no expone su salida cruda ni habilita admisión', async () => {
  const marcador = 'DATO_SENSIBLE_SIMULADO';
  const caso = escenario({ postgres: { codigo: 1, stdout: marcador, stderr: marcador } });
  const registro = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  const errores = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    const evidencia = await caso.inspeccionar();
    expect(JSON.stringify([evidencia, registro.mock.calls, errores.mock.calls, avisos.mock.calls])).not.toContain(marcador);
    await verificarRechazo(evidencia);
  } finally {
    registro.mockRestore();
    errores.mockRestore();
    avisos.mockRestore();
  }
});
