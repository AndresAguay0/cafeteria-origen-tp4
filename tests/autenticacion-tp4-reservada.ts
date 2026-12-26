import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import { mismoInventarioSeguridad, type AlcanceSeguridad, type HttpCasoSeguridad } from '../scripts/testing/admision-seguridad';
import { inventarioSeguridadCa31 } from '../scripts/testing/registro-seguridad-tp4';
import { confirmarDrenaje, observarIntentoImagenTp4 } from '../scripts/testing/ciclo-http-seguridad';
import { abrirCasoTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import type { CasoTransporteHttp, PuertosTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import type { PuertosOperaciones } from '../src/testing/operaciones-reserva';
import {
  anotarFalloReservaTp4, conCausaRetencionTp4, conVarianteDiagnosticoTp4, vigenciaHttpReservada,
  type CausaRetencionTp4,
} from '../src/testing/vigencia-http-reservada';
import type { Sesion } from '../src/tipos';
import { datosGraphql, enviarGraphql, enviarLoginRest, escribirTp4, tokenCsrf } from './transporte-csrf-tp4';
import { estadoPedidosTp4, PedidoTp4Reservado, precio, type AccesosPedidosTp4 } from './pedidos-tp4-reservados';
import { comprobarSesionesPrevias, fotografiarAlmacen } from './sesion-tp4-reservada';
import { calibracionConexionTp4, conexionCa75, conexionCa76, rutaConexionTp4, type crearDobleConexionTp4 } from './conexion-tp4-reservada';
import { comprobarAltaPngTp4, comprobarRechazoHtmlTp4, imagenCa74, imagenesCa73, rutaImagenesTp4 } from './imagenes-tp4-reservadas';

type Cliente = ReturnType<typeof import('supertest')>;
type Respuesta = Awaited<ReturnType<Cliente['post']>>;
type Peticion = { req: IncomingMessage; res: ServerResponse };
type Puertos = Omit<PuertosTransporteHttpSeguridad<Peticion, Cliente>, 'crearCliente'>;
type Operaciones = Pick<PuertosOperaciones, 'sesion' | 'retenerBarrera'>;
type Motivo = Parameters<PuertosOperaciones['retenerBarrera']>[0];
type Fixture = typeof import('./usuario-exclusivo').conUsuarioExclusivo;
type Usuario = Parameters<Parameters<Fixture>[1]>[0];

interface Paso {
  ruta: string;
  metodo?: 'PATCH';
  cookie?: string;
  cuerpo?: Record<string, unknown>;
  csrf?: string;
  login?: true;
}

interface CanalCaso {
  readonly cliente: Cliente;
  readonly origen: string;
  esperar(...esperados: Paso[]): () => Promise<void>;
}

interface Recorrido extends CanalCaso {
  readonly usuario: Usuario;
  capturarLogin(respuesta: Respuesta): { sid: string; cookie: string; sesion: Sesion };
  ausente(sid: string): void;
  iniciarLoginCa31(): void;
  comprobarSesionesCa31(): void;
  retenerDrenajeCa31(): void;
}

const csrf = { query: 'query ObtenerCsrfToken { csrfToken }', operationName: 'ObtenerCsrfToken' };
const yo = { query: 'query YoTp4 { yo { id usuario rol } }', operationName: 'YoTp4' };
const logout = { query: 'mutation LogoutTp4 { logout }', operationName: 'LogoutTp4' };

class PropiedadDudosa extends Error {}

class FalloAutenticacion extends Error {
  readonly #original: unknown;

  constructor(etapa: string, original: unknown) {
    super(`Falló ${etapa} de autenticación reservada TP4.`);
    this.#original = original;
  }
}

export function vencimientoSid(atributos: readonly string[], ahora = Date.now()): boolean {
  const recientes = [...atributos].reverse();
  const maxAge = recientes.find(atributo => /^Max-Age=-?\d+$/i.test(atributo));
  if (maxAge !== undefined) return Number(maxAge.slice(8)) <= 0;
  const expires = recientes.find(atributo => /^Expires=/i.test(atributo) && Number.isFinite(Date.parse(atributo.slice(8))));
  return expires !== undefined && Date.parse(expires.slice(8)) <= ahora;
}

function cookieSid(respuesta: Respuesta) {
  const cabecera: unknown = respuesta.headers['set-cookie'];
  const valores: unknown[] = Array.isArray(cabecera) ? cabecera : [cabecera];
  const sid = valores.filter((valor): valor is string => typeof valor === 'string' && /^sid\s*=/.test(valor));
  assert.equal(sid.length, 1, 'La respuesta debe emitir exactamente una cookie sid.');
  const [cookie, ...atributos] = sid[0].split(';').map(parte => parte.trim());
  assert.ok(atributos.some(atributo => /^Path=\/$/i.test(atributo)), 'La cookie sid debe tener Path=/.');
  return { cookie, vencida: vencimientoSid(atributos) };
}

function comprobarVencimiento(respuesta: Respuesta) {
  assert.ok(cookieSid(respuesta).vencida, 'El logout debe vencer la cookie sid.');
}

function identidadGraphql(usuario: Usuario) {
  return { id: String(usuario.id), usuario: usuario.username, rol: 'BARISTA' };
}

function comprobarIdentidadRest(valor: unknown, sesion: Sesion) {
  assert.ok(isDeepStrictEqual(valor, sesion.usuario), 'REST debe devolver la identidad de la fixture.');
}

async function loginRest(recorrido: Recorrido, anterior?: string) {
  const { usuario, cliente, origen } = recorrido;
  recorrido.esperar({
    ruta: '/api/auth/login', cookie: anterior, login: true,
    cuerpo: { username: usuario.username, password: usuario.password },
  });
  const respuesta = await enviarLoginRest(cliente, usuario.username, usuario.password, anterior, origen);
  const nueva = recorrido.capturarLogin(respuesta);
  assert.equal(respuesta.status, 200);
  comprobarIdentidadRest(respuesta.body.usuario, nueva.sesion);
  return nueva;
}

async function yoRest(recorrido: Recorrido, cookie: string) {
  recorrido.esperar({ ruta: '/api/auth/yo', cookie });
  return recorrido.cliente.get('/api/auth/yo').redirects(0).set('Origin', recorrido.origen).set('Cookie', cookie);
}

export function observarContinuidadAdmin(almacen: ReadonlyMap<string, Sesion>, sid: string, sesion: Sesion) {
  const inicial = structuredClone(sesion);
  return (ahora = Date.now()) => {
    const actual = almacen.get(sid);
    assert.ok(actual === sesion && isDeepStrictEqual(actual, inicial) && actual.usuario.rol === 'admin' &&
      Number.isFinite(actual.creadaEn) && actual.creadaEn <= ahora &&
      (actual.expiraEn === null || (Number.isFinite(actual.expiraEn) && actual.expiraEn > ahora)) &&
      actual.csrfToken.trim() !== '', 'La sesión ADMIN dejó de estar vigente o cambió durante el caso.');
  };
}

export function controlSesionesCa31(almacen: ReadonlyMap<string, Sesion>, usuario: Pick<Usuario, 'id' | 'username'>) {
  const previo = fotografiarAlmacen(almacen);
  const propias = new Map<string, { sesion: Sesion; comprobar: () => void }>();
  let pendiente: object | undefined;
  let dudosa = false;

  function comprobar() {
    try {
      assert.ok(!dudosa && !pendiente);
      comprobarSesionesPrevias(almacen, previo);
      assert.equal(almacen.size, previo.size + propias.size);
      for (const propia of propias.values()) propia.comprobar();
    } catch {
      dudosa = true;
      throw new PropiedadDudosa('Cambió la propiedad o vigencia de las sesiones de CA-31.');
    }
    return [...propias].map(([sid, { sesion }]) => [sid, sesion] as const);
  }

  return {
    comprobar,
    iniciar() {
      comprobar();
      assert.ok(propias.size < 2, 'CA-31 admite dos logins.');
      const intento = {};
      pendiente = intento;
      return {
        confirmar(sid?: string) {
          try {
            assert.ok(pendiente === intento && !dudosa);
            comprobarSesionesPrevias(almacen, previo);
            for (const propia of propias.values()) propia.comprobar();
            const nuevas = [...almacen].filter(([id]) => !previo.has(id) && !propias.has(id));
            assert.equal(nuevas.length, 1);
            const [id, sesion] = nuevas[0];
            assert.ok((sid === undefined || sid === id) && sesion.usuario.id === usuario.id &&
              sesion.usuario.username === usuario.username && sesion.usuario.rol === 'admin');
            const continuidad = observarContinuidadAdmin(almacen, id, sesion);
            continuidad();
            assert.ok([...propias.values()].every(propia => propia.sesion.csrfToken !== sesion.csrfToken));
            propias.set(id, { sesion, comprobar: continuidad });
            pendiente = undefined;
            return [id, sesion] as const;
          } catch {
            dudosa = true;
            throw new PropiedadDudosa('No se pudo atribuir una sesión única al login de CA-31.');
          }
        },
      };
    },
    comprobarBaja() {
      comprobarSesionesPrevias(almacen, previo);
      if (almacen.size !== previo.size || pendiente || dudosa) {
        throw new PropiedadDudosa('El retiro de las sesiones de CA-31 quedó sin confirmar.');
      }
    },
  };
}

export async function esperarRespuestaObservada<T>(enviar: () => Promise<T>, confirmar: () => Promise<void>) {
  let respuesta: T;
  try {
    respuesta = await enviar();
  } catch (original) {
    try { await confirmar(); }
    catch (drenaje) { throw new AggregateError([original, drenaje], 'Fallaron el envío y la observación del handler.'); }
    throw original;
  }
  await confirmar();
  return respuesta;
}

export function esperarPeticionCa31<T>(
  enviar: () => Promise<T>, confirmar: () => Promise<void>, retener: () => void,
) {
  return esperarRespuestaObservada(enviar, async () => {
    try {
      await confirmar();
    } catch (error) {
      retener();
      throw error;
    }
  });
}

export function prepararAutenticacionTp4Reservada(alcance: AlcanceSeguridad, puertos: Puertos, operaciones: Operaciones,
  accesos?: AccesosPedidosTp4, dobleConexion?: ReturnType<typeof crearDobleConexionTp4>) {
  const { participante, inventario } = alcance;
  const seleccion = participante.seleccionCalificada;
  const capacidad = seleccion?.capacidades[0];
  const inventarioCa31 = inventarioSeguridadCa31(seleccion);
  const ca31 = !!inventarioCa31 && mismoInventarioSeguridad(inventarioCa31, inventario);
  assert.ok((ca31 || (seleccion?.cambio === 'adaptacion-tests-tp4-csrf-graphql' && seleccion.archivo === 'tests/seguridad.test.ts')) && seleccion &&
    seleccion.capacidades.length === 1 &&
    (capacidad === 'sesion' || capacidad === 'crear-pedido' || capacidad === 'imagenes-ruta' || capacidad === 'administracion') &&
    (capacidad !== 'sesion' && capacidad !== 'crear-pedido' || accesos) &&
    (capacidad === 'administracion' ? dobleConexion : !dobleConexion) &&
    ['preparar', 'leer', 'escuchar'].every(capacidad => participante.capacidades.some(autorizada => autorizada === capacidad)) &&
    inventario.length > 0 && inventario.every(caso => caso.tipo === 'caso' && caso.capacidad === capacidad &&
      caso.archivo === seleccion.archivo && caso.bloque === seleccion.bloque && caso.cambio === seleccion.cambio),
  'Falta la selección reservada de autenticación TP4.');
  const almacen = puertos.almacenSesiones;
  let pendiente: { username: string; puerto: HttpCasoSeguridad } | undefined;
  let retenida = false;
  let cierresAdmin = 0;
  let iniciadoCa31 = false;

  async function conRecorrido(rol: 'barista' | 'admin' | undefined,
    comprobar: (canal: CanalCaso, autenticado?: Recorrido) => Promise<void>, limpiar = async () => {}) {
    const ambito = vigenciaHttpReservada.getStore();
    assert.ok(process.env.NODE_ENV === 'test' && ambito && !ambito.aborted && !pendiente && !retenida,
      'Falta el ámbito reservado de autenticación TP4.');
    const activa = AbortSignal.any([ambito, operaciones.sesion.perdida]);
    activa.throwIfAborted();
    let fixture: Fixture | undefined;
    let perdida = activa;
    if (rol) {
      const { pool } = await import('../src/db');
      const { obtenerAccesoFixtureUsuario } = await import('../src/testing/proveedor-conexiones-reservadas');
      const acceso = obtenerAccesoFixtureUsuario(pool);
      assert.ok(acceso?.perdida && !acceso.perdida.aborted, 'Falta el proveedor reservado de la fixture.');
      perdida = AbortSignal.any([activa, acceso.perdida]);
      const { sesiones } = await import('../src/middleware/sesion');
      assert.ok(sesiones === almacen, 'La fixture requiere el mapa efectivo de la aplicación.');
      fixture = (await import('./usuario-exclusivo')).conUsuarioExclusivo;
    }
    const { default: request } = await import('supertest');
    activa.throwIfAborted();

    const uuid = randomUUID();
    const username = 'fx_' + uuid;
    const previo = fotografiarAlmacen(almacen);
    const errores: unknown[] = [];
    const pasos: Paso[] = [];
    const observados: boolean[] = [];
    const terminados: Promise<void>[] = [];
    const sidsConfirmadas = new Set<string>();
    let intentos = 0;
    let sesionesCa31: ReturnType<typeof controlSesionesCa31> | undefined;
    let altaPendiente: ReturnType<ReturnType<typeof controlSesionesCa31>['iniciar']> | undefined;
    let drenajeIncierto = false;
    let vinculada = false;
    let admisionCerrada = false;
    let aperturaIntentada = false;
    let drenado = false;
    let listenerCerrado = false;
    let fixtureTerminada = false;
    let origen: URL | undefined;
    let http: CasoTransporteHttp<Cliente> | undefined;
    let usuario: Usuario | undefined;
    let vigencia = perdida;

    function retener(motivo: Motivo, etapa: CausaRetencionTp4['etapa'], categoria: CausaRetencionTp4['categoria']) {
      if (retenida) return;
      retenida = true;
      try { conCausaRetencionTp4({ origen: 'consumidor', etapa, categoria }, () => operaciones.retenerBarrera(motivo)); }
      catch (error) { errores.push(new FalloAutenticacion('la retención', error)); }
      try { operaciones.sesion.invalidar('actividad'); }
      catch (error) { errores.push(new FalloAutenticacion('la revocación', error)); }
    }

    function verificarPropiedad(trasLaBaja: boolean) {
      try { comprobarSesionesPrevias(almacen, previo); }
      catch (cause) { throw new PropiedadDudosa('Cambió una sesión ajena al recorrido.', { cause }); }
      const nuevas = [...almacen].filter(([sid]) => !previo.has(sid));
      if (trasLaBaja) {
        if (nuevas.length) throw new PropiedadDudosa('Quedaron sesiones después de la baja.');
        return;
      }
      if (sesionesCa31) {
        if (altaPendiente) {
          if (intentos > sidsConfirmadas.size) altaPendiente.confirmar();
          else throw new PropiedadDudosa('No se observó el login pendiente de CA-31.');
          altaPendiente = undefined;
        }
        sesionesCa31.comprobar();
        return;
      }
      // Una respuesta perdida solo se concilia tras el drenaje, con un login admitido
      // y una única entrada nueva que coincide con el id y el username de la fixture.
      if (nuevas.length > 1 || nuevas.some(([, { usuario: identidad }]) =>
        !usuario || identidad.id !== usuario.id || identidad.username !== usuario.username || identidad.rol !== rol) ||
        nuevas.some(([sid]) => !sidsConfirmadas.has(sid) && intentos <= sidsConfirmadas.size)) {
        throw new PropiedadDudosa('No se acreditó la propiedad de las sesiones nuevas.');
      }
    }

    const puerto: HttpCasoSeguridad = {
      almacenSesiones: almacen,
      vincularVigencia(signal) {
        vinculada = true;
        vigencia = AbortSignal.any([vigencia, signal]);
      },
      cerrarAdmision() {
        admisionCerrada = true;
        http?.cerrarAdmision();
      },
      async confirmarFinSolicitudes() {
        if (!admisionCerrada || retenida || vigencia.aborted || (aperturaIntentada && !http)) return 'incierto';
        return drenado || !http ? 'confirmado' : http.confirmarFinSolicitudes();
      },
      async confirmarFinTrabajoAsociado() {
        if (!admisionCerrada || retenida || vigencia.aborted || (aperturaIntentada && !http)) return 'incierto';
        return drenado || !http ? 'confirmado' : http.confirmarFinTrabajoAsociado();
      },
      async limpiarDependencias() {
        vigencia.throwIfAborted();
        assert.ok(admisionCerrada && !retenida && (!aperturaIntentada || drenado), 'Falta el drenaje del callback.');
        try {
          verificarPropiedad(false);
          await limpiar();
        } catch (error) {
          retener(error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'limpieza-pendiente', 'limpieza',
            error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'operacion-fallida');
          throw error;
        }
        // La fixture retira las sesiones y el usuario tras completar este puerto.
      },
    };

    pendiente = { username, puerto };
    try {
      const ejecutar = async (exclusiva?: Usuario) => {
        usuario = exclusiva;
        const fallos: unknown[] = [];
        try {
          assert.ok(!rol || (vinculada && exclusiva?.username === username), 'La fixture no vinculó el caso HTTP esperado.');
          if (exclusiva && [...previo.values()].some(({ estado: { usuario } }) => usuario.id === exclusiva.id || usuario.username === username)) {
            throw new PropiedadDudosa('La identidad de la fixture ya aparecía en el almacén.');
          }
          if (ca31 && exclusiva) sesionesCa31 = controlSesionesCa31(almacen, exclusiva);
          vigencia.throwIfAborted();
          aperturaIntentada = true;
          http = await abrirCasoTransporteHttpSeguridad<Peticion, Cliente>(rol ? { tipo: 'usuario-exclusivo', username } : { tipo: 'anonimo' }, vigencia, {
            almacenSesiones: almacen,
            escuchar: (direccion, atender) => puertos.escuchar(direccion, atender),
            crearCliente(destino) {
              origen = destino;
              return request(destino.origin);
            },
            async atender(peticion, registrarTrabajo) {
              const indice = observados.length;
              observados.push(false);
              const paso = pasos[indice];
              const { req } = peticion;
              const cabecerasCsrf = req.rawHeaders.filter((valor, posicion) => posicion % 2 === 0 && valor.toLowerCase() === 'x-csrf-token');
              assert.ok(paso && origen && req.url === paso.ruta && req.method === (paso.metodo ?? (paso.cuerpo ? 'POST' : 'GET')) &&
                req.headers.host === origen.host && req.headers.origin === origen.origin && req.headers.cookie === paso.cookie &&
                req.headers['x-csrf-token'] === paso.csrf && cabecerasCsrf.length === (paso.csrf === undefined ? 0 : 1),
              'Se observó una solicitud distinta del plan de autenticación.');
              if (paso.cuerpo) assert.equal(req.headers['content-type']?.split(';')[0], 'application/json');
              if (paso.login) intentos++;
              const trabajos: Promise<unknown>[] = [];
              const atencion = Promise.resolve().then(async () => {
                const registrar = (trabajo: Promise<unknown>) => { trabajos.push(trabajo); registrarTrabajo(trabajo); };
                const atender = () => puertos.atender(peticion, registrar);
                if (dobleConexion && paso.ruta === rutaConexionTp4) {
                  await dobleConexion.atenderConRegistro(registrar, atender);
                } else await atender();
                await Promise.all(trabajos);
                observados[indice] = !paso.cuerpo || ('body' in req && isDeepStrictEqual(req.body, paso.cuerpo));
                if (paso.login) pasos[indice] = { ruta: paso.ruta, login: true };
              });
              terminados[indice] = atencion;
              // Un fallo del handler delegado también debe dejar incierto el drenaje.
              registrarTrabajo(atencion);
              try { await atencion; }
              catch (error) {
                errores.push(new FalloAutenticacion('el handler delegado', error));
                throw error;
              }
            },
          }, puerto.limpiarDependencias);
          assert.ok(http && origen && http.almacenSesiones === almacen, 'Falta el cliente de la sesión efectiva.');
          const canal: CanalCaso = {
            cliente: http.cliente, origen: origen.origin,
            esperar(...esperados) {
              vigencia.throwIfAborted();
              const inicio = pasos.length;
              pasos.push(...esperados);
              return async () => {
                const fin = esperados.map((_, indice) => terminados[inicio + indice]);
                try {
                  assert.ok(fin.every(Boolean), 'Falta la observación del handler.');
                  // Cada promesa cubre tanto el handler como los trabajos que registró.
                  const confirmar = async () => { await Promise.all(fin); return 'confirmado' as const; };
                  await confirmarDrenaje(vigencia, confirmar, confirmar);
                  assert.ok(observados.slice(inicio, inicio + esperados.length).every(Boolean), 'Petición distinta de la esperada.');
                } catch (error) {
                  if (ca31) {
                    drenajeIncierto = true;
                    puerto.cerrarAdmision();
                  }
                  throw error;
                }
              };
            },
          };
          await comprobar(canal, exclusiva && {
            ...canal, usuario: exclusiva,
            iniciarLoginCa31() {
              assert.ok(sesionesCa31);
              altaPendiente = sesionesCa31.iniciar();
            },
            comprobarSesionesCa31() {
              assert.ok(sesionesCa31);
              sesionesCa31.comprobar();
            },
            retenerDrenajeCa31() {
              assert.ok(ca31);
              drenajeIncierto = true;
              puerto.cerrarAdmision();
              retener('limpieza-pendiente', 'drenaje', 'no-confirmado');
            },
            capturarLogin(respuesta) {
              const { cookie, vencida } = cookieSid(respuesta);
              assert.ok(!vencida && /^sid=[^;\s]+$/.test(cookie), 'El login debe emitir una sid vigente.');
              const sid = decodeURIComponent(cookie.slice(4));
              const sesion = almacen.get(sid);
              if (previo.has(sid) || !sesion || sesion.usuario.id !== exclusiva.id ||
                  sesion.usuario.username !== username || sesion.usuario.rol !== rol) {
                throw new PropiedadDudosa('La sid emitida no pertenece inequívocamente a la fixture.');
              }
              if (ca31) {
                assert.ok(altaPendiente);
                altaPendiente.confirmar(sid);
                altaPendiente = undefined;
              }
              sidsConfirmadas.add(sid);
              return { sid, cookie, sesion };
            },
            ausente(sid) { assert.ok(!almacen.has(sid), 'La sid original sigue activa.'); },
          });
        } catch (error) {
          fallos.push(new FalloAutenticacion('el escenario HTTP', error));
          anotarFalloReservaTp4({ origen: 'consumidor', etapa: http ? 'peticion' : 'apertura',
            categoria: error instanceof assert.AssertionError ? 'asercion'
              : error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'operacion-fallida' });
          // Drenar antes de revocar, salvo que la reserva ya se haya perdido.
          if (error instanceof PropiedadDudosa) fallos.push(error);
        }

        try {
          puerto.cerrarAdmision();
          await confirmarDrenaje(vigencia, puerto.confirmarFinSolicitudes, puerto.confirmarFinTrabajoAsociado);
          drenado = true;
          if (drenajeIncierto) throw new Error('El drenaje individual de CA-31 quedó sin confirmar.');
          verificarPropiedad(false);
          if (fallos.some(error => error instanceof PropiedadDudosa)) retener('propiedad-dudosa', 'limpieza', 'propiedad-dudosa');
        } catch (error) {
          fallos.push(new FalloAutenticacion('el drenaje o la conciliación', error));
          retener(error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'limpieza-pendiente', drenado ? 'limpieza' : 'drenaje',
            error instanceof PropiedadDudosa ? 'propiedad-dudosa' : vigencia.aborted ? 'reserva-perdida' : 'no-confirmado');
        }
        if (drenado && (observados.length !== pasos.length || !observados.every(Boolean))) {
          fallos.push(new Error('La traza HTTP no coincide con las operaciones aprobadas del caso.'));
        }
        if (http) {
          try {
            assert.equal(await http.cerrarListener(), 'confirmado');
            listenerCerrado = true;
          }
          catch (error) {
            fallos.push(new FalloAutenticacion('el cierre del listener', error));
            if (retenida) anotarFalloReservaTp4({ origen: 'consumidor', etapa: 'cierre', categoria: 'no-confirmado' });
            retener('cierre', 'cierre', 'no-confirmado');
          }
        }
        if (!rol && drenado && !retenida) {
          try { await puerto.limpiarDependencias(); }
          catch (error) {
            fallos.push(new FalloAutenticacion('la limpieza de pedidos', error));
            retener('limpieza-pendiente', 'limpieza', 'operacion-fallida');
          }
        }
        pasos.length = 0;
        if (fallos.length) errores.push(new AggregateError(fallos, 'Falló el callback reservado de autenticación.'));
      };
      if (fixture && rol) {
        await fixture(rol, ejecutar, { uuid });
        fixtureTerminada = true;
      }
      else await ejecutar();
    } catch (error) {
      errores.push(new FalloAutenticacion('la fixture o su caso', error));
    } finally {
      pendiente = undefined;
    }
    if (!retenida && perdida.aborted) retener('limpieza-pendiente', 'limpieza', 'reserva-perdida');
    if (!retenida) {
      try { verificarPropiedad(true); sesionesCa31?.comprobarBaja(); }
      catch (error) {
        errores.push(new FalloAutenticacion('la verificación posterior a la fixture', error));
        retener('propiedad-dudosa', 'limpieza', 'propiedad-dudosa');
      }
    }
    if (rol === 'admin' && fixtureTerminada && drenado && listenerCerrado && !retenida) cierresAdmin++;
    if (retenida && !errores.length) errores.push(new Error('El caso dejó la reserva retenida.'));
    if (errores.length) throw new AggregateError(errores, 'Fallaron la autenticación reservada o su cierre.');
  }

  function conBarista(comprobar: (recorrido: Recorrido) => Promise<void>) {
    assert.ok(!ca31, 'La selección de CA-31 solo admite su fixture ADMIN.');
    return conRecorrido('barista', async (_, autenticado) => { assert.ok(autenticado); await comprobar(autenticado); });
  }

  async function pedidosAnonimos() {
    assert.ok(accesos, 'Faltan los accesos reservados para el pedido anónimo.');
    const recursos = new PedidoTp4Reservado(accesos);
    await conRecorrido(undefined, async ({ cliente, origen, esperar }) => {
      const cuerpo = await recursos.preparar();
      const capturar = recursos.intentar();
      const finAlta = esperar({ ruta: '/api/pedidos', cuerpo });
      const alta = await cliente.post('/api/pedidos').redirects(0).set('Origin', origen).send(cuerpo);
      capturar(alta.body);
      await finAlta();
      assert.equal(alta.status, 201);
      const id = await recursos.comprobar('abierto');
      comprobarRespuestaPedido(alta.body, id, cuerpo, 'abierto');
      const ruta = `/api/pedidos/${id}/estado`;
      const cambio = { estado: 'preparando' };
      const finCambio = esperar({ ruta, cuerpo: cambio, metodo: 'PATCH' });
      const respuesta = await cliente.patch(ruta).redirects(0).set('Origin', origen).send(cambio);
      await finCambio();
      assert.equal(respuesta.status, 200);
      comprobarRespuestaPedido(respuesta.body, id, cuerpo, cambio.estado);
      assert.equal(await recursos.comprobar(cambio.estado), id);
    }, () => recursos.limpiar());
  }

  function comprobarRespuestaPedido(body: unknown, id: number, cuerpo: { mesa: string; cliente: string }, estado: string) {
    assert.ok(typeof body === 'object' && body !== null && 'id' in body && body.id === id &&
      'mesa' in body && body.mesa === cuerpo.mesa && 'cliente' in body && body.cliente === cuerpo.cliente &&
      'estado' in body && body.estado === estado && 'total' in body && Number(body.total) === precio,
    'La respuesta REST no coincide con el pedido persistido.');
  }

  function conAdmin(
    probar: (
      prepararPost: (ruta: string, cuerpo: Record<string, unknown>) => Promise<() => Promise<Respuesta>>,
      comprobarContinuidad: () => void,
    ) => Promise<void>,
  ) {
    return conRecorrido('admin', async (_, recorrido) => {
      assert.ok(recorrido);
      const { cliente, origen, esperar } = recorrido;
      const { sid, cookie, sesion } = await loginRest(recorrido);
      const comprobarContinuidad = observarContinuidadAdmin(almacen, sid, sesion);
      const identidad = await yoRest(recorrido, cookie);
      assert.equal(identidad.status, 200);
      comprobarIdentidadRest(identidad.body.usuario, sesion);

      await probar(async (ruta, cuerpo) => {
        comprobarContinuidad();
        const finToken = esperar({ ruta: '/graphql', cuerpo: csrf, cookie });
        const token = await esperarRespuestaObservada(() => tokenCsrf(cliente, cookie, origen, respuesta => {
          assert.ok(!Object.hasOwn(respuesta.headers ?? {}, 'set-cookie'), 'La lectura CSRF emitió una cookie.');
        }), finToken);
        comprobarContinuidad();
        assert.ok(token && token === sesion.csrfToken, 'El token no corresponde a la sesión ADMIN.');
        return async () => {
          comprobarContinuidad();
          const finPost = esperar({ ruta, cookie, cuerpo, csrf: token });
          return esperarRespuestaObservada(() =>
            cliente.post(ruta).redirects(0).set('Origin', origen).set('Cookie', cookie)
              .set('X-CSRF-Token', token).send(cuerpo), finPost);
        };
      }, comprobarContinuidad);
    });
  }

  return {
    confirmarFinAdmin() {
      return (capacidad === 'imagenes-ruta' || capacidad === 'administracion') &&
        cierresAdmin === (ca31 ? 1 : 2) && !pendiente && !retenida && !operaciones.sesion.perdida.aborted &&
        (!dobleConexion || dobleConexion.trabajosPendientes().length === 0);
    },

    async conImagenesCa31(
      cuerpo: Readonly<{ nombre: string; contenidoBase64: string }>,
      comprobar: (intento: Awaited<ReturnType<typeof observarIntentoImagenTp4<Respuesta>>>, token: 'A' | 'B') => Promise<void> | void,
    ) {
      assert.ok(ca31 && !iniciadoCa31, 'Falta la selección exclusiva de CA-31.');
      iniciadoCa31 = true;
      const imagen = { ...cuerpo };
      await conRecorrido('admin', async (_, recorrido) => {
        assert.ok(recorrido);
        const { cliente, origen, usuario, esperar } = recorrido;
        const credenciales = { username: usuario.username, password: usuario.password };
        async function iniciar() {
          assert.ok(recorrido);
          recorrido.iniciarLoginCa31();
          const finLogin = esperar({ ruta: '/api/auth/login', login: true, cuerpo: credenciales });
          const respuesta = await esperarPeticionCa31(
            async () => enviarLoginRest(cliente, usuario.username, usuario.password, undefined, origen),
            finLogin, recorrido.retenerDrenajeCa31);
          const { cookie, sesion } = recorrido.capturarLogin(respuesta);
          assert.equal(respuesta.status, 200);
          comprobarIdentidadRest(respuesta.body.usuario, sesion);
          const finToken = esperar({ ruta: '/graphql', cuerpo: csrf, cookie });
          const token = await esperarPeticionCa31(() => tokenCsrf(cliente, cookie, origen), finToken, recorrido.retenerDrenajeCa31);
          recorrido.comprobarSesionesCa31();
          assert.ok(token && token === sesion.csrfToken, 'El token leído no pertenece a la sesión de CA-31.');
          return { cookie, token };
        }

        const A = await iniciar();
        const B = await iniciar();
        for (const origenToken of ['A', 'B'] as const) {
          recorrido.comprobarSesionesCa31();
          const token = origenToken === 'A' ? A.token : B.token;
          const intento = await observarIntentoImagenTp4(() => {
            const finPost = esperar({ ruta: rutaImagenesTp4, cookie: B.cookie, cuerpo: imagen, csrf: token });
            return esperarPeticionCa31(async () => cliente.post(rutaImagenesTp4).redirects(0).set('Origin', origen)
              .set('Cookie', B.cookie).set('X-CSRF-Token', token).send(imagen), finPost, recorrido.retenerDrenajeCa31);
          });
          recorrido.comprobarSesionesCa31();
          await comprobar(intento, origenToken);
        }
      });
    },

    async pedidosCa72() {
      assert.ok(capacidad === 'crear-pedido' && accesos, 'Falta la selección admitida de creación de pedidos.');
      const recursos = new PedidoTp4Reservado(accesos);
      await conRecorrido('admin', async (canal, recorrido) => {
        assert.ok(recorrido);
        const { cliente, origen, esperar } = canal;
        const cuerpo = await recursos.preparar();
        const { sid, cookie, sesion } = await loginRest(recorrido);
        const comprobarContinuidad = observarContinuidadAdmin(almacen, sid, sesion);
        const identidad = await yoRest(recorrido, cookie);
        assert.equal(identidad.status, 200);
        comprobarIdentidadRest(identidad.body.usuario, sesion);
        esperar({ ruta: '/graphql', cuerpo: csrf, cookie });
        const token = await tokenCsrf(cliente, cookie, origen);
        comprobarContinuidad();
        assert.ok(token && token === sesion.csrfToken, 'El token no corresponde a la sesión ADMIN.');
        const previa = await estadoPedidosTp4(accesos.persistencia);
        const ruta = '/api/pedidos';
        const solicitud = () => cliente.post(ruta).redirects(0).set('Origin', origen).set('Cookie', cookie).send(cuerpo);

        const capturarNegativa = recursos.intentar();
        const finNegativa = esperar({ ruta, cuerpo, cookie });
        const negativa = await solicitud();
        capturarNegativa(negativa.body);
        await finNegativa();
        comprobarContinuidad();
        assert.equal(negativa.status, 403);
        assert.deepEqual(negativa.body, { error: 'Token anti-CSRF inválido o faltante.' });
        assert.ok(isDeepStrictEqual(await estadoPedidosTp4(accesos.persistencia), previa), 'El rechazo CSRF modificó pedidos o ítems.');

        const capturarPositiva = recursos.intentar();
        comprobarContinuidad();
        const finPositiva = esperar({ ruta, cuerpo, cookie, csrf: token });
        const positiva = await solicitud().set('X-CSRF-Token', token);
        capturarPositiva(positiva.body);
        await finPositiva();
        comprobarContinuidad();
        assert.equal(positiva.status, 201);
        const id = await recursos.comprobar('abierto');
        comprobarRespuestaPedido(positiva.body, id, cuerpo, 'abierto');
        const posterior = await estadoPedidosTp4(accesos.persistencia);
        const anteriores = new Set(previa.map(fila => `${fila.tabla}:${fila.id}`));
        const conservadas = posterior.filter(fila => anteriores.has(`${fila.tabla}:${fila.id}`));
        assert.ok(posterior.length === previa.length + 2 && isDeepStrictEqual(conservadas, previa),
          'La escritura debe agregar solo el pedido y su ítem.');
      }, () => recursos.limpiar());
    },

    async sesionCa70() {
      assert.equal(capacidad, 'sesion');
      await conVarianteDiagnosticoTp4('login-rest', () => this.comprobarLoginRestCa70());
      await conVarianteDiagnosticoTp4('sesion-graphql', () => this.comprobarSesionGraphqlCa70());
      await conVarianteDiagnosticoTp4('pedidos-anonimos', pedidosAnonimos);
    },
    abrirCasoHttp(username: string): HttpCasoSeguridad {
      assert.ok(pendiente && pendiente.username === username && !retenida, 'Puerto HTTP ajeno a la fixture inscrita.');
      return pendiente.puerto;
    },

    comprobarLoginRestCa70() {
      return conBarista(async recorrido => {
        const primera = await loginRest(recorrido);
        const segunda = await loginRest(recorrido, primera.cookie);
        assert.ok(primera.sid !== segunda.sid, 'El login repetido debe sustituir la sid.');
        recorrido.ausente(primera.sid);
        const actual = await yoRest(recorrido, segunda.cookie);
        assert.equal(actual.status, 200);
        comprobarIdentidadRest(actual.body.usuario, segunda.sesion);
      });
    },

    comprobarSesionGraphqlCa70() {
      return conBarista(async recorrido => {
        const { usuario, cliente, origen } = recorrido;
        const login = {
          query: 'mutation LoginTp4($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }',
          operationName: 'LoginTp4', variables: { usuario: usuario.username, contrasena: usuario.password },
        };
        recorrido.esperar({ ruta: '/graphql', cuerpo: login, login: true });
        const ingreso = await enviarGraphql(cliente, login, undefined, origen);
        const { sid, cookie } = recorrido.capturarLogin(ingreso);
        const datosIngreso = datosGraphql(ingreso);
        const identidad = identidadGraphql(usuario);
        assert.deepEqual(datosIngreso, { login: identidad });
        recorrido.esperar({ ruta: '/graphql', cuerpo: yo, cookie });
        assert.deepEqual(datosGraphql(await enviarGraphql(cliente, yo, cookie, origen)), { yo: identidad });
        recorrido.esperar({ ruta: '/graphql', cuerpo: logout, cookie });
        const salida = await enviarGraphql(cliente, logout, cookie, origen);
        assert.deepEqual(datosGraphql(salida), { logout: true });
        comprobarVencimiento(salida);
        recorrido.ausente(sid);
        recorrido.esperar({ ruta: '/graphql', cuerpo: yo, cookie });
        assert.deepEqual(datosGraphql(await enviarGraphql(cliente, yo, cookie, origen)), { yo: null });
      });
    },

    async logoutCa71() {
      assert.equal(capacidad, 'sesion');
      await conBarista(async recorrido => {
        const { cliente, origen } = recorrido;
        const { sid, cookie, sesion } = await loginRest(recorrido);
        const actual = await yoRest(recorrido, cookie);
        assert.equal(actual.status, 200);
        comprobarIdentidadRest(actual.body.usuario, sesion);
        const token = sesion.csrfToken;
        const estado = structuredClone(sesion);
        const finLogout = recorrido.esperar({ ruta: '/graphql', cuerpo: csrf, cookie },
          { ruta: '/api/auth/logout', cuerpo: {}, cookie, csrf: token });
        let lecturas = 0;
        const salida = await escribirTp4(cliente, 'post', '/api/auth/logout', {
          modo: 'autenticado', origen, cookie: () => cookie,
          observar(respuesta) {
            if (++lecturas !== 1) return;
            assert.ok(isDeepStrictEqual(datosGraphql(respuesta), { csrfToken: token }) &&
              !Object.hasOwn(respuesta.headers ?? {}, 'set-cookie') && almacen.get(sid) === sesion &&
              isDeepStrictEqual(sesion, estado), 'La consulta CSRF debe conservar el token y la sesión originales.');
          },
        }, {});
        await finLogout();
        assert.equal(salida.status, 200);
        assert.deepEqual(salida.body, { mensaje: 'Sesión cerrada.' });
        comprobarVencimiento(salida);
        recorrido.ausente(sid);
        assert.equal((await yoRest(recorrido, cookie)).status, 401);
        recorrido.esperar({ ruta: '/graphql', cuerpo: csrf, cookie });
        assert.equal(await tokenCsrf(cliente, cookie, origen), null);
      });
    },

    imagenesCa73() {
      assert.ok(!ca31 && capacidad === 'imagenes-ruta');
      return conAdmin(async (prepararPost, comprobarContinuidad) => {
        const fallos: unknown[] = [];
        for (const imagen of imagenesCa73) {
          let intento: Awaited<ReturnType<typeof observarIntentoImagenTp4<Respuesta>>>;
          try {
            intento = await observarIntentoImagenTp4(await prepararPost(rutaImagenesTp4, imagen));
            comprobarContinuidad();
          } catch (error) {
            fallos.push(error);
            break;
          }
          try { comprobarRechazoHtmlTp4(intento.respuesta, intento.evidencia); }
          catch (error) { fallos.push(error); }
        }
        if (fallos.length) throw new AggregateError(fallos, 'Falló el rechazo de una variante HTML.');
      });
    },

    imagenCa74() {
      assert.ok(!ca31 && capacidad === 'imagenes-ruta');
      return conAdmin(async (prepararPost, comprobarContinuidad) => {
        const { respuesta, url, evidencia } = await observarIntentoImagenTp4(await prepararPost(rutaImagenesTp4, imagenCa74));
        comprobarContinuidad();
        comprobarAltaPngTp4(respuesta, url, evidencia);
      });
    },

    conexionTp4(criterio: 'CA-75' | 'CA-76') {
      assert.ok(capacidad === 'administracion' && dobleConexion, 'Falta el doble precargado de conexión TP4.');
      return conAdmin(async (prepararPost, comprobarContinuidad) => {
        dobleConexion.iniciarCalibracion();
        const calibrar = await prepararPost(rutaConexionTp4, calibracionConexionTp4);
        dobleConexion.comprobarCalibracionYReiniciar(await calibrar());
        comprobarContinuidad();
        const rechazar = await prepararPost(rutaConexionTp4, criterio === 'CA-75' ? conexionCa75 : conexionCa76);
        dobleConexion.comprobarRechazo(criterio, await rechazar());
        comprobarContinuidad();
      });
    },
  };
}

export function prepararComposicionCa31(alcance: AlcanceSeguridad, puertos: Puertos, operaciones: Operaciones) {
  const inventario = inventarioSeguridadCa31(alcance.participante.seleccionCalificada);
  assert.ok(inventario && mismoInventarioSeguridad(inventario, alcance.inventario), 'Falta el alcance exclusivo de CA-31.');
  const { abrirCasoHttp, conImagenesCa31, confirmarFinAdmin } = prepararAutenticacionTp4Reservada(alcance, puertos, operaciones);
  return Object.freeze({ abrirCasoHttp, conImagenesCa31, confirmarFinAdmin });
}
