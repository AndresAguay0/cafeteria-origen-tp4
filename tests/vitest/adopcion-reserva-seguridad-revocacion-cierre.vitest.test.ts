import { setImmediate } from 'node:timers/promises';
import type { Request, Response } from 'express';
import type { QueryResult, QueryResultRow } from 'pg';
import { beforeEach, expect, it, vi } from 'vitest';
import type { EfectosBootstrap } from '../../scripts/testing/bootstrap-reserva';
import type { HttpCasoSeguridad } from '../../scripts/testing/admision-seguridad';
import { crearSupervisorCierre, type ConfirmacionCierre, type MarcaPersistente } from '../../scripts/testing/cierre-reserva';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { UsuarioSesion } from '../../src/tipos';

const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
const username = 'fx_' + uuid;
const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: '127.0.0.1', puerto: 15432 };
const usuario = 'origen_test_app';
const proceso = { pid: 101, inicio: 'inicio-simulado' };
const marca = { destino, ejecucion: 'ejecucion-simulada', revision: 'revision-simulada' };
const seleccion = {
  cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
  archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado',
  revision: marca.revision, perfil: 'perfil-simulado',
};
const inventario = ['CA-1', 'CA-2', 'CA-3'].map(criterio => ({
  cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
  capacidad: 'sesion-cookies', criterio, tipo: 'caso' as const,
}));
const catalogo: EstadoPrivilegiosTesting = {
  database: destino.base, username: usuario, session_username: usuario, superuser: false,
  createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};

type Identidad = Pick<UsuarioSesion, 'id' | 'username'>;
type Fila = Identidad & { hash: string };
type Fixture = typeof import('../usuario-exclusivo').conUsuarioExclusivo;
type PasoSql = 'buscar nombre' | 'insertar usuario' | 'probar propiedad' | 'borrar usuario' | 'verificar ausencia' | 'borrar dependencia';

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

beforeEach(() => {
  expect(process.env.NODE_ENV).toBe('test');
  expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
  vi.resetModules();
});

async function preparar(antesDeAcreditar?: () => Promise<void>) {
  const traza: string[] = [];
  const control = new AbortController();
  const retenciones: string[] = [];
  const ajena = { id: 3, username: 'usuario-ajeno', hash: 'propiedad-ajena' };
  const filas = new Map<number, Fila>([[ajena.id, ajena]]);
  const dependencias = new Set([11, 12]);
  const entornoFixture = { host: ruta.host, database: destino.base, usuario, port: ruta.puerto };
  vi.doMock('../../src/testing/arranque', () => ({ validarEntornoTesting: () => entornoFixture }));
  vi.doMock('../../src/testing/proveedor-conexiones-reservadas', async importar => {
    const real = await importar<typeof import('../../src/testing/proveedor-conexiones-reservadas')>();
    return {
      ...real,
      obtenerAccesoFixtureUsuario(pool: Parameters<typeof real.obtenerAccesoFixtureUsuario>[0]) {
        const acceso = real.obtenerAccesoFixtureUsuario(pool);
        if (!acceso) return;
        return {
          ...acceso,
          conConsultas(...[fase, entorno, operar]: Parameters<typeof acceso.conConsultas>) {
            // La firma histórica lee DB_PORT del proceso. Inyectar el puerto ficticio
            // aquí permite probar el proveedor real sin incorporar DB_* al entorno.
            return acceso.conConsultas(fase, { ...entorno, port: ruta.puerto }, operar);
          },
        };
      },
    };
  });
  const proveedor = await import('../../src/testing/proveedor-conexiones-reservadas');
  const { arrancarParticipante } = await import('../../scripts/testing/bootstrap-reserva');
  const { crearSesion, sesiones } = await import('../../src/middleware/sesion');
  proveedor.instalarProveedorReservado({
    contexto: { ...marca, ruta, usuario, participante: 'participante-simulado', capacidades: ['preparacion', 'peticion', 'limpieza'] },
    proposito: 'peticion',
    async acreditarParticipante() {
      await antesDeAcreditar?.();
      return !control.signal.aborted;
    },
    puertos: {
      sesion: {
        perdida: control.signal,
        async comprobar() { return control.signal.aborted ? 'denegado' : 'vigente'; },
        invalidar: motivo => control.abort(motivo),
      },
      retenerBarrera(motivo) {
        traza.push('retener ' + motivo);
        retenciones.push(motivo);
      },
      diagnosticar() {},
    },
    async adquirir() {
      return {
        async identificar() { return { destino, ruta }; },
        async consultarCatalogo() { return { rows: [catalogo] }; },
        async query<R extends QueryResultRow>(texto: string, parametros: readonly unknown[]): Promise<QueryResult<R>> {
          const sql = texto.trim().replace(/\s+/g, ' ');
          const [primero, segundo, tercero] = parametros;
          const propias = [...filas.values()].filter(fila => fila.username === username);
          let paso: PasoSql;
          let rows: QueryResultRow[];
          let rowCount: number;
          switch (sql) {
            case 'SELECT id FROM usuarios WHERE username = $1':
              paso = 'buscar nombre';
              rows = propias.filter(fila => fila.username === primero);
              rowCount = rows.length;
              break;
            case 'INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, $4) RETURNING id':
              if (primero !== username || typeof segundo !== 'string') throw new Error('Alta sin identidad parametrizada.');
              paso = 'insertar usuario';
              filas.set(7, { id: 7, username, hash: segundo });
              rows = [{ id: 7 }];
              rowCount = 1;
              break;
            case 'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2':
              paso = 'probar propiedad';
              rows = propias.filter(fila => fila.username === primero && fila.hash === segundo);
              rowCount = rows.length;
              break;
            case 'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3':
              paso = 'borrar usuario';
              rowCount = propias.filter(fila => fila.id === primero && fila.username === segundo && fila.hash === tercero)
                .filter(fila => filas.delete(fila.id)).length;
              rows = [];
              break;
            case 'SELECT id FROM usuarios WHERE id = $1 OR username = $2':
              paso = 'verificar ausencia';
              rows = propias.filter(fila => fila.id === primero || fila.username === segundo);
              rowCount = rows.length;
              break;
            case 'DELETE FROM pedidos WHERE id = $1 AND cliente = $2':
              if (primero !== 11 || segundo !== username) throw new Error('Baja de dependencia sin identidad.');
              paso = 'borrar dependencia';
              rowCount = Number(dependencias.delete(11));
              rows = [];
              break;
            default: throw new Error('Envío fuera del puerto SQL simulado.');
          }
          traza.push(paso);
          return { rows: rows as R[], rowCount, command: sql.split(' ', 1)[0], fields: [], oid: 0 };
        },
        liberar(descartar) { if (descartar) traza.push('descartar conexión'); },
      };
    },
  });
  const { pool } = await import('../../src/db');
  const { conUsuarioExclusivo } = await import('../usuario-exclusivo');
  const acceso = proveedor.obtenerAccesoFixtureUsuario(pool);
  if (!acceso) throw new Error('La fixture no recibió el proveedor reservado.');
  function sesion({ id, username }: Identidad) {
    return crearSesion({ headers: {} } as Request, { cookie() {} } as unknown as Response, {
      id, username, rol: 'barista', nombre: null,
    });
  }
  const sidAjena = sesion(ajena);
  const sesionAjena = sesiones.get(sidAjena);
  let admite = true;
  const http: HttpCasoSeguridad = {
    almacenSesiones: sesiones,
    cerrarAdmision() {
      admite = false;
      traza.push('cerrar admisión HTTP');
    },
    async confirmarFinSolicitudes() {
      traza.push('confirmar solicitudes');
      return 'confirmado';
    },
    async confirmarFinTrabajoAsociado() {
      traza.push('confirmar trabajo asociado');
      return 'confirmado';
    },
    async limpiarDependencias() { traza.push('limpiar dependencias'); },
  };
  function ejecutar(cargar: () => Promise<void>) {
    const efectos: EfectosBootstrap = {
      canal: {
        desconexion: control.signal,
        async solicitar(participante) { return { aceptada: true, participante }; },
        async solicitarEscuchaPrivada(alcance) { return { autorizada: true, alcance }; },
      },
      admisionSeguridad: {
        inventario, modulosAutorizados: ['suite-simulada'],
        async acreditarGrafo(alcance) { return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] }; },
        async escucharPrivado() { traza.push('escucha privada acreditada'); },
        abrirCasoHttp() { traza.push('abrir caso HTTP'); return http; },
      },
      async instalarGuarda() {},
      async cargarSuite() {
        await cargar();
        traza.push('suite informa resultados aprobados');
        return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
      },
    };
    return arrancarParticipante({
      entorno: { NODE_ENV: 'test', DB_NAME: destino.base },
      solicitud: { ...marca, proceso, modo: 'test', capacidades: ['leer', 'preparar', 'escuchar'],
        seleccion: [seleccion.archivo], seleccionCalificada: seleccion },
    }, efectos);
  }
  const fixture = (caso: Parameters<Fixture>[1]) => conUsuarioExclusivo('barista', caso, { uuid });
  return {
    traza, retenciones, filas, ajena, dependencias, sesiones, sesion, sidAjena, sesionAjena, http, ejecutar, fixture,
    revocar() { traza.push('perder canal acreditado'); control.abort('canal'); },
    admitirPeticion() {
      traza.push(admite ? 'admitir petición nueva' : 'denegar petición nueva');
      return admite;
    },
    async borrarDependencia() {
      await acceso.conConsultas('limpieza', entornoFixture, async cliente => {
        await cliente.query('DELETE FROM pedidos WHERE id = $1 AND cliente = $2', [11, username]);
      });
    },
  };
}

async function esperarPaso(paso: Promise<void>, salida: Promise<unknown>, traza: string[]) {
  expect(await Promise.race([paso.then(() => true), salida.then(() => false)]), traza.join(' → ')).toBe(true);
}

it('CA-21/CA-25: la pérdida antes del primer despacho cierra la admisión aunque la preparación siga pendiente', async () => {
  const pendiente = diferida<void>();
  const liberar = diferida<void>();
  const f = await preparar(() => {
    pendiente.resolver();
    return liberar.promesa;
  });
  const caso = vi.fn(async () => {});
  const salida = f.ejecutar(() => f.fixture(caso));

  try {
    await esperarPaso(pendiente.promesa, salida, f.traza);
    f.revocar();
    // Ceder un turno sin resolver la acreditación observada.
    await setImmediate();
    const admitida = f.admitirPeticion();
    expect.soft(admitida, f.traza.join(' → ')).toBe(false);
  } finally {
    liberar.resolver();
    await salida;
  }

  expect(await salida).toEqual({ codigoSalida: 1 });
  expect(caso).not.toHaveBeenCalled();
  expect(f.traza).not.toContain('buscar nombre');
  expect(f.traza).not.toContain('insertar usuario');
  expect(f.filas.has(7)).toBe(false);
  expect(f.filas.get(f.ajena.id)).toBe(f.ajena);
});

it('CA-21/CA-25: la pérdida con una petición pendiente bloquea otra petición antes del retorno del cliente', async () => {
  const f = await preparar();
  const iniciada = diferida<void>();
  const clienteTermina = diferida<void>();
  const trabajoTermina = diferida<ConfirmacionCierre>();
  f.http.confirmarFinTrabajoAsociado = () => trabajoTermina.promesa;
  let sidPropia: string | undefined;
  const salida = f.ejecutar(() => f.fixture(async propia => {
    sidPropia = f.sesion(propia);
    f.traza.push('petición admitida con trabajo asociado');
    iniciada.resolver();
    await clienteTermina.promesa;
    f.traza.push('terminar cliente');
  }));

  try {
    await esperarPaso(iniciada.promesa, salida, f.traza);
    f.revocar();
    await setImmediate();
    const admitida = f.admitirPeticion();
    expect.soft(admitida, f.traza.join(' → ')).toBe(false);
    clienteTermina.resolver();
    expect(await salida).toEqual({ codigoSalida: 1 });
    expect(f.retenciones).toContain('limpieza-pendiente');
    expect(f.traza).not.toContain('limpiar dependencias');
    expect(f.traza).not.toContain('borrar usuario');
    expect(f.sesiones.has(sidPropia!)).toBe(true);
    expect(f.sesiones.get(f.sidAjena)).toBe(f.sesionAjena);
    expect(f.filas.has(7)).toBe(true);
  } finally {
    clienteTermina.resolver();
    f.traza.push('terminar trabajo asociado');
    trabajoTermina.resolver('confirmado');
    await salida;
  }
});

it('CA-21/CA-25: perder vigencia durante la limpieza dependiente señala la retención aunque la continuación siga pendiente', async () => {
  const f = await preparar();
  const solicitado = diferida<void>();
  const confirmacion = diferida<void>();
  f.http.limpiarDependencias = async () => {
    f.traza.push('limpieza dependiente pendiente');
    solicitado.resolver();
    await confirmacion.promesa;
    f.traza.push('reanudar limpieza tras pérdida de vigencia');
    await f.borrarDependencia();
  };
  const salida = f.ejecutar(() => f.fixture(async propia => { f.sesion(propia); }));

  try {
    await esperarPaso(solicitado.promesa, salida, f.traza);
    f.revocar();
    await setImmediate();
    expect.soft(f.retenciones, f.traza.join(' → ')).toContain('limpieza-pendiente');
    expect(f.traza).not.toContain('probar propiedad');
  } finally {
    confirmacion.resolver();
    await salida;
  }

  expect(await salida).toEqual({ codigoSalida: 1 });
  expect(f.filas.has(7)).toBe(true);
  expect(f.traza).not.toContain('borrar dependencia');
  expect(f.traza).not.toContain('borrar usuario');
  expect(f.dependencias).toEqual(new Set([11, 12]));
});

it('CA-22/CA-25: una propiedad discordante con error capturado invalida los resultados aprobados de la suite', async () => {
  const f = await preparar();
  const original = new Error('Falló la aserción del caso simulado.');
  let fallo: unknown;
  let sidPropia: string | undefined;
  let sidDiscordante: string | undefined;
  const salida = await f.ejecutar(async () => {
    try {
      await f.fixture(async propia => {
        sidPropia = f.sesion(propia);
        sidDiscordante = f.sesion({ id: propia.id, username: 'identidad-discordante' });
        f.traza.push('fallar caso con sesión discordante');
        throw original;
      });
    } catch (error) {
      fallo = error;
      f.traza.push('suite captura error agregado');
    }
  });

  expect(fallo).toBeInstanceOf(AggregateError);
  if (fallo instanceof AggregateError) {
    expect(fallo.errors).toHaveLength(2);
    expect(fallo.errors[0]).toBe(original);
    expect(fallo.errors[1]).toHaveProperty('message', expect.stringMatching(/propiedad de una sesión/i));
  }
  expect(f.traza.filter(paso => /^(cerrar admisión|limpiar dependencias|probar propiedad|retener )/.test(paso))).toEqual([
    'cerrar admisión HTTP', 'limpiar dependencias', 'probar propiedad', 'retener propiedad-dudosa',
  ]);
  const limitesDrenaje = f.traza.slice(f.traza.indexOf('cerrar admisión HTTP') + 1, f.traza.indexOf('limpiar dependencias'));
  expect(limitesDrenaje).toEqual(expect.arrayContaining(['confirmar solicitudes', 'confirmar trabajo asociado']));
  expect(f.traza).not.toContain('borrar usuario');
  expect(f.sesiones.has(sidPropia!)).toBe(true);
  expect(f.sesiones.has(sidDiscordante!)).toBe(true);
  expect(f.sesiones.get(f.sidAjena)).toBe(f.sesionAjena);
  expect(f.filas.has(7)).toBe(true);
  expect(f.filas.get(f.ajena.id)).toBe(f.ajena);
  expect(salida, f.traza.join(' → ')).toEqual({ codigoSalida: 1 });
});

it('CA-21/CA-24/CA-25: una limpieza pendiente no puede despachar SQL tras finalizar el ámbito del participante', async () => {
  const f = await preparar();
  const iniciada = diferida<void>();
  const reanudar = diferida<void>();
  let caso: Promise<unknown> | undefined;
  f.http.limpiarDependencias = async () => {
    f.traza.push('suspender limpieza de dependencia');
    iniciada.resolver();
    await reanudar.promesa;
    f.traza.push('reanudar limpieza de dependencia');
    await f.borrarDependencia();
  };
  const salida = f.ejecutar(async () => {
    caso = f.fixture(async propia => { f.sesion(propia); }).catch((error: unknown) => error);
    if (!await Promise.race([iniciada.promesa.then(() => true), caso.then(() => false)])) {
      throw new Error('La fixture terminó antes de alcanzar la limpieza dependiente.');
    }
  });
  let persistida: MarcaPersistente | undefined = marca;
  const retirarSiCoincide = vi.fn(async () => {
    persistida = undefined;
    return true;
  });
  const cierre = crearSupervisorCierre({
    async leer() { return persistida; },
    retirarSiCoincide,
  });

  try {
    await esperarPaso(iniciada.promesa, salida, f.traza);
    expect(await salida, f.traza.join(' → ')).toEqual({ codigoSalida: 1 });
    f.traza.push('bootstrap informa error con limpieza pendiente');
    const confirmado = async () => 'confirmado' as const;
    const sinPerdida = new AbortController().signal;
    const resultado = await cierre.drenar({ marca, hijo: proceso, descendientes: [], backends: [] }, 100, {
      supervisorPerdido: sinPerdida,
      reloj: { programar: () => () => {} },
      bloquearTrabajo: confirmado,
      async cerrarHijo() { f.traza.push('observar salida aparente 0 del proceso'); return proceso; },
      async cerrarArbol() { return { raiz: proceso, cerrados: [proceso], pendientes: [], cobertura: 'completa' }; },
      async cerrarListeners() { f.traza.push('cerrar transporte'); return 'confirmado'; },
      cerrarPools: confirmado,
      cerrarConexiones: confirmado,
      async inspeccionarCatalogo() {
        f.traza.push('observar dependencia pendiente');
        return { visibilidad: 'completa', actividad: f.dependencias.has(11) ? 'inesperada' : 'ninguna', activos: [] };
      },
      sesion: { bloqueoPerdido: sinPerdida, liberarBloqueo: confirmado, cerrar: confirmado },
    });
    expect(resultado).toEqual({ estado: 'retenida' });
    expect(retirarSiCoincide).not.toHaveBeenCalled();
    expect(persistida).toBe(marca);
  } finally {
    reanudar.resolver();
    await caso;
  }

  expect(f.traza).not.toContain('borrar usuario');
  expect(f.filas.has(7)).toBe(true);
  expect(f.retenciones).toContain('limpieza-pendiente');
  expect(f.dependencias, f.traza.join(' → ')).toEqual(new Set([11, 12]));
});
