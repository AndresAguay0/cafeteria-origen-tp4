import type { GraphQLResponse } from '@apollo/server';
import type { Contexto } from '../../../src/graphql/contexto';
import { crearServidor, type OpcionesServidor } from '../../../src/graphql/servidor';

type Peticion = Parameters<ReturnType<typeof crearServidor>['executeOperation']>[0];
type EjecutarOperacion = (peticion: Peticion, contexto: Contexto) => Promise<GraphQLResponse<unknown>>;

export async function conServidorApollo<T>(
  opciones: OpcionesServidor,
  usar: (ejecutar: EjecutarOperacion) => Promise<T>,
): Promise<T> {
  const servidor = crearServidor(opciones);
  try {
    return await usar((peticion, contexto) => servidor.executeOperation(peticion, { contextValue: contexto }));
  } finally {
    await servidor.stop();
  }
}
