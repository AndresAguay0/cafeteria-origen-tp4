import { credencialesGraphqlTp4 } from '../scripts/testing/http-seguridad-tp4';

type Cuerpo = Record<string, unknown>;
type Metodo = 'post' | 'put' | 'patch' | 'delete';

interface Respuesta {
  readonly status: number;
  readonly body: unknown;
  readonly type: string;
  readonly headers?: Readonly<Record<string, unknown>>;
}

interface Peticion<R> extends PromiseLike<R> {
  set(nombre: string, valor: string): this;
  send(cuerpo: Cuerpo): this;
  redirects(maximo: number): this;
}

export type ClienteTp4<R extends Respuesta = Respuesta> = Record<Metodo, (ruta: string) => Peticion<R>>;

type Escritura =
  | { modo: 'anónimo' }
  | { modo: 'autenticado'; cookie: () => string | undefined; origen?: string; observar?: (respuesta: Respuesta) => void };

export const obtenerCsrfToken = 'query ObtenerCsrfToken { csrfToken }';

function esObjeto(valor: unknown): valor is Cuerpo {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function datosGraphql(respuesta: Respuesta): Cuerpo {
  const { status, body, type } = respuesta;
  if (status !== 200 || type !== 'application/json' || !esObjeto(body) ||
      Object.hasOwn(body, 'errors') || !Object.hasOwn(body, 'data') || !esObjeto(body.data)) {
    throw new Error('Respuesta GraphQL inválida.');
  }
  return body.data;
}

export function enviarGraphql<R extends Respuesta>(
  cliente: Pick<ClienteTp4<R>, 'post'>, cuerpo: Cuerpo, cookie?: string, origen?: string,
): PromiseLike<R> {
  const peticion = cliente.post('/graphql').redirects(0).set('Content-Type', 'application/json');
  if (cookie !== undefined) peticion.set('Cookie', cookie);
  if (origen !== undefined) peticion.set('Origin', origen);
  return peticion.send(cuerpo);
}

export async function tokenCsrf(
  cliente: Pick<ClienteTp4, 'post'>, cookie?: string, origen?: string, observar?: (respuesta: Respuesta) => void,
): Promise<string | null> {
  let respuesta: Respuesta;
  try {
    respuesta = await enviarGraphql(cliente, { query: obtenerCsrfToken, operationName: 'ObtenerCsrfToken' }, cookie, origen);
  } catch {
    throw new Error('Falló la consulta GraphQL del token anti-CSRF.');
  }
  observar?.(respuesta);
  const datos = datosGraphql(respuesta);
  if (Object.hasOwn(datos, 'csrfToken')) {
    if (datos.csrfToken === null) return null;
    if (typeof datos.csrfToken === 'string' && datos.csrfToken.trim() !== '') return datos.csrfToken;
  }
  throw new Error('Valor GraphQL inválido para el token anti-CSRF.');
}

export function enviarLoginRest<R extends Respuesta>(
  cliente: Pick<ClienteTp4<R>, 'post'>, username: string, password: string, cookie?: string, origen?: string,
): PromiseLike<R> {
  const peticion = cliente.post('/api/auth/login').redirects(0);
  if (cookie !== undefined) peticion.set('Cookie', cookie);
  if (origen !== undefined) peticion.set('Origin', origen);
  return peticion.send({ username, password });
}

function sid(cookie: string | undefined): string | undefined {
  const sesiones = cookie?.split(';').map(parte => parte.trim()).filter(parte => parte.startsWith('sid='));
  if (sesiones?.length === 1 && sesiones[0].slice(4).trim()) return sesiones[0];
}

export async function escribirTp4<R extends Respuesta>(
  cliente: ClienteTp4<R>, metodo: Metodo, ruta: string, escritura: Escritura, cuerpo?: Cuerpo,
): Promise<R> {
  let cookie: string | undefined;
  let token: string | null = null;
  if (escritura.modo === 'autenticado') {
    const cookieInicial = escritura.cookie();
    token = await tokenCsrf(cliente, cookieInicial, escritura.origen, escritura.observar);
    cookie = escritura.cookie();
    const sidInicial = sid(cookieInicial);
    if (token === null || !sidInicial || sid(cookie) !== sidInicial) {
      throw new Error('La escritura requiere la misma sesión y un token anti-CSRF válido.');
    }
  }

  const peticion = cliente[metodo](ruta).redirects(0);
  if (cookie !== undefined) peticion.set('Cookie', cookie);
  if (escritura.modo === 'autenticado' && escritura.origen !== undefined) peticion.set('Origin', escritura.origen);
  if (token !== null) peticion.set('X-CSRF-Token', token);
  if (cuerpo !== undefined) peticion.send(cuerpo);
  const respuesta = await peticion;
  if (escritura.modo === 'autenticado') escritura.observar?.(respuesta);
  return respuesta;
}

interface CookieSesion {
  readonly valor: string;
  readonly vence: number;
}

function cookieDeRespuesta(respuesta: Respuesta, actual?: CookieSesion): CookieSesion | undefined {
  const cabecera = respuesta.headers?.['set-cookie'];
  const valores = typeof cabecera === 'string' ? [cabecera] : Array.isArray(cabecera) ? cabecera : [];
  const cambios = valores.filter((valor): valor is string => typeof valor === 'string' && /^sid\s*=/.test(valor));
  if (cambios.length === 0) return actual;
  if (cambios.length !== 1) return undefined;

  const [valor, ...atributos] = cambios[0].split(';').map(parte => parte.trim());
  if (sid(valor) === undefined || !atributos.some(atributo => /^path=\/$/i.test(atributo))) return undefined;
  const maxAge = atributos.find(atributo => /^max-age=-?\d+$/i.test(atributo));
  const expires = atributos.find(atributo => /^expires=/i.test(atributo));
  const vence = maxAge !== undefined ? Date.now() + Number(maxAge.slice(8)) * 1000 :
    expires === undefined ? Infinity : Date.parse(expires.slice(8));
  return vence > Date.now() ? { valor, vence } : undefined;
}

/** Flujo con cookie explícita. El cliente debe crearse sin jar, con request(destino). */
export function crearSesionTp4<R extends Respuesta>(clienteSinCookies: ClienteTp4<R>, origen?: string) {
  let sesion: CookieSesion | undefined;
  const cookie = () => sesion && sesion.vence > Date.now() ? sesion.valor : undefined;
  const observar = (respuesta: Respuesta) => {
    if (cookieDeRespuesta(respuesta, sesion) !== sesion) sesion = undefined;
  };

  return {
    async login(username: string, password: string) {
      const respuesta = await enviarGraphql(clienteSinCookies, credencialesGraphqlTp4(username, password), cookie(), origen);
      const body = respuesta.body;
      if (respuesta.status === 200 && respuesta.type === 'application/json' && esObjeto(body) &&
          !Object.hasOwn(body, 'errors') && esObjeto(body.data) && esObjeto(body.data.login) &&
          body.data.login.usuario === username) {
        sesion = cookieDeRespuesta(respuesta);
      } else observar(respuesta);
      return respuesta;
    },
    async operar(cuerpo: Cuerpo) {
      const respuesta = await enviarGraphql(clienteSinCookies, cuerpo, cookie(), origen);
      observar(respuesta);
      return respuesta;
    },
    escribir(metodo: Metodo, ruta: string, cuerpo?: Cuerpo) {
      return escribirTp4(clienteSinCookies, metodo, ruta, { modo: 'autenticado', cookie, origen, observar }, cuerpo);
    },
  };
}
