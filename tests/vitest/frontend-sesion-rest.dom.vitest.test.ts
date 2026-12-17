// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { expect, test, vi } from 'vitest';

// Regresiones del panel heredado. No acreditan las futuras mutaciones GraphQL.
const identidad = { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'ADMIN' };
type Aviso = { estado: string; identidad: typeof identidad | null };
type Sesion = { suscribir(receptor: (aviso: Aviso) => void): () => void };

async function abrirPanel(conSesion: boolean, estadoLogout = 200) {
  const leer = (ruta: string) => readFileSync(resolve('src/public', ruta), 'utf8');
  const dom = new DOMParser().parseFromString(leer('admin.html'), 'text/html');
  const token = randomUUID();
  const consultar = vi.fn(async () => ({ yo: conSesion ? identidad : null }));
  const fetch = vi.fn<typeof globalThis.fetch>(async (url, opciones) => {
    const metodo = opciones?.method ?? 'GET';
    switch (metodo + ' ' + String(url)) {
      case 'POST /api/auth/login':
        conSesion = true;
        return Response.json({
          usuario: { id: 7, username: identidad.usuario, nombre: identidad.nombre, rol: 'admin' },
        });
      case 'GET /api/auth/csrf-token':
        return Response.json({ csrfToken: token, token });
      case 'POST /api/auth/logout':
        if (estadoLogout === 403) {
          return Response.json({ error: 'Token anti-CSRF inválido o faltante.' }, { status: 403 });
        }
        conSesion = false;
        return Response.json({ mensaje: 'Sesión cerrada.' });
      default:
        // Las cargas administrativas no participan en la prueba.
        return new Promise<Response>(() => {});
    }
  });
  const contexto = createContext({ document: dom, location, URLSearchParams, Headers, consultar, fetch });
  runInContext('globalThis.window = globalThis', contexto);
  for (const archivo of ['js/sesion.js', 'js/admin.js']) {
    runInContext(leer(archivo), contexto, { filename: archivo });
  }
  if (dom.readyState === 'loading') dom.dispatchEvent(new Event('DOMContentLoaded'));
  const sesion: Sesion = contexto.sesion;
  const avisos: Aviso[] = [];
  sesion.suscribir(aviso => avisos.push(aviso));
  await setImmediate();
  const actual = () => avisos[avisos.length - 1];
  expect(actual().estado).toBe(conSesion ? 'autenticada' : 'anonima');

  async function salir() {
    dom.querySelector<HTMLButtonElement>('#btn-logout')!.click();
    await setImmediate();
    const envios = fetch.mock.calls.filter(([url, opciones]) =>
      String(url) === '/api/auth/logout' && opciones?.method === 'POST');
    expect(envios).toHaveLength(1);
    return envios[0][1];
  }
  return { dom, actual, salir, token, avisos };
}

test('CA-3: tras el login REST el panel y la sesión compartida reflejan la misma identidad', async () => {
  const { dom, actual } = await abrirPanel(false);
  dom.querySelector<HTMLInputElement>('#login-usuario')!.value = identidad.usuario;
  dom.querySelector<HTMLInputElement>('#login-password')!.value = randomUUID();
  dom.querySelector('form#form-login')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await setImmediate();
  expect(dom.getElementById('vista-panel')?.hidden).toBe(false);
  expect(dom.getElementById('admin-user')?.textContent).toContain(identidad.nombre);
  expect(actual()).toMatchObject({ estado: 'autenticada', identidad });
});

test('CA-19: el cierre REST transitorio envía el token CSRF de la sesión', async () => {
  const { salir, token } = await abrirPanel(true);
  const opciones = await salir();
  const cabecera = new Headers(opciones?.headers).get('x-csrf-token');
  const cuerpo: unknown = typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : null;
  const campo = cuerpo && typeof cuerpo === 'object' && '_csrf' in cuerpo ? cuerpo._csrf : undefined;
  expect(cabecera || campo).toBe(token);
});

test('CA-20: un logout REST rechazado con HTTP 403 no presenta un cierre confirmado', async () => {
  const { dom, salir, avisos } = await abrirPanel(true, 403);
  const inicio = avisos.length;
  await salir();
  expect(avisos.slice(inicio).some(aviso => aviso.estado === 'anonima')).toBe(false);
  expect(dom.getElementById('vista-login')?.hidden).toBe(true);
  expect(dom.body.textContent).not.toMatch(/sesión cerrada|cerraste sesión/i);
});
