import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';

import app from '../src/app';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';
import { prepararBase } from './helpers';

/**
 * Tests de seguridad de los reportes por GraphQL (change administracion-reportes): permisos
 * y fechas inválidas. Los cálculos están en tests/reportes-graphql.test.ts.
 *
 * Usan la app real. Las sesiones se arman directamente en el Map `sesiones`, con un usuario
 * que no está en la base, y los tests no escriben nada en ella.
 *
 * Cada test junta el resultado de todos sus casos y los compara una sola vez. Así, si fallan
 * varios, el mensaje los muestra a todos con su nombre.
 */

/** Los cuatro reportes, cada uno en su propia operación. */
const REPORTES = {
  facturacion: `
    query ($desde: String, $hasta: String) {
      facturacion(desde: $desde, hasta: $hasta) { facturado pedidos }
    }
  `,
  cantidadVendidaPorTipo: `
    query ($desde: String, $hasta: String) {
      cantidadVendidaPorTipo(desde: $desde, hasta: $hasta) { tipo unidades }
    }
  `,
  masVendido: `
    query ($desde: String, $hasta: String) {
      masVendido(desde: $desde, hasta: $hasta) { id nombre tipo unidades }
    }
  `,
  ticketPromedio: `
    query ($desde: String, $hasta: String) {
      ticketPromedio(desde: $desde, hasta: $hasta)
    }
  `,
};

type Periodo = { desde?: string; hasta?: string };

const FECHAS_VALIDAS: Periodo = { desde: '2001-06-01', hasta: '2001-06-02' };
const FECHAS_INVALIDAS: Periodo = { desde: 'abc' };

/** Ids de las sesiones abiertas por los tests, para cerrarlas al terminar. */
const sids: string[] = [];

/** Abre una sesión con el rol indicado y devuelve su cookie `sid=valor`. */
function abrirSesion(rol: Rol, expiraEn = Date.now() + 60_000): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id: 9004, username: 'sec_rep_usuario', nombre: 'Usuario de prueba', rol },
    csrfToken: 'token-prueba',
    creadaEn: Date.now(),
    expiraEn,
  });
  sids.push(sid);
  return `sid=${sid}`;
}

/** Ejecuta un reporte, con la cookie indicada o sin sesión si es `null`. */
async function ejecutar(
  cookie: string | null,
  query: string,
  variables: Periodo
): Promise<request.Response> {
  const peticion = request(app).post('/graphql');
  if (cookie !== null) peticion.set('Cookie', cookie);
  return peticion.send({ query, variables });
}

/**
 * Resume una respuesta en una línea: los códigos de sus errores, o `sin error`, y si trae
 * datos. `masVendido` admite nulos: su rechazo responde `{ masVendido: null }`, sin datos.
 */
function resumir(res: request.Response): string {
  const errores: { extensions?: { code?: string } }[] = res.body.errors ?? [];
  const codigos = errores.map((error) => error.extensions?.code ?? 'sin código');
  const hayDatos = Object.values(res.body.data ?? {}).some((valor) => valor !== null);
  return `${codigos.join(' + ') || 'sin error'}, ${hayDatos ? 'con datos' : 'sin datos'}`;
}

/** Ejecuta los reportes de la selección y comprueba que todos se rechacen igual. */
async function comprobarRechazos(
  casos: { nombre: string; cookie: string | null | (() => string); periodo: Periodo }[],
  codigo: string,
  reportes: Readonly<Record<string, string>> = REPORTES,
): Promise<void> {
  const obtenido: Record<string, string> = {};
  const esperado: Record<string, string> = {};
  for (const [reporte, query] of Object.entries(reportes)) {
    for (const { nombre, cookie, periodo } of casos) {
      const caso = `${reporte}, ${nombre}`;
      obtenido[caso] = resumir(await ejecutar(typeof cookie === 'function' ? cookie() : cookie, query, periodo));
      esperado[caso] = `${codigo}, sin datos`;
    }
  }
  assert.deepEqual(obtenido, esperado);
}

describe('Seguridad · Reportes por GraphQL', () => {
  before(async () => {
    await prepararBase();
  });

  after(() => {
    for (const sid of sids) sesiones.delete(sid);
  });

  // Con fechas inválidas el código es el mismo: el rol se controla antes que la entrada.
  test('CA-1: rechaza los reportes sin sesión con UNAUTHENTICATED', async () => {
    await comprobarRechazos(
      [
        { nombre: 'fechas válidas', cookie: null, periodo: FECHAS_VALIDAS },
        { nombre: 'fechas inválidas', cookie: null, periodo: FECHAS_INVALIDAS },
      ],
      'UNAUTHENTICATED'
    );
  });

  test('CA-2: rechaza los reportes con otro rol con FORBIDDEN', async () => {
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    const casos = roles.flatMap((rol) => {
      const cookie = abrirSesion(rol);
      return [
        { nombre: `${rol}, fechas válidas`, cookie, periodo: FECHAS_VALIDAS },
        { nombre: `${rol}, fechas inválidas`, cookie, periodo: FECHAS_INVALIDAS },
      ];
    });

    await comprobarRechazos(casos, 'FORBIDDEN');
  });

  test('CA-13: rechaza fechas inválidas con BAD_USER_INPUT', async () => {
    const fechas = [
      '2026-02-30',
      '0000-01-01',
      '16/12/2026',
      '2026-12-16T00:00:00Z',
      '2026-1-5',
      'abc',
      '',
    ];
    const periodos: Periodo[] = [
      ...fechas.flatMap((fecha) => [{ desde: fecha }, { hasta: fecha }]),
      { desde: '2001-06-02', hasta: '2001-06-01' },
    ];
    const cookie = abrirSesion('admin');

    await comprobarRechazos(
      periodos.map((periodo) => ({ nombre: JSON.stringify(periodo), cookie, periodo })),
      'BAD_USER_INPUT'
    );
  });
});

const REPORTES_SIN_SESION = {
  ...REPORTES,
  reportePorOrigen: `
    query ($desde: String, $hasta: String) {
      reportePorOrigen(desde: $desde, hasta: $hasta) { variedad producto unidades facturado }
    }
  `,
};

describe('Reportes GraphQL · CA-1 sin persistencia', () => {
  test('CA-1: una sid desconocida se rechaza en los cinco reportes con UNAUTHENTICATED', async () => {
    const sid = crypto.randomUUID();
    assert.equal(sesiones.has(sid), false);
    await comprobarRechazos([
      { nombre: 'sid desconocida', cookie: 'sid=' + sid, periodo: FECHAS_VALIDAS },
    ], 'UNAUTHENTICATED', REPORTES_SIN_SESION);
    assert.equal(sesiones.has(sid), false);
  });

  test('CA-1: una sesión vencida se rechaza en los cinco reportes con UNAUTHENTICATED', async t => {
    const vencidas: string[] = [];
    t.after(() => {
      for (const sid of vencidas) sesiones.delete(sid);
    });
    await comprobarRechazos([
      {
        nombre: 'sesión ADMIN vencida',
        cookie() {
          // Cada consulta recibe una sesión recién registrada para probar la expiración y su eliminación.
          const cookie = abrirSesion('admin', Date.now() - 60_000);
          vencidas.push(cookie.slice('sid='.length));
          return cookie;
        },
        periodo: FECHAS_VALIDAS,
      },
    ], 'UNAUTHENTICATED', REPORTES_SIN_SESION);
    assert.equal(vencidas.length, 5);
    for (const sid of vencidas) assert.equal(sesiones.has(sid), false, 'La sesión vencida fue eliminada');
  });
});
