import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { datos, observar, origenDelCaso, seguimiento } from './pedidos';

async function crearPendiente(request: APIRequestContext, origen: string) {
  const enviar = (query: string, variables = {}) => request.post(origen + '/graphql', {
    data: { query, variables }, maxRedirects: 0, maxRetries: 0,
  });
  // Query.productos limita el catálogo público a productos activos.
  const catalogo = await datos<{ productos: { id: string }[] }>(
    await enviar('query ProductoParaBarra { productos(limit: 1) { id } }'),
  );
  expect(catalogo.productos).toHaveLength(1);
  const productoId = catalogo.productos[0].id;
  expect(productoId).toMatch(/^[1-9]\d*$/);
  const respuesta = await enviar(`
    mutation PrepararPedidoBarra($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id estado items { producto { id } cantidad } }
    }`, { input: { items: [{ productoId, cantidad: 1 }] } });
  const { crearPedido } = await datos<{ crearPedido: { id: string } }>(respuesta);
  expect(crearPedido).toMatchObject({
    id: expect.stringMatching(/^[1-9]\d*$/), estado: 'PENDIENTE',
    items: [{ producto: { id: productoId }, cantidad: 1 }],
  });
  return crearPedido.id;
}

async function contadores(page: Page, pendientes: number, preparacion: number) {
  for (const [columna, cantidad] of [['pendientes', pendientes], ['preparacion', preparacion]] as const) {
    const contador = page.locator('#barra-total-' + columna);
    await expect(contador).toBeVisible();
    await expect(contador).toHaveText(`${cantidad} pedidos visibles`);
  }
}

test('CA-12: la barista completa su propio pedido y el seguimiento público muestra Listo',
  async ({ page, request, browser, baseURL }) => {
    const origen = origenDelCaso('barra.e2e.ts', baseURL);
    const clave = process.env.TEST_BARISTA_PASSWORD;
    if (!clave) throw new Error('Falta la credencial de barra.');
    const id = await crearPendiente(request, origen);
    const red = observar(page, origen);
    await page.goto(origen + '/barra.html');
    await expect(page).toHaveURL(origen + '/barra.html');
    const login = page.locator('#barra-login');
    await login.locator('#barra-usuario').fill('testing_barista');
    await login.locator('#barra-contrasena').fill(clave);
    const [sesion] = await Promise.all([
      red.esperar('IniciarSesion'),
      login.getByRole('button', { name: 'Iniciar sesión' }).click(),
    ]);
    expect(await datos(sesion)).toMatchObject({ login: { usuario: 'testing_barista', rol: 'BARISTA' } });

    const tarjeta = (columna: string, estado: string) =>
      page.locator('#barra-' + columna).getByRole('article').filter({
        has: page.getByRole('heading', { name: `Pedido #${id} — ${estado}`, exact: true }),
      });
    const pendiente = tarjeta('pendientes', 'Pendiente');
    const preparando = tarjeta('preparacion', 'En preparación');
    await expect(pendiente).toBeVisible();
    await contadores(page, 1, 0);

    async function avanzar(estado: 'EN_PREPARACION' | 'LISTO') {
      const comenzar = estado === 'EN_PREPARACION';
      const origenPedido = comenzar ? pendiente : preparando;
      const name = comenzar ? 'Comenzar preparación' : 'Marcar como listo';
      const anteriores = comenzar ? 0 : 1;
      expect(red.cantidad('CambiarEstadoBarra')).toBe(anteriores);
      // Ignorar sondeos anteriores al cambio y esperar la lectura posterior al clic.
      const [cambio, cola] = await Promise.all([
        red.esperar('CambiarEstadoBarra'),
        red.esperar('ConsultarBarra', () => red.cantidad('CambiarEstadoBarra') > anteriores),
        origenPedido.getByRole('button', { name, exact: true }).click(),
      ]);
      expect(cambio.request().postDataJSON().variables).toEqual({ id, estado });
      expect(await datos(cambio)).toEqual({ cambiarEstadoPedido: { id, estado } });
      expect(await datos(cola)).toMatchObject({
        pendientes: [], enPreparacion: comenzar ? [{ id, estado }] : [],
      });
      await expect(page.locator('#barra-actualizar')).toBeEnabled();
      await expect(page.locator('#barra-mensaje')).toHaveText(`Pedido #${id} actualizado.`);
      await contadores(page, 0, comenzar ? 1 : 0);
      expect(red.cantidad('CambiarEstadoBarra')).toBe(anteriores + 1);
    }

    await avanzar('EN_PREPARACION');
    await expect(pendiente).toHaveCount(0);
    await expect(preparando).toBeVisible();
    await avanzar('LISTO');
    for (const columna of ['pendientes', 'preparacion']) {
      const lista = page.locator('#barra-' + columna);
      await expect(lista.getByText('No hay pedidos en esta columna.')).toBeVisible();
      await expect(lista.locator('article')).toHaveCount(0);
    }

    const publico = await browser.newContext({ acceptDownloads: false });
    try {
      const visitante = await publico.newPage();
      const redPublica = observar(visitante, origen);
      const [anonima] = await Promise.all([
        redPublica.esperar('ConsultarSesion'),
        visitante.goto(origen + '/index.html'),
      ]);
      expect(await datos(anonima)).toEqual({ yo: null });
      await seguimiento(visitante, redPublica, id, 'LISTO');
      expect(red.cantidad('CambiarEstadoBarra')).toBe(2);
    } finally {
      await publico.close();
    }
  });
