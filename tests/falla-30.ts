import { createServer } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import type supertest from 'supertest';
import type { Rol } from '../src/tipos';
import type { PuertosOperaciones } from '../src/testing/operaciones-reserva';
import { vigenciaHttpReservada } from '../src/testing/vigencia-http-reservada';
import { obtenerAccesoFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
import {
  copiarInventarioAutorizado, mismoInventarioSeguridad,
  type AlcanceSeguridad, type HttpCasoSeguridad, type PuertosAdmisionSeguridad,
} from '../scripts/testing/admision-seguridad';
import { coincideParticipante } from '../scripts/testing/bootstrap-reserva';
import { confirmarDrenaje } from '../scripts/testing/ciclo-http-seguridad';
import { abrirCasoSupertestSeguridad, type CasoTransporteHttp } from '../scripts/testing/transporte-http-seguridad';
import { exigir, FalloCaso, PropiedadDudosa, Recursos, type Accesos } from './falla-30-recursos';

export const bloque = 'Seguridad · Falla 30 en crearPedido';
type Agente = ReturnType<typeof supertest.agent>;
type Http = CasoTransporteHttp<Agente>;
type Respuesta = { estado: number; cuerpo: unknown; texto: string };
type Comprobar = (recursos: Recursos, respuesta: Respuesta) => Promise<void>;
type Motivo = Parameters<PuertosOperaciones['retenerBarrera']>[0];
type ConfirmarFinCasos = NonNullable<PuertosAdmisionSeguridad['confirmarFinCasos']>;

async function cargarAplicacion(vigencia: AbortSignal) {
  vigencia.throwIfAborted();
  const { pool } = await import('../src/db');
  const reserva = obtenerAccesoFixtureUsuario(pool);
  exigir(reserva?.perdida && !reserva.perdida.aborted, 'Falta el proveedor reservado de la aplicación.');
  const activa = AbortSignal.any([vigencia, reserva.perdida]);
  activa.throwIfAborted();
  const { default: app } = await import('../src/app');
  activa.throwIfAborted();
  const { sesiones } = await import('../src/middleware/sesion');
  activa.throwIfAborted();
  const { conUsuarioExclusivo } = await import('./usuario-exclusivo');
  activa.throwIfAborted();
  const { default: request } = await import('supertest');
  activa.throwIfAborted();
  return { app, sesiones, conUsuarioExclusivo, request, activa };
}
type Aplicacion = Awaited<ReturnType<typeof cargarAplicacion>>;

// Los errores externos pueden contener SQL o cabeceras. Conservar las causas en
// memoria privada, fuera de los campos que Node serializa en sus diagnósticos.
class FalloExterno extends FalloCaso {
  readonly #original: unknown;
  constructor(etapa: string, original: unknown) {
    super('Falló ' + etapa + ' de falla 30.');
    this.#original = original;
  }
}

function sanear(error: unknown, etapa: string): Error {
  if (error instanceof FalloCaso) return error;
  if (error instanceof AggregateError) {
    return new AggregateError(error.errors.map(e => sanear(e, etapa)), 'Fallaron varias etapas de falla 30.');
  }
  return new FalloExterno(etapa, error);
}

async function enviar(agente: Agente, sid: string | undefined, query: string, variables: object): Promise<Respuesta> {
  const post = agente.post('/graphql').type('json').accept('application/json').redirects(0);
  if (sid) post.set('Cookie', 'sid=' + sid);
  const respuesta = await post.send({ query, variables });
  return { estado: respuesta.status, cuerpo: respuesta.body, texto: respuesta.text };
}

async function abrirHttp(
  { app, sesiones, request }: Aplicacion, recursos: Recursos, vigencia: AbortSignal,
  limpiar: () => Promise<void>, incierto: () => void,
) {
  const { sid } = recursos;
  return abrirCasoSupertestSeguridad(sid ? { tipo: 'sesion-sintetica', sid } : { tipo: 'anonimo' }, vigencia, {
    almacenSesiones: sesiones,
    crearServidor: createServer,
    crearAgente: destino => request.agent(destino),
    async atender(req, res, registrarTrabajo) {
      // Apollo 4 express4 envía el JSON completo después de executeHTTPGraphQLRequest.
      // En estas selecciones se esperan la transacción y, en CA-29, un único loader.
      // Una desconexión antes de finish no expone la promesa interna de Apollo.
      let perder!: () => void;
      const fin = new Promise<void>((resolve, reject) => {
        let terminado = false;
        perder = () => {
          if (terminado) return;
          terminado = true;
          reject(new FalloCaso('Fin de la operación GraphQL incierto.'));
          incierto();
          res.destroy();
        };
        res.once('finish', () => {
          // El código HTTP se verifica en las aserciones del caso.
          if (String(res.getHeader('content-type')).split(';')[0] !== 'application/json') {
            perder();
            return;
          }
          terminado = true;
          resolve();
        });
        res.once('close', perder);
        res.once('error', perder);
        req.once('aborted', perder);
        req.once('error', perder);
      });
      registrarTrabajo(fin);
      if (req.method !== 'POST' || req.url !== '/graphql' ||
          req.headers.cookie !== (sid ? 'sid=' + sid : undefined)) {
        perder();
      } else {
        try { app(req, res); } catch { perder(); }
      }
      await fin;
    },
  }, limpiar);
}

// E entrega las tres fachadas ya compuestas, dentro de cargarSuite. El registro
// dura lo que dura su observación de Node en el mismo proceso y ciclo compartido.
let actual: SeleccionFalla30 | undefined;

export async function conAccesosFalla30<T>(
  alcance: AlcanceSeguridad, accesos: Accesos, puertos: PuertosOperaciones,
  cargar: (confirmarFinCasos: ConfirmarFinCasos) => Promise<T>,
): Promise<T> {
  const ambito = vigenciaHttpReservada.getStore();
  const { participante, inventario } = alcance;
  const seleccion = participante.seleccionCalificada;
  exigir(!actual && ambito && !ambito.aborted && !puertos.sesion.perdida.aborted &&
    participante.modo === 'test' && process.env.NODE_ENV === 'test' &&
    seleccion?.archivo === 'tests/seguridad-graphql.test.ts' && seleccion.bloque === bloque &&
    seleccion.cambio === 'verificacion-autorizacion-campos' &&
    isDeepStrictEqual(seleccion.capacidades, ['autorizacion']) &&
    isDeepStrictEqual(participante.seleccion, [seleccion.archivo]) &&
    isDeepStrictEqual([...participante.capacidades].sort(), ['escuchar', 'leer', 'preparar']) &&
    copiarInventarioAutorizado(seleccion, inventario), 'Falta el alcance reservado de falla 30.');
  const casos = new SeleccionFalla30(ambito, accesos, puertos);
  actual = casos;
  // El bootstrap consulta este puerto después de salir de conCicloHttpSeguridad.
  // Para entonces la señal local ya expiró. Conservar solo la evidencia del cierre.
  let cerrado = false;
  try {
    const resultados = await cargar(async (solicitud, vigencia) =>
      cerrado && !vigencia.aborted && !puertos.sesion.perdida.aborted &&
      coincideParticipante(participante, solicitud.participante) &&
      mismoInventarioSeguridad(inventario, solicitud.inventario)
        ? 'confirmado' : 'incierto');
    casos.comprobarCierre();
    cerrado = true;
    return resultados;
  } finally {
    actual = undefined;
  }
}

export function seleccionFalla30() {
  exigir(actual && actual.ambito === vigenciaHttpReservada.getStore(), 'Falta el ciclo reservado de falla 30.');
  actual.ambito.throwIfAborted();
  return actual;
}

// Conectar a PuertosAdmisionSeguridad.abrirCasoHttp antes de cargar la suite.
export function abrirCasoHttp(username: string): HttpCasoSeguridad {
  const caso = seleccionFalla30().pendiente;
  exigir(caso && caso.username === username, 'Usuario ajeno al caso de falla 30.');
  return caso.puerto;
}

class SeleccionFalla30 {
  private aplicacion?: Aplicacion;
  private retenida = false;
  private enCurso = false;
  private cierresConfirmados = 0;
  pendiente?: { username: string; puerto: HttpCasoSeguridad };

  constructor(
    readonly ambito: AbortSignal, private readonly accesos: Accesos, private readonly puertos: PuertosOperaciones,
  ) {}

  async preparar() {
    exigir(actual === this && !this.aplicacion && !this.retenida, 'Selección duplicada o revocada.');
    try {
      this.aplicacion = await cargarAplicacion(AbortSignal.any([this.ambito, this.puertos.sesion.perdida]));
    } catch (error) {
      throw sanear(error, 'la carga de la aplicación');
    }
  }

  comprobarCierre() {
    exigir(this.cierresConfirmados === 10 && !this.enCurso && !this.pendiente &&
      !this.retenida && this.aplicacion && !this.aplicacion.activa.aborted,
      'No se confirmó el cierre de los casos de falla 30.');
  }

  async ejecutar(rol: Rol | undefined, query: string, conMesa: boolean, comprobar: Comprobar) {
    const aplicacion = this.aplicacion;
    exigir(actual === this && aplicacion && !this.enCurso && !this.retenida && !aplicacion.activa.aborted &&
      vigenciaHttpReservada.getStore() === this.ambito, 'Caso fuera del ciclo reservado.');
    const { sesiones, conUsuarioExclusivo, activa } = aplicacion;
    const recursos = new Recursos(this.accesos, sesiones, rol, conMesa);
    const errores: Error[] = [];
    const cierres: Error[] = [];
    let vigencia = activa;
    let vinculada = false;
    let cerrada = false;
    let http: Http | undefined;
    let aperturaIntentada = false;
    let limpio = false;
    this.enCurso = true;

    const retener = (motivo: Motivo) => {
      if (this.retenida) return;
      this.retenida = true;
      try { this.puertos.retenerBarrera(motivo); }
      catch (error) { cierres.push(sanear(error, 'la retención')); }
      try { this.puertos.sesion.invalidar('actividad'); }
      catch (error) { cierres.push(sanear(error, 'la revocación')); }
    };
    const incierto = () => {
      cierres.push(new FalloCaso('Trabajo GraphQL sin fin confirmado.'));
      retener('limpieza-pendiente');
    };

    const vigente = () => !this.retenida && !vigencia.aborted;
    const puerto: HttpCasoSeguridad = {
      almacenSesiones: sesiones,
      vincularVigencia(signal) {
        vinculada = true;
        vigencia = AbortSignal.any([activa, signal]);
      },
      cerrarAdmision() {
        cerrada = true;
        http?.cerrarAdmision();
      },
      async confirmarFinSolicitudes() {
        if (!cerrada || !vigente() || (aperturaIntentada && !http)) return 'incierto';
        return http ? http.confirmarFinSolicitudes() : 'confirmado';
      },
      async confirmarFinTrabajoAsociado() {
        if (!cerrada || !vigente() || (aperturaIntentada && !http)) return 'incierto';
        return http ? http.confirmarFinTrabajoAsociado() : 'confirmado';
      },
      async limpiarDependencias() {
        try {
          exigir(cerrada && vigente(), 'Limpieza dependiente sin vigencia o con admisión abierta.');
          await recursos.limpiarDependencias();
          vigencia.throwIfAborted();
          limpio = true;
        } catch (error) {
          retener(error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'limpieza-pendiente');
          throw sanear(error, 'la limpieza dependiente');
        }
      },
    };

    const probar = async (usuario?: { id: number; username: string }) => {
      exigir(!rol || vinculada, 'La fixture no vinculó el puerto HTTP.');
      vigencia.throwIfAborted();
      await recursos.prepararProducto();
      const yo = usuario ? await recursos.iniciarSesion(usuario.id, usuario.username, vigencia) : null;
      vigencia.throwIfAborted();
      aperturaIntentada = true;
      http = await abrirHttp(aplicacion, recursos, vigencia, puerto.limpiarDependencias, incierto);
      exigir(http && !cerrada && http.almacenSesiones === sesiones, 'No se acreditó el transporte del caso.');
      vigencia.throwIfAborted();
      const identidad = await enviar(http.cliente, recursos.sid, 'query IdentidadFalla30 { yo { id usuario rol } }', {});
      exigir(identidad.estado === 200 && isDeepStrictEqual(identidad.cuerpo, { data: { yo } }),
        'Identidad de yo inesperada.');
      vigencia.throwIfAborted();
      const respuesta = await enviar(http.cliente, recursos.sid, query, { input: recursos.iniciarPedido() });
      try {
        await comprobar(recursos, respuesta);
      } catch (error) {
        // Una contradicción observada no se resuelve con una segunda lectura.
        if (error instanceof PropiedadDudosa) retener('propiedad-dudosa');
        throw error;
      }
    };

    try {
      await recursos.observarPrevios();
      activa.throwIfAborted();
      if (rol) {
        this.pendiente = { username: recursos.username, puerto };
        await conUsuarioExclusivo(rol, probar, { uuid: recursos.uuid });
      } else {
        try { await probar(); }
        catch (error) {
          errores.push(sanear(error, 'el caso anónimo'));
          if (error instanceof PropiedadDudosa) retener('propiedad-dudosa');
        }
        puerto.cerrarAdmision();
        await confirmarDrenaje(vigencia, puerto.confirmarFinSolicitudes, puerto.confirmarFinTrabajoAsociado);
        await puerto.limpiarDependencias();
      }
    } catch (error) {
      errores.push(sanear(error, rol ? 'la fixture o su caso' : 'el cierre anónimo'));
      if (!limpio || error instanceof PropiedadDudosa) {
        retener(error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'limpieza-pendiente');
      }
    } finally {
      this.pendiente = undefined;
      puerto.cerrarAdmision();
      if (http) {
        try {
          exigir(await http.cerrarListener() === 'confirmado', 'Cierre de listener incierto.');
        } catch (error) {
          cierres.push(sanear(error, 'el cierre del listener'));
          retener('cierre');
        }
      }
      // La señal de la fixture expira al terminarla. Las lecturas finales
      // pertenecen al ámbito exterior del participante todavía vigente.
      if (!this.retenida && !activa.aborted) {
        try { await recursos.verificarCierre(); }
        catch (error) {
          cierres.push(sanear(error, 'la comprobación final'));
          retener(error instanceof PropiedadDudosa ? 'propiedad-dudosa' : 'limpieza-pendiente');
        }
      }
      if (activa.aborted && !this.retenida) {
        cierres.push(new FalloCaso('Reserva perdida durante el caso.'));
        retener('limpieza-pendiente');
      }
      if (limpio && http && !this.retenida && !cierres.length) this.cierresConfirmados++;
      this.enCurso = false;
    }
    errores.push(...cierres);
    if (errores.length === 1) throw errores[0];
    if (errores.length) throw new AggregateError(errores, 'Falló el escenario de falla 30 o su cierre.');
  }
}
