import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import type { AlcanceSeguridad } from '../scripts/testing/admision-seguridad';
import { confirmarDrenaje } from '../scripts/testing/ciclo-http-seguridad';
import { abrirCasoTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import type { CasoTransporteHttp, PuertosTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import type { PuertosOperaciones } from '../src/testing/operaciones-reserva';
import {
  anotarFalloReservaTp4, conCausaRetencionTp4, conVarianteDiagnosticoTp4, vigenciaHttpReservada,
  type CausaRetencionTp4,
} from '../src/testing/vigencia-http-reservada';
import type { Sesion } from '../src/tipos';
import { datosGraphql, enviarGraphql, escribirTp4, tokenCsrf } from './transporte-csrf-tp4';

type Peticion = { req: IncomingMessage; res: ServerResponse };
type Cliente = ReturnType<typeof import('supertest')>;
type Puertos = Omit<PuertosTransporteHttpSeguridad<Peticion, Cliente>, 'crearCliente'> & {
  readonly almacenSesiones: Map<string, Sesion>;
};
type Operaciones = Pick<PuertosOperaciones, 'sesion' | 'retenerBarrera'>;
type Motivo = Parameters<PuertosOperaciones['retenerBarrera']>[0];
type EstadoSesion = 'vigente' | 'destruida' | 'con espacio' | 'ausente';
type Paso = { readonly cookie?: string } & (
  | { readonly ruta: '/graphql'; readonly cuerpo: Record<string, unknown> }
  | { readonly ruta: '/api/auth/yo' }
);

const bloqueSesion = 'Seguridad · Token CSRF GraphQL reservado';
const bloqueCookies = 'Seguridad · Cookies mal codificadas';
const yo = { query: 'query YoReservado { yo { usuario } }', operationName: 'YoReservado' };
const consultaCsrf = { query: 'query ObtenerCsrfToken { csrfToken }', operationName: 'ObtenerCsrfToken' };

interface Recorrido {
  readonly cliente: Cliente;
  readonly origen: string;
  readonly cookie?: string;
  readonly sesion?: Sesion;
}

class FalloRecorrido extends Error {
  // Mantener la causa original sin serializar cabeceras ni valores de sesión en Node.
  readonly #original: unknown;

  constructor(etapa: string, original: unknown) {
    super(`Falló ${etapa} del recorrido reservado TP4.`);
    this.#original = original;
  }
}

function ambitoActivo(operaciones: Operaciones): AbortSignal {
  const ambito = vigenciaHttpReservada.getStore();
  assert.ok(process.env.NODE_ENV === 'test' && ambito && !ambito.aborted && !operaciones.sesion.perdida.aborted,
    'Falta el ámbito reservado de seguridad.');
  return ambito;
}

function comprobarSeleccion(
  { participante, inventario }: AlcanceSeguridad, archivo: string, bloque: string, capacidad: string,
  criterios: readonly string[],
) {
  const seleccion = participante.seleccionCalificada;
  assert.ok(participante.modo === 'test' && seleccion?.cambio === 'adaptacion-tests-tp4-csrf-graphql' &&
    seleccion.archivo === archivo && seleccion.bloque === bloque &&
    isDeepStrictEqual(seleccion.capacidades, [capacidad]) && participante.capacidades.includes('escuchar') &&
    criterios.every(criterio => inventario.some(caso => caso.tipo === 'caso' && caso.cambio === seleccion.cambio &&
      caso.archivo === archivo && caso.bloque === bloque && caso.capacidad === capacidad && caso.criterio === criterio)),
  'La selección acreditada no corresponde a este registro TP4.');
}

export function fotografiarAlmacen(almacen: ReadonlyMap<string, Sesion>) {
  return new Map([...almacen].map(([id, entrada]) => [id, { entrada, estado: structuredClone(entrada) }] as const));
}

export function comprobarSesionesPrevias(almacen: ReadonlyMap<string, Sesion>, previo: ReturnType<typeof fotografiarAlmacen>) {
  for (const [id, { entrada, estado }] of previo) {
    assert.ok(almacen.get(id) === entrada && isDeepStrictEqual(entrada, estado), 'Cambió una sesión ajena al recorrido.');
  }
}

export function comprobarAlmacen(almacen: ReadonlyMap<string, Sesion>, previo: ReturnType<typeof fotografiarAlmacen>, sid?: string) {
  comprobarSesionesPrevias(almacen, previo);
  for (const id of almacen.keys()) {
    assert.ok(previo.has(id) || id === sid, 'Apareció una sesión sin propiedad acreditada.');
  }
}

export function atenderConSeguimiento(atender: () => Promise<void>, registrarTrabajo: (trabajo: Promise<unknown>) => void) {
  const atencion = Promise.resolve().then(atender);
  registrarTrabajo(atencion);
  return atencion;
}

function conRecorrido(...args: Parameters<typeof ejecutarRecorrido>) {
  return conVarianteDiagnosticoTp4(args[3], () => ejecutarRecorrido(...args));
}

async function ejecutarRecorrido(
  puertos: Puertos, operaciones: Operaciones, bloqueoLocal: AbortController, estado: EstadoSesion,
  planificar: (cookie?: string) => readonly Paso[], comprobar: (recorrido: Recorrido) => Promise<void>,
) {
  const vigencia = AbortSignal.any([ambitoActivo(operaciones), operaciones.sesion.perdida, bloqueoLocal.signal]);
  vigencia.throwIfAborted();
  const almacen = puertos.almacenSesiones;
  const previo = fotografiarAlmacen(almacen);
  const errores: unknown[] = [];
  const { default: request } = await import('supertest');
  vigencia.throwIfAborted();
  const uuid = randomUUID();
  const sid = estado === 'ausente' ? undefined : estado === 'con espacio' ? `tp4 ${uuid}` : uuid;
  const cookie = sid === undefined ? undefined : `sid=${encodeURIComponent(sid)}`;
  const pasos = planificar(cookie);
  const comprobaciones: boolean[] = [];
  let origen: URL | undefined;
  let http: CasoTransporteHttp<Cliente> | undefined;
  let aperturaIntentada = false;
  let propia: Sesion | undefined;
  let identidadPropia: Sesion['usuario'] | undefined;
  let inicial: Sesion | undefined;

  function retener(motivo: Motivo, etapa: CausaRetencionTp4['etapa'], categoria: CausaRetencionTp4['categoria']) {
    bloqueoLocal.abort();
    try { conCausaRetencionTp4({ origen: 'consumidor', etapa, categoria }, () => operaciones.retenerBarrera(motivo)); }
    catch (error) { errores.push(new FalloRecorrido('la retención', error)); }
    try { operaciones.sesion.invalidar('actividad'); }
    catch (error) { errores.push(new FalloRecorrido('la revocación', error)); }
  }

  // Registrar la obligación antes de tocar el mapa. Solo se llama tras el drenaje.
  async function limpiarDependencias() {
    vigencia.throwIfAborted();
    comprobarAlmacen(almacen, previo, propia && estado !== 'destruida' ? sid : undefined);
    if (sid !== undefined && propia && almacen.has(sid)) {
      assert.ok(almacen.get(sid) === propia && isDeepStrictEqual(propia.usuario, identidadPropia),
        'La sesión candidata perdió su evidencia de propiedad.');
      assert.ok(almacen.delete(sid), 'No se retiró la sesión propia.');
    }
    comprobarAlmacen(almacen, previo);
  }

  try {
    if (sid !== undefined) {
      const id = -randomInt(1, 2_147_483_648);
      const username = `tp4_${uuid}`;
      assert.ok(!almacen.has(sid) && ![...almacen.values()].some(({ usuario }) =>
        usuario.id === id || usuario.username === username), 'Colisión de identidad sintética.');
      const creadaEn = Date.now();
      propia = {
        usuario: { id, username, rol: 'barista', nombre: null },
        csrfToken: randomUUID(), creadaEn, expiraEn: creadaEn + 60_000,
      };
      identidadPropia = { ...propia.usuario };
      almacen.set(sid, propia);
      if (estado === 'destruida') {
        assert.ok(almacen.get(sid) === propia && almacen.delete(sid) && !almacen.has(sid),
          'No se acreditó la destrucción previa de la sesión propia.');
      }
    }

    inicial = propia && structuredClone(propia);
    aperturaIntentada = true;
    http = await abrirCasoTransporteHttpSeguridad<Peticion, Cliente>(
      sid !== undefined && estado !== 'destruida' ? { tipo: 'sesion-sintetica', sid } : { tipo: 'anonimo' },
      vigencia, {
        almacenSesiones: almacen,
        escuchar: (direccion, atender) => puertos.escuchar(direccion, atender),
        crearCliente(destino) {
          origen = destino;
          return request(destino.origin);
        },
        async atender(peticion, registrarTrabajo) {
          const indice = comprobaciones.length;
          comprobaciones.push(false);
          const paso = pasos[indice];
          const { req } = peticion;
          assert.ok(paso && origen && req.url === paso.ruta &&
            req.method === (paso.ruta === '/graphql' ? 'POST' : 'GET') &&
            req.headers.host === origen.host && req.headers.origin === origen.origin &&
            req.headers.cookie === paso.cookie && req.headers['x-csrf-token'] === undefined,
          'Se observó una solicitud ajena al plan HTTP del caso.');
          if (paso.ruta === '/graphql') {
            assert.equal(req.headers['content-type']?.split(';')[0], 'application/json');
          }
          try {
            await atenderConSeguimiento(() => puertos.atender(peticion, registrarTrabajo), registrarTrabajo);
          } catch (error) {
            errores.push(new FalloRecorrido('el handler delegado', error));
            throw error;
          }
          // Express deja el JSON analizado en req.body. Leerlo al finalizar no consume el stream.
          comprobaciones[indice] = paso.ruta !== '/graphql' ||
            ('body' in req && isDeepStrictEqual(req.body, paso.cuerpo));
        },
      }, limpiarDependencias,
    );
    assert.ok(http && origen && http.almacenSesiones === almacen, 'Falta el transporte del mapa efectivo.');
    await comprobar({ cliente: http.cliente, origen: origen.origin, cookie, sesion: inicial });
  } catch (error) {
    errores.push(new FalloRecorrido('el caso HTTP', error));
    if (http) anotarFalloReservaTp4({ origen: 'consumidor', etapa: 'peticion',
      categoria: error instanceof assert.AssertionError ? 'asercion' : 'operacion-fallida' });
  }

  if (http) {
    const caso = http;
    let drenado = false;
    try {
      caso.cerrarAdmision();
      await confirmarDrenaje(vigencia, () => caso.confirmarFinSolicitudes(), () => caso.confirmarFinTrabajoAsociado());
      drenado = true;
    } catch (error) {
      errores.push(new FalloRecorrido('el drenaje', error));
      retener('limpieza-pendiente', 'drenaje', vigencia.aborted ? 'reserva-perdida' : 'no-confirmado');
    }
    if (drenado) {
      try {
        assert.ok(comprobaciones.length === pasos.length && comprobaciones.every(Boolean),
          'La traza HTTP no coincide con las solicitudes esperadas.');
        const esperada = estado === 'destruida' ? undefined : propia;
        if (sid !== undefined) {
          const observada = almacen.get(sid);
          assert.ok(observada === esperada && (!esperada || isDeepStrictEqual(observada, inicial)),
            'El recorrido alteró o sustituyó la sesión esperada.');
        }
      } catch (error) {
        errores.push(new FalloRecorrido('la observación de solicitudes', error));
      }
      try { await http.limpiarDependencias(); }
      catch (error) {
        errores.push(new FalloRecorrido('la limpieza', error));
        retener(vigencia.aborted ? 'limpieza-pendiente' : 'propiedad-dudosa', 'limpieza',
          vigencia.aborted ? 'reserva-perdida' : 'propiedad-dudosa');
      }
    }
    try { assert.equal(await http.cerrarListener(), 'confirmado'); }
    catch (error) {
      errores.push(new FalloRecorrido('el cierre del listener', error));
      retener('cierre', 'cierre', 'no-confirmado');
    }
  } else if (aperturaIntentada || (sid !== undefined && propia && almacen.has(sid))) {
    retener('limpieza-pendiente', 'apertura', vigencia.aborted ? 'reserva-perdida' : 'no-confirmado');
  }

  if (errores.length) throw new AggregateError(errores, 'El recorrido reservado TP4 quedó incompleto.');
}

function pasoToken(cookie?: string): Paso {
  return { ruta: '/graphql', cuerpo: consultaCsrf, cookie };
}

function pasosCookies(cookie?: string): Paso[] {
  return [{ ruta: '/graphql', cuerpo: yo, cookie }, pasoToken(cookie), { ruta: '/api/auth/yo', cookie }];
}

async function yoRest({ cliente, origen }: Recorrido, cookie: string) {
  return cliente.get('/api/auth/yo').redirects(0).set('Origin', origen).set('Cookie', cookie);
}

function comprobarIdentidadRest(respuesta: Awaited<ReturnType<typeof yoRest>>, sesion: Sesion) {
  assert.equal(respuesta.status, 200);
  assert.ok(isDeepStrictEqual(respuesta.body.usuario, sesion.usuario), 'REST no conservó la identidad sintética.');
}

export function prepararSesionTp4Reservada(alcance: AlcanceSeguridad, puertos: Puertos, operaciones: Operaciones) {
  ambitoActivo(operaciones);
  comprobarSeleccion(alcance, 'tests/seguridad.test.ts', bloqueSesion, 'sesion', ['CA-66', 'CA-67', 'CA-70', 'CA-71']);
  const bloqueoLocal = new AbortController();
  return {
    async lecturaCa66() {
      await conRecorrido(puertos, operaciones, bloqueoLocal, 'vigente', cookie => [pasoToken(cookie)], async recorrido => {
        const { cliente, origen, cookie, sesion } = recorrido;
        assert.ok(cookie && sesion);
        const token = await tokenCsrf(cliente, cookie, origen, respuesta => {
          assert.ok(!Object.hasOwn(respuesta.headers ?? {}, 'set-cookie'), 'La consulta emitió una cookie.');
        });
        assert.ok(token === sesion.csrfToken, 'La consulta devolvió un token ajeno a la sesión.');
      });
    },

    async ausenciaCa67() {
      const fallos: unknown[] = [];
      for (const estado of ['ausente', 'destruida'] as const) {
        try {
          await conRecorrido(puertos, operaciones, bloqueoLocal, estado, cookie => [pasoToken(cookie)], async ({ cliente, origen, cookie }) => {
            let respuestaNula = false;
            await assert.rejects(escribirTp4(cliente, 'post', '/api/pedidos', {
              modo: 'autenticado', cookie: () => cookie, origen,
              observar(respuesta) {
                respuestaNula = isDeepStrictEqual(datosGraphql(respuesta), { csrfToken: null });
              },
            }, {}), { message: 'La escritura requiere la misma sesión y un token anti-CSRF válido.' });
            assert.ok(respuestaNula, 'La consulta debe devolver un token explícitamente nulo.');
          });
        } catch (error) {
          fallos.push(error);
          if (bloqueoLocal.signal.aborted || operaciones.sesion.perdida.aborted || vigenciaHttpReservada.getStore()?.aborted) break;
        }
      }
      if (fallos.length) throw new AggregateError(fallos, 'Falló una variante sin sesión válida.');
    },
  };
}

export function prepararCookiesTp4Reservadas(alcance: AlcanceSeguridad, puertos: Puertos, operaciones: Operaciones) {
  ambitoActivo(operaciones);
  comprobarSeleccion(alcance, 'tests/seguridad-sesion-cookies.test.ts', bloqueCookies, 'sesion-cookies', ['CA-1', 'CA-2', 'CA-3']);
  const bloqueoLocal = new AbortController();
  return {
    async cookieAjenaCa1() {
      await conRecorrido(puertos, operaciones, bloqueoLocal, 'vigente', cookie => [
        ...pasosCookies(`x=%; ${cookie}`), ...pasosCookies(`${cookie}; x=%`),
      ], async recorrido => {
        const { cliente, origen, cookie, sesion } = recorrido;
        assert.ok(cookie && sesion);
        for (const cabecera of [`x=%; ${cookie}`, `${cookie}; x=%`]) {
          const datos = datosGraphql(await enviarGraphql(cliente, yo, cabecera, origen));
          assert.deepEqual(datos.yo, { usuario: sesion.usuario.username });
          assert.ok(await tokenCsrf(cliente, cabecera, origen) === sesion.csrfToken, 'Token distinto del almacenado.');
          comprobarIdentidadRest(await yoRest(recorrido, cabecera), sesion);
        }
      });
    },

    async sidInvalidaCa2() {
      const cookie = 'sid=%';
      await conRecorrido(puertos, operaciones, bloqueoLocal, 'ausente', () => pasosCookies(cookie), async recorrido => {
        const { cliente, origen } = recorrido;
        const datos = datosGraphql(await enviarGraphql(cliente, yo, cookie, origen));
        assert.ok(Object.hasOwn(datos, 'yo') && datos.yo === null, 'GraphQL debe devolver yo explícitamente nulo.');
        assert.equal(await tokenCsrf(cliente, cookie, origen), null);
        assert.equal((await yoRest(recorrido, cookie)).status, 401);
      });
    },

    async sidCodificadaCa3() {
      await conRecorrido(puertos, operaciones, bloqueoLocal, 'con espacio', cookie => [{ ruta: '/api/auth/yo', cookie }], async recorrido => {
        const { cookie, sesion } = recorrido;
        assert.ok(cookie && cookie.includes('%20') && sesion, 'La sid debe llevar el espacio codificado.');
        comprobarIdentidadRest(await yoRest(recorrido, cookie), sesion);
      });
    },
  };
}
