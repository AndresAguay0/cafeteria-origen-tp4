import { AsyncLocalStorage } from 'node:async_hooks';
import { isDeepStrictEqual } from 'node:util';
import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { setImmediate } from 'node:timers/promises';
import type { ApolloServer, BaseContext } from '@apollo/server';
import type { CausaRetencionTp4 } from '../../src/testing/vigencia-http-reservada';

type Peticion = { req: IncomingMessage & { body?: unknown }; res: ServerResponse };
type Apollo = ApolloServer<BaseContext>;
const loginTp4 = 'mutation LoginTp4($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }';
const altaTp4 = 'mutation AltaTp4($input: NuevoPedidoInput!) { crearPedido(input: $input) { id mesa { numero } estado total } }';
const estadoTp4 = 'mutation EstadoTp4($id: ID!, $estado: EstadoPedido!) { cambiarEstadoPedido(id: $id, estado: $estado) { id mesa { numero } cliente estado total } }';

export function credencialesGraphqlTp4(usuario: string, contrasena: string) {
  return { query: loginTp4, operationName: 'LoginTp4', variables: { usuario, contrasena } };
}

export function altaGraphqlTp4(input: { mesaId: number; cliente: string; items: readonly { productoId: string; cantidad: number }[] }) {
  return { query: altaTp4, operationName: 'AltaTp4', variables: { input } };
}

export function estadoGraphqlTp4(id: number, estado: 'EN_PREPARACION') {
  return { query: estadoTp4, operationName: 'EstadoTp4', variables: { id: String(id), estado } };
}

export function observarHttpTp4(capacidad: string, vigencia: AbortSignal, retener: (causa: CausaRetencionTp4) => void) {
  const ambito = new AsyncLocalStorage<{ peticion: Peticion; ruta?: string; cuerpoEsperado?: object; activa: boolean; operaciones: Promise<unknown>[] }>();
  const pendientes = new Set<Peticion>();
  const operacionesPendientes = new Set<Promise<unknown>>();
  const falla30 = capacidad === 'autorizacion';

  return {
    enPeticion: () => ambito.getStore() !== undefined,
    permitePeticionSql() {
      const actual = ambito.getStore();
      if (!actual?.activa || vigencia.aborted || capacidad === 'sesion-cookies') return false;
      const { method, body } = actual.peticion.req;
      if (method !== 'POST' || actual.ruta !== '/graphql' || !actual.cuerpoEsperado ||
          !isDeepStrictEqual(body, actual.cuerpoEsperado) ||
          typeof body !== 'object' || body === null || !('operationName' in body) || !('query' in body)) return false;
      return (body.operationName === 'LoginTp4' && body.query === loginTp4 &&
        ['sesion', 'imagenes-ruta', 'administracion', 'recorrido-e'].includes(capacidad)) ||
        (capacidad === 'sesion' && (body.operationName === 'AltaTp4' && body.query === altaTp4 ||
          body.operationName === 'EstadoTp4' && body.query === estadoTp4));
    },
    observarApollo(prototipo: Pick<Apollo, 'executeHTTPGraphQLRequest'>) {
      const ejecutar = prototipo.executeHTTPGraphQLRequest;
      const observado: typeof ejecutar = function (this: Apollo, opciones) {
        const actual = ambito.getStore();
        if (!actual?.activa || vigencia.aborted || actual.ruta !== '/graphql' || actual.operaciones.length) {
          throw new Error('Operación GraphQL fuera de la petición TP4 acreditada.');
        }
        if (!falla30 && (!actual.cuerpoEsperado || !isDeepStrictEqual(opciones.httpGraphQLRequest.body, actual.cuerpoEsperado))) {
          throw new Error('El documento o las variables difieren del plan HTTP reservado.');
        }
        const trabajo = ejecutar.call(this, opciones);
        const observado = falla30 ? trabajo.then(resultado => {
          if (resultado.body.kind !== 'complete') throw new Error('Respuesta GraphQL incremental fuera de falla 30.');
        }) : trabajo;
        actual.operaciones.push(observado);
        operacionesPendientes.add(observado);
        const terminar = () => { operacionesPendientes.delete(observado); };
        void observado.then(terminar, terminar);
        return trabajo;
      };
      prototipo.executeHTTPGraphQLRequest = observado;
      return () => {
        if (prototipo.executeHTTPGraphQLRequest !== observado || pendientes.size || operacionesPendientes.size) return false;
        prototipo.executeHTTPGraphQLRequest = ejecutar;
        return true;
      };
    },
    async atender(
      peticion: Peticion, app: RequestListener, registrarTrabajo: (trabajo: Promise<unknown>) => void,
      cuerpoEsperado?: object,
    ) {
      vigencia.throwIfAborted();
      const { req, res } = peticion;
      const actual = { peticion, ruta: req.url, cuerpoEsperado, activa: true, operaciones: [] as Promise<unknown>[] };
      let categoria: CausaRetencionTp4['categoria'] = 'operacion-fallida';
      pendientes.add(peticion);
      try {
        const respuesta = new Promise<void>((resolver, rechazar) => {
          const fin = () => {
            if (falla30 && String(res.getHeader('content-type')).split(';')[0] !== 'application/json') {
              perder();
              return;
            }
            actual.activa = false;
            quitar();
            resolver();
          };
          const perder = () => {
            categoria = vigencia.aborted ? 'reserva-perdida' : 'respuesta-incompleta';
            actual.activa = false;
            quitar();
            rechazar(new Error('No se acreditó el fin del handler TP4.'));
          };
          function quitar() {
            res.off('finish', fin).off('close', perder).off('error', perder);
            if (falla30) req.off('aborted', perder).off('error', perder);
            vigencia.removeEventListener('abort', perder);
          }
          res.once('finish', fin).once('close', perder).once('error', perder);
          if (falla30) req.once('aborted', perder).once('error', perder);
          vigencia.addEventListener('abort', perder, { once: true });
          try { ambito.run(actual, () => app(req, res)); }
          catch { perder(); }
        });
        if (falla30) {
          // Registrar también el resultado del resolver por separado para conservar el cierre de falla 30.
          const confirmarApollo = () => Promise.all(actual.operaciones);
          registrarTrabajo(respuesta.then(confirmarApollo, confirmarApollo));
        }
        // Un socket perdido no cancela el trabajo del resolver.
        const trabajo = respuesta.catch(async error => {
          await Promise.allSettled(actual.operaciones);
          throw error;
        }).then(async () => {
          if (actual.ruta === '/graphql' && actual.operaciones.length !== 1) {
            categoria = 'apollo-no-observado';
            throw new Error('Falta observar la operación GraphQL TP4.');
          }
          if (actual.operaciones.length) categoria = 'apollo-fallido';
          await Promise.all(actual.operaciones);
          // Permitir que concluya la continuación que escribió la respuesta.
          await setImmediate();
          if (vigencia.aborted) categoria = 'reserva-perdida';
          vigencia.throwIfAborted();
        });
        registrarTrabajo(trabajo);
        await trabajo;
      } catch (error) {
        retener({ origen: 'observador-http', etapa: 'peticion', categoria });
        throw error;
      } finally {
        actual.activa = false;
        pendientes.delete(peticion);
      }
    },
  };
}
