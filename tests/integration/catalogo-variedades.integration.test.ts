import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { ApolloServer } from '@apollo/server';
import type { Pool } from 'pg';
import { NOTAS_ORIGEN } from '../../src/catalogo';
import type { Contexto } from '../../src/graphql/contexto';

export const nombreCaso = 'CA-1: devuelve variedades distintas con descripción';

type ProductoPropio = { id: number; nombre: string };

// El bootstrap debe invocar el caso tras acreditar al participante e instalar
// las guardas por propósito. El supervisor administra los recursos y su cierre.
export async function ejecutarCaso(
  consultas: {
    preparacion: Pool['query'];
    persistencia: Pool['query'];
    limpieza: Pool['query'];
  },
  servidor: ApolloServer<Contexto>,
  contexto: Contexto,
): Promise<void> {
  assert.ok(contexto.usuario === null && contexto.csrfToken === null,
    'CA-1 requiere una petición sin sesión.');

  const { rows: previos } = await consultas.persistencia(
    'SELECT 1 FROM public.productos LIMIT 1',
  );
  assert.ok(previos.length === 0, 'CA-1 requiere un catálogo vacío.');

  const marca = randomUUID();
  const nombres = ['brasil-1', 'brasil-2', 'sin-variedad', 'colombia']
    .map(sufijo => `ca1-variedades-${marca}-${sufijo}`);
  const { rows: propios } = await consultas.preparacion<ProductoPropio>(
    `INSERT INTO public.productos (nombre, tipo, variedad, activo, precio_base)
     VALUES ($1, $5, $7, $9, $11),
            ($2, $5, $7, $9, $11),
            ($3, $6, NULL, $9, $11),
            ($4, $5, $8, $10, $11)
     RETURNING id, nombre`,
    [...nombres, 'filtrado', 'pasteleria', 'Brasil', 'Colombia', true, false, 2500],
  );

  const ids = propios.map(({ id }) => id);
  assert.ok(propios.length === nombres.length &&
    new Set(ids).size === nombres.length &&
    ids.every(id => Number.isSafeInteger(id) && id > 0) &&
    nombres.every(nombre => propios.some(fila => fila.nombre === nombre)),
    'No se pudo acreditar la propiedad de los cuatro productos de CA-1.');

  const errores: unknown[] = [];
  try {
    const { body } = await servidor.executeOperation(
      { query: 'query { variedades { nombre descripcion } }' },
      { contextValue: contexto },
    );
    assert.ok(body.kind === 'single', 'Se esperaba una única respuesta GraphQL.');
    assert.ok(body.singleResult.errors === undefined, 'GraphQL devolvió errores en CA-1.');

    // Comparar el JSON evita depender del prototipo de los objetos de Apollo.
    const respuesta: unknown = JSON.parse(JSON.stringify(body.singleResult));
    assert.ok(isDeepStrictEqual(respuesta, {
      data: {
        variedades: [
          { nombre: 'Brasil', descripcion: NOTAS_ORIGEN.Brasil },
          { nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia },
        ],
      },
    }), 'La respuesta GraphQL no coincide con las dos variedades y notas esperadas.');
  } catch (error: unknown) {
    errores.push(error);
  } finally {
    try {
      const { rowCount } = await consultas.limpieza(
        `DELETE FROM public.productos AS producto
         USING unnest($1::integer[], $2::text[]) AS propio(id, nombre)
         WHERE producto.id = propio.id AND producto.nombre = propio.nombre`,
        [ids, propios.map(({ nombre }) => nombre)],
      );
      const { rows: residuos } = await consultas.persistencia(
        'SELECT 1 FROM public.productos WHERE id = ANY($1::integer[]) LIMIT 1',
        [ids],
      );
      assert.ok(rowCount === propios.length && residuos.length === 0,
        'No se pudo confirmar la limpieza de los productos de CA-1.');
    } catch (error: unknown) {
      errores.push(error);
    }
  }

  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) {
    throw new AggregateError(errores, 'Fallaron el caso y la limpieza de CA-1.');
  }
}
