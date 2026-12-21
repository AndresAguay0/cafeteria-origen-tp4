import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { GraphQLError } from 'graphql';

import { sesiones } from '../src/middleware/sesion';
import { crearContexto } from '../src/graphql/contexto';
import { crearCargadoresPedidos } from '../src/graphql/loaders';
import type { Contexto } from '../src/graphql/contexto';
import { requerirSesion, requerirRol, tieneRol, formatError } from '../src/graphql/seguridad';
import type { Rol, UsuarioSesion } from '../src/tipos';

/**
 * Tests unitarios de autorización (change autorizacion-rol).
 *
 * No usan la base de datos ni levantan Apollo: no importan tests/helpers.ts,
 * que abre el pool de PostgreSQL. Las sesiones se arman directamente en el
 * Map `sesiones` de src/middleware/sesion.ts.
 */

const SID_PRUEBA = 'sid-prueba-autorizacion';

/** Petición mínima: obtenerSesion solo lee la cabecera Cookie. */
function peticion(cookie?: string): Request {
  const headers = cookie ? { cookie } : {};
  return { headers } as unknown as Request;
}

/** La respuesta no se usa en estos tests. */
const respuesta = {} as unknown as Response;

afterEach(() => {
  sesiones.delete(SID_PRUEBA);
});

test('Requisito Operaciones públicas: el contexto tiene usuario null sin sesión', async () => {
  const ctx = await crearContexto({ req: peticion(), res: respuesta });

  assert.equal(ctx.usuario, null);
});

test('Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión', async () => {
  const usuario: UsuarioSesion = {
    id: 9001,
    username: 'cliente_prueba',
    rol: 'cliente',
    nombre: 'Cliente de prueba',
  };
  sesiones.set(SID_PRUEBA, {
    usuario,
    csrfToken: 'token-prueba',
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
  });

  const ctx = await crearContexto({ req: peticion(`sid=${SID_PRUEBA}`), res: respuesta });

  assert.deepEqual(ctx.usuario, usuario);
});

// ---------- requerirSesion (tarea 3.1) ----------

/** Contexto armado a mano, sin pasar por crearContexto. */
function contexto(usuario: UsuarioSesion | null): Contexto {
  return { usuario, csrfToken: null, req: peticion(), res: respuesta, loaders: crearCargadoresPedidos() };
}

test('Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión', () => {
  assert.throws(
    () => requerirSesion(contexto(null)),
    (err: unknown) => {
      assert.ok(err instanceof GraphQLError, 'el error tiene que ser un GraphQLError');
      assert.equal(err.extensions.code, 'UNAUTHENTICATED');
      assert.equal(err.message, 'Necesitás iniciar sesión.');
      return true;
    }
  );
});

test('Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión', () => {
  const usuario: UsuarioSesion = {
    id: 9002,
    username: 'cliente_prueba_2',
    rol: 'cliente',
    nombre: 'Cliente de prueba 2',
  };

  const resultado = requerirSesion(contexto(usuario));

  assert.deepEqual(resultado, usuario);
});

// ---------- requerirRol (tarea 3.3) ----------

const MENSAJE_FORBIDDEN = 'No tenés permisos para esta operación.';

/** Usuario de prueba con el rol indicado (rol en minúsculas, como en la sesión). */
function usuarioCon(rol: Rol): UsuarioSesion {
  return { id: 9100, username: `${rol}_prueba`, rol, nombre: `Prueba ${rol}` };
}

/**
 * Verifica que `fn` lance un GraphQLError con el código y el mensaje dados.
 * Si lanza otro error (por ejemplo, un TypeError porque la función todavía no
 * existe), lo propaga tal cual para que el test muestre la causa real.
 */
function assertGraphQLError(fn: () => unknown, codigo: string, mensaje: string): void {
  assert.throws(fn, (err: unknown) => {
    if (!(err instanceof GraphQLError)) throw err;
    assert.equal(err.extensions.code, codigo);
    assert.equal(err.message, mensaje);
    return true;
  });
}

test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza UNAUTHENTICATED sin sesión', () => {
  assertGraphQLError(
    () => requerirRol(contexto(null), 'barista', 'mozo', 'admin'),
    'UNAUTHENTICATED',
    'Necesitás iniciar sesión.'
  );
});

test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
  assertGraphQLError(
    () => requerirRol(contexto(usuarioCon('cliente')), 'barista', 'mozo', 'admin'),
    'FORBIDDEN',
    MENSAJE_FORBIDDEN
  );
});

test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol devuelve el usuario con MOZO', () => {
  const usuario = usuarioCon('mozo');

  const resultado = requerirRol(contexto(usuario), 'barista', 'mozo', 'admin');

  assert.deepEqual(resultado, usuario);
});

test('Requisito Cambio de estado de pedidos restringido a BARISTA y ADMIN: requerirRol lanza FORBIDDEN con MOZO', () => {
  assertGraphQLError(
    () => requerirRol(contexto(usuarioCon('mozo')), 'barista', 'admin'),
    'FORBIDDEN',
    MENSAJE_FORBIDDEN
  );
});

test('Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
  assertGraphQLError(
    () => requerirRol(contexto(usuarioCon('cliente')), 'barista', 'mozo', 'admin'),
    'FORBIDDEN',
    MENSAJE_FORBIDDEN
  );
});

test('Requisito Operaciones exclusivas de ADMIN: requerirRol lanza FORBIDDEN con BARISTA', () => {
  assertGraphQLError(
    () => requerirRol(contexto(usuarioCon('barista')), 'admin'),
    'FORBIDDEN',
    MENSAJE_FORBIDDEN
  );
});

test('Requisito Operaciones exclusivas de ADMIN: requerirRol devuelve el usuario con ADMIN', () => {
  const usuario = usuarioCon('admin');

  const resultado = requerirRol(contexto(usuario), 'admin');

  assert.deepEqual(resultado, usuario);
});

test('Requisito Operaciones exclusivas de ADMIN: requerirRol acepta el rol en mayúsculas del enum GraphQL', () => {
  const usuario = usuarioCon('admin');

  const resultado = requerirRol(contexto(usuario), 'ADMIN');

  assert.deepEqual(resultado, usuario);
});

// ---------- tieneRol (tarea 3.5) ----------

/** Roles que ven `Pedido.cliente` (decisión 2). */
const ROLES_PEDIDO_CLIENTE: Rol[] = ['barista', 'mozo', 'admin'];

test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión', () => {
  const resultado = tieneRol(contexto(null), ...ROLES_PEDIDO_CLIENTE);

  assert.equal(resultado, false);
});

test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE', () => {
  const resultado = tieneRol(contexto(usuarioCon('cliente')), ...ROLES_PEDIDO_CLIENTE);

  assert.equal(resultado, false);
});

test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN', () => {
  for (const rol of ROLES_PEDIDO_CLIENTE) {
    const resultado = tieneRol(contexto(usuarioCon(rol)), ...ROLES_PEDIDO_CLIENTE);

    assert.equal(resultado, true, `con rol ${rol} tiene que devolver true`);
  }
});

test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores', () => {
  // Los casos sin permiso son los que con requerirRol lanzarían un error.
  assert.doesNotThrow(() => tieneRol(contexto(null), ...ROLES_PEDIDO_CLIENTE));
  assert.doesNotThrow(() => tieneRol(contexto(usuarioCon('cliente')), ...ROLES_PEDIDO_CLIENTE));
});

// ---------- formatError (tarea 4.1) ----------

/**
 * formatError tiene la firma de Apollo Server 4:
 * (formattedError: GraphQLFormattedError, error: unknown) => GraphQLFormattedError.
 * El primer argumento se arma con GraphQLError#toJSON(), que devuelve un
 * GraphQLFormattedError igual al que Apollo le pasa a formatError.
 */
function errorFormateado(mensaje: string, extensions: Record<string, unknown>) {
  const original = new GraphQLError(mensaje, { extensions });
  return { formateado: original.toJSON(), original };
}

/** Mensajes fijos por código (design.md, sección 4). */
const MENSAJES_ESPERADOS = {
  UNAUTHENTICATED: 'Necesitás iniciar sesión.',
  FORBIDDEN: 'No tenés permisos para esta operación.',
  BAD_USER_INPUT: 'Los datos enviados no son válidos.',
  NOT_FOUND: 'El recurso no existe.',
  TOO_MANY_REQUESTS: 'Demasiados intentos. Probá más tarde.',
} as const;

test('Decisión 31: formatError convierte GRAPHQL_VALIDATION_FAILED en BAD_USER_INPUT', () => {
  const { formateado, original } = errorFormateado(
    'Field "rol" is not defined by type "ActualizarUsuarioInput".',
    { code: 'GRAPHQL_VALIDATION_FAILED' }
  );

  const resultado = formatError(formateado, original);

  assert.equal(resultado.extensions?.code, 'BAD_USER_INPUT');
  assert.equal(resultado.message, 'Los datos enviados no son válidos.');
});

test('Decisión 30: formatError usa el mensaje fijo de cada código esperado', () => {
  for (const [codigo, mensaje] of Object.entries(MENSAJES_ESPERADOS)) {
    const { formateado, original } = errorFormateado(`Detalle propio del error ${codigo}`, {
      code: codigo,
    });

    const resultado = formatError(formateado, original);

    assert.equal(resultado.extensions?.code, codigo, `el código ${codigo} se mantiene`);
    assert.equal(resultado.message, mensaje, `el mensaje de ${codigo} es el fijo`);
  }
});

test('Decisión 31: formatError convierte un error sin código esperado en INTERNAL_SERVER_ERROR', () => {
  const casos: Array<Record<string, unknown>> = [
    {}, // sin código
    { code: 'ECONNREFUSED' }, // código que no está en la lista de AGENTS.md
  ];

  for (const extensions of casos) {
    const { formateado, original } = errorFormateado('connect ECONNREFUSED 127.0.0.1:5432', extensions);

    const resultado = formatError(formateado, original);

    assert.equal(resultado.extensions?.code, 'INTERNAL_SERVER_ERROR');
    assert.equal(resultado.message, 'Error interno.');
  }
});

test('Decisión 31: formatError no incluye stacktrace, texto de SQL ni el valor de la entrada', () => {
  const valorEntrada = "x' OR 1=1 --<script>alert(1)</script>";
  const casos = [
    // Error interno con SQL, el valor de la entrada y stacktrace.
    errorFormateado(`syntax error at or near "OR" in SELECT * FROM usuarios WHERE username = '${valorEntrada}'`, {
      stacktrace: ['Error: syntax error', '    at Query.run (src/db.ts:10:5)'],
    }),
    // Error esperado cuyo mensaje original refleja el valor de la entrada.
    errorFormateado(`Valor inválido: ${valorEntrada}`, {
      code: 'BAD_USER_INPUT',
      stacktrace: ['GraphQLError: Valor inválido', '    at validar (src/graphql/resolvers.ts:20:3)'],
    }),
  ];

  for (const { formateado, original } of casos) {
    const resultado = formatError(formateado, original);
    const json = JSON.stringify(resultado);

    assert.equal(resultado.extensions?.stacktrace, undefined, 'no incluye stacktrace');
    assert.ok(!json.includes('SELECT'), 'no incluye texto de SQL');
    assert.ok(!json.includes('usuarios'), 'no incluye nombres de tablas');
    assert.ok(!json.includes(valorEntrada), 'no incluye el valor de la entrada');
    assert.ok(!json.includes('<script>'), 'no incluye partes del valor de la entrada');
  }
});
