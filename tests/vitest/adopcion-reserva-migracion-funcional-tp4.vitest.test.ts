import type { QueryResult, QueryResultRow } from 'pg';
import { expect, it, vi } from 'vitest';
import {
  acreditarParticipante, type IdentidadCanal, type SolicitudParticipante,
} from '../../scripts/testing/bootstrap-reserva';
import { CATALOGO } from '../../src/catalogo';
import { delegarListado } from '../../src/graphql/resolvers/pedido';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { ClienteProveedorReservado, InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import {
  arrancarMigracionFuncionalReservada, type ReferenciaMigracionFuncional,
} from '../adopcion-reserva-migracion-funcional-tp4';
import { arrancarPedidosReservados } from '../adopcion-reserva-pedidos';
import { conCasoMigracion, titulosMigracion } from '../migracion-funcional-recorrido';
import { casosMigracion } from '../migracion-tests-funcionales-tp4.preparacion';
import { entornoMigracion } from './helpers/migracion-funcional';

// Aísla el módulo que contiene el validador real de mesa. La lectura se inyecta en delegarListado.
vi.mock('../../src/services/pedidos.service', () => ({
  importesLinea() { throw new Error('La comprobación de mesa solo valida y delega la lectura simulada.'); },
}));

const seleccion = ['tests/reservados/migracion-tests-funcionales-tp4.test.ts'] as const;
const mesasRequeridas = [1, 3, 7, 9] as const;
const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: 'host-simulado', puerto: 15432 };
const usuario = 'origen_test_app';
const solicitud = {
  ejecucion: 'migracion-simulada', destino, proceso: { pid: 79, inicio: 'inicio-simulado' },
  modo: 'test', seleccion, capacidades: ['leer', 'preparar', 'escuchar'],
} as const satisfies SolicitudParticipante;
const privilegios: EstadoPrivilegiosTesting = {
  database: destino.base, username: usuario, session_username: usuario, superuser: false,
  createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};

type Producto = (typeof CATALOGO)[number] & { id: number; activo: boolean };
type Proveedor = Omit<InstalacionProveedorReservado, 'proposito'>;

function entornoSimulado(productos: readonly Producto[] = []) {
  const control = new AbortController();
  const conexion = new AbortController();
  const efectos: string[] = [];
  const registros: SolicitudParticipante[] = [];
  const barrera = { propia: true, vigente: true };
  const procesos = new Map<number, string>([[solicitud.proceso.pid, solicitud.proceso.inicio]]);
  const canalAsignado: IdentidadCanal = { etiqueta: 'canal-simulado', desconexion: conexion.signal };
  const registrosPrevios = structuredClone(productos);
  const filas = new Map(registrosPrevios.map(fila => [fila.id, { ...fila }]));
  const escrituras: { comando: string; id: number }[] = [];
  const retener = vi.fn<Proveedor['puertos']['retenerBarrera']>();
  const regimen = { autorizar: true, perderAlRegistrar: false, perderAlInsertar: false, respuestaIncierta: false };
  let serie = 1000;
  let propositoAutorizado: string | undefined;

  const canal = {
    desconexion: conexion.signal,
    solicitar: vi.fn(async (presentada: SolicitudParticipante) => acreditarParticipante({
      marcaPropia: barrera.propia, bloqueoVigente: barrera.vigente,
      asignado: { ...solicitud, seleccion: presentada.seleccion, canal: canalAsignado },
    }, canalAsignado, presentada, {
      estado: proceso => procesos.get(proceso.pid) === proceso.inicio ? 'activo' : 'desconocido',
      registrar(participante) {
        registros.push(participante);
        efectos.push('acreditar');
        if (regimen.perderAlRegistrar) control.abort('bloqueo');
      },
    })),
  };

  const consultar = vi.fn(async (sql: string, parametros: readonly unknown[]) => {
    const proposito = propositoAutorizado;
    propositoAutorizado = undefined;
    expect(control.signal.aborted || conexion.signal.aborted).toBe(false);
    const comando = sql.trim().split(/\s+/)[0].toUpperCase();
    expect(sql).toMatch(/\b(?:FROM|INTO)\s+public\.productos\b/i);
    switch (comando) {
      case 'SELECT':
        expect(['preparacion', 'persistencia', 'limpieza']).toContain(proposito);
        return [...filas.values()].filter(fila => parametros.length === 0 || fila.id === parametros[0]);
      case 'INSERT': {
        expect(proposito).toBe('preparacion');
        expect(sql).toMatch(/\$1\b[\s\S]*RETURNING/i);
        const datos = CATALOGO.find(producto => producto.nombre === parametros[0]);
        expect(datos).toBeDefined();
        if (!datos) throw new Error('Producto sin definición en el catálogo.');
        expect(parametros).toEqual([
          datos.nombre, datos.tipo, datos.variedad, datos.tamano, datos.gramos,
          datos.precio_base, datos.precio_por_gramo, datos.descripcion, true,
        ]);
        expect([...filas.values()].some(fila => fila.nombre === datos.nombre)).toBe(false);
        const fila = { ...datos, id: serie++, activo: true };
        filas.set(fila.id, fila);
        escrituras.push({ comando, id: fila.id });
        if (regimen.perderAlInsertar) control.abort('bloqueo');
        if (regimen.respuestaIncierta) throw new Error('Se perdió la confirmación simulada del alta.');
        return [fila];
      }
      case 'DELETE': {
        expect(proposito).toBe('limpieza');
        expect(sql).toMatch(/\bWHERE\b[\s\S]*\bid\s*=\s*\$1\b[\s\S]*\bnombre\s*=\s*\$2\b/i);
        const [id, nombre] = parametros;
        const fila = typeof id === 'number' ? filas.get(id) : undefined;
        expect(registrosPrevios.some(previa => previa.id === id)).toBe(false);
        if (!fila || fila.nombre !== nombre) return [];
        filas.delete(fila.id);
        escrituras.push({ comando, id: fila.id });
        return [fila];
      }
      default:
        throw new Error(`Operación de catálogo inesperada: ${comando}`);
    }
  });
  const cliente: ClienteProveedorReservado = {
    async identificar() { return { destino, ruta }; },
    async consultarCatalogo(sql) {
      expect(sql).toContain('pg_catalog.pg_roles');
      return { rows: [privilegios] };
    },
    async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
      const rows = await consultar(sql, parametros);
      const resultado: QueryResult = { rows, rowCount: rows.length, fields: [], oid: 0, command: sql.trim().split(/\s+/)[0] };
      return resultado as QueryResult<Fila>;
    },
    liberar() {},
  };
  const proveedor: Proveedor = {
    contexto: {
      ejecucion: solicitud.ejecucion, participante: String(solicitud.proceso.pid), destino, ruta, usuario,
      capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'],
    },
    async acreditarParticipante(contexto) {
      return barrera.propia && barrera.vigente && !control.signal.aborted && !conexion.signal.aborted &&
        registros.some(registro => registro.ejecucion === contexto.ejecucion &&
          String(registro.proceso.pid) === contexto.participante && registro.destino.base === contexto.destino.base &&
          registro.destino.instancia === contexto.destino.instancia);
    },
    adquirir: vi.fn(async () => cliente),
    puertos: {
      sesion: {
        perdida: control.signal,
        invalidar: motivo => control.abort(motivo),
        async comprobar({ contexto, proposito }) {
          if (!regimen.autorizar || !contexto.capacidades.includes(proposito)) return 'denegado';
          propositoAutorizado = proposito;
          return 'vigente';
        },
      },
      retenerBarrera: retener,
      diagnosticar() {},
    },
  };

  const instalarGuarda = vi.fn(async () => { efectos.push('instalar guarda'); });
  const listarPedidos = vi.fn<Parameters<typeof delegarListado>[0]>(async () => []);
  const verificarMesa = vi.fn(async (numero: number) => {
    await delegarListado(listarPedidos, { mesaId: numero });
  });
  const cargarSuite = vi.fn(async (_seleccion: readonly string[], _referencia?: ReferenciaMigracionFuncional) => {
    efectos.push('cargar suite');
  });
  const puertos = {
    canal, instalarGuarda, cargarSuite, proveedor, verificarMesa, mesasRequeridas,
  };
  const entrada = { solicitud, entorno: { NODE_ENV: 'test', DB_NAME: destino.base } };
  return {
    entrada, puertos, canal, proveedor, efectos, registros, barrera, regimen, consultar, retener, filas, escrituras,
    registrosPrevios, instalarGuarda, cargarSuite, listarPedidos, verificarMesa,
  };
}

const fallo = { codigoSalida: 1 };

function sinEfectos(f: ReturnType<typeof entornoSimulado>) {
  expect(f.instalarGuarda).not.toHaveBeenCalled();
  expect(f.proveedor.adquirir).not.toHaveBeenCalled();
  expect(f.consultar).not.toHaveBeenCalled();
  expect(f.verificarMesa).not.toHaveBeenCalled();
  expect(f.cargarSuite).not.toHaveBeenCalled();
}

it.each([
  ['vacía', []],
  ['duplicada', [...seleccion, ...seleccion]],
  ['con solo criterios', ['CA-1', 'CA-2', 'CA-3', 'CA-4', 'CA-5', 'CA-6', 'CA-7']],
  ['prestada de pedidos', ['tests/pedidos.test.ts']],
  ['ampliada', [...seleccion, 'tests/pedidos.test.ts']],
] as const)('CA-AM-1: rechaza la selección %s antes de cualquier efecto', async (_, recibida) => {
  const f = entornoSimulado();
  const entrada = { ...f.entrada, solicitud: { ...solicitud, seleccion: recibida } };
  expect(await arrancarMigracionFuncionalReservada(entrada, f.puertos)).toEqual(fallo);
  sinEfectos(f);
});

it.each(['ausente', 'development', 'production'] as const)(
  'CA-AM-1: rechaza el modo efectivo %s aunque la entrada declare test', async modo => {
    const f = entornoSimulado();
    vi.stubEnv('NODE_ENV', modo === 'ausente' ? undefined : modo);
    try {
      expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
      sinEfectos(f);
    } finally { vi.unstubAllEnvs(); }
  },
);

it('CA-AM-1: una referencia copiada sin canal y una asignación sin bloqueo impiden los efectos', async () => {
  const f = entornoSimulado();
  expect(await arrancarMigracionFuncionalReservada({ ...f.entrada, referenciaCopiada: solicitud }, {
    ...f.puertos, canal: undefined,
  })).toEqual(fallo);
  f.barrera.vigente = false;
  expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
  sinEfectos(f);
});

it('CA-AM-1: perder el bloqueo al registrar impide instalar guardas y cargar la suite', async () => {
  const f = entornoSimulado();
  f.regimen.perderAlRegistrar = true;
  expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
  expect(f.registros).toEqual([solicitud]);
  sinEfectos(f);
});

it('CA-AM-1: la acreditación del canal no habilita un proveedor para otro participante', async () => {
  const f = entornoSimulado();
  const puertos = {
    ...f.puertos, proveedor: {
      ...f.proveedor, contexto: { ...f.proveedor.contexto, participante: '80' },
    },
  };
  expect(await arrancarMigracionFuncionalReservada(f.entrada, puertos)).toEqual(fallo);
  sinEfectos(f);
});

it('CA-AM-1: conserva la selección propia de pedidos', async () => {
  const f = entornoSimulado();
  expect(await arrancarPedidosReservados(f.entrada, f.canal, f.proveedor, () => f.cargarSuite(seleccion)))
    .toEqual(fallo);
  expect(f.canal.solicitar).not.toHaveBeenCalled();
  sinEfectos(f);
});

const referencia = CATALOGO.map((producto, i) => ({ ...producto, id: i + 1, activo: true }));
const anteriorInactivo = { ...referencia[0], id: 80, nombre: 'Producto anterior inactivo', activo: false };
const precios = [
  ['Espresso Pocillo Colombia', 5740], ['Espresso Pocillo Brasil', 5020],
  ['Espresso Taza grande Etiopía', 11140], ['Filtrado Pocillo Brasil', 4040],
  ['Filtrado Taza grande Brasil', 6700], ['Filtrado Taza grande Etiopía', 9200],
  ['Muffin de chocolate', 2500], ['Porción de torta selva negra', 4200],
] as const;

it('CA-AM-2: acredita 20 activos y las mesas, conserva el previo y retira solo el alta propia', async () => {
  const f = entornoSimulado([...referencia.slice(0, -1), anteriorInactivo]);
  expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual({ codigoSalida: 0 });
  expect(f.efectos).toEqual(['acreditar', 'instalar guarda', 'cargar suite']);
  expect(f.cargarSuite).toHaveBeenCalledOnce();
  const [casos, preparada] = f.cargarSuite.mock.calls[0];
  expect(casos).toEqual(seleccion);
  expect.soft(preparada, 'la suite debe recibir el estado de referencia acreditado').toBeDefined();
  expect(f.verificarMesa.mock.calls.map(([mesa]) => mesa)).toEqual([1, 3, 7, 9]);
  expect(f.listarPedidos.mock.calls.map(([filtros]) => filtros.mesaId)).toEqual([1, 3, 7, 9]);
  expect(f.verificarMesa.mock.invocationCallOrder.at(-1)).toBeLessThan(f.cargarSuite.mock.invocationCallOrder[0]);
  expect(preparada?.previo).toEqual(f.registrosPrevios);
  expect(preparada?.mesas).toEqual([1, 3, 7, 9]);
  expect(preparada?.catalogo).toHaveLength(20);
  expect(preparada?.catalogo.every(fila => fila.activo)).toBe(true);
  for (const [nombre, precio] of precios) {
    const coincidencias = preparada?.catalogo.filter(fila => fila.nombre === nombre);
    expect(coincidencias?.map(fila => Number(fila.precio_base) + (fila.gramos ?? 0) * Number(fila.precio_por_gramo)))
      .toEqual([precio]);
  }
  expect(f.escrituras).toEqual([{ comando: 'INSERT', id: 1000 }, { comando: 'DELETE', id: 1000 }]);
  expect([...f.filas.values()]).toEqual(f.registrosPrevios);
  expect(f.retener).not.toHaveBeenCalled();
});

it('4.1 CA-3: restaura el catálogo preparado cuando falla la consulta pública', async () => {
  const f = entornoSimulado([...referencia.slice(0, -1), anteriorInactivo]);
  const recorrido = entornoMigracion({
    async responder({ json: { query } }) {
      if (!query.startsWith('query Productos')) throw new Error('Operación inesperada en CA-3.');
      return { estado: 200, cuerpo: { data: { productos: [] }, errors: [{ message: 'Lectura parcial simulada.' }] },
        setCookie: [] };
    },
  });
  f.cargarSuite.mockImplementationOnce(() => conCasoMigracion(recorrido.puertos, casosMigracion[titulosMigracion[2]]));

  expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
  await expect(f.cargarSuite.mock.results[0]?.value).rejects.toThrow('productos: la respuesta contiene errors');
  expect(f.escrituras).toEqual([{ comando: 'INSERT', id: 1000 }, { comando: 'DELETE', id: 1000 }]);
  expect([...f.filas.values()]).toEqual(f.registrosPrevios);
  expect(recorrido.consulta).not.toHaveBeenCalled();
  expect(recorrido.puertos.retener).not.toHaveBeenCalled();
  expect(f.retener).not.toHaveBeenCalled();
});

it.each([
  ['precio incompatible con 20 activos', referencia.map((fila, i) => i === 0 ? { ...fila, precio_base: 1 } : fila)],
  ['un activo adicional', [...referencia, { ...anteriorInactivo, activo: true }]],
  ['una referencia preexistente inactiva', [{ ...referencia[0], activo: false }, ...referencia.slice(1)]],
] as const)('CA-AM-2: rechaza %s y conserva los registros anteriores', async (_, productos) => {
  const f = entornoSimulado(productos);
  expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
  expect(f.cargarSuite).not.toHaveBeenCalled();
  expect(f.escrituras).toEqual([]);
  expect([...f.filas.values()]).toEqual(f.registrosPrevios);
});

it('CA-AM-2: el validador real de mesas delega la lectura solo para enteros del 1 al 20', async () => {
  const f = entornoSimulado();
  for (const numero of [0, 7.5, 21]) {
    await expect(f.verificarMesa(numero)).rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
  }
  expect(f.listarPedidos).not.toHaveBeenCalled();
  for (const numero of [1, 20]) await f.verificarMesa(numero);
  expect(f.listarPedidos.mock.calls.map(([filtros]) => filtros.mesaId)).toEqual([1, 20]);
});

it.each([7.5, 21])('CA-AM-2: rechaza una referencia con mesa %s antes de preparar o cargar', async numero => {
  const f = entornoSimulado(referencia.slice(0, -1));
  const puertos = { ...f.puertos, mesasRequeridas: [1, 3, numero, 9] };
  const salida = await arrancarMigracionFuncionalReservada(f.entrada, puertos);
  expect.soft(salida).toEqual(fallo);
  expect(f.verificarMesa).toHaveBeenCalledWith(numero);
  expect(f.listarPedidos.mock.calls.map(([filtros]) => filtros.mesaId)).not.toContain(numero);
  expect(f.cargarSuite).not.toHaveBeenCalled();
  expect(f.escrituras).toEqual([]);
  expect([...f.filas.values()]).toEqual(f.registrosPrevios);
});

it('CA-AM-2: una capacidad denegada bloquea el catálogo antes del SQL y la carga', async () => {
  const f = entornoSimulado(referencia.slice(0, -1));
  f.regimen.autorizar = false;
  expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
  expect(f.consultar).not.toHaveBeenCalled();
  expect(f.cargarSuite).not.toHaveBeenCalled();
});

it.each(['perderAlInsertar', 'respuestaIncierta'] as const)(
  'CA-AM-2: retiene la barrera y evita el borrado individual ante %s', async problema => {
    const f = entornoSimulado(referencia.slice(0, -1));
    f.regimen[problema] = true;
    expect(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
    expect(f.cargarSuite).not.toHaveBeenCalled();
    expect(f.escrituras).toEqual([{ comando: 'INSERT', id: 1000 }]);
    expect(f.retener).toHaveBeenCalledWith(expect.stringMatching(/escritura-incierta|limpieza-pendiente/));
    expect([...f.filas.values()].filter(fila => fila.id !== 1000)).toEqual(f.registrosPrevios);
  },
);

it.each([
  ['nombre', { nombre: 'Registro ajeno simulado' }],
  ['precio base con el mismo ID y nombre', { precio_base: 5100 }],
  ['vigencia con el mismo ID y nombre', { activo: false }],
] as const)(
  'CA-AM-2: si cambia %s del producto incorporado, conserva la fila y retiene la barrera', async (_, cambios) => {
    const f = entornoSimulado(referencia.slice(0, -1));
    const propia = { ...referencia[referencia.length - 1], id: 1000 };
    const modificada = { ...propia, ...cambios };
    f.cargarSuite.mockImplementationOnce(async () => {
      const observada = f.filas.get(propia.id);
      if (observada) f.filas.set(observada.id, { ...observada, ...cambios });
    });
    expect.soft(await arrancarMigracionFuncionalReservada(f.entrada, f.puertos)).toEqual(fallo);
    expect(f.escrituras).toEqual([{ comando: 'INSERT', id: propia.id }]);
    expect(f.filas.get(propia.id)).toEqual(modificada);
    expect(f.retener).toHaveBeenCalledWith('propiedad-dudosa');
    expect([...f.filas.values()].filter(fila => fila.id !== propia.id)).toEqual(f.registrosPrevios);
  },
);
