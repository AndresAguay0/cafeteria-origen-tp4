import { expect, it } from 'vitest';
import { ejecutarPilotoDocker, type PuertosSupervisorPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
import { crearSupervisorCierre, type MarcaPersistente } from '../../scripts/testing/cierre-reserva';
import type { InventarioDocker, PerfilTesting } from '../../src/testing/reserva-exclusiva';

const destino = { instancia: 'instancia-piloto', base: 'origen_test' };
const perfil = {
  tipo: 'docker', destino, ruta: { host: 'db-test', puerto: 5432 },
  daemon: 'daemon-piloto', proyecto: 'reserva-piloto', contenedor: 'postgres-piloto',
  red: 'red-piloto', volumen: 'volumen-piloto',
  miembros: ['postgres-piloto', 'supervisor-piloto', 'observador-piloto'],
  observadores: [{ id: 'observador-piloto', acceso: 'lectura' }],
} as const satisfies PerfilTesting;
const inventario = {
  destino, ruta: perfil.ruta, daemon: perfil.daemon, proyecto: perfil.proyecto,
  contenedor: perfil.contenedor, contenedorDestinoEfectivo: perfil.contenedor,
  red: perfil.red, volumen: perfil.volumen, miembros: perfil.miembros,
  observadores: perfil.observadores, direccionPostgres: '172.28.0.2',
  postgresPublicado: false, appPreexistenteActiva: false, compartidoConDesarrollo: false,
  esquemaPreparado: true, accesoRestringidoVigente: true,
} satisfies InventarioDocker;
const marca: MarcaPersistente = { destino, ejecucion: 'piloto-A', revision: 'revision-A' };
const marcaSiguiente: MarcaPersistente = { destino, ejecucion: 'piloto-B', revision: 'revision-B' };
const archivoPiloto = 'tests/integration/catalogo-variedades.integration.test.ts';
const archivoAislado = 'tests/vitest/catalogo-variedades.vitest.test.ts';
const falloSuite = new Error('fallo interno de suite');
const solicitudParticipante = {
  ejecucion: marca.ejecucion, destino,
  modo: 'test', seleccion: [archivoPiloto], capacidades: ['leer'],
} as const;

function escenario(opciones: {
  readonly inventario?: InventarioDocker;
  readonly bloqueo?: boolean;
  readonly catalogoIncierto?: boolean;
  readonly fallaSuite?: boolean;
  readonly seleccion?: readonly string[];
  readonly nuevaAdmisionTrasRetiro?: boolean;
  readonly evidenciaPreflightIncompatible?: boolean;
  readonly controlPreflight?: string;
  readonly verificarIdentidadTardia?: boolean;
  readonly fallaLanzamiento?: boolean;
} = {}) {
  const traza: string[] = [];
  const seleccionesCargadas: (readonly string[])[] = [];
  let persistida: MarcaPersistente | undefined;
  let drenando = false;
  let bloqueoPropio = false;
  let sesionCerrada = false;
  const sesion = {
    perdida: new AbortController().signal,
    identidadBackend: () => ({ pid: 987, inicio: 'backend-987' }),
    async validarDestino() { traza.push('validar destino'); return true; },
    async intentarBloqueo() {
      traza.push('adquirir bloqueo');
      bloqueoPropio = opciones.bloqueo ?? true;
      return bloqueoPropio;
    },
    async verificarBloqueo() { expect(bloqueoPropio && !sesionCerrada).toBe(true); },
    async liberarBloqueo() {
      expect(persistida).toEqual(marca);
      expect(bloqueoPropio && !sesionCerrada).toBe(true);
      traza.push('liberar bloqueo');
      bloqueoPropio = false;
    },
    async cerrar() {
      expect(bloqueoPropio).toBe(false);
      expect(persistida).toEqual(marca);
      traza.push('cerrar sesión');
      sesionCerrada = true;
    },
  };
  const registro: PuertosSupervisorPilotoDocker['registro'] = {
    async intentarCrear(destinoSolicitado, ejecucion) {
      expect(destinoSolicitado).toEqual(destino);
      expect(ejecucion).toBe(marca.ejecucion);
      traza.push('crear marca');
      if (persistida !== undefined) return false;
      persistida = marca;
      return true;
    },
    async retirarPropia() {
      traza.push('retiro por fuera del supervisor');
      return false;
    },
    async leer(destinoSolicitado) {
      expect(destinoSolicitado).toEqual(destino);
      traza.push('leer marca');
      return persistida;
    },
    async retirarSiCoincide(esperada, cancelacion) {
      traza.push(drenando ? 'retirar marca coincidente' : 'retiro por fuera del supervisor');
      expect(esperada).toEqual(marca);
      expect(sesionCerrada).toBe(true);
      if (cancelacion?.aborted || persistida?.revision !== esperada.revision ||
        persistida.ejecucion !== esperada.ejecucion) return false;
      persistida = opciones.nuevaAdmisionTrasRetiro ? marcaSiguiente : undefined;
      return true;
    },
  };
  const cierreReal = crearSupervisorCierre(registro);
  const puertos: PuertosSupervisorPilotoDocker = {
    async preflight(
      autorizado,
      ejecucion,
      acreditado?: Readonly<InventarioDocker>,
    ) {
      traza.push('preflight efectivo');
      expect(autorizado).toBe(perfil);
      expect(ejecucion).toBe(marca.ejecucion);
      expect(acreditado).toBe(opciones.inventario ?? inventario);
      return {
        proyecto: perfil.proyecto,
        identidades: {
          postgres: perfil.contenedor,
          control: opciones.controlPreflight ?? 'supervisor-piloto',
          red: perfil.red,
          volumen: perfil.volumen,
        },
        registroHost: {
          custodiaAcreditada: !opciones.evidenciaPreflightIncompatible,
          filesystemLocal: true,
          permisosPrivados: true,
        },
        esquemaVerificado: true,
        catalogoVacio: true,
      };
    },
    async inspeccionar(autorizado) {
      traza.push('inspeccionar Docker');
      expect(autorizado).toBe(perfil);
      return opciones.inventario ?? inventario;
    },
    registro,
    async conectarControl(autorizado, observada) {
      traza.push('conectar control');
      expect(autorizado).toBe(perfil);
      expect(observada).toEqual(inventario);
      expect(persistida).toEqual(marca);
      return sesion;
    },
    async participante(contexto) {
      traza.push('asignar participante');
      if (opciones.verificarIdentidadTardia) {
        expect(contexto.solicitud).not.toHaveProperty('proceso');
        expect(bloqueoPropio).toBe(true);
      }
      if (opciones.fallaLanzamiento) throw new Error('No se pudo identificar el proceso lanzado.');
      expect(contexto.marca).toEqual(marca);
      expect(contexto.sesion).toBe(sesion);
      const desconexion = new AbortController().signal;
      const proceso = { pid: 4321, inicio: 'inicio-4321' };
      return {
        proceso,
        entorno: { NODE_ENV: 'test', DB_NAME: destino.base },
        efectos: {
          canal: {
            desconexion,
            async solicitar(solicitud) {
              traza.push('acreditar participante');
              expect(bloqueoPropio).toBe(true);
              expect(solicitud).toEqual({ ...contexto.solicitud, proceso });
              return { aceptada: true, participante: solicitud };
            },
          },
          async instalarGuarda() { traza.push('instalar guarda'); },
          async cargarSuite(seleccion) {
            traza.push('importar suite');
            expect(persistida).toEqual(marca);
            expect(bloqueoPropio && !sesionCerrada).toBe(true);
            seleccionesCargadas.push([...seleccion]);
            if (opciones.fallaSuite) throw falloSuite;
          },
        },
      };
    },
    recorrido(contexto) {
      traza.push('crear contexto de drenaje');
      expect(contexto.marca).toEqual(marca);
      expect(contexto.sesion).toBe(sesion);
      return { marca, hijo: contexto.solicitud.proceso, descendientes: [], backends: [] };
    },
    drenaje(contexto) {
      traza.push('preparar drenaje');
      expect(contexto.marca).toEqual(marca);
      expect(contexto.sesion).toBe(sesion);
      return {
        supervisorPerdido: new AbortController().signal,
        reloj: { programar: () => () => undefined },
        async bloquearTrabajo() {
          traza.push('bloquear trabajo');
          expect(persistida).toEqual(marca);
          return 'confirmado';
        },
        async cerrarHijo() { return contexto.solicitud.proceso; },
        async cerrarArbol() {
          return {
            raiz: contexto.solicitud.proceso,
            cobertura: 'completa',
            cerrados: [contexto.solicitud.proceso],
            pendientes: [],
          };
        },
        async cerrarListeners() { return 'confirmado'; },
        async cerrarPools() {
          traza.push('cerrar pools');
          return 'confirmado';
        },
        async cerrarConexiones() { return 'confirmado'; },
        async inspeccionarCatalogo(marcaObservada) {
          traza.push('inspeccionar catálogo');
          expect(marcaObservada).toEqual(marca);
          expect(persistida).toEqual(marca);
          return {
            visibilidad: opciones.catalogoIncierto ? 'parcial' : 'completa',
            activos: [],
            actividad: 'ninguna',
          };
        },
        sesion: {
          bloqueoPerdido: sesion.perdida,
          async liberarBloqueo() { await sesion.liberarBloqueo(); return 'confirmado'; },
          async cerrar() { await sesion.cerrar(); return 'confirmado'; },
        },
      };
    },
    cierre: {
      ...cierreReal,
      async drenar(recorrido, plazo, recursos) {
        traza.push('drenar recorrido');
        drenando = true;
        try {
          return await cierreReal.drenar(recorrido, plazo, recursos);
        } finally {
          drenando = false;
          traza.push('fin de drenaje');
        }
      },
    },
  };
  return {
    traza,
    seleccionesCargadas,
    marcaPersistida: () => persistida,
    ejecutar: () => ejecutarPilotoDocker({
      ejecucion: marca.ejecucion, perfil, ruta: perfil.ruta,
      solicitud: { ...solicitudParticipante, seleccion: opciones.seleccion ?? [archivoPiloto] },
      plazoCierreMs: 5000,
    }, puertos),
  };
}

it('CA-2/CA-7: acredita antes de cargar el CA-1 de catálogo «devuelve variedades distintas con descripción»', async () => {
  const caso = escenario();
  await expect(caso.ejecutar()).resolves.toEqual({
    admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' },
  });
  expect(caso.traza.filter(paso => paso !== 'leer marca').slice(0, 10)).toEqual([
    'inspeccionar Docker', 'preflight efectivo', 'crear marca',
    'conectar control', 'validar destino', 'adquirir bloqueo',
    'asignar participante', 'acreditar participante',
    'instalar guarda', 'importar suite',
  ]);
  expect(caso.seleccionesCargadas).toEqual([[archivoPiloto]]);
});

it('CA-4: obtiene la identidad del participante recién después de adquirir la marca y el bloqueo', async () => {
  const caso = escenario({ verificarIdentidadTardia: true });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: true });
  expect(caso.seleccionesCargadas).toEqual([[archivoPiloto]]);
});

it('CA-4/CA-13: si el lanzamiento no acredita al proceso, no importa la suite ni retira la marca', async () => {
  const caso = escenario({ fallaLanzamiento: true });
  await expect(caso.ejecutar()).rejects.toThrow('No se pudo identificar el proceso lanzado.');
  expect(caso.seleccionesCargadas).toEqual([]);
  expect(caso.traza).not.toContain('crear contexto de drenaje');
  expect(caso.marcaPersistida()).toEqual(marca);
});

it.each([
  { motivo: 'archivo de Vitest', seleccion: [archivoAislado] },
  { motivo: 'selección ampliada', seleccion: [archivoPiloto, archivoAislado] },
])('CA-7: rechaza $motivo antes de adquirir la marca', async ({ seleccion }) => {
  const caso = escenario({ seleccion });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: false, etapa: 'perfil' });
  expect(caso.traza).not.toContain('crear marca');
  expect(caso.traza).not.toContain('importar suite');
});

it('CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión', async () => {
  const caso = escenario({ inventario: { ...inventario, postgresPublicado: true } });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: false, etapa: 'perfil' });
  expect(caso.traza).toEqual(['inspeccionar Docker']);
});

it('CA-2/CA-11: el preflight verifica custodia del registro, recursos, esquema y catálogo antes de reservar', async () => {
  const caso = escenario();
  await caso.ejecutar();
  expect(caso.traza).toContain('preflight efectivo');
  expect(caso.traza).toContain('crear marca');
  expect(caso.traza.indexOf('preflight efectivo')).toBeLessThan(caso.traza.indexOf('crear marca'));
});

it('CA-2/CA-11: custodia incompatible rechaza antes de crear la marca o iniciar suite', async () => {
  const caso = escenario({ evidenciaPreflightIncompatible: true });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: false, etapa: 'perfil' });
  expect(caso.traza).toContain('preflight efectivo');
  expect(caso.traza).not.toContain('crear marca');
  expect(caso.traza).not.toContain('importar suite');
});
it.each(['control-ajeno', 'observador-piloto'])(
  'CA-2: rechaza identidad de control incompatible: %s',
  async control => {
    const caso = escenario({ controlPreflight: control });

    await expect(caso.ejecutar()).resolves.toMatchObject({
      admitida: false,
      etapa: 'perfil',
    });

    expect(caso.traza).toContain('preflight efectivo');
    expect(caso.traza).not.toContain('crear marca');
    expect(caso.traza).not.toContain('conectar control');
    expect(caso.traza).not.toContain('importar suite');
  },
);
it('CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre', async () => {
  const caso = escenario();
  await expect(caso.ejecutar()).resolves.toMatchObject({ cierre: { estado: 'liberada' } });
  expect(caso.traza.filter(paso => paso !== 'leer marca').slice(-9)).toEqual([
    'preparar drenaje', 'drenar recorrido', 'bloquear trabajo', 'cerrar pools',
    'inspeccionar catálogo', 'liberar bloqueo', 'cerrar sesión', 'retirar marca coincidente',
    'fin de drenaje',
  ]);
  expect(caso.traza.at(-1)).toBe('fin de drenaje');
  expect(caso.marcaPersistida()).toBeUndefined();
});

it('CA-5/CA-12: la nueva marca tras el retiro no altera el cierre ni se lee o retira desde el piloto', async () => {
  const caso = escenario({ nuevaAdmisionTrasRetiro: true });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: true, cierre: { estado: 'liberada' } });
  expect(caso.traza.at(-1)).toBe('fin de drenaje');
  expect(caso.traza.filter(paso => paso.includes('retir'))).toEqual(['retirar marca coincidente']);
  expect(caso.marcaPersistida()).toEqual(marcaSiguiente);
});

it('CA-13: cierre incierto conserva la marca propia', async () => {
  const caso = escenario({ catalogoIncierto: true });
  await expect(caso.ejecutar()).resolves.toMatchObject({ cierre: { estado: 'retenida' } });
  expect(caso.traza).toContain('inspeccionar catálogo');
  expect(caso.traza).not.toContain('liberar bloqueo');
  expect(caso.traza).not.toContain('retirar marca coincidente');
  expect(caso.marcaPersistida()).toEqual(marca);
});

it('CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca', async () => {
  const caso = escenario({ bloqueo: false });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: false, etapa: 'bloqueo' });
  expect(caso.traza).not.toContain('acreditar participante');
  expect(caso.traza).not.toContain('importar suite');
  expect(caso.traza).not.toContain('retirar marca coincidente');
  expect(caso.marcaPersistida()).toEqual(marca);
});

it('CA-11/CA-13: drena y propaga el fallo original sin retirar la marca aunque los recursos cierren', async () => {
  const caso = escenario({ fallaSuite: true });
  await expect(caso.ejecutar()).rejects.toBe(falloSuite);
  expect(caso.traza).toContain('bloquear trabajo');
  expect(caso.traza).toContain('cerrar pools');
  expect(caso.traza).toContain('fin de drenaje');
  expect(caso.traza.filter(paso => paso.includes('retir'))).toEqual([]);
  expect(caso.marcaPersistida()).toEqual(marca);
});

it('CA-2: el piloto no ejecuta healthchecks SQL antes de acreditar el aislamiento', async () => {
  const { readFileSync } = await import('node:fs');

  const manifiesto = readFileSync(
    'docker-compose.reserva-piloto.yml',
    'utf8',
  );

  expect(manifiesto).not.toMatch(/^\s*healthcheck\s*:/m);
  expect(manifiesto).toMatch(/^\s*condition:\s*service_started\s*$/m);
});
