// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { expect, test, vi } from 'vitest';

type Sesion = {
  suscribir(receptor: (aviso: { estado: string }) => void): () => void;
  verificar(): Promise<void>;
};

function preparar() {
  const leer = (ruta: string) => readFileSync(resolve('src/public', ruta), 'utf8');
  const dom = new DOMParser().parseFromString(leer('admin.html'), 'text/html');
  const consultar = vi.fn<(operacion: string) => Promise<unknown>>();
  const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise<Response>(() => {}));
  const contexto = createContext({ document: dom, consultar, fetch, location, URLSearchParams });
  runInContext('globalThis.window = globalThis', contexto);
  runInContext(leer('js/sesion.js'), contexto, { filename: 'sesion.js' });
  const sesion: Sesion = contexto.sesion;

  function iniciarPanel() {
    runInContext(leer('js/admin.js'), contexto, { filename: 'admin.js' });
    if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  }
  return { sesion, consultar, fetch, dom, iniciarPanel };
}

test('CA-1: verificar desde el primer aviso comparte la consulta inicial', async () => {
  const { sesion, consultar } = preparar();
  consultar.mockResolvedValue({ yo: null });
  let verificacion: Promise<void> | undefined;
  let primerAviso = true;
  const cancelar = sesion.suscribir(() => {
    if (!primerAviso) return;
    primerAviso = false;
    verificacion = sesion.verificar();
  });
  expect(verificacion).toBeDefined();
  await verificacion;
  cancelar();
  expect(consultar).toHaveBeenCalledTimes(1);
});

test('CA-5: una respuesta tardía de usuarios no repone datos privados tras perder la verificación', async () => {
  const { sesion, consultar, fetch, dom, iniciarPanel } = preparar();
  consultar.mockResolvedValueOnce({
    yo: { id: '9', usuario: 'luna', nombre: 'Lucía', rol: 'ADMIN' },
  }).mockRejectedValueOnce(new Error('No se pudo conectar con el servidor.'));

  let entregar!: (respuesta: Response) => void;
  const usuarios = new Promise<Response>(resolve => { entregar = resolve; });
  fetch.mockImplementation(url =>
    String(url) === '/api/admin/usuarios' ? usuarios : new Promise<Response>(() => {})
  );
  iniciarPanel();
  await setImmediate();
  expect(fetch.mock.calls.some(([url]) => String(url) === '/api/admin/usuarios')).toBe(true);
  const panel = dom.querySelector<HTMLElement>('#vista-panel');
  expect(panel?.hidden).toBe(false);

  await sesion.verificar();
  expect(panel?.hidden).toBe(true);
  expect(dom.querySelector<HTMLElement>('#reintentar-sesion')?.hidden).toBe(false);
  const privado = 'usuario-privado-anterior';
  entregar(Response.json({ usuarios: [{ id: 4, username: privado, rol: 'cliente' }] }));
  // Dejar terminar la lectura del JSON y los callbacks del panel antes de inspeccionar el DOM.
  await setImmediate();
  expect(dom.querySelector('#tabla-usuarios')?.textContent).not.toContain(privado);
  expect(panel?.hidden).toBe(true);
});
