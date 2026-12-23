import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import type { AlcanceSeguridad, HttpCasoSeguridad } from '../scripts/testing/admision-seguridad';
import { confirmarDrenaje } from '../scripts/testing/ciclo-http-seguridad';
import { abrirCasoTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import type { CasoTransporteHttp, PuertosTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import type { PuertosOperaciones } from '../src/testing/operaciones-reserva';
import { vigenciaHttpReservada } from '../src/testing/vigencia-http-reservada';
import type { Sesion } from '../src/tipos';
import { datosGraphql, enviarGraphql, enviarLoginRest, escribirTp4, tokenCsrf } from './transporte-csrf-tp4';

type Cliente = ReturnType<typeof import('supertest')>;
type Respuesta = Awaited<ReturnType<Cliente['post']>>;
type Peticion = { req: IncomingMessage; res: ServerResponse };
type Puertos = Omit<PuertosTransporteHttpSeguridad<Peticion, Cliente>, 'crearCliente'>;
type Operaciones = Pick<PuertosOperaciones, 'sesion' | 'retenerBarrera'>;
type Motivo = Parameters<PuertosOperaciones['retenerBarrera']>[0];
type Fixture = typeof import('./usuario-exclusivo').conUsuarioExclusivo;
type Usuario = Parameters<Parameters<Fixture>[1]>[0];

interface Paso {
  ruta: '/api/auth/login' | '/api/auth/logout' | '/api/auth/yo' | '/graphql';
  cookie?: string;
  cuerpo?: Record<string, unknown>;
  csrf?: string;
  login?: true;
}

interface Recorrido {
  readonly usuario: Usuario;
  readonly cliente: Cliente;
  readonly origen: string;
  esperar(...esperados: Paso[]): void;
  capturarLogin(respuesta: Respuesta): { sid: string; cookie: string; sesion: Sesion };
  ausente(sid: string): void;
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

export function prepararAutenticacionTp4Reservada(alcance: AlcanceSeguridad, puertos: Puertos, operaciones: Operaciones) {
  const { participante, inventario } = alcance;
  const seleccion = participante.seleccionCalificada;
  assert.ok(seleccion?.cambio === 'adaptacion-tests-tp4-csrf-graphql' && seleccion.archivo === 'tests/seguridad.test.ts' &&
    seleccion.bloque === 'Seguridad · Token CSRF GraphQL reservado' && isDeepStrictEqual(seleccion.capacidades, ['sesion']) &&
    ['preparar', 'leer', 'escuchar'].every(capacidad => participante.capacidades.some(autorizada => autorizada === capacidad)) &&
    ['CA-70', 'CA-71'].every(criterio => inventario.some(caso => caso.criterio === criterio && caso.tipo === 'caso' &&
      caso.capacidad === 'sesion' && caso.archivo === seleccion.archivo && caso.bloque === seleccion.bloque &&
      caso.cambio === seleccion.cambio)), 'Falta la selección reservada de autenticación TP4.');
  const almacen = puertos.almacenSesiones;
  let pendiente: { username: string; puerto: HttpCasoSeguridad } | undefined;
  let retenida = false;

  async function conBarista(comprobar: (recorrido: Recorrido) => Promise<void>) {
    const ambito = vigenciaHttpReservada.getStore();
    assert.ok(process.env.NODE_ENV === 'test' && ambito && !ambito.aborted && !pendiente && !retenida,
      'Falta el ámbito reservado de autenticación TP4.');
    const activa = AbortSignal.any([ambito, operaciones.sesion.perdida]);
    activa.throwIfAborted();
    const { pool } = await import('../src/db');
    const { obtenerAccesoFixtureUsuario } = await import('../src/testing/proveedor-conexiones-reservadas');
    const acceso = obtenerAccesoFixtureUsuario(pool);
    assert.ok(acceso?.perdida && !acceso.perdida.aborted, 'Falta el proveedor reservado de la fixture.');
    const { sesiones } = await import('../src/middleware/sesion');
    assert.ok(sesiones === almacen, 'La fixture requiere el mapa efectivo de la aplicación.');
    const { conUsuarioExclusivo } = await import('./usuario-exclusivo');
    const { default: request } = await import('supertest');
    activa.throwIfAborted();

    const uuid = randomUUID();
    const username = 'fx_' + uuid;
    const previo = new Map([...almacen].map(([sid, entrada]) => [sid, {
      entrada, identidad: { ...entrada.usuario },
    }] as const));
    const errores: unknown[] = [];
    const pasos: Paso[] = [];
    const observados: boolean[] = [];
    const sidsConfirmadas = new Set<string>();
    let intentos = 0;
    let vinculada = false;
    let admisionCerrada = false;
    let aperturaIntentada = false;
    let drenado = false;
    let origen: URL | undefined;
    let http: CasoTransporteHttp<Cliente> | undefined;
    let usuario: Usuario | undefined;
    let vigencia = AbortSignal.any([activa, acceso.perdida]);

    function retener(motivo: Motivo) {
      if (retenida) return;
      retenida = true;
      try { operaciones.retenerBarrera(motivo); }
      catch (error) { errores.push(new FalloAutenticacion('la retención', error)); }
      try { operaciones.sesion.invalidar('actividad'); }
      catch (error) { errores.push(new FalloAutenticacion('la revocación', error)); }
    }

    function verificarPropiedad(trasLaBaja: boolean) {
      for (const [sid, { entrada, identidad }] of previo) {
        if (almacen.get(sid) !== entrada || !isDeepStrictEqual(entrada.usuario, identidad)) {
          throw new PropiedadDudosa('Cambió la propiedad de una sesión ajena.');
        }
      }
      const nuevas = [...almacen].filter(([sid]) => !previo.has(sid));
      if (trasLaBaja) {
        if (nuevas.length) throw new PropiedadDudosa('Quedaron sesiones después de la baja.');
        return;
      }
      // Una respuesta perdida solo se concilia tras el drenaje, con un login admitido
      // y una única entrada nueva que coincide con el id y el username de la fixture.
      if (nuevas.length > 1 || nuevas.some(([, { usuario: identidad }]) =>
        !usuario || identidad.id !== usuario.id || identidad.username !== usuario.username || identidad.rol !== 'barista') ||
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
        verificarPropiedad(false);
        // La fixture retira las sesiones y el usuario tras completar este puerto.
      },
    };

    pendiente = { username, puerto };
    try {
      await conUsuarioExclusivo('barista', async exclusiva => {
        usuario = exclusiva;
        const fallos: unknown[] = [];
        try {
          assert.ok(vinculada && exclusiva.username === username, 'La fixture no vinculó el caso HTTP esperado.');
          if ([...previo.values()].some(({ identidad }) => identidad.id === exclusiva.id || identidad.username === username)) {
            throw new PropiedadDudosa('La identidad de la fixture ya aparecía en el almacén.');
          }
          vigencia.throwIfAborted();
          aperturaIntentada = true;
          http = await abrirCasoTransporteHttpSeguridad<Peticion, Cliente>({ tipo: 'usuario-exclusivo', username }, vigencia, {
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
              assert.ok(paso && origen && req.url === paso.ruta && req.method === (paso.cuerpo ? 'POST' : 'GET') &&
                req.headers.host === origen.host && req.headers.origin === origen.origin && req.headers.cookie === paso.cookie &&
                req.headers['x-csrf-token'] === paso.csrf && cabecerasCsrf.length === (paso.csrf === undefined ? 0 : 1),
              'Se observó una solicitud distinta del plan de autenticación.');
              if (paso.cuerpo) assert.equal(req.headers['content-type']?.split(';')[0], 'application/json');
              if (paso.login) intentos++;
              const atencion = Promise.resolve().then(() => puertos.atender(peticion, registrarTrabajo));
              // Un fallo del handler delegado también debe dejar incierto el drenaje.
              registrarTrabajo(atencion);
              await atencion;
              observados[indice] = !paso.cuerpo || ('body' in req && isDeepStrictEqual(req.body, paso.cuerpo));
              // Nunca conservar el cuerpo de un login más allá de su observación.
              if (paso.login) pasos[indice] = { ruta: paso.ruta, login: true };
            },
          }, puerto.limpiarDependencias);
          assert.ok(http && origen && http.almacenSesiones === almacen, 'Falta el cliente de la sesión efectiva.');
          await comprobar({
            usuario: exclusiva, cliente: http.cliente, origen: origen.origin,
            esperar(...esperados) { vigencia.throwIfAborted(); pasos.push(...esperados); },
            capturarLogin(respuesta) {
              const { cookie, vencida } = cookieSid(respuesta);
              assert.ok(!vencida && /^sid=[^;\s]+$/.test(cookie), 'El login debe emitir una sid vigente.');
              const sid = decodeURIComponent(cookie.slice(4));
              const sesion = almacen.get(sid);
              if (previo.has(sid) || !sesion || sesion.usuario.id !== exclusiva.id ||
                  sesion.usuario.username !== username || sesion.usuario.rol !== 'barista') {
                throw new PropiedadDudosa('La sid emitida no pertenece inequívocamente a la fixture.');
              }
              sidsConfirmadas.add(sid);
              return { sid, cookie, sesion };
            },
            ausente(sid) { assert.ok(!almacen.has(sid), 'La sid original sigue activa.'); },
          });
        } catch (error) {
          fallos.push(new FalloAutenticacion('el escenario HTTP', error));
          // Drenar antes de revocar, salvo que la reserva ya se haya perdido.
          if (error instanceof PropiedadDudosa) fallos.push(error);
        }

        try {
          puerto.cerrarAdmision();
          await confirmarDrenaje(vigencia, puerto.confirmarFinSolicitudes, puerto.confirmarFinTrabajoAsociado);
          drenado = true;
          verificarPropiedad(false);
          if (fallos.some(error => error instanceof PropiedadDudosa)) retener('propiedad-dudosa');
        } catch (error) {
          fallos.push(new FalloAutenticacion('el drenaje o la conciliación', error));
          retener(error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'limpieza-pendiente');
        }
        if (drenado && (observados.length !== pasos.length || !observados.every(Boolean))) {
          fallos.push(new Error('La traza HTTP no coincide con las operaciones aprobadas del caso.'));
        }
        if (http) {
          try { assert.equal(await http.cerrarListener(), 'confirmado'); }
          catch (error) {
            fallos.push(new FalloAutenticacion('el cierre del listener', error));
            retener('cierre');
          }
        }
        pasos.length = 0;
        if (fallos.length) throw new AggregateError(fallos, 'Falló el callback reservado de autenticación.');
      }, { uuid });
    } catch (error) {
      errores.push(new FalloAutenticacion('la fixture o su caso', error));
    } finally {
      pendiente = undefined;
    }
    if (!retenida && (activa.aborted || acceso.perdida.aborted)) retener('limpieza-pendiente');
    if (!retenida) {
      try { verificarPropiedad(true); }
      catch (error) {
        errores.push(new FalloAutenticacion('la verificación posterior a la fixture', error));
        retener('propiedad-dudosa');
      }
    }
    if (retenida && !errores.length) errores.push(new Error('El caso dejó la reserva retenida.'));
    if (errores.length) throw new AggregateError(errores, 'Fallaron la autenticación reservada o su cierre.');
  }

  return {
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

    registrarLogoutCa71() {
      const ambito = vigenciaHttpReservada.getStore();
      assert.ok(ambito && !ambito.aborted && !operaciones.sesion.perdida.aborted,
        'El registro de logout requiere el ámbito admitido.');
      return test('CA-71: el logout invalida la sesión en el servidor', async () => {
        await conBarista(async recorrido => {
          const { cliente, origen } = recorrido;
          const { sid, cookie, sesion } = await loginRest(recorrido);
          const actual = await yoRest(recorrido, cookie);
          assert.equal(actual.status, 200);
          comprobarIdentidadRest(actual.body.usuario, sesion);
          const token = sesion.csrfToken;
          const estado = structuredClone(sesion);
          recorrido.esperar({ ruta: '/graphql', cuerpo: csrf, cookie },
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
          assert.equal(salida.status, 200);
          assert.deepEqual(salida.body, { mensaje: 'Sesión cerrada.' });
          comprobarVencimiento(salida);
          recorrido.ausente(sid);
          assert.equal((await yoRest(recorrido, cookie)).status, 401);
          recorrido.esperar({ ruta: '/graphql', cuerpo: csrf, cookie });
          assert.equal(await tokenCsrf(cliente, cookie, origen), null);
        });
      });
    },
  };
}
