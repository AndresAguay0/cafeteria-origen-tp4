// @vitest-environment jsdom

import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate } from 'node:timers/promises';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

type Aviso = {
  estado: string;
  identidad: {
    id: string;
    usuario: string;
    nombre: string;
    rol: string;
  } | null;
  generacion: number;
  motivo: string;
  mensaje: string;
  operacion: string | null;
};

async function abrirCuenta(
  pagina = 'index.html',
  rol = 'CLIENTE',
  estado = 'autenticada'
) {
  const dom = new DOMParser().parseFromString(
    readFileSync('src/public/' + pagina, 'utf8'),
    'text/html'
  );

  const aviso: Aviso = {
    estado,
    identidad: estado === 'autenticada'
      ? {
          id: '7',
          usuario: 'luna',
          nombre: 'Lucía',
          rol,
        }
      : null,
    generacion: 1,
    motivo: 'consulta',
    mensaje: '',
    operacion: null,
  };

  let receptor: ((aviso: Aviso) => void) | undefined;

  const consultar = vi.fn<
    (documento: string, variables?: object) => Promise<unknown>
  >().mockResolvedValue({
    cambiarMiContrasena: { id: '7' },
  });

  const sesion = {
    suscribir: vi.fn(
      (callback: (aviso: Aviso) => void) => {
        receptor = callback;
        callback(aviso);
        return () => undefined;
      }
    ),
    verificar: vi.fn(),
    iniciar: vi.fn(),
    cerrar: vi.fn(),
    informarError: vi.fn(),
  };

  const fetch = vi.fn();

  function avisar(cambios: Partial<Aviso>) {
    receptor?.({ ...aviso, ...cambios });
  }

  const ruta = 'src/public/js/cuenta.js';

  if (existsSync(ruta)) {
    runInNewContext(
      readFileSync(ruta, 'utf8'),
      { document: dom, consultar, sesion, fetch }
    );

    if (dom.readyState === 'loading') {
      dom.dispatchEvent(new Event('DOMContentLoaded'));
    }
  }

  await setImmediate();

  function elemento<T extends HTMLElement>(
    selector: string
  ): T {
    const nodo = dom.querySelector<T>(selector);

    if (!nodo) {
      throw new Error('Falta el elemento ' + selector);
    }

    return nodo;
  }

  function enviar(nueva: string) {
    elemento<HTMLInputElement>(
      '#nueva-password'
    ).value = nueva;

    elemento('#form-password').dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      })
    );
  }

  return {
    dom,
    consultar,
    sesion,
    fetch,
    avisar,
    elemento,
    enviar,
  };
}

test.each([
  'CLIENTE',
  'MOZO',
  'BARISTA',
  'ADMIN',
])(
  'CA-31: %s puede acceder a su cuenta propia',
  async rol => {
    for (const pagina of ['index.html', 'admin.html']) {
      const vista = await abrirCuenta(pagina, rol);

      const cuenta = vista.elemento('#vista-cuenta');

      expect(cuenta.hidden).toBe(false);

      expect(
        cuenta.closest('#vista-panel, [data-panel]')
      ).toBeNull();

      expect(
        vista.dom.querySelector(
          'script[src$="/cuenta.js"]'
        )
      ).not.toBeNull();

      expect(vista.consultar)
        .not.toHaveBeenCalled();
    }
  }
);

test('CA-31: una sesión anónima no puede cambiar la contraseña', async () => {
  const vista = await abrirCuenta(
    'index.html',
    'CLIENTE',
    'anonima'
  );

  expect(
    vista.elemento('#vista-cuenta').hidden
  ).toBe(true);

  vista.enviar('ClaveSimulada42!');

  expect(vista.consultar)
    .not.toHaveBeenCalled();

  expect(vista.fetch)
    .not.toHaveBeenCalled();
});

test('CA-32: envía únicamente la contraseña sin modificarla', async () => {
  const vista = await abrirCuenta();

  const nueva = '  ClaveSimulada42!  ';

  vista.enviar(nueva);

  await setImmediate();

  expect(vista.consultar)
    .toHaveBeenCalledTimes(1);

  const [documento, variables] =
    vista.consultar.mock.calls[0];

  expect(
    getOperationAST(parse(documento))?.name?.value
  ).toBe('CambiarMiContrasena');

  expect(variables).toEqual({ nueva });

  expect(vista.fetch)
    .not.toHaveBeenCalled();

  expect(vista.sesion.verificar)
    .toHaveBeenCalledTimes(1);

  expect(vista.sesion.iniciar)
    .not.toHaveBeenCalled();
});

test.each([
  { cambiarMiContrasena: { id: '99' } },
  { cambiarMiContrasena: null },
  {},
])(
  'CA-32: no confirma un resultado inválido %j',
  async resultado => {
    const vista = await abrirCuenta();

    vista.consultar.mockResolvedValueOnce(resultado);

    vista.enviar('ClaveSimulada42!');

    await setImmediate();

    expect(
      vista.elemento('#password-feedback').textContent
    ).not.toMatch(/contraseña actualizada/i);

    expect(
      vista.elemento<HTMLInputElement>(
        '#nueva-password'
      ).value
    ).toBe('');

    expect(vista.consultar)
      .toHaveBeenCalledTimes(1);
  }
);

test.each([
  'exito',
  'rechazo',
  'red',
])(
  'CA-33: elimina la contraseña después de %s sin reintentar',
  async resultado => {
    const vista = await abrirCuenta();

    const nueva = 'ClaveSimulada42!';

    if (resultado === 'rechazo') {
      vista.consultar.mockRejectedValueOnce(
        Object.assign(new Error('Error de validación'), {
          extensions: { code: 'BAD_USER_INPUT' },
        })
      );
    }

    if (resultado === 'red') {
      vista.consultar.mockRejectedValueOnce(
        new Error('Error de conexión')
      );
    }

    vista.enviar(nueva);

    await setImmediate();

    expect(
      vista.elemento<HTMLInputElement>(
        '#nueva-password'
      ).value
    ).toBe('');

    expect(
      vista.elemento('#password-feedback').textContent
    ).not.toContain(nueva);

    expect(vista.consultar)
      .toHaveBeenCalledTimes(1);

    expect(vista.sesion.iniciar)
      .not.toHaveBeenCalled();
  }
);

test('CA-33: descarta la respuesta después de cambiar de identidad', async () => {
  const vista = await abrirCuenta();

  let resolver!: (valor: unknown) => void;

  vista.consultar.mockImplementationOnce(
    () => new Promise(resolve => {
      resolver = resolve;
    })
  );

  vista.enviar('ClaveSimulada42!');

  vista.avisar({
    estado: 'anonima',
    identidad: null,
    generacion: 2,
    motivo: 'logout',
  });

  resolver({
    cambiarMiContrasena: { id: '7' },
  });

  await setImmediate();

  expect(
    vista.elemento('#vista-cuenta').hidden
  ).toBe(true);

  expect(
    vista.elemento<HTMLInputElement>(
      '#nueva-password'
    ).value
  ).toBe('');

  expect(vista.sesion.verificar)
    .not.toHaveBeenCalled();
});