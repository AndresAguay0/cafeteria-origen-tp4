import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import app from '../src/app';
import * as db from '../src/db';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests de seguridad de la ejecución del ping de `probarConexion` (change
 * probar-conexion-sin-shell, falla 20): el proceso se lanza con `child_process.spawn`, sin shell
 * y con el host como un argumento propio.
 *
 * La lista blanca y el corte por tiempo los cubren CA-23, CA-24 y CA-25 de
 * `tests/seguridad-administracion-graphql.test.ts`; acá no se repiten.
 *
 * El espía envuelve el `spawn` original sin reemplazarlo, así que el ping a `127.0.0.1` se
 * ejecuta de verdad dentro del contenedor. Nace en verde, porque el código ya usa
 * `shell: false`. La sección 3 de tasks.md comprueba que falla si se cambia a `shell: true`.
 *
 * Usa la app real y la misma base que la app, con un usuario propio que se borra al terminar.
 */

/** Prefijo de los usuarios de prueba. Distinto del de otros archivos, para no pisar su limpieza. */
const PREFIJO_USUARIO = 'sec_ping_usr_';

/** Contraseña con la que se crean los usuarios de prueba. Cumple la regla (dec. 54). */
const CLAVE_INICIAL = 'Inicial2026';

/** Costo de bcrypt de los usuarios de prueba: bajo, para que los tests sean rápidos. */
const COSTO_BCRYPT = 4;

const HOST_VALIDO = '127.0.0.1';

const PROBAR_CONEXION = `
  mutation ProbarConexion($host: String!) {
    probarConexion(host: $host) { comando salida error }
  }
`;

interface UsuarioPrueba {
  id: number;
  username: string;
  nombre: string | null;
  rol: Rol;
}

/** Lo que importa de una llamada a `spawn`: el programa, los argumentos y la opción `shell`. */
interface LlamadaSpawn {
  programa: unknown;
  argumentos: unknown;
  shell: unknown;
}

async function insertarUsuario(sufijo: string, rol: Rol): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(CLAVE_INICIAL, COSTO_BCRYPT);
  const { rows } = await db.query<UsuarioPrueba>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, nombre, rol`,
    [PREFIJO_USUARIO + sufijo, hash, rol, 'Usuario de prueba']
  );
  return rows[0];
}

/** Abre una sesión del usuario y devuelve su cookie `sid=valor`. */
function abrirSesion({ id, username, nombre, rol }: UsuarioPrueba): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id, username, nombre, rol },
    csrfToken: crypto.randomBytes(32).toString('hex'),
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });
  return `sid=${sid}`;
}

/** Ejecuta una operación GraphQL con la cookie indicada. */
async function ejecutar(
  cookie: string,
  query: string,
  variables: Record<string, unknown>
): Promise<request.Response> {
  return request(app).post('/graphql').set('Cookie', cookie).send({ query, variables });
}

/**
 * Programa, argumentos y opción `shell` de una llamada a `spawn`. Con dos argumentos, el
 * segundo puede ser la lista o las opciones; si no es una lista, son las opciones.
 */
function resumirLlamada(argumentosSpawn: readonly unknown[]): LlamadaSpawn {
  const [programa, segundo, tercero] = argumentosSpawn;
  const argumentos = Array.isArray(segundo) ? segundo : undefined;
  const opciones: unknown = Array.isArray(segundo) ? tercero : segundo;
  const shell =
    typeof opciones === 'object' && opciones !== null && 'shell' in opciones
      ? (opciones as { shell: unknown }).shell
      : undefined;
  return { programa, argumentos, shell };
}

describe('Seguridad · probarConexion sin shell', () => {
  let cookieAdmin: string;

  /** Cierra las sesiones de los usuarios de prueba y borra los usuarios de prueba. */
  async function borrarDatos(): Promise<void> {
    for (const [sid, { usuario }] of sesiones) {
      if (usuario.username.startsWith(PREFIJO_USUARIO)) sesiones.delete(sid);
    }
    await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_ping\\_usr\\_%'");
  }

  before(async () => {
    await prepararBase();
    // Por si una corrida anterior se cortó antes de limpiar.
    await borrarDatos();
    cookieAdmin = abrirSesion(await insertarUsuario('admin1', 'admin'));
  });

  after(async () => {
    await borrarDatos();
  });

  test('CA-1: spawn se llama sin shell con un host válido', async (t) => {
    const espia = t.mock.method(childProcess, 'spawn');

    const res = await ejecutar(cookieAdmin, PROBAR_CONEXION, { host: HOST_VALIDO });

    assert.equal(res.body.errors, undefined, JSON.stringify(res.body.errors));
    assert.equal(res.body.data?.probarConexion?.comando, `ping -c 3 ${HOST_VALIDO}`);

    const llamadas = espia.mock.calls.map((llamada) => resumirLlamada(llamada.arguments));
    assert.equal(llamadas.length, 1, `llamadas a spawn: ${JSON.stringify(llamadas)}`);
    const { programa, argumentos, shell } = llamadas[0];
    assert.equal(programa, 'ping');
    assert.deepEqual(argumentos, ['-c', '3', HOST_VALIDO]);
    assert.ok(
      shell === false || shell === undefined,
      `spawn no tiene que usar un shell: shell = ${JSON.stringify(shell)}`
    );
  });
});
