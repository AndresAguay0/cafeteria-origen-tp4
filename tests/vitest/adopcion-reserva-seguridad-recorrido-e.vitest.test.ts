import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { expect, it, vi } from 'vitest';
import type { ResultadoCasoSeguridad } from '../../scripts/testing/admision-seguridad';
import type { EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import { crearSupervisorCierre, type MarcaPersistente, type PuertosDrenaje } from '../../scripts/testing/cierre-reserva';
import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
import { archivoFalla30, bloqueFalla30, inventarioFalla30 } from '../../scripts/testing/registro-falla-30';
import {
  ejecutarRecorridoSeguridadE, type PuertosRecorridoSeguridadE,
} from '../../scripts/testing/recorrido-seguridad-e';
import {
  ejecutarPilotoDocker, type PuertosSupervisorPilotoDocker, type SolicitudPilotoDocker,
} from '../../scripts/testing/supervisor-piloto-docker';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { Sesion } from '../../src/tipos';

const dobles = vi.hoisted(() => ({
  fork: vi.fn(), leerProceso: vi.fn(), sonda: vi.fn(), control: vi.fn(),
}));
vi.mock('node:child_process', () => ({ fork: dobles.fork }));
vi.mock('node:fs/promises', async importar => ({
  ...await importar<typeof import('node:fs/promises')>(), readFile: dobles.leerProceso,
}));
vi.mock('node:process', () => ({ platform: 'linux' }));
vi.mock('esbuild', () => ({ stop: vi.fn() }));
vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
  abrirSondaPostgresPreflight: dobles.sonda, crearPuertosPgSondaPreflight: () => ({}),
}));
vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.control }));
vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: 'db-test', puerto: 5432 };
const marca = { destino, ejecucion: 'recorrido-e-simulado', revision: 'revision-simulada' };
const perfil = {
  tipo: 'docker', destino, ruta, daemon: 'daemon-simulado', proyecto: marca.ejecucion,
  contenedor: 'postgres-simulado', red: 'red-simulada', volumen: 'volumen-simulado',
  miembros: ['postgres-simulado', 'control-simulado'], observadores: [],
} as const;
const inventario = {
  ...perfil, contenedorDestinoEfectivo: perfil.contenedor, direccionPostgres: '172.28.0.2',
  postgresPublicado: false, appPreexistenteActiva: false, compartidoConDesarrollo: false,
  esquemaPreparado: true, accesoRestringidoVigente: true,
} satisfies InventarioDocker;
const calificada = {
  cambio: 'adopcion-reserva-seguridad', capacidades: ['sesion-cookies'],
  archivo: 'scripts/testing/recorrido-seguridad-e.ts', bloque: 'control-e-simulado',
  revision: marca.revision, perfil: 'perfil-e-simulado',
};
const plan: SolicitudPilotoDocker['solicitud'] = {
  destino, ejecucion: marca.ejecucion, modo: 'test', seleccion: [calificada.archivo],
  capacidades: ['leer', 'preparar', 'escuchar'], seleccionCalificada: calificada,
};
const procesoHijo = { pid: 777, inicio: '9876' };
const entrada: EntradaParticipante = { entorno: { NODE_ENV: 'test', DB_NAME: destino.base }, solicitud: { ...plan, proceso: procesoHijo } };
const resultados: readonly ResultadoCasoSeguridad[] = [{
  caso: { cambio: calificada.cambio, archivo: calificada.archivo, bloque: calificada.bloque, capacidad: 'sesion-cookies',
    criterio: 'CA-24', tipo: 'caso' },
  resultado: 'aprobado',
}];

function sesionControl() {
  return {
    perdida: new AbortController().signal,
    async validarDestino() { return true; },
    identidadBackend: () => ({ pid: 42, inicio: 'inicio-simulado' }),
    async intentarBloqueo() { return true; },
    async verificarBloqueo() {},
    async liberarBloqueo() {},
    async cerrar() {},
  };
}

async function prepararIpc(planPresentado = plan, constancia?: object) {
  dobles.fork.mockReset();
  dobles.leerProceso.mockResolvedValue(`777 (node) S ${'0 '.repeat(18)}9876 0`);
  dobles.control.mockResolvedValue(sesionControl());
  dobles.sonda.mockResolvedValue({
    observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
    leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
    cerrar: async () => 'confirmado',
  });
  const orden = diferida<object>();
  const acreditacion = diferida<boolean>();
  const completado = diferida<boolean>();
  const hijo = Object.assign(new EventEmitter(), {
    pid: 777, connected: true, exitCode: null as number | null, signalCode: null, kill: vi.fn(),
    send(mensaje: { tipo?: string; id?: number; autorizado?: boolean }, confirmar: (error: Error | null) => void) {
      confirmar(null);
      if (mensaje.tipo === 'ejecutar') orden.resolver(mensaje);
      if (mensaje.id === 1) acreditacion.resolver(mensaje.autorizado === true);
      if (mensaje.id === 2) completado.resolver(mensaje.autorizado === true);
    },
    disconnect() { hijo.connected = false; hijo.emit('disconnect'); },
  });
  dobles.fork.mockReturnValue(hijo);
  const proceso = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() });
  const control = servirControlPiloto(proceso.stdin, proceso.stdout, {
    NODE_ENV: 'test', DB_HOST: ruta.host, DB_PORT: String(ruta.puerto), DB_NAME: destino.base,
    DB_USER: 'origen_test_app', DB_PASSWORD: marca.ejecucion,
    ...(constancia && { PILOTO_AUTORIZACION_E: JSON.stringify(constancia) }),
  }, constancia ? undefined : planPresentado);
  void control.then(
    () => { proceso.stdout.end(); proceso.emit('close', 0, null); },
    () => { proceso.stdout.end(); proceso.emit('close', 1, null); },
  );
  const canal = await conectarCanalControlPiloto(proceso, async () => true, async () => {}, async () => true, planPresentado);
  async function cerrar() { await Promise.allSettled([canal.cerrarCanal(), control]); }
  try {
    await canal.abrirSonda({ inventario, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
    const sesion = await canal.conectarControl(perfil, inventario);
    expect(await sesion.intentarBloqueo([0x454245, 1])).toBe(true);
    const asignado = await canal.participante({ marca, sesion, solicitud: planPresentado });
    const carga = asignado.efectos.cargarSuite(planPresentado.seleccion)
      .then(valor => ({ valor }), (error: unknown) => ({ error }));
    return {
      hijo, carga, orden: orden.promesa, acreditacion: acreditacion.promesa, completado: completado.promesa, cerrar,
      terminarHijo() {
        hijo.exitCode = 0;
        hijo.disconnect();
        hijo.emit('exit', 0, null);
        hijo.emit('close', 0, null);
      },
    };
  } catch (error) {
    await cerrar();
    throw error;
  }
}

const calificadaFalla30 = {
  cambio: 'verificacion-autorizacion-campos', archivo: archivoFalla30, bloque: bloqueFalla30,
  capacidades: ['autorizacion'], revision: 'a'.repeat(40), perfil: 'perfil-simulado',
};
const planFalla30 = { ...plan, seleccion: [archivoFalla30], seleccionCalificada: calificadaFalla30 };

it.each(['completado', 'observar'] as const)(
  'CA-15/CA-17/CA-24: el control recibe la constancia de falla 30 y devuelve los doce resultados por %s',
  async proposito => {
    const ipc = await prepararIpc(planFalla30, {
      seleccion: calificadaFalla30, vigenteHasta: new Date(Date.now() + 60_000).toISOString(),
    });
    try {
      expect(await Promise.race([ipc.orden, ipc.carga])).toMatchObject({
        tipo: 'ejecutar', solicitud: { ...planFalla30, proceso: procesoHijo },
        registroSeguridad: { planAutorizado: planFalla30 },
      });
      ipc.hijo.emit('message', { id: 1, proposito: 'acreditar' });
      expect(await Promise.race([ipc.acreditacion, ipc.carga])).toBe(true);
      const resultados = inventarioFalla30(calificadaFalla30)?.map((caso, indice) => ({
        caso, resultado: proposito === 'observar' && indice === 0 ? 'fallido' : 'aprobado',
      }));
      expect(resultados).toHaveLength(12);
      ipc.hijo.emit('message', { id: 2, proposito, resultados: resultados?.map(resultado => ({ ...resultado, detalle: 'privado' })) });
      expect(await Promise.race([ipc.completado, ipc.carga])).toBe(true);
      ipc.terminarHijo();
      if (proposito === 'completado') {
        expect(await ipc.carga).toEqual({ valor: resultados });
      } else {
        expect(await ipc.carga).toMatchObject({ error: { resultados } });
        expect(JSON.stringify(await ipc.carga)).not.toContain('privado');
      }
    } finally {
      if (ipc.hijo.connected) ipc.terminarHijo();
      await ipc.cerrar();
    }
  },
);

it('CA-16: el control deniega la revisión de falla 30 distinta de su constancia antes de sondear o lanzar', async () => {
  dobles.sonda.mockClear();
  await expect(prepararIpc(planFalla30, {
    seleccion: { ...calificadaFalla30, revision: 'b'.repeat(40) },
    vigenteHasta: new Date(Date.now() + 60_000).toISOString(),
  })).rejects.toThrow();
  expect(dobles.sonda).not.toHaveBeenCalled();
  expect(dobles.fork).not.toHaveBeenCalled();
});

it('CA-15/CA-25: el control entrega al hijo de E su registro local autorizado al arrancarlo', async () => {
  const ipc = await prepararIpc();
  try {
    const orden = await Promise.race([ipc.orden, ipc.carga]);
    expect.soft(dobles.fork.mock.calls[0]?.[1], 'El hijo se lanzó por la ruta histórica.').toEqual(['--participante-seguridad-e']);
    expect(orden, 'Falta el registro del control además de la solicitud de ejecución.').toMatchObject({
      tipo: 'ejecutar',
      solicitud: entrada.solicitud,
      registroSeguridad: { planAutorizado: plan },
    });
  } finally {
    ipc.terminarHijo();
    await ipc.cerrar();
  }
});

it('CA-19/CA-20/CA-22/CA-25: el caso propio de E usa la fixture y acredita cierre tras un login privado sin respuesta', async () => {
  const traza: string[] = [];
  const vigencia = new AbortController().signal;
  const usuario = { id: 7, username: '', password: 'valor-ficticio' };
  const sesiones = new Map<string, Sesion>([['ajena', {
    usuario: { id: 5, username: 'usuario-ajeno', nombre: null, rol: 'cliente' },
    csrfToken: 'ficticio', creadaEn: 0, expiraEn: null,
  }]]);
  const ajena = sesiones.get('ajena');
  const opciones: PuertosRecorridoSeguridadE = {
    canal: {
      desconexion: vigencia,
      async solicitar(participante) { traza.push('acreditar canal'); return { aceptada: true, participante }; },
      async solicitarEscuchaPrivada(alcance) { traza.push('autorizar escucha'); return { autorizada: true, alcance }; },
    },
    async instalarProveedor() { traza.push('instalar proveedor reservado'); },
    async cargarAplicacion() {
      traza.push('cargar app por puerto simulado');
      return {
        almacenSesiones: sesiones,
        async abrirCasoHttp(propietario) {
          expect(propietario).toBe(usuario.username);
          traza.push('abrir HTTP privado');
          return {
            almacenSesiones: sesiones,
            cliente: {
              post(rutaLogin) {
                expect(rutaLogin).toBe('/graphql');
                return { async send(datos) {
                  expect(datos).toEqual({
                    query: 'mutation LoginTp4($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }',
                    operationName: 'LoginTp4',
                    variables: { usuario: usuario.username, contrasena: usuario.password },
                  });
                  sesiones.set('propia', {
                    usuario: { id: usuario.id, username: usuario.username, nombre: null, rol: 'cliente' },
                    csrfToken: 'ficticio', creadaEn: 0, expiraEn: null,
                  });
                  traza.push('crear sesión propia y perder respuesta');
                  throw new Error('Respuesta simulada perdida.');
                } };
              },
            },
            cerrarAdmision() { traza.push('cerrar admisión'); },
            async confirmarFinSolicitudes() { traza.push('confirmar fin de solicitudes'); return 'confirmado'; },
            async confirmarFinTrabajoAsociado() { traza.push('confirmar fin del trabajo asociado'); return 'confirmado'; },
            async limpiarDependencias() {},
            async cerrarListener() { traza.push('cerrar listener'); return 'confirmado'; },
          };
        },
      };
    },
    async conUsuarioExclusivo(rol, ejecutar, opciones) {
      expect(rol).toBe('cliente');
      expect(opciones?.uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      usuario.username = 'fx_' + opciones?.uuid;
      traza.push('crear usuario propio');
      await ejecutar(usuario);
      expect(traza).toEqual(expect.arrayContaining(['confirmar fin de solicitudes', 'confirmar fin del trabajo asociado']));
      expect(sesiones.get('propia')?.usuario.id).toBe(usuario.id);
      sesiones.delete('propia');
      traza.push('retirar sesión y fila propias');
    },
  };

  const salida = await ejecutarRecorridoSeguridadE(entrada, opciones);
  expect(salida, traza.join(' → ') || 'El recorrido de E no ejecutó el caso propio.').toEqual({ codigoSalida: 0, resultados });
  expect(traza.slice(0, 2)).toEqual(['acreditar canal', 'instalar proveedor reservado']);
  expect(traza.indexOf('autorizar escucha')).toBeLessThan(traza.indexOf('abrir HTTP privado'));
  expect(traza.indexOf('crear sesión propia y perder respuesta')).toBeLessThan(traza.indexOf('cerrar admisión'));
  expect(traza.indexOf('cerrar listener')).toBeGreaterThan(traza.indexOf('retirar sesión y fila propias'));
  expect([...sesiones]).toEqual([['ajena', ajena]]);
});

it('CA-24/CA-25: los resultados individuales de completado llegan a la salida supervisada', async () => {
  const ipc = await prepararIpc();
  let recibidos: void | readonly ResultadoCasoSeguridad[];
  try {
    expect(await Promise.race([ipc.orden, ipc.carga])).toMatchObject({ tipo: 'ejecutar' });
    ipc.hijo.emit('message', { id: 1, proposito: 'acreditar' });
    expect(await Promise.race([ipc.acreditacion, ipc.carga])).toBe(true);
    ipc.hijo.emit('message', { id: 2, proposito: 'completado', resultados });
    expect(await Promise.race([ipc.completado, ipc.carga])).toBe(true);
    ipc.terminarHijo();
    const carga = await ipc.carga;
    expect(carga, 'El host recibió éxito IPC sin exponer los resultados individuales.').toEqual({ valor: resultados });
    if ('error' in carga) throw carga.error;
    recibidos = carga.valor;
  } finally {
    await ipc.cerrar();
  }

  let persistida: MarcaPersistente | undefined;
  const registro: PuertosSupervisorPilotoDocker['registro'] = {
    async intentarCrear() { persistida = marca; return true; },
    async leer() { return persistida; },
    async retirarPropia() { return false; },
    async retirarSiCoincide(esperada) {
      if (esperada.revision !== persistida?.revision) return false;
      persistida = undefined;
      return true;
    },
  };
  const confirmado = async () => 'confirmado' as const;
  const salida = await ejecutarPilotoDocker({ ejecucion: marca.ejecucion, perfil, ruta, solicitud: plan, plazoCierreMs: 100 }, {
    registro,
    cierre: crearSupervisorCierre(registro),
    async inspeccionar() { return inventario; },
    async preflight() { return {
      proyecto: perfil.proyecto,
      identidades: { postgres: perfil.contenedor, control: perfil.miembros[1], red: perfil.red, volumen: perfil.volumen },
      registroHost: { custodiaAcreditada: true, filesystemLocal: true, permisosPrivados: true },
      esquemaVerificado: true, catalogoVacio: true,
    }; },
    async conectarControl() { return sesionControl(); },
    participante() { return {
      proceso: procesoHijo, entorno: entrada.entorno,
      efectos: { async instalarGuarda() {}, async cargarSuite() { return recibidos; } },
    }; },
    recorrido(contexto) { return { marca: contexto.marca, hijo: procesoHijo, descendientes: [], backends: [] }; },
    drenaje({ sesion }): PuertosDrenaje { return {
      supervisorPerdido: sesion.perdida, reloj: { programar: () => () => {} },
      bloquearTrabajo: confirmado, cerrarListeners: confirmado, cerrarPools: confirmado, cerrarConexiones: confirmado,
      async cerrarHijo() { return procesoHijo; },
      async cerrarArbol() { return { raiz: procesoHijo, cerrados: [procesoHijo], pendientes: [], cobertura: 'completa' }; },
      async inspeccionarCatalogo() { return { visibilidad: 'completa', actividad: 'ninguna', activos: [] }; },
      sesion: { bloqueoPerdido: sesion.perdida, liberarBloqueo: confirmado, cerrar: confirmado },
    }; },
  }, undefined, plan);
  expect(salida).toEqual({ admitida: true, bootstrap: { codigoSalida: 0, resultados }, cierre: { estado: 'liberada' } });
});
