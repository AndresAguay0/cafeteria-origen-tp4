// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { expect, test, vi } from 'vitest';
import { getOperationAST, parse } from 'graphql';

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
  const {
    sesion,
    consultar,
    fetch,
    dom,
    iniciarPanel,
  } = preparar();

  let entregar!: (respuesta: unknown) => void;

  const usuarios = new Promise<unknown>(resolve => {
    entregar = resolve;
  });

  let verificaciones = 0;

  consultar.mockImplementation(async documento => {
    const nombre =
      getOperationAST(parse(documento))?.name?.value;

    if (nombre === 'ConsultarSesion') {
      verificaciones++;

      if (verificaciones === 1) {
        return {
          yo: {
            id: '9',
            usuario: 'luna',
            nombre: 'Lucía',
            rol: 'ADMIN',
          },
        };
      }

      throw new Error(
        'No se pudo conectar con el servidor.'
      );
    }

    if (nombre === 'ConsultarResumenAdmin') {
      return {
        facturacion: {
          facturado: 0,
          pedidos: 0,
        },
        masVendido: null,
        cantidadVendidaPorTipo: [],
        pedidos: [],
      };
    }

    if (nombre === 'ConsultarUsuariosAdmin') {
      return usuarios;
    }

    throw new Error('Operación inesperada.');
  });

  iniciarPanel();

  await setImmediate();

  const panel =
    dom.querySelector<HTMLElement>('#vista-panel');

  expect(panel?.hidden).toBe(false);

  dom.querySelector<HTMLButtonElement>(
    '[data-vista="usuarios"]'
  )!.click();

  await setImmediate();

  const operaciones = consultar.mock.calls.map(
    ([documento]) =>
      getOperationAST(parse(documento))?.name?.value
  );

  expect(operaciones).toEqual([
    'ConsultarSesion',
    'ConsultarResumenAdmin',
    'ConsultarUsuariosAdmin',
  ]);

  expect(fetch).not.toHaveBeenCalled();

  await sesion.verificar();

  expect(panel?.hidden).toBe(true);

  expect(
    dom.querySelector<HTMLElement>(
      '#reintentar-sesion'
    )?.hidden
  ).toBe(false);

  const privado = 'usuario-privado-anterior';

  entregar({
    usuarios: [{
      id: '4',
      usuario: privado,
      nombre: privado,
      rol: 'CLIENTE',
    }],
  });

  await setImmediate();

  expect(
    dom.querySelector('#tabla-usuarios')?.textContent
  ).not.toContain(privado);

  expect(panel?.hidden).toBe(true);
});
