import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import { vigenciaHttpReservada } from '../../src/testing/vigencia-http-reservada';
import type { Sesion } from '../../src/tipos';
import type { conUsuarioExclusivo } from '../../tests/usuario-exclusivo';
import { inventarioRecorridoSeguridadE, type HttpCasoSeguridad } from './admision-seguridad';
import { arrancarParticipante } from './bootstrap-reserva';
import type { EntradaParticipante, CanalParticipante, SalidaBootstrap, SolicitudParticipante } from './bootstrap-reserva';
import { confirmarDrenaje } from './ciclo-http-seguridad';
import { credencialesGraphqlTp4, observarHttpTp4 } from './http-seguridad-tp4';
import { cargarPrototipoApolloTp4 } from './participante-seguridad-tp4';
import { conTransportePostgresReservado } from './transporte-postgres-reservado';
import { abrirCasoSupertestSeguridad, type CasoTransporteHttp } from './transporte-http-seguridad';

interface ClienteRecorridoE {
  post(ruta: string): { send(datos: ReturnType<typeof credencialesGraphqlTp4>): PromiseLike<unknown> };
}

export interface PuertosRecorridoSeguridadE {
  readonly canal: CanalParticipante;
  instalarProveedor(participante: SolicitudParticipante): Promise<void>;
  cargarAplicacion(): Promise<{
    readonly almacenSesiones: ReadonlyMap<string, Sesion>;
    abrirCasoHttp(
      username: string, vigencia: AbortSignal, cuerpo: ReturnType<typeof credencialesGraphqlTp4>,
    ): Promise<CasoTransporteHttp<ClienteRecorridoE>>;
  }>;
  conUsuarioExclusivo: typeof conUsuarioExclusivo;
}

export async function ejecutarRecorridoSeguridadE(
  entrada: EntradaParticipante, puertos: PuertosRecorridoSeguridadE,
): Promise<SalidaBootstrap> {
  const inventario = inventarioRecorridoSeguridadE(entrada.solicitud.seleccionCalificada);
  if (!inventario) return { codigoSalida: 1 };
  const uuid = randomUUID();
  const username = 'fx_' + uuid;
  const vigencia = puertos.canal.desconexion;
  const modulos = [inventario[0].archivo];
  let aplicacion: Awaited<ReturnType<PuertosRecorridoSeguridadE['cargarAplicacion']>> | undefined;
  let http: CasoTransporteHttp<ClienteRecorridoE> | undefined;
  let frontera: HttpCasoSeguridad | undefined;
  let vigenciaCaso = vigencia;
  let admisionCerrada = false;
  let cierreListener: ReturnType<CasoTransporteHttp<ClienteRecorridoE>['cerrarListener']> | undefined;
  const cerrarListener = () => cierreListener ??= http?.cerrarListener();
  try {
    return await arrancarParticipante(entrada, {
      canal: puertos.canal,
      instalarGuarda: participante => puertos.instalarProveedor(participante),
      admisionSeguridad: {
        inventario, modulosAutorizados: modulos,
        async acreditarGrafo(alcance) { return { alcance, modulos, actividadNoReservada: [] }; },
        async escucharPrivado() {
          aplicacion = await puertos.cargarAplicacion();
          vigencia.throwIfAborted();
          let solicitudes: ReturnType<HttpCasoSeguridad['confirmarFinSolicitudes']> | undefined;
          let trabajo: ReturnType<HttpCasoSeguridad['confirmarFinTrabajoAsociado']> | undefined;
          // La fixture identifica el caso antes del alta. El listener se abre desde su callback, con el alta confirmada.
          frontera = {
            almacenSesiones: aplicacion.almacenSesiones,
            vincularVigencia(ambito) { vigenciaCaso = ambito; },
            cerrarAdmision() {
              if (admisionCerrada) return;
              http?.cerrarAdmision();
              admisionCerrada = true;
            },
            confirmarFinSolicitudes: async () => solicitudes ??= http?.confirmarFinSolicitudes() ?? Promise.resolve('confirmado'),
            confirmarFinTrabajoAsociado: async () => trabajo ??= http?.confirmarFinTrabajoAsociado() ?? Promise.resolve('confirmado'),
            async limpiarDependencias() {},
          };
        },
        abrirCasoHttp(propietario) {
          if (propietario !== username || !frontera) throw new Error('Caso HTTP ajeno al recorrido de E.');
          return frontera;
        },
        async confirmarFinCasos() { return await cerrarListener() === 'confirmado' ? 'confirmado' : 'incierto'; },
      },
      async cargarSuite() {
        const app = aplicacion;
        const caso = frontera;
        if (!app || !caso) throw new Error('Falta el transporte privado del recorrido de E.');
        const sesionesPrevias = new Map(caso.almacenSesiones);
        let idPropio: number | undefined;
        await puertos.conUsuarioExclusivo('cliente', async usuario => {
          if (usuario.username !== username) throw new Error('No se acreditó el usuario del recorrido de E.');
          idPropio = usuario.id;
          vigenciaCaso.throwIfAborted();
          const cuerpo = credencialesGraphqlTp4(username, usuario.password);
          http = await app.abrirCasoHttp(username, vigenciaCaso, cuerpo);
          if (http.almacenSesiones !== caso.almacenSesiones || admisionCerrada || vigenciaCaso.aborted) {
            throw new Error('No se acreditó el listener o el almacén de sesiones de E.');
          }
          try {
            await http.cliente.post('/graphql').send(cuerpo);
          } catch {
            // La propiedad se comprueba en el almacén efectivo después de acreditar el drenaje.
          }
          caso.cerrarAdmision();
          await confirmarDrenaje(vigenciaHttpReservada.getStore() ?? vigencia,
            caso.confirmarFinSolicitudes, caso.confirmarFinTrabajoAsociado);
          const creadas = [...caso.almacenSesiones].filter(([sid, sesion]) =>
            !sesionesPrevias.has(sid) && sesion.usuario.id === usuario.id && sesion.usuario.username === username);
          if (creadas.length !== 1) throw new Error('No se acreditó la sesión propia del recorrido de E.');
        }, { uuid });
        if (idPropio === undefined ||
            [...caso.almacenSesiones.values()].some(({ usuario }) => usuario.id === idPropio || usuario.username === username) ||
            [...sesionesPrevias].some(([sid, sesion]) => caso.almacenSesiones.get(sid) !== sesion)) {
          throw new Error('No se acreditó la limpieza individual del recorrido de E.');
        }
        return [{ caso: inventario[0], resultado: 'aprobado' }];
      },
    });
  } finally {
    await cerrarListener();
  }
}

export async function ejecutarRecorridoSeguridadEPostgres(
  entrada: EntradaParticipante, canal: CanalParticipante, inventario: InventarioDocker,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir' | 'contexto'> & {
    contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
  },
): Promise<SalidaBootstrap> {
  const password = entrada.entorno.DB_PASSWORD;
  if (!password) return { codigoSalida: 1 };
  let salida: SalidaBootstrap = { codigoSalida: 1 };
  await conTransportePostgresReservado(inventario, password, {
    ...instalacion, contexto: { ...instalacion.contexto, capacidades: ['preparacion', 'peticion', 'limpieza'] },
  }, async base => {
    let pool: (typeof import('../../src/db'))['pool'] | undefined;
    let restaurarApollo: (() => boolean) | undefined;
    const observador = observarHttpTp4('recorrido-e', canal.desconexion,
      () => instalacion.puertos.retenerBarrera('limpieza-pendiente'));
    try {
      salida = await ejecutarRecorridoSeguridadE(entrada, {
        canal,
        async instalarProveedor() {
          const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
          instalarProveedorReservado({
            ...base, proposito: 'peticion',
            acreditarParticipante: async contexto =>
              (!observador.enPeticion() || observador.permitePeticionSql()) && await base.acreditarParticipante(contexto),
            puertos: { ...base.puertos, sesion: {
              ...base.puertos.sesion,
              comprobar: solicitud => solicitud.proposito === 'peticion' && !observador.permitePeticionSql()
                ? Promise.resolve('denegado') : base.puertos.sesion.comprobar(solicitud),
            } },
          });
        },
        async conUsuarioExclusivo(...args) {
          const fixture = await import('../../tests/usuario-exclusivo');
          return fixture.conUsuarioExclusivo(...args);
        },
        async cargarAplicacion() {
          const { default: supertest } = await import('supertest');
          restaurarApollo = observador.observarApollo(await cargarPrototipoApolloTp4());
          pool = (await import('../../src/db')).pool;
          const { default: app } = await import('../../src/app');
          const { sesiones } = await import('../../src/middleware/sesion');
          return {
            almacenSesiones: sesiones,
            async abrirCasoHttp(username, vigencia, cuerpo) {
              const caso = await abrirCasoSupertestSeguridad({ tipo: 'usuario-exclusivo', username }, vigencia, {
                almacenSesiones: sesiones, crearServidor: createServer, crearAgente: destino => supertest.agent(destino),
                async atender(req, res, registrarTrabajo) {
                  if (req.method !== 'POST' || req.url !== '/graphql' ||
                      req.headers['content-type']?.split(';')[0] !== 'application/json' || req.headers.cookie !== undefined) {
                    instalacion.puertos.retenerBarrera('limpieza-pendiente');
                    throw new Error('Petición ajena al recorrido de E.');
                  }
                  await observador.atender({ req, res }, app, registrarTrabajo, cuerpo);
                },
              }, async () => {});
              if (!caso) throw new Error('No se acreditó el listener de E.');
              return caso;
            },
          };
        },
      });
    } finally {
      try { await pool?.end(); }
      catch (error) { instalacion.puertos.retenerBarrera('cierre'); throw error; }
      finally {
        if (restaurarApollo?.() === false) {
          instalacion.puertos.retenerBarrera('cierre');
          throw new Error('No se confirmó el cierre del observador GraphQL de E.');
        }
      }
    }
  });
  return salida;
}
