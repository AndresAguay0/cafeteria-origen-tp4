import { expect, it } from 'vitest';
import { conectarSesionControl } from '../../scripts/testing/sesion-control';
import type { ClienteSesionControl, ConfiguracionConexionControl, DestinoSesionControl } from '../../scripts/testing/sesion-control';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';

// Pareja usada en scripts/e2e/bloqueo.ts. Su adaptador no se importa en esta suite.
const clave = [0x454245, 1] as const;
const esperado = {
  destino: { instancia: 'instancia-simulada', base: 'origen_test' },
  ruta: { host: '127.0.0.1', puerto: 15432 },
  usuario: 'origen_test_app',
  password: 'credencial-simulada-no-real',
} satisfies DestinoSesionControl;
const backend = { pid: 201, inicio: '2026-01-01T00:00:00.000Z', lectura: true, lecturaPorDefecto: true };
const propio = { pid: backend.pid, inicio: backend.inicio, propio: true };
const privilegios: EstadoPrivilegiosTesting = {
  database: esperado.destino.base, username: esperado.usuario, session_username: esperado.usuario,
  superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
  heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
};

type PasoCatalogo = 'backend' | 'privilegios' | 'adquisicion' | 'propiedad' | 'liberacion' | 'actividad';
type Respuesta = readonly [PasoCatalogo, readonly unknown[] | Error];

const validar = [['backend', [backend]], ['privilegios', [privilegios]]] as const satisfies readonly Respuesta[];
const adquirir = [['adquisicion', [{ adquirido: true }]], ['propiedad', [propio]]] as const satisfies readonly Respuesta[];

function diferida() {
  let resolver: () => void = () => { throw new Error('Promesa sin inicializar'); };
  const promesa = new Promise<void>(resolve => { resolver = () => resolve(); });
  return { promesa, resolver };
}

function escenario(respuestas: readonly Respuesta[], opciones: {
  destino?: Awaited<ReturnType<ClienteSesionControl['identificarDestino']>> | null;
  conectar?: () => Promise<void>;
  cerrar?: () => Promise<void>;
} = {}) {
  const traza: string[] = [];
  const consultas: string[] = [];
  const aperturas: ConfiguracionConexionControl[] = [];
  const pendientes = [...respuestas];
  const eventos = { error: new Set<() => void>(), end: new Set<() => void>() };
  const emitir = (evento: 'error' | 'end') => { for (const listener of eventos[evento]) listener(); };
  let verificarProgramado: (() => Promise<void>) | undefined;
  const cliente: ClienteSesionControl = {
    async connect() { traza.push('conectar'); await opciones.conectar?.(); },
    async identificarDestino() {
      traza.push('destino efectivo');
      return opciones.destino === null ? undefined : opciones.destino ?? { destino: esperado.destino, ruta: esperado.ruta };
    },
    async query(sql, parametros) {
      consultas.push(sql);
      const siguiente = pendientes.shift();
      if (siguiente === undefined) throw new Error('Consulta de control no programada.');
      const [paso, respuesta] = siguiente;
      traza.push(paso);
      switch (paso) {
        case 'backend':
          expect(sql).toContain('pg_backend_pid()');
          expect(sql).toContain('backend_start');
          expect(sql).toContain('transaction_read_only');
          expect(sql).toContain('default_transaction_read_only');
          break;
        case 'privilegios':
          expect(sql).toContain('current_database()');
          expect(sql).toContain('current_user');
          expect(sql).toContain('session_user');
          expect(sql).toContain('pg_catalog.pg_roles');
          break;
        case 'adquisicion':
          expect(sql).toContain('pg_try_advisory_lock($1::int, $2::int)');
          expect(parametros).toEqual(clave);
          break;
        case 'propiedad':
          expect(sql).toContain('pg_catalog.pg_locks');
          expect(sql).toContain('backend_start');
          expect(sql).toMatch(/pid\s*=\s*pg_backend_pid\(\)/);
          expect(sql).toMatch(/classid\s*=\s*\$1::oid/);
          expect(sql).toMatch(/objid\s*=\s*\$2::oid/);
          expect(sql).toMatch(/objsubid\s*=\s*2/);
          expect(sql).toContain('ExclusiveLock');
          expect(sql).toContain('granted');
          expect(parametros).toEqual(clave);
          break;
        case 'liberacion':
          expect(sql).toContain('pg_advisory_unlock($1::int, $2::int)');
          expect(parametros).toEqual(clave);
          break;
        case 'actividad':
          expect(sql).toContain('application_name = $1 AND usename = current_user');
          expect(parametros).toEqual(['origen-reserva-doble']);
          break;
      }
      if (respuesta instanceof Error) throw respuesta;
      return { rows: respuesta };
    },
    on(evento, listener) { eventos[evento].add(listener); },
    async end() {
      traza.push('solicitar cierre');
      await opciones.cerrar?.();
      emitir('end');
      traza.push('confirmar cierre');
    },
  };

  return {
    traza, consultas, aperturas, pendientes, emitir,
    tick: () => verificarProgramado?.(),
    abrir: () => conectarSesionControl(esperado, {
      crearCliente(configuracion) { aperturas.push(configuracion); traza.push('crear dedicado'); return cliente; },
      programarVerificacion(verificar) {
        traza.push('vigilar');
        verificarProgramado = verificar;
        return () => { traza.push('detener vigilancia'); verificarProgramado = undefined; };
      },
    }),
  };
}

it('control 2.2: configura una sesión dedicada y comprueba backend, destino y rol en el mismo cliente', async () => {
  const caso = escenario(validar);
  const sesion = await caso.abrir();
  expect(caso.aperturas).toEqual([{ ...esperado, dedicada: true, options: '-c default_transaction_read_only=on' }]);
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(sesion.identidadBackend()).toEqual({ pid: backend.pid, inicio: backend.inicio });
  expect(caso.traza).toEqual(['crear dedicado', 'conectar', 'destino efectivo', 'backend', 'privilegios']);
  expect(sesion.perdida.aborted).toBe(false);
});

const validacionesInvalidas: readonly (readonly [string, readonly Respuesta[]])[] = [
  ['lectura efectiva desactivada', [['backend', [{ ...backend, lectura: false }]]]],
  ['modo de lectura por defecto desactivado', [['backend', [{ ...backend, lecturaPorDefecto: false }]]]],
  ['PID incoherente', [['backend', [{ ...backend, pid: 0 }]]]],
  ['inicio de backend ausente', [['backend', [{ ...backend, inicio: null }]]]],
  ['identidad de backend ambigua', [['backend', [backend, backend]]]],
  ['identidad de backend ausente', [['backend', []]]],
  ['base efectiva distinta', [['backend', [backend]], ['privilegios', [{ ...privilegios, database: 'otra-base' }]]]],
  ['rol de sesión incompatible', [['backend', [backend]], ['privilegios', [{ ...privilegios, session_username: 'otro-rol' }]]]],
  ['privilegios incompatibles', [['backend', [backend]], ['privilegios', [{ ...privilegios, superuser: true }]]]],
  ['privilegios con varias filas', [['backend', [backend]], ['privilegios', [privilegios, privilegios]]]],
];

it.each(validacionesInvalidas)('control 2.2: rechaza %s y no intenta bloquear', async (_, respuestas) => {
  const caso = escenario(respuestas);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(false);
  expect(sesion.identidadBackend()).toBeUndefined();
  const cantidad = caso.consultas.length;
  await expect(sesion.intentarBloqueo(clave)).rejects.toThrow();
  expect(caso.consultas).toHaveLength(cantidad);
  expect(caso.traza).not.toContain('adquisicion');
  expect(caso.pendientes).toEqual([]);
});

it.each([
  ['instancia distinta', { destino: { ...esperado.destino, instancia: 'otra-instancia' }, ruta: esperado.ruta }],
  ['puerto efectivo distinto', { destino: esperado.destino, ruta: { ...esperado.ruta, puerto: 25432 } }],
  ['destino efectivo desconocido', null],
] as const)('control 2.2: rechaza %s antes de consultar el catálogo', async (_, destino) => {
  const caso = escenario([], { destino });
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(false);
  expect(caso.traza).toEqual(['crear dedicado', 'conectar', 'destino efectivo']);
  expect(caso.consultas).toEqual([]);
});

it('control 2.2: adquiere y comprueba el bloqueo propio con la clave compatible antes de iniciar la vigilancia', async () => {
  const caso = escenario([...validar, ...adquirir, ['propiedad', [propio]]]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(true);
  expect(caso.traza.slice(-3)).toEqual(['adquisicion', 'propiedad', 'vigilar']);
  await expect(caso.tick()).resolves.toBeUndefined();
  expect(caso.traza.at(-1)).toBe('propiedad');
  expect(sesion.perdida.aborted).toBe(false);
  expect(caso.pendientes).toEqual([]);
});

it('control 2.2: un bloqueo ocupado nunca se atribuye ni se libera desde esta sesión', async () => {
  const caso = escenario([...validar, ['adquisicion', [{ adquirido: false }]]]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(false);
  const cantidad = caso.consultas.length;
  await expect(sesion.liberarBloqueo()).rejects.toThrow();
  expect(caso.consultas).toHaveLength(cantidad);
  expect(caso.traza.at(-1)).toBe('adquisicion');
});

it('CA-10: la actividad local acredita backends propios y rechaza cualquier backend ajeno', async () => {
  const controles: Respuesta = ['propiedad', [propio]];
  const escritor = { pid: 202, inicio: backend.inicio, propio: true };
  const caso = escenario([...validar, ...adquirir,
    controles, ['actividad', [escritor]], controles,
    controles, ['actividad', [escritor, { ...escritor, pid: 203, propio: false }]], controles,
  ]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(true);
  expect(await sesion.backendsParticipante?.('origen-reserva-doble')).toEqual([{ pid: escritor.pid, inicio: escritor.inicio }]);
  expect(await sesion.backendsParticipante?.('origen-reserva-doble')).toBeUndefined();
  expect(caso.pendientes).toEqual([]);
  await sesion.cerrar();
});

it('control 2.2: una clave ajena se rechaza sin enviar una consulta de bloqueo', async () => {
  const caso = escenario(validar);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  const cantidad = caso.consultas.length;
  await expect(sesion.intentarBloqueo([0x454245, 99])).rejects.toThrow();
  expect(caso.consultas).toHaveLength(cantidad);
  expect(caso.traza.at(-1)).toBe('privilegios');
  expect(sesion.perdida.aborted).toBe(false);
});

const adquisicionesInciertas = [[], [{ adquirido: true }, { adquirido: true }], [{ adquirido: 'true' }]] as const;

it.each(adquisicionesInciertas.map((filas, indice) => [indice + 1, filas] as const))(
  'control 2.2: una respuesta de adquisición ambigua (%s) invalida la sesión sin atribuir el bloqueo', async (_, filas) => {
    const caso = escenario([...validar, ['adquisicion', filas]]);
    const sesion = await caso.abrir();
    expect(await sesion.validarDestino(esperado.destino)).toBe(true);
    await expect(sesion.intentarBloqueo(clave)).rejects.toThrow();
    expect(sesion.perdida.aborted).toBe(true);
    expect(caso.traza.at(-1)).toBe('adquisicion');
  },
);

it('control 2.2: adquirir no basta si la primera comprobación no acredita propiedad', async () => {
  const caso = escenario([...validar, ['adquisicion', [{ adquirido: true }]], ['propiedad', [{ ...propio, propio: false }]]]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  await expect(sesion.intentarBloqueo(clave)).rejects.toThrow();
  expect(sesion.perdida.aborted).toBe(true);
  expect(caso.traza).not.toContain('vigilar');
  expect(caso.pendientes).toEqual([]);
});

it.each(['error', 'end'] as const)('control 2.2: ante %s inesperado invalida y no despacha nuevas consultas', async evento => {
  const caso = escenario([...validar, ...adquirir]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(true);
  caso.emitir(evento);
  expect(sesion.perdida.aborted).toBe(true);
  const traza = [...caso.traza];
  const cantidad = caso.consultas.length;
  await expect(sesion.verificarBloqueo()).rejects.toThrow();
  await expect(sesion.liberarBloqueo()).rejects.toThrow();
  expect(caso.traza).toEqual(traza);
  expect(caso.consultas).toHaveLength(cantidad);
});

const vigilanciaIncierta: readonly (readonly [string, readonly unknown[] | Error])[] = [
  ['el bloqueo dejó de pertenecer al backend', [{ ...propio, propio: false }]],
  ['el PID reaparece con otro inicio aun si informa propiedad', [{ ...propio, inicio: '2026-01-02T00:00:00.000Z' }]],
  ['no hay filas', []],
  ['el catálogo devuelve filas múltiples', [propio, { ...propio, propio: false }]],
  ['la consulta de verificación falla', new Error('fallo de catálogo simulado')],
];

it.each(vigilanciaIncierta)('control 2.2: invalida durante la comprobación si %s', async (_, respuesta) => {
  const caso = escenario([...validar, ...adquirir, ['propiedad', respuesta]]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(true);
  await expect(sesion.verificarBloqueo()).rejects.toThrow();
  expect(sesion.perdida.aborted).toBe(true);
  expect(caso.traza).toContain('detener vigilancia');
  expect(caso.tick()).toBeUndefined();
  const cantidad = caso.consultas.length;
  await expect(sesion.liberarBloqueo()).rejects.toThrow();
  expect(caso.consultas).toHaveLength(cantidad);
  expect(caso.traza).not.toContain('liberacion');
});

it('control 2.2: confirma liberación y espera el cierre dedicado sin tratar el end intencional como pérdida', async () => {
  const confirmacion = diferida();
  const solicitado = diferida();
  const caso = escenario([...validar, ...adquirir, ['propiedad', [propio]], ['liberacion', [{ liberado: true }]]], {
    cerrar() { solicitado.resolver(); return confirmacion.promesa; },
  });
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(true);
  await expect(sesion.liberarBloqueo()).resolves.toBeUndefined();
  expect(caso.traza.indexOf('detener vigilancia')).toBeGreaterThan(caso.traza.indexOf('vigilar'));
  expect(caso.traza.indexOf('detener vigilancia')).toBeLessThan(caso.traza.indexOf('liberacion'));
  expect(caso.pendientes).toEqual([]);
  let cerrado = false;
  const cierre = sesion.cerrar().then(() => { cerrado = true; });
  try {
    expect(await Promise.race([solicitado.promesa.then(() => 'solicitado'), cierre.then(() => 'terminado')])).toBe('solicitado');
    expect(cerrado).toBe(false);
  } finally {
    confirmacion.resolver();
    await cierre;
  }
  expect(caso.traza.slice(-3)).toEqual(['liberacion', 'solicitar cierre', 'confirmar cierre']);
  expect(sesion.perdida.aborted).toBe(false);
});

it.each([
  ['no liberado', [{ liberado: false }]], ['sin filas', []],
  ['con varias filas', [{ liberado: true }, { liberado: true }]],
] as const)('control 2.2: la liberación %s no equivale a una liberación confirmada', async (_, filas) => {
  const caso = escenario([...validar, ...adquirir, ['propiedad', [propio]], ['liberacion', filas]]);
  const sesion = await caso.abrir();
  expect(await sesion.validarDestino(esperado.destino)).toBe(true);
  expect(await sesion.intentarBloqueo(clave)).toBe(true);
  await expect(sesion.liberarBloqueo()).rejects.toThrow();
  expect(caso.traza).toContain('liberacion');
  expect(sesion.perdida.aborted).toBe(true);
});

it('control 2.2: si el cierre del transporte falla, no informa un cierre confirmado', async () => {
  const caso = escenario([], { async cerrar() { throw new Error('cierre sin confirmar'); } });
  const sesion = await caso.abrir();
  await expect(sesion.cerrar()).rejects.toThrow();
  expect(caso.traza.at(-1)).toBe('solicitar cierre');
});

it('control 2.2: un fallo de apertura intenta cerrar el único cliente creado y no consulta el catálogo', async () => {
  const caso = escenario([], { async conectar() { throw new Error('apertura fallida'); } });
  await expect(caso.abrir()).rejects.toThrow();
  expect(caso.aperturas).toHaveLength(1);
  expect(caso.traza).toEqual(['crear dedicado', 'conectar', 'solicitar cierre', 'confirmar cierre']);
  expect(caso.consultas).toEqual([]);
});
