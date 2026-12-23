import { test, describe, before, beforeEach, after, type TestContext } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { vigenciaHttpReservada } from '../src/testing/vigencia-http-reservada';

// El ámbito identifica la ruta de carga. La autorización corresponde al bootstrap
// y el alcance exacto se exige también al recibir los accesos de E.
if (vigenciaHttpReservada.getStore()) {
  registrarFalla30();
} else {
  registrarHistoricos();
}

function registrarFalla30() {
  const { bloque, seleccionFalla30 } = require('./falla-30') as typeof import('./falla-30');
  const recursosCaso: typeof import('./falla-30-recursos') = require('./falla-30-recursos');
  const exigir: typeof recursosCaso.exigir = recursosCaso.exigir;
  const seleccion = seleccionFalla30();
  const { z } = require('zod') as typeof import('zod');
  const parcial = z.object({ data: z.object({ crearPedido: z.object({ id: z.unknown() }) }) });
  // Pedido.id serializa como cadena decimal positiva el SERIAL de PostgreSQL.
  const idPedido = z.string().regex(/^[1-9]\d*$/).refine(id => Number(id) <= 2_147_483_647);
  const historial = z.object({ data: z.object({ crearPedido: z.object({
    mesa: z.object({ pedidos: z.array(z.strictObject({ id: idPedido })) }),
  }) }) });

  const operaciones = {
    24: `mutation ClienteAnonimo($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id total cliente }
    }`,
    25: `mutation ClienteConSesion($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id total ...Nombre }
    }
    fragment Nombre on Pedido { nombre: cliente }`,
    26: `mutation ClientePersonal($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id cliente }
    }`,
    27: `mutation MesaAnonima($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id total mesa { numero pedidos { id } } }
    }`,
    28: `mutation MesaCliente($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id total mesa { numero ...Historial } }
    }
    fragment Historial on Mesa { historial: pedidos { id } }`,
    29: `mutation MesaPersonal($input: NuevoPedidoInput!) {
      crearPedido(input: $input) { id mesa { numero pedidos { id } } }
    }`,
  };

  function escenario(ca: keyof typeof operaciones, rol?: import('../src/tipos').Rol) {
    return seleccion.ejecutar(rol, operaciones[ca], ca >= 27, async (recursos, { cuerpo, estado, texto }) => {
      const resultado = parcial.safeParse(cuerpo);
      if (resultado.success) recursos.capturarId(resultado.data.data.crearPedido.id);
      exigir(estado === 200, 'crearPedido debe responder HTTP 200.');
      const id = await recursos.comprobarPersistencia(ca === 24 || ca === 25);
      const total = recursosCaso.precio;
      const numero = recursos.mesaId;
      let esperado: unknown;
      switch (ca) {
        case 24:
        case 25:
          exigir(!texto.includes(recursos.cliente) && !JSON.stringify(cuerpo).includes(recursos.cliente),
            'Se expuso el nombre en el cuerpo HTTP.');
          esperado = { data: { crearPedido: { id, total, [ca === 24 ? 'cliente' : 'nombre']: null } } };
          break;
        case 26:
          esperado = { data: { crearPedido: { id, cliente: recursos.cliente } } };
          break;
        case 27:
        case 28:
          esperado = {
            data: { crearPedido: { id, total, mesa: null } },
            errors: [ca === 27
              ? { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } }
              : { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } }],
          };
          break;
        case 29: {
          const lista = historial.safeParse(cuerpo);
          exigir(lista.success, 'Mesa.pedidos debe ser una lista de pedidos con ID no nulo.');
          const { pedidos } = lista.data.data.crearPedido.mesa;
          esperado = { data: { crearPedido: { id, mesa: { numero, pedidos } } } };
          break;
        }
      }
      // Comparar el cuerpo completo sin imprimir datos recibidos en un diff de Node.
      exigir(isDeepStrictEqual(cuerpo, esperado), 'Respuesta GraphQL distinta del contrato del criterio.');
    });
  }

  async function personal(t: TestContext, ca: 26 | 29) {
    for (const rol of ['mozo', 'barista', 'admin'] as const) {
      await t.test(`CA-${ca}: ${rol.toUpperCase()}`, () => escenario(ca, rol));
    }
  }

  describe(bloque, { concurrency: false }, () => {
    before(() => seleccion.preparar());
    after(() => seleccion.comprobarCierre());

    test('CA-24: oculta Pedido.cliente sin sesión', () => escenario(24));
    test('CA-25: oculta el alias de Pedido.cliente a CLIENTE', () => escenario(25, 'cliente'));
    test('CA-26: muestra Pedido.cliente al personal', t => personal(t, 26));
    test('CA-27: deniega Mesa.pedidos sin sesión', () => escenario(27));
    test('CA-28: deniega el alias de Mesa.pedidos a CLIENTE', () => escenario(28, 'cliente'));
    test('CA-29: permite Mesa.pedidos al personal', t => personal(t, 29));
  });
}

function registrarHistoricos() {
  const assert: typeof import('node:assert/strict') = require('node:assert/strict');
  const { fork } = require('node:child_process') as typeof import('node:child_process');
  const { z } = require('zod') as typeof import('zod');
  const request = require('supertest') as typeof import('supertest');
  const { GraphQLError, buildSchema, getIntrospectionQuery, parse, validate } = require('graphql') as typeof import('graphql');
  const { enDesarrollo, erroresEnDesarrollo, verificarEntrada, conservarDestino, destinoConservado } =
    require('./entorno-seguridad') as typeof import('./entorno-seguridad');

  verificarEntrada(__filename);
  let app: typeof import('../src/app').default;
  let crearApp: typeof import('../src/app').crearApp;
  let Query: typeof import('../src/graphql/resolvers/query').Query;
  let formatError: typeof import('../src/graphql/seguridad').formatError;

  before(conservarDestino);
  let cargada = false;
  beforeEach(t => {
    if (cargada || (process.env.NODE_ENV === 'test' && erroresEnDesarrollo.includes(t.name))) return;
    destinoConservado();
    ({ default: app, crearApp } = require('../src/app') as typeof import('../src/app'));
    ({ Query } = require('../src/graphql/resolvers/query') as typeof import('../src/graphql/resolvers/query'));
    ({ formatError } = require('../src/graphql/seguridad') as typeof import('../src/graphql/seguridad'));
    cargada = true;
  });

  /**
   * Batería de seguridad del endpoint /graphql (change servidor-graphql).
   *
   * "La app real" es el `export default` de src/app.ts. "La app de prueba" es
   * `crearApp({ typeDefs, resolvers })` con el esquema chico de la sección 2 del
   * design. `crearApp` se llama dentro de cada test, nunca en el nivel superior.
   *
   * No importa tests/helpers.ts: ningún test usa la base de datos.
   */

  /** Esquema de prueba (design, sección 2). Es el mismo en tests/servidor-graphql.test.ts. */
  const TYPE_DEFS_PRUEBA = `
  type Query { usuarioDelContexto: String, falla: String, prohibido: String }
  type Mutation { marcar: Boolean }
`;

  /** Veces que se ejecutó la mutación `marcar`. */
  let contadorMarcar = 0;

  const resolversPrueba = {
    Query: {
      falla: (): string => {
        throw new Error('detalle interno: tabla usuarios');
      },
      prohibido: (): string => {
        throw new GraphQLError('mensaje propio', { extensions: { code: 'FORBIDDEN' } });
      },
    },
    Mutation: {
      marcar: (): boolean => {
        contadorMarcar += 1;
        return true;
      },
    },
  };

  function appDePrueba() {
    return crearApp({ typeDefs: TYPE_DEFS_PRUEBA, resolvers: resolversPrueba });
  }

  const MUTACION = 'mutation { marcar }';
  const MENSAJE_BAD_USER_INPUT = 'Los datos enviados no son válidos.';

  /** Mensajes fijos por código (dec. 30). */
  const MENSAJES_FIJOS: readonly string[] = [
    'Necesitás iniciar sesión.',
    'No tenés permisos para esta operación.',
    'Los datos enviados no son válidos.',
    'El recurso no existe.',
    'Demasiados intentos. Probá más tarde.',
    'Error interno.',
  ];

  /** Error de GraphQL tal como llega en el cuerpo de la respuesta. */
  interface ErrorRespuesta {
    message: string;
    extensions?: { code?: string; stacktrace?: unknown };
  }

  /** Errores del cuerpo de una respuesta (vacío si no los hay). */
  function errores(cuerpo: unknown): ErrorRespuesta[] {
    if (typeof cuerpo === 'object' && cuerpo !== null && 'errors' in cuerpo && Array.isArray(cuerpo.errors)) {
      return cuerpo.errors;
    }
    return [];
  }

  /** Código del primer error de la respuesta. */
  function codigoDelPrimerError(cuerpo: unknown): string | undefined {
    return errores(cuerpo)[0]?.extensions?.code;
  }

  /** Operación con `cantidad` alias de `__typename`. */
  function consultaConAlias(cantidad: number): string {
    const campos = Array.from({ length: cantidad }, (_, i) => `a${i + 1}: __typename`);
    return `{ ${campos.join(' ')} }`;
  }

  const LIMITE_JSON = 102_400;

  /** Los espacios posteriores al objeto son JSON válido. Supertest recibe la cadena ya medida. */
  function enviarYo(bytes: number, aplicacion = app, marca = '') {
    const query = '{ yo { id } }' + (marca ? ` # ${marca}` : '');
    const json = JSON.stringify({ query });
    const cuerpo = json + ' '.repeat(bytes - Buffer.byteLength(json, 'utf8'));
    assert.equal(Buffer.byteLength(cuerpo, 'utf8'), bytes);
    return request(aplicacion).post('/graphql').type('json').send(cuerpo);
  }

  describe('Seguridad · GraphQL', () => {
    // ---------- formatError (2.6) ----------

    test('Decisión 34: formatError convierte BAD_REQUEST en BAD_USER_INPUT', () => {
      const original = new GraphQLError('This operation has been blocked as a potential Cross-Site Request Forgery (CSRF).', {
        extensions: { code: 'BAD_REQUEST' },
      });

      const resultado = formatError(original.toJSON(), original);

      assert.equal(resultado.extensions?.code, 'BAD_USER_INPUT');
      assert.equal(resultado.message, MENSAJE_BAD_USER_INPUT);
    });

    // ---------- CSRF (2.7) ----------

    test('CA-5: rechaza una mutación por POST text/plain con BAD_USER_INPUT y HTTP 400', async () => {
      const antes = contadorMarcar;

      const res = await request(appDePrueba())
        .post('/graphql')
        .set('Content-Type', 'text/plain')
        .send(JSON.stringify({ query: MUTACION }));

      assert.equal(res.status, 400);
      assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
      assert.equal(contadorMarcar, antes, 'la mutación no se ejecuta');
    });

    test('CA-6: rechaza una mutación por POST form-urlencoded o multipart con BAD_USER_INPUT y HTTP 400', async () => {
      const antes = contadorMarcar;

      const formulario = await request(appDePrueba())
        .post('/graphql')
        .type('form')
        .send({ query: MUTACION });
      assert.equal(formulario.status, 400, 'form-urlencoded');
      assert.equal(codigoDelPrimerError(formulario.body), 'BAD_USER_INPUT', 'form-urlencoded');

      const multipart = await request(appDePrueba()).post('/graphql').field('query', MUTACION);
      assert.equal(multipart.status, 400, 'multipart');
      assert.equal(codigoDelPrimerError(multipart.body), 'BAD_USER_INPUT', 'multipart');

      assert.equal(contadorMarcar, antes, 'la mutación no se ejecuta');
    });

    test('CA-7: rechaza una mutación por GET con BAD_USER_INPUT', async () => {
      const antes = contadorMarcar;

      const res = await request(appDePrueba()).get('/graphql').query({ query: MUTACION });

      assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
      assert.equal(contadorMarcar, antes, 'la mutación no se ejecuta');
    });

    // ---------- Errores (2.8) ----------

    test('CA-9: una consulta a un campo inexistente responde BAD_USER_INPUT sin nombrar el campo', async () => {
      const res = await request(app).post('/graphql').send({ query: '{ campoQueNoExiste }' });

      const [error] = errores(res.body);
      assert.equal(error?.extensions?.code, 'BAD_USER_INPUT');
      assert.equal(error?.message, MENSAJE_BAD_USER_INPUT);
      assert.ok(!JSON.stringify(res.body).includes('campoQueNoExiste'), 'no nombra el campo');
    });

    test('CA-10: un error sin código responde INTERNAL_SERVER_ERROR sin el mensaje original', async () => {
      const res = await request(appDePrueba()).post('/graphql').send({ query: '{ falla }' });

      const [error] = errores(res.body);
      assert.equal(error?.extensions?.code, 'INTERNAL_SERVER_ERROR');
      assert.equal(error?.message, 'Error interno.');
      assert.ok(!JSON.stringify(res.body).includes('detalle interno'), 'no incluye el mensaje original');
    });

    test('CA-11: un error FORBIDDEN mantiene el código con el mensaje fijo', async () => {
      const res = await request(appDePrueba()).post('/graphql').send({ query: '{ prohibido }' });

      const [error] = errores(res.body);
      assert.equal(error?.extensions?.code, 'FORBIDDEN');
      assert.equal(error?.message, 'No tenés permisos para esta operación.');
      assert.ok(!JSON.stringify(res.body).includes('mensaje propio'), 'no incluye el mensaje propio');
    });

    test('CA-17: un error de validación no sugiere nombres del esquema', enDesarrollo(__filename, async () => {
      // En development las sugerencias de graphql-js llegarían al cliente si
      // formatError no reemplazara el mensaje (dec. 31, falla 31).
      assert.equal(process.env.NODE_ENV, 'development', 'el test tiene que correr con NODE_ENV development');

      // Cada consulta tiene un nombre mal escrito y el nombre que graphql-js sugeriría.
      const casos = [
        { nombre: 'campo', query: '{ productoss { id } }', sugerido: 'productos' },
        { nombre: 'argumento', query: '{ productos(limite: 1) { id } }', sugerido: 'limit' },
        { nombre: 'tipo', query: 'query { ...F } fragment F on Querry { __typename }', sugerido: 'Query' },
        { nombre: 'valor de enum', query: '{ productos(filtro: { tipo: EXPRES }) { id } }', sugerido: 'EXPRESO' },
      ];

      for (const { nombre, query, sugerido } of casos) {
        const res = await request(app).post('/graphql').send({ query });

        const lista = errores(res.body);
        assert.ok(lista.length > 0, `${nombre}: la respuesta tiene errores`);
        for (const error of lista) {
          assert.equal(error.extensions?.code, 'BAD_USER_INPUT', `${nombre}: código`);
          assert.equal(error.message, MENSAJE_BAD_USER_INPUT, `${nombre}: mensaje fijo`);
        }
        const cuerpo = JSON.stringify(res.body);
        assert.ok(!cuerpo.includes('Did you mean'), `${nombre}: sin sugerencias`);
        assert.ok(!cuerpo.includes(sugerido), `${nombre}: no nombra "${sugerido}"`);
      }
    }));

    test('CA-12: ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos', enDesarrollo(__filename, async () => {
      // En development Apollo incluiría el stacktrace si no se desactivara.
      assert.equal(process.env.NODE_ENV, 'development', 'el test tiene que correr con NODE_ENV development');

      const casos = [
        {
          nombre: 'rechazo por CSRF',
          res: await request(appDePrueba())
            .post('/graphql')
            .set('Content-Type', 'text/plain')
            .send(JSON.stringify({ query: MUTACION })),
        },
        {
          nombre: 'error de validación',
          res: await request(appDePrueba()).post('/graphql').send({ query: '{ campoQueNoExiste }' }),
        },
        {
          nombre: 'error interno',
          res: await request(appDePrueba()).post('/graphql').send({ query: '{ falla }' }),
        },
      ];

      for (const { nombre, res } of casos) {
        const lista = errores(res.body);
        assert.ok(lista.length > 0, `${nombre}: la respuesta tiene errores`);
        for (const error of lista) {
          assert.equal(error.extensions?.stacktrace, undefined, `${nombre}: sin stacktrace`);
          assert.ok(MENSAJES_FIJOS.includes(error.message), `${nombre}: mensaje fijo`);
        }
      }
    }));

    // ---------- Máximo de alias (2.9) ----------

    test('CA-13: una operación con 5 alias se ejecuta', async () => {
      const res = await request(appDePrueba()).post('/graphql').send({ query: consultaConAlias(5) });

      assert.equal(res.status, 200);
      assert.deepEqual(errores(res.body), []);
      assert.equal(res.body.data?.a5, 'Query');
    });

    test('CA-14: rechaza una operación con 6 alias con BAD_USER_INPUT', async () => {
      const consulta = await request(appDePrueba()).post('/graphql').send({ query: consultaConAlias(6) });
      assert.equal(codigoDelPrimerError(consulta.body), 'BAD_USER_INPUT', 'consulta');
      assert.equal(consulta.body.data, undefined, 'consulta: no se ejecuta ningún campo');

      const antes = contadorMarcar;
      const campos = Array.from({ length: 6 }, (_, i) => `m${i + 1}: marcar`).join(' ');
      const mutacion = await request(appDePrueba()).post('/graphql').send({ query: `mutation { ${campos} }` });
      assert.equal(codigoDelPrimerError(mutacion.body), 'BAD_USER_INPUT', 'mutación');
      assert.equal(mutacion.body.data, undefined, 'mutación: no se ejecuta ningún campo');
      assert.equal(contadorMarcar, antes, 'mutación: marcar no se ejecuta');
    });

    test('CA-15: los alias dentro de fragmentos cuentan', async () => {
      const documento = `
      query { a1: __typename a2: __typename a3: __typename ...TresAlias }
      fragment TresAlias on Query { b1: __typename b2: __typename b3: __typename }
    `;

      const res = await request(appDePrueba()).post('/graphql').send({ query: documento });

      assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
      assert.equal(res.body.data, undefined, 'no se ejecuta ningún campo');
    });

    test('Decisión 36: la regla de alias corta el recorrido al superar el máximo', async () => {
      // Import dinámico: si el módulo no existe, falla solo este test y no el archivo entero.
      const { maximoAlias } = await import('../src/graphql/maximoAlias');

      // La operación y los niveles 1 a 24 usan dos veces el nivel siguiente; el
      // nivel 25 tiene un alias. Sin el corte, la regla contaría 2^25 alias
      // (unos 33 millones).
      const NIVELES = 25;
      const fragmentos: string[] = [];
      for (let nivel = 1; nivel < NIVELES; nivel++) {
        fragmentos.push(`fragment N${nivel} on Query { ...N${nivel + 1} ...N${nivel + 1} }`);
      }
      fragmentos.push(`fragment N${NIVELES} on Query { a: __typename }`);
      const documento = `query { ...N1 ...N1 }\n${fragmentos.join('\n')}`;

      const esquema = buildSchema(TYPE_DEFS_PRUEBA);
      const inicio = performance.now();
      const resultado = validate(esquema, parse(documento), [maximoAlias(5)]);
      const duracion = performance.now() - inicio;

      assert.ok(duracion < 1000, `tardó ${Math.round(duracion)} ms`);
      assert.equal(resultado.length, 1, 'un único error');
    });

    // ---------- Batching (2.11) ----------

    test('CA-16: rechaza un POST con un array de operaciones con BAD_USER_INPUT', async () => {
      const antes = contadorMarcar;

      const res = await request(appDePrueba())
        .post('/graphql')
        .send([{ query: MUTACION }, { query: MUTACION }]);

      assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
      assert.equal(contadorMarcar, antes, 'no se ejecuta ninguna operación');
    });

    // ---------- Tamaño del cuerpo JSON (falla 32) ----------

    test('CA-18: acepta un cuerpo inferior al límite', async () => {
      const res = await enviarYo(LIMITE_JSON - 1);
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { data: { yo: null } });
    });

    test('CA-19: acepta exactamente 102 400 bytes', async () => {
      const res = await enviarYo(LIMITE_JSON);
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { data: { yo: null } });
    });

    test('CA-20: rechaza un byte de exceso', async () => {
      const res = await enviarYo(LIMITE_JSON + 1);
      assert.equal(res.body.data, undefined);
      assert.equal(errores(res.body).length, 1);
      assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
    });

    test('CA-21: devuelve HTTP 413 y BAD_USER_INPUT en JSON', async () => {
      const res = await enviarYo(LIMITE_JSON + 1);
      assert.equal(res.status, 413);
      assert.equal(res.type, 'application/json');
      assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
      assert.equal(errores(res.body).length, 1);
    });

    test('CA-22: devuelve solo el mensaje fijo y el código permitido', enDesarrollo(__filename, async () => {
      assert.equal(process.env.NODE_ENV, 'development');
      const marca = 'Café-CA-22';
      const res = await enviarYo(LIMITE_JSON + 1, app, marca);
      assert.equal(res.status, 413);
      assert.ok(!res.text.includes(marca));
      assert.deepEqual(res.body, {
        errors: [{ message: MENSAJE_BAD_USER_INPUT, extensions: { code: 'BAD_USER_INPUT' } }],
      });
    }));

    test('CA-23: evita ejecutar resolvers al superar el límite', async (t) => {
      const yo = t.mock.method(Query, 'yo');
      try {
        const aplicacion = crearApp();
        const control = await enviarYo(LIMITE_JSON, aplicacion);
        assert.equal(control.status, 200);
        assert.deepEqual(control.body, { data: { yo: null } });
        assert.equal(yo.mock.callCount(), 1, 'el control ejecuta Query.yo');

        const res = await enviarYo(LIMITE_JSON + 1, aplicacion);
        assert.equal(res.status, 413);
        assert.equal(yo.mock.callCount(), 1, 'el rechazo no ejecuta Query.yo');
        assert.equal(codigoDelPrimerError(res.body), 'BAD_USER_INPUT');
      } finally {
        yo.mock.restore();
      }
    });

    test('CA-24: conserva el comportamiento de las rutas REST', async () => {
      const ruta = '/api/inexistente-ca-24';
      const control = await request(app).post(ruta).send({});
      assert.equal(control.status, 404);
      assert.deepEqual(control.body, { error: 'Ruta no encontrada.' });

      const cuerpo = '{}' + ' '.repeat(LIMITE_JSON - 1);
      assert.equal(Buffer.byteLength(cuerpo, 'utf8'), LIMITE_JSON + 1);
      const grande = await request(app).post(ruta).type('json').send(cuerpo);
      assert.equal(grande.status, 404);
      assert.deepEqual(grande.body, control.body);

      const salud = await request(app).get('/api/salud');
      assert.equal(salud.status, 200);
      assert.equal(salud.body.ok, true);
      assert.equal(salud.body.servicio, 'cafeteria-origen');
    });
  });

  const respuestaIPC = z.strictObject({
    estado: z.int().min(100).max(599),
    tipo: z.string(),
    cuerpo: z.json(),
  });
  type Respuesta = import('zod').infer<typeof respuestaIPC>;

  function consultarEn(entorno: 'production' | 'development', query: string): Promise<Respuesta> {
    return new Promise((resolve, reject) => {
      const hijo = fork(require.resolve('./introspeccion-hijo.ts'), [query], {
        env: { ...process.env, NODE_ENV: entorno },
        execArgv: ['--import', 'tsx'],
      });
      let respuesta: Respuesta | undefined;
      let fallo: Error | undefined;
      let forzar: NodeJS.Timeout | undefined;

      const plazo = setTimeout(() => {
        fallo ??= new Error('El hijo superó los 20 segundos');
        hijo.kill('SIGTERM');
        forzar = setTimeout(() => hijo.kill('SIGKILL'), 2_000);
      }, 20_000);

      function recibir(mensaje: unknown): void {
        const resultado = respuestaIPC.safeParse(mensaje);
        if (!resultado.success || respuesta) {
          fallo ??= new Error('Mensaje IPC inválido o duplicado');
          return;
        }
        respuesta = resultado.data;
      }

      function registrarError(error: Error): void {
        fallo ??= error;
      }

      hijo.on('message', recibir);
      hijo.on('error', registrarError);
      hijo.once('close', (codigo, señal) => {
        clearTimeout(plazo);
        clearTimeout(forzar);
        hijo.off('message', recibir);
        hijo.off('error', registrarError);
        if (fallo) return reject(fallo);
        if (codigo !== 0) return reject(new Error(`Salida anómala del hijo: ${señal ?? codigo}`));
        if (!respuesta) return reject(new Error('El hijo cerró sin respuesta IPC'));
        resolve(respuesta);
      });
    });
  }

  async function comprobarRechazo(query: string): Promise<void> {
    const { estado, tipo, cuerpo } = await consultarEn('production', query);
    assert.equal(estado, 400);
    assert.equal(tipo, 'application/json');
    const lista = errores(cuerpo);
    assert.ok(lista.length > 0);
    assert.deepEqual(cuerpo, {
      errors: lista.map(() => ({
        message: MENSAJE_BAD_USER_INPUT,
        extensions: { code: 'BAD_USER_INPUT' },
      })),
    });
  }

  describe('Seguridad · Introspección por entorno', () => {
    test('CA-25: rechaza introspección del esquema en producción', async () => {
      await comprobarRechazo('{ __schema { queryType { name } } }');
    });

    test('CA-26: rechaza introspección de tipos en producción', async () => {
      await comprobarRechazo('{ __type(name: "Query") { name } }');
    });

    test('CA-27: permite introspección estándar en desarrollo', async () => {
      const { estado, cuerpo } = await consultarEn('development', getIntrospectionQuery());
      assert.equal(estado, 200);
      const esquema = z.object({
        queryType: z.object({ name: z.literal('Query') }),
        types: z.array(z.object({ name: z.string(), kind: z.string() })),
      });
      const { data } = z.object({ data: z.object({ __schema: esquema }), errors: z.never().optional() }).parse(cuerpo);
      assert.ok(data.__schema.types.some(tipo => tipo.name === 'Query' && tipo.kind === 'OBJECT'));
    });

    test('CA-28: permite consultas ordinarias en producción', async () => {
      const { estado, cuerpo } = await consultarEn('production', '{ __typename }');
      assert.equal(estado, 200);
      assert.deepEqual(cuerpo, { data: { __typename: 'Query' } });
    });
  });
}
