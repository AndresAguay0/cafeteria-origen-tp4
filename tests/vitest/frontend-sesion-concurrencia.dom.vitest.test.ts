// @vitest-environment jsdom

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { getOperationAST, parse } from 'graphql';
import { expect, test, vi } from 'vitest';

const cuenta = { id: '7', usuario: 'luna', nombre: 'Lucía', rol: 'ADMIN' };
const otra = { ...cuenta, id: '8', usuario: 'sol', nombre: 'Sofía' };

type Aviso = {
  estado: string;
  identidad: typeof cuenta | null;
  generacion: number;
  operacion: string | null;
};

type Sesion = {
  suscribir(fn: (aviso: Aviso) => void): () => void;
  verificar(): Promise<void>;
  iniciar(usuario: string, clave: string): Promise<void>;
  cerrar(): Promise<void>;
  informarError(origen: number, error: Error): void | Promise<void>;
};

const error = (code: string, mensaje = 'Acceso denegado.') =>
  Object.assign(new Error(mensaje), { extensions: { code } });

function diferir<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: Error) => void;

  const promesa = new Promise<T>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });

  return { promesa, resolver, rechazar };
}

async function abrir(pagina: 'admin' | 'index', yo: typeof cuenta | null) {
  const leer = (ruta: string) =>
    readFileSync('src/public/' + ruta, 'utf8');

  const dom = new DOMParser().parseFromString(
    leer(pagina + '.html'),
    'text/html',
  );

  const el = (id: string) => dom.getElementById(id)!;

  const campo = (id: string) =>
    dom.querySelector<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('#' + id)!;

  const enviar = (id: string) =>
    el(id).dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      }),
    );

  const consultar = vi
    .fn<(documento: string, variables?: unknown) => Promise<unknown>>()
    .mockResolvedValueOnce({ yo })
    .mockRejectedValue(new Error('Consulta inesperada'));

  const datos = new Map([['preferencia', 'conservar']]);

  const localStorage = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, valor: string) => datos.set(k, valor),
    removeItem: (k: string) => datos.delete(k),
    clear: vi.fn(() => datos.clear()),
  };

  const location = {
    search: '',
    reload: vi.fn(),
  };

  const pedidos: unknown[] = [];

  const fetch = vi.fn<typeof globalThis.fetch>(
    async (url, opciones) => {
      if (pagina === 'index') {
        if ((opciones?.method?.toUpperCase() ?? 'GET') !== 'GET') {
          return Response.json(
            { error: 'Transporte inesperado' },
            { status: 400 },
          );
        }

        if (String(url) === '/api/comentarios') {
          return Response.json({ comentarios: [] });
        }
      }

      return new Promise<Response>(() => {});
    },
  );

  function cliente(...args: Parameters<typeof consultar>) {
    const operacion = getOperationAST(parse(args[0]));
    const nombre = operacion?.name?.value;

    if (
      pagina === 'admin' &&
      operacion?.operation === 'query' &&
      nombre === 'ConsultarResumenAdmin'
    ) {
      return Promise.resolve({
        facturacion: {
          facturado: 0,
          pedidos: 0,
        },
        masVendido: null,
        cantidadVendidaPorTipo: [],
        pedidos: [],
      });
    }

    if (
      pagina === 'index' &&
      operacion?.operation === 'query' &&
      nombre === 'ObtenerCatalogo'
    ) {
      return Promise.resolve({
        productos: [
          {
            id: '3',
            nombre: 'Cortado',
            tipo: 'EXPRESO',
            precio: 500,
            tamanio: null,
            variedad: null,
            descripcion: null,
          },
        ],
      });
    }

    if (
      pagina === 'index' &&
      operacion?.operation === 'mutation' &&
      nombre === 'CrearPedido'
    ) {
      pedidos.push(structuredClone(args[1]));

      return Promise.resolve({
        crearPedido: {
          id: '42',
          estado: 'PENDIENTE',
          mesa: { numero: 4 },
          total: 500,
        },
      });
    }

    return consultar(...args);
  }

  const contexto = createContext({
    document: dom,
    location,
    localStorage,
    URLSearchParams,
    consultar: cliente,
    fetch,
  });

  runInContext('globalThis.window = globalThis', contexto);

  for (const archivo of [
    'sesion',
    pagina === 'admin' ? 'admin' : 'app',
  ]) {
    runInContext(
      leer('js/' + archivo + '.js'),
      contexto,
      { filename: archivo },
    );
  }

  if (dom.readyState === 'loading') {
    dom.dispatchEvent(new Event('DOMContentLoaded'));
  }

  const sesion: Sesion = contexto.sesion;
  const avisos: Aviso[] = [];

  sesion.suscribir(a => avisos.push(a));

  const actual = () => avisos[avisos.length - 1];

  await setImmediate();

  expect(actual().identidad).toEqual(yo);
  expect(actual().estado).toBe(
    yo ? 'autenticada' : 'anonima',
  );

  consultar.mockClear();

  const entrar = dom.querySelector<HTMLButtonElement>(
    '#form-login button[type="submit"]',
  )!;

  const salir = dom.querySelector<HTMLButtonElement>(
    '#btn-logout',
  )!;

  function completarLogin() {
    if (pagina === 'index') {
      dom.querySelector<HTMLButtonElement>(
        '.acceso-sesion',
      )!.click();
    }

    campo('login-usuario').value = cuenta.usuario;
    campo('login-password').value = randomUUID();
  }

  async function iniciar(identidad = cuenta) {
    consultar.mockResolvedValueOnce({
      login: identidad,
    });

    await sesion.iniciar(
      identidad.usuario,
      randomUUID(),
    );

    expect(actual().identidad).toEqual(identidad);
  }

  async function cerrar() {
    consultar.mockResolvedValueOnce({ logout: true });

    await sesion.cerrar();

    expect(actual().estado).toBe('anonima');
  }

  return {
    dom,
    el,
    campo,
    enviar,
    consultar,
    fetch,
    pedidos,
    datos,
    localStorage,
    location,
    sesion,
    actual,
    avisos,
    entrar,
    salir,
    completarLogin,
    iniciar,
    cerrar,
  };
}

const paginas = ['admin', 'index'] as const;
const marca = '<em data-prueba>Texto & público</em>';

for (const pagina of paginas) {
  test(
    'CA-23: ' + pagina + ' muestra la identidad literalmente',
    async () => {
      const v = await abrir(pagina, {
        ...cuenta,
        nombre: marca,
      });

      const zona = v.el(
        pagina === 'admin'
          ? 'admin-user'
          : 'estado-sesion',
      );

      expect(zona.closest('[hidden]')).toBeNull();
      expect(zona.textContent).toContain(marca);
      expect(
        v.dom.querySelector('[data-prueba]'),
      ).toBeNull();
    },
  );

  test(
    'CA-23: ' + pagina + ' muestra solo el mensaje público como texto',
    async () => {
      const v = await abrir(pagina, null);

      const fallo = Object.assign(
        error('UNAUTHENTICATED', marca),
        {
          stack: 'TRAZA_PRIVADA',
          sql: 'SQL_PRIVADO',
        },
      );

      v.consultar.mockRejectedValueOnce(fallo);

      v.completarLogin();
      v.entrar.click();

      await setImmediate();

      expect(
        v.el('login-feedback').closest('[hidden]'),
      ).toBeNull();

      expect(
        v.el('login-feedback').textContent,
      ).toContain(marca);

      expect(
        v.dom.querySelector('[data-prueba]'),
      ).toBeNull();

      expect(v.dom.body.textContent).not.toMatch(
        /TRAZA_PRIVADA|SQL_PRIVADO|Error: <em/,
      );
    },
  );
}

const borrador = 'Mi opinión personal';

async function prepararTrabajo() {
  const v = await abrir('index', null);

  const agregar = () =>
    v.dom.querySelector<HTMLButtonElement>(
      '.btn-agregar',
    )!.click();

  agregar();

  v.campo('pedido-mesa').value = '4';
  v.campo('pedido-cliente').value = 'Ana';

  v.enviar('form-pedido');

  await setImmediate();

  expect(v.pedidos).toHaveLength(1);

  expect(v.pedidos[0]).toStrictEqual({
    input: {
      mesaId: 4,
      cliente: 'Ana',
      items: [
        {
          productoId: '3',
          cantidad: 1,
        },
      ],
    },
  });

  expect(
    v.fetch.mock.calls.filter(
      ([, opciones]) =>
        (opciones?.method?.toUpperCase() ?? 'GET') !== 'GET',
    ),
  ).toHaveLength(0);

  expect(
    v.el('pedido-feedback').textContent,
  ).toContain('#42');

  v.dom.querySelector<HTMLButtonElement>(
    '[data-tipo="espresso"]',
  )!.click();

  (v.campo('filtro-variedad') as HTMLSelectElement)
    .selectedIndex = 1;

  v.campo('filtro-variedad').dispatchEvent(
    new Event('change'),
  );

  await setImmediate();

  agregar();
  agregar();

  v.campo('pedido-mesa').value = '8';
  v.campo('pedido-cliente').value = 'Inés';

  v.campo('resena-texto').value = borrador;

  v.campo('resena-texto').dispatchEvent(
    new Event('input', { bubbles: true }),
  );

  v.campo('resena-calificacion').value = '3';

  v.campo('resena-calificacion').dispatchEvent(
    new Event('change', { bubbles: true }),
  );

  const persistido = JSON.parse(
    v.datos.get('origen.carrito')!,
  );

  expect(persistido).toMatchObject([
    { cantidad: 2 },
  ]);

  function publico() {
    expect(v.location.reload).not.toHaveBeenCalled();

    expect(
      v.localStorage.clear,
    ).not.toHaveBeenCalled();

    expect(
      v.datos.get('preferencia'),
    ).toBe('conservar');

    expect(
      JSON.parse(v.datos.get('origen.carrito')!),
    ).toEqual(persistido);

    expect(
      v.el('carrito')
        .querySelector('.qty-control span')
        ?.textContent,
    ).toBe('2');

    expect(
      v.dom.querySelector('.chip.is-active')
        ?.getAttribute('data-tipo'),
    ).toBe('espresso');

    expect(
      (v.campo('filtro-variedad') as HTMLSelectElement)
        .selectedIndex,
    ).toBe(1);

    expect(
      v.el('pedido-feedback').textContent,
    ).toContain('#42');

    expect(
      v.campo('pedido-mesa').value,
    ).toBe('8');

    expect(
      v.campo('pedido-cliente').value,
    ).toBe('Inés');

    expect(
      [...v.datos.values()].join(''),
    ).not.toContain(borrador);

    expect(v.pedidos).toHaveLength(1);

    expect(
      v.fetch.mock.calls.filter(
        ([, opciones]) =>
          (opciones?.method?.toUpperCase() ?? 'GET') !== 'GET',
      ),
    ).toHaveLength(0);

    expect(
      v.consultar.mock.calls
        .map(([doc]) => doc)
        .join(' '),
    ).not.toMatch(/rese[nñ]a|comentario/i);
  }

  function recuperado() {
    expect(
      v.el('resena-texto').closest('[hidden]'),
    ).toBeNull();

    expect(
      v.campo('resena-texto').value,
    ).toBe(borrador);

    expect(
      v.campo('resena-calificacion').value,
    ).toBe('3');
  }

  return { ...v, publico, recuperado };
}

test(
  'CA-24: conserva el trabajo anónimo tras rechazo y primer login, y borra el borrador al salir',
  async () => {
    const v = await prepararTrabajo();

    v.consultar.mockRejectedValueOnce(
      error('UNAUTHENTICATED'),
    );

    await v.sesion.iniciar(
      cuenta.usuario,
      randomUUID(),
    );

    expect(v.actual().estado).toBe('anonima');

    v.publico();
    v.recuperado();

    await v.iniciar();

    v.publico();
    v.recuperado();

    await v.cerrar();

    v.publico();

    expect(
      v.campo('resena-texto').value,
    ).toBe('');

    expect(
      v.campo('resena-calificacion').value,
    ).not.toBe('3');

    await v.iniciar();

    expect(
      v.campo('resena-texto').value,
    ).toBe('');

    expect(
      v.campo('resena-calificacion').value,
    ).not.toBe('3');
  },
);

for (const causa of [
  'expiración',
  'fallo de verificación',
]) {
  for (const destino of [cuenta, otra]) {
    test(
      'CA-24: ' + causa + ' y recuperación con ' + destino.usuario,
      async () => {
        const v = await prepararTrabajo();

        await v.iniciar();

        if (causa === 'expiración') {
          await v.sesion.informarError(
            v.actual().generacion,
            error('UNAUTHENTICATED'),
          );

          expect(
            v.actual().estado,
          ).toBe('anonima');
        } else {
          v.consultar.mockRejectedValueOnce(
            new Error('Sin conexión'),
          );

          await v.sesion.verificar();

          expect(
            v.actual().estado,
          ).toBe('no-verificada');
        }

        v.publico();

        if (
          !v.el('resena-texto').closest('[hidden]')
        ) {
          expect(
            v.campo('resena-texto').value,
          ).toBe('');
        }

        if (
          !v.el('resena-calificacion').closest('[hidden]')
        ) {
          expect(
            v.campo('resena-calificacion').value,
          ).not.toBe('3');
        }

        if (causa === 'expiración') {
          await v.iniciar(destino);
        } else {
          v.consultar.mockResolvedValueOnce({
            yo: destino,
          });

          await v.sesion.verificar();

          expect(
            v.actual().identidad,
          ).toEqual(destino);
        }

        v.publico();

        if (destino.id === cuenta.id) {
          v.recuperado();
        } else {
          expect(
            v.campo('resena-texto').value,
          ).toBe('');

          expect(
            v.campo('resena-calificacion').value,
          ).not.toBe('3');

          v.consultar.mockResolvedValueOnce({
            yo: cuenta,
          });

          await v.sesion.verificar();

          expect(
            v.actual().identidad,
          ).toEqual(cuenta);

          expect(
            v.campo('resena-texto').value,
          ).toBe('');
        }
      },
    );
  }
}

for (const pagina of paginas) {
  for (const op of ['login', 'logout']) {
    const login = op === 'login';

    test(
      'CA-25: ' + pagina + ' bloquea ambos controles e indica ' + op + ' hasta finalizar',
      async () => {
        const v = await abrir(
          pagina,
          login ? null : cuenta,
        );

        const espera = diferir<unknown>();

        v.consultar.mockReturnValueOnce(
          espera.promesa,
        );

        if (login) v.completarLogin();

        const boton = login ? v.entrar : v.salir;

        expect(
          boton.closest('[hidden]'),
        ).toBeNull();

        expect(boton.disabled).toBe(false);

        boton.click();

        await setImmediate();

        expect(
          v.consultar.mock.calls[0][0],
        ).toMatch(
          login ? /IniciarSesion/ : /CerrarSesion/,
        );

        expect.soft(
          v.entrar.matches(':disabled'),
        ).toBe(true);

        expect.soft(
          v.salir.matches(':disabled'),
        ).toBe(true);

        const copia = v.dom.body.cloneNode(
          true,
        ) as HTMLElement;

        copia.querySelectorAll('[hidden]')
          .forEach(n => n.remove());

        expect.soft(copia.textContent).toMatch(
          login
            ? /iniciando|ingresando|entrando|autenticando/i
            : /cerrando|saliendo/i,
        );

        // Tras el éxito, la mutación opuesta ya sería válida si se hubiera encolado.
        const intentos = [
          v.sesion.iniciar(
            otra.usuario,
            randomUUID(),
          ),
          v.sesion.cerrar(),
        ];

        expect(
          v.consultar,
        ).toHaveBeenCalledTimes(1);

        espera.resolver(
          login
            ? { login: cuenta }
            : { logout: true },
        );

        await Promise.all(intentos);
        await setImmediate();

        expect(
          v.consultar,
        ).toHaveBeenCalledTimes(1);

        expect(v.actual().estado).toBe(
          login ? 'autenticada' : 'anonima',
        );

        if (!login) v.completarLogin();

        const siguiente = login
          ? v.salir
          : v.entrar;

        expect(
          siguiente.closest('[hidden]'),
        ).toBeNull();

        expect(
          siguiente.matches(':disabled'),
        ).toBe(false);
      },
    );

    test(
      'CA-25: ' + pagina + ' ignora doble clic, envío implícito y llamadas cruzadas durante ' + op,
      async () => {
        const v = await abrir(
          pagina,
          login ? null : cuenta,
        );

        const espera = diferir<unknown>();

        v.consultar.mockReturnValueOnce(
          espera.promesa,
        );

        if (login) v.completarLogin();

        const boton = login ? v.entrar : v.salir;

        boton.click();
        boton.click();

        // jsdom no realiza la acción nativa de Enter.
        // Forzar el submit incluso con controles deshabilitados.
        v.campo('login-usuario').value =
          cuenta.usuario;

        v.campo('login-password').value =
          randomUUID();

        expect(
          v.enviar('form-login'),
        ).toBe(false);

        const intentos = [
          v.sesion.iniciar(
            cuenta.usuario,
            randomUUID(),
          ),
          v.sesion.cerrar(),
        ];

        expect(
          v.consultar,
        ).toHaveBeenCalledTimes(1);

        expect(
          v.consultar.mock.calls[0][0],
        ).toMatch(
          login ? /IniciarSesion/ : /CerrarSesion/,
        );

        espera.rechazar(
          login
            ? error('UNAUTHENTICATED')
            : new Error('Sin conexión'),
        );

        await setImmediate();
        await Promise.all(intentos);

        expect(
          v.consultar,
        ).toHaveBeenCalledTimes(1);

        expect(
          v.actual().operacion,
        ).toBeNull();

        if (login) {
          expect(
            v.entrar.matches(':disabled'),
          ).toBe(false);

          v.consultar.mockResolvedValueOnce({
            login: cuenta,
          });

          v.completarLogin();
          v.entrar.click();
        } else {
          expect(
            v.actual().estado,
          ).toBe('no-verificada');

          v.consultar.mockResolvedValueOnce({
            yo: cuenta,
          });

          v.el('reintentar-sesion').click();

          await setImmediate();

          expect(
            v.salir.matches(':disabled'),
          ).toBe(false);

          v.consultar.mockResolvedValueOnce({
            logout: true,
          });

          v.salir.click();
        }

        await setImmediate();

        expect(v.actual().estado).toBe(
          login ? 'autenticada' : 'anonima',
        );

        expect(
          v.consultar,
        ).toHaveBeenCalledTimes(login ? 2 : 3);
      },
    );
  }
}

for (const op of ['login', 'logout']) {
  test(
    'CA-25: verificar no inicia ni encola yo durante ' + op,
    async () => {
      const login = op === 'login';

      const v = await abrir(
        'admin',
        login ? null : cuenta,
      );

      const espera = diferir<unknown>();

      v.consultar.mockReturnValueOnce(
        espera.promesa,
      );

      const mutacion = login
        ? v.sesion.iniciar(
            cuenta.usuario,
            randomUUID(),
          )
        : v.sesion.cerrar();

      const intentos = [
        v.sesion.verificar(),
        v.sesion.verificar(),
      ];

      expect.soft(
        v.consultar,
      ).toHaveBeenCalledTimes(1);

      espera.resolver(
        login
          ? { login: cuenta }
          : { logout: true },
      );

      await Promise.all([
        mutacion,
        ...intentos,
      ]);

      await setImmediate();

      expect(
        v.consultar,
      ).toHaveBeenCalledTimes(1);

      expect(v.actual().estado).toBe(
        login ? 'autenticada' : 'anonima',
      );
    },
  );
}

type Vista = Awaited<ReturnType<typeof abrir>>;

function consultaPrivada(v: Vista) {
  const panel = v.el('form-conexion')
    .closest('[data-panel]')!;

  const nombre = panel.getAttribute('data-panel');

  v.dom.querySelector<HTMLButtonElement>(
    `[data-vista="${nombre}"]`
  )!.click();

  const espera = diferir<unknown>();

  v.consultar.mockReturnValueOnce(espera.promesa);

  v.campo('conexion-host').value = 'ejemplo.test';

  v.enviar('form-conexion');

  expect(v.consultar.mock.calls.at(-1)?.[0])
    .toContain('ProbarConexionAdmin');

  expect(v.consultar.mock.calls.at(-1)?.[1])
    .toEqual({ host: 'ejemplo.test' });

  expect(v.fetch).not.toHaveBeenCalled();

  expect(v.el('salida-conexion').textContent)
    .toContain('Probando');

  return espera;
}

function respuestaConexion(salida: string) {
  return {
    probarConexion: {
      comando: 'ping ejemplo.test',
      salida,
      error: null,
    },
  };
}

function finalizarPrivada(
  espera: ReturnType<typeof consultaPrivada>,
  exito: boolean,
  codigo = 'BAD_USER_INPUT'
) {
  if (exito) {
    espera.resolver(
      respuestaConexion('Resultado de la consulta')
    );
  } else {
    espera.rechazar(
      error(codigo, 'Error de la consulta')
    );
  }
}

for (const exito of [true, false]) {
  const tipo = exito ? 'éxito' : 'error';

  test('CA-26: el panel sí presenta el ' + tipo + ' privado vigente', async () => {
    const v = await abrir('admin', cuenta);

    finalizarPrivada(consultaPrivada(v), exito);

    await setImmediate();

    expect(v.el('salida-conexion').textContent)
      .toContain(
        exito
          ? 'Resultado de la consulta'
          : 'No se pudo realizar la prueba de conexión.'
      );
  });

  for (const cambio of [
    'cierre',
    'otra cuenta',
    'mismo ID',
    'pérdida de permisos',
  ]) {
    test(
      'CA-26: ignora ' + tipo + ' privado tardío tras ' + cambio,
      async () => {
        const v = await abrir('admin', cuenta);

        const origen = v.actual().generacion;

        const vieja = consultaPrivada(v);

        let vigente:
          | ReturnType<typeof consultaPrivada>
          | undefined;

        if (cambio === 'pérdida de permisos') {
          const mozo = {
            ...cuenta,
            rol: 'MOZO',
          };

          v.consultar.mockResolvedValueOnce({
            yo: mozo,
          });

          await v.sesion.informarError(
            origen,
            error('FORBIDDEN'),
          );

          expect(
            v.actual().identidad,
          ).toEqual(mozo);

          expect(
            v.el('vista-panel').hidden,
          ).toBe(true);
        } else {
          await v.cerrar();

          if (cambio !== 'cierre') {
            await v.iniciar(
              cambio === 'mismo ID'
                ? cuenta
                : otra,
            );

            vigente = consultaPrivada(v);
          }
        }

        expect(
          v.actual().generacion,
        ).toBeGreaterThan(origen);

        if (!vigente) {
          expect(
            v.el('salida-conexion').textContent,
          ).toBe('');
        }

        const avisos = v.avisos.length;
        const panel = v.dom.body.innerHTML;

        const consultas =
          v.consultar.mock.calls.length;

        finalizarPrivada(vieja, exito, 'FORBIDDEN');

        await setImmediate();

        expect(
          v.dom.body.innerHTML,
        ).toBe(panel);

        if (!exito) {
          await v.sesion.informarError(
            origen,
            error('UNAUTHENTICATED'),
          );

          await v.sesion.informarError(
            origen,
            error('FORBIDDEN'),
          );
        }

        expect(v.avisos).toHaveLength(avisos);

        expect(
          v.consultar,
        ).toHaveBeenCalledTimes(consultas);

        expect(
          v.dom.body.innerHTML,
        ).toBe(panel);

        if (vigente) {
          vigente.resolver(
            respuestaConexion('Respuesta vigente'),
          );

          await setImmediate();

          expect(
            v.el('salida-conexion').textContent,
          ).toContain('Respuesta vigente');
        }
      },
    );
  }
}

for (const resultado of ['éxito', 'error']) {
  test(
    'CA-26: el ' + resultado + ' anterior y su finalización no liberan un login posterior',
    async () => {
      const v = await abrir('admin', cuenta);

      const privada = consultaPrivada(v);
      const cierre = diferir<unknown>();
      const yo = diferir<unknown>();
      const login = diferir<unknown>();

      v.consultar.mockImplementation(
        async documento => {
          if (documento.includes('CerrarSesion')) {
            return cierre.promesa;
          }

          if (documento.includes('ConsultarSesion')) {
            return yo.promesa;
          }

          if (documento.includes('IniciarSesion')) {
            return login.promesa;
          }

          throw new Error('Operación inesperada');
        },
      );

      const salida = v.sesion.cerrar();

      const verificacion = v.sesion.verificar();

      cierre.resolver({ logout: true });

      await salida;

      expect(
        v.actual().estado,
      ).toBe('anonima');

      const inicio = v.sesion.iniciar(
        otra.usuario,
        randomUUID(),
      );

      expect(
        v.consultar.mock.calls.at(-1)?.[0],
      ).toContain('IniciarSesion');

      expect(
        v.actual().operacion,
      ).toBeTruthy();

      const llamadas =
        v.consultar.mock.calls.length;

      const avisos = v.avisos.length;

      const pantalla = v.dom.body.innerHTML;

      // Hay una respuesta privada real pendiente incluso si se bloquea yo en origen.
      finalizarPrivada(privada, resultado === 'éxito', 'FORBIDDEN');

      if (
        v.consultar.mock.calls.some(
          ([doc]) =>
            doc.includes('ConsultarSesion'),
        )
      ) {
        if (resultado === 'éxito') {
          yo.resolver({ yo: cuenta });
        } else {
          yo.rechazar(
            new Error('Sin conexión'),
          );
        }
      }

      await setImmediate();

      expect.soft(
        v.avisos,
      ).toHaveLength(avisos);

      expect.soft(
        v.dom.body.innerHTML === pantalla,
      ).toBe(true);

      expect.soft(
        v.entrar.matches(':disabled'),
      ).toBe(true);

      const cruzadas = [
        v.sesion.cerrar(),
        v.sesion.iniciar(
          cuenta.usuario,
          randomUUID(),
        ),
      ];

      expect.soft(
        v.consultar,
      ).toHaveBeenCalledTimes(llamadas);

      login.resolver({ login: otra });

      await Promise.all([
        inicio,
        verificacion,
        ...cruzadas,
      ]);

      await setImmediate();

      expect(
        v.consultar,
      ).toHaveBeenCalledTimes(llamadas);

      expect(
        v.actual().identidad,
      ).toEqual(otra);

      expect(
        v.el('salida-conexion').textContent,
      ).toBe('');
    },
  );

  test(
    'CA-26: un ' + resultado + ' tardío de yo no restaura una sesión cerrada',
    async () => {
      const v = await abrir('admin', cuenta);

      const salida = diferir<unknown>();
      const consulta = diferir<unknown>();

      v.consultar
        .mockReturnValueOnce(salida.promesa)
        .mockReturnValueOnce(consulta.promesa);

      const cierre = v.sesion.cerrar();

      expect(
        v.consultar.mock.calls[0][0],
      ).toContain('CerrarSesion');

      // Si se impide la consulta concurrente en origen tampoco debe quedar encolada.
      const intento = v.sesion.verificar();

      salida.resolver({ logout: true });

      await cierre;

      expect(
        v.actual().estado,
      ).toBe('anonima');

      const avisos = v.avisos.length;
      const pantalla = v.dom.body.innerHTML;

      if (v.consultar.mock.calls.length > 1) {
        expect(
          v.consultar.mock.calls[1][0],
        ).toContain('ConsultarSesion');

        if (resultado === 'éxito') {
          consulta.resolver({ yo: cuenta });
        } else {
          consulta.rechazar(
            new Error('Sin conexión'),
          );
        }
      }

      await intento;

      expect(
        v.actual().estado,
      ).toBe('anonima');

      expect(
        v.avisos,
      ).toHaveLength(avisos);

      expect(
        v.dom.body.innerHTML,
      ).toBe(pantalla);
    },
  );
}