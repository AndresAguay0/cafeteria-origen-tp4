import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { run } from 'node:test';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import { crearPoolReservado, instalarProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import {
  archivoMigracionFuncional, arrancarMigracionFuncionalReservada,
} from '../../tests/adopcion-reserva-migracion-funcional-tp4';
import { observarMigracion, type EnviarMigracion, type PuertosCasoMigracion, type ResultadoMigracion } from '../../tests/migracion-funcional-recorrido';
import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';
import { observarHttpTp4 } from './http-seguridad-tp4';
import { cargarPrototipoApolloTp4 } from './participante-seguridad-tp4';
import { abrirCasoTransporteHttpSeguridad, crearEscuchaHttpSeguridad } from './transporte-http-seguridad';
import { anotarFalloReservaTp4, conCausaRetencionTp4 } from '../../src/testing/vigencia-http-reservada';

let registro: PuertosCasoMigracion | undefined;

export function obtenerRegistroMigracion() {
  if (!registro || process.env.NODE_ENV !== 'test') throw new Error('La selección funcional carece de admisión reservada.');
  registro.vigencia.throwIfAborted();
  return registro;
}

export async function ejecutarRegistroMigracion(puertos: PuertosCasoMigracion, registrar: (resultado: ResultadoMigracion) => void | Promise<void>) {
  if (registro || process.env.NODE_ENV !== 'test') throw new Error('No se puede registrar la migración funcional.');
  await puertos.verificar();
  const archivo = resolve(__dirname, '../..', archivoMigracionFuncional);
  const canal = process.channel;
  const fallos: unknown[] = [];
  registro = puertos;
  try {
    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal: puertos.vigencia });
    canal?.unref();
    return await observarMigracion((async function* () {
      for await (const evento of eventos) {
        if (evento.type !== 'test:pass' && evento.type !== 'test:fail') continue;
        if (evento.type === 'test:fail') fallos.push(evento.data.details.error);
        const { file, name, nesting, skip, todo, details } = evento.data;
        const resultado = {
          nombre: name, nivel: nesting, omitido: !!(skip || todo),
          aprobado: evento.type === 'test:pass' && details.type !== 'suite' && !!file && resolve(file) === archivo,
        };
        await registrar(resultado);
        yield resultado;
      }
    })());
  } catch (error) {
    if (fallos.length) throw new AggregateError([...fallos, error], 'Fallaron casos de la selección reservada.');
    throw error;
  } finally {
    if (process.connected) canal?.ref();
    registro = undefined;
  }
}

export async function ejecutarParticipanteMigracionFuncional(
  entrada: EntradaParticipante, canal: CanalParticipante,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
  autorizarEscucha: () => Promise<boolean>, registrar: (resultado: ResultadoMigracion) => void | Promise<void>,
) {
  const vigencia = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
  async function verificar() {
    vigencia.throwIfAborted();
    if (!await instalacion.acreditarParticipante(instalacion.contexto)) throw new Error('Se perdió la reserva funcional.');
    vigencia.throwIfAborted();
  }
  let retenida = false;
  const retener: PuertosCasoMigracion['retener'] = motivo => {
    retenida = true;
    instalacion.puertos.retenerBarrera(motivo);
  };
  let errorCasos: unknown;
  let inicioRegistro = false;
  const salida = await arrancarMigracionFuncionalReservada(entrada, {
    canal, proveedor: instalacion, mesasRequeridas: [1, 3, 7, 9],
    async instalarGuarda() { instalarProveedorReservado({ ...instalacion, proposito: 'peticion' }); },
    async verificarMesa(numero) {
      const { delegarListado } = await import('../../src/graphql/resolvers/pedido');
      await delegarListado(async () => [], { mesaId: numero });
    },
    async cargarSuite() {
      await verificar();
      if (!await autorizarEscucha()) throw new Error('La reserva no autorizó la escucha privada.');
      const errores: unknown[] = [];
      const pools: { end(): Promise<void> }[] = [];
      let restaurar: (() => boolean) | undefined;
      try {
        const http = observarHttpTp4('autorizacion', vigencia, causa => conCausaRetencionTp4(causa, () => retener('limpieza-pendiente')));
        restaurar = http.observarApollo(await cargarPrototipoApolloTp4());
        const { pool } = await import('../../src/db');
        pools.push(pool);
        const { default: app } = await import('../../src/app');
        const { sesiones } = await import('../../src/middleware/sesion');
        const { conUsuarioExclusivo } = await import('../../tests/usuario-exclusivo');
        const { default: supertest } = await import('supertest');
        const persistencia = crearPoolReservado({ ...instalacion, proposito: 'persistencia' });
        const limpieza = crearPoolReservado({ ...instalacion, proposito: 'limpieza' });
        pools.push(persistencia, limpieza);
        const escuchar = crearEscuchaHttpSeguridad(createServer, () => retener('cierre'));
        inicioRegistro = true;
        await ejecutarRegistroMigracion({
          sesiones, vigencia, verificar, retener, persistencia, limpieza,
          conUsuario: (rol, caso) => conUsuarioExclusivo(rol, caso, undefined, () => anotarFalloReservaTp4({
            origen: 'fixture', etapa: 'preparacion', categoria: vigencia.aborted ? 'reserva-perdida' : 'operacion-fallida',
          })),
          async abrirHttp(identidad, signal) {
            await verificar();
            const caso = await abrirCasoTransporteHttpSeguridad(identidad, signal, {
              almacenSesiones: sesiones, escuchar,
              crearCliente(origen): EnviarMigracion {
                return async peticion => {
                  const envio = supertest(origen.origin).post('/graphql').set('Content-Type', 'application/json');
                  if (peticion.cookie) envio.set('Cookie', peticion.cookie);
                  const respuesta = await envio.send(peticion.json);
                  const cabeceras: unknown = respuesta.headers['set-cookie'];
                  const setCookie = Array.isArray(cabeceras) ? cabeceras.filter((valor): valor is string => typeof valor === 'string') : [];
                  return { estado: respuesta.status, cuerpo: respuesta.body, setCookie };
                };
              },
              async atender(peticion, registrarTrabajo) {
                if (peticion.req.method !== 'POST' || peticion.req.url !== '/graphql' ||
                    peticion.req.headers['content-type']?.split(';')[0] !== 'application/json') {
                  throw new Error('La escucha privada solo admite POST /graphql JSON.');
                }
                await http.atender(peticion, app, registrarTrabajo);
              },
            }, async () => {});
            if (!caso) throw new Error('La reserva no pudo abrir el listener privado.');
            return caso;
          },
        }, registrar);
      } catch (error) {
        if (!inicioRegistro) anotarFalloReservaTp4({
          origen: 'participante', etapa: 'apertura', categoria: 'operacion-fallida',
        });
        errores.push(error);
      }
      finally {
        const cierres = await Promise.allSettled(pools.map(pool => pool.end()));
        for (const cierre of cierres) if (cierre.status === 'rejected') errores.push(cierre.reason);
        if (restaurar?.() === false || cierres.some(cierre => cierre.status === 'rejected')) {
          try { retener('cierre'); } catch (retencion) { errores.push(retencion); }
          errores.push(new Error('No se confirmó el cierre de los recursos de la migración funcional.'));
        }
      }
      if (errores.length) {
        errorCasos = new AggregateError(errores, 'Fallaron los casos funcionales reservados o su cierre.');
        throw errorCasos;
      }
    },
  });
  if (errorCasos) throw errorCasos;
  if (salida.codigoSalida !== 0 || retenida) throw new Error('La migración funcional reservada no quedó acreditada.');
  await verificar();
}
