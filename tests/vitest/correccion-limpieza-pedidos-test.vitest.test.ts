import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createContext, Script } from 'node:vm';
import ts from 'typescript';
import { beforeAll, expect, test, vi } from 'vitest';

const archivo = 'tests/pedidos.test.ts';
const fuente = resolve(__dirname, '../pedidos.test.ts');
const rutaAdmision = '../../scripts/testing/admision-seguridad.ts';
const rutaBootstrap = '../../scripts/testing/bootstrap-reserva.ts';
const confinamientoTp4 = './confinamiento-imagenes-tp4';
const marca = '0123456789abcdef0123';
const muffin = { id: 7, precio: 2500 };
const omisiones = ['mesa', 'cliente'] as const;
type Caso = 'CA-19' | 'CA-20';
type Omision = typeof omisiones[number];
type Garantia = 'exclusividad' | 'identidad' | 'privilegios';
type Cuerpo = { cliente?: string; mesa?: string; items: { productoId: number; cantidad: number }[] };
type PeticionGraphQL = {
  query: string;
  variables: { input: {
    mesaId?: number;
    cliente?: string;
    items: { productoId: string; cantidad: number }[];
  } };
};
type Escenario = {
  graphql?: boolean;
  cantidad21?: boolean;
  altaInesperada?: boolean;
  caso: Caso;
  omision?: Omision;
  fallo?: 'estado' | 'items' | 'cantidad' | 'importe';
  respuestaParcial?: boolean;
  id?: number | string | null;
  sinId?: boolean;
  transporte?: 'antes del alta' | 'después del alta';
  altas?: number;
  evidenciaAlterada?: 'pedido previo' | 'ítem ajeno';
  limpieza?: 'error SQL' | 'cero filas' | 'dos filas' | 'residuo' | 'rollback';
  garantia?: Garantia;
  perdida?: boolean;
  todosLosRegistrados?: boolean;
};

const deletePorId = 'DELETE FROM pedidos WHERE id = $1';
const cuenta = 'SELECT (SELECT count(*) FROM pedidos) AS pedidos, (SELECT count(*) FROM pedido_items) AS items';
function sqlCanonico(texto: string): string {
  return texto.trim().replace(/;$/, '').trim().toLowerCase().replace(/\s+/g, ' ')
    .replace(/\s*([=(),])\s*/g, '$1').replace(/\)as\b/g, ') as').replace(/^start transaction$/, 'begin')
    .replace(/^(commit|rollback|begin)(?: work| transaction)$/, '$1');
}

// Se evalúa dentro de la VM. Todos sus objetos y funciones nacen allí.
function crearDobles(escenario: Escenario, marca: string, muffin: { id: number; precio: number },
  cuenta: string, deletePorId: string, canon: typeof sqlCanonico) {
  type Cierre = () => void | Promise<void>;
  type Contexto = { after(fn: Cierre): void; test(nombre: string, fn: Callback): Promise<void> };
  type Callback = (ctx: Contexto) => void | Promise<void>;
  type Grupo = { padre?: Grupo; omitido?: boolean; preparaciones: Cierre[]; cierres: Cierre[] };
  const raiz: Grupo = { preparaciones: [], cierres: [] };
  const grupos = [raiz];
  let grupoActual = raiz;
  const registrados: { nombre: string; fn: Callback; grupo: Grupo }[] = [];
  const problemas: string[] = [];
  const peticiones: { ruta: string; cuerpo: Cuerpo; status?: number; respuesta?: object; operacion?: PeticionGraphQL }[] = [];
  const consultas: { sql: string; parametros: unknown[]; cliente?: number; status?: number; orden: number }[] = [];
  const lecturas: { sql: string; filas: object[]; peticiones: number; orden: number }[] = [];
  const ejecuciones: string[] = [];
  const eventos: string[] = [];
  const aserciones: { actual: unknown; esperado: unknown; coincide: boolean }[] = [];
  const fallosAsercion: Error[] = [];
  const errores: unknown[] = [];
  const otrosErrores = new Map<unknown, string>();
  const agente = Object.freeze({
    sinCookies: () => ({
      post(ruta: string) {
        if (ruta !== '/graphql') fueraDeContrato('Transporte GraphQL no contemplado');
        return {
          send(operacion: PeticionGraphQL) {
            if (!/\bmutation\s+\w+[\s\S]*\bcrearPedido\s*\(/.test(operacion.query)) {
              fueraDeContrato('Operación de pedidos no contemplada');
            }
            return responderCreacion(ruta, operacion);
          },
        };
      },
    }),
  });

  function pedido(id: number, cliente: string | null, mesa: string | null, cantidad: number) {
    return { id, cliente, mesa, estado: 'abierto', total: String(cantidad * muffin.precio) };
  }
  function item(pedido_id: number, cantidad: number) {
    return { id: pedido_id + 1000, pedido_id, producto_id: muffin.id, cantidad,
      precio_unitario: String(muffin.precio) };
  }
  let pedidos = [pedido(11, 'CA19-' + marca, '3', 20), pedido(12, marca, null, 1),
    pedido(13, null, '3', 1), pedido(14, 'Ajeno', '9', 5)];
  let items = pedidos.map(({ id }, indice) => item(id, [20, 1, 1, 5][indice]));
  const foto = () => ({ pedidos: pedidos.slice(), items: items.slice() });
  const antes = foto();
  let transaccion: ReturnType<typeof foto> | undefined;
  let clienteTransaccion: number | undefined;
  let conexion = false;
  let siguienteCliente = 0;
  let ultimoStatus: number | undefined;
  let revocarReserva: (() => void) | undefined;
  let enviarPeticion: (() => Promise<unknown>) | undefined;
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
    if (motivo === 'fallo simulado del DELETE') Object.assign(error, {
      evidencia: { estado: 'rechazo-sql-confirmado', transaccion: 'abortada' },
    });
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
    if (normal === canon('SELECT id, precio_base AS precio FROM productos WHERE nombre = $1 AND activo AND tipo = $2')) {
      return lectura(parametros[0] === 'Muffin de chocolate' && parametros[1] === 'pasteleria' ? [muffin] : []);
    }
    if (normal === 'petición graphql simulada') return lectura([]);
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

  async function responderCreacion(ruta: string, operacion: PeticionGraphQL) {
    if (enviarPeticion) await enviarPeticion();
    const { cliente, mesaId, items: solicitados } = operacion.variables.input;
    if (solicitados.length !== 1 || solicitados[0].productoId !== String(muffin.id)) {
      fueraDeContrato('El pedido no usa el ítem de la fixture');
    }
    const [{ cantidad }] = solicitados;
    const cuerpo = {
      cliente,
      mesa: mesaId === undefined ? undefined : String(mesaId),
      items: [{ productoId: muffin.id, cantidad }],
    };
    const rechazo = cantidad === 21 && !escenario.altaInesperada;
    const status = escenario.fallo === 'estado' && !rechazo ? 502 : 200;
    const id = 101;
    const registro = pedido(id, cliente ?? null, cuerpo.mesa ?? null, cantidad);
    function alta() {
      for (let indice = 0; indice < (escenario.altas ?? 1); indice++) {
        pedidos.push({ ...registro, id: id + indice });
        items.push(item(id + indice, cantidad));
      }
    }
    if (!rechazo && escenario.transporte) {
      if (escenario.transporte === 'después del alta') alta();
      peticiones.push({ ruta, cuerpo, operacion });
      eventos.push('POST sin respuesta');
      errorSimulado('fallo simulado de transporte sin respuesta');
    }

    const creado: Record<string, unknown> = {};
    if (!rechazo) {
      alta();
      if (escenario.evidenciaAlterada === 'pedido previo') {
        pedidos[3] = { ...pedidos[3], estado: 'preparando' };
      } else if (escenario.evidenciaAlterada === 'ítem ajeno') {
        items.push({ ...item(14, 1), id: 999 });
      }
      Object.assign(creado, {
        items: escenario.fallo === 'items' ? [] : [{ cantidad: escenario.fallo === 'cantidad' ? 99 : cantidad }],
        total: escenario.fallo === 'importe' ? 1 : Number(registro.total),
        mesa: mesaId === undefined ? null : { numero: mesaId },
        cliente: null,
      });
      if (!escenario.sinId) creado.id = escenario.id === undefined ? String(id) : escenario.id;
    }
    const erroresGraphQL = [{ extensions: { code: 'BAD_USER_INPUT' } }];
    const erroresEnRespuesta = rechazo || escenario.respuestaParcial ? { errors: erroresGraphQL } : {};
    const respuesta = { data: rechazo ? null : { crearPedido: creado }, ...erroresEnRespuesta };
    peticiones.push({ ruta, cuerpo, status, respuesta, operacion });
    if (!rechazo && escenario.perdida && garantiaActiva('exclusividad')) {
      pedidos.push(pedido(901, 'Escritor externo simulado', '10', 1));
      items.push(item(901, 1));
      eventos.push('escritura externa simulada tras el POST');
    }
    ultimoStatus = status;
    eventos.push('POST ' + status);
    if (escenario.perdida && garantiaActiva('exclusividad')) revocarReserva?.();
    const conLecturaId = new Proxy(creado, {
      get(objeto, clave) {
        if (clave === 'id') eventos.push('lectura del ID');
        return Reflect.get(objeto, clave);
      },
    });
    return {
      status,
      body: rechazo ? respuesta : { data: { crearPedido: conLecturaId }, ...erroresEnRespuesta },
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
          const seleccionado = escenario.cantidad21 ? subcaso === 'cantidad 21'
            : !escenario.omision || subcaso === 'sin ' + escenario.omision;
          if (seleccionado) await ejecutar(subcaso, callback);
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

  async function ejecutarEnGrupo(caso: typeof registrados[number]) {
    const ruta: Grupo[] = [];
    for (let grupo: Grupo | undefined = caso.grupo; grupo; grupo = grupo.padre) ruta.unshift(grupo);

    async function entrar(indice: number): Promise<void> {
      const grupo = ruta[indice];
      if (!grupo) {
        await ejecutar(caso.nombre, caso.fn);
        return;
      }
      try {
        for (const preparar of grupo.preparaciones) await preparar();
        await entrar(indice + 1);
      } catch (error) {
        errores.push(error);
      } finally {
        await cerrar(grupo.cierres, 'suite');
      }
    }

    await entrar(0);
  }

  const modulos = new Map<string, object>([
    ['node:test', {
      describe(_nombre: string, opciones: { skip?: boolean } | (() => void), registrar?: () => void) {
        const padre = grupoActual;
        const grupo: Grupo = { padre, omitido: typeof opciones !== 'function' && opciones.skip,
          preparaciones: [], cierres: [] };
        grupos.push(grupo);
        grupoActual = grupo;
        try { (typeof opciones === 'function' ? opciones : registrar!)(); }
        finally { grupoActual = padre; }
      },
      before: (fn: Cierre) => grupoActual.preparaciones.push(fn),
      after: (fn: Cierre) => grupoActual.cierres.push(fn),
      test: (nombre: string, fn: Callback) => registrados.push({ nombre, fn, grupo: grupoActual }),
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
      postConToken: () => fueraDeContrato('El transporte REST de pedidos fue retirado'),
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
    async ejecutarAdopcion(registrar: (require: (modulo: string) => object, exports: object) => void,
      fuentes: Record<string, (require: (modulo: string) => object, exports: object) => void>) {
      const exportados = new Map<string, object>();
      const aliases: Record<string, string> = {
        './reserva-exclusiva': 'modelo', '../../src/testing/reserva-exclusiva': 'modelo',
        './admision-seguridad': 'admision',
        './operaciones-reserva': 'guarda', '../scripts/testing/bootstrap-reserva': 'bootstrap',
        '../src/testing/proveedor-conexiones-reservadas': 'proveedor',
      };
      for (const nombre of ['modelo', 'admision', 'bootstrap', 'guarda', 'proveedor', 'adopcion', 'limpieza']) {
        const exports = Object.create(null);
        fuentes[nombre](modulo => {
          if (modulo === 'node:path') return {
            posix: {
              normalize: (ruta: string) => ruta === 'tests/pedidos.test.ts'
                ? ruta : fueraDeContrato('Ruta no contemplada'),
            },
          };
          if (modulo === 'node:util') return {
            isDeepStrictEqual: () => fueraDeContrato('Comparacion de seguridad no contemplada'),
          };
          if (modulo === './ciclo-http-seguridad') return {
            conCicloHttpSeguridad: () => fueraDeContrato('Ciclo HTTP de seguridad no autorizado'),
          };
          if (nombre === 'admision' && ['./registro-falla-30', './registro-seguridad-tp4'].includes(modulo)) return new Proxy(Object.create(null), {
            get: () => fueraDeContrato('Registro de seguridad fuera de esta prueba'),
          });
          if (modulo === './vigencia-http-reservada') return {
            conCausaRetencionTp4: (_causa: unknown, retener: () => void) => retener(),
            vigenciaHttpReservada: {
              getStore: () => undefined,
              run: () => fueraDeContrato('Ambito HTTP no autorizado'),
            },
          };
          if (modulo === 'node:events') return { EventEmitter: class {} };
          if (modulo === 'node:net') return { isIP: () => fueraDeContrato('Inspección de red fuera de esta prueba') };
          if (modulo === './aislamiento') return modulos.get('../src/testing/aislamiento')!;
          return exportados.get(aliases[modulo]) ?? fueraDeContrato('Importación de adopción no permitida: ' + modulo);
        }, exports);
        exportados.set(nombre, exports);
      }
      modulos.set('./adopcion-reserva-pedidos', exportados.get('adopcion')!);
      modulos.set('./limpieza-transaccional-pedidos', exportados.get('limpieza')!);
      const { arrancarPedidosReservados } = exportados.get('adopcion') as typeof import('../adopcion-reserva-pedidos');
      const { acreditarParticipante } = exportados.get('bootstrap') as typeof import('../../scripts/testing/bootstrap-reserva');
      const { fijarProveedorReservado } = exportados.get('proveedor') as typeof import('../../src/testing/proveedor-conexiones-reservadas');
      const perdida = new AbortController();
      const canal = { etiqueta: 'canal-del-caso', desconexion: perdida.signal };
      const destino = { instancia: 'instancia-aislada', base: 'origen_test' };
      const ruta = { host: '127.0.0.1', puerto: 5432 };
      const solicitud = {
        ejecucion: 'pedidos-aislados', destino, proceso: { pid: 42, inicio: '1' },
        modo: 'test', seleccion: [archivoSimulado()], capacidades: ['leer'],
      } as const;
      function archivoSimulado() { return 'tests/pedidos.test.ts'; }
      const acreditar = () => acreditarParticipante({
        marcaPropia: true, bloqueoVigente: !garantiaActiva('exclusividad') && !perdida.signal.aborted,
        asignado: { ...solicitud, canal },
      }, canal, solicitud, {
        estado: () => 'activo',
        registrar() { eventos.push('acreditar:participante'); },
      });
      revocarReserva = () => perdida.abort('bloqueo');
      let informe: Awaited<ReturnType<typeof correr>> | undefined;
      const salida = await arrancarPedidosReservados({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: destino.base } }, {
        ...canal, async solicitar() { return acreditar(); },
      }, {
        contexto: { destino, ruta, ejecucion: solicitud.ejecucion, participante: '42',
          usuario: 'origen_test_app', capacidades: ['peticion', 'persistencia', 'limpieza'] },
        async acreditarParticipante() { return acreditar().aceptada; },
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar({ proposito }) {
              eventos.push('autorizar:' + proposito);
              return perdida.signal.aborted ? 'denegado' : 'vigente';
            },
            invalidar() { perdida.abort('actividad'); },
          },
          retenerBarrera(motivo) { eventos.push('retener:' + motivo); },
          diagnosticar() {},
        },
        async adquirir() {
          if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
          conexion = true;
          const cliente = ++siguienteCliente;
          return {
            async identificar() { return { destino, ruta }; },
            async consultarCatalogo(sql, valores) {
              const respuesta = await query(sql, [...(valores ?? [])], cliente);
              return { rows: respuesta.rows as import('../../src/testing/aislamiento').EstadoPrivilegiosTesting[] };
            },
            async query<Fila extends import('pg').QueryResultRow>(sql: string, valores: readonly unknown[]) {
              const respuesta = await query(sql, [...valores], cliente);
              return { ...respuesta, rows: respuesta.rows as Fila[], command: '', oid: 0, fields: [] };
            },
            liberar() { conexion = false; },
          };
        },
      }, async () => {
        const pool = fijarProveedorReservado();
        if (!pool) fueraDeContrato('El bootstrap no instaló el proveedor reservado');
        modulos.set('../src/db', { pool, query: pool.query.bind(pool) });
        enviarPeticion = () => pool.query('petición GraphQL simulada');
        registrar(nombre => modulos.get(nombre) ?? fueraDeContrato('Importación no permitida: ' + nombre), Object.create(null));
        informe = await correr();
      });
      if (informe) return informe;
      if (salida.codigoSalida !== 1) fueraDeContrato('El bootstrap no produjo un recorrido');
      errores.push(new Error('No se pudo acreditar la reserva exclusiva.'));
      return informar();
    },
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
    correr,
  };

  function informar() {
    return {
      antes, despues: foto(), aserciones, consultas, lecturas, peticiones, ejecuciones, eventos, problemas,
      errores: errores.flatMap(causas), conexion, transaccion: Boolean(transaccion),
    };
  }

  async function correr() {
      const elegir = (caso: Caso) => registrados.filter(({ nombre }) => nombre.startsWith(caso + ':'));
      if (elegir('CA-19').length !== 1 || elegir('CA-20').length !== 1 || !grupos.some(grupo => grupo.cierres.length > 0)) {
        fueraDeContrato('No se capturaron los casos y el cierre colectivo originales');
      }
    if (escenario.todosLosRegistrados) {
      for (const caso of registrados) {
        if (caso.grupo.omitido) continue;
        // Los cinco casos históricos quedan fuera del modelo SQL de este doble.
        await ejecutarEnGrupo(/^CA-1[9]:|^CA-20:/.test(caso.nombre) ? caso : { ...caso, fn() {} });
      }
    } else {
      await ejecutarEnGrupo(elegir(escenario.caso)[0]);
    }
      return informar();
  }
}

let suite: Script;
let aislamiento: Script;
let arranque: Script;
const fuentesAdopcion: Record<string, Script> = {};

function verificarImportaciones(texto: string, nombre: string, permitidos: readonly string[], exportaciones: boolean) {
  const ast = ts.createSourceFile(nombre, texto, ts.ScriptTarget.ES2022, true);
  const tipos = nombre === rutaAdmision ? [confinamientoTp4]
    : nombre === rutaBootstrap ? ['./cierre-reserva', confinamientoTp4] : [];
  // El require de la VM sigue rechazando ambas precargas si se alcanza la rama de seguridad.
  const precargas = nombre === rutaBootstrap ? ['./precarga-conexion-tp4', confinamientoTp4] : [];

  function verificar(nodo: ts.Node): void {
    if (ts.isImportDeclaration(nodo)) {
      const { moduleSpecifier, importClause } = nodo;
      if (!ts.isStringLiteral(moduleSpecifier) ||
          !(permitidos.includes(moduleSpecifier.text) || (importClause?.isTypeOnly && tipos.includes(moduleSpecifier.text)))) {
        throw new Error('Importación fuera de la lista cerrada en ' + nombre);
      }
    }
    if (ts.isCallExpression(nodo) && nodo.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [modulo] = nodo.arguments;
      if (nodo.arguments.length !== 1 || !ts.isStringLiteral(modulo) || !precargas.includes(modulo.text)) {
        throw new Error('Carga de módulos no permitida en ' + nombre);
      }
    }
    if (ts.isImportEqualsDeclaration(nodo) ||
        (ts.isExportDeclaration(nodo) && (!exportaciones || nodo.moduleSpecifier))) {
      throw new Error('Carga de módulos no permitida en ' + nombre);
    }
    ts.forEachChild(nodo, verificar);
  }
  verificar(ast);
}

function compilar(fuente: string, nombre: string, permitidos: readonly string[], exportaciones = false) {
  const texto = readFileSync(fuente, 'utf8');
  verificarImportaciones(texto, nombre, permitidos, exportaciones);
  const compilado = ts.transpileModule(texto, {
    fileName: nombre, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  expect(compilado.diagnostics).toEqual([]);
  return new Script(`(function (require, exports) { ${compilado.outputText}\n})`, { filename: nombre });
}

test('CA-10: reconoce las aristas de confinamiento sin autorizar su carga en pedidos', () => {
  const tipo = "import type { ArbolImagenesTp4Acreditado } from './confinamiento-imagenes-tp4';";
  const precarga = "import('./confinamiento-imagenes-tp4')";

  expect(() => verificarImportaciones(tipo, rutaAdmision, [], true)).not.toThrow();
  expect(() => verificarImportaciones(precarga, rutaBootstrap, [], true)).not.toThrow();
  expect(() => verificarImportaciones(tipo.replace('import type', 'import'), rutaAdmision, [], true)).toThrow();
  expect(() => verificarImportaciones(tipo.replace('confinamiento-imagenes-tp4', 'desconocido'), rutaAdmision, [], true)).toThrow();
  expect(() => verificarImportaciones(precarga, rutaAdmision, [], true)).toThrow();
  expect(() => verificarImportaciones('import(modulo)', rutaBootstrap, [], true)).toThrow();
  expect(() => verificarImportaciones("export * from './confinamiento-imagenes-tp4'", rutaBootstrap, [], true)).toThrow();
});

beforeAll(async () => {
  // Comprobar la guarda instalada por setupFiles antes de evaluar el archivo.
  const { Pool } = await import('pg');
  const original = await vi.importActual<typeof import('pg')>('pg');
  expect(Pool).not.toBe(original.Pool);
  expect(Pool.name).toBe('GuardedPool');
  await expect(new Pool().connect()).rejects.toThrow(/consultas a PostgreSQL están deshabilitadas/);

  suite = compilar(fuente, archivo, ['node:test', 'node:assert/strict', 'node:crypto', '../src/db',
    './helpers', '../src/testing/aislamiento', '../src/testing/arranque', './adopcion-reserva-pedidos',
    './limpieza-transaccional-pedidos']);
  aislamiento = compilar(resolve(__dirname, '../../src/testing/aislamiento.ts'),
    'src/testing/aislamiento.ts', ['node:crypto', 'graphql'], true);
  arranque = compilar(resolve(__dirname, '../../src/testing/arranque.ts'),
    'src/testing/arranque.ts', ['./aislamiento'], true);
  for (const [nombre, ruta, importaciones] of [
    ['modelo', '../../src/testing/reserva-exclusiva.ts', ['node:net']],
    ['admision', rutaAdmision,
      ['./bootstrap-reserva', './cierre-reserva', '../../src/tipos', '../../src/testing/reserva-exclusiva', './registro-falla-30', './registro-seguridad-tp4']],
    ['bootstrap', rutaBootstrap,
      ['../../src/testing/reserva-exclusiva', 'node:path', 'node:util', './ciclo-http-seguridad', './admision-seguridad']],
    ['guarda', '../../src/testing/operaciones-reserva.ts', ['./aislamiento', './reserva-exclusiva', './vigencia-http-reservada']],
    ['proveedor', '../../src/testing/proveedor-conexiones-reservadas.ts', ['node:events', './operaciones-reserva', './aislamiento', 'pg', './vigencia-http-reservada']],
    ['adopcion', '../adopcion-reserva-pedidos.ts', ['../scripts/testing/bootstrap-reserva', '../src/testing/proveedor-conexiones-reservadas']],
    ['limpieza', '../limpieza-transaccional-pedidos.ts', []],
  ] as const) fuentesAdopcion[nombre] = compilar(resolve(__dirname, ruta), ruta, importaciones, true);
});

type Informe = Awaited<ReturnType<ReturnType<typeof crearDobles>['correr']>>;

async function observar(escenario: Escenario, verificarRecorrido = true) {
  const contexto = createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
  const opciones = [escenario, marca, muffin, cuenta, deletePorId].map(x => JSON.stringify(x)).join(',');
  new Script(`
    'use strict';
    if ([typeof require, typeof process, typeof fetch, typeof Buffer, typeof module]
      .some(tipo => tipo !== 'undefined')) throw new Error('Contexto con acceso externo');
    // Los puertos del escenario emiten pérdidas desde la VM, sin introducir
    // objetos del anfitrión en el código evaluado.
    class AbortSignal {
      aborted = false;
      reason;
      listeners = new Map();
      addEventListener(_tipo, fn, opciones) { this.listeners.set(fn, opciones?.once); }
      removeEventListener(_tipo, fn) { this.listeners.delete(fn); }
      static any(senales) {
        const control = new AbortController();
        for (const senal of senales) {
          if (senal.aborted) control.abort(senal.reason);
          else senal.addEventListener('abort', () => control.abort(senal.reason), { once: true });
        }
        return control.signal;
      }
    }
    class AbortController {
      signal = new AbortSignal();
      abort(razon) {
        const s = this.signal;
        if (s.aborted) return;
        s.aborted = true;
        s.reason = razon;
        for (const [fn, unaVez] of [...s.listeners]) {
          if (unaVez) s.listeners.delete(fn);
          fn();
        }
      }
    }
    function setImmediate(fn) {
      const ticket = { cancelado: false };
      void Promise.resolve().then(() => Promise.resolve()).then(() => { if (!ticket.cancelado) fn(); });
      return ticket;
    }
    function clearImmediate(ticket) { ticket.cancelado = true; }
    const dobles = (${crearDobles.toString()})(${opciones}, (${sqlCanonico.toString()}));
  `).runInContext(contexto, { timeout: 1000 });
  // La función y sus argumentos se crean en la VM; ningún objeto anfitrión entra.
  contexto.registrar = suite.runInContext(contexto, { timeout: 1000 });
  contexto.cargarAislamiento = aislamiento.runInContext(contexto, { timeout: 1000 });
  contexto.cargarArranque = arranque.runInContext(contexto, { timeout: 1000 });
  for (const [nombre, fuente] of Object.entries(fuentesAdopcion)) contexto['cargar_' + nombre] = fuente.runInContext(contexto);
  const json: string = await new Script(`
    dobles.cargarValidadores(cargarAislamiento, cargarArranque);
    dobles.ejecutarAdopcion(registrar, {
      modelo: cargar_modelo, admision: cargar_admision, bootstrap: cargar_bootstrap, guarda: cargar_guarda,
      proveedor: cargar_proveedor, adopcion: cargar_adopcion, limpieza: cargar_limpieza,
    }).then(resultado => JSON.stringify(resultado));
  `).runInContext(contexto, { timeout: 1000 });
  const informe: Informe = JSON.parse(json);
  expect(informe.problemas, 'Errores de instrumentación').toEqual([]);
  const { ejecuciones, peticiones, consultas } = informe;
  if (verificarRecorrido && (!escenario.garantia || escenario.perdida)) {
    expect.soft(ejecuciones[0]).toMatch(new RegExp('^' + escenario.caso + ':'));
    const subcasos = escenario.cantidad21 ? ['cantidad 21']
      : escenario.omision ? ['sin ' + escenario.omision] : ['sin mesa', 'sin cliente', 'cantidad 21'];
    expect.soft(ejecuciones.slice(1)).toEqual(escenario.caso === 'CA-20' ? subcasos : []);
    expect.soft(peticiones).toHaveLength(escenario.caso === 'CA-20' ? subcasos.length : 1);
  }
  return { ...informe, borrados: consultas.filter(({ sql }) => sqlCanonico(sql).startsWith('delete ')) };
}

test('CA-AD-1: falta de exclusividad impide preparar o enviar la petición', async () => {
  const r = await observar({ caso: 'CA-19', garantia: 'exclusividad' });
  expect(r.peticiones).toEqual([]);
  expect(r.eventos).not.toContain('prepararBase');
  expect(r.errores.join(' ')).toMatch(/exclusiv|reserva/i);
});

test('CA-AD-2: reserva vigente autoriza petición y limpieza por propósitos separados', async () => {
  const r = await observar({ caso: 'CA-19' }, false);
  expect(r.peticiones).toHaveLength(1);
  expect(r.eventos).toEqual(expect.arrayContaining(['autorizar:peticion', 'autorizar:persistencia', 'autorizar:limpieza']));
  borraSolo(r, 101);
  cierraTransaccion(r, 'commit');
});

test('CA-AD-3: BAD_USER_INPUT tras perder la reserva no acredita el resultado del caso', async () => {
  const r = await observar({ caso: 'CA-20', cantidad21: true, garantia: 'exclusividad', perdida: true }, false);
  expect(r.peticiones[0]).toMatchObject({
    status: 200, respuesta: { data: null, errors: [{ extensions: { code: 'BAD_USER_INPUT' } }] },
  });
  expect(r.borrados).toEqual([]);
  expect(r.errores.join(' ')).toMatch(/reserva|exclusiv/i);
  expect(r.eventos).toContain('retener:escritura-incierta');
});

test('CA-AD-4: usa el mecanismo reservado antes de consultar el estado mediante el doble aislado', async () => {
  const r = await observar({ caso: 'CA-19' }, false);
  expect(r.problemas).toEqual([]);
  expect(r.eventos).toContain('acreditar:participante');
  expect(r.eventos).toContain('autorizar:persistencia');
});

test('CA-AD-5: conserva las dos omisiones GraphQL y prescinde de inicializar la base acreditada', async () => {
  for (const omision of omisiones) {
    const r = await observar({ caso: 'CA-20', omision });
    expect(r.peticiones.map(({ ruta, operacion }) => ({ ruta, input: operacion?.variables.input }))).toEqual([{
      ruta: '/graphql',
      input: {
        ...(omision === 'mesa' ? { cliente: marca } : { mesaId: 3 }),
        items: [{ productoId: String(muffin.id), cantidad: 1 }],
      },
    }]);
    expect(r.peticiones[0].respuesta).toMatchObject({
      data: { crearPedido: { id: '101', mesa: omision === 'mesa' ? null : { numero: 3 }, cliente: null } },
    });
    expect(r.lecturas.flatMap(({ filas }) => filas)).toContainEqual(expect.objectContaining({ id: 101, [omision]: null }));
    expect(r.errores).toEqual([]);
    expect(r.eventos).not.toContain('prepararBase');
    borraSolo(r, 101);
    cierraTransaccion(r, 'commit');
    conserva(r);
  }
});

test('CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor', async () => {
  const r = await observar({ caso: 'CA-20', todosLosRegistrados: true }, false);
  expect.soft(r.eventos).not.toContain('prepararBase');
  expect.soft(r.ejecuciones).toEqual([
    'CA-19: GraphQL acepta 20 unidades y calcula el total',
    'CA-20: GraphQL admite omisiones válidas y rechaza 21 unidades',
    'sin mesa', 'sin cliente', 'cantidad 21',
  ]);
});

test('CA-AD-6: el caso permanece bloqueado si no está disponible la adopción operativa', async () => {
  const r = await observar({ caso: 'CA-19', garantia: 'exclusividad' }, false);
  expect(r.peticiones).toEqual([]);
  expect(r.borrados).toEqual([]);
  expect(r.errores.join(' ')).toMatch(/reserva|exclusiv/i);
});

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

test('CA-4: alta de 20, captura temprana del ID y limpieza sin perder coincidencias', async () => {
  const resultado = await observar({ caso: 'CA-19' });
  expect(resultado.peticiones).toMatchObject([{
    ruta: '/graphql', status: 200,
    cuerpo: { cliente: 'CA19-' + marca, mesa: '3', items: [{ productoId: muffin.id, cantidad: 20 }] },
  }]);
  expect.soft(resultado.aserciones.filter(a => a.coincide).map(a => a.esperado))
    .toEqual(expect.arrayContaining([200, 1, 20, 20 * muffin.precio]));
  expect.soft(resultado.errores).toEqual([]);
  idTemprano(resultado, 200);
  borraSolo(resultado, 101);
  cierraTransaccion(resultado, 'commit');
  conserva(resultado);
});

test.each(['estado', 'items', 'cantidad', 'importe'] as const)(
  'CA-5: conserva el fallo original de %s y retira el alta propia', async fallo => {
    const resultado = await observar({ caso: 'CA-19', fallo });
    idTemprano(resultado, fallo === 'estado' ? 502 : 200);
    expect.soft(resultado.errores).toContain('aserción original 0');
    borraSolo(resultado, 101);
    conserva(resultado);
  },
);

test('CA-6: verifica el rechazo de 21 y ambos conteos sin intentar borrados', async () => {
  const resultado = await observar({ caso: 'CA-20', cantidad21: true });
  expect(resultado.peticiones).toEqual([{
    ruta: '/graphql', status: 200,
    cuerpo: { mesa: '3', cliente: marca, items: [{ productoId: muffin.id, cantidad: 21 }] },
    operacion: {
      query: expect.stringMatching(/\bmutation\s+CrearPedido\b/),
      variables: { input: { mesaId: 3, cliente: marca, items: [{ productoId: String(muffin.id), cantidad: 21 }] } },
    },
    respuesta: { data: null, errors: [{ extensions: { code: 'BAD_USER_INPUT' } }] },
  }]);
  const previo = { pedidos: '4', items: '4' };
  const conteos = resultado.lecturas.filter(({ filas }) => filas.some(fila => 'pedidos' in fila && 'items' in fila));
  const comparaciones = conteos.map(({ peticiones, filas }) => [peticiones, filas]);
  for (const paso of [0, 1]) expect.soft(comparaciones).toContainEqual([paso, [previo]]);
  expect.soft(resultado.aserciones.filter(a => a.coincide).map(a => a.esperado)).toEqual(expect.arrayContaining(
    [200, null, ['BAD_USER_INPUT'], previo],
  ));
  expect.soft(resultado.errores).toEqual([]);
  expect.soft(resultado.borrados, JSON.stringify(resultado.borrados)).toEqual([]);
  conserva(resultado);
});

test.each([
  { respuestaParcial: false, nombre: 'respuesta exitosa inesperada' },
  { respuestaParcial: true, nombre: 'respuesta parcial con ID y BAD_USER_INPUT' },
])('CA-7: alta inesperada de 21 con $nombre, limpia por ID y mantiene fallos', async ({ respuestaParcial }) => {
  const resultado = await observar({ caso: 'CA-20', cantidad21: true, altaInesperada: true, respuestaParcial });
  expect.soft(resultado.peticiones[0]).toMatchObject({
    status: 200, respuesta: { data: { crearPedido: { id: '101' } } },
  });
  idTemprano(resultado, 200);
  const primerBorrado = resultado.borrados[0]?.orden ?? Infinity;
  expect.soft(resultado.lecturas.filter(lectura => lectura.orden < primerBorrado))
    .toContainEqual(expect.objectContaining({ peticiones: 1, filas: [{ pedidos: '5', items: '5' }] }));
  const esperadosFallidos = [null, { pedidos: '4', items: '4' }];
  expect.soft(resultado.aserciones.filter(a => !a.coincide).map(a => a.esperado)).toEqual(
    expect.arrayContaining(respuestaParcial ? esperadosFallidos : [...esperadosFallidos, ['BAD_USER_INPUT']]),
  );
  if (respuestaParcial) {
    expect.soft(resultado.aserciones.filter(a => a.coincide).map(a => a.esperado)).toContainEqual(['BAD_USER_INPUT']);
  }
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
  { nombre: 'ID numérico en lugar de una cadena', id: 101 },
  { nombre: 'ID nulo', id: null },
  { nombre: 'ID cero', id: '0' },
  { nombre: 'ID negativo', id: '-1' },
  { nombre: 'ID fraccionario', id: '1.5' },
  { nombre: 'ID fuera de INTEGER', id: '2147483648' },
  { nombre: 'ID anterior', id: '11' },
  { nombre: 'ID ajeno al alta', id: '999' },
  { nombre: 'dos altas posibles', altas: 2 },
  { nombre: 'un pedido previo modificado por otro escritor', evidenciaAlterada: 'pedido previo' },
  { nombre: 'un ítem nuevo vinculado a un pedido ajeno', evidenciaAlterada: 'ítem ajeno' },
] satisfies (Partial<Escenario> & { nombre: string })[];

test.each(situaciones.flatMap(situacion => evidenciaInsuficiente.map(evidencia => ({
  ...situacion, ...evidencia, fallo: situacion.caso === 'CA-20' ? 'importe' as const : undefined,
  descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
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
  const fallos: Escenario['fallo'][] = situacion.caso === 'CA-19' ? [undefined, 'estado'] : ['importe'];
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
  ...situacion, garantia, perdida, fallo: perdida && situacion.caso === 'CA-20' ? 'importe' as const : undefined,
  descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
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


async function observarGraphQL(escenario: Escenario) {
  const resultado = await observar({ ...escenario, graphql: true }, false);
  expect(resultado.peticiones.map(({ ruta }) => ruta), 'Las escrituras reservadas deben usar GraphQL')
    .toEqual(['/graphql']);
  const peticion = resultado.peticiones[0];
  expect(peticion.operacion?.query).toMatch(/\bmutation\s+\w+[\s\S]*\bcrearPedido\s*\(/);
  return { resultado, peticion };
}

test('CA-4/CA-AD-5 RED: admite 20 unidades por GraphQL y limpia solo el alta acreditada', async () => {
  const { resultado, peticion } = await observarGraphQL({ caso: 'CA-19' });
  expect(peticion.operacion?.variables.input).toEqual({
    mesaId: 3, cliente: 'CA19-' + marca, items: [{ productoId: String(muffin.id), cantidad: 20 }],
  });
  expect(peticion).toMatchObject({
    status: 200,
    respuesta: { data: { crearPedido: { id: '101', total: 20 * muffin.precio, items: [{ cantidad: 20 }] } } },
  });
  expect(resultado.errores).toEqual([]);
  idTemprano(resultado, 200);
  borraSolo(resultado, 101);
  cierraTransaccion(resultado, 'commit');
  conserva(resultado);
});

test.each(omisiones)('CA-6 RED: admite omitir %s por GraphQL y restituye el estado previo', async omision => {
  const { resultado, peticion } = await observarGraphQL({ caso: 'CA-20', omision });
  expect(peticion.operacion?.variables.input).toEqual({
    ...(omision === 'mesa' ? { cliente: marca } : { mesaId: expect.any(Number) }),
    items: [{ productoId: String(muffin.id), cantidad: 1 }],
  });
  expect(peticion).toMatchObject({ status: 200, respuesta: { data: { crearPedido: { id: '101' } } } });
  expect(resultado.lecturas.flatMap(({ filas }) => filas)).toContainEqual(expect.objectContaining({
    id: 101, [omision]: null,
  }));
  expect(resultado.errores).toEqual([]);
  borraSolo(resultado, 101);
  conserva(resultado);
});

test('CA-6 RED: 21 unidades da BAD_USER_INPUT sin alta ni borrado', async () => {
  const { resultado, peticion } = await observarGraphQL({ caso: 'CA-20', cantidad21: true });
  expect(peticion.operacion?.variables.input.items).toEqual([{ productoId: String(muffin.id), cantidad: 21 }]);
  expect(peticion).toMatchObject({
    status: 200, respuesta: { data: null, errors: [{ extensions: { code: 'BAD_USER_INPUT' } }] },
  });
  expect(resultado.lecturas.filter(({ filas }) => filas.some(fila => 'pedidos' in fila && 'items' in fila)))
    .toEqual(expect.arrayContaining([0, 1].map(peticiones => expect.objectContaining({
      peticiones, filas: [{ pedidos: '4', items: '4' }],
    }))));
  expect(resultado.errores).toEqual([]);
  expect(resultado.borrados).toEqual([]);
  conserva(resultado);
});

test('CA-7 RED: un alta inesperada con 21 unidades falla y limpia solo su ID acreditado', async () => {
  const { resultado } = await observarGraphQL({ caso: 'CA-20', cantidad21: true, altaInesperada: true });
  idTemprano(resultado, 200);
  expect(resultado.aserciones.some(asercion => !asercion.coincide)).toBe(true);
  conservaFallosFuncionales(resultado);
  borraSolo(resultado, 101);
  conserva(resultado);
});

test('CA-5/CA-9 RED: conserva el fallo de la respuesta y el de limpieza', async () => {
  const { resultado } = await observarGraphQL({ caso: 'CA-19', fallo: 'importe', limpieza: 'error SQL' });
  idTemprano(resultado, 200);
  borraSolo(resultado, 101);
  cierraTransaccion(resultado, 'rollback');
  expect(resultado.aserciones.some(asercion => !asercion.coincide)).toBe(true);
  conservaFallosFuncionales(resultado);
  expect(resultado.errores).toContain('fallo simulado del DELETE');
  expect(resultado.despues.pedidos).toEqual(expect.arrayContaining(resultado.antes.pedidos));
  expect(resultado.despues.items).toEqual(expect.arrayContaining(resultado.antes.items));
});

test.each([
  { nombre: 'ID ausente', sinId: true },
  { nombre: 'ID anterior', id: '11' },
  { nombre: 'varias altas posibles', altas: 2 },
  { nombre: 'pérdida de vigencia', garantia: 'exclusividad', perdida: true },
] as const)('CA-8/CA-10 RED: $nombre impide borrar después de la petición', async ({ nombre, ...escenario }) => {
  const { resultado } = await observarGraphQL({ caso: 'CA-19', ...escenario });
  expect(resultado.borrados).toEqual([]);
  expect(resultado.despues.pedidos).toEqual(expect.arrayContaining(resultado.antes.pedidos));
  expect(resultado.despues.items).toEqual(expect.arrayContaining(resultado.antes.items));
  if (nombre !== 'pérdida de vigencia') {
    expect(resultado.errores.join(' ')).toMatch(/propiedad|residu/i);
    expect(resultado.despues.pedidos).toHaveLength(resultado.antes.pedidos.length + (nombre === 'varias altas posibles' ? 2 : 1));
  } else {
    expect(resultado.errores.join(' ')).toMatch(/reserva|exclusiv/i);
    expect(resultado.eventos).toContain('retener:escritura-incierta');
  }
});

test('CA-11/CA-AD-5 RED: la selección reservada registra CA-19 y los tres subcasos de CA-20', async () => {
  const resultado = await observar({ caso: 'CA-20', graphql: true, todosLosRegistrados: true }, false);

  const casos = resultado.ejecuciones.map(titulo => titulo.split(':')[0]);
  expect(casos).toEqual(['CA-19', 'CA-20', 'sin mesa', 'sin cliente', 'cantidad 21']);
  expect(resultado.peticiones.map(({ ruta }) => ruta)).toEqual(Array(4).fill('/graphql'));
  expect(resultado.errores).toEqual([]);
  expect(resultado.borrados).toHaveLength(3);
  expect(resultado.eventos).not.toContain('prepararBase');
  conserva(resultado);
});
