import type { GraphQLResponse } from '@apollo/server';
import type { Contexto } from '../../../src/graphql/contexto';
import type { crearServidor, OpcionesServidor } from '../../../src/graphql/servidor';

type Peticion = Parameters<ReturnType<typeof crearServidor>['executeOperation']>[0];
type EjecutarOperacion = (peticion: Peticion, contexto: Contexto) => Promise<GraphQLResponse>;

export async function conServidorApollo<T>(
  _opciones: OpcionesServidor,
  _usar: (ejecutar: EjecutarOperacion) => Promise<T>,
): Promise<T> {
  throw new Error('Falta implementar el helper de CA-11.');
}
