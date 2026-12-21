import { expect, test } from '@playwright/test';
import { datos, observar, origenDelCaso, seguimiento } from './pedidos';

type Producto = { id: string; nombre: string; precio: number };
type Confirmacion = { id: string; estado: string; mesa: { numero: number }; total: number };
const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });

test('CA-11: el visitante pide dos productos y verifica el carrito, la confirmación y el seguimiento',
  async ({ page, baseURL }) => {
    const origen = origenDelCaso('cliente.e2e.ts', baseURL);
    const red = observar(page, origen);
    const [sesion, catalogo] = await Promise.all([
      red.esperar('ConsultarSesion'),
      red.esperar('ObtenerCatalogo'),
      page.goto(origen + '/index.html'),
    ]);
    expect(await datos(sesion)).toEqual({ yo: null });
    const { productos } = await datos<{ productos: Producto[] }>(catalogo);
    const carrito = page.locator('#carrito');
    const filas = carrito.locator('.cart-item');
    const vacio = carrito.getByText('El carrito está vacío.', { exact: true });
    await expect(vacio).toBeVisible();

    const seleccion = [
      { nombre: 'Muffin de chocolate', cantidad: 2 },
      { nombre: 'Porción de torta selva negra', cantidad: 1 },
    ].map(({ nombre, cantidad }) => {
      const producto = productos.find(p => p.nombre === nombre);
      if (!producto || !Number.isInteger(producto.precio) || producto.precio <= 0) {
        throw new Error('Producto de prueba ausente o inválido.');
      }
      expect(producto.id).toMatch(/^[1-9]\d*$/);
      return { productoId: producto.id, nombre, cantidad, subtotal: producto.precio * cantidad };
    });
    expect(new Set(seleccion.map(p => p.productoId)).size).toBe(2);
    for (const { nombre, cantidad } of seleccion) {
      const tarjeta = page.locator('.product-card').filter({
        has: page.getByRole('heading', { name: nombre, exact: true }),
      });
      const agregar = tarjeta.getByRole('button', { name: 'Agregar', exact: true });
      for (let i = 0; i < cantidad; i++) await agregar.click();
    }
    await expect(filas).toHaveCount(2);
    for (const { nombre, cantidad } of seleccion) {
      const fila = filas.filter({ has: page.getByText(nombre, { exact: true }) });
      await expect(fila.locator('.cart-item-name')).toBeVisible();
      const unidades = fila.locator('.qty-control span');
      await expect(unidades).toBeVisible();
      await expect(unidades).toHaveText(String(cantidad));
    }

    const formulario = page.locator('#form-pedido');
    await formulario.locator('#pedido-mesa').fill('4');
    await formulario.locator('#pedido-cliente').fill('Ana');
    expect(red.cantidad('CrearPedido')).toBe(0);
    const [respuesta] = await Promise.all([
      red.esperar('CrearPedido'),
      formulario.getByRole('button', { name: 'Enviar pedido a la barra', exact: true }).click(),
    ]);
    expect(respuesta.request().postDataJSON().variables).toEqual({
      input: {
        mesaId: 4, cliente: 'Ana',
        items: seleccion.map(({ productoId, cantidad }) => ({ productoId, cantidad })),
      },
    });
    const { crearPedido } = await datos<{ crearPedido: Confirmacion }>(respuesta);
    const total = seleccion.reduce((suma, item) => suma + item.subtotal, 0);
    expect(crearPedido).toEqual({
      id: expect.stringMatching(/^[1-9]\d*$/), estado: 'PENDIENTE', mesa: { numero: 4 }, total,
    });
    const { id } = crearPedido;
    const aviso = page.locator('#pedido-respuesta');
    await expect(aviso).toBeVisible();
    await expect(aviso).toHaveText(`¡Pedido #${id} recibido! Pendiente. Mesa 4. Total ${pesos.format(total)}.`);
    await expect(vacio).toBeVisible();
    await expect(filas).toHaveCount(0);
    await expect(page.locator('#resumen-carrito li')).toHaveCount(0);

    const detalle = await seguimiento(page, red, id, 'PENDIENTE');
    const renglones = detalle.getByRole('listitem');
    await expect(renglones).toHaveCount(2);
    for (const { nombre, cantidad, subtotal } of seleccion) {
      const texto = `${nombre} × ${cantidad}`;
      const renglon = renglones.filter({ has: page.getByText(texto, { exact: true }) });
      await expect(renglon.getByText(texto, { exact: true })).toBeVisible();
      await expect(renglon.getByText(pesos.format(subtotal), { exact: true })).toBeVisible();
    }
    const importe = detalle.locator('.summary-total strong');
    await expect(importe).toBeVisible();
    await expect(importe).toHaveText(pesos.format(total));
    expect(red.cantidad('CrearPedido')).toBe(1);
  });
