import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { altaGraphqlTp4, credencialesGraphqlTp4, estadoGraphqlTp4 } from '../scripts/testing/http-seguridad-tp4';
import { crearSesionTp4, datosGraphql, enviarGraphql, escribirTp4, tokenCsrf } from './transporte-csrf-tp4';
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
      await assert.rejects(escribirTp4(cliente, 'post', '/api/admin/imagenes', {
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
      await assert.rejects(escribirTp4(cliente, 'post', '/api/admin/imagenes', autenticada), (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /GraphQL/);
        assert.ok(!error.message.includes(cookie) && !error.message.includes(token));
        assert.equal(error.cause, undefined);
        return true;
      });
      assert.deepEqual(envios, [consultaEsperada(cookie, autenticada.origen)]);
    });
  }

  test('CA-69: conserva la sesión y el transporte del POST de imágenes', async () => {
    const ruta = '/api/admin/imagenes';
    const cuerpo = { nombre: 'imagen.png', contenidoBase64: 'AA==' };
    const cuerpoEsperado = structuredClone(cuerpo);
    const responder = (envio: Envio) => envio.ruta === '/graphql' ? json({ data: { csrfToken: token } }) : json({});
    const { cliente, envios } = doble(responder);
    await escribirTp4(cliente, 'post', ruta, autenticada, cuerpo);
    assert.deepEqual(envios, [consultaEsperada(cookie, autenticada.origen), {
      metodo: 'post', ruta, redirecciones: 0,
      cabeceras: { Cookie: cookie, Origin: autenticada.origen, 'X-CSRF-Token': token },
      cuerpo: cuerpoEsperado,
    }]);

    for (const cookieFinal of [undefined, 'sid=otra-sesion', cookie + '; sid=duplicada']) {
      let vigente: string | undefined = cookie;
      const perdida = doble(envio => { vigente = cookieFinal; return responder(envio); });
      await assert.rejects(escribirTp4(perdida.cliente, 'post', ruta, {
        ...autenticada, cookie: () => vigente,
      }, cuerpo), /requiere la misma sesión/);
      assert.deepEqual(perdida.envios, [consultaEsperada(cookie, autenticada.origen)]);
    }

    const sinToken = doble(() => json({ data: { csrfToken: null } }));
    await assert.rejects(escribirTp4(sinToken.cliente, 'post', ruta, autenticada, cuerpo), /requiere la misma sesión/);
    assert.deepEqual(sinToken.envios, [consultaEsperada(cookie, autenticada.origen)]);
  });

  test('CA-70: envía directamente el login GraphQL inicial y repetido', async () => {
    const login = credencialesGraphqlTp4('usuario-doble', 'clave-doble');
    const { cliente, envios } = doble(() => json({ data: { login: { usuario: 'usuario-doble' } } }));
    for (const cookieEnviada of [undefined, cookie]) {
      assert.equal((await enviarGraphql(cliente, login, cookieEnviada)).status, 200);
    }
    assert.deepEqual(envios, [undefined, cookie].map(sid => ({ ...consultaEsperada(sid), cuerpo: login })));
  });

  test('CA-70: el alta es pública y el cambio de estado requiere sesión', async () => {
    const alta = altaGraphqlTp4({ mesaId: 1, cliente: 'Doble', items: [{ productoId: '1', cantidad: 1 }] });
    const cambio = estadoGraphqlTp4(7, 'EN_PREPARACION');
    const altaConfirmada = { crearPedido: { id: '7', estado: 'PENDIENTE' } };
    const rechazo = { data: null, errors: [{ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }] };
    const cambioConfirmado = { cambiarEstadoPedido: { id: '7', estado: 'EN_PREPARACION' } };
    const respuestas = [json({ data: altaConfirmada }), json(rechazo), json({ data: cambioConfirmado })];
    const { cliente, envios } = doble(() => {
      const respuesta = respuestas.shift();
      assert.ok(respuesta);
      return respuesta;
    });
    assert.deepEqual(datosGraphql(await enviarGraphql(cliente, alta)), altaConfirmada);
    assert.deepEqual((await enviarGraphql(cliente, cambio)).body, rechazo);
    assert.deepEqual(datosGraphql(await enviarGraphql(cliente, cambio, cookie)), cambioConfirmado);
    assert.deepEqual(envios, [
      { ...consultaEsperada(), cuerpo: alta },
      { ...consultaEsperada(), cuerpo: cambio },
      { ...consultaEsperada(cookie), cuerpo: cambio },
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
      const { cliente, envios } = doble(envio => envio.cuerpo?.operationName === 'LoginTp4'
        ? { ...json({ data: { login: { usuario: 'usuario-doble' } } }), headers: { 'set-cookie': [`${cookie}; Path=/; Secure; HttpOnly`] } }
        : { ...json({ data: { csrfToken: token } }), headers: { 'set-cookie': cambios } });
      const sesion = crearSesionTp4(cliente, autenticada.origen);
      await sesion.login('usuario-doble', 'clave-doble');
      await assert.rejects(sesion.escribir('post', '/api/admin/imagenes', {}), /requiere la misma sesión/);
      assert.deepEqual(envios.slice(1), [consultaEsperada(cookie, autenticada.origen)]);
    }
  });

  test('CA-70: conserva solo la identidad explícita entre login, escrituras y logout', async () => {
    const reemplazo = 'sid=sesion-reemplazada';
    const vencimiento = 'sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
    const iniciar = (sid: string) => ({
      ...json({ data: { login: { usuario: 'usuario-doble' } } }),
      headers: { 'set-cookie': [sid + '; Path=/; Secure; HttpOnly'] },
    });
    const fallo = { data: null, errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] };
    const logout = { query: 'mutation Logout { logout }', operationName: 'Logout' };
    const respuestas = [iniciar(cookie), json(fallo), iniciar(reemplazo),
      json({ data: { csrfToken: token } }), json({}, 201),
      { ...json({ data: { logout: true } }), headers: { 'set-cookie': [vencimiento] } },
      json({ data: { csrfToken: null } }),
    ];
    const { cliente, envios } = doble(() => {
      const respuesta = respuestas.shift();
      assert.ok(respuesta);
      return respuesta;
    });
    const sesion = crearSesionTp4(cliente, autenticada.origen);
    await sesion.login('usuario-doble', 'clave-doble');
    assert.deepEqual((await sesion.login('usuario-doble', 'incorrecta')).body, fallo);
    await sesion.login('usuario-doble', 'clave-doble');
    await sesion.escribir('post', '/api/admin/imagenes', {});
    assert.deepEqual(datosGraphql(await sesion.operar(logout)), { logout: true });
    await assert.rejects(sesion.escribir('post', '/api/admin/imagenes', {}), /requiere la misma sesión/);
    const login = (clave: string, sid?: string) => ({
      ...consultaEsperada(sid, autenticada.origen), cuerpo: credencialesGraphqlTp4('usuario-doble', clave),
    });
    assert.deepEqual(envios.slice(0, 3), [login('clave-doble'), login('incorrecta', cookie), login('clave-doble', cookie)]);
    assert.deepEqual(envios.slice(3), [
      consultaEsperada(reemplazo, autenticada.origen),
      { metodo: 'post', ruta: '/api/admin/imagenes', cuerpo: {}, redirecciones: 0,
        cabeceras: { Cookie: reemplazo, Origin: autenticada.origen, 'X-CSRF-Token': token } },
      { ...consultaEsperada(reemplazo, autenticada.origen), cuerpo: logout },
      consultaEsperada(undefined, autenticada.origen),
    ]);
  });
});
