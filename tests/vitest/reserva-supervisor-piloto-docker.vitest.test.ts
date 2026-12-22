import { expect, it } from 'vitest';
import { ejecutarPilotoDocker, type PuertosSupervisorPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
import type { MarcaPersistente } from '../../scripts/testing/cierre-reserva';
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
const solicitudParticipante = {
  ejecucion: marca.ejecucion, destino, proceso: { pid: 4321, inicio: 'inicio-4321' },
  modo: 'test', seleccion: ['tests/vitest/catalogo-variedades.vitest.test.ts'], capacidades: ['leer'],
} as const;

function escenario(opciones: {
  readonly inventario?: InventarioDocker;
  readonly bloqueo?: boolean;
  readonly cierre?: 'liberada' | 'retenida';
  readonly fallaSuite?: boolean;
} = {}) {
  const traza: string[] = [];
  const sesion = {
    perdida: new AbortController().signal,
    identidadBackend: () => ({ pid: 987, inicio: 'backend-987' }),
    async validarDestino() { traza.push('validar destino'); return true; },
    async intentarBloqueo() { traza.push('adquirir bloqueo'); return opciones.bloqueo ?? true; },
    async verificarBloqueo() { traza.push('verificar bloqueo'); },
    async liberarBloqueo() { traza.push('liberar bloqueo'); },
    async cerrar() { traza.push('cerrar sesión'); },
  };
  const puertos: PuertosSupervisorPilotoDocker = {
    async inspeccionar(autorizado) {
      traza.push('inspeccionar Docker');
      expect(autorizado).toBe(perfil);
      return opciones.inventario ?? inventario;
    },
    registro: {
      async intentarCrear() { traza.push('crear marca'); return true; },
      async retirarPropia() { traza.push('retirar marca'); return true; },
      async leer() { traza.push('leer marca'); return marca; },
      async retirarSiCoincide(esperada) {
        traza.push('retirar marca coincidente');
        expect(esperada).toEqual(marca);
        return true;
      },
    },
    async conectarControl(autorizado, observada) {
      traza.push('conectar control');
      expect(autorizado).toBe(perfil);
      expect(observada).toEqual(inventario);
      return sesion;
    },
    participante(contexto) {
      traza.push('asignar participante');
      expect(contexto.marca).toEqual(marca);
      expect(contexto.sesion).toBe(sesion);
      const desconexion = new AbortController().signal;
      return {
        entrada: {
          solicitud: contexto.solicitud,
          entorno: { NODE_ENV: 'test', DB_NAME: destino.base },
        },
        efectos: {
          canal: {
            desconexion,
            async solicitar(solicitud) {
              traza.push('acreditar participante');
              expect(solicitud).toEqual(contexto.solicitud);
              return { aceptada: true, participante: solicitud };
            },
          },
          async instalarGuarda() { traza.push('instalar guarda'); },
          async cargarSuite(seleccion) {
            traza.push('importar suite');
            expect(seleccion).toEqual(solicitudParticipante.seleccion);
            if (opciones.fallaSuite) throw new Error('fallo interno de suite');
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
        reloj: {
          programar: (plazoMs, vencer) => {
            const timer = setTimeout(vencer, plazoMs);
            return () => clearTimeout(timer);
          },
        },
        async bloquearTrabajo() { return 'confirmado'; },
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
        async cerrarPools() { return 'confirmado'; },
        async cerrarConexiones() { return 'confirmado'; },
        async inspeccionarCatalogo() {
          return {
            visibilidad: 'completa',
            activos: [],
            actividad: 'ninguna',
          };
        },
        sesion: {
          bloqueoPerdido: sesion.perdida,
          async liberarBloqueo() { return 'confirmado'; },
          async cerrar() { return 'confirmado'; },
        },
      };
    },
    cierre: {
      async drenar(recorrido, _plazo, _puertos) {
        traza.push('drenar recorrido');
        expect(recorrido.marca).toEqual(marca);
        return { estado: opciones.cierre ?? 'liberada' };
      },
      async recuperar() { return { estado: 'retenida' }; },
    },
  };
  return {
    traza,
    ejecutar: () => ejecutarPilotoDocker({
      ejecucion: marca.ejecucion, perfil, ruta: perfil.ruta,
      solicitud: solicitudParticipante, plazoCierreMs: 5000,
    }, puertos),
  };
}

it('CA-1/CA-2: inspecciona y acredita Docker antes de crear marca, abrir control o acreditar suite', async () => {
  const caso = escenario();
  await expect(caso.ejecutar()).resolves.toEqual({
    admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' },
  });
  expect(caso.traza.indexOf('inspeccionar Docker')).toBeLessThan(caso.traza.indexOf('crear marca'));
  expect(caso.traza.indexOf('adquirir bloqueo')).toBeLessThan(caso.traza.indexOf('acreditar participante'));
  expect(caso.traza.indexOf('instalar guarda')).toBeLessThan(caso.traza.indexOf('importar suite'));
});

it('CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión', async () => {
  const caso = escenario({ inventario: { ...inventario, postgresPublicado: true } });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: false, etapa: 'perfil' });
  expect(caso.traza).toEqual(['inspeccionar Docker']);
});

it('CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre', async () => {
  const caso = escenario();
  await caso.ejecutar();
  expect(caso.traza.indexOf('importar suite')).toBeLessThan(caso.traza.indexOf('drenar recorrido'));
  expect(caso.traza.indexOf('drenar recorrido')).toBeLessThan(caso.traza.indexOf('retirar marca coincidente'));
  expect(caso.traza).not.toContain('retirar marca');
});

it('CA-13: cierre incierto conserva la marca propia', async () => {
  const caso = escenario({ cierre: 'retenida' });
  await expect(caso.ejecutar()).resolves.toMatchObject({ cierre: { estado: 'retenida' } });
  expect(caso.traza).not.toContain('retirar marca coincidente');
});

it('CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca', async () => {
  const caso = escenario({ bloqueo: false });
  await expect(caso.ejecutar()).resolves.toMatchObject({ admitida: false, etapa: 'bloqueo' });
  expect(caso.traza).not.toContain('acreditar participante');
  expect(caso.traza).not.toContain('importar suite');
  expect(caso.traza).not.toContain('retirar marca coincidente');
});

it('CA-11: propaga fallo de la suite y aun así requiere drenaje confirmado antes de retirar la marca', async () => {
  const caso = escenario({ fallaSuite: true });
  await expect(caso.ejecutar()).rejects.toThrow('fallo interno de suite');
  expect(caso.traza).toContain('drenar recorrido');
  expect(caso.traza).not.toContain('retirar marca coincidente');
});
