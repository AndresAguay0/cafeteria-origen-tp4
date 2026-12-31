import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { NOTAS_ORIGEN } from '../../src/catalogo';
import { resolvers } from '../../src/graphql/resolvers';
import { crearServidor } from '../../src/graphql/servidor';
import * as catalogo from '../../src/services/catalogo.service';
import type { ProductoConPrecio, Rol } from '../../src/tipos';
import { crearContextoMock } from './helpers/doubles';

// Apollo y las reglas del servidor deben compartir la instancia CommonJS de GraphQL.
vi.mock('graphql', async () => {
  const { createRequire } = await import('node:module');
  return createRequire(__filename)('graphql') as typeof import('graphql');
});

const consultarVariedades = 'query { variedades { nombre descripcion } }';
const variedades = [
  { nombre: 'Brasil', descripcion: NOTAS_ORIGEN.Brasil },
  { nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia },
];

let servidor: ReturnType<typeof crearServidor>;

beforeAll(() => {
  servidor = crearServidor({
    typeDefs: readFileSync('src/graphql/schema.graphql', 'utf8'),
    resolvers,
  });
});

afterAll(async () => {
  await servidor?.stop();
});

async function ejecutar(query: string, rol?: Rol, variables?: { limit: number }) {
  const usuario = rol
    ? { id: 1, username: rol, nombre: null, rol }
    : null;
  const { body } = await servidor.executeOperation(
    { query, variables },
    { contextValue: crearContextoMock({ usuario }) }
  );
  if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
  return body.singleResult;
}

it('CA-1: mapea las notas de origen y conserva el orden entregado por el servicio', async () => {
  const listarVariedades = vi.spyOn(catalogo, 'variedades').mockResolvedValue(['Colombia', 'Brasil']);

  const respuesta = await ejecutar(consultarVariedades);

  expect.soft(respuesta.errors).toBeUndefined();
  expect.soft(respuesta.data).toEqual({ variedades: [variedades[1], variedades[0]] });
  expect(listarVariedades.mock.calls).toEqual([[]]);
});

it('CA-2: devuelve una lista vacía sin errores cuando el servicio no encuentra variedades', async () => {
  vi.spyOn(catalogo, 'variedades').mockResolvedValue([]);

  const respuesta = await ejecutar(consultarVariedades);

  expect(respuesta).toEqual({ data: { variedades: [] } });
});

it('CA-3: devuelve el mismo catálogo sin sesión y con cada rol', async () => {
  vi.spyOn(catalogo, 'variedades').mockResolvedValue(['Brasil', 'Colombia']);
  const roles: (Rol | undefined)[] = [undefined, 'cliente', 'mozo', 'barista', 'admin'];

  for (const rol of roles) {
    const respuesta = await ejecutar(consultarVariedades, rol);
    expect.soft(respuesta, rol ?? 'sin sesión').toEqual({ data: { variedades } });
  }
});

it('CA-4: ConsultarProductosAdmin devuelve productos y variedades en una respuesta', async () => {
  const espresso: ProductoConPrecio = {
    id: 1,
    nombre: 'Espresso Brasil',
    tipo: 'espresso',
    variedad: 'Brasil',
    tamano: 'Pocillo',
    gramos: 18,
    precio_base: 2500,
    precio_por_gramo: 140,
    descripcion: '',
    activo: true,
    precio: 5020,
  };
  const listar = vi.spyOn(catalogo, 'listar').mockResolvedValue([
    espresso,
    { ...espresso, id: 2, nombre: 'Otro espresso Brasil' },
    {
      ...espresso, id: 3, nombre: 'Muffin', tipo: 'pasteleria', variedad: null,
      tamano: null, gramos: null, precio_base: 2500, precio_por_gramo: 0, precio: 2500,
    },
  ]);
  vi.spyOn(catalogo, 'variedades').mockResolvedValue(['Brasil', 'Colombia']);

  const respuesta = await ejecutar(`
    query ConsultarProductosAdmin($limit: Int!) {
      productos(limit: $limit) { id nombre tipo variedad { nombre } precio }
      variedades { nombre }
    }
  `, 'admin', { limit: 50 });

  expect.soft(listar).toHaveBeenCalledExactlyOnceWith(
    { tipo: undefined, variedad: undefined, q: undefined },
    { precioMax: undefined, limit: 50 }
  );
  expect(respuesta).toEqual({
    data: {
      productos: [
        { id: '1', nombre: 'Espresso Brasil', tipo: 'EXPRESO', variedad: { nombre: 'Brasil' }, precio: 5020 },
        { id: '2', nombre: 'Otro espresso Brasil', tipo: 'EXPRESO', variedad: { nombre: 'Brasil' }, precio: 5020 },
        { id: '3', nombre: 'Muffin', tipo: 'PASTELERIA', variedad: null, precio: 2500 },
      ],
      variedades: [{ nombre: 'Brasil' }, { nombre: 'Colombia' }],
    },
  });
});

it.each(['nombre descripcion', 'nombre'])(
  'CA-5: sanea la inconsistencia al seleccionar %s',
  async (seleccion) => {
    const listarVariedades = vi.spyOn(catalogo, 'variedades')
      .mockResolvedValue(['Brasil', 'Origen desconocido']);

    const respuesta = await ejecutar(`query { variedades { ${seleccion} } }`);

    expect.soft(respuesta).toEqual({
      data: null,
      errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    });
    expect(listarVariedades.mock.calls).toEqual([[]]);
  }
);
