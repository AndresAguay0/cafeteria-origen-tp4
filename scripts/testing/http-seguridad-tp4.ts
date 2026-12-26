import { AsyncLocalStorage } from 'node:async_hooks';
import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { setImmediate } from 'node:timers/promises';
import type { ApolloServer, BaseContext } from '@apollo/server';
import type { CausaRetencionTp4 } from '../../src/testing/vigencia-http-reservada';

type Peticion = { req: IncomingMessage & { body?: unknown }; res: ServerResponse };
type Apollo = ApolloServer<BaseContext>;
const login = 'mutation LoginTp4($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }';

export function observarHttpTp4(capacidad: string, vigencia: AbortSignal, retener: (causa: CausaRetencionTp4) => void) {
  const ambito = new AsyncLocalStorage<{ peticion: Peticion; ruta?: string; activa: boolean; operaciones: Promise<unknown>[] }>();
  const pendientes = new Set<Peticion>();
  const operacionesPendientes = new Set<Promise<unknown>>();
  const falla30 = capacidad === 'autorizacion';

  return {
    enPeticion: () => ambito.getStore() !== undefined,
    permitePeticionSql() {
      const actual = ambito.getStore();
      if (!actual?.activa || vigencia.aborted || capacidad === 'sesion-cookies') return false;
      const { method, body } = actual.peticion.req;
      const url = actual.ruta;
      if (method === 'POST' && url === '/api/auth/login') return true;
      if (capacidad === 'crear-pedido') return method === 'POST' && url === '/api/pedidos';
      if (capacidad !== 'sesion') return false;
      if (method === 'POST' && url === '/api/pedidos' || method === 'PATCH' && /^\/api\/pedidos\/[1-9]\d*\/estado$/.test(url ?? '')) return true;
      return method === 'POST' && url === '/graphql' && typeof body === 'object' && body !== null &&
        'operationName' in body && body.operationName === 'LoginTp4' && 'query' in body && body.query === login;
    },
    observarApollo(prototipo: Pick<Apollo, 'executeHTTPGraphQLRequest'>) {
      const ejecutar = prototipo.executeHTTPGraphQLRequest;
      const observado: typeof ejecutar = function (this: Apollo, opciones) {
        const actual = ambito.getStore();
        if (!actual?.activa || vigencia.aborted || actual.ruta !== '/graphql' || actual.operaciones.length) {
          throw new Error('Operación GraphQL fuera de la petición TP4 acreditada.');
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
    async atender(peticion: Peticion, app: RequestListener, registrarTrabajo: (trabajo: Promise<unknown>) => void) {
      vigencia.throwIfAborted();
      const { req, res } = peticion;
      const actual = { peticion, ruta: req.url, activa: true, operaciones: [] as Promise<unknown>[] };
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
          // Un cierre del socket puede ocurrir con Apollo todavía ejecutándose.
          // El transporte conserva esa operación aun si falla la atención HTTP.
          const trabajoApollo = respuesta.then(
            () => Promise.all(actual.operaciones),
            () => Promise.all(actual.operaciones),
          );
          registrarTrabajo(trabajoApollo);
        }
        const trabajo = respuesta.then(async () => {
          if (actual.ruta === '/graphql' && actual.operaciones.length !== 1) {
            categoria = 'apollo-no-observado';
            throw new Error('Falta observar la operación GraphQL TP4.');
          }
          if (actual.operaciones.length) categoria = 'apollo-fallido';
          await Promise.all(actual.operaciones);
          // Las rutas REST revisadas esperan sus operaciones antes de responder.
          // Se deja concluir la continuación que escribió la respuesta.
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
