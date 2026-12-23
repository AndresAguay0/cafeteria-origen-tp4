import { isIP } from 'node:net';
import type { InventarioDocker, PerfilTesting } from '../../src/testing/reserva-exclusiva';
import { adaptarInventarioDocker, type InspeccionDockerTesting } from './inventario-docker';

export interface TransporteComandosDocker {
  ejecutar(argumentos: readonly string[]): Promise<{
    readonly codigo: number;
    readonly stdout: string;
    readonly stderr: string;
  }>;
}

type PerfilDocker = Extract<PerfilTesting, { tipo: 'docker' }>;

export interface PuertosInspeccionDockerHost {
  readonly docker: TransporteComandosDocker;
  resolverDbTest?(): Promise<readonly string[]>;
  observarFrontera(recursos: {
    readonly daemon: string;
    readonly proyecto: string;
    readonly contenedor: string;
    readonly red: string;
    readonly volumen: string;
    readonly control: string;
  }): Promise<Pick<InspeccionDockerTesting, 'frontera' | 'observadores'> & {
    readonly destino?: PerfilDocker['destino'];
  }>;
}

interface ContenedorObservado {
  readonly Id?: unknown;
  readonly Proyecto?: unknown;
  readonly Running?: unknown;
  readonly NetworkMode?: unknown;
  readonly Networks?: unknown;
  readonly Ports?: unknown;
}

interface RedObservada {
  readonly Id?: unknown;
  readonly Proyecto?: unknown;
  readonly Internal?: unknown;
  readonly Containers?: unknown;
}

interface VolumenObservado {
  readonly Name?: unknown;
  readonly Proyecto?: unknown;
}

const plantillaProyecto = '{{json (index .Labels "com.docker.compose.project")}}';
const plantillaProyectoContenedor = '{{json (index .Config.Labels "com.docker.compose.project")}}';
export const formatosInspeccionDocker = {
  frontera: '{"Id":{{json .Id}},"Privileged":{{json .HostConfig.Privileged}},"PidMode":{{json .HostConfig.PidMode}},"IpcMode":{{json .HostConfig.IpcMode}},"CapAdd":{{json .HostConfig.CapAdd}},"Devices":{{json .HostConfig.Devices}},"SecurityOpt":{{json .HostConfig.SecurityOpt}}}',
  montajesCustodia: `{"Id":{{json .Id}},"Proyecto":${plantillaProyectoContenedor},"Montajes":[{{range $i, $montaje := .Mounts}}{{if $i}},{{end}}{"Type":{{json $montaje.Type}},"Name":{{json $montaje.Name}},"Destination":{{json $montaje.Destination}}}{{end}}]}`,
  volumenCustodia: `{"Name":{{json .Name}},"Proyecto":${plantillaProyecto},"Clave":{{json (index .Labels "com.docker.compose.volume")}},"Driver":{{json .Driver}},"Scope":{{json .Scope}},"Options":{{json .Options}}}`,
  contenedor: `{"Id":{{json .Id}},"Proyecto":${plantillaProyectoContenedor},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"Networks":{{json .NetworkSettings.Networks}},"Ports":{{json .NetworkSettings.Ports}}}`,
  red: `{"Id":{{json .Id}},"Proyecto":${plantillaProyecto},"Internal":{{json .Internal}},"Containers":{{json .Containers}}}`,
  volumen: `{"Name":{{json .Name}},"Proyecto":${plantillaProyecto}}`,
  montaje: '{{range .Mounts}}{{if and (eq .Type "volume") (eq .Destination "/var/lib/postgresql/data")}}{{println .Name}}{{end}}{{end}}',
} as const;

function objetoJson<T>(texto: string): T | undefined {
  try {
    const valor: unknown = JSON.parse(texto);
    if (valor !== null && typeof valor === 'object' && !Array.isArray(valor)) return valor as T;
  } catch {
    return undefined;
  }
  return undefined;
}

function identificador(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.trim() === valor;
}

function direccionEnRed(contenedor: ContenedorObservado, red: string): string | undefined {
  if (!contenedor.Networks || typeof contenedor.Networks !== 'object' || Array.isArray(contenedor.Networks)) return undefined;
  const conexiones = Object.values(contenedor.Networks as Record<string, unknown>);
  if (conexiones.length !== 1) return undefined;
  const redes = Object.values(contenedor.Networks as Record<string, unknown>).filter(
    (adjunta): adjunta is Record<string, unknown> =>
      adjunta !== null && typeof adjunta === 'object' && !Array.isArray(adjunta) &&
      (adjunta as Record<string, unknown>).NetworkID === red,
  );
  if (redes.length !== 1) return undefined;
  const direccion = redes[0]?.IPAddress;
  return typeof direccion === 'string' && isIP(direccion) !== 0 ? direccion : undefined;
}

function direccionesResueltas(texto: string, alias: string): string[] {
  const direcciones = new Set<string>();
  for (const linea of texto.split(/\r?\n/)) {
    const [direccion, , nombre] = linea.trim().split(/\s+/);
    if (nombre === alias && direccion && isIP(direccion) !== 0) direcciones.add(direccion);
  }
  return [...direcciones];
}

export async function inspeccionarDockerHost(
  perfil: PerfilDocker,
  control: string,
  puertos: PuertosInspeccionDockerHost,
): Promise<InventarioDocker> {
  try {
    if (!identificador(perfil.daemon) || !identificador(perfil.proyecto) ||
        !identificador(perfil.contenedor) || !identificador(perfil.red) ||
        !identificador(perfil.volumen) || !identificador(control) ||
        perfil.ruta.puerto !== 5432 || perfil.miembros.length === 0 ||
        !perfil.miembros.includes(perfil.contenedor)) return {};

    const ejecutar = async (argumentos: readonly string[]): Promise<string | undefined> => {
      const respuesta = await puertos.docker.ejecutar(argumentos);
      return respuesta.codigo === 0 && typeof respuesta.stdout === 'string' && respuesta.stdout.length > 0
        ? respuesta.stdout : undefined;
    };

    const daemonTexto = await ejecutar(['info', '--format', '{{json .ID}}']);
    if (!daemonTexto) return {};
    let daemon: unknown;
    try { daemon = JSON.parse(daemonTexto); } catch { return {}; }
    if (daemon !== perfil.daemon) return {};

    const [postgresTexto, controlTexto, redTexto, volumenTexto, montajeTexto, usuariosTexto] = await Promise.all([
      ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.contenedor, perfil.contenedor]),
      ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.contenedor, control]),
      ejecutar(['network', 'inspect', '--format', formatosInspeccionDocker.red, perfil.red]),
      ejecutar(['volume', 'inspect', '--format', formatosInspeccionDocker.volumen, perfil.volumen]),
      ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.montaje, perfil.contenedor]),
      ejecutar(['container', 'ls', '--all', '--no-trunc', '--filter', `volume=${perfil.volumen}`, '--format', '{{.ID}}']),
    ]);
    if (!postgresTexto || !controlTexto || !redTexto || !volumenTexto || !montajeTexto || !usuariosTexto) return {};

    const postgres = objetoJson<ContenedorObservado>(postgresTexto);
    const supervisor = objetoJson<ContenedorObservado>(controlTexto);
    const red = objetoJson<RedObservada>(redTexto);
    const volumen = objetoJson<VolumenObservado>(volumenTexto);
    if (!postgres || !supervisor || !red || !volumen ||
        postgres.Id !== perfil.contenedor || supervisor.Id !== control || red.Id !== perfil.red ||
        volumen.Name !== perfil.volumen || postgres.Proyecto !== perfil.proyecto ||
        supervisor.Proyecto !== perfil.proyecto || red.Proyecto !== perfil.proyecto ||
        volumen.Proyecto !== perfil.proyecto || postgres.Running !== true || supervisor.Running !== true ||
        red.Internal !== true || postgres.NetworkMode === 'host' || supervisor.NetworkMode === 'host' ||
        !red.Containers || typeof red.Containers !== 'object' || Array.isArray(red.Containers)) return {};

    const miembros = Object.keys(red.Containers);
    const autorizados = new Set(perfil.miembros);
    if (miembros.length !== autorizados.size || miembros.some(miembro => !autorizados.has(miembro)) ||
        !miembros.includes(control) || !miembros.includes(perfil.contenedor)) return {};

    const ipPostgres = direccionEnRed(postgres, perfil.red);
    const ipControl = direccionEnRed(supervisor, perfil.red);
    if (!ipPostgres || !ipControl ||
        !montajeTexto.split(/\r?\n/).some(linea => linea.trim() === perfil.volumen)) return {};

    const usuarios = usuariosTexto.split(/\r?\n/).map(linea => linea.trim()).filter(Boolean);
    if (usuarios.length !== 1 || usuarios[0] !== perfil.contenedor) return {};

    const publicaciones = postgres.Ports;
    if (!publicaciones || typeof publicaciones !== 'object' || Array.isArray(publicaciones) ||
        Object.keys(publicaciones).length !== 1 ||
        !Object.prototype.hasOwnProperty.call(publicaciones, '5432/tcp') ||
        (publicaciones as Record<string, unknown>)['5432/tcp'] !== null ||
        !supervisor.Ports || typeof supervisor.Ports !== 'object' || Array.isArray(supervisor.Ports) ||
        Object.keys(supervisor.Ports).length !== 0) return {};

    const direcciones = puertos.resolverDbTest
      ? await puertos.resolverDbTest()
      : direccionesResueltas(await ejecutar(['exec', control, 'getent', 'ahostsv4', perfil.ruta.host]) ?? '', perfil.ruta.host);
    if (direcciones.length !== 1 || direcciones[0] !== ipPostgres) return {};

    const evidenciaFrontera = await puertos.observarFrontera({
      daemon: perfil.daemon, proyecto: perfil.proyecto, contenedor: perfil.contenedor,
      red: perfil.red, volumen: perfil.volumen, control,
    });
    if (!evidenciaFrontera.destino || !evidenciaFrontera.frontera || !evidenciaFrontera.observadores) return {};

    return adaptarInventarioDocker(perfil.ruta, {
      daemon: perfil.daemon,
      postgres: {
        id: perfil.contenedor, daemon: perfil.daemon, proyecto: perfil.proyecto,
        destino: evidenciaFrontera.destino, volumenDatos: perfil.volumen,
        puertosPublicados: [], direccionPostgres: ipPostgres,
      },
      red: {
        id: perfil.red, daemon: perfil.daemon, proyecto: perfil.proyecto,
        privada: true, compartidaConDesarrollo: false, miembros,
      },
      volumen: { id: perfil.volumen, daemon: perfil.daemon, proyecto: perfil.proyecto, compartidoConDesarrollo: false },
      observadores: evidenciaFrontera.observadores,
      resolucion: {
        ruta: perfil.ruta, daemon: perfil.daemon, red: perfil.red,
        contenedores: [perfil.contenedor], direccionPostgres: direcciones[0],
      },
      frontera: evidenciaFrontera.frontera,
    });
  } catch {
    return {};
  }
}
