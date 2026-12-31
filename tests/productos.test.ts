import { test, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { consultarFuncional, prepararBase, productoFuncionalPorNombre } from './helpers';
import type { FiltroProductos } from '../src/graphql/generated/types';
import { calcularPrecio } from '../src/catalogo';
import { query } from '../src/db';

type Fila = {
  id: string; nombre: string; tipo: string; precio: number; variedad: { nombre: string } | null;
  gramosCafe: number | null; precioBase: number; precioPorGramo: number;
};
const campos = 'id nombre tipo precio gramosCafe precioBase precioPorGramo variedad { nombre }';
async function listar(filtro?: FiltroProductos) {
  const { productos } = await consultarFuncional<{ productos: Fila[] }>(`query CatalogoFuncional($filtro: FiltroProductos) {
    productos(filtro: $filtro) { ${campos} }
  }`, { filtro });
  assert.ok(Array.isArray(productos));
  return productos;
}
function detalle(id: string) {
  return consultarFuncional<{ producto: Fila | null }>(`query DetalleProductoFuncional($id: ID!) {
    producto(id: $id) { ${campos} }
  }`, { id });
}

describe('Catálogo de productos', () => {
  before(async () => {
    await prepararBase();
  });

  test('productos devuelve el catálogo completo', async () => {
    const productos = await listar();
    assert.ok(Array.isArray(productos));
    assert.equal(productos.length, 20, 'el catálogo tiene 20 productos');
  });

  test('el catálogo incluye café de los tres orígenes y pastelería', async () => {
    const productos = await listar();
    const nombres = productos.map(p => p.nombre);

    assert.ok(nombres.includes('Espresso Pocillo Colombia'));
    assert.ok(nombres.includes('Filtrado Taza grande Etiopía'));
    assert.ok(nombres.includes('Muffin de chocolate'));
    assert.ok(nombres.includes('Porción de torta selva negra'));
  });

  test('productos filtrados por espresso devuelve los 9 espressos', async () => {
    const productos = await listar({ tipo: 'EXPRESO' });
    assert.equal(productos.length, 9);
    assert.ok(productos.every(p => p.tipo === 'EXPRESO'));
  });

  test('productos filtrados por pastelería devuelve 2 productos', async () => {
    const productos = await listar({ tipo: 'PASTELERIA' });
    assert.equal(productos.length, 2);
  });

  test('productos filtra por Colombia', async () => {
    const productos = await listar({ origen: 'Colombia' });
    assert.equal(productos.length, 6, '3 tamaños de espresso + 3 de filtrado');
    assert.ok(productos.every(p => p.variedad?.nombre === 'Colombia'));
  });

  test('el precio final se calcula como costo del café + precio base', async () => {
    const productos = await listar();
    const producto = productos.find(p => p.nombre === 'Espresso Pocillo Brasil');

    // 18 g x $140 + $2500 de precio base
    assert.ok(producto);
    assert.equal(producto.precio, 5020);
    assert.equal(producto.precio, calcularPrecio({
      gramos: producto.gramosCafe, precio_base: producto.precioBase, precio_por_gramo: producto.precioPorGramo,
    }));
  });

  test('los precios del parcial se respetan en todo el catálogo', async () => {
    const productos = await listar();
    const porNombre: Record<string, number> = {};
    productos.forEach(p => { porNombre[p.nombre] = Number(p.precio); });

    assert.equal(porNombre['Espresso Pocillo Brasil'], 5020);
    assert.equal(porNombre['Espresso Taza grande Etiopía'], 11140);
    assert.equal(porNombre['Filtrado Pocillo Brasil'], 4040);
    assert.equal(porNombre['Filtrado Taza grande Etiopía'], 9200);
    assert.equal(porNombre['Muffin de chocolate'], 2500);
    assert.equal(porNombre['Porción de torta selva negra'], 4200);
  });

  test('producto por ID devuelve el detalle', async () => {
    const brasil = await productoFuncionalPorNombre('Espresso Pocillo Brasil');
    const { producto } = await detalle(brasil.id);
    assert.ok(producto);
    assert.equal(producto.id, brasil.id);
    assert.equal(producto.tipo, 'EXPRESO');
  });

  test('producto por un ID inexistente devuelve null sin errores', async () => {
    const id = '2147483647';
    const ausente = await query('SELECT id FROM productos WHERE id = $1', [id]);
    assert.equal(ausente.rows.length, 0);
    assert.deepEqual(await detalle(id), { producto: null });
  });
});
