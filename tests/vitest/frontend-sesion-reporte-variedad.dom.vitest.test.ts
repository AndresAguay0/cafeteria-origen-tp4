// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { expect, test } from 'vitest';

test('CA-20: cerrar sesión limpia el origen del reporte antes de que ingrese otro administrador', async () => {
  const leer = (ruta: string) => readFileSync('src/public/' + ruta, 'utf8');
  const dom = new DOMParser().parseFromString(leer('admin.html'), 'text/html');
  const primera = { id: '7', usuario: 'luna', nombre: null, rol: 'ADMIN' };
  const segunda = { id: '8', usuario: 'sol', nombre: null, rol: 'ADMIN' };
  const consultar = async (documento: string) => {
    if (documento.includes('ConsultarSesion')) return { yo: primera };
    if (documento.includes('CerrarSesion')) return { logout: true };
    if (documento.includes('IniciarSesion')) return { login: segunda };
    throw new Error('Operación inesperada');
  };
  // Las cargas de las tablas no intervienen en el filtro escrito por el usuario.
  const fetch = () => new Promise<Response>(() => {});
  const contexto = createContext({ document: dom, location, URLSearchParams, consultar, fetch });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/admin.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  await setImmediate();

  const campo = (id: string) => dom.querySelector<HTMLInputElement>('#' + id)!;
  function abrirReportes(usuario: string) {
    expect(dom.getElementById('admin-user')?.textContent).toContain(usuario);
    expect(dom.getElementById('vista-panel')?.hidden).toBe(false);
    dom.querySelector<HTMLButtonElement>('[data-vista="reportes"]')!.click();
    expect(campo('reporte-variedad').closest('[data-panel="reportes"].is-active')).not.toBeNull();
  }

  abrirReportes(primera.usuario);
  campo('reporte-variedad').value = 'Origen privado de la primera cuenta';
  campo('reporte-variedad').dispatchEvent(new Event('input', { bubbles: true }));
  dom.getElementById('btn-logout')!.click();
  await setImmediate();
  expect(dom.getElementById('vista-login')?.hidden).toBe(false);
  expect.soft(campo('reporte-variedad').value, 'Al confirmar el cierre').toBe('');

  campo('login-usuario').value = segunda.usuario;
  campo('login-password').value = randomUUID();
  dom.getElementById('form-login')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await setImmediate();
  abrirReportes(segunda.usuario);
  expect(campo('reporte-variedad').value, 'Al abrir reportes con otra cuenta').toBe('');
});
