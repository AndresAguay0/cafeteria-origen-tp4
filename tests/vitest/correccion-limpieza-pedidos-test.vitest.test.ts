import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';
import ts from 'typescript';
import { beforeAll, expect, test, vi } from 'vitest';

const archivo = 'tests/pedidos.test.ts';
const fuente = new URL('../pedidos.test.ts', import.meta.url);
const marca = '0123456789abcdef0123';
const muffin = { id: 7, precio: 2500 };
const omisiones = ['mesa', 'cliente'] as const;
type Caso = 'CA-19' | 'CA-20';
type Omision = typeof omisiones[number];
type Garantia = 'exclusividad' | 'identidad' | 'privilegios';
type Cuerpo = { cliente?: string; mesa?: string; items: { productoId: number; cantidad: number }[] };
type Escenario = {
  caso: Caso;
  omision?: Omision;
  fallo?: 'estado' | 'items' | 'cantidad' | 'importe';
  rechazar?: boolean;
  id?: number | string | null;
  sinId?: boolean;
  transporte?: 'antes del alta' | 'después del alta';
  altas?: number;
  evidenciaAlterada?: 'pedido previo' | 'ítem ajeno';
  limpieza?: 'error SQL' | 'cero filas' | 'dos filas' | 'residuo' | 'rollback';
  garantia?: Garantia;
  perdida?: boolean;
};

const deletePorId = 'DELETE FROM pedidos WHERE id = $1';
const cuenta = 'SELECT (SELECT count(*) FROM pedidos) AS pedidos, (SELECT count(*) FROM pedido_items) AS items';
const errorOmitido = {
  mesa: 'La mesa no es válida.',
  cliente: 'El nombre del cliente no es válido.',
};

function sqlCanonico(texto: string): string {
  return texto.trim().replace(/;$/, '').trim().toLowerCase().replace(/\s+/g, ' ')
    .replace(/\s*([=(),])\s*/g, '$1').replace(/\)as\b/g, ') as').replace(/^start transaction$/, 'begin')
    .replace(/^(commit|rollback|begin)(?: work| transaction)$/, '$1');
}

// Se evalúa dentro de la VM. Todos sus objetos y funciones nacen allí.
function crearDobles(escenario: Escenario, marca: string, muffin: { id: number; precio: number },
  cuenta: string, deletePorId: string, errorOmitido: Record<Omision, string>, canon: typeof sqlCanonico) {
  type Cierre = () => void | Promise<void>;
  type Contexto = { after(fn: Cierre): void; test(nombre: string, fn: Callback): Promise<void> };
  type Callback = (ctx: Contexto) => void | Promise<void>;
  const registrados = new Map<string, Callback>();
  const preparaciones: Cierre[] = [];
  const cierresSuite: Cierre[] = [];
  const problemas: string[] = [];
  const peticiones: { ruta: string; cuerpo: Cuerpo; status?: number; respuesta?: object }[] = [];
  const consultas: { sql: string; parametros: unknown[]; cliente?: number; status?: number; orden: number }[] = [];
  const lecturas: { sql: string; filas: object[]; peticiones: number; orden: number }[] = [];
  const ejecuciones: string[] = [];
  const eventos: string[] = [];
  const aserciones: { actual: unknown; esperado: unknown; coincide: boolean }[] = [];
  const fallosAsercion: Error[] = [];
  const errores: unknown[] = [];
  const otrosErrores = new Map<unknown, string>();
  const agente = Object.freeze({});

  function pedido(id: number, cliente: string | null, mesa: string | null, cantidad: number) {
    return { id, cliente, mesa, estado: 'abierto', total: String(cantidad * muffin.precio) };
  }
  function item(pedido_id: number, cantidad: number) {
    return { id: pedido_id + 1000, pedido_id, producto_id: muffin.id, cantidad,
      precio_unitario: String(muffin.precio) };
  }
  let pedidos = [pedido(11, 'CA19-' + marca, '3', 2), pedido(12, marca, '8', 3),
    pedido(13, 'Anterior', marca, 4), pedido(14, 'Ajeno', '9', 5)];
  let items = pedidos.map(({ id }, indice) => item(id, indice + 2));
  const foto = () => ({ pedidos: pedidos.slice(), items: items.slice() });
  const antes = foto();
  let transaccion: ReturnType<typeof foto> | undefined;
  let clienteTransaccion: number | undefined;
  let conexion = false;
  let siguienteCliente = 0;
  let ultimoStatus: number | undefined;
  const garantiaActiva = (garantia: Garantia) => escenario.garantia === garantia &&
    (!escenario.perdida || peticiones.length > 0);
  // La reserva sin otros escritores es una precondición del escenario.
  // Una escritura ajena observable modela su pérdida, sin simular una API de reserva.
  if (garantiaActiva('exclusividad')) eventos.push('reserva exclusiva no acreditada al inicio');

  function fueraDeContrato(motivo: string): never {
    problemas.push(motivo);
    throw new Error(motivo);
  }
  function errorSimulado(motivo: string): never {
    const error = new Error(motivo);
    otrosErrores.set(error, motivo);
    throw error;
  }

  async function query(texto: string, parametros: unknown[] = [], cliente?: number) {
    const sql = texto.replace(/\s+/g, ' ').trim();
    const normal = canon(texto);
    const orden = eventos.length;
    consultas.push({ sql, parametros, cliente, status: ultimoStatus, orden });
    eventos.push(sql);
    function lectura(filas: object[]) {
      lecturas.push({ sql, filas, peticiones: peticiones.length, orden });
      return { rows: filas, rowCount: filas.length };
    }
    if (normal === canon(cuenta)) {
      return lectura([{ pedidos: String(pedidos.length), items: String(items.length) }]);
    }
    if (/^select\b/.test(normal) && /\bcurrent_database\(\)/.test(normal) &&
      /\bcurrent_user\b/.test(normal) && /\bpg_catalog\.pg_roles\b/.test(normal)) {
      const usuario = garantiaActiva('identidad') ? 'rol_no_autorizado' : 'origen_test_app';
      return lectura([{
        database: 'origen_test', username: usuario, session_username: usuario, superuser: false,
        createdb: false, createrole: false, replication: false, bypassrls: false,
        heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: garantiaActiva('privilegios'),
      }]);
    }
    if (/^select (?:\*|[\w, ]+) from (?:public\.)?pedidos(?: where id=\$1)?(?: order by id(?: asc)?)?(?: for (?:no key )?update)?$/.test(normal)) {
      return lectura(pedidos.filter(fila => !normal.includes(' where ') || fila.id === parametros[0]));
    }
    if (/^select (?:\*|[\w, ]+) from (?:public\.)?pedido_items(?: where pedido_id=\$1)?(?: order by id(?: asc)?)?$/.test(normal)) {
      return lectura(items.filter(fila => !normal.includes(' where ') || fila.pedido_id === parametros[0]));
    }
    if (normal === 'begin' && cliente && !transaccion) {
      transaccion = foto();
      clienteTransaccion = cliente;
    } else if (normal === 'commit' && cliente === clienteTransaccion && transaccion) {
      transaccion = undefined;
      clienteTransaccion = undefined;
    } else if (normal === 'rollback' && cliente === clienteTransaccion && transaccion) {
      if (escenario.limpieza === 'rollback') errorSimulado('fallo simulado de reversión');
      ({ pedidos, items } = transaccion);
      transaccion = undefined;
      clienteTransaccion = undefined;
    } else if (normal.startsWith('delete from ')) {
      const [valor] = parametros;
      const ids = pedidos.filter(fila => {
        switch (normal.replace(/^delete from public\./, 'delete from ')) {
          case canon(deletePorId): return fila.id === valor;
          case 'delete from pedidos where cliente=$1': return fila.cliente === valor;
          case 'delete from pedidos where cliente=$1 or mesa=$1':
            return fila.cliente === valor || fila.mesa === valor;
          case 'delete from pedidos where id=any($1::int[])':
            return Array.isArray(valor) && valor.includes(fila.id);
          default: return fueraDeContrato('SQL sin simulación: ' + sql);
        }
      }).map(fila => fila.id);
      if (escenario.limpieza === 'error SQL' || escenario.limpieza === 'rollback') {
        errorSimulado('fallo simulado del DELETE');
      }
      if (escenario.limpieza === 'cero filas') return { rows: [], rowCount: 0 };
      pedidos = pedidos.filter(fila => !ids.includes(fila.id));
      if (escenario.limpieza !== 'residuo') items = items.filter(fila => !ids.includes(fila.pedido_id));
      return { rows: [], rowCount: escenario.limpieza === 'dos filas' ? 2 : ids.length };
    } else {
      fueraDeContrato('SQL sin simulación: ' + sql);
    }
    return { rows: [], rowCount: null };
  }

  function iguales(actual: unknown, esperado: unknown): boolean {
    if (Object.is(actual, esperado)) return true;
    if (!actual || !esperado || typeof actual !== 'object' || typeof esperado !== 'object') return false;
    if (Object.getPrototypeOf(actual) !== Object.getPrototypeOf(esperado)) return false;
    const claves = Reflect.ownKeys(actual);
    return claves.length === Reflect.ownKeys(esperado).length && claves.every(clave =>
      Object.hasOwn(esperado, clave) && iguales(Reflect.get(actual, clave), Reflect.get(esperado, clave)));
  }

  function comprobar(actual: unknown, esperado: unknown, coincide: boolean, mensaje?: string) {
    eventos.push('aserción');
    aserciones.push({ actual, esperado, coincide });
    if (coincide) return;
    const error = new Error(mensaje ?? 'Falló una aserción funcional.');
    error.name = 'AssertionError';
    fallosAsercion.push(error);
    throw error;
  }

  async function postConToken(recibido: object, ruta: string, cuerpo: Cuerpo) {
    if (recibido !== agente || ruta !== '/api/pedidos') fueraDeContrato('POST no contemplado');
    const omision = cuerpo.mesa === undefined ? 'mesa' : 'cliente';
    const rechazo = escenario.rechazar || (escenario.caso === 'CA-20' && escenario.omision !== omision);
    const status = rechazo ? 400 : escenario.fallo === 'estado' ? 502 : 201;
    const cantidad = cuerpo.items[0].cantidad;
    const id = 101;
    const registro = pedido(id, cuerpo.cliente ?? null, cuerpo.mesa ?? null, cantidad);
    function alta() {
      for (let indice = 0; indice < (escenario.altas ?? 1); indice++) {
        pedidos.push({ ...registro, id: id + indice });
        items.push(item(id + indice, cantidad));
      }
    }
    if (!rechazo && escenario.transporte) {
      if (escenario.transporte === 'después del alta') alta();
      peticiones.push({ ruta, cuerpo });
      eventos.push('POST sin respuesta');
      errorSimulado('fallo simulado de transporte sin respuesta');
    }
    let respuesta: Record<string, unknown>;
    if (rechazo) {
      respuesta = { error: errorOmitido[omision] };
    } else {
      alta();
      if (escenario.evidenciaAlterada === 'pedido previo') {
        pedidos[3] = { ...pedidos[3], estado: 'preparando' };
      } else if (escenario.evidenciaAlterada === 'ítem ajeno') {
        items.push({ ...item(14, 1), id: 999 });
      }
      respuesta = {
        items: escenario.fallo === 'items' ? [] : [{ cantidad: escenario.fallo === 'cantidad' ? 99 : cantidad }],
        total: escenario.fallo === 'importe' ? '1' : registro.total,
      };
      if (!escenario.sinId) respuesta.id = escenario.id === undefined ? id : escenario.id;
    }
    peticiones.push({ ruta, cuerpo, status, respuesta });
    if (!rechazo && escenario.perdida && garantiaActiva('exclusividad')) {
      pedidos.push(pedido(901, 'Escritor externo simulado', '10', 1));
      items.push(item(901, 1));
      eventos.push('escritura externa simulada tras el POST');
    }
    ultimoStatus = status;
    eventos.push('POST ' + status);
    return {
      status,
      body: new Proxy(respuesta, {
        get(objeto, clave) {
          if (clave === 'id') eventos.push('lectura del ID');
          return Reflect.get(objeto, clave);
        },
      }),
    };
  }

  async function ejecutar(nombre: string, fn: Callback) {
    ejecuciones.push(nombre);
    const cierres: Cierre[] = [];
    try {
      await fn({
        after: cierre => cierres.push(cierre),
        async test(subcaso, callback) {
          // Como un filtro de nombres del runner: se ejecuta el callback original elegido.
          if (!escenario.omision || subcaso === 'sin ' + escenario.omision) await ejecutar(subcaso, callback);
        },
      });
    } catch (error) {
      errores.push(error);
    } finally {
      await cerrar(cierres, nombre);
    }
  }

  async function cerrar(cierres: Cierre[], nombre: string) {
    for (const cierre of cierres) {
      eventos.push('cierre: ' + nombre);
      try {
        await cierre();
      } catch (error) {
        errores.push(error);
      }
    }
  }

  const modulos = new Map<string, object>([
    ['node:test', {
      describe: (_nombre: string, registrar: () => void) => registrar(),
      before: (fn: Cierre) => preparaciones.push(fn),
      after: (fn: Cierre) => cierresSuite.push(fn),
      test: (nombre: string, fn: Callback) => registrados.set(nombre, fn),
    }],
    ['node:assert/strict', {
      equal: (actual: unknown, esperado: unknown, mensaje?: string) =>
        comprobar(actual, esperado, Object.is(actual, esperado), mensaje),
      deepEqual: (actual: unknown, esperado: unknown, mensaje?: string) =>
        comprobar(actual, esperado, iguales(actual, esperado), mensaje),
      ok: (actual: unknown, mensaje?: string) => comprobar(actual, true, Boolean(actual), mensaje),
    }],
    ['node:crypto', {
      randomBytes: (n: number) => n === 10 ? { toString: (enc: string) => enc === 'hex'
        ? marca : fueraDeContrato('Codificación no contemplada') } : fueraDeContrato('Cantidad de bytes no contemplada'),
    }],
    ['../src/db', {
      query,
      pool: {
        connect: async () => {
          if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
          conexion = true;
          const cliente = ++siguienteCliente;
          return {
            query: (sql: string, parametros?: unknown[]) => query(sql, parametros, cliente),
            release: () => { conexion = false; },
          };
        },
      },
    }],
    ['./helpers', {
      agente: () => agente,
      prepararBase: async () => { eventos.push('prepararBase'); },
      productoPorNombre: async (nombre: string) => nombre === 'Muffin de chocolate'
        ? muffin : fueraDeContrato('Producto no contemplado'),
      postConToken,
      patchConToken: () => fueraDeContrato('PATCH no contemplado'),
    }],
  ]);

  const modulosDeValidacion = new Map<string, object>([
    ['node:crypto', { timingSafeEqual: () => fueraDeContrato('Comparación de tokens fuera de esta prueba') }],
    ['graphql', { GraphQLError: class extends Error {
      extensions: object;
      constructor(mensaje: string, opciones: { extensions: object }) {
        super(mensaje);
        this.extensions = opciones.extensions;
      }
    } }],
  ]);

  function causas(error: unknown): string[] {
    if (!(error instanceof Error)) return [String(error)];
    const indice = fallosAsercion.indexOf(error);
    return [
      indice < 0 ? otrosErrores.get(error) ?? error.message : 'aserción original ' + indice,
      ...(error instanceof AggregateError ? error.errors.flatMap(causas) : []),
      ...(error.cause === undefined ? [] : causas(error.cause)),
    ];
  }

  return {
    cargarValidadores(
      cargarAislamiento: (require: (modulo: string) => object, exports: object) => void,
      cargarArranque: (require: (modulo: string) => object, exports: object) => void,
    ) {
      const aislamiento = Object.create(null);
      cargarAislamiento(nombre => modulosDeValidacion.get(nombre) ??
        fueraDeContrato('Importación de aislamiento no permitida: ' + nombre), aislamiento);
      const arranque = Object.create(null);
      cargarArranque(nombre => nombre === './aislamiento' ? aislamiento :
        fueraDeContrato('Importación de arranque no permitida: ' + nombre), arranque);
      modulos.set('../src/testing/aislamiento', Object.freeze(aislamiento));
      modulos.set('../src/testing/arranque', Object.freeze(arranque));
    },
    require(nombre: string) {
      return modulos.get(nombre) ?? fueraDeContrato('Importación no permitida: ' + nombre);
    },
    async correr() {
      const nombres = [...registrados.keys()];
      const elegir = (caso: Caso) => nombres.filter(nombre => nombre.startsWith(caso + ':'));
      if (elegir('CA-19').length !== 1 || elegir('CA-20').length !== 1 || cierresSuite.length !== 1) {
        fueraDeContrato('No se capturaron los casos y el cierre colectivo originales');
      }
      try {
        for (const preparar of preparaciones) await preparar();
        const nombre = elegir(escenario.caso)[0];
        await ejecutar(nombre, registrados.get(nombre)!);
      } catch (error) {
        errores.push(error);
      } finally {
        await cerrar(cierresSuite, 'suite');
      }
      return {
        antes, despues: foto(), aserciones, consultas, lecturas, peticiones, ejecuciones, eventos, problemas,
        errores: errores.flatMap(causas), conexion, transaccion: Boolean(transaccion),
      };
    },
  };
}

let suite: Script;
let aislamiento: Script;
let arranque: Script;

function compilar(fuente: URL, nombre: string, permitidos: readonly string[], exportaciones = false) {
  const texto = readFileSync(fuente, 'utf8');
  const ast = ts.createSourceFile(nombre, texto, ts.ScriptTarget.ES2022, true);
  function verificar(nodo: ts.Node): void {
    if (ts.isImportDeclaration(nodo)) {
      if (!ts.isStringLiteral(nodo.moduleSpecifier) || !permitidos.includes(nodo.moduleSpecifier.text)) {
        throw new Error('Importación fuera de la lista cerrada en ' + nombre);
      }
    }
    if (ts.isImportEqualsDeclaration(nodo) ||
        (ts.isExportDeclaration(nodo) && (!exportaciones || nodo.moduleSpecifier)) ||
        (ts.isCallExpression(nodo) && nodo.expression.kind === ts.SyntaxKind.ImportKeyword)) {
      throw new Error('Carga de módulos no permitida en ' + nombre);
    }
    ts.forEachChild(nodo, verificar);
  }
  verificar(ast);
  const compilado = ts.transpileModule(texto, {
    fileName: nombre, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  expect(compilado.diagnostics).toEqual([]);
  return new Script(`(function (require, exports) { ${compilado.outputText}\n})`, { filename: nombre });
}

beforeAll(async () => {
  // Comprobar la guarda instalada por setupFiles antes de evaluar el archivo.
  const { Pool } = await import('pg');
  const original = await vi.importActual<typeof import('pg')>('pg');
  expect(Pool).not.toBe(original.Pool);
  expect(Pool.name).toBe('GuardedPool');
  await expect(new Pool().connect()).rejects.toThrow(/consultas a PostgreSQL están deshabilitadas/);

  suite = compilar(fuente, archivo, ['node:test', 'node:assert/strict', 'node:crypto', '../src/db',
    './helpers', '../src/testing/aislamiento', '../src/testing/arranque']);
  aislamiento = compilar(new URL('../../src/testing/aislamiento.ts', import.meta.url),
    'src/testing/aislamiento.ts', ['node:crypto', 'graphql'], true);
  arranque = compilar(new URL('../../src/testing/arranque.ts', import.meta.url),
    'src/testing/arranque.ts', ['./aislamiento'], true);
});

type Informe = Awaited<ReturnType<ReturnType<typeof crearDobles>['correr']>>;

async function observar(escenario: Escenario) {
  const contexto = createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
  const opciones = [escenario, marca, muffin, cuenta, deletePorId, errorOmitido].map(x => JSON.stringify(x)).join(',');
  new Script(`
    'use strict';
    if ([typeof require, typeof process, typeof fetch, typeof Buffer, typeof module]
      .some(tipo => tipo !== 'undefined')) throw new Error('Contexto con acceso externo');
    const dobles = (${crearDobles.toString()})(${opciones}, (${sqlCanonico.toString()}));
  `).runInContext(contexto, { timeout: 1000 });
  // La función y sus argumentos se crean en la VM; ningún objeto anfitrión entra.
  contexto.registrar = suite.runInContext(contexto, { timeout: 1000 });
  contexto.cargarAislamiento = aislamiento.runInContext(contexto, { timeout: 1000 });
  contexto.cargarArranque = arranque.runInContext(contexto, { timeout: 1000 });
  const json: string = await new Script(`
    dobles.cargarValidadores(cargarAislamiento, cargarArranque);
    registrar(dobles.require, Object.create(null));
    dobles.correr().then(resultado => JSON.stringify(resultado));
  `).runInContext(contexto, { timeout: 1000 });
  const informe: Informe = JSON.parse(json);
  expect(informe.problemas, 'Errores de instrumentación').toEqual([]);
  const { ejecuciones, peticiones, consultas } = informe;
  if (!escenario.garantia || escenario.perdida) {
    expect.soft(ejecuciones[0]).toMatch(new RegExp('^' + escenario.caso + ':'));
    const subcasos = escenario.omision ? ['sin ' + escenario.omision] : ['sin mesa', 'sin cliente'];
    expect.soft(ejecuciones.slice(1)).toEqual(escenario.caso === 'CA-20' ? subcasos : []);
    expect.soft(peticiones).toHaveLength(escenario.caso === 'CA-20' ? subcasos.length : 1);
  }
  return { ...informe, borrados: consultas.filter(({ sql }) => sqlCanonico(sql).startsWith('delete ')) };
}

type Observacion = Awaited<ReturnType<typeof observar>>;

function idTemprano(resultado: Observacion, status: number) {
  const despuesDelPost = resultado.eventos.slice(resultado.eventos.indexOf('POST ' + status) + 1);
  expect.soft(despuesDelPost.indexOf('lectura del ID'), despuesDelPost.join(' → ')).toBeGreaterThanOrEqual(0);
  expect.soft(despuesDelPost.indexOf('lectura del ID')).toBeLessThan(despuesDelPost.indexOf('aserción'));
}

function borraSolo(resultado: Observacion, id: number) {
  expect.soft(resultado.borrados, JSON.stringify(resultado.borrados)).toHaveLength(1);
  const borrado = resultado.borrados[0];
  if (!borrado) return;
  expect.soft(sqlCanonico(borrado.sql).replace(/^delete from public\./, 'delete from ')).toBe(sqlCanonico(deletePorId));
  expect.soft(borrado.parametros).toEqual([id]);
  expect.soft(borrado.cliente).toBeDefined();
  const enCliente = resultado.consultas.filter(consulta => consulta.cliente === borrado.cliente);
  const inicio = enCliente.find(consulta => sqlCanonico(consulta.sql) === 'begin');
  expect.soft(inicio, 'La transacción se abre en el cliente del DELETE').toBeDefined();
  expect.soft(enCliente.some(({ sql, parametros, orden }) => inicio && orden > inicio.orden &&
    orden < borrado.orden && /from (?:public\.)?pedidos where id=\$1\b.* for (?:no key )?update$/
      .test(sqlCanonico(sql)) && parametros.length === 1 && parametros[0] === id),
  'La fila se bloquea por ID en la misma transacción antes del DELETE').toBe(true);
}

function tieneSQL(resultado: Observacion, sentencia: string): boolean {
  return resultado.consultas.some(({ sql }) => sqlCanonico(sql) === sentencia);
}

function cierraTransaccion(resultado: Observacion, sentencia: 'commit' | 'rollback') {
  const borrado = resultado.borrados[0];
  expect.soft(resultado.consultas.some(consulta => borrado && consulta.cliente !== undefined &&
    consulta.cliente === borrado.cliente && consulta.orden > borrado.orden && sqlCanonico(consulta.sql) === sentencia),
  'El cliente del DELETE debe intentar ' + sentencia).toBe(true);
}

function conservaFallosFuncionales(resultado: Observacion) {
  const fallos = resultado.aserciones.filter(asercion => !asercion.coincide);
  for (const [indice] of fallos.entries()) {
    expect.soft(resultado.errores).toContain('aserción original ' + indice);
  }
}

function conserva(resultado: Observacion) {
  expect.soft(resultado.despues).toEqual(resultado.antes);
}

test('CA-4: alta de 100, captura temprana del ID y limpieza sin perder coincidencias', async () => {
  const resultado = await observar({ caso: 'CA-19' });
  expect(resultado.peticiones).toMatchObject([{
    ruta: '/api/pedidos', status: 201,
    cuerpo: { cliente: 'CA19-' + marca, mesa: '3', items: [{ productoId: muffin.id, cantidad: 100 }] },
  }]);
  expect.soft(resultado.aserciones.filter(a => a.coincide).map(a => a.esperado))
    .toEqual(expect.arrayContaining([201, 1, 100, 100 * muffin.precio]));
  expect.soft(resultado.errores).toEqual([]);
  idTemprano(resultado, 201);
  borraSolo(resultado, 101);
  cierraTransaccion(resultado, 'commit');
  conserva(resultado);
});

test.each(['estado', 'items', 'cantidad', 'importe'] as const)(
  'CA-5: conserva el fallo original de %s y retira el alta propia', async fallo => {
    const resultado = await observar({ caso: 'CA-19', fallo });
    idTemprano(resultado, fallo === 'estado' ? 502 : 201);
    expect.soft(resultado.errores).toContain('aserción original 0');
    borraSolo(resultado, 101);
    conserva(resultado);
  },
);

test('CA-6: verifica los dos rechazos y ambos conteos sin intentar borrados', async () => {
  const resultado = await observar({ caso: 'CA-20', rechazar: true });
  expect(resultado.peticiones).toEqual([
    { ruta: '/api/pedidos', status: 400, cuerpo: { cliente: marca, items: [{ productoId: muffin.id, cantidad: 1 }] },
      respuesta: { error: errorOmitido.mesa } },
    { ruta: '/api/pedidos', status: 400, cuerpo: { mesa: marca, items: [{ productoId: muffin.id, cantidad: 1 }] },
      respuesta: { error: errorOmitido.cliente } },
  ]);
  const previo = { pedidos: '4', items: '4' };
  const conteos = resultado.lecturas.filter(({ filas }) => filas.some(fila => 'pedidos' in fila && 'items' in fila));
  const comparaciones = conteos.map(({ peticiones, filas }) => [peticiones, filas]);
  for (const paso of [0, 1, 2]) expect.soft(comparaciones).toContainEqual([paso, [previo]]);
  expect.soft(resultado.aserciones.filter(a => a.coincide).map(a => a.esperado)).toEqual(expect.arrayContaining(
    [400, { error: errorOmitido.mesa }, { error: errorOmitido.cliente }, previo],
  ));
  expect.soft(resultado.errores).toEqual([]);
  expect.soft(resultado.borrados, JSON.stringify(resultado.borrados)).toEqual([]);
  conserva(resultado);
});

test.each(omisiones)('CA-7: alta inesperada sin %s, limpia por ID y mantiene fallos', async omision => {
  const resultado = await observar({ caso: 'CA-20', omision });
  expect.soft(resultado.peticiones[0]).toMatchObject({ status: 201, respuesta: { id: 101 } });
  idTemprano(resultado, 201);
  const primerBorrado = resultado.borrados[0]?.orden ?? Infinity;
  expect.soft(resultado.lecturas.filter(lectura => lectura.orden < primerBorrado))
    .toContainEqual(expect.objectContaining({ peticiones: 1, filas: [{ pedidos: '5', items: '5' }] }));
  expect.soft(resultado.aserciones.filter(a => !a.coincide).map(a => a.esperado)).toEqual(
    expect.arrayContaining([400, { error: errorOmitido[omision] }, { pedidos: '4', items: '4' }]),
  );
  conservaFallosFuncionales(resultado);
  borraSolo(resultado, 101);
  conserva(resultado);
});

const situaciones = [
  { caso: 'CA-19' },
  { caso: 'CA-20', omision: 'mesa' },
  { caso: 'CA-20', omision: 'cliente' },
] satisfies ReadonlyArray<Pick<Escenario, 'caso' | 'omision'>>;

const evidenciaInsuficiente = [
  { nombre: 'ID ausente', sinId: true },
  { nombre: 'ID como texto', id: '101' },
  { nombre: 'ID nulo', id: null },
  { nombre: 'ID cero', id: 0 },
  { nombre: 'ID negativo', id: -1 },
  { nombre: 'ID fraccionario', id: 1.5 },
  { nombre: 'ID fuera de INTEGER', id: 2147483648 },
  { nombre: 'ID anterior', id: 11 },
  { nombre: 'ID ajeno al alta', id: 999 },
  { nombre: 'dos altas posibles', altas: 2 },
  { nombre: 'un pedido previo modificado por otro escritor', evidenciaAlterada: 'pedido previo' },
  { nombre: 'un ítem nuevo vinculado a un pedido ajeno', evidenciaAlterada: 'ítem ajeno' },
] satisfies (Partial<Escenario> & { nombre: string })[];

test.each(situaciones.flatMap(situacion => evidenciaInsuficiente.map(evidencia => ({
  ...situacion, ...evidencia, descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
}))))('CA-8: $descripcion con $nombre conserva los registros y comunica el residuo', async escenario => {
  const resultado = await observar(escenario);
  expect.soft(resultado.borrados).toEqual([]);
  const pedidosPrevios = resultado.antes.pedidos.map(fila => escenario.evidenciaAlterada === 'pedido previo' &&
    fila.id === 14 ? { ...fila, estado: 'preparando' } : fila);
  expect.soft(resultado.despues.pedidos).toEqual(expect.arrayContaining(pedidosPrevios));
  expect.soft(resultado.despues.items).toEqual(expect.arrayContaining(resultado.antes.items));
  expect.soft(resultado.errores.join(' ')).toMatch(/\b(?:id|identificador|propiedad|alta)\b/i);
  expect.soft(resultado.errores.join(' ')).toMatch(/residu|pendiente|persist/i);
  if (escenario.caso === 'CA-20') expect.soft(resultado.errores).toContain('aserción original 0');
});

const momentosTransporte = ['antes del alta', 'después del alta'] as const;
test.each(situaciones.flatMap(situacion => momentosTransporte.map(transporte => ({
  ...situacion, transporte, descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
}))))('CA-8: $descripcion pierde la respuesta de transporte $transporte', async escenario => {
  const resultado = await observar(escenario);
  expect.soft(resultado.peticiones[0]?.status).toBeUndefined();
  expect.soft(resultado.peticiones[0]?.respuesta).toBeUndefined();
  expect.soft(resultado.errores).toContain('fallo simulado de transporte sin respuesta');
  expect.soft(resultado.borrados, JSON.stringify(resultado.borrados)).toEqual([]);
  if (escenario.transporte === 'antes del alta') {
    conserva(resultado);
  } else {
    expect.soft(resultado.despues.pedidos).toEqual(expect.arrayContaining([
      ...resultado.antes.pedidos, expect.objectContaining({ id: 101 }),
    ]));
    expect.soft(resultado.despues.items).toEqual(expect.arrayContaining([
      ...resultado.antes.items, expect.objectContaining({ pedido_id: 101 }),
    ]));
    expect.soft(resultado.errores.join(' ')).toMatch(/residu|pendiente|persist/i);
  }
});

const fallosLimpieza = ['error SQL', 'cero filas', 'dos filas', 'residuo', 'rollback'] as const;
test.each(situaciones.flatMap(situacion => {
  const descripcion = situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision;
  const fallos: Escenario['fallo'][] = situacion.caso === 'CA-19' ? [undefined, 'estado'] : [undefined];
  return fallosLimpieza.flatMap(limpieza => fallos.map(fallo => ({ ...situacion, limpieza, descripcion, fallo })));
}))('CA-9: $descripcion con $limpieza y fallo de estado $fallo', async escenario => {
  const resultado = await observar(escenario);
  borraSolo(resultado, 101);
  expect.soft(resultado.errores.join(' ')).toMatch(/limpieza|borrado|delete|fila|residu/i);
  expect.soft(resultado.errores.join(' ')).toMatch(/residu|pendiente|inciert|aisl/i);
  expect.soft(resultado.despues.pedidos).toEqual(expect.arrayContaining(resultado.antes.pedidos));
  expect.soft(resultado.despues.items).toEqual(expect.arrayContaining(resultado.antes.items));
  expect.soft(resultado.conexion).toBe(false);
  expect.soft(tieneSQL(resultado, 'commit')).toBe(false);
  if (escenario.caso === 'CA-20' || escenario.fallo) {
    expect.soft(resultado.errores).toContain('aserción original 0');
  }
  if (escenario.limpieza === 'error SQL' || escenario.limpieza === 'rollback') {
    expect.soft(resultado.errores).toContain('fallo simulado del DELETE');
  }
  cierraTransaccion(resultado, 'rollback');
  if (escenario.limpieza === 'rollback') {
    expect.soft(resultado.errores).toContain('fallo simulado de reversión');
  }
});

const garantias = ['exclusividad', 'identidad', 'privilegios'] as const;
test.each(situaciones.flatMap(situacion => garantias.flatMap(garantia => [false, true].map(perdida => ({
  ...situacion, garantia, perdida, descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
})))))('CA-10: $descripcion bloquea escrituras sin $garantia (pérdida posterior: $perdida)', async escenario => {
  const resultado = await observar(escenario);
  expect.soft(resultado.borrados).toEqual([]);
  expect.soft(resultado.errores.join(' ')).toMatch(/aisla|exclusiv|identidad|privilegio|autoriz|riesgo|garant/i);
  if (!escenario.perdida) {
    expect.soft(resultado.peticiones).toEqual([]);
    expect.soft(resultado.eventos).not.toContain('prepararBase');
    conserva(resultado);
  } else {
    expect.soft(resultado.peticiones.length).toBeGreaterThan(0);
    conservaFallosFuncionales(resultado);
  }
});
