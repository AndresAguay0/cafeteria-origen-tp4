import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import { ApolloServer } from '@apollo/server';
import bcrypt from 'bcryptjs';
import express from 'express';
import type { PoolClient } from 'pg';
import { CATALOGO } from '../../src/catalogo';
import type { Contexto } from '../../src/graphql/contexto';
import { errorConMensajeFijo } from '../../src/graphql/seguridad';
import { crearSesion, sesiones } from '../../src/middleware/sesion';
import { ejecutarOperacionTesting, type ClienteTesting } from '../../src/testing/aislamiento';
import type { Usuario } from '../../src/tipos';

// Destructivo. Ejecutar en exclusiva, nunca con la bandera de solo lectura de CA-5.
const habilitada = process.env.TEST_BASE_TESTING_RESET_SEED === '1';
const tablas = ['usuarios', 'productos', 'pedidos', 'pedido_items', 'comentarios'] as const;

test('Reset y seed en PostgreSQL dedicado', { skip: !habilitada }, async t => {
  const env = process.env;
  assert.ok(env.NODE_ENV === 'test' && env.DB_NAME === 'origen_test' && env.DB_USER === 'origen_test_app');
  assert.ok(env.DB_HOST === '127.0.0.1' || env.DB_HOST === 'db-test');
  assert.ok(env.TEST_RESET_TOKEN && env.TEST_CLIENT_PASSWORD && env.TEST_BARISTA_PASSWORD);
  const token = env.TEST_RESET_TOKEN;
  const claves = { cliente: env.TEST_CLIENT_PASSWORD, barista: env.TEST_BARISTA_PASSWORD };
  const { iniciarTesting } = await import('../../src/testing/servidor');
  const { pool } = await import('../../src/db');
  const { autenticar } = await import('../../src/services/usuarios.service');
  // Node 22 omite los hooks siguientes si uno falla. Registrar el cierre
  // del pool antes del arranque y habilitar la limpieza solo tras validarlo.
  let apollo: ApolloServer<Contexto> | undefined;
  t.after(async () => {
    const fallos: string[] = [];
    if (apollo) {
      for (const nombre of ['resetear', 'sembrar'] as const) {
        try {
          await mutacion(nombre);
        } catch {
          fallos.push(`Falló ${nombre}. Base no restaurada.`);
          break;
        }
      }
      try {
        await apollo.stop();
      } catch {
        fallos.push('Fallo de cierre de Apollo');
      }
    }
    sesiones.clear();
    try {
      await pool.end();
    } catch {
      fallos.push('Fallo de cierre de pool');
    }
    if (fallos.length) {
      // Node puede conservar solo el error original de la prueba.
      const mensaje = fallos.join(' ');
      console.error(mensaje);
      const error = new Error(mensaje);
      delete error.stack;
      throw error;
    }
  });

  // Usar el esquema real sin publicar el servidor ni enviar credenciales por HTTP.
  const escucha = t.mock.method(express.application, 'listen', () => undefined);
  const arranque = t.mock.method(ApolloServer.prototype, 'start');
  await iniciarTesting(); // Valida entorno completo, identidad y privilegios antes de escuchar.
  assert.equal(escucha.mock.callCount(), 1);
  assert.equal(arranque.mock.callCount(), 1);
  const inicioApollo = arranque.mock.calls[0];
  await inicioApollo.result;
  const servidor = inicioApollo.this as ApolloServer<Contexto>;

  const contexto = {
    usuario: null, req: { headers: { 'x-test-token': token }, get: (k: string) =>
      k.toLowerCase() === 'x-test-token' ? token : undefined }, res: { cookie() {} },
  } as unknown as Contexto;
  apollo = servidor;

  async function mutacion(nombre: 'resetear' | 'sembrar', falla = false) {
    const { body } = await servidor.executeOperation(
      { query: 'mutation { ' + nombre + ' }' }, { contextValue: contexto }
    );
    assert.ok(body.kind === 'single');
    const resultado = body.singleResult;
    if (falla) {
      assert.ok(resultado.data === null);
      assert.ok(JSON.stringify(resultado.errors) === JSON.stringify([errorConMensajeFijo('INTERNAL_SERVER_ERROR')]));
    } else {
      assert.ok(!resultado.errors && resultado.data?.[nombre] === true, 'Mutación no confirmada');
    }
  }

  async function preparar(escribir: (cliente: ClienteTesting) => Promise<void>) {
    await ejecutarOperacionTesting({
      token, tokenEsperado: token, databaseEsperada: 'origen_test', usernameEsperado: 'origen_test_app',
      adquirirCliente: () => pool.connect(), escribir,
    });
  }

  async function poblar() {
    await mutacion('resetear');
    await mutacion('sembrar');
    await preparar(async c => {
      await c.query('INSERT INTO public.comentarios DEFAULT VALUES');
      await c.query(`WITH p AS (INSERT INTO public.pedidos DEFAULT VALUES RETURNING id)
        INSERT INTO public.pedido_items (pedido_id, producto_id, cantidad)
        SELECT p.id, min(productos.id), 1 FROM p CROSS JOIN public.productos GROUP BY p.id`);
    });
    for (const tabla of tablas) {
      assert.ok((await pool.query('SELECT 1 FROM public.' + tabla + ' LIMIT 1')).rowCount === 1);
    }
    return crearSesion(contexto.req, contexto.res, { id: 1, username: 'testing_cliente', rol: 'cliente', nombre: null });
  }

  async function vacia() {
    for (const tabla of tablas) {
      assert.equal((await pool.query('SELECT 1 FROM public.' + tabla + ' LIMIT 1')).rowCount, 0);
      const secuencia = await pool.query('SELECT last_value::int, is_called FROM public.' + tabla + '_id_seq');
      assert.deepEqual(secuencia.rows, [{ last_value: 1, is_called: false }]);
    }
  }

  async function estadoSeed(conAjenos = false) {
    const productos = await pool.query(`SELECT nombre, tipo, variedad, tamano, gramos, descripcion,
      precio_base::float8, precio_por_gramo::float8, activo FROM public.productos ORDER BY nombre COLLATE "C"`);
    assert.equal(productos.rows.length, CATALOGO.length + Number(conAjenos));
    for (const producto of CATALOGO) {
      assert.deepEqual(productos.rows.find(p => p.nombre === producto.nombre), { ...producto, activo: true });
    }
    const { rows } = await pool.query<Usuario>('SELECT * FROM public.usuarios ORDER BY username');
    assert.equal(rows.length, 2 + Number(conAjenos));
    for (const rol of ['cliente', 'barista'] as const) {
      const cuenta = rows.find(u => u.username === 'testing_' + rol);
      assert.ok(cuenta && cuenta.rol === rol && cuenta.nombre?.trim());
      assert.ok(await bcrypt.compare(claves[rol], cuenta.password));
      assert.ok((await autenticar(cuenta.username, claves[rol]))?.id === cuenta.id);
    }
    return {
      productos: productos.rows.filter(p => p.nombre !== 'Ajeno'),
      cuentas: rows.filter(u => u.username !== 'ajeno').map(({ username, rol, nombre }) => ({ username, rol, nombre })),
    };
  }

  await t.test('CA-6: vacía cinco tablas, reinicia sus secuencias y revoca la sesión', async () => {
    const sid = await poblar();
    assert.ok(sesiones.has(sid));
    await mutacion('resetear');
    await vacia();
    assert.ok(!sesiones.has(sid));
  });

  await t.test('CA-7: conserva el estado vacío tras repetir reset', async () => {
    await mutacion('resetear');
    await mutacion('resetear');
    await vacia();
  });

  await t.test('CA-9: catálogo completo, roles y autenticación con ambas claves configuradas', async () => {
    await mutacion('resetear');
    await mutacion('sembrar');
    await estadoSeed();
  });

  await t.test('CA-10: corrige divergencias, conserva registros ajenos y reproduce el estado lógico', async () => {
    await mutacion('resetear');
    await mutacion('sembrar');
    const inicial = await estadoSeed();
    await mutacion('sembrar');
    assert.deepEqual(await estadoSeed(), inicial);
    await preparar(async c => {
      await c.query('UPDATE public.productos SET activo = false, precio_base = 1');
      await c.query("UPDATE public.usuarios SET rol = 'mozo', nombre = NULL, password = $1",
        [await bcrypt.hash(randomBytes(32).toString('hex'), 10)]);
      await c.query("INSERT INTO public.productos (nombre,tipo) VALUES ('Ajeno','pasteleria')");
      await c.query("INSERT INTO public.usuarios (username,password) VALUES ('ajeno',$1)",
        [await bcrypt.hash(randomBytes(32).toString('hex'), 10)]);
    });
    async function ajenos() {
      const usuario = await pool.query("SELECT * FROM public.usuarios WHERE username = 'ajeno'");
      const producto = await pool.query("SELECT * FROM public.productos WHERE nombre = 'Ajeno'");
      assert.equal(usuario.rowCount, 1);
      assert.equal(producto.rowCount, 1);
      return JSON.stringify([usuario.rows, producto.rows]);
    }
    const anteriores = await ajenos();
    await mutacion('sembrar');
    assert.ok(await ajenos() === anteriores, 'El seed alteró registros ajenos');
    assert.deepEqual(await estadoSeed(true), inicial);
    await mutacion('resetear');
    await mutacion('sembrar');
    assert.deepEqual(await estadoSeed(), inicial);
  });

  for (const [ca, accion] of [['CA-8', 'resetear'], ['CA-11', 'sembrar']] as const) {
    await t.test(ca + ': revierte después de una escritura efectiva', async sub => {
      const sid = await poblar();
      if (accion === 'sembrar') {
        await preparar(async c => {
          await c.query('UPDATE public.productos SET activo = false');
          await c.query("UPDATE public.usuarios SET rol = 'mozo'");
        });
      }
      async function filas() {
        const estado = [];
        for (const tabla of tablas) {
          estado.push((await pool.query('SELECT * FROM public.' + tabla + ' ORDER BY id')).rows);
          // RESTART IDENTITY se revierte. nextval de un INSERT no es transaccional.
          if (accion === 'resetear') {
            estado.push((await pool.query('SELECT last_value, is_called FROM public.' + tabla + '_id_seq')).rows);
          }
        }
        return JSON.stringify(estado);
      }
      const antes = await filas();
      let inyectado = false;
      const interceptar = (cliente: PoolClient) => {
        const consulta = cliente.query.bind(cliente);
        const espia = sub.mock.method(cliente, 'query', async (sql: string, params?: unknown[]) => {
          const resultado = await consulta(sql, params);
          if (/^\s*(TRUNCATE|INSERT|UPDATE|MERGE)\b/i.test(sql)) {
            espia.mock.restore();
            inyectado = true;
            throw new Error('Fallo controlado después de escribir');
          }
          return resultado;
        });
      };
      pool.once('acquire', interceptar);
      try {
        await mutacion(accion, true);
      } finally {
        pool.off('acquire', interceptar);
        sub.mock.restoreAll();
      }
      assert.ok(inyectado);
      assert.ok(await filas() === antes, 'Se conservaron cambios parciales');
      assert.ok(sesiones.has(sid));
    });
  }
});
