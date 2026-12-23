import { expect, it } from 'vitest';
import { crearGuardaOperaciones } from '../../src/testing/operaciones-reserva';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type {
  ConexionReservada, ContextoOperaciones, EvidenciaConexion, FuenteConexionReservada,
  LimpiezaReservada, MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones,
} from '../../src/testing/operaciones-reserva';

const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: '127.0.0.1', puerto: 15432 };
const usuario = 'origen_test_app';
const evidencia = { destino, ruta } satisfies EvidenciaConexion;
const esperado = { id: 'id-propio', propietario: 'corrida-A' };
const catalogo: EstadoPrivilegiosTesting = {
  database: destino.base, username: usuario, session_username: usuario,
  superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};
const contexto: ContextoOperaciones = {
  ejecucion: esperado.propietario, participante: 'proceso-A', destino, ruta, usuario,
  capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza', 'commit'],
};

const preparacion = { proposito: 'preparacion', sql: 'INSERT INTO fixture_simulada VALUES ($1)', parametros: ['fila-simulada'] } as const;
const peticion = { proposito: 'peticion', sql: 'WITH datos AS (SELECT $1) SELECT * FROM datos', parametros: ['fila-simulada'] } as const;
const persistencia = { proposito: 'persistencia', sql: 'SELECT etiqueta FROM fixture_simulada', parametros: [] } as const;
const limpieza = { proposito: 'limpieza', sql: 'DELETE FROM fixture_simulada WHERE id = $1', parametros: [esperado.id] } as const;
const commit = { proposito: 'commit', sql: 'COMMIT', parametros: [] } as const;

function escenario(configuracion = contexto) {
  const traza: string[] = [];
  const diagnosticos: Parameters<PuertosOperaciones['diagnosticar']>[0][] = [];
  const barrera = { titular: configuracion.ejecucion, retenida: false };
  const reserva = new AbortController();
  const ids = new Map<ConexionReservada, string>();
  const registrados = new Set<ConexionReservada>();
  let alComprobar: (() => void) | undefined;
  const puertos: PuertosOperaciones = {
    sesion: {
      perdida: reserva.signal,
      async comprobar(solicitud) {
        expect(solicitud.contexto).toEqual(configuracion);
        const nombre = ids.get(solicitud.cliente);
        traza.push(`autorizar:${nombre}:${solicitud.proposito}`);
        alComprobar?.();
        return registrados.has(solicitud.cliente) ? 'vigente' : 'no-registrado';
      },
      invalidar(motivo) { traza.push(`invalidar:${motivo}`); },
    },
    retenerBarrera(motivo) {
      traza.push(`retener:${motivo}`);
      barrera.retenida = true;
    },
    diagnosticar(etapa) { diagnosticos.push(etapa); },
  };

  function cliente(nombre: string, opciones: {
    evidencia?: EvidenciaConexion | null;
    respuestas?: readonly (readonly EstadoPrivilegiosTesting[] | Error)[];
    registrado?: boolean;
    alEnviar?(operacion: OperacionReservada): Promise<void>;
    errorCierre?: Error;
  } = {}) {
    const respuestas = [...(opciones.respuestas ?? [[catalogo]])];
    const envios: OperacionReservada[] = [];
    const conexion: ConexionReservada = {
      async identificar() {
        traza.push(`identificar:${nombre}`);
        return opciones.evidencia === null ? undefined : opciones.evidencia ?? evidencia;
      },
      async query(sql, parametros) {
        traza.push(`catalogo:${nombre}`);
        // Solo se acepta aquí la inspección de aislamiento existente. El SQL de negocio
        // viaja por enviar(), sin tomar decisiones a partir de su texto.
        expect(sql).toContain('pg_catalog.pg_roles');
        expect(sql).toContain('current_database()');
        expect(parametros).toHaveLength(2);
        const respuesta = respuestas.shift();
        if (respuesta === undefined) throw new Error('Consulta de catálogo no programada');
        if (respuesta instanceof Error) throw respuesta;
        return { rows: respuesta };
      },
      async enviar(operacion) {
        traza.push(`enviar:${nombre}:${operacion.proposito}`);
        envios.push(operacion);
        await opciones.alEnviar?.(operacion);
      },
      async devolver(descartar) {
        traza.push(`${descartar ? 'descartar' : 'devolver'}:${nombre}`);
        if (opciones.errorCierre) throw opciones.errorCierre;
      },
    };
    ids.set(conexion, nombre);
    if (opciones.registrado !== false) registrados.add(conexion);
    return { conexion, envios };
  }

  function fuente(via: FuenteConexionReservada['via'], ...clientes: ConexionReservada[]): FuenteConexionReservada {
    return {
      via,
      async adquirir() {
        const efectivo = clientes.shift();
        if (!efectivo) throw new Error('Adquisición sin cliente programado');
        traza.push(`adquirir:${via}:${ids.get(efectivo)}`);
        return efectivo;
      },
    };
  }

  return {
    guarda: crearGuardaOperaciones(configuracion, puertos), cliente, fuente, traza, diagnosticos, barrera,
    perder: (motivo: MotivoPerdida) => reserva.abort(motivo),
    alAutorizar: (accion: () => void) => { alComprobar = accion; },
  };
}

const conexionesInvalidas: readonly (readonly [string, {
  evidencia?: EvidenciaConexion | null;
  respuestas?: readonly (readonly EstadoPrivilegiosTesting[] | Error)[];
}])[] = [
  ['endpoint distinto', { evidencia: { ...evidencia, ruta: { ...ruta, puerto: 25432 } } }],
  ['endpoint sin acreditar', { evidencia: null }],
  ['instancia distinta', { evidencia: { ...evidencia, destino: { ...destino, instancia: 'otra-instancia' } } }],
  ['base efectiva distinta', { respuestas: [[{ ...catalogo, database: 'otra-base' }]] }],
  ['usuario efectivo distinto', { respuestas: [[{ ...catalogo, username: 'otro-rol' }]] }],
  ['usuario de sesión distinto', { respuestas: [[{ ...catalogo, session_username: 'otro-rol' }]] }],
  ['identidad de sesión indeterminada', { respuestas: [[{ ...catalogo, session_username: null }]] }],
  ['privilegios de superusuario', { respuestas: [[{ ...catalogo, superuser: true }]] }],
  ['membresía incompatible', { respuestas: [[{ ...catalogo, heredaPrivilegiosIncompatibles: true }]] }],
  ['grants fuera de testing', { respuestas: [[{ ...catalogo, grantsFueraDeTesting: true }]] }],
  ['catálogo sin filas', { respuestas: [[]] }],
  ['catálogo ambiguo', { respuestas: [[catalogo, catalogo]] }],
  ['fallo de catálogo', { respuestas: [new Error('detalle de conexión privado')] }],
];

it.each(conexionesInvalidas)('CA-8: descarta el cliente con %s y revoca la acreditación', async (_, opciones) => {
  const caso = escenario();
  const afectado = caso.cliente('afectado', opciones);
  expect(await caso.guarda.ejecutar(preparacion, caso.fuente('directa', afectado.conexion)))
    .toEqual({ estado: 'rechazada', motivo: 'conexion' });
  expect(afectado.envios).toEqual([]);
  expect(caso.traza).toContain('identificar:afectado');
  if (opciones.respuestas) expect(caso.traza).toContain('catalogo:afectado');
  expect(caso.traza).toContain('descartar:afectado');
  expect(caso.traza).toContain('invalidar:conexion-incompatible');
  expect(caso.diagnosticos).toContain('conexion-incompatible');
  const nuevo = caso.cliente('nuevo');
  expect(await caso.guarda.ejecutar(peticion, caso.fuente('directa', nuevo.conexion)))
    .toEqual({ estado: 'rechazada', motivo: 'reserva' });
  expect(nuevo.envios).toEqual([]);
});

it('CA-9: verifica catálogo y vigencia del cliente efectivo en cada acceso, incluso tras préstamo y reconexión', async () => {
  const caso = escenario();
  const inicial = caso.cliente('inicial', { respuestas: [[catalogo], [catalogo]] });
  const reconectado = caso.cliente('reconectado', { respuestas: [[catalogo], [catalogo]] });
  const directo = caso.fuente('pool-directo', inicial.conexion);
  const prestamo = caso.fuente('prestamo', inicial.conexion, reconectado.conexion, reconectado.conexion);
  const recorridos = [
    [directo, 'inicial', preparacion], [prestamo, 'inicial', peticion],
    [prestamo, 'reconectado', persistencia], [prestamo, 'reconectado', commit],
  ] as const;

  for (const [fuente, id, operacion] of recorridos) {
    const inicio = caso.traza.length;
    expect(await caso.guarda.ejecutar(operacion, fuente)).toEqual({ estado: 'confirmada' });
    expect(caso.traza.slice(inicio)).toEqual([
      `adquirir:${fuente.via}:${id}`, `identificar:${id}`, `catalogo:${id}`,
      `autorizar:${id}:${operacion.proposito}`, `enviar:${id}:${operacion.proposito}`, `devolver:${id}`,
    ]);
  }
  expect(inicial.envios).toEqual([preparacion, peticion]);
  expect(reconectado.envios).toEqual([persistencia, commit]);
});

it('CA-9: una validación anterior no habilita al reemplazo del cliente', async () => {
  const caso = escenario();
  const anterior = caso.cliente('anterior');
  const reemplazo = caso.cliente('reemplazo', { respuestas: [[{ ...catalogo, createdb: true }]] });
  const prestamo = caso.fuente('prestamo', anterior.conexion, reemplazo.conexion);
  expect(await caso.guarda.ejecutar(peticion, prestamo)).toEqual({ estado: 'confirmada' });
  expect(await caso.guarda.ejecutar(persistencia, prestamo)).toEqual({ estado: 'rechazada', motivo: 'conexion' });
  expect(caso.traza).toContain('catalogo:reemplazo');
  expect(caso.traza).toContain('descartar:reemplazo');
  expect(reemplazo.envios).toEqual([]);
});

it.each(['reset', 'seed'] as const)('CA-9: deniega %s con token válido si el recorrido solo puede limpiar', async proposito => {
  const caso = escenario({ ...contexto, capacidades: ['limpieza'] });
  const cliente = caso.cliente('escritor');
  expect(await caso.guarda.ejecutar({ ...preparacion, proposito, tokenReset: 'ab'.repeat(32) }, caso.fuente('directa', cliente.conexion)))
    .toEqual({ estado: 'rechazada', motivo: 'capacidad' });
  expect(cliente.envios).toEqual([]);
});

it('CA-9: un cliente no registrado no puede operar aunque su catálogo sea válido', async () => {
  const caso = escenario();
  const cliente = caso.cliente('no-registrado', { registrado: false });
  expect(await caso.guarda.ejecutar(peticion, caso.fuente('prestamo', cliente.conexion)))
    .toEqual({ estado: 'rechazada', motivo: 'no-registrado' });
  expect(caso.traza).toContain('autorizar:no-registrado:peticion');
  expect(cliente.envios).toEqual([]);
});

const perdidasAntesDeEnviar: readonly (readonly [MotivoPerdida, OperacionReservada])[] = [
  ['canal', peticion], ['bloqueo', commit], ['destino', preparacion],
  ['privilegios', persistencia], ['frontera', limpieza], ['actividad', commit],
];

function planLimpieza(fuente: FuenteConexionReservada, identificar: LimpiezaReservada['identificar']): LimpiezaReservada {
  return { esperado, operacion: limpieza, fuente, identificar };
}

it.each(perdidasAntesDeEnviar)('CA-10: perder %s después del cotejo y antes del envío invalida el recorrido', async (motivo, operacion) => {
  const caso = escenario();
  const cliente = caso.cliente('actual');
  const errorOriginal = new Error('fallo anterior del caso');
  caso.alAutorizar(() => caso.perder(motivo));

  expect(await caso.guarda.ejecutar(operacion, caso.fuente('prestamo', cliente.conexion)))
    .toEqual({ estado: 'rechazada', motivo: 'reserva' });
  expect(caso.traza).toContain(`autorizar:actual:${operacion.proposito}`);
  expect(caso.traza.indexOf(`invalidar:${motivo}`))
    .toBeGreaterThan(caso.traza.indexOf(`autorizar:actual:${operacion.proposito}`));
  expect(caso.traza).toContain('descartar:actual');
  expect(cliente.envios).toEqual([]);

  const cierre = caso.cliente('hook');
  const informe = await caso.guarda.terminarCaso({ errorOriginal, limpieza: planLimpieza(
    caso.fuente('directa', cierre.conexion), async () => [esperado],
  ) });
  expect(informe.codigoSalida).toBe(1);
  expect(informe.causas[0]?.error).toBe(errorOriginal);
  expect(informe.causas.map(causa => causa.etapa)).toContain('reserva-perdida');
  expect(caso.diagnosticos).toContain('reserva-perdida');
  expect(cierre.envios).toEqual([]);
});

it('CA-10: una pérdida ya observable impide adquirir un cliente nuevo', async () => {
  const caso = escenario();
  const cliente = caso.cliente('no-adquirido');
  caso.perder('canal');
  expect(await caso.guarda.ejecutar(peticion, caso.fuente('pool-directo', cliente.conexion)))
    .toEqual({ estado: 'rechazada', motivo: 'reserva' });
  expect(caso.traza).toContain('invalidar:canal');
  expect(caso.traza).not.toContain('adquirir:pool-directo:no-adquirido');
  expect(cliente.envios).toEqual([]);
});

const identidadesDudosas = [
  ['hay varios candidatos', [esperado, { ...esperado, id: 'id-ambiguo' }]],
  ['el identificador pertenece a otra corrida', [{ ...esperado, propietario: 'corrida-ajena' }]],
] as const;

it.each(identidadesDudosas)('CA-11: conserva el recurso si %s y preserva el error previo', async (_, observados) => {
  const caso = escenario();
  const cliente = caso.cliente('limpiador');
  const errorOriginal = new Error('dato-privado-del-caso');
  const informe = await caso.guarda.terminarCaso({ errorOriginal, limpieza: planLimpieza(
    caso.fuente('directa', cliente.conexion), async () => observados,
  ) });
  expect(informe.codigoSalida).toBe(1);
  expect(informe.causas.map(causa => causa.etapa)).toEqual(['caso', 'propiedad-dudosa']);
  expect(informe.causas[0]?.error).toBe(errorOriginal);
  expect(cliente.envios).toEqual([]);
  expect(caso.barrera).toEqual({ titular: esperado.propietario, retenida: true });
  expect(caso.diagnosticos).toEqual(['caso', 'propiedad-dudosa']);
});

it('CA-11: la limpieza con propiedad inequívoca pasa por la misma guarda', async () => {
  const caso = escenario();
  const cliente = caso.cliente('limpiador');
  const informe = await caso.guarda.terminarCaso({ limpieza: planLimpieza(
    caso.fuente('directa', cliente.conexion), async () => [esperado],
  ) });
  expect(informe).toEqual({ codigoSalida: 0, causas: [] });
  expect(caso.traza).toEqual([
    'adquirir:directa:limpiador', 'identificar:limpiador', 'catalogo:limpiador',
    'autorizar:limpiador:limpieza', 'enviar:limpiador:limpieza', 'devolver:limpiador',
  ]);
  expect(cliente.envios).toEqual([limpieza]);
  expect(caso.barrera.retenida).toBe(false);
});

const escriturasInciertas: readonly (readonly [PropositoOperacion, boolean, OperacionReservada])[] = [
  ['preparacion', false, preparacion], ['commit', false, commit], ['commit', true, commit],
];

it.each(escriturasInciertas)('CA-11: un envío de %s sin respuesta queda incierto y no se reintenta (fallo de cierre: %s)',
  async (_, fallaCierre, operacion) => {
    const caso = escenario();
    const errorOriginal = new Error('dato-privado-original');
    const errorEnvio = new Error(`dato-privado-de-fila ${operacion.sql}`);
    const errorCierre = new Error('dato-privado-de-cierre');
    const escritor = caso.cliente('escritor', {
      async alEnviar() {
        // El doble ya registró el envío. El fallo de transporte no dice si se aplicó.
        caso.perder('bloqueo');
        throw errorEnvio;
      },
      errorCierre: fallaCierre ? errorCierre : undefined,
    });
    expect(await caso.guarda.ejecutar(operacion, caso.fuente('prestamo', escritor.conexion)))
      .toEqual({ estado: 'incierta' });
    expect(caso.barrera).toEqual({ titular: esperado.propietario, retenida: true });

    const otro = caso.cliente('otro');
    const informe = await caso.guarda.terminarCaso({ errorOriginal, limpieza: planLimpieza(
      caso.fuente('directa', otro.conexion), async () => [esperado],
    ) });
    expect(informe.codigoSalida).toBe(1);
    const etapas = fallaCierre ? ['caso', 'escritura-incierta', 'cierre'] : ['caso', 'escritura-incierta'];
    expect(informe.causas.map(causa => causa.etapa)).toEqual(etapas);
    expect(informe.causas[0]?.error).toBe(errorOriginal);
    expect(informe.causas[1]?.error).toBe(errorEnvio);
    if (fallaCierre) expect(informe.causas[2]?.error).toBe(errorCierre);
    expect(escritor.envios).toEqual([operacion]);
    expect(otro.envios).toEqual([]);
    expect(caso.traza).toContain('descartar:escritor');
    expect(caso.barrera).toEqual({ titular: esperado.propietario, retenida: true });
    expect(caso.diagnosticos).toEqual(etapas);
  },
);
