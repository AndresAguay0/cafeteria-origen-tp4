import { expect, it, describe } from 'vitest';
import { adaptarInventarioDocker } from '../../scripts/testing/inventario-docker';
import type { InspeccionDockerTesting } from '../../scripts/testing/inventario-docker';
import { ejecutarConReserva } from '../../scripts/testing/reserva-exclusiva';
import type { InventarioDocker, PerfilTesting } from '../../src/testing/reserva-exclusiva';

const perfil = {
  tipo: 'docker', destino: { instancia: 'instancia-simulada', base: 'origen_test' },
  ruta: { host: 'db-test', puerto: 5432 }, daemon: 'daemon-simulado', proyecto: 'proyecto-testing',
  contenedor: 'postgres-simulado', red: 'red-simulada', volumen: 'volumen-simulado',
  miembros: ['postgres-simulado', 'observador-simulado'],
  observadores: [{ id: 'observador-simulado', acceso: 'lectura' }],
} as const satisfies PerfilTesting;

const ubicacion = { daemon: perfil.daemon, proyecto: perfil.proyecto };
const inspeccion = {
  daemon: perfil.daemon,
  postgres: {
    direccionPostgres: '172.28.0.2',
    ...ubicacion, id: perfil.contenedor, destino: perfil.destino, volumenDatos: perfil.volumen, puertosPublicados: [],
  },
  red: { ...ubicacion, id: perfil.red, privada: true, compartidaConDesarrollo: false, miembros: perfil.miembros },
  volumen: { ...ubicacion, id: perfil.volumen, compartidoConDesarrollo: false },
  observadores: perfil.observadores,
  resolucion: {
    ruta: perfil.ruta,
    daemon: perfil.daemon,
    red: perfil.red,
    contenedores: [perfil.contenedor],
    direccionPostgres: '172.28.0.2',
  },
  frontera: { esquemaPreparado: true, accesoRestringidoVigente: true, appPreexistenteActiva: false },
} as const satisfies InspeccionDockerTesting;

function admitir(
  inventario: InventarioDocker,
  traza: string[],
  autorizado: Extract<PerfilTesting, { tipo: 'docker' }> = perfil,
) {
  return ejecutarConReserva({ ejecucion: 'corrida-simulada', perfil: autorizado, ruta: autorizado.ruta }, {
    async inventarioLocal() { throw new Error('Inventario local inesperado'); },
    async inventarioDocker(ruta) {
      expect(ruta).toEqual(autorizado.ruta);
      return inventario;
    },
    registro: {
      async intentarCrear(destino) { expect(destino).toEqual(autorizado.destino); traza.push('crear marca'); return true; },
      async retirarPropia() { throw new Error('Retiro inesperado'); },
    },
    async conectarControl() {
      traza.push('conectar');
      return {
        async validarDestino() { return true; }, async intentarBloqueo() { return true; },
        async liberarBloqueo() { throw new Error('Liberación inesperada'); },
        async cerrar() { throw new Error('Cierre inesperado'); },
      };
    },
    async ejecutarSuite() { traza.push('importar'); },
  });
}

it('CA-2: proyecta una inspección privada y coherente al inventario aprobado por el supervisor', async () => {
  const evidencia = adaptarInventarioDocker(perfil.ruta, inspeccion);
  expect(evidencia).toEqual({
    direccionPostgres: '172.28.0.2',
    destino: perfil.destino, ruta: perfil.ruta, daemon: perfil.daemon, proyecto: perfil.proyecto,
    contenedor: perfil.contenedor, red: perfil.red, volumen: perfil.volumen, miembros: perfil.miembros,
    observadores: perfil.observadores, contenedorDestinoEfectivo: perfil.contenedor,
    postgresPublicado: false, appPreexistenteActiva: false, compartidoConDesarrollo: false,
    esquemaPreparado: true, accesoRestringidoVigente: true,
  });
  const traza: string[] = [];
  expect(await admitir(evidencia, traza)).toEqual({ admitida: true });
  expect(traza).toEqual(['crear marca', 'conectar', 'importar']);
});

it('CA-2/CA-5: un alias observado del contenedor conserva la identidad canónica del destino', async () => {
  const ruta = { host: 'db-test.red-simulada', puerto: 5432 };
  const autorizado = { ...perfil, ruta };
  const evidencia = adaptarInventarioDocker(ruta, {
    ...inspeccion, resolucion: { ...inspeccion.resolucion, ruta },
  });
  expect(evidencia).toMatchObject({ ruta, destino: perfil.destino, contenedorDestinoEfectivo: perfil.contenedor });
  const traza: string[] = [];
  expect(await admitir(evidencia, traza, autorizado)).toEqual({ admitida: true });
  expect(traza).toEqual(['crear marca', 'conectar', 'importar']);
});

const observacionesIncompatibles: readonly (readonly [string, Partial<InspeccionDockerTesting>])[] = [
  ['identidad del daemon ausente', { daemon: undefined }],
  ['contenedor de otro daemon', { postgres: { ...inspeccion.postgres, daemon: 'otro-daemon' } }],
  ['contenedor de otro proyecto', { postgres: { ...inspeccion.postgres, proyecto: 'proyecto-desarrollo' } }],
  ['resolución del alias hacia un contenedor distinto', { resolucion: { ...inspeccion.resolucion, contenedores: ['otro-postgres'] } }],
  ['resolución ambigua del alias', { resolucion: { ...inspeccion.resolucion, contenedores: [perfil.contenedor, 'otro-postgres'] } }],
  ['resolución por una red distinta', { resolucion: { ...inspeccion.resolucion, red: 'otra-red' } }],
  ['red sin frontera privada', { red: { ...inspeccion.red, privada: false } }],
  ['red compartida con desarrollo', { red: { ...inspeccion.red, compartidaConDesarrollo: true } }],
  ['un miembro de red externo', { red: { ...inspeccion.red, miembros: [...perfil.miembros, 'contenedor-externo'] } }],
  ['el montaje de datos apunta a otro volumen', { postgres: { ...inspeccion.postgres, volumenDatos: 'otro-volumen' } }],
  ['volumen compartido con desarrollo', { volumen: { ...inspeccion.volumen, compartidoConDesarrollo: true } }],
  ['observador con acceso de escritura', { observadores: [{ id: 'observador-simulado', acceso: 'escritura' }] }],
  ['acceso del observador indeterminado', { observadores: [{ id: 'observador-simulado', acceso: 'desconocido' }] }],
  ['inventario de observadores ausente', { observadores: undefined }],
  ['publicación del puerto de PostgreSQL', { postgres: { ...inspeccion.postgres, puertosPublicados: [5432] } }],
  ['publicación no inspeccionada', { postgres: { ...inspeccion.postgres, puertosPublicados: undefined } }],
  ['app preexistente activa', { frontera: { ...inspeccion.frontera, appPreexistenteActiva: true } }],
  ['política de acceso sin vigencia', { frontera: { ...inspeccion.frontera, accesoRestringidoVigente: false } }],
];

it.each(observacionesIncompatibles)('CA-2: la inspección con %s no autoriza efectos', async (_, diferencia) => {
  // La normalización debe informar evidencia incompleta o incompatible, sin
  // convertir una observación ausente en una confirmación negativa o positiva.
  const evidencia = adaptarInventarioDocker(perfil.ruta, { ...inspeccion, ...diferencia });
  const traza: string[] = [];
  expect(await admitir(evidencia, traza)).toEqual({ admitida: false, etapa: 'perfil' });
  expect(traza).toEqual([]);
});

describe('CA-2: acreditación de dirección PostgreSQL', () => {
  const observacion = {
    ...inspeccion,
    postgres: {
      ...inspeccion.postgres,
      direccionPostgres: '172.28.0.2',
    },
    resolucion: {
      ...inspeccion.resolucion,
      direccionPostgres: '172.28.0.2',
    },
  };

  it('CA-2: proyecta la IP efectiva acreditada', () => {
    expect(
      adaptarInventarioDocker(perfil.ruta, observacion)
    ).toMatchObject({
      direccionPostgres: '172.28.0.2',
    });
  });

  it('CA-2: rechaza una resolución hacia otra IP', () => {
    expect(adaptarInventarioDocker(perfil.ruta, {
      ...observacion,
      resolucion: {
        ...observacion.resolucion,
        direccionPostgres: '172.28.0.3',
      },
    })).toEqual({});
  });

  it('CA-2: rechaza una dirección no acreditada', () => {
    expect(adaptarInventarioDocker(perfil.ruta, {
      ...observacion,
      postgres: {
        ...observacion.postgres,
        direccionPostgres: undefined,
      },
    })).toEqual({});
  });

  it('CA-2: rechaza un alias presentado como IP', () => {
    expect(adaptarInventarioDocker(perfil.ruta, {
      ...observacion,
      postgres: {
        ...observacion.postgres,
        direccionPostgres: 'db-test',
      },
      resolucion: {
        ...observacion.resolucion,
        direccionPostgres: 'db-test',
      },
    })).toEqual({});
  });
});
