import type request from 'supertest';
import type { OpcionesGraphQL } from '../../../src/app';

/** Ejecuta el bloque con Supertest y espera detenerApollo() en la app de prueba y la app por defecto. */
export async function conAppSupertest<T>(
  _opciones: OpcionesGraphQL,
  _usar: (cliente: ReturnType<typeof request>) => Promise<T>,
): Promise<T> {
  throw new Error('Falta implementar el helper de Supertest de CA-12.');
}