import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test, type TestContext } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { Client, type PoolClient, type QueryResult } from 'pg';
import request from 'supertest';
import app from '../src/app';
import config from '../src/config';
import { pool, query } from '../src/db';
import type { EstadoPedido } from '../src/graphql/generated/types';
import { sesiones } from '../src/middleware/sesion';
import type { Pedido, PedidoItem, Producto, Rol } from '../src/tipos';

type RolHabilitado = 'barista' | 'admin';

const estadoEnBase = {
  PENDIENTE: 'abierto',
  EN_PREPARACION: 'preparando',
  LISTO: 'listo',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
} satisfies Record<EstadoPedido, string>;

const recorridoEntrega = [
  ['PENDIENTE', 'EN_PREPARACION'],
  ['EN_PREPARACION', 'LISTO'],
  ['LISTO', 'ENTREGADO'],
] as const;
const permitidas: ReadonlyArray<readonly [EstadoPedido, EstadoPedido]> = [
  ...recorridoEntrega, ['PENDIENTE', 'CANCELADO'],
];

const mensajeRechazo = {
  BAD_USER_INPUT: 'Los datos enviados no son válidos.',
  NOT_FOUND: 'El recurso no existe.',
};

const camposHistoricos = `id estado creadoEn mesa { numero } cliente
  items { producto { id nombre } cantidad subtotal } total`;

after(async () => { await pool.end(); });

async function crearPedido(t: TestContext, estado: string, total = 0) {
  const { rows: [pedido] } = await query<Pedido>(
    'INSERT INTO pedidos (mesa, cliente, estado, total) VALUES ($1, $2, $3, $4) RETURNING *',
    ['3', `Transiciones ${randomUUID()}`, estado, total]
  );
  t.after(async () => { await query('DELETE FROM pedidos WHERE id = $1', [pedido.id]); });
  return pedido;
}

async function leerPedido(id: number, conexion: Pick<Client, 'query'> = pool) {
  const { rows: [pedido] } = await conexion.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [id]);
  const { rows: items } = await conexion.query<Omit<PedidoItem, 'producto_nombre'>>(
    'SELECT * FROM pedido_items WHERE pedido_id = $1 ORDER BY id', [id]
  );
  return { pedido: pedido ?? null, items };
}

async function mutar(rol: Rol | null, id: number | string, estado: EstadoPedido, campos = 'id estado', plazoMs?: number) {
  const sid = randomUUID();
  const peticion = request(app).post('/graphql');
  if (rol !== null) {
    sesiones.set(sid, {
      usuario: { id: 1, username: rol, rol, nombre: null },
      csrfToken: randomUUID(), creadaEn: Date.now(), expiraEn: null,
    });
    peticion.set('Cookie', `sid=${sid}`);
  }
  try {
    peticion.send({
      query: `mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
        cambiarEstadoPedido(id: $id, estado: $estado) { ${campos} }
      }`,
      variables: { id: String(id), estado },
    });
    if (plazoMs !== undefined) peticion.timeout({ deadline: plazoMs });
    const respuesta = await peticion;
    const cuerpo: unknown = respuesta.body;
    return { status: respuesta.status, cuerpo };
  } finally {
    sesiones.delete(sid);
  }
}

async function comprobarRechazo(
  rol: RolHabilitado, id: number, destino: EstadoPedido, code: keyof typeof mensajeRechazo,
  idsObservados = [id]
) {
  const antes = await Promise.all(idsObservados.map(idObservado => leerPedido(idObservado)));
  const respuesta = await mutar(rol, id, destino);
  const despues = await Promise.all(idsObservados.map(idObservado => leerPedido(idObservado)));
  assert.deepEqual(despues, antes, 'El rechazo debe conservar los pedidos y sus ítems');
  assert.deepEqual(respuesta, { status: 200, cuerpo: {
    data: null, errors: [{ message: mensajeRechazo[code], extensions: { code } }],
  } });
}

async function prepararCompra(t: TestContext, estado: EstadoPedido) {
  const lote = randomUUID();
  const { rows: productos } = await query<Pick<Producto, 'id' | 'nombre' | 'precio_base'>>(
    `INSERT INTO productos (nombre, tipo, precio_base, activo)
     VALUES ($1, 'pasteleria', $2, true), ($3, 'pasteleria', $4, true)
     RETURNING id, nombre, precio_base`,
    [`Torta ${lote}`, 300, `Budín ${lote}`, 200]
  );
  const idsProductos = productos.map(({ id }) => id);
  let idPedido: number | undefined;
  t.after(async () => {
    if (idPedido !== undefined) await query('DELETE FROM pedidos WHERE id = $1', [idPedido]);
    await query('DELETE FROM productos WHERE id = ANY($1::int[])', [idsProductos]);
  });
  const { rows: [pedido] } = await query<Pedido>(
    'INSERT INTO pedidos (mesa, cliente, estado, total) VALUES ($1, $2, $3, $4) RETURNING *',
    ['3', `Cliente ${lote}`, estadoEnBase[estado], 800]
  );
  idPedido = pedido.id;

  const torta = productos.find(producto => Number(producto.precio_base) === 300);
  const budin = productos.find(producto => Number(producto.precio_base) === 200);
  assert.ok(torta && budin);
  await query(
    `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
     VALUES ($1, $2, $3, $4), ($1, $5, $6, $7)`,
    [pedido.id, torta.id, 2, 300, budin.id, 1, 200]
  );
  const { items } = await leerPedido(pedido.id);
  assert.deepEqual(items.map(item => Number(item.precio_unitario)), [300, 200]);
  const { rows: [actual] } = await query<Pick<Producto, 'precio_base' | 'activo'>>(
    'UPDATE productos SET precio_base = $1, activo = false WHERE id = $2 RETURNING precio_base, activo',
    [450, torta.id]
  );
  assert.equal(Number(actual.precio_base), 450);
  assert.equal(actual.activo, false);

  const detalle = {
    id: String(pedido.id), creadoEn: pedido.creado_en.toISOString(),
    mesa: { numero: 3 }, cliente: pedido.cliente, total: 800,
    items: [
      { producto: { id: String(torta.id), nombre: torta.nombre }, cantidad: 2, subtotal: 600 },
      { producto: { id: String(budin.id), nombre: budin.nombre }, cantidad: 1, subtotal: 200 },
    ],
  };
  return { pedido, items, detalle };
}

test('CA-18: devuelve NOT_FOUND para un ID válido ausente y conserva el pedido de control', async t => {
  const control = await crearPedido(t, 'abierto');
  const ausente = await crearPedido(t, 'abierto');
  await query('DELETE FROM pedidos WHERE id = $1', [ausente.id]);
  assert.deepEqual(await leerPedido(ausente.id), { pedido: null, items: [] });
  await comprobarRechazo('admin', ausente.id, 'EN_PREPARACION', 'NOT_FOUND', [ausente.id, control.id]);
});

test('CA-20: BARISTA y ADMIN preparan, sirven y conservan el detalle histórico (autorizacion-rol CA-16)', async t => {
  for (const rol of ['barista', 'admin'] as const) {
    let compra: Awaited<ReturnType<typeof prepararCompra>> | undefined;
    for (const [origen, destino] of recorridoEntrega) {
      await t.test(`${rol.toUpperCase()} ${origen} a ${destino}`, async () => {
        // Si el paso anterior falló, comprobar este desde su origen con otro pedido.
        const actual = compra ?? await prepararCompra(t, origen);
        compra = undefined;
        const { pedido, items, detalle } = actual;
        const antes = await leerPedido(pedido.id);
        assert.deepEqual(antes, { pedido: { ...pedido, estado: estadoEnBase[origen] }, items });

        const respuesta = await mutar(rol, pedido.id, destino, camposHistoricos);
        const despues = await leerPedido(pedido.id);
        assert.deepEqual({ respuesta, despues }, {
          respuesta: { status: 200, cuerpo: { data: { cambiarEstadoPedido: { ...detalle, estado: destino } } } },
          despues: { pedido: { ...pedido, estado: estadoEnBase[destino] }, items },
        });
        compra = actual;
      });
    }
  }
});

test('CA-21: cancela un pedido pendiente y solo cambia su estado persistido', async t => {
  const pedido = await crearPedido(t, 'abierto');
  const antes = await leerPedido(pedido.id);
  const respuesta = await mutar('barista', pedido.id, 'CANCELADO');
  const despues = await leerPedido(pedido.id);
  assert.deepEqual({ respuesta, despues }, {
    respuesta: { status: 200, cuerpo: { data: { cambiarEstadoPedido: { id: String(pedido.id), estado: 'CANCELADO' } } } },
    despues: { ...antes, pedido: { ...pedido, estado: 'cancelado' } },
  });
});

test('CA-22: rechaza los 21 pares inválidos sin modificar el pedido', async t => {
  const estados = Object.keys(estadoEnBase) as EstadoPedido[];
  const invalidas = estados.flatMap(origen => estados
    .filter(destino => !permitidas.some(([desde, hasta]) => desde === origen && hasta === destino))
    .map(destino => ({ origen, destino })));
  assert.equal(invalidas.length, 21);
  for (const [indice, { origen, destino }] of invalidas.entries()) {
    const rol = indice % 2 === 0 ? 'barista' : 'admin';
    await t.test(`${origen} a ${destino} con ${rol.toUpperCase()}`, async caso => {
      const pedido = await crearPedido(caso, estadoEnBase[origen]);
      await comprobarRechazo(rol, pedido.id, destino, 'BAD_USER_INPUT');
    });
  }
});

test('CA-23: rechaza el estado de origen desconocido y conserva su valor persistido', async t => {
  const pedido = await crearPedido(t, 'estado-anterior-desconocido');
  await comprobarRechazo('admin', pedido.id, 'EN_PREPARACION', 'BAD_USER_INPUT');
});

// El segundo solicitante también puede esperar al primero en la cola del bloqueo de fila.
const SQL_TRANSACCIONES_BLOQUEADAS = `
  WITH RECURSIVE espera(pid) AS (
    SELECT $1::integer
    UNION
    SELECT actividad.pid
    FROM pg_stat_activity AS actividad
    JOIN espera ON espera.pid = ANY(pg_blocking_pids(actividad.pid))
    WHERE actividad.datname = current_database() AND actividad.usename = current_user
      AND actividad.wait_event_type = 'Lock'
  )
  SELECT pid FROM espera WHERE pid <> $1::integer ORDER BY pid
`;

type DestinoConcurrente = 'EN_PREPARACION' | 'CANCELADO';

function enviarTransiciones(id: number) {
  const intentos: ReadonlyArray<{ rol: RolHabilitado; destino: DestinoConcurrente }> = [
    { rol: 'barista', destino: 'EN_PREPARACION' },
    { rol: 'admin', destino: 'CANCELADO' },
  ];
  return Promise.allSettled(intentos.map(async ({ rol, destino }) => ({
    destino, respuesta: await mutar(rol, id, destino, 'id estado', 8_000),
  })));
}

test('CA-24: dos transacciones concurrentes producen una sola transición persistida', { timeout: 20_000 }, async t => {
  const opcionesPostgres = {
    ...config.db, connectionTimeoutMillis: 2_500, query_timeout: 2_500,
    statement_timeout: 2_500, lock_timeout: 2_500, idle_in_transaction_session_timeout: 12_000,
  };
  const bloqueo = new Client(opcionesPostgres);
  const observador = new Client(opcionesPostgres);
  const marca = `Concurrencia ${randomUUID()}`;
  const logs = t.mock.method(console, 'error');
  const activas = new Set<PoolClient>();
  let adquisiciones = 0;
  const adquirir = (conexion: PoolClient) => { adquisiciones++; activas.add(conexion); };
  const liberar = (_error: Error | undefined, conexion: PoolClient) => { activas.delete(conexion); };
  let pendientes: ReturnType<typeof enviarTransiciones> | undefined;
  let observadorConectado = false;

  try {
    await observador.connect();
    observadorConectado = true;
    const { rows: [pedido] } = await observador.query<Pedido>(
      'INSERT INTO pedidos (mesa, cliente, estado, total) VALUES ($1, $2, $3, $4) RETURNING *',
      ['3', marca, 'abierto', 0]
    );
    let bloqueadas: { pid: number }[] = [];
    try {
      await bloqueo.connect();
      await bloqueo.query('BEGIN');
      const { rows: [bloqueada] } = await bloqueo.query<{ pid: number; estado: string }>(
        'SELECT pg_backend_pid() AS pid, estado FROM pedidos WHERE id = $1 FOR UPDATE', [pedido.id]
      );
      assert.equal(bloqueada.estado, 'abierto');
      pool.on('acquire', adquirir);
      pool.on('release', liberar);
      pendientes = enviarTransiciones(pedido.id);
      let respondieron = false;
      void pendientes.then(() => { respondieron = true; });

      const limite = performance.now() + 4_000;
      while (!respondieron && performance.now() < limite) {
        ({ rows: bloqueadas } = await observador.query<{ pid: number }>(
          SQL_TRANSACCIONES_BLOQUEADAS, [bloqueada.pid]
        ));
        if (bloqueadas.length >= 2) break;
      }
    } finally {
      // Cerrar la conexión coordinadora revierte su transacción y libera la fila.
      await bloqueo.end();
    }

    const resultados = (await pendientes).map(resultado => {
      if (resultado.status === 'rejected') {
        throw new Error('CA-24: falló el transporte HTTP o venció su plazo.', { cause: resultado.reason });
      }
      return resultado.value;
    });
    const { rows: [persistido] } = await observador.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [pedido.id]);

    const servicioDeshabilitado = logs.mock.calls.filter(({ arguments: [canal, detalle] }) =>
      canal === '[graphql]' && detalle === 'El cambio de estado por GraphQL todavía no está habilitado.'
    ).length;
    if (servicioDeshabilitado === 2 && adquisiciones === 0 && bloqueadas.length === 0) {
      for (const { respuesta } of resultados) {
        assert.deepEqual(respuesta, { status: 200, cuerpo: {
          data: null, errors: [{ message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
        } });
      }
      assert.deepEqual(persistido, pedido);
      assert.fail('RED CA-24: el servicio de transición todavía no está habilitado. Las dos solicitudes respondieron sin adquirir conexiones de aplicación.');
    }

    assert.equal(new Set(bloqueadas.map(({ pid }) => pid)).size, 2,
      `CA-24: no se observaron dos transacciones esperando simultáneamente sobre la fixture. PIDs: ${JSON.stringify(bloqueadas)}`);
    assert.equal(activas.size, 0, 'CA-24: las solicitudes deben devolver sus conexiones');
    const ganadoras = resultados.filter(({ destino, respuesta }) => isDeepStrictEqual(respuesta, {
      status: 200, cuerpo: { data: { cambiarEstadoPedido: { id: String(pedido.id), estado: destino } } },
    }));
    assert.equal(ganadoras.length, 1, `CA-24: se esperaba exactamente un éxito. ${JSON.stringify(resultados)}`);
    const [ganadora] = ganadoras;
    const perdedora = resultados.find(resultado => resultado !== ganadora);
    assert.deepEqual(perdedora?.respuesta, { status: 200, cuerpo: {
      data: null, errors: [{ message: mensajeRechazo.BAD_USER_INPUT, extensions: { code: 'BAD_USER_INPUT' } }],
    } });
    assert.deepEqual(persistido, { ...pedido, estado: estadoEnBase[ganadora.destino] });
  } finally {
    await pendientes;
    pool.off('acquire', adquirir);
    pool.off('release', liberar);
    try {
      // Si la aplicación dejó una conexión prestada ante un fallo, descartarla antes del borrado.
      for (const conexion of activas) conexion.release(true);
      if (observadorConectado) await observador.query('DELETE FROM pedidos WHERE cliente = $1', [marca]);
    } finally {
      await observador.end();
    }
  }
});

const errorInterno = { message: 'Error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } };

interface SentenciaObservada {
  conexion: Client;
  sql: string;
  valores: readonly unknown[];
}

function verificarParametro(sentencia: SentenciaObservada, patron: RegExp, esperado: string | number) {
  const posicion = patron.exec(sentencia.sql)?.[1];
  assert.ok(posicion, `Falta el parámetro en ${sentencia.sql}`);
  assert.equal(String(sentencia.valores[Number(posicion) - 1]), String(esperado));
  const sinPosiciones = sentencia.sql.replace(/\$\d+/g, '?');
  assert.doesNotMatch(sinPosiciones, new RegExp(`\\b${esperado}\\b`, 'i'));
}

test('CA-25: liga ID y estado, revierte tras un fallo previo al COMMIT y libera la fila', { timeout: 20_000 }, async t => {
  const { pedido } = await prepararCompra(t, 'PENDIENTE');
  const observador = new Client({
    ...config.db, connectionTimeoutMillis: 2_500, query_timeout: 2_500, statement_timeout: 2_500,
  });
  const detallePrivado = `CA-25 ${randomUUID()} SELECT estado FROM pedidos`;
  const logs = t.mock.method(console, 'error');
  const prestadas = new Set<PoolClient>();
  const devueltas = new Set<PoolClient>();
  let adquisiciones = 0;
  const adquirir = (conexion: PoolClient) => { adquisiciones++; prestadas.add(conexion); };
  const liberar = (_error: Error | undefined, conexion: PoolClient) => {
    prestadas.delete(conexion);
    devueltas.add(conexion);
  };

  try {
    await observador.connect();
    const antes = await leerPedido(pedido.id, observador);
    assert.equal(antes.pedido?.estado, 'abierto');

    const sentencias: SentenciaObservada[] = [];
    const esUpdate = /^UPDATE\s+(?:public\.)?pedidos\b/i;
    const original = Client.prototype.query;
    let commit: SentenciaObservada | undefined;
    let falloInyectado = false;
    async function fallarAntesDelCommit(conexion: Client): Promise<never> {
      const { rows: [fila] }: QueryResult<Pick<Pedido, 'estado'>> = await Reflect.apply(original, conexion, [
        'SELECT estado FROM pedidos WHERE id = $1', [pedido.id],
      ]);
      assert.equal(fila?.estado, 'preparando', 'La escritura debe ser visible en su transacción');
      assert.deepEqual(await leerPedido(pedido.id, observador), antes,
        'La escritura todavía no debe ser visible en la otra conexión');
      try {
        // PostgreSQL aborta la transacción al intentar convertir este detalle privado a entero.
        await Reflect.apply(original, conexion, ['SELECT $1::integer', [detallePrivado]]);
      } catch (error) {
        assert.ok(error instanceof Error && 'code' in error && error.code === '22P02');
        assert.ok(error.message.includes(detallePrivado));
        falloInyectado = true;
        throw error;
      }
      assert.fail('CA-25: PostgreSQL aceptó inesperadamente la conversión usada como fallo');
    }

    const espia = t.mock.method(Client.prototype, 'query', function (this: Client, ...args: unknown[]) {
      if (this === observador) return Reflect.apply(original, this, args);
      const entrada = args[0] as string | { text?: string; values?: unknown[] } | undefined;
      const texto = typeof entrada === 'string' ? entrada : entrada?.text;
      if (texto === undefined) return Reflect.apply(original, this, args);
      const parametros = typeof entrada === 'string' ? args[1] : entrada?.values ?? args[1];
      const sentencia = {
        conexion: this, sql: texto.trim().replaceAll('"', ''),
        valores: Array.isArray(parametros) ? parametros : [],
      };
      const escribio = sentencias.some(anterior => anterior.conexion === this && esUpdate.test(anterior.sql));
      sentencias.push(sentencia);
      if (escribio && /^COMMIT\b/i.test(sentencia.sql)) {
        commit = sentencia;
        return fallarAntesDelCommit(this);
      }
      return Reflect.apply(original, this, args);
    });

    pool.on('acquire', adquirir);
    pool.on('release', liberar);
    let respuesta: Awaited<ReturnType<typeof mutar>>;
    try {
      respuesta = await mutar('barista', pedido.id, 'EN_PREPARACION', 'id estado', 8_000);
    } finally {
      espia.mock.restore();
    }
    const despues = await leerPedido(pedido.id, observador);
    assert.deepEqual(respuesta, { status: 200, cuerpo: { data: null, errors: [errorInterno] } });
    assert.deepEqual(despues, antes, 'La otra conexión debe conservar la cabecera y los ítems originales');
    const servicioDeshabilitado = logs.mock.calls.some(({ arguments: [canal, detalle] }) =>
      canal === '[graphql]' && detalle === 'El cambio de estado por GraphQL todavía no está habilitado.'
    );
    if (servicioDeshabilitado && adquisiciones === 0 && sentencias.length === 0) {
      assert.fail('RED CA-25: el servicio de transición todavía no está habilitado. No ejecutó SQL, no se inyectó el fallo y no hubo rollback de la aplicación.');
    }

    assert.ok(commit && falloInyectado, 'CA-25: faltó ejecutar el fallo entre la escritura real y el COMMIT');
    const transaccion = sentencias.filter(({ conexion }) => conexion === commit?.conexion);
    const inicio = transaccion.findIndex(({ sql }) => /^BEGIN\b/i.test(sql));
    const lectura = transaccion.findIndex(({ sql }) => /\bFROM\s+(?:public\.)?pedidos\b[\s\S]*\bFOR\s+UPDATE\b/i.test(sql));
    const escritura = transaccion.findIndex(({ sql }) => esUpdate.test(sql));
    const confirmacion = transaccion.indexOf(commit);
    const reversion = transaccion.findIndex(({ sql }) => /^ROLLBACK\b/i.test(sql));
    assert.ok(inicio >= 0 && inicio < lectura && lectura < escritura && escritura < confirmacion && confirmacion < reversion,
      'Se esperaba BEGIN, SELECT FOR UPDATE, UPDATE, COMMIT interceptado y ROLLBACK en la misma conexión');
    const idLigado = /\bid\s*=\s*\$(\d+)\b/i;
    verificarParametro(transaccion[lectura], idLigado, pedido.id);
    verificarParametro(transaccion[escritura], idLigado, pedido.id);
    verificarParametro(transaccion[escritura], /\bSET\s+estado\s*=\s*\$(\d+)\b/i, 'preparando');

    const { rows } = await observador.query<Pedido>('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE NOWAIT', [pedido.id]);
    assert.deepEqual(rows, [antes.pedido], 'La fila original debe poder bloquearse desde la otra conexión');
    assert.equal(prestadas.size, 0, 'El servicio debe devolver las conexiones al pool');
    assert.ok([...devueltas].some(conexion => Object.is(conexion, commit?.conexion)),
      'Debe devolverse la conexión que ejecutó la escritura y el rollback');
  } finally {
    pool.off('acquire', adquirir);
    pool.off('release', liberar);
    try {
      for (const conexion of prestadas) conexion.release(true);
    } finally {
      await observador.end();
    }
  }
});

test('CA-26: devuelve únicamente los códigos y mensajes fijos de los errores de pedidos', async t => {
  const pendiente = await crearPedido(t, 'abierto');
  const datoPrivado = `entrada privada ${randomUUID()} SELECT estado FROM pedidos`;
  const desconocido = await crearPedido(t, datoPrivado);
  const ausente = await crearPedido(t, 'abierto');
  await query('DELETE FROM pedidos WHERE id = $1', [ausente.id]);
  assert.deepEqual(await leerPedido(ausente.id), { pedido: null, items: [] });

  const casos: ReadonlyArray<{ nombre: string; rol: Rol | null; id: number | string; estado: EstadoPedido;
    code: string; message: string }> = [
    { nombre: 'visitante', rol: null, id: pendiente.id, estado: 'EN_PREPARACION',
      code: 'UNAUTHENTICATED', message: 'Necesitás iniciar sesión.' },
    { nombre: 'rol insuficiente', rol: 'mozo', id: pendiente.id, estado: 'EN_PREPARACION',
      code: 'FORBIDDEN', message: 'No tenés permisos para esta operación.' },
    { nombre: 'identificador inválido', rol: 'barista', id: datoPrivado, estado: 'EN_PREPARACION',
      code: 'BAD_USER_INPUT', message: mensajeRechazo.BAD_USER_INPUT },
    { nombre: 'transición inválida', rol: 'barista', id: pendiente.id, estado: 'ENTREGADO',
      code: 'BAD_USER_INPUT', message: mensajeRechazo.BAD_USER_INPUT },
    { nombre: 'origen desconocido al modificar', rol: 'admin', id: desconocido.id, estado: 'EN_PREPARACION',
      code: 'BAD_USER_INPUT', message: mensajeRechazo.BAD_USER_INPUT },
    { nombre: 'pedido ausente', rol: 'admin', id: ausente.id, estado: 'EN_PREPARACION',
      code: 'NOT_FOUND', message: mensajeRechazo.NOT_FOUND },
  ];
  for (const { nombre, rol, id, estado, code, message } of casos) {
    await t.test(nombre, async () => {
      assert.deepEqual(await mutar(rol, id, estado), { status: 200, cuerpo: {
        data: null, errors: [{ message, extensions: { code } }],
      } });
    });
  }
  await t.test('estado desconocido al leer', async () => {
    const respuesta = await request(app).post('/graphql').send({
      query: 'query ($id: ID!) { pedido(id: $id) { id estado } }', variables: { id: String(desconocido.id) },
    });
    assert.equal(respuesta.status, 200);
    assert.deepEqual(respuesta.body, { data: { pedido: null }, errors: [errorInterno] });
  });
});
