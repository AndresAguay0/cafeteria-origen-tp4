import { test, before, describe, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cerrarSesionesDe } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import {
  agente, borrarUsuarioDePrueba, consultarFuncional, cookieCruda, crearUsuarioDePrueba, prepararBase,
} from './helpers';

const clave = 'Clave_Funcional_2024!';
const yo = 'query SesionFuncional { yo { usuario rol } }';

async function usuarioDePrueba(t: TestContext, rol: Rol) {
  const usuario = 'func_auth_' + randomUUID();
  const { id } = await crearUsuarioDePrueba(usuario, clave, rol);
  t.after(async () => {
    if (id !== null) cerrarSesionesDe(id);
    await borrarUsuarioDePrueba(usuario);
  });
  return usuario;
}

function iniciar(usuario: string, contrasena = clave) {
  return agente().sinCookies().post('/graphql').send({
    query: `mutation LoginFuncional($usuario: String!, $contrasena: String!) {
      login(usuario: $usuario, contrasena: $contrasena) { usuario rol }
    }`,
    variables: { usuario, contrasena },
  });
}

describe('Autenticación', () => {
  before(prepararBase);

  test('el login con credenciales válidas devuelve la sesión', async t => {
    const usuario = await usuarioDePrueba(t, 'admin');
    const res = await iniciar(usuario);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { data: { login: { usuario, rol: 'ADMIN' } } });
    assert.match(cookieCruda(res), /^sid=[^;]+;/);
  });

  test('yo devuelve el usuario de la sesión', async t => {
    const usuario = await usuarioDePrueba(t, 'barista');
    const res = await iniciar(usuario);
    const cookie = cookieCruda(res).split(';')[0];
    assert.match(cookie, /^sid=.+$/);
    assert.deepEqual(await consultarFuncional(yo, {}, cookie), { yo: { usuario, rol: 'BARISTA' } });
  });

  test('una contraseña incorrecta es rechazada', async t => {
    const usuario = await usuarioDePrueba(t, 'barista');
    const res = await iniciar(usuario, 'contraseña-equivocada');
    assert.equal(res.status, 200);
    assert.equal(res.body.data, null);
    assert.equal(res.body.errors?.[0]?.extensions?.code, 'UNAUTHENTICATED');
  });

  test('un usuario inexistente es rechazado', async () => {
    const res = await iniciar('ausente_' + randomUUID());
    assert.equal(res.status, 200);
    assert.equal(res.body.data, null);
    assert.equal(res.body.errors?.[0]?.extensions?.code, 'UNAUTHENTICATED');
  });

  test('sin sesión, yo devuelve null', async () => {
    assert.deepEqual(await consultarFuncional(yo), { yo: null });
  });

  test('logout invalida la sesión original', async t => {
    const usuario = await usuarioDePrueba(t, 'mozo');
    const res = await iniciar(usuario);
    const cookie = cookieCruda(res).split(';')[0];
    assert.match(cookie, /^sid=.+$/);
    assert.deepEqual(await consultarFuncional('mutation CierreFuncional { logout }', {}, cookie), { logout: true });
    assert.deepEqual(await consultarFuncional(yo, {}, cookie), { yo: null });
  });
});
