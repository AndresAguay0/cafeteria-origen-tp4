import { expect, it, vi } from 'vitest';
import type { QueryResult, QueryResultRow } from 'pg';
import type { Sesion, UsuarioSesion } from '../../src/tipos';
import type { AlcanceSeguridad } from '../../scripts/testing/admision-seguridad';
import type { ConfirmacionCierre } from '../../scripts/testing/cierre-reserva';
import type { PuertosOperaciones } from '../../src/testing/operaciones-reserva';
import { conCicloHttpSeguridad } from '../../scripts/testing/ciclo-http-seguridad';
import { archivoFalla30, bloqueFalla30, inventarioFalla30 } from '../../scripts/testing/registro-falla-30';
import { abrirCasoHttp, conAccesosFalla30, seleccionFalla30 } from '../falla-30';
import { exigir, precio, type Accesos } from '../falla-30-recursos';

const dobles = vi.hoisted(() => ({
  sesiones: new Map<string, Sesion>(),
  abrirTransporte: vi.fn(),
  accesoFixture: vi.fn(),
}));

vi.mock('../../src/app', () => ({ default: vi.fn() }));
vi.mock('../../src/db', () => ({ pool: {} }));
vi.mock('../../src/middleware/sesion', () => ({ sesiones: dobles.sesiones }));
vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({
  obtenerAccesoFixtureUsuario: dobles.accesoFixture,
}));
vi.mock('../../src/testing/arranque', () => ({
  validarEntornoTesting: () => ({ host: 'db-test', database: 'origen_test', usuario: 'origen_test_app' }),
}));
vi.mock('../../scripts/testing/transporte-http-seguridad', () => ({
  abrirCasoSupertestSeguridad: dobles.abrirTransporte,
}));
vi.mock('supertest', () => ({ default: { agent: () => { throw new Error('Agente real inesperado'); } } }));

const seleccion = {
  archivo: archivoFalla30, bloque: bloqueFalla30, cambio: 'verificacion-autorizacion-campos',
  capacidades: ['autorizacion'], revision: 'a'.repeat(40), perfil: 'aislado',
};
const alcance: AlcanceSeguridad = {
  participante: {
    ejecucion: 'cierre-falla-30-aislado', modo: 'test', destino: { instancia: 'privada', base: 'origen_test' },
    proceso: { pid: 25, inicio: '100' }, seleccion: [archivoFalla30],
    seleccionCalificada: seleccion, capacidades: ['preparar', 'leer', 'escuchar'],
  },
  inventario: inventarioFalla30(seleccion) ?? [],
};
const consultaCA29 = 'mutation MesaPersonal($input: NuevoPedidoInput!) { crearPedido(input: $input) { id mesa { numero pedidos { id } } } }';

function diferir<T>() {
  let confirmar!: (valor: T) => void;
  const promesa = new Promise<T>(resolver => { confirmar = resolver; });
  return { promesa, confirmar };
}

function prepararCaso() {
  const traza: string[] = [];
  const ajenos = [
    { tabla: 'item', id: 1 }, { tabla: 'pedido', id: 1 },
    { tabla: 'producto', id: 1 }, { tabla: 'usuario', id: 1 },
  ];
  const filas = [...ajenos];
  const sesionAjena: Sesion = {
    usuario: { id: 1, username: 'ajeno', rol: 'cliente', nombre: null },
    csrfToken: 'sintetico-ajeno', creadaEn: 0, expiraEn: 1,
  };
  const sesiones: Map<string, Sesion> = dobles.sesiones;
  sesiones.clear();
  sesiones.set('ajena', sesionAjena);
  let usuario: UsuarioSesion | undefined;
  let marca: unknown;
  let hashUsuario: unknown;
  let pedido: {
    id: number; item: number; cliente: string; mesa: string; total: string;
    cantidad: number; precio_unitario: string; unico: boolean;
  } | undefined;
  const existe = (tabla: string) => filas.some(fila => fila.tabla === tabla && fila.id === 2);
  function alta(tabla: string) {
    expect(existe(tabla)).toBe(false);
    filas.push({ tabla, id: 2 });
  }
  function baja(tabla: string) {
    const indice = filas.findIndex(fila => fila.tabla === tabla && fila.id === 2);
    expect(indice).toBeGreaterThanOrEqual(0);
    filas.splice(indice, 1);
    traza.push('baja ' + tabla);
  }

  function consultar(sql: string, parametros: readonly unknown[]): QueryResultRow[] {
    if (sql.startsWith('SELECT EXISTS')) return [{ existe: false }];
    if (sql.startsWith('INSERT INTO public.productos')) {
      [marca] = parametros;
      alta('producto');
      return [{ id: 2 }];
    }
    if (sql === 'SELECT id FROM usuarios WHERE username = $1') return [];
    if (sql.startsWith('INSERT INTO usuarios')) {
      usuario = { id: 2, username: String(parametros[0]), rol: 'mozo', nombre: 'Usuario de prueba' };
      hashUsuario = parametros[1];
      alta('usuario');
      return [{ id: 2 }];
    }
    if (sql.startsWith('SELECT id, username, rol')) return usuario ? [usuario] : [];
    if (sql.startsWith("SELECT 'usuario'")) {
      return [...filas].sort((a, b) => a.tabla.localeCompare(b.tabla) || a.id - b.id);
    }
    if (sql.startsWith('SELECT p.id, p.cliente')) return pedido ? [{ ...pedido }] : [];
    if (sql.startsWith('SELECT id FROM public.productos')) {
      expect(parametros).toEqual(sql.includes('AND activo') ? [2, marca, precio] : [2, marca]);
      return existe('producto') ? [{ id: 2 }] : [];
    }
    if (sql.startsWith('DELETE FROM public.pedidos')) {
      expect(parametros).toEqual([2, 2, 2, marca, precio, '12', pedido?.cliente]);
      baja('pedido');
      baja('item');
      pedido = undefined;
      return [{ id: 2 }];
    }
    if (sql.startsWith('SELECT id FROM public.pedidos')) {
      traza.push('verifica pedido e item');
      return filas.filter(fila => fila.id === 2 && ['pedido', 'item'].includes(fila.tabla));
    }
    if (sql.startsWith('DELETE FROM public.productos')) {
      expect(parametros).toEqual([2, marca, precio]);
      baja('producto');
      return [{ id: 2 }];
    }
    if (sql.startsWith('SELECT id, username FROM usuarios WHERE username = $1 AND password = $2')) {
      expect(parametros).toEqual([usuario?.username, hashUsuario]);
      return usuario ? [usuario] : [];
    }
    if (sql.startsWith('DELETE FROM usuarios')) {
      expect(parametros).toEqual([2, usuario?.username, hashUsuario]);
      expect([...sesiones]).toEqual([['ajena', sesionAjena]]);
      traza.push('sesion propia retirada');
      baja('usuario');
      usuario = undefined;
      return [{ id: 2 }];
    }
    if (/^SELECT id FROM (public\.)?usuarios WHERE id =/.test(sql)) return usuario ? [usuario] : [];
    throw new Error('Consulta inesperada en el doble en memoria.');
  }

  const fachada = {
    async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
      const rows = consultar(sql.trim(), parametros) as Fila[];
      return { rows, rowCount: rows.length, command: '', oid: 0, fields: [] };
    },
  };
  // El consumidor solo usa la sobrecarga query(texto, valores) de pg.
  const acceso = fachada as Accesos['preparacion'];
  const reserva = new AbortController();
  const puertos: PuertosOperaciones = {
    sesion: { perdida: reserva.signal, comprobar: async () => 'vigente', invalidar: vi.fn(() => reserva.abort()) },
    retenerBarrera: vi.fn(),
    diagnosticar: vi.fn(),
  };
  dobles.accesoFixture.mockReturnValue({
    perdida: reserva.signal,
    conConsultas: async (_fase: unknown, _destino: unknown, operar: (cliente: typeof fachada) => Promise<void>) => operar(fachada),
    retener: vi.fn(),
  });

  const inicioDrenaje = diferir<void>();
  const trabajoPendiente = diferir<ConfirmacionCierre>();
  const cliente = {
    post: vi.fn((ruta: string) => {
      expect(ruta).toBe('/graphql');
      return cliente;
    }),
    type: () => cliente,
    accept: () => cliente,
    redirects: () => cliente,
    set: (cabecera: string, valor: string) => {
      expect(cabecera).toBe('Cookie');
      expect(sesiones.get(valor.slice(4))?.usuario).toEqual(usuario);
      return cliente;
    },
    async send({ query, variables }: {
      query: string; variables: { input?: { cliente: string; mesaId: number; items: { productoId: string; cantidad: number }[] } };
    }) {
      expect(usuario).toBeDefined();
      if (query.includes('IdentidadFalla30')) {
        return { status: 200, body: { data: { yo: { id: '2', usuario: usuario?.username, rol: 'MOZO' } } } };
      }
      expect(query).toBe(consultaCA29);
      const { input } = variables;
      if (!input) throw new Error('Falta la entrada del pedido.');
      expect(input.mesaId).toBe(12);
      expect(input.items).toEqual([{ productoId: '2', cantidad: 1 }]);
      pedido = {
        id: 2, item: 2, cliente: input.cliente, mesa: '12', total: String(precio),
        cantidad: 1, precio_unitario: String(precio), unico: true,
      };
      alta('pedido');
      alta('item');
      return {
        status: 200, body: { data: { crearPedido: { id: '2', mesa: null } }, errors: [{ message: 'Fallo sintetico del campo' }] },
      };
    },
  };
  dobles.abrirTransporte.mockResolvedValue({
    cliente, almacenSesiones: sesiones,
    cerrarAdmision: () => { traza.push('cierra admision'); },
    confirmarFinSolicitudes: async () => { traza.push('solicitudes drenadas'); return 'confirmado'; },
    async confirmarFinTrabajoAsociado() {
      inicioDrenaje.confirmar();
      const confirmado = await trabajoPendiente.promesa;
      traza.push('trabajo drenado');
      return confirmado;
    },
    cerrarListener: async () => { traza.push('transporte cerrado'); return 'confirmado'; },
  });

  const mensaje = 'Mesa.pedidos debe ser una lista de pedidos con ID no nulo.';
  const ejecucion = conCicloHttpSeguridad(abrirCasoHttp, reserva.signal, () => conAccesosFalla30(
    alcance, { preparacion: acceso, persistencia: acceso, limpieza: acceso }, puertos,
    async () => {
      const consumidor = seleccionFalla30();
      await consumidor.preparar();
      await consumidor.ejecutar('mozo', consultaCA29, true, async (recursos, respuesta) => {
        const cuerpo = respuesta.cuerpo as { data: { crearPedido: { id: string; mesa: { pedidos: unknown } | null } } };
        const { crearPedido } = cuerpo.data;
        recursos.capturarId(crearPedido.id);
        exigir(respuesta.estado === 200, 'crearPedido debe responder HTTP 200.');
        expect(await recursos.comprobarPersistencia(false)).toBe('2');
        traza.push('asercion de CA-29');
        exigir(Array.isArray(crearPedido.mesa?.pedidos), mensaje);
      });
    },
    async () => { throw new Error('Handler real inesperado.'); },
  ));
  // El rechazo puede ocurrir mientras la prueba observa el drenaje.
  const resultado = ejecucion.then(() => undefined, (error: unknown) => error);
  async function esperarDrenaje() {
    await Promise.race([inicioDrenaje.promesa, resultado.then(error => { throw error; })]);
  }
  return {
    traza, ajenos, filas, sesiones, sesionAjena, puertos, mensaje, resultado, esperarDrenaje,
    drenar: () => trabajoPendiente.confirmar('confirmado'),
    cambiarPropiedad() {
      if (!pedido) throw new Error('Falta el pedido registrado.');
      pedido.unico = false;
    },
  };
}

it('CA-29: conserva la asercion y limpia solo sus recursos despues de drenar una respuesta parcial', async () => {
  const caso = prepararCaso();
  try {
    await caso.esperarDrenaje();
    expect(caso.traza).toEqual(['asercion de CA-29', 'cierra admision', 'solicitudes drenadas']);
    expect(caso.filas.filter(fila => fila.id === 2)).toHaveLength(4);
    expect(caso.sesiones.size).toBe(2);
  } finally {
    caso.drenar();
  }
  expect(await caso.resultado).toMatchObject({ message: caso.mensaje });
  expect(caso.traza.slice(3)).toEqual([
    'trabajo drenado', 'baja pedido', 'baja item', 'verifica pedido e item', 'baja producto',
    'sesion propia retirada', 'baja usuario', 'cierra admision', 'transporte cerrado',
  ]);
  expect(caso.filas).toEqual(caso.ajenos);
  expect([...caso.sesiones]).toEqual([['ajena', caso.sesionAjena]]);
  expect(caso.sesiones.get('ajena')).toBe(caso.sesionAjena);
  expect(caso.puertos.retenerBarrera).not.toHaveBeenCalled();
});

it('CA-29: conserva ambos fallos y retiene los recursos si la propiedad deja de ser inequivoca', async () => {
  const caso = prepararCaso();
  const previos = await (async () => {
    try {
      await caso.esperarDrenaje();
      caso.cambiarPropiedad();
      return { filas: [...caso.filas], sesiones: [...caso.sesiones] };
    } finally {
      caso.drenar();
    }
  })();

  const error = await caso.resultado;
  expect(error).toBeInstanceOf(AggregateError);
  expect(error).toMatchObject({
    errors: [
      { message: caso.mensaje },
      { message: 'No se acreditó la propiedad individual del recurso.' },
    ],
  });
  expect(caso.traza).toContain('trabajo drenado');
  expect(caso.traza.some(paso => paso.startsWith('baja '))).toBe(false);
  expect(caso.puertos.retenerBarrera).toHaveBeenCalledExactlyOnceWith('propiedad-dudosa');
  expect(caso.puertos.sesion.invalidar).toHaveBeenCalledExactlyOnceWith('actividad');
  expect(caso.filas).toEqual(previos.filas);
  expect([...caso.sesiones]).toEqual(previos.sesiones);
  expect(caso.sesiones.get('ajena')).toBe(caso.sesionAjena);
});
