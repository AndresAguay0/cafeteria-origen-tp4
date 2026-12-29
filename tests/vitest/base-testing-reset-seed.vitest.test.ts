import { randomBytes } from 'node:crypto';
import { Server } from 'node:http';
import bcrypt from 'bcryptjs';
import express from 'express';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CATALOGO } from '../../src/catalogo';
import config from '../../src/config';
import { pool } from '../../src/db';
import * as apollo from '../../src/graphql/servidor';
import { errorConMensajeFijo } from '../../src/graphql/seguridad';
import { crearSesion, sesiones } from '../../src/middleware/sesion';
import type { ClienteTesting, EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import { iniciarTesting } from '../../src/testing/servidor';
import { crearContextoMock } from './helpers/doubles';

const aleatorio = () => randomBytes(32).toString('hex');
const entorno = {
  NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '5432',
  DB_NAME: 'origen_test', DB_USER: 'origen_test_app', DB_PASSWORD: aleatorio(),
  SESSION_SECRET: aleatorio(), TEST_RESET_TOKEN: aleatorio(),
  TEST_CLIENT_PASSWORD: aleatorio(), TEST_BARISTA_PASSWORD: aleatorio(),
};
const identidad: EstadoPrivilegiosTesting = {
  database: entorno.DB_NAME, username: entorno.DB_USER, session_username: entorno.DB_USER,
  superuser: false, createdb: false, createrole: false, replication: false,
  bypassrls: false, heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};
const original = config.db;
const eventos: string[] = [];
const escrituras: { sql: string; valores: readonly unknown[] }[] = [];
const sesionesAlConfirmar: number[] = [];
let fallo: 'identidad' | 'escritura' | 'commit' | undefined;
let servidor: ReturnType<typeof apollo.iniciarApolloParaExpress>['servidor'];
let registros: string[];

beforeEach(async () => {
  for (const [clave, valor] of Object.entries(entorno)) vi.stubEnv(clave, valor);
  config.db = {
    host: entorno.DB_HOST, port: Number(entorno.DB_PORT), database: entorno.DB_NAME,
    user: entorno.DB_USER, password: entorno.DB_PASSWORD,
  };
  fallo = undefined;
  registros = [];
  for (const nivel of ['error', 'log', 'warn', 'info'] as const) {
    vi.spyOn(console, nivel).mockImplementation((...args: unknown[]) => {
      registros.push(args.map(String).join(' '));
    });
  }
  vi.spyOn(express.application, 'listen').mockReturnValue(new Server());
  const fabrica = vi.spyOn(apollo, 'iniciarApolloParaExpress');
  const conexiones: { connect(): Promise<ClienteTesting> } = pool;
  vi.spyOn(conexiones, 'connect').mockImplementation(async () => {
    eventos.push('conectar');
    return {
      async query(sql, valores = []) {
        const orden = sql.trim().split(/\s+/)[0].toUpperCase();
        if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(orden)) {
          eventos.push(orden);
          if (orden === 'COMMIT') {
            await Promise.resolve();
            sesionesAlConfirmar.push(sesiones.size);
          }
          if (orden === 'COMMIT' && fallo === 'commit') throw new Error('Confirmación fallida');
        } else if (/\bcurrent_database\s*\(/i.test(sql)) {
          eventos.push('verificar');
          return { rows: [{ ...identidad, superuser: fallo === 'identidad' }] };
        } else if (/\b(TRUNCATE|INSERT|UPDATE|DELETE|MERGE)\b/i.test(sql)) {
          eventos.push('escribir');
          escrituras.push({ sql, valores });
          if (fallo === 'escritura') throw new Error('SQL simulado ' + entorno.TEST_RESET_TOKEN);
        }
        return { rows: [] };
      },
      release() { eventos.push('liberar'); },
    };
  });
  await iniciarTesting();
  const inicioApollo = fabrica.mock.results[0].value;
  await inicioApollo.arranque;
  servidor = inicioApollo.servidor;
  eventos.length = escrituras.length = sesionesAlConfirmar.length = 0;
  const { req, res } = crearContextoMock();
  for (const id of [1, 2]) crearSesion(req, res, { id, username: 'u' + id, rol: 'cliente', nombre: null });
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  config.db = original;
  sesiones.clear();
  await servidor?.stop();
});

type Accion = 'resetear' | 'sembrar';
async function ejecutar(accion: Accion, autorizado = true) {
  const contexto = crearContextoMock();
  if (autorizado) contexto.req.headers['x-test-token'] = entorno.TEST_RESET_TOKEN;
  const { body } = await servidor.executeOperation(
    { query: 'mutation { ' + accion + ' }' }, { contextValue: contexto }
  );
  if (body.kind !== 'single') throw new Error('Respuesta inesperada');
  const salida = JSON.stringify([body.singleResult, registros]);
  for (const dato of [entorno.TEST_RESET_TOKEN, entorno.TEST_CLIENT_PASSWORD, entorno.TEST_BARISTA_PASSWORD]) {
    expect(salida.includes(dato)).toBe(false);
  }
  return body.singleResult;
}

const inicio = ['conectar', 'BEGIN', 'verificar'];
const fin = ['COMMIT', 'liberar'];
const revertir = ['ROLLBACK', 'liberar'];
async function exito(accion: Accion) {
  const respuesta = await ejecutar(accion);
  expect(respuesta.errors?.map(e => e.extensions?.code) ?? []).toEqual([]);
  expect(respuesta.data?.[accion]).toBe(true);
}

it('CA-6: limita TRUNCATE a cinco tablas, reinicia identidades y cierra sesiones tras COMMIT', async () => {
  await exito('resetear');
  expect(eventos).toEqual([...inicio, 'escribir', ...fin]);
  const sql = escrituras[0].sql.toLowerCase().replace(/"|\bpublic\./g, '').trim();
  const tablas = /^truncate\s+(?:table\s+)?([^;]+?)\s+restart\s+identity(?:\s+restrict)?\s*;?$/i.exec(sql);
  expect(tablas?.[1].split(/\s*,\s*/).sort()).toEqual(
    ['comentarios', 'pedido_items', 'pedidos', 'productos', 'usuarios']
  );
  expect(sesionesAlConfirmar).toEqual([2]);
  expect(sesiones.size).toBe(0);
});

it('CA-7: dos resets confirman y liberan por separado aun sin sesiones', async () => {
  await exito('resetear');
  await exito('resetear');
  const ciclo = [...inicio, 'escribir', ...fin];
  expect(eventos).toEqual([...ciclo, ...ciclo]);
  expect(sesionesAlConfirmar).toEqual([2, 0]);
  expect(sesiones.size).toBe(0);
});

for (const [ca, accion] of [['CA-8', 'resetear'], ['CA-11', 'sembrar']] as const) {
  it(ca + ': ' + accion + ' sin token no adquiere cliente', async () => {
    const respuesta = await ejecutar(accion, false);
    expect(respuesta.errors).toEqual([errorConMensajeFijo('FORBIDDEN')]);
    expect(eventos).toEqual([]);
    expect(sesiones.size).toBe(2);
  });

  it(ca + ': ' + accion + ' revierte sin escribir ante privilegios incompatibles', async () => {
    fallo = 'identidad';
    const anteriores = new Map(sesiones);
    const respuesta = await ejecutar(accion);
    expect(respuesta.errors).toEqual([errorConMensajeFijo('FORBIDDEN')]);
    expect(eventos).toEqual([...inicio, ...revertir]);
    expect([...sesiones.keys()].every(sid => anteriores.has(sid))).toBe(true);
    expect(sesiones.size).toBe(anteriores.size);
  });

  for (const etapa of ['escritura', 'commit'] as const) {
    it(ca + ': ' + accion + ' revierte fallo de ' + etapa + ' sin filtrar detalles', async () => {
      fallo = etapa;
      const anteriores = new Map(sesiones);
      const respuesta = await ejecutar(accion);
      expect(escrituras.length).toBeGreaterThan(0);
      expect(eventos).toEqual([...inicio, ...escrituras.map(() => 'escribir'),
        ...(etapa === 'commit' ? ['COMMIT'] : []), ...revertir]);
      expect([...sesiones.keys()].every(sid => anteriores.has(sid))).toBe(true);
      expect(sesiones.size).toBe(anteriores.size);
      expect(respuesta.data).toBeNull();
      expect(respuesta.errors).toEqual([errorConMensajeFijo('INTERNAL_SERVER_ERROR')]);
    });
  }
}

it('CA-9: envía catálogo y cuentas con hashes bcrypt en una única transacción', async () => {
  await exito('sembrar');
  expect(eventos).toEqual([...inicio, ...escrituras.map(() => 'escribir'), ...fin]);
  const valores = escrituras.flatMap(e => e.valores).flat(Infinity);
  for (const producto of CATALOGO) expect(valores.includes(producto.nombre)).toBe(true);
  const hashes = valores.filter((v): v is string => typeof v === 'string' && /^\$2[aby]\$/.test(v));
  for (const [rol, clave] of [['cliente', entorno.TEST_CLIENT_PASSWORD], ['barista', entorno.TEST_BARISTA_PASSWORD]]) {
    expect(valores.includes('testing_' + rol)).toBe(true);
    expect(JSON.stringify(escrituras).includes(clave)).toBe(false);
    expect((await Promise.all(hashes.map(hash => bcrypt.compare(clave, hash)))).some(Boolean)).toBe(true);
  }
}, 15000);

it('CA-10: repetir seed confirma dos veces sin borrar registros ajenos', async () => {
  await exito('sembrar');
  await exito('sembrar');
  expect(eventos.filter(e => e !== 'escribir')).toEqual([...inicio, ...fin, ...inicio, ...fin]);
  expect(escrituras.some(e => /\b(TRUNCATE|DELETE)\b/i.test(e.sql))).toBe(false);
  expect(sesiones.size).toBe(2);
}, 15000);
