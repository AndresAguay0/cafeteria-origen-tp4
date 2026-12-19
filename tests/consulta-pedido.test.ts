import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import request from 'supertest';
import { crearApp } from '../src/app';
import type { QueryPedidoArgs } from '../src/graphql/generated/types';
import { Pedido } from '../src/graphql/resolvers/pedido';
import { Query } from '../src/graphql/resolvers/query';
import { Usuario } from '../src/graphql/resolvers/usuario';
import { sesiones } from '../src/middleware/sesion';
import type { Rol } from '../src/tipos';

const nombre = `Cliente-${randomUUID()}`;
const pedidos = new Map([
  ['1', { estado: 'PENDIENTE', cliente: nombre }],
  ['2', { estado: 'LISTO', cliente: null }],
]);

// Solo la lectura raíz se sustituye. El contexto y los campos usan los resolvers reales.
const app = crearApp({
  resolvers: {
    Pedido,
    Usuario,
    Query: {
      yo: Query.yo,
      pedido: (_: unknown, { id }: QueryPedidoArgs) => pedidos.get(id),
    },
  },
});

async function verificarCliente(rol: Rol | null, esperado: string | null) {
  const sid = randomUUID();
  if (rol) {
    sesiones.set(sid, {
      usuario: { id: 1, username: rol, nombre: null, rol },
      csrfToken: randomUUID(),
      creadaEn: Date.now(),
      expiraEn: null,
    });
  }

  try {
    const peticion = request(app).post('/graphql');
    if (rol) peticion.set('Cookie', `sid=${sid}`);
    const res = await peticion.send({
      query: `{
        yo { rol }
        conNombre: pedido(id: "1") { estado titular: cliente }
        sinNombre: pedido(id: "2") { estado titular: cliente }
      }`,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.errors, undefined);
    assert.deepEqual(res.body.data, {
      yo: rol ? { rol: rol.toUpperCase() } : null,
      conNombre: { estado: 'PENDIENTE', titular: esperado },
      sinNombre: { estado: 'LISTO', titular: null },
    });
    if (esperado === null) assert.ok(!res.text.includes(nombre), 'Se expuso el nombre del cliente');
  } finally {
    if (rol) sesiones.delete(sid);
  }
}

test('CA-12: oculta cliente con alias sin sesión (autorizacion-rol CA-6)', async () => {
  await verificarCliente(null, null);
});

test('CA-13: oculta cliente con alias al rol CLIENTE (autorizacion-rol CA-7)', async () => {
  await verificarCliente('cliente', null);
});

test('CA-14: BARISTA, MOZO y ADMIN reciben el nombre o null con alias (autorizacion-rol CA-8 y CA-9)', async () => {
  for (const rol of ['barista', 'mozo', 'admin'] as const) {
    await verificarCliente(rol, nombre);
  }
});
