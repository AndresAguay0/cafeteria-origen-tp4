import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { crearSesionTp4, datosGraphql, enviarGraphql, enviarLoginRest, escribirTp4, tokenCsrf } from './transporte-csrf-tp4';
import type { ClienteTp4 } from './transporte-csrf-tp4';

type Metodo = keyof ClienteTp4;
type Peticion = ReturnType<ClienteTp4[Metodo]>;
type Respuesta = Awaited<Peticion>;

interface Envio {
  metodo: Metodo;
  ruta: string;
  cabeceras: Record<string, string>;
  cuerpo?: Record<string, unknown>;
  redirecciones?: number;
}

const cookie = 'sid=sesion-del-doble';
const token = 'token-del-doble';
const autenticada = { modo: 'autenticado', cookie: () => cookie, origen: 'http://127.0.0.1:49152' } as const;
const anonima = { modo: 'anónimo' } as const;
const json = (body: unknown, status = 200) => ({ status, body, type: 'application/json' });

function doble(responder: (envio: Envio) => Respuesta) {
  const envios: Envio[] = [];
  const preparar = (metodo: Metodo) => (ruta: string): Peticion => {
    const envio: Envio = { metodo, ruta, cabeceras: {} };
    const peticion: Peticion = {
      set(nombre, valor) { envio.cabeceras[nombre] = valor; return this; },
      send(cuerpo) { envio.cuerpo = cuerpo; return this; },
      redirects(maximo) { envio.redirecciones = maximo; return this; },
      then(exito, fallo) {
        envios.push(envio);
        return Promise.resolve().then(() => responder(envio)).then(exito, fallo);
      },
    };
    return peticion;
  };
  const cliente: ClienteTp4 = {
    post: preparar('post'), put: preparar('put'), patch: preparar('patch'), delete: preparar('delete'),
  };
  return { cliente, envios };
}

function consultaEsperada(cookieEnviada?: string, origen?: string): Envio {
  const cabeceras: Envio['cabeceras'] = { 'Content-Type': 'application/json' };
  if (cookieEnviada !== undefined) cabeceras.Cookie = cookieEnviada;
  if (origen !== undefined) cabeceras.Origin = origen;
  return {
    metodo: 'post', ruta: '/graphql', cabeceras, redirecciones: 0,
    cuerpo: { operationName: 'ObtenerCsrfToken', query: 'query ObtenerCsrfToken { csrfToken }' },
  };
}

describe('Adaptación TP4 · Transporte aislado', () => {
  test('CA-66: solicita el token una sola vez con la misma cookie', async () => {
    const { cliente, envios } = doble(() => json({ data: { csrfToken: token } }));
    assert.ok(await tokenCsrf(cliente, cookie) === token, 'El lector debe conservar el valor recibido.');
    assert.deepEqual(envios, [consultaEsperada(cookie)]);
  });

  test('CA-67: devuelve null explícito y cancela la escritura sin sesión', async () => {
    for (const cookieEnviada of [undefined, cookie]) {
      const { cliente, envios } = doble(() => json({ data: { csrfToken: null } }));
      assert.equal(await tokenCsrf(cliente, cookieEnviada), null);
      await assert.rejects(escribirTp4(cliente, 'post', '/api/pedidos', {
        modo: 'autenticado', cookie: () => cookieEnviada,
      }), /requiere la misma sesión/);
      assert.deepEqual(envios, [consultaEsperada(cookieEnviada), consultaEsperada(cookieEnviada)]);
    }
  });

  const respuestasInvalidas = [
    ['error de transporte', () => { throw new Error(cookie); }],
    ['estado distinto de 200', () => json({ data: { csrfToken: token } }, 302)],
    ['cuerpo ilegible', () => ({ ...json('<html>'), type: 'text/html' })],
    ['JSON malformado', () => { throw new SyntaxError(token); }],
    ['errors con datos', () => json({ data: { csrfToken: token }, errors: [{ message: cookie }] })],
    ['data ausente', () => json({})],
    ['data null', () => json({ data: null })],
    ['campo ausente', () => json({ data: {} })],
    ['campo de tipo inválido', () => json({ data: { csrfToken: 123 } })],
    ['cadena vacía', () => json({ data: { csrfToken: '' } })],
    ['cadena en blanco', () => json({ data: { csrfToken: ' \t' } })],
  ] satisfies [string, () => Respuesta][];

  for (const [variante, responder] of respuestasInvalidas) {
    test(`CA-68: cancela ante ${variante}`, async () => {
      const { cliente, envios } = doble(responder);
      await assert.rejects(escribirTp4(cliente, 'post', '/api/pedidos', autenticada), (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /GraphQL/);
        assert.ok(!error.message.includes(cookie) && !error.message.includes(token));
        assert.equal(error.cause, undefined);
        return true;
      });
      assert.deepEqual(envios, [consultaEsperada(cookie, autenticada.origen)]);
    });
  }

  for (const metodo of ['post', 'put', 'patch', 'delete'] as const) {
    test(`CA-69: conserva la sesión y el transporte de ${metodo.toUpperCase()}`, async () => {
      const ruta = '/api/pedidos/7?mesa=1&orden=asc';
      const cuerpo = metodo === 'delete' ? undefined : { estado: 'preparando', datos: { id: 7 } };
      const cuerpoEsperado = structuredClone(cuerpo);
      const responder = (envio: Envio) => envio.ruta === '/graphql' ? json({ data: { csrfToken: token } }) : json({});
      const { cliente, envios } = doble(responder);
      await escribirTp4(cliente, metodo, ruta, autenticada, cuerpo);
      assert.deepEqual(envios, [consultaEsperada(cookie, autenticada.origen), {
        metodo, ruta, redirecciones: 0,
        cabeceras: { Cookie: cookie, Origin: autenticada.origen, 'X-CSRF-Token': token },
        ...(cuerpoEsperado === undefined ? {} : { cuerpo: cuerpoEsperado }),
      }]);

      for (const cookieFinal of [undefined, 'sid=otra-sesion', `${cookie}; sid=duplicada`]) {
        let vigente: string | undefined = cookie;
        const perdida = doble(envio => { vigente = cookieFinal; return responder(envio); });
        await assert.rejects(escribirTp4(perdida.cliente, metodo, ruta, {
          ...autenticada, cookie: () => vigente,
        }, cuerpo), /requiere la misma sesión/);
        assert.deepEqual(perdida.envios, [consultaEsperada(cookie, autenticada.origen)]);
      }

      const sinToken = doble(() => json({ data: { csrfToken: null } }));
      await assert.rejects(escribirTp4(sinToken.cliente, metodo, ruta, autenticada, cuerpo), /requiere la misma sesión/);
      assert.deepEqual(sinToken.envios, [consultaEsperada(cookie, autenticada.origen)]);
    });
  }

  test('CA-70: envía directamente login REST inicial y repetido', async () => {
    const { cliente, envios } = doble(() => json({}));
    for (const cookieEnviada of [undefined, cookie]) {
      assert.equal((await enviarLoginRest(cliente, 'usuario-doble', 'clave-doble', cookieEnviada)).status, 200);
    }
    const esperado = {
      metodo: 'post', ruta: '/api/auth/login', redirecciones: 0, cuerpo: { username: 'usuario-doble', password: 'clave-doble' },
    };
    assert.deepEqual(envios, [{ ...esperado, cabeceras: {} }, { ...esperado, cabeceras: { Cookie: cookie } }]);
  });

  test('CA-70: envía directamente alta y PATCH anónimos', async () => {
    const alta = { mesa: '1', cliente: 'Doble', items: [{ productoId: 1, cantidad: 1 }] };
    const cambio = { estado: 'preparando' };
    const { cliente, envios } = doble(envio => envio.metodo === 'post' ? json({ id: 7 }, 201) : json(cambio));
    const respuesta = await escribirTp4(cliente, 'post', '/api/pedidos', anonima, alta);
    assert.equal(respuesta.status, 201);
    assert.deepEqual(respuesta.body, { id: 7 });
    assert.equal((await escribirTp4(cliente, 'patch', '/api/pedidos/7/estado', anonima, cambio)).status, 200);
    assert.deepEqual(envios, [
      { metodo: 'post', ruta: '/api/pedidos', redirecciones: 0, cabeceras: {}, cuerpo: alta },
      { metodo: 'patch', ruta: '/api/pedidos/7/estado', redirecciones: 0, cabeceras: {}, cuerpo: cambio },
    ]);
  });

  test('CA-70: envía directamente las operaciones GraphQL JSON de sesión', async () => {
    const login = {
      query: 'mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { usuario } }',
      operationName: 'Login', variables: { usuario: 'usuario-doble', contrasena: 'clave-doble' },
    };
    const yo = { query: 'query Yo { yo { usuario } }', operationName: 'Yo' };
    const logout = { query: 'mutation Logout { logout }', operationName: 'Logout' };
    const respuestas = [{ login: { usuario: 'usuario-doble' } }, { yo: { usuario: 'usuario-doble' } }, { logout: true }];
    let indiceRespuesta = 0;
    const { cliente, envios } = doble(() => json({ data: respuestas[indiceRespuesta++] }));
    const flujos = [[login, undefined], [yo, cookie], [logout, cookie]] as const;
    for (const [indice, [cuerpo, cookieEnviada]] of flujos.entries()) {
      assert.deepEqual(datosGraphql(await enviarGraphql(cliente, cuerpo, cookieEnviada)), respuestas[indice]);
    }
    assert.deepEqual(envios, [login, yo, logout].map((cuerpo, indice) => ({
      ...consultaEsperada(indice === 0 ? undefined : cookie), cuerpo,
    })));
  });

  test('CA-69: cancela si Set-Cookie altera la identidad durante la consulta', async () => {
    const bajas = [
      ['sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'],
      [`${cookie}; Path=/; Max-Age=0`],
      ['sid=otra-sesion; Path=/'],
      [`${cookie}; Path=/`, 'sid=duplicada; Path=/'],
    ];
    for (const cambios of bajas) {
      const { cliente, envios } = doble(envio => envio.ruta === '/api/auth/login'
        ? { ...json({}), headers: { 'set-cookie': [`${cookie}; Path=/; Secure; HttpOnly`] } }
        : { ...json({ data: { csrfToken: token } }), headers: { 'set-cookie': cambios } });
      const sesion = crearSesionTp4(cliente, autenticada.origen);
      await sesion.login('usuario-doble', 'clave-doble');
      await assert.rejects(sesion.escribir('post', '/api/pedidos', {}), /requiere la misma sesión/);
      assert.deepEqual(envios.slice(1), [consultaEsperada(cookie, autenticada.origen)]);
    }
  });

  test('CA-70: conserva solo la identidad explícita entre login, escrituras y logout', async () => {
    const reemplazo = 'sid=sesion-reemplazada';
    const vencimiento = 'sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
    const iniciar = (sid: string) => ({ ...json({}), headers: { 'set-cookie': [`${sid}; Path=/; Secure; HttpOnly`] } });
    const respuestas = [iniciar(cookie), json({}, 401), iniciar(reemplazo), json({}, 201),
      json({ data: { csrfToken: token } }), { ...json({}), headers: { 'set-cookie': [vencimiento] } },
      json({ data: { csrfToken: null } }),
    ];
    const { cliente, envios } = doble(() => {
      const respuesta = respuestas.shift();
      assert.ok(respuesta);
      return respuesta;
    });
    const sesion = crearSesionTp4(cliente, autenticada.origen);
    await sesion.login('usuario-doble', 'clave-doble');
    assert.equal((await sesion.login('usuario-doble', 'incorrecta')).status, 401);
    await sesion.login('usuario-doble', 'clave-doble');
    await escribirTp4(cliente, 'post', '/api/pedidos', anonima, {});
    await sesion.escribir('post', '/api/auth/logout', {});
    await assert.rejects(sesion.escribir('post', '/api/pedidos', {}), /requiere la misma sesión/);
    assert.deepEqual(envios.slice(0, 3).map(({ ruta, cabeceras }) => ({ ruta, cabeceras })), [
      { ruta: '/api/auth/login', cabeceras: {} },
      { ruta: '/api/auth/login', cabeceras: { Cookie: cookie } },
      { ruta: '/api/auth/login', cabeceras: { Cookie: cookie } },
    ]);
    assert.deepEqual(envios.slice(3), [
      { metodo: 'post', ruta: '/api/pedidos', cabeceras: {}, redirecciones: 0, cuerpo: {} },
      consultaEsperada(reemplazo, autenticada.origen),
      { metodo: 'post', ruta: '/api/auth/logout', cuerpo: {}, redirecciones: 0,
        cabeceras: { Cookie: reemplazo, Origin: autenticada.origen, 'X-CSRF-Token': token } },
      consultaEsperada(undefined, autenticada.origen),
    ]);
  });
});
