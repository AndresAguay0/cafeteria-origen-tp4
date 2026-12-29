import { ApolloServer } from '@apollo/server';
import type { Express } from 'express';
import request from 'supertest';
import { expect, it, vi } from 'vitest';
import type { Contexto } from '../../src/graphql/contexto';

interface AppConCierre extends Express {
  detenerApollo?: () => Promise<void>;
}

const consultaTipo = '{ __typename }';
const datosTipo = { data: { __typename: 'Query' } };
const respuestaCerrada = {
  errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
};

function consultar(app: Express, query = consultaTipo) {
  return request(app).post('/graphql').send({ query });
}

function detenerApollo(app: AppConCierre): Promise<void> {
  if (typeof app.detenerApollo !== 'function') {
    throw new Error('Falta el cierre público detenerApollo() en la aplicación Express.');
  }

  const cierre = app.detenerApollo();
  expect(cierre).toBeInstanceOf(Promise);
  return cierre;
}

async function prepararApps(alFinalizar: (limpiar: () => Promise<void>) => void) {
  vi.resetModules();
  const stop = vi.spyOn(ApolloServer.prototype, 'stop');
  const arrancarEnSegundoPlano =
    ApolloServer.prototype.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests;
  let apolloSinCierrePublico: ApolloServer<Contexto> | undefined;
  vi.spyOn(ApolloServer.prototype, 'startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests')
    .mockImplementation(function (this: ApolloServer<Contexto>) {
      apolloSinCierrePublico = this;
      arrancarEnSegundoPlano.call(this);
    });

  const cierres: Array<() => Promise<void>> = [];
  alFinalizar(async () => {
    const resultados = await Promise.allSettled(cierres.map(cerrar => cerrar()));
    const errores = resultados.flatMap(resultado => resultado.status === 'rejected' ? [resultado.reason] : []);
    if (errores.length > 0) {
      throw new AggregateError(errores, 'Falló la limpieza de Apollo.');
    }
  });

  function registrar(app: AppConCierre) {
    const apollo = apolloSinCierrePublico;
    apolloSinCierrePublico = undefined;
    cierres.push(async () => {
      if (typeof app.detenerApollo === 'function') {
        await app.detenerApollo();
      } else if (apollo) {
        // Durante RED, solo la limpieza usa el servidor observado al arrancar.
        // La operación directa espera el arranque antes de llamar a stop().
        try {
          await apollo.executeOperation({ query: consultaTipo });
        } finally {
          await apollo.stop();
        }
      }
    });
    return app;
  }

  const moduloApp = await import('../../src/app');
  const appPorDefecto = registrar(moduloApp.default);
  return {
    appPorDefecto,
    crearApp: (opciones?: Parameters<typeof moduloApp.crearApp>[0]) => registrar(moduloApp.crearApp(opciones)),
    stop,
  };
}

it('CA-33: Supertest comprueba el cierre de la app de prueba', async ({ onTestFinished }) => {
  const { crearApp, stop } = await prepararApps(onTestFinished);
  const saludo = vi.fn((_padre: unknown, _args: unknown, _contexto: Contexto) => 'Hola');
  const app = crearApp({ typeDefs: 'type Query { saludo: String! }', resolvers: { Query: { saludo } } });

  const primera = await consultar(app, '{ saludo }').expect(200);
  expect(primera.body).toEqual({ data: { saludo: 'Hola' } });
  expect(saludo).toHaveBeenCalledTimes(1);
  expect(saludo.mock.calls[0]?.[2]).toMatchObject({
    usuario: null,
    csrfToken: null,
    req: expect.objectContaining({ method: 'POST', originalUrl: '/graphql' }),
  });

  await detenerApollo(app);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(stop.mock.settledResults).toEqual([{ type: 'fulfilled', value: undefined }]);
  expect((await consultar(app, '{ saludo }')).body).toEqual(respuestaCerrada);
  expect(saludo).toHaveBeenCalledTimes(1);
});

it('CA-34: el cierre de la aplicación por defecto es independiente', async ({ onTestFinished }) => {
  const { appPorDefecto, crearApp, stop } = await prepararApps(onTestFinished);
  const otraApp = crearApp();

  expect((await consultar(appPorDefecto).expect(200)).body).toEqual(datosTipo);
  expect((await consultar(otraApp).expect(200)).body).toEqual(datosTipo);

  await detenerApollo(appPorDefecto);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(stop.mock.settledResults).toEqual([{ type: 'fulfilled', value: undefined }]);
  expect((await consultar(appPorDefecto)).body).toEqual(respuestaCerrada);
  expect((await consultar(otraApp).expect(200)).body).toEqual(datosTipo);
});

it('CA-35: el cierre espera el arranque y admite llamadas repetidas', async ({ onTestFinished }) => {
  const { crearApp, stop } = await prepararApps(onTestFinished);
  const app = crearApp();

  async function cerrarYComprobar() {
    expect(await detenerApollo(app)).toBeUndefined();
    expect(stop.mock.settledResults).toEqual([{ type: 'fulfilled', value: undefined }]);
  }

  await Promise.all([cerrarYComprobar(), cerrarYComprobar()]);

  await expect(detenerApollo(app)).resolves.toBeUndefined();
  expect(stop).toHaveBeenCalledTimes(1);
  expect((await consultar(app)).body).toEqual(respuestaCerrada);
});
