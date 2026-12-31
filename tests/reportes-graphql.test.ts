import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { TipoProducto } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests funcionales de los reportes por GraphQL (change administracion-reportes). Los rechazos
 * por permisos y por fechas inválidas están en tests/seguridad-reportes-graphql.test.ts.
 *
 * Usan la app real y la misma base que la app. Los pedidos y productos son propios y se borran
 * al terminar. Los pedidos son de junio de 2001, donde la base no tiene otros, y cada test usa
 * sus propios días. Las horas llevan `-03:00` explícito, para no calcular lo esperado con la
 * misma conversión de zona que se prueba.
 */

/** Prefijo de los productos de prueba y cliente de los pedidos. */
const PREFIJO = 'sec_rep_';
const CLIENTE_PRUEBA = 'sec_rep_cliente';

/** Valores del enum `TipoProducto` (dec. 11), escritos acá para no usar la traducción que se prueba. */
const TIPO_GRAPHQL: Record<TipoProducto, string> = {
  espresso: 'EXPRESO',
  filtrado: 'FILTRADO',
  pasteleria: 'PASTELERIA',
};

const FACTURACION = `
  query ($desde: String, $hasta: String) {
    facturacion(desde: $desde, hasta: $hasta) { facturado pedidos }
  }
`;

const CANTIDAD_POR_TIPO = `
  query ($desde: String, $hasta: String) {
    cantidadVendidaPorTipo(desde: $desde, hasta: $hasta) { tipo unidades }
  }
`;

const MAS_VENDIDO = `
  query ($desde: String, $hasta: String) {
    masVendido(desde: $desde, hasta: $hasta) { id nombre tipo unidades }
  }
`;

const TICKET_PROMEDIO = `
  query ($desde: String, $hasta: String) {
    ticketPromedio(desde: $desde, hasta: $hasta)
  }
`;

const LOS_CUATRO = `
  query ($desde: String, $hasta: String) {
    facturacion(desde: $desde, hasta: $hasta) { facturado pedidos }
    cantidadVendidaPorTipo(desde: $desde, hasta: $hasta) { tipo unidades }
    masVendido(desde: $desde, hasta: $hasta) { id nombre tipo unidades }
    ticketPromedio(desde: $desde, hasta: $hasta)
  }
`;

/** Filtros de una consulta. Uno omitido no se envía. */
type Periodo = { desde?: string | null; hasta?: string | null };

interface ProductoPrueba {
  id: number;
  nombre: string;
  tipo: TipoProducto;
}

interface ItemPrueba {
  producto: ProductoPrueba;
  cantidad: number;
}

/** Fila de `cantidadVendidaPorTipo`. */
interface FilaTipo {
  tipo: string;
  unidades: number;
}

const sidAdmin = crypto.randomUUID();

/** Inserta un producto inactivo, para que no aparezca en el catálogo. */
async function insertarProducto(sufijo: string, tipo: TipoProducto): Promise<ProductoPrueba> {
  const { rows } = await db.query<ProductoPrueba>(
    `INSERT INTO productos (nombre, tipo, activo)
     VALUES ($1, $2, FALSE)
     RETURNING id, nombre, tipo`,
    [PREFIJO + sufijo, tipo]
  );
  return rows[0];
}

/** Inserta un pedido y devuelve su id. El total va aparte: los reportes usan el guardado. */
async function insertarPedido(
  creadoEn: string,
  total: number,
  items: ItemPrueba[] = [],
  estado = 'entregado'
): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    'INSERT INTO pedidos (cliente, estado, total, creado_en) VALUES ($1, $2, $3, $4) RETURNING id',
    [CLIENTE_PRUEBA, estado, total, creadoEn]
  );
  for (const { producto, cantidad } of items) {
    await db.query(
      'INSERT INTO pedido_items (pedido_id, producto_id, cantidad) VALUES ($1, $2, $3)',
      [rows[0].id, producto.id, cantidad]
    );
  }
  return rows[0].id;
}

/** Borra los datos de prueba. Los ítems de cada pedido se borran en cascada. */
async function borrarDatos(): Promise<void> {
  await db.query('DELETE FROM pedidos WHERE cliente = $1', [CLIENTE_PRUEBA]);
  await db.query("DELETE FROM productos WHERE nombre LIKE 'sec\\_rep\\_%'");
}

/** Consulta como ADMIN, comprueba que no haya errores y devuelve los datos. */
async function consultar(query: string, periodo: Periodo = {}) {
  const res = await request(app)
    .post('/graphql')
    .set('Cookie', `sid=${sidAdmin}`)
    .send({ query, variables: periodo });
  assert.equal(res.body.errors, undefined, `errores: ${JSON.stringify(res.body.errors)}`);
  return res.body.data;
}

/** Período de un solo día. */
function dia(fecha: string): Periodo {
  return { desde: fecha, hasta: fecha };
}

/** Lo que tiene que devolver `masVendido` para ese producto. */
function esperarMasVendido({ id, nombre, tipo }: ProductoPrueba, unidades: number) {
  return { id: String(id), nombre, tipo: TIPO_GRAPHQL[tipo], unidades };
}

describe('Reportes por GraphQL', () => {
  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    sesiones.set(sidAdmin, {
      usuario: { id: 9004, username: 'sec_rep_admin', nombre: 'Admin de prueba', rol: 'admin' },
      csrfToken: 'token-prueba',
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
    });
  });

  after(async () => {
    sesiones.delete(sidAdmin);
    await borrarDatos();
  });

  test('CA-3: facturacion devuelve la suma de los totales y la cantidad de pedidos', async () => {
    await insertarPedido('2001-06-01T10:00:00-03:00', 100.25);
    await insertarPedido('2001-06-01T11:00:00-03:00', 200);
    await insertarPedido('2001-06-01T12:00:00-03:00', 300.5);

    const data = await consultar(FACTURACION, dia('2001-06-01'));

    // La suma es 600,75.
    assert.deepEqual(data.facturacion, { facturado: 601, pedidos: 3 });
  });

  test('CA-4: cantidadVendidaPorTipo suma las unidades por tipo', async () => {
    const torta = await insertarProducto('ca4_torta', 'pasteleria');
    const budin = await insertarProducto('ca4_budin', 'pasteleria');
    const filtrado = await insertarProducto('ca4_filtrado', 'filtrado');
    const espresso = await insertarProducto('ca4_espresso', 'espresso');
    // El filtrado se vende antes que el espresso: el empate no se resuelve por orden de venta.
    await insertarPedido('2001-06-03T10:00:00-03:00', 100, [
      { producto: filtrado, cantidad: 4 },
      { producto: torta, cantidad: 2 },
    ]);
    await insertarPedido('2001-06-03T11:00:00-03:00', 100, [
      { producto: espresso, cantidad: 4 },
      { producto: budin, cantidad: 3 },
    ]);
    await insertarPedido('2001-06-04T10:00:00-03:00', 100, [{ producto: filtrado, cantidad: 7 }]);

    const tresTipos = await consultar(CANTIDAD_POR_TIPO, dia('2001-06-03'));
    const unTipo = await consultar(CANTIDAD_POR_TIPO, dia('2001-06-04'));

    assert.deepEqual(tresTipos.cantidadVendidaPorTipo, [
      { tipo: 'PASTELERIA', unidades: 5 },
      { tipo: 'EXPRESO', unidades: 4 },
      { tipo: 'FILTRADO', unidades: 4 },
    ]);
    assert.deepEqual(unTipo.cantidadVendidaPorTipo, [{ tipo: 'FILTRADO', unidades: 7 }]);
  });

  test('CA-5: masVendido devuelve el producto con más unidades', async () => {
    const enUnPedido = await insertarProducto('ca5_un_pedido', 'espresso');
    const enDosPedidos = await insertarProducto('ca5_dos_pedidos', 'filtrado');
    await insertarPedido('2001-06-05T10:00:00-03:00', 100, [{ producto: enUnPedido, cantidad: 5 }]);
    await insertarPedido('2001-06-05T11:00:00-03:00', 100, [
      { producto: enDosPedidos, cantidad: 3 },
    ]);
    await insertarPedido('2001-06-05T12:00:00-03:00', 100, [
      { producto: enDosPedidos, cantidad: 3 },
    ]);

    const data = await consultar(MAS_VENDIDO, dia('2001-06-05'));

    assert.deepEqual(data.masVendido, esperarMasVendido(enDosPedidos, 6));
  });

  test('CA-6: masVendido resuelve un empate con el menor id', async () => {
    const menorId = await insertarProducto('ca6_menor_id', 'espresso');
    const mayorId = await insertarProducto('ca6_mayor_id', 'espresso');
    assert.ok(menorId.id < mayorId.id, 'los ids tienen que ser crecientes');
    await insertarPedido('2001-06-07T10:00:00-03:00', 100, [{ producto: mayorId, cantidad: 4 }]);
    await insertarPedido('2001-06-07T11:00:00-03:00', 100, [{ producto: menorId, cantidad: 4 }]);

    const data = await consultar(MAS_VENDIDO, dia('2001-06-07'));

    assert.deepEqual(data.masVendido, esperarMasVendido(menorId, 4));
  });

  test('CA-7: ticketPromedio redondea al entero más cercano', async () => {
    for (const total of [100, 101]) await insertarPedido('2001-06-09T10:00:00-03:00', total);
    for (const total of [100, 100, 101]) await insertarPedido('2001-06-10T10:00:00-03:00', total);

    const conMedio = await consultar(TICKET_PROMEDIO, dia('2001-06-09'));
    const conTercio = await consultar(TICKET_PROMEDIO, dia('2001-06-10'));

    assert.equal(conMedio.ticketPromedio, 101, 'promedio 100,5');
    assert.equal(conTercio.ticketPromedio, 100, 'promedio 100,33');
  });

  test('CA-8: los pedidos cancelados suman en los cuatro reportes', async () => {
    const producto = await insertarProducto('ca8', 'espresso');
    await insertarPedido('2001-06-12T10:00:00-03:00', 200, [{ producto, cantidad: 2 }]);
    await insertarPedido(
      '2001-06-12T11:00:00-03:00',
      400,
      [{ producto, cantidad: 3 }],
      'cancelado'
    );

    assert.deepEqual(await consultar(LOS_CUATRO, dia('2001-06-12')), {
      facturacion: { facturado: 600, pedidos: 2 },
      cantidadVendidaPorTipo: [{ tipo: 'EXPRESO', unidades: 5 }],
      masVendido: esperarMasVendido(producto, 5),
      ticketPromedio: 300,
    });
  });

  test('CA-9: un período sin pedidos devuelve ceros, lista vacía y null', async () => {
    assert.deepEqual(await consultar(LOS_CUATRO, dia('2001-06-14')), {
      facturacion: { facturado: 0, pedidos: 0 },
      cantidadVendidaPorTipo: [],
      masVendido: null,
      ticketPromedio: 0,
    });
  });

  // Cada pedido tiene su propia cantidad y su propio total: el resultado dice cuáles contaron.
  test('CA-10: el período incluye los dos días completos en hora de Argentina', async () => {
    const producto = await insertarProducto('ca10', 'espresso');
    await insertarPedido('2001-06-15T23:59:59-03:00', 1000, [{ producto, cantidad: 100 }]);
    await insertarPedido('2001-06-16T00:00:00-03:00', 10, [{ producto, cantidad: 1 }]);
    await insertarPedido('2001-06-17T23:59:59-03:00', 20, [{ producto, cantidad: 2 }]);
    await insertarPedido('2001-06-18T00:00:00-03:00', 2000, [{ producto, cantidad: 200 }]);

    assert.deepEqual(await consultar(LOS_CUATRO, { desde: '2001-06-16', hasta: '2001-06-17' }), {
      facturacion: { facturado: 30, pedidos: 2 },
      cantidadVendidaPorTipo: [{ tipo: 'EXPRESO', unidades: 3 }],
      masVendido: esperarMasVendido(producto, 3),
      ticketPromedio: 15,
    });
  });

  // Los pedidos son de 2000, antes que todos los demás, y se borran al terminar el test.
  test('CA-11: los reportes aceptan un solo extremo', async (t) => {
    const ids: number[] = [];
    t.after(() => db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [ids]));

    // Las cantidades del segundo y el tercer día superan todo lo vendido en la base, para que
    // el más vendido sea un producto de prueba.
    const { rows: vendidas } = await db.query<{ unidades: number }>(
      'SELECT COALESCE(SUM(cantidad), 0)::int AS unidades FROM pedido_items'
    );
    const muchas = vendidas[0].unidades + 10;
    const primero = await insertarProducto('ca11_primero', 'espresso');
    const segundo = await insertarProducto('ca11_segundo', 'filtrado');
    const tercero = await insertarProducto('ca11_tercero', 'pasteleria');
    ids.push(
      await insertarPedido('2000-06-01T12:00:00-03:00', 300, [{ producto: primero, cantidad: 3 }])
    );
    ids.push(
      await insertarPedido('2000-06-02T12:00:00-03:00', 500, [
        { producto: segundo, cantidad: muchas },
      ])
    );
    ids.push(
      await insertarPedido('2000-06-03T12:00:00-03:00', 700, [
        { producto: tercero, cantidad: muchas * 2 },
      ])
    );

    const soloHasta = await consultar(LOS_CUATRO, { hasta: '2000-06-02' });
    assert.deepEqual(soloHasta, {
      facturacion: { facturado: 800, pedidos: 2 },
      cantidadVendidaPorTipo: [
        { tipo: 'FILTRADO', unidades: muchas },
        { tipo: 'EXPRESO', unidades: 3 },
      ],
      masVendido: esperarMasVendido(segundo, muchas),
      ticketPromedio: 400,
    });

    // Lo esperado con `desde` es el total de la base menos el pedido del primer día.
    const { rows: totales } = await db.query<{ total: string; pedidos: number }>(
      'SELECT SUM(total) AS total, COUNT(*)::int AS pedidos FROM pedidos'
    );
    const { rows: porTipo } = await db.query<{ tipo: TipoProducto; unidades: number }>(
      `SELECT pr.tipo, SUM(pi.cantidad)::int AS unidades
         FROM pedido_items pi
         JOIN productos pr ON pr.id = pi.producto_id
        GROUP BY pr.tipo`
    );
    const facturado = Number(totales[0].total) - 300;
    const pedidos = totales[0].pedidos - 1;
    const filas: FilaTipo[] = porTipo
      .map(({ tipo, unidades }) => ({
        tipo: TIPO_GRAPHQL[tipo],
        unidades: tipo === 'espresso' ? unidades - 3 : unidades,
      }))
      .filter(({ unidades }) => unidades > 0)
      .sort((a, b) => b.unidades - a.unidades || a.tipo.localeCompare(b.tipo));

    const soloDesde = await consultar(LOS_CUATRO, { desde: '2000-06-02' });
    assert.deepEqual(soloDesde, {
      facturacion: { facturado: Math.round(facturado), pedidos },
      cantidadVendidaPorTipo: filas,
      masVendido: esperarMasVendido(tercero, muchas * 2),
      ticketPromedio: Math.round(facturado / pedidos),
    });

    assert.deepEqual(
      await consultar(LOS_CUATRO, { desde: null, hasta: '2000-06-02' }),
      soloHasta,
      'desde null es igual que omitirlo'
    );
    assert.deepEqual(
      await consultar(LOS_CUATRO, { desde: '2000-06-02', hasta: null }),
      soloDesde,
      'hasta null es igual que omitirlo'
    );
  });

  test('CA-12: sin filtros, los cuatro reportes devuelven resultados de la fixture conocida', async t => {
    const cliente = await db.pool.connect();
    t.after(async () => {
      try {
        await cliente.query('ROLLBACK');
      } finally {
        cliente.release(true);
      }
    });
    await cliente.query('BEGIN');
    await cliente.query('CREATE TEMP TABLE pedidos (LIKE public.pedidos INCLUDING DEFAULTS) ON COMMIT DROP');
    await cliente.query('CREATE TEMP TABLE pedido_items (LIKE public.pedido_items INCLUDING DEFAULTS) ON COMMIT DROP');
    await cliente.query('CREATE TEMP TABLE productos (LIKE public.productos INCLUDING DEFAULTS) ON COMMIT DROP');

    // IDs explícitos: la fixture no consume las secuencias de las tablas públicas.
    await cliente.query(`
      INSERT INTO productos (id, nombre, tipo) VALUES
        (10, 'Espresso de la fixture', 'espresso'),
        (20, 'Filtrado de la fixture', 'filtrado'),
        (30, 'Torta de la fixture', 'pasteleria')
    `);
    await cliente.query(`
      INSERT INTO pedidos (id, total, estado) VALUES
        (1, 101.25, 'entregado'), (2, 200.50, 'cancelado')
    `);
    await cliente.query(`
      INSERT INTO pedido_items (id, pedido_id, producto_id, cantidad) VALUES
        (1, 1, 20, 4), (2, 1, 30, 2), (3, 2, 10, 3), (4, 2, 10, 1)
    `);

    // Como en gestion-pedidos-limites, las consultas reales usan la conexión de las tablas temporales.
    const consultaAislada = t.mock.method(db.pool, 'query',
      (...args: unknown[]) => Reflect.apply(cliente.query, cliente, args));
    try {
      assert.deepEqual(await consultar(LOS_CUATRO), {
        facturacion: { facturado: 302, pedidos: 2 },
        cantidadVendidaPorTipo: [
          { tipo: 'EXPRESO', unidades: 4 },
          { tipo: 'FILTRADO', unidades: 4 },
          { tipo: 'PASTELERIA', unidades: 2 },
        ],
        masVendido: { id: '10', nombre: 'Espresso de la fixture', tipo: 'EXPRESO', unidades: 4 },
        ticketPromedio: 151,
      });
    } finally {
      consultaAislada.mock.restore();
    }
  });
});
