import request from 'supertest';
import type { OpcionesGraphQL } from '../../../src/app';

/** Ejecuta el bloque con Supertest y espera detenerApollo() en la app de prueba y la app por defecto. */
export async function conAppSupertest<T>(
  opciones: OpcionesGraphQL,
  usar: (cliente: ReturnType<typeof request>) => Promise<T>,
): Promise<T> {
  const { default: appPorDefecto, crearApp } = await import('../../../src/app');
  const apps = [appPorDefecto];
  const erroresDeUso: unknown[] = [];

  try {
    const app = crearApp(opciones);
    apps.push(app);
    return await usar(request(app));
  } catch (error) {
    erroresDeUso.push(error);
    throw error;
  } finally {
    const cierres = await Promise.allSettled(apps.map(async app => app.detenerApollo()));
    const erroresDeCierre = cierres.flatMap<unknown>(cierre =>
      cierre.status === 'rejected' ? [cierre.reason] : [],
    );
    if (erroresDeCierre.length > 0) {
      throw new AggregateError([...erroresDeUso, ...erroresDeCierre], 'Falló el cierre de Apollo en Supertest.');
    }
  }
}