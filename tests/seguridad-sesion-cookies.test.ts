import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { tomarRegistroTp4Reservado } from './registro-tp4-reservado';

const reservado = tomarRegistroTp4Reservado('tests/seguridad-sesion-cookies.test.ts');
if (reservado) {
  describe(reservado.bloque, () => {
    for (const { titulo, ejecutar } of reservado.casos) test(titulo, ejecutar);
  });
} else {
  registrarHistoricos();
}

function registrarHistoricos() {
  const request: typeof import('supertest') = require('supertest');
  const { default: app }: typeof import('../src/app') = require('../src/app');
  const { cerrarSesionesDe, sesiones }: typeof import('../src/middleware/sesion') = require('../src/middleware/sesion');
  const { prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba }: typeof import('./helpers') = require('./helpers');
  const { datosGraphql, enviarGraphql, tokenCsrf }: typeof import('./transporte-csrf-tp4') = require('./transporte-csrf-tp4');

  /**
   * Tests de seguridad de las cookies mal codificadas (change sesion-cookies, dec. 47).
   *
   * Usan la app real. Las sesiones previas se arman directamente en el Map `sesiones`. Todos
   * los logins son válidos: no suman intentos fallidos al límite de 5 por IP.
   *
   * Cada test junta el resultado de todos sus casos y los compara una sola vez. Así, si fallan
   * varios, el mensaje los muestra a todos con su nombre y no solo al primero.
   */

  const USUARIO_PRUEBA = 'sec_sesion_cookies';
  const CLAVE_PRUEBA = 'Clave_Segura_2024!';

  /** Cookie ajena a la app que no se puede decodificar. */
  const COOKIE_ROTA = 'x=%';

  /** Cookie de sesión que no se puede decodificar. */
  const SID_ROTA = 'sid=%';

  const LOGIN = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { usuario }
  }
`;

  const YO = '{ yo { usuario } }';

  const LOGOUT = 'mutation { logout }';

  /** Resultados de un test, por nombre de caso. */
  type Resultados = Record<string, unknown>;

  /** Sesión de prueba: su id, su cookie y su token anti-CSRF. */
  interface SesionPrueba {
    sid: string;
    cookie: string;
    token: string;
  }

  /** Id del usuario de prueba. Lo completa el `before`. */
  let idUsuario = 0;

  /** Abre una sesión del usuario de prueba. La cookie lleva el id codificado. */
  function abrirSesion(sid: string = crypto.randomUUID()): SesionPrueba {
    const token = crypto.randomUUID();
    sesiones.set(sid, {
      usuario: {
        id: idUsuario,
        username: USUARIO_PRUEBA,
        rol: 'barista',
        nombre: 'Usuario de prueba',
      },
      csrfToken: token,
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
    });
    return { sid, cookie: `sid=${encodeURIComponent(sid)}`, token };
  }

  /** Las dos cabeceras Cookie posibles con la cookie rota y la de la sesión. */
  function ordenes(cookie: string): { orden: string; cabecera: string }[] {
    return [
      { orden: 'x=% antes de sid', cabecera: `${COOKIE_ROTA}; ${cookie}` },
      { orden: 'x=% después de sid', cabecera: `${cookie}; ${COOKIE_ROTA}` },
    ];
  }

  async function graphql(
    cookie: string,
    query: string,
    variables?: Record<string, string>
  ): Promise<import('supertest').Response> {
    return request(app).post('/graphql').set('Cookie', cookie).send({ query, variables });
  }

  async function obtener(ruta: string, cookie: string): Promise<import('supertest').Response> {
    return request(app).get(ruta).set('Cookie', cookie);
  }

  async function loginGraphQL(cookie: string): Promise<import('supertest').Response> {
    return graphql(cookie, LOGIN, { usuario: USUARIO_PRUEBA, contrasena: CLAVE_PRUEBA });
  }

  async function loginRest(cookie: string): Promise<import('supertest').Response> {
    return request(app)
      .post('/api/auth/login')
      .set('Cookie', cookie)
      .send({ username: USUARIO_PRUEBA, password: CLAVE_PRUEBA });
  }

  /** Envía el logout por REST. Sin `token`, no manda la cabecera anti-CSRF. */
  async function logoutRest(cookie: string, token?: string): Promise<import('supertest').Response> {
    const peticion = request(app).post('/api/auth/logout').set('Cookie', cookie);
    if (token !== undefined) peticion.set('x-csrf-token', token);
    return peticion;
  }

  /** Estado, errores y datos de una respuesta de GraphQL. */
  function resumen(res: import('supertest').Response): { estado: number; errores: unknown; data: unknown } {
    return { estado: res.status, errores: res.body.errors ?? null, data: res.body.data ?? null };
  }

  /** Set-Cookie completo de la cookie sid, o '' si la respuesta no la setea. */
  function setCookieSid(res: import('supertest').Response): string {
    const cabeceras = res.headers['set-cookie'] as unknown as string[] | undefined;
    return cabeceras?.find((c) => c.startsWith('sid=')) ?? '';
  }

  /** La parte `sid=valor`, para mandarla en la cabecera Cookie. */
  function cookieSid(res: import('supertest').Response): string {
    return setCookieSid(res).split(';')[0];
  }

  /** Indica si la respuesta vence la cookie sid: Max-Age=0 o Expires en el pasado. */
  function venceSid(res: import('supertest').Response): boolean {
    const setCookie = setCookieSid(res);
    if (/;\s*Max-Age=0\s*(;|$)/i.test(setCookie)) return true;
    const expira = /;\s*Expires=([^;]+)/i.exec(setCookie);
    return expira !== null && Date.parse(expira[1]) < Date.now();
  }

  describe('Seguridad · Cookies mal codificadas', () => {
    before(async () => {
      await prepararBase();
      const creado = await crearUsuarioDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
      assert.equal(creado.res.status, 200, 'el usuario de prueba tiene que poder iniciar sesión');
      assert.ok(creado.id !== null, 'el usuario de prueba tiene que existir');
      idUsuario = creado.id;
    });

    after(async () => {
      cerrarSesionesDe(idUsuario);
      await borrarUsuarioDePrueba(USUARIO_PRUEBA);
    });

    test('CA-1: reconoce la sesión aunque haya otra cookie mal codificada', async () => {
      const { cookie, token } = abrirSesion();
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const { orden, cabecera } of ordenes(cookie)) {
        const http = request(app);
        const yoGraphql = await enviarGraphql(http, { query: YO }, cabecera);
        const csrf = await tokenCsrf(http, cabecera);
        const yoRest = await http.get('/api/auth/yo').set('Cookie', cabecera);
        obtenido[orden] = {
          graphql: { estado: yoGraphql.status, data: datosGraphql(yoGraphql) },
          yo: { estado: yoRest.status, usuario: yoRest.body.usuario?.username ?? null },
          esElTokenDeLaSesion: csrf === token,
        };
        esperado[orden] = {
          graphql: { estado: 200, data: { yo: { usuario: USUARIO_PRUEBA } } },
          yo: { estado: 200, usuario: USUARIO_PRUEBA },
          esElTokenDeLaSesion: true,
        };
      }

      assert.deepEqual(obtenido, esperado);
    });

    test('CA-2: trata una cookie sid mal codificada como una petición sin sesión', async () => {
      const http = request(app);
      const yoGraphql = await enviarGraphql(http, { query: YO }, SID_ROTA);
      const obtenido = {
        graphql: { estado: yoGraphql.status, data: datosGraphql(yoGraphql) },
        csrf: await tokenCsrf(http, SID_ROTA),
        yo: (await http.get('/api/auth/yo').set('Cookie', SID_ROTA)).status,
      };

      assert.deepEqual(obtenido, {
        graphql: { estado: 200, data: { yo: null } },
        yo: 401,
        csrf: null,
      });
    });

    // Pasa desde el principio: es de no regresión (tarea 1.5).
    test('CA-3: sigue decodificando una cookie bien codificada', async () => {
      const { cookie } = abrirSesion(`prueba ${crypto.randomUUID()}`);
      assert.match(cookie, /%20/, 'la cookie tiene que llevar el espacio codificado');

      const res = await graphql(cookie, YO);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { data: { yo: { usuario: USUARIO_PRUEBA } } });
    });

    test('CA-4: login por GraphQL funciona con una cookie mal codificada', async () => {
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const cookie of [COOKIE_ROTA, SID_ROTA]) {
        const res = await loginGraphQL(cookie);
        // La cookie nueva se prueba sola, sin la mal codificada.
        const yo = await graphql(cookieSid(res), YO);
        obtenido[cookie] = { login: resumen(res), yoConLaCookieNueva: yo.body.data?.yo ?? null };
        esperado[cookie] = {
          login: { estado: 200, errores: null, data: { login: { usuario: USUARIO_PRUEBA } } },
          yoConLaCookieNueva: { usuario: USUARIO_PRUEBA },
        };
      }

      assert.deepEqual(obtenido, esperado);
    });

    // Pasa desde el principio: es de no regresión (tarea 1.7).
    test('CA-5: login por REST funciona con una cookie mal codificada', async () => {
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const cookie of [COOKIE_ROTA, SID_ROTA]) {
        const res = await loginRest(cookie);
        // La cookie nueva se prueba sola, sin la mal codificada.
        const yo = await obtener('/api/auth/yo', cookieSid(res));
        obtenido[cookie] = {
          estado: res.status,
          yoConLaCookieNueva: { estado: yo.status, usuario: yo.body.usuario?.username ?? null },
        };
        esperado[cookie] = {
          estado: 200,
          yoConLaCookieNueva: { estado: 200, usuario: USUARIO_PRUEBA },
        };
      }

      assert.deepEqual(obtenido, esperado);
    });

    test('CA-6: login borra la sesión anterior aunque haya una cookie mal codificada', async () => {
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const api of ['GraphQL', 'REST']) {
        for (const i of [0, 1]) {
          // Cada caso abre su propia sesión anterior.
          const anterior = abrirSesion();
          const { orden, cabecera } = ordenes(anterior.cookie)[i];
          const res = await (api === 'GraphQL' ? loginGraphQL(cabecera) : loginRest(cabecera));
          const nueva = cookieSid(res);
          obtenido[`${api}, ${orden}`] = {
            estado: res.status,
            errores: res.body.errors ?? null,
            seteaUnaSidDistinta: nueva !== '' && nueva !== anterior.cookie,
            laSesionAnteriorSigue: sesiones.has(anterior.sid),
          };
          esperado[`${api}, ${orden}`] = {
            estado: 200,
            errores: null,
            seteaUnaSidDistinta: true,
            laSesionAnteriorSigue: false,
          };
        }
      }

      assert.deepEqual(obtenido, esperado);
    });

    test('CA-7: logout sin sesión funciona con una cookie mal codificada', async () => {
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const cookie of [COOKIE_ROTA, SID_ROTA]) {
        const porGraphQL = await graphql(cookie, LOGOUT);
        const porRest = await logoutRest(cookie);
        obtenido[cookie] = {
          graphql: { ...resumen(porGraphQL), venceSid: venceSid(porGraphQL) },
          rest: { estado: porRest.status, venceSid: venceSid(porRest) },
        };
        esperado[cookie] = {
          graphql: { estado: 200, errores: null, data: { logout: true }, venceSid: true },
          rest: { estado: 200, venceSid: true },
        };
      }

      assert.deepEqual(obtenido, esperado);
    });

    test('CA-8: logout cierra la sesión aunque haya otra cookie mal codificada', async () => {
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const i of [0, 1]) {
        // Cada logout cierra su propia sesión.
        const sesionGraphQL = abrirSesion();
        const { orden, cabecera } = ordenes(sesionGraphQL.cookie)[i];
        const porGraphQL = await graphql(cabecera, LOGOUT);
        obtenido[`GraphQL, ${orden}`] = {
          ...resumen(porGraphQL),
          laSesionSigue: sesiones.has(sesionGraphQL.sid),
          venceSid: venceSid(porGraphQL),
        };
        esperado[`GraphQL, ${orden}`] = {
          estado: 200,
          errores: null,
          data: { logout: true },
          laSesionSigue: false,
          venceSid: true,
        };

        const sesionRest = abrirSesion();
        const porRest = await logoutRest(ordenes(sesionRest.cookie)[i].cabecera, sesionRest.token);
        obtenido[`REST, ${orden}`] = {
          estado: porRest.status,
          laSesionSigue: sesiones.has(sesionRest.sid),
          venceSid: venceSid(porRest),
        };
        esperado[`REST, ${orden}`] = { estado: 200, laSesionSigue: false, venceSid: true };
      }

      assert.deepEqual(obtenido, esperado);
    });

    test('CA-9: una petición simple de logout con una cookie mal codificada es rechazada por Apollo', async () => {
      const { sid, cookie } = abrirSesion();
      const obtenido: Resultados = {};
      const esperado: Resultados = {};

      for (const { orden, cabecera } of ordenes(cookie)) {
        const res = await request(app).post('/graphql')
          .set('Cookie', cabecera)
          .type('text/plain')
          .send(JSON.stringify({ query: LOGOUT }));
        obtenido[orden] = {
          estado: res.status,
          cuerpo: res.body,
          venceSid: venceSid(res),
          laSesionSigue: sesiones.has(sid),
        };
        esperado[orden] = {
          estado: 400,
          cuerpo: { errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }] },
          venceSid: false,
          laSesionSigue: true,
        };
      }

      assert.deepEqual(obtenido, esperado);
    });
  });
}
