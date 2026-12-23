import { expect, it } from 'vitest';
import { ejecutarConReserva } from '../../scripts/testing/reserva-exclusiva';
import type { PuertosReserva, RegistroReserva, SesionControl } from '../../scripts/testing/reserva-exclusiva';
import type {
  DestinoCanonico, InventarioDocker, InventarioLocal, PerfilTesting, RutaTesting,
} from '../../src/testing/reserva-exclusiva';

// La misma pareja de scripts/e2e/bloqueo.ts, sin importar su adaptador.
const clavePlaywright = [0x454245, 1] as const;
const destino = { instancia: 'instancia-simulada', base: 'base-de-prueba' };
const local = {
  tipo: 'local', destino, ruta: { host: '127.0.0.1', puerto: 15432 },
  servicio: 'servicio-dedicado', ambito: 'ambito-supervisado',
} as const satisfies PerfilTesting;
const docker = {
  tipo: 'docker', destino, ruta: { host: 'db-test', puerto: 5432 },
  daemon: 'daemon-de-prueba', proyecto: 'proyecto-de-prueba',
  contenedor: 'contenedor-de-prueba', red: 'red-privada', volumen: 'volumen-dedicado',
  miembros: ['contenedor-de-prueba', 'monitor-de-prueba'],
  observadores: [{ id: 'monitor-de-prueba', acceso: 'lectura' }],
} as const satisfies PerfilTesting;

const evidenciaLocal = {
  destino, ruta: local.ruta, servicio: local.servicio, ambito: local.ambito,
  esquemaPreparado: true, accesoRestringidoVigente: true, accesoExternoObservable: false,
} satisfies InventarioLocal;
const evidenciaDocker = {
  destino, ruta: docker.ruta, daemon: docker.daemon, proyecto: docker.proyecto,
  contenedor: docker.contenedor, red: docker.red, volumen: docker.volumen,
  miembros: docker.miembros, observadores: docker.observadores,
  contenedorDestinoEfectivo: docker.contenedor, esquemaPreparado: true,
  accesoRestringidoVigente: true, postgresPublicado: false,
  appPreexistenteActiva: false, compartidoConDesarrollo: false,
  direccionPostgres: '172.28.0.2',
} satisfies InventarioDocker;

function registroSimulado() {
  const marcas = new Map<string, string>();
  const clave = ({ instancia, base }: DestinoCanonico) => JSON.stringify([instancia, base]);
  return {
    marcas,
    clave,
    puerto(traza: string[]): RegistroReserva {
      return {
        async intentarCrear(candidato, ejecucion) {
          traza.push('intentar marca');
          const id = clave(candidato);
          // No hay suspensión entre comprobar y crear.
          if (marcas.has(id)) return false;
          marcas.set(id, ejecucion);
          return true;
        },
        async retirarPropia(candidato, ejecucion) {
          traza.push('intentar retirar marca');
          const id = clave(candidato);
          return marcas.get(id) === ejecucion && marcas.delete(id);
        },
      };
    },
  };
}

function invocacion(opciones: {
  perfil: PerfilTesting;
  ejecucion?: string;
  ruta?: RutaTesting;
  inventarioLocal?: InventarioLocal;
  inventarioDocker?: InventarioDocker;
  registro?: ReturnType<typeof registroSimulado>;
  bloqueo?: { titular: string | undefined };
  mantenerSuite?: () => Promise<void>;
}) {
  const { perfil, ruta = perfil.ruta, ejecucion = 'ejecucion-A' } = opciones;
  const registro = opciones.registro ?? registroSimulado();
  const bloqueo: { titular: string | undefined } = opciones.bloqueo ?? { titular: undefined };
  const traza: string[] = [];
  const sesion: SesionControl = {
    async validarDestino(efectivo) {
      traza.push('validar sesión');
      expect(efectivo).toEqual(destino);
      return true;
    },
    async intentarBloqueo(clave) {
      traza.push('intentar bloqueo');
      expect(clave).toEqual(clavePlaywright);
      if (bloqueo.titular !== undefined) return false;
      bloqueo.titular = ejecucion;
      return true;
    },
    async liberarBloqueo() {
      traza.push('liberar bloqueo');
      expect(bloqueo.titular).toBe(ejecucion);
      bloqueo.titular = undefined;
    },
    async cerrar() { traza.push('cerrar sesión'); },
  };
  const puertos: PuertosReserva = {
    async inventarioLocal(solicitada) {
      expect(solicitada).toEqual(ruta);
      await Promise.resolve();
      traza.push('inventario local entregado');
      return opciones.inventarioLocal ?? evidenciaLocal;
    },
    async inventarioDocker(solicitada) {
      expect(solicitada).toEqual(ruta);
      await Promise.resolve();
      traza.push('inventario docker entregado');
      return opciones.inventarioDocker ?? evidenciaDocker;
    },
    registro: registro.puerto(traza),
    async conectarControl(rutaAcreditada, destinoAcreditado) {
      traza.push('conectar control');
      expect(rutaAcreditada).toEqual(ruta);
      expect(destinoAcreditado).toEqual(destino);
      return sesion;
    },
    async ejecutarSuite() {
      traza.push('importar suite', 'preparar datos', 'iniciar servidor');
      await opciones.mantenerSuite?.();
    },
  };
  return { traza, ejecutar: () => ejecutarConReserva({ perfil, ruta, ejecucion }, puertos) };
}

it.each([
  ['CA-1', 'local', local], ['CA-2', 'Docker', docker],
] as const)('%s: admite el perfil %s con evidencia completa', async (_, _nombre, perfil) => {
  const corrida = invocacion({ perfil });
  expect(await corrida.ejecutar()).toEqual({ admitida: true });
  expect(corrida.traza.slice(0, 8)).toEqual([
    `inventario ${perfil.tipo} entregado`, 'intentar marca', 'conectar control', 'validar sesión',
    'intentar bloqueo', 'importar suite', 'preparar datos', 'iniciar servidor',
  ]);
});

const rechazosLocales: readonly (readonly [string, InventarioLocal, RutaTesting])[] = [
  ['solo una declaración de loopback', {}, local.ruta],
  ['constancia de acceso ausente', { ...evidenciaLocal, accesoRestringidoVigente: undefined }, local.ruta],
  ['constancia de acceso no vigente', { ...evidenciaLocal, accesoRestringidoVigente: false }, local.ruta],
  ['servicio distinto', { ...evidenciaLocal, servicio: 'servicio-ajeno' }, local.ruta],
  ['instancia distinta', { ...evidenciaLocal, destino: { ...destino, instancia: 'otra-instancia' } }, local.ruta],
  ['acceso externo observable', { ...evidenciaLocal, accesoExternoObservable: true }, local.ruta],
  ['ámbito sin acreditar', { ...evidenciaLocal, ambito: undefined }, local.ruta],
  ['esquema sin preparar', { ...evidenciaLocal, esquemaPreparado: false }, local.ruta],
  ['puerto sin declarar', evidenciaLocal, { host: '127.0.0.1' }],
  ['listener en otro puerto', { ...evidenciaLocal, ruta: { ...local.ruta, puerto: 25432 } }, local.ruta],
];

it.each(rechazosLocales)('CA-1: rechaza %s antes de conectar o cargar la suite', async (_, inventario, ruta) => {
  const corrida = invocacion({ perfil: local, inventarioLocal: inventario, ruta });
  expect(await corrida.ejecutar()).toEqual({ admitida: false, etapa: 'perfil' });
  // Una entrada inválida puede rechazarse antes de consultar el inventario.
  if (ruta.puerto !== undefined || corrida.traza.length > 0) {
    expect(corrida.traza).toEqual(['inventario local entregado']);
  }
});

const rechazosDocker = [
  ['dirección PostgreSQL ausente', { direccionPostgres: undefined }],
  ['dirección PostgreSQL inválida', { direccionPostgres: 'db-test' }],
  ['daemon ausente', { daemon: undefined }],
  ['daemon distinto', { daemon: 'otro-daemon' }],
  ['proyecto distinto', { proyecto: 'desarrollo' }],
  ['contenedor distinto', { contenedor: 'otro-contenedor' }],
  ['red distinta', { red: 'otra-red' }],
  ['volumen distinto', { volumen: 'otro-volumen' }],
  ['red o volumen compartido con desarrollo', { compartidoConDesarrollo: true }],
  ['lista de miembros ausente', { miembros: undefined }],
  ['miembro externo', { miembros: [...docker.miembros, 'miembro-externo'] }],
  ['observadores sin inventariar', { observadores: undefined }],
  ['observador de escritura no autorizado', { observadores: [...docker.observadores, { id: 'otro-monitor', acceso: 'escritura' }] }],
  ['observador conocido con acceso de escritura', { observadores: [{ id: 'monitor-de-prueba', acceso: 'escritura' }] }],
  ['db-test resuelto a otro contenedor', { contenedorDestinoEfectivo: 'contenedor-ajeno' }],
  ['puerto efectivo distinto', { ruta: { ...docker.ruta, puerto: 15432 } }],
  ['base efectiva distinta', { destino: { ...destino, base: 'otra-base' } }],
  ['PostgreSQL publicado', { postgresPublicado: true }],
  ['app preexistente activa', { appPreexistenteActiva: true }],
  ['esquema sin preparar', { esquemaPreparado: false }],
  ['acceso sin restringir', { accesoRestringidoVigente: false }],
] satisfies readonly (readonly [string, InventarioDocker])[];

it.each(rechazosDocker)('CA-2: rechaza %s antes de conectar o cargar la suite', async (_, diferencia) => {
  const corrida = invocacion({ perfil: docker, inventarioDocker: { ...evidenciaDocker, ...diferencia } });
  expect(await corrida.ejecutar()).toEqual({ admitida: false, etapa: 'perfil' });
  expect(corrida.traza).toEqual(['inventario docker entregado']);
});

function senal() {
  let resolver: () => void = () => { throw new Error('Señal sin inicializar'); };
  const promesa = new Promise<void>(resolve => { resolver = () => resolve(); });
  return { promesa, resolver };
}

it.each([
  ['la misma ruta', docker.ruta],
  ['un alias autorizado', { host: 'db-test.red-privada', puerto: 5432 }],
] as const)('CA-5: deniega una segunda invocación por %s mientras la primera conserva su marca', async (_, ruta) => {
  const registro = registroSimulado();
  const bloqueo: { titular: string | undefined } = { titular: undefined };
  const suiteActiva = senal();
  const terminarSuite = senal();
  const primera = invocacion({
    perfil: docker, registro, bloqueo,
    mantenerSuite() { suiteActiva.resolver(); return terminarSuite.promesa; },
  });
  const segunda = invocacion({
    perfil: { ...docker, ruta }, inventarioDocker: { ...evidenciaDocker, ruta },
    ejecucion: 'ejecucion-B', registro, bloqueo,
  });

  const enCurso = primera.ejecutar();
  try {
    // Si el esqueleto falla o termina antes de la suite, el caso falla sin esperar un timeout.
    expect(await Promise.race([
      suiteActiva.promesa.then(() => 'suite activa'), enCurso.then(() => 'ejecución terminada'),
    ])).toBe('suite activa');
    const marcaPropia = [[registro.clave(destino), 'ejecucion-A']];
    expect([...registro.marcas]).toEqual(marcaPropia);
    expect(bloqueo.titular).toBe('ejecucion-A');

    expect(await segunda.ejecutar()).toEqual({ admitida: false, etapa: 'registro' });
    expect(segunda.traza).toEqual(['inventario docker entregado', 'intentar marca']);
    expect([...registro.marcas]).toEqual(marcaPropia);
    expect(bloqueo.titular).toBe('ejecucion-A');
  } finally {
    terminarSuite.resolver();
    await Promise.allSettled([enCurso]);
  }
  expect(await enCurso).toEqual({ admitida: true });
});

it('CA-5: conserva una marca previa aunque no haya bloqueo de sesión', async () => {
  const registro = registroSimulado();
  const id = registro.clave(destino);
  registro.marcas.set(id, 'ejecucion-anterior');
  const corrida = invocacion({ perfil: local, registro });

  expect(await corrida.ejecutar()).toEqual({ admitida: false, etapa: 'registro' });
  expect(corrida.traza).toEqual(['inventario local entregado', 'intentar marca']);
  expect([...registro.marcas]).toEqual([[id, 'ejecucion-anterior']]);
});

it('CA-5: deniega si el bloqueo compatible ya pertenece a otra sesión', async () => {
  const bloqueo = { titular: 'sesion-Playwright' };
  const corrida = invocacion({ perfil: local, bloqueo });

  expect(await corrida.ejecutar()).toEqual({ admitida: false, etapa: 'bloqueo' });
  expect(corrida.traza.slice(0, 5)).toEqual([
    'inventario local entregado', 'intentar marca', 'conectar control', 'validar sesión', 'intentar bloqueo',
  ]);
  expect(corrida.traza.slice(5).every(evento =>
    evento === 'cerrar sesión' || evento === 'intentar retirar marca',
  )).toBe(true);
  expect(bloqueo.titular).toBe('sesion-Playwright');
});
