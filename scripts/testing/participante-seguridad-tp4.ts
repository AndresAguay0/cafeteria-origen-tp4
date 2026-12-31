import { createServer, type RequestListener } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { Sesion } from '../../src/tipos';
import { conCausaRetencionTp4, vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
import { mismoInventarioSeguridad, type AlcanceSeguridad, type PuertosAdmisionSeguridad, type ResultadoCasoSeguridad } from './admision-seguridad';
import { arrancarParticipante, type CanalParticipante, type EntradaParticipante, type SalidaBootstrap } from './bootstrap-reserva';
import { acreditarGrafoCa31, acreditarGrafoTp4, modulosSeguridadCa31, modulosSeguridadTp4 } from './grafo-seguridad-tp4';
import { observarHttpTp4 } from './http-seguridad-tp4';
import { ejecutarRegistroNode } from './ejecutar-registro-node';
import { observarRegistroSeguridad } from './registro-seguridad-node';
import { registroSeguridadCa31, registroSeguridadTp4 } from './registro-seguridad-tp4';
import { crearEscuchaHttpSeguridad } from './transporte-http-seguridad';
import { conTransportePostgresReservado } from './transporte-postgres-reservado';

const raiz = resolve(__dirname, '../..');
const propositosPedidos = ['preparacion', 'persistencia', 'limpieza'] as const;
type Fachada = ReturnType<typeof import('../../src/testing/proveedor-conexiones-reservadas').crearPoolReservado>;
type Registro = ReturnType<typeof import('../../tests/registro-tp4-reservado').prepararRegistroTp4Reservado>;

export type RecursosSeguridadTp4 = Required<Pick<PuertosAdmisionSeguridad, 'acreditarRecursos'>> &
  Pick<PuertosAdmisionSeguridad, 'acreditarArbolImagenesTp4'>;

export async function cargarPrototipoApolloTp4(): Promise<Parameters<ReturnType<typeof observarHttpTp4>['observarApollo']>[0]> {
  // src/graphql/servidor.ts se carga como CommonJS bajo tsx. Su Apollo usa la
  // exportación «require», mientras que import() selecciona otro prototipo.
  const { ApolloServer }: typeof import('@apollo/server') = require('@apollo/server');
  return ApolloServer.prototype;
}

const puertosReales = {
  async leer(ruta: string) {
    const archivo = resolve(raiz, ruta);
    if (await realpath(archivo) !== resolve(await realpath(raiz), ruta)) throw new Error('Fuente TP4 fuera del checkout.');
    return readFile(archivo, 'utf8');
  },
  precargado: (ruta: string) => Object.hasOwn(require.cache, resolve(raiz, ruta)),
  cargarRegistro: () => import('../../tests/registro-tp4-reservado'),
  cargarProveedor: () => import('../../src/testing/proveedor-conexiones-reservadas'),
  cargarPoolApp: async () => (await import('../../src/db')).pool,
  cargarApollo: cargarPrototipoApolloTp4,
  async cargarAplicacion(): Promise<{ app: RequestListener; sesiones: Map<string, Sesion> }> {
    const { default: app } = await import('../../src/app');
    const { sesiones } = await import('../../src/middleware/sesion');
    return { app, sesiones };
  },
  ejecutarRegistro: ejecutarRegistroNode,
  crearServidor: createServer,
};

export async function ejecutarParticipanteSeguridadTp4(
  entrada: EntradaParticipante, canal: CanalParticipante, base: Omit<InstalacionProveedorReservado, 'proposito'>,
  recursos?: RecursosSeguridadTp4, puertos: typeof puertosReales = puertosReales,
): Promise<SalidaBootstrap> {
  const seleccion = entrada.solicitud.seleccionCalificada;
  const ca31 = registroSeguridadCa31(seleccion);
  const esperado = ca31 ?? registroSeguridadTp4(seleccion);
  if (!seleccion || !esperado || !recursos) return { codigoSalida: 1 };
  const capacidad = esperado.casos[0].caso.capacidad;
  const cookies = capacidad === 'sesion-cookies';
  const pedidos = capacidad === 'sesion';
  const admin = capacidad === 'administracion' || capacidad === 'imagenes-ruta';
  const requeridas = cookies ? ['escuchar'] : ['leer', 'preparar', 'escuchar'];
  if (entrada.solicitud.capacidades.length !== requeridas.length ||
      !requeridas.every(capacidad => entrada.solicitud.capacidades.some(valor => valor === capacidad)) ||
      capacidad === 'imagenes-ruta' && !recursos.acreditarArbolImagenesTp4) return { codigoSalida: 1 };

  const vigencia = canal.desconexion;
  const pools: Fachada[] = [];
  const listeners = new Set<() => Promise<'confirmado' | 'incierto'>>();
  let retenida = false;
  const retener: InstalacionProveedorReservado['puertos']['retenerBarrera'] = motivo => {
    if (!retenida) { retenida = true; base.puertos.retenerBarrera(motivo); }
  };
  const http = observarHttpTp4(capacidad, vigencia, causa => conCausaRetencionTp4(causa, () => retener('limpieza-pendiente')));
  const instalacion = {
    ...base,
    contexto: { ...base.contexto, capacidades: cookies ? [] : pedidos
      ? [...propositosPedidos, 'peticion' as const] : ['preparacion', 'peticion', 'limpieza'] as const },
    acreditarParticipante: async (contexto: InstalacionProveedorReservado['contexto']) =>
      !retenida && !cookies && (!http.enPeticion() || http.permitePeticionSql()) && await base.acreditarParticipante(contexto),
    puertos: {
      ...base.puertos, retenerBarrera: retener,
      sesion: { ...base.puertos.sesion, comprobar: async (solicitud: Parameters<typeof base.puertos.sesion.comprobar>[0]) =>
        retenida || (solicitud.proposito === 'peticion' && !http.permitePeticionSql())
          ? 'denegado' as const : base.puertos.sesion.comprobar(solicitud) },
    },
  };

  let registro: Registro | undefined;
  let alcance: AlcanceSeguridad | undefined;
  let proveedor: Awaited<ReturnType<typeof puertos.cargarProveedor>> | undefined;
  let restaurarApollo: (() => boolean) | undefined;
  let observados: readonly ResultadoCasoSeguridad[] | undefined;
  let finRegistro = false;
  const inventario = esperado.casos.map(({ caso }) => caso);
  const modulos = (ca31 ? modulosSeguridadCa31(seleccion) : modulosSeguridadTp4(seleccion)) ?? [];
  const precargasProhibidas = modulos.filter(ruta => ruta.startsWith('tests/') || ruta.startsWith('src/') && !ruta.startsWith('src/testing/'));
  const sinPrecargas = () => !precargasProhibidas.some(puertos.precargado);

  try {
    const salida = await arrancarParticipante(entrada, {
      canal,
      async instalarGuarda() {
        proveedor = await puertos.cargarProveedor();
        vigencia.throwIfAborted();
        if (!sinPrecargas()) throw new Error('Se detectó una precarga ajena a TP4.');
        proveedor.instalarProveedorReservado({ ...instalacion, proposito: 'peticion' });
      },
      admisionSeguridad: {
        inventario, modulosAutorizados: modulos,
        async acreditarGrafo(solicitado, signal) {
          if (!sinPrecargas()) return;
          const acreditar = ca31 ? acreditarGrafoCa31 : acreditarGrafoTp4;
          const fuentes = await acreditar(seleccion, puertos.leer, signal);
          if (fuentes && sinPrecargas()) return { alcance: solicitado, modulos: fuentes, actividadNoReservada: [] };
        },
        acreditarRecursos: async (solicitado, signal) => {
          if (await recursos.acreditarRecursos(solicitado, signal) !== 'confirmado' || signal.aborted) return 'incierto';
          const consumidor = await puertos.cargarRegistro();
          if (!isDeepStrictEqual(consumidor.registroNodeTp4Reservado(seleccion), esperado)) return 'incierto';
          registro = consumidor.prepararRegistroTp4Reservado();
          return signal.aborted ? 'incierto' : 'confirmado';
        },
        async acreditarArbolImagenesTp4(solicitado, signal) {
          const arbol = await recursos.acreditarArbolImagenesTp4?.(solicitado, signal);
          if (!arbol || signal.aborted) return;
          return { raizCanonica: arbol.raizCanonica, retenerBarrera: retener };
        },
        cargarDobleConexionTp4() {
          if (!registro || capacidad !== 'administracion') throw new Error('Precarga TP4 fuera de alcance.');
          return registro.cargarDobleConexionTp4();
        },
        abrirCasoHttp(usuario) {
          if (!registro) throw new Error('Caso HTTP TP4 fuera de alcance.');
          return registro.abrirCasoHttp(usuario);
        },
        async escucharPrivado(acreditado) { alcance = acreditado; },
        async confirmarFinCasos(acreditado, signal) {
          if (!signal.aborted && !retenida && finRegistro && listeners.size === 0 &&
              (!admin || await registro?.confirmarFinCasosAdmin(acreditado, signal) === 'confirmado')) return 'confirmado';
          retener('cierre');
          return 'incierto';
        },
      },
      async cargarSuite() {
        const ambito = vigenciaHttpReservada.getStore();
        const crearPool = proveedor?.crearPoolReservado;
        if (!ambito || !registro || !crearPool || !alcance || !mismoInventarioSeguridad(inventario, alcance.inventario)) {
          throw new Error('Falta acreditar la selección TP4.');
        }
        const acreditado = alcance;
        const escuchar = crearEscuchaHttpSeguridad(puertos.crearServidor, () => retener('cierre'));
        restaurarApollo = http.observarApollo(await puertos.cargarApollo());
        ambito.throwIfAborted();
        pools.push(await puertos.cargarPoolApp());
        const { app, sesiones } = await puertos.cargarAplicacion();
        ambito.throwIfAborted();
        const crearFachada = (proposito: typeof propositosPedidos[number]) => {
          const pool = crearPool({ ...instalacion, proposito });
          pools.push(pool);
          return pool;
        };
        const accesos = pedidos ? { preparacion: crearFachada('preparacion'), persistencia: crearFachada('persistencia'),
          limpieza: crearFachada('limpieza') } : undefined;
        const resultados = await registro.conRegistro(acreditado, {
          almacenSesiones: sesiones,
          async escuchar(direccion, atender) {
            ambito.throwIfAborted();
            if (retenida) throw new Error('La selección TP4 perdió la autorización HTTP.');
            const listener = await escuchar(direccion, atender);
            let fin: ReturnType<typeof listener.cerrar> | undefined;
            const cerrar = () => fin ??= listener.cerrar().then(resultado => {
              if (resultado === 'confirmado') listeners.delete(cerrar);
              return resultado;
            });
            listeners.add(cerrar);
            return { origen: listener.origen, cerrar };
          },
          atender: (peticion, registrarTrabajo, cuerpoGraphqlEsperado) => http.atender(peticion, app, registrarTrabajo, cuerpoGraphqlEsperado),
        }, instalacion.puertos, accesos, async () => {
          const eventos = await puertos.ejecutarRegistro(raiz, esperado.archivo, ambito);
          return observarRegistroSeguridad(raiz, esperado, eventos, resultados => { observados = resultados; });
        });
        finRegistro = resultados !== undefined;
        return resultados;
      },
    });
    return salida.codigoSalida === 1 && observados ? { ...salida, resultados: observados } : salida;
  } finally {
    const cierres = await Promise.allSettled([...listeners].map(cerrar => cerrar()));
    const finPools = await Promise.allSettled(pools.map(pool => pool.end()));
    const finApollo = restaurarApollo?.();
    if (cierres.some(cierre => cierre.status === 'rejected' || cierre.value !== 'confirmado') ||
        finPools.some(cierre => cierre.status === 'rejected') || finApollo === false) {
      conCausaRetencionTp4({ origen: 'participante', etapa: 'cierre', categoria: 'no-confirmado' }, () => retener('cierre'));
      throw new Error('No se confirmó el cierre de los recursos TP4.');
    }
  }
}

export async function ejecutarParticipanteSeguridadTp4Postgres(
  entrada: EntradaParticipante, canal: CanalParticipante, inventario: InventarioDocker,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir' | 'contexto'> & {
    contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
  }, recursos?: RecursosSeguridadTp4,
): Promise<SalidaBootstrap> {
  const password = entrada.entorno.DB_PASSWORD;
  const seleccion = entrada.solicitud.seleccionCalificada;
  if (!recursos || !password || !(registroSeguridadCa31(seleccion) ?? registroSeguridadTp4(seleccion))) return { codigoSalida: 1 };
  if (seleccion && registroSeguridadCa31(seleccion) &&
      !await acreditarGrafoCa31(seleccion, puertosReales.leer, canal.desconexion)) return { codigoSalida: 1 };
  let salida: SalidaBootstrap = { codigoSalida: 1 };
  await conTransportePostgresReservado(inventario, password, {
    ...instalacion, contexto: { ...instalacion.contexto, capacidades: [] },
  }, async base => { salida = await ejecutarParticipanteSeguridadTp4(entrada, canal, base, recursos); });
  return salida;
}
