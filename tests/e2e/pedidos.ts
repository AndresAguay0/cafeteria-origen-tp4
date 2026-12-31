import { expect, type APIResponse, type Page, type Request, type Response } from '@playwright/test';
import { reserva } from '../../scripts/e2e/reserva';
import { origenLocal } from '../../scripts/e2e/validacion';

export function origenDelCaso(archivo: string, baseURL?: string): string {
  if (!baseURL || !origenLocal(baseURL) || baseURL !== process.env.E2E_ORIGEN ||
      process.env.NODE_ENV !== 'test' || process.env.E2E_LISTADO !== '0' ||
      !process.env.E2E_WS?.startsWith('ws://127.0.0.1:') ||
      process.env.E2E_ARCHIVO !== archivo || !reserva?.archivos.includes(archivo)) {
    throw new Error('Se requiere el lanzador E2E.');
  }
  return baseURL;
}

export async function datos<T>(respuesta: Response | APIResponse): Promise<T> {
  expect(respuesta.ok()).toBe(true);
  const cuerpo: { data?: T; errors?: unknown } = await respuesta.json();
  if (!cuerpo.data || (cuerpo.errors !== undefined &&
      (!Array.isArray(cuerpo.errors) || cuerpo.errors.length !== 0))) {
    throw new Error('Respuesta GraphQL inválida.');
  }
  return cuerpo.data;
}

function operacion(peticion: Request, origen: string): string | undefined {
  if (peticion.method() !== 'POST' || peticion.url() !== origen + '/graphql') return;
  const cuerpo: { query?: string } = peticion.postDataJSON();
  return /^\s*(?:query|mutation)\s+(\w+)/.exec(cuerpo.query ?? '')?.[1];
}

// Contar solicitudes desde antes de navegar, incluso si una queda sin respuesta.
export function observar(page: Page, origen: string) {
  const cantidades = new Map<string, number>();
  page.on('request', peticion => {
    const nombre = operacion(peticion, origen);
    if (nombre) cantidades.set(nombre, (cantidades.get(nombre) ?? 0) + 1);
  });
  return {
    cantidad: (nombre: string) => cantidades.get(nombre) ?? 0,
    esperar(nombre: string, condicion = () => true) {
      return page.waitForResponse(r => condicion() && operacion(r.request(), origen) === nombre);
    },
  };
}

export async function seguimiento(page: Page, red: ReturnType<typeof observar>, id: string,
  estado: 'PENDIENTE' | 'LISTO') {
  const campo = page.locator('#seguimiento-id');
  if (estado === 'PENDIENTE') await expect(campo).toHaveValue(id);
  else await campo.fill(id);
  const [respuesta] = await Promise.all([
    red.esperar('ConsultarPedido'),
    page.locator('#form-seguimiento').getByRole('button', { name: 'Consultar pedido' }).click(),
  ]);
  expect(respuesta.request().postDataJSON().variables).toEqual({ id });
  expect(await datos(respuesta)).toMatchObject({ pedido: { id, estado } });
  const detalle = page.locator('#seguimiento-detalle');
  await expect(detalle.getByRole('heading', { name: `Pedido #${id}`, exact: true })).toBeVisible();
  const texto = estado === 'LISTO' ? 'Listo · Retiro por barra' : 'Pendiente · Mesa 4';
  await expect(detalle.getByText(texto, { exact: true })).toBeVisible();
  return detalle;
}
