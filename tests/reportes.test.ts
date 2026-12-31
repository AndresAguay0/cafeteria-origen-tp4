import { test, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  agente, conPedidoFuncional, conSesionFuncional, consultarFuncional, prepararBase, productoFuncionalPorNombre,
} from './helpers';

async function facturar(cookie: string) {
  const { facturacion } = await consultarFuncional<{ facturacion: { facturado: number; pedidos: number } }>(
    'query FacturacionFuncional { facturacion { facturado pedidos } }', {}, cookie,
  );
  return facturacion;
}

async function conVentaBrasil(comprobar: () => Promise<void>) {
  const brasil = await productoFuncionalPorNombre('Espresso Pocillo Brasil');
  await conPedidoFuncional({
    mesaId: 9, cliente: 'Test', items: [{ productoId: brasil.id, cantidad: 2 }],
  }, async pedido => {
    assert.equal(pedido.total, 10040);
    await comprobar();
  });
}

describe('Reportes', () => {
  before(prepararBase);

  test('facturacion devuelve el total facturado y la cantidad de pedidos', () =>
    conSesionFuncional('admin', cookie => conVentaBrasil(async () => {
      const data = await facturar(cookie);
      assert.ok(Number.isSafeInteger(data.facturado) && data.facturado >= 10040);
      assert.ok(Number.isSafeInteger(data.pedidos) && data.pedidos >= 1);
    })));

  test('la facturación crece al crear un pedido y se restaura al retirarlo', () =>
    conSesionFuncional('admin', async cookie => {
      const antes = await facturar(cookie);
      await conVentaBrasil(async () => {
        assert.deepEqual(await facturar(cookie), {
          facturado: antes.facturado + 10040, pedidos: antes.pedidos + 1,
        });
      });
      assert.deepEqual(await facturar(cookie), antes);
    }));

  test('cantidadVendidaPorTipo agrupa por tipo', () =>
    conSesionFuncional('admin', async cookie => {
      const consultar = async () => {
        const { cantidadVendidaPorTipo } = await consultarFuncional<{
          cantidadVendidaPorTipo: { tipo: string; unidades: number }[];
        }>('query CantidadFuncional { cantidadVendidaPorTipo { tipo unidades } }', {}, cookie);
        return Object.fromEntries(cantidadVendidaPorTipo.map(({ tipo, unidades }) => [tipo, unidades]));
      };
      const antes = await consultar();
      await conVentaBrasil(async () => {
        assert.deepEqual(await consultar(), { ...antes, EXPRESO: (antes.EXPRESO ?? 0) + 2 });
      });
    }));

  test('masVendido devuelve un producto con ventas', () =>
    conSesionFuncional('admin', cookie => conVentaBrasil(async () => {
      const { masVendido } = await consultarFuncional<{
        masVendido: { id: string; nombre: string; unidades: number } | null;
      }>('query MasVendidoFuncional { masVendido { id nombre unidades } }', {}, cookie);
      assert.ok(masVendido);
      assert.match(masVendido.id, /^[1-9][0-9]*$/);
      assert.ok(masVendido.nombre);
      assert.ok(Number.isSafeInteger(masVendido.unidades) && masVendido.unidades >= 2);
    })));

  test('reportePorOrigen filtra por Brasil y refleja su venta', () =>
    conSesionFuncional('admin', async cookie => {
      const consultar = () => consultarFuncional<{
        reportePorOrigen: { variedad: string; producto: string; unidades: number; facturado: number }[];
      }>(`query VentasBrasil($origen: String!) {
        reportePorOrigen(origen: $origen) { variedad producto unidades facturado }
      }`, { origen: 'Brasil' }, cookie);
      const nombre = 'Espresso Pocillo Brasil';
      const antes = (await consultar()).reportePorOrigen.find(fila => fila.producto === nombre);
      await conVentaBrasil(async () => {
        const { reportePorOrigen } = await consultar();
        assert.ok(reportePorOrigen.every(fila => fila.variedad === 'Brasil'));
        assert.deepEqual(reportePorOrigen.find(fila => fila.producto === nombre), {
          variedad: 'Brasil', producto: nombre,
          unidades: (antes?.unidades ?? 0) + 2,
          facturado: (antes?.facturado ?? 0) + 10040,
        });
      });
    }));
});

describe('Sitio web', () => {
  test('la página principal se sirve', async () => {
    const res = await agente().get('/');
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('Origen'));
  });

  test('el panel de administración se sirve', async () => {
    const res = await agente().get('/admin.html');
    assert.equal(res.status, 200);
  });

  test('GET /api/salud responde ok', async () => {
    const res = await agente().get('/api/salud');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });
});
