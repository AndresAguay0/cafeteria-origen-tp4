import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import type { Rol } from '../../src/tipos';
import { prepararBase } from '../helpers';

/**
 * Tests de seguridad de los reportes por REST (change autorizacion-reportes-rest, falla 18,
 * dec. 13): las cinco rutas GET de /api/reportes responden solo a una sesión ADMIN.
 *
 * Usan la app real. Las sesiones se arman directamente en el Map `sesiones`, con un usuario
 * ficticio: no se crean usuarios en la base ni se usa el login, así que no tocan el límite de
 * intentos. Las sesiones se borran en el `after`.
 */

const SIN_SESION = { error: 'Necesitás iniciar sesión.' };
const SIN_PERMISO = { error: 'No tenés permisos para esta operación.' };

/** Las cinco rutas, con `?variedad=Brasil` en ventas-por-variedad (spec, CA-1 a CA-3). */
const RUTAS = [
  '/api/reportes/facturacion',
  '/api/reportes/cantidad-vendida',
  '/api/reportes/mas-vendido',
  '/api/reportes/ticket-promedio',
  '/api/reportes/ventas-por-variedad?variedad=Brasil',
] as const;

/** Ids de las sesiones abiertas por los tests, para cerrarlas al terminar. */
const sids: string[] = [];

/** Abre una sesión con el rol indicado. Con `vencida`, `expiraEn` queda en el pasado. */
function abrirSesion(rol: Rol, vencida = false): string {
  const sid = crypto.randomUUID();
  sesiones.set(sid, {
    usuario: { id: 9005, username: 'sec_reportes_rest', rol, nombre: 'sec_reportes_rest' },
    csrfToken: crypto.randomUUID(),
    creadaEn: Date.now() - 120_000,
    expiraEn: vencida ? Date.now() - 60_000 : Date.now() + 60_000,
  });
  sids.push(sid);
  return `sid=${sid}`;
}

async function pedir(ruta: string, cookie: string | null): Promise<request.Response> {
  const peticion = request(app).get(ruta);
  if (cookie !== null) peticion.set('Cookie', cookie);
  return peticion;
}

/** Estado y cuerpo completo: el cuerpo tiene solo `error`, con el mensaje exacto. */
function comprobarRechazo(
  res: request.Response,
  estado: number,
  cuerpo: { error: string },
  caso: string
): void {
  assert.equal(res.status, estado, `${caso}: estado`);
  assert.deepEqual(res.body, cuerpo, `${caso}: cuerpo`);
}

describe('Seguridad · Reportes por REST', () => {
  before(async () => {
    await prepararBase();
  });

  after(() => {
    for (const sid of sids) sesiones.delete(sid);
  });

  test('CA-1: rechaza los reportes sin sesión con 401', async () => {
    const casos: { nombre: string; cookie: string | null }[] = [
      { nombre: 'sin cookie', cookie: null },
      { nombre: 'sid desconocida', cookie: `sid=${crypto.randomUUID()}` },
      { nombre: 'sesión vencida', cookie: abrirSesion('admin', true) },
    ];
    for (const { nombre, cookie } of casos) {
      for (const ruta of RUTAS) {
        comprobarRechazo(await pedir(ruta, cookie), 401, SIN_SESION, `${nombre}, ${ruta}`);
      }
    }
  });

  test('CA-2: rechaza los reportes con otro rol con 403', async () => {
    const roles: Rol[] = ['cliente', 'mozo', 'barista'];
    for (const rol of roles) {
      const cookie = abrirSesion(rol);
      for (const ruta of RUTAS) {
        comprobarRechazo(await pedir(ruta, cookie), 403, SIN_PERMISO, `${rol}, ${ruta}`);
      }
    }
  });

  test('CA-3: un ADMIN lee cada reporte con 200', async () => {
    const cookie = abrirSesion('admin');
    const [facturacion, cantidad, masVendido, ticket, ventas] = await Promise.all(
      RUTAS.map((ruta) => pedir(ruta, cookie))
    );

    for (const [i, res] of [facturacion, cantidad, masVendido, ticket, ventas].entries()) {
      assert.equal(res.status, 200, `${RUTAS[i]}: estado`);
    }
    assert.ok('facturado' in facturacion.body && 'pedidos' in facturacion.body, 'facturacion');
    assert.equal(typeof cantidad.body.cantidadVendida, 'object', 'cantidad-vendida');
    assert.ok(cantidad.body.cantidadVendida !== null, 'cantidad-vendida');
    assert.ok(
      'producto' in masVendido.body &&
        (masVendido.body.producto === null || typeof masVendido.body.producto === 'object'),
      'mas-vendido'
    );
    assert.ok('promedio' in ticket.body, 'ticket-promedio');
    assert.ok(Array.isArray(ventas.body.ventas), 'ventas-por-variedad');
  });
});
