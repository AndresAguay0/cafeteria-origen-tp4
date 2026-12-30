import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests funcionales de los productos (change administracion-productos): alta, nombre recortado,
 * edición parcial, null en los campos opcionales, reactivación, baja lógica, pedidos con un
 * producto dado de baja y edición parcial en el REST. Los rechazos están en
 * tests/seguridad-administracion-productos.test.ts.
 *
 * Usan la app real y la misma base que la app. Cada test trabaja con productos, usuarios y
 * pedidos propios, que se borran al terminar. Los productos se borran por id y por prefijo, sin
 * distinguir mayúsculas ni espacios; los pedidos, por id. Nunca se cambia un
 * producto ni un pedido que ya existía.
 *
 * Las sesiones se arman en el `Map` `sesiones`, con el id real de cada usuario.
 */

/** Prefijo de los usuarios de prueba. */
const PREFIJO_USUARIO = 'sec_usr_';

/** Prefijo de los productos de prueba. */
const PREFIJO_PRODUCTO = 'sec_prod_';

/** Cliente de los pedidos de prueba. */
const CLIENTE_PRUEBA = 'sec_prod_cliente';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

/** Valor de `_csrf` de las sesiones de prueba. */
const TOKEN_CSRF = 'token-prueba';

const CAMPOS_PRODUCTO = `
  id tipo nombre tamanio gramosCafe variedad { nombre descripcion }
  precioBase precioPorGramo descripcion precio
`;

const CREAR_PRODUCTO = `
  mutation CrearProducto($input: NuevoProductoInput!) {
    crearProducto(input: $input) { ${CAMPOS_PRODUCTO} }
  }
`;

const ACTUALIZAR_PRODUCTO = `
  mutation ActualizarProducto($id: ID!, $input: ActualizarProductoInput!) {
    actualizarProducto(id: $id, input: $input) { ${CAMPOS_PRODUCTO} }
  }
`;

const ELIMINAR_PRODUCTO = `
  mutation EliminarProducto($id: ID!) {
    eliminarProducto(id: $id)
  }
`;

const PRODUCTOS = `
  query Productos($texto: String!) {
    productos(filtro: { texto: $texto }) { id }
  }
`;

const PRODUCTO = `
  query Producto($id: ID!) {
    producto(id: $id) { ${CAMPOS_PRODUCTO} }
  }
`;

/** Notas de Colombia, como las devuelve `Variedad.descripcion`. */
const NOTAS_COLOMBIA = 'Acidez media, cuerpo equilibrado, notas cítricas y florales.';

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

/** Fila completa de un producto, para comparar lo guardado. */
interface FilaProducto {
  id: number;
  nombre: string;
  tipo: string;
  variedad: string | null;
  tamano: string | null;
  gramos: number | null;
  precio_base: string;
  precio_por_gramo: string;
  descripcion: string | null;
  activo: boolean;
}

const COLUMNAS =
  'id, nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo';

/** Ids de los usuarios, productos y pedidos creados por los tests. */
const idsUsuarios: number[] = [];
const idsProductos: number[] = [];
const idsPedidos: number[] = [];

/** Datos válidos para `crearProducto`, con el nombre indicado. */
function nuevoProducto(nombre: string): Record<string, unknown> {
  return {
    tipo: 'EXPRESO',
    nombre,
    tamanio: 'Pocillo',
    gramosCafe: 18,
    variedad: 'Colombia',
    precioBase: 2500,
    precioPorGramo: 100,
    descripcion: 'Producto de prueba.',
  };
}

async function insertarUsuario(sufijo: string, rol: Rol): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(CLAVE_INICIAL, COSTO_BCRYPT);
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO_USUARIO + sufijo, hash, rol, 'Usuario de prueba']
  );
  idsUsuarios.push(rows[0].id);
  return rows[0];
}

/** Inserta un producto con todos sus campos cargados, activo o inactivo. */
async function insertarProducto(sufijo: string, activo = true): Promise<FilaProducto> {
  const { rows } = await db.query<FilaProducto>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo)
     VALUES ($1, 'espresso', 'Colombia', 'Pocillo', 18, 2500, 100, 'Producto de prueba.', $2)
     RETURNING ${COLUMNAS}`,
    [PREFIJO_PRODUCTO + sufijo, activo]
  );
  idsProductos.push(rows[0].id);
  return rows[0];
}

/** Fila guardada del producto. */
async function leerProducto(id: number | string): Promise<FilaProducto> {
  const { rows } = await db.query<FilaProducto>(
    `SELECT ${COLUMNAS} FROM productos WHERE id = $1`,
    [Number(id)]
  );
  return rows[0];
}

/** Abre una sesión del usuario y devuelve su cookie `sid=valor`. */
function abrirSesion({ id, username, nombre, rol }: UsuarioPrueba): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id, username, nombre, rol },
    csrfToken: TOKEN_CSRF,
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  return `sid=${sid}`;
}

/** Ejecuta una operación, con la cookie indicada o sin sesión si es `null`. */
async function ejecutar(
  cookie: string | null,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<request.Response> {
  const peticion = request(app).post('/graphql');
  if (cookie !== null) peticion.set('Cookie', cookie);
  return peticion.send({ query, variables });
}

/** Ejecuta una operación, comprueba que no tenga errores y devuelve sus datos. */
async function ejecutarSinErrores(
  cookie: string | null,
  query: string,
  variables: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await ejecutar(cookie, query, variables);
  assert.equal(res.body.errors, undefined, `errores: ${JSON.stringify(res.body.errors)}`);
  return res.body.data;
}

/** Crea un producto por GraphQL, registra su id y devuelve lo que respondió la API. */
async function crearPorGraphQL(
  cookie: string,
  input: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await ejecutar(cookie, CREAR_PRODUCTO, { input });
  const id: unknown = res.body.data?.crearProducto?.id;
  if (typeof id === 'string') idsProductos.push(Number(id));
  assert.equal(res.body.errors, undefined, `errores: ${JSON.stringify(res.body.errors)}`);
  return res.body.data.crearProducto;
}

/** Ids de `productos` cuyo nombre o descripción contiene el texto, sin sesión. */
async function idsListados(texto: string): Promise<string[]> {
  const data = await ejecutarSinErrores(null, PRODUCTOS, { texto });
  return (data.productos as { id: string }[]).map((p) => p.id);
}

describe('Productos', () => {
  let cookieAdmin: string;

  /**
   * Cierra las sesiones de los usuarios de prueba y borra los pedidos, productos y usuarios de
   * prueba. Los pedidos van primero, porque sus ítems referencian a los productos.
   */
  async function borrarDatos(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO_USUARIO) || idsUsuarios.includes(usuario.id)) {
        sesiones.delete(sid);
      }
    }
    await db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [idsPedidos]);
    await db.query(
      "DELETE FROM productos WHERE id = ANY($1::int[]) OR TRIM(nombre) ILIKE 'sec\\_prod\\_%'",
      [idsProductos]
    );
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_usr\\_%'");
    await db.query('DELETE FROM usuarios WHERE id = ANY($1::int[])', [idsUsuarios]);
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    cookieAdmin = abrirSesion(await insertarUsuario('fadmin1', 'admin'));
  });

  after(async () => {
    await borrarDatos();
  });

  // ---------- alta ----------

  test('CA-3: crearProducto crea un producto que aparece en el listado', async () => {
    const nombre = `${PREFIJO_PRODUCTO}ca3nuevo1`;

    const creado = await crearPorGraphQL(cookieAdmin, nuevoProducto(nombre));

    assert.match(String(creado.id), /^[1-9][0-9]*$/);
    assert.deepEqual(creado, {
      id: creado.id,
      tipo: 'EXPRESO',
      nombre,
      tamanio: 'Pocillo',
      gramosCafe: 18,
      variedad: { nombre: 'Colombia', descripcion: NOTAS_COLOMBIA },
      precioBase: 2500,
      precioPorGramo: 100,
      descripcion: 'Producto de prueba.',
      precio: 18 * 100 + 2500,
    });
    assert.deepEqual(await idsListados(nombre), [creado.id]);
    const data = await ejecutarSinErrores(null, PRODUCTO, { id: creado.id });
    assert.deepEqual(data.producto, creado);

    const inactivo = await crearPorGraphQL(cookieAdmin, {
      ...nuevoProducto(`${PREFIJO_PRODUCTO}ca3nuevo2`),
      activo: false,
    });

    assert.deepEqual(await idsListados(`${PREFIJO_PRODUCTO}ca3nuevo2`), []);
    assert.equal((await leerProducto(String(inactivo.id))).activo, false);
  });

  test('CA-4: el nombre se guarda recortado', async () => {
    const existente = await insertarProducto('ca4x1');
    const nombreNuevo = `${PREFIJO_PRODUCTO}ca4nuevo1`;
    const nombreEditado = `${PREFIJO_PRODUCTO}ca4editado1`;

    const creado = await crearPorGraphQL(cookieAdmin, nuevoProducto(`  ${nombreNuevo}  `));
    const data = await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_PRODUCTO, {
      id: String(existente.id),
      input: { nombre: `  ${nombreEditado}  ` },
    });
    const editado = data.actualizarProducto as { nombre: string };

    assert.deepEqual(
      { creado: creado.nombre, editado: editado.nombre },
      { creado: nombreNuevo, editado: nombreEditado }
    );
    assert.deepEqual(
      {
        creado: (await leerProducto(String(creado.id))).nombre,
        editado: (await leerProducto(existente.id)).nombre,
      },
      { creado: nombreNuevo, editado: nombreEditado }
    );
  });

  // ---------- edición ----------

  test('CA-8: actualizarProducto cambia solo los campos enviados', async () => {
    const producto = await insertarProducto('ca8x1', false);

    const data = await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_PRODUCTO, {
      id: String(producto.id),
      input: { precioBase: 3000 },
    });
    const actualizado = data.actualizarProducto as { precioBase: number; precio: number };

    assert.deepEqual(
      { precioBase: actualizado.precioBase, precio: actualizado.precio },
      { precioBase: 3000, precio: 18 * 100 + 3000 }
    );
    assert.deepEqual(await leerProducto(producto.id), { ...producto, precio_base: '3000.00' });
  });

  test('CA-12: actualizarProducto guarda null en los campos opcionales', async () => {
    const producto = await insertarProducto('ca12x1');

    const data = await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_PRODUCTO, {
      id: String(producto.id),
      input: { tamanio: null, gramosCafe: null, variedad: null, descripcion: null },
    });
    const actualizado = data.actualizarProducto as Record<string, unknown>;

    assert.deepEqual(
      {
        tamanio: actualizado.tamanio,
        gramosCafe: actualizado.gramosCafe,
        variedad: actualizado.variedad,
        descripcion: actualizado.descripcion,
      },
      { tamanio: null, gramosCafe: null, variedad: null, descripcion: null }
    );
    assert.deepEqual(await leerProducto(producto.id), {
      ...producto,
      tamano: null,
      gramos: null,
      variedad: null,
      descripcion: null,
    });
  });

  test('CA-16: actualizarProducto reactiva un producto dado de baja', async () => {
    const producto = await insertarProducto('ca16x1', false);

    await ejecutarSinErrores(cookieAdmin, ACTUALIZAR_PRODUCTO, {
      id: String(producto.id),
      input: { activo: true },
    });

    assert.deepEqual(await idsListados(producto.nombre), [String(producto.id)]);
    assert.deepEqual(await leerProducto(producto.id), { ...producto, activo: true });
  });

  // ---------- baja lógica ----------

  test('CA-17: eliminarProducto da de baja el producto', async () => {
    const producto = await insertarProducto('ca17x1');
    const id = String(producto.id);

    const data = await ejecutarSinErrores(cookieAdmin, ELIMINAR_PRODUCTO, { id });

    assert.equal(data.eliminarProducto, true);
    assert.deepEqual(await leerProducto(producto.id), { ...producto, activo: false });
    assert.deepEqual(await idsListados(producto.nombre), []);
    const consulta = await ejecutarSinErrores(null, PRODUCTO, { id });
    assert.equal(consulta.producto, null);
  });

  test('CA-18: eliminarProducto sobre un producto inactivo devuelve true', async () => {
    const producto = await insertarProducto('ca18x1', false);
    const id = String(producto.id);

    const primera = await ejecutarSinErrores(cookieAdmin, ELIMINAR_PRODUCTO, { id });
    const segunda = await ejecutarSinErrores(cookieAdmin, ELIMINAR_PRODUCTO, { id });

    assert.deepEqual(
      { primera: primera.eliminarProducto, segunda: segunda.eliminarProducto },
      { primera: true, segunda: true }
    );
    assert.deepEqual(await leerProducto(producto.id), producto);
  });

  test('CA-21: un pedido con un producto dado de baja se sigue consultando por pedido(id) sin sesión', async () => {
    const producto = await insertarProducto('ca21x1');
    // Sin estado: queda 'abierto', el valor por defecto y el único que escribe la app.
    const { rows } = await db.query<{ id: number }>(
      'INSERT INTO pedidos (cliente, total) VALUES ($1, 5000) RETURNING id',
      [CLIENTE_PRUEBA]
    );
    const pedidoId = rows[0].id;
    idsPedidos.push(pedidoId);
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, 2, 2500)`,
      [pedidoId, producto.id]
    );
    const consulta = `
      query PedidoHistorico($id: ID!) {
        pedido(id: $id) { id total items { producto { id nombre } cantidad subtotal } }
      }
    `;
    const variables = { id: String(pedidoId) };
    const antes = await ejecutar(null, consulta, variables);
    assert.equal(antes.status, 200);
    assert.deepEqual(antes.body, {
      data: {
        pedido: {
          id: variables.id,
          total: 5000,
          items: [{
            producto: { id: String(producto.id), nombre: producto.nombre },
            cantidad: 2,
            subtotal: 5000,
          }],
        },
      },
    });

    const data = await ejecutarSinErrores(cookieAdmin, ELIMINAR_PRODUCTO, {
      id: String(producto.id),
    });
    assert.equal(data.eliminarProducto, true);
    const despues = await ejecutar(null, consulta, variables);

    assert.equal(despues.status, 200);
    assert.deepEqual(despues.body, antes.body);
    assert.equal((await leerProducto(producto.id)).activo, false);
  });

  // ---------- REST ----------

  test('CA-22: PUT /api/admin/productos/:id no pisa los campos omitidos', async () => {
    const producto = await insertarProducto('ca22x1', false);

    const res = await request(app)
      .put(`/api/admin/productos/${producto.id}`)
      .set('Cookie', cookieAdmin)
      .send({ precio_base: 3000, _csrf: TOKEN_CSRF });

    assert.equal(res.status, 200);
    assert.deepEqual(await leerProducto(producto.id), { ...producto, precio_base: '3000.00' });
  });
});
