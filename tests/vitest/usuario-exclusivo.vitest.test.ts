import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { borrarUsuarioDePrueba, crearUsuarioDePrueba } from '../helpers';

// Aislar también el hook de cierre y el login implícito del helper anterior.
vi.mock('node:test', () => ({ after: vi.fn() }));
vi.mock('../../src/app', () => ({ default: {} }));
vi.mock('../../src/inicializar', () => ({ inicializarBase: vi.fn() }));
vi.mock('supertest', () => ({ default: { agent: () => ({
  get: async () => ({ status: 404 }),
  post: () => ({ send: async () => ({ status: 200 }) }),
}) } }));
vi.mock('bcryptjs', () => ({ default: { hash: async () => 'hash-simulado' } }));

type Fila = { id: number; username: string };
type Consulta = (sql: string, valores?: unknown[]) => Promise<{ rows: Fila[]; rowCount: number }>;
type Cliente = { query: Consulta; release(): void };
const dobles = vi.hoisted(() => ({
  query: vi.fn<Consulta>(),
  connect: vi.fn<() => Promise<Cliente>>(),
  validar: vi.fn(),
  verificar: vi.fn(),
}));
vi.mock('../../src/db', () => ({ query: dobles.query, pool: { connect: dobles.connect } }));
vi.mock('../../src/testing/arranque', () => ({ validarEntornoTesting: dobles.validar }));
vi.mock('../../src/testing/aislamiento', () => ({ verificarPrivilegiosTesting: dobles.verificar }));

// Línea base del rojo. Sustituir únicamente este adaptador por el import en verde.
type Caso = (usuario: Fila & { password: string }) => Promise<void>;
async function conUsuarioExclusivo(rol: 'barista' | 'admin', caso: Caso) {
  const username = randomUUID();
  const password = randomUUID();
  const { id } = await crearUsuarioDePrueba(username, password, rol);
  if (id === null) throw new Error('Alta sin id');
  try {
    await caso({ id, username, password });
  } finally {
    await borrarUsuarioDePrueba(username);
  }
}

function escenario() {
  const filas = new Map<number, Fila>();
  const eventos: string[] = [];
  const opciones = {
    colision: false, residuo: false, falloBorrado: false, sinRespuesta: false,
    recuperacionAmbigua: false,
  };
  let siguiente = 1;
  const ejecutar: Consulta = async (sql, valores = []) => {
    const sentencia = sql.trim().replace(/\s+/g, ' ').toLowerCase();
    const resultado = (rows: Fila[]) => ({ rows, rowCount: rows.length });
    if (sentencia.startsWith('select password')) return resultado([]);
    const coincide = (fila: Fila) => {
      const condiciones = [...sentencia.matchAll(/\b(id|username)\s*=\s*\$(\d+)/g)];
      if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada');
      return condiciones.every(([, campo, indice]) =>
        fila[campo as keyof Fila] === valores[Number(indice) - 1]);
    };
    if (sentencia.startsWith('insert into usuarios')) {
      const [username, hash] = valores;
      if (typeof username !== 'string') throw new Error('Falta username parametrizado');
      eventos.push('alta');
      if (opciones.colision) {
        filas.set(99, { id: 99, username });
        if (!sentencia.includes('do update')) {
          if (sentencia.includes('do nothing')) return resultado([]);
          throw Object.assign(new Error('Colisión'), { code: '23505' });
        }
        eventos.push('sobrescritura');
        return resultado([]);
      }
      if (hash === 'hash-simulado') eventos.push('hash');
      const fila = { id: siguiente++, username };
      filas.set(fila.id, fila);
      // Respuesta contradictoria del doble para probar el rechazo ante dos candidatos.
      if (opciones.recuperacionAmbigua) filas.set(99, { id: 99, username });
      if (opciones.sinRespuesta) throw new Error('Alta sin respuesta');
      return resultado(sentencia.includes('returning') ? [fila] : []);
    }
    const seleccion = [...filas.values()].filter(coincide);
    if (sentencia.startsWith('select')) {
      eventos.push('lectura');
      return resultado(seleccion);
    }
    if (sentencia.startsWith('delete from usuarios')) {
      eventos.push('baja');
      if (opciones.falloBorrado) throw new Error('Fallo de baja');
      if (!opciones.residuo) seleccion.forEach(fila => filas.delete(fila.id));
      return resultado(seleccion);
    }
    throw new Error('SQL inesperado');
  };
  dobles.query.mockImplementation(ejecutar);
  dobles.validar.mockImplementation(() => {
    eventos.push('configuración');
    return { database: 'origen_test', usuario: 'origen_test_app' };
  });
  dobles.connect.mockImplementation(async () => {
    const cliente = { query: vi.fn(ejecutar), release: vi.fn() };
    return cliente;
  });
  dobles.verificar.mockResolvedValue(undefined);
  return { filas, eventos, opciones };
}

it('CA-71: una colisión no autoriza actualizar ni retirar al usuario previo', async () => {
  const { opciones, filas, eventos } = escenario();
  opciones.colision = true;
  const caso = vi.fn(async () => {});
  const fallo = await conUsuarioExclusivo('barista', caso).catch(error => error);
  expect(eventos).not.toContain('sobrescritura');
  expect(eventos).not.toContain('baja');
  expect(filas.has(99)).toBe(true);
  expect(caso).not.toHaveBeenCalled();
  expect(fallo).toBeInstanceOf(Error);
});

it('CA-71/CA-72: dos casos superpuestos conservan identidades independientes', async () => {
  const { filas } = escenario();
  await conUsuarioExclusivo('barista', async primero => {
    await conUsuarioExclusivo('admin', async segundo => {
      expect(segundo.id).not.toBe(primero.id);
      expect(segundo.username).not.toBe(primero.username);
      expect(filas.size).toBe(2);
    });
    expect([...filas.keys()]).toEqual([primero.id]);
  });
  expect(filas.size).toBe(0);
});

it.each(['validar', 'verificar'] as const)('CA-2/CA-4: rechazo de %s antes de escribir', async guarda => {
  const { eventos } = escenario();
  dobles[guarda].mockImplementation(() => { throw new Error('Rechazo'); });
  const fallo = await conUsuarioExclusivo('admin', async () => {}).catch(error => error);
  expect(dobles[guarda]).toHaveBeenCalled();
  if (guarda === 'validar') expect(dobles.connect).not.toHaveBeenCalled();
  expect(eventos).not.toContain('alta');
  expect(fallo).toBeInstanceOf(Error);
  for (const conexion of dobles.connect.mock.results) {
    expect((await conexion.value).release).toHaveBeenCalledTimes(1);
  }
});

it('CA-5: cada escritura usa la conexión validada, con hash e id devuelto al insertar', async () => {
  const { eventos } = escenario();
  await conUsuarioExclusivo('barista', async () => {});
  expect(dobles.query.mock.calls.length).toBe(0);
  expect(eventos).toContain('hash');
  const escrituras: string[] = [];
  for (const conexion of dobles.connect.mock.results) {
    const cliente: Cliente = await conexion.value;
    const consultas = vi.mocked(cliente.query).mock;
    expect(cliente.release).toHaveBeenCalledTimes(1);
    consultas.calls.forEach(([sql], i) => {
      if (!/^\s*(insert|delete)/i.test(sql)) return;
      const n = escrituras.length;
      escrituras.push(sql);
      expect(dobles.verificar.mock.calls[n]?.[0] === cliente).toBe(true);
      expect(dobles.verificar.mock.calls[n]?.slice(1)).toEqual(['origen_test', 'origen_test_app']);
      expect(dobles.validar.mock.invocationCallOrder[n]).toBeLessThan(dobles.verificar.mock.invocationCallOrder[n]);
      expect(dobles.verificar.mock.invocationCallOrder[n]).toBeLessThan(consultas.invocationCallOrder[i]);
    });
  }
  expect(escrituras).toHaveLength(2);
  expect(escrituras[0]).toMatch(/returning\s+id/i);
  expect(escrituras[1]).toMatch(/\bid\s*=\s*\$\d/i);
});

it('CA-4/CA-5: si se revocan privilegios durante el caso, la limpieza no escribe', async () => {
  const { eventos, filas } = escenario();
  const rechazo = new Error('Privilegios revocados');
  const fallo: unknown = await conUsuarioExclusivo('admin', async () => {
    dobles.verificar.mockRejectedValue(rechazo);
  }).catch(error => error);
  expect(eventos).not.toContain('baja');
  expect(filas.size).toBe(1);
  expect(dobles.verificar).toHaveBeenCalledTimes(2);
  expect(fallo).toBeInstanceOf(Error);
  for (const conexion of dobles.connect.mock.results) {
    expect((await conexion.value).release).toHaveBeenCalledTimes(1);
  }
});

it('CA-71: la limpieza cubre un alta exclusiva que pierde la respuesta', async () => {
  const { filas, opciones, eventos } = escenario();
  opciones.sinRespuesta = true;
  const caso = vi.fn(async () => {});
  await expect(conUsuarioExclusivo('barista', caso)).rejects.toThrow('Alta sin respuesta');
  expect(caso).not.toHaveBeenCalled();
  expect(filas.size).toBe(0);
  expect(eventos.indexOf('lectura')).toBeGreaterThanOrEqual(0);
  expect(eventos.indexOf('lectura')).toBeLessThan(eventos.indexOf('alta'));
});

it('CA-71: sin respuesta y con dos candidatos conserva ambos y reporta la ambigüedad', async () => {
  const { filas, opciones, eventos } = escenario();
  opciones.sinRespuesta = true;
  opciones.recuperacionAmbigua = true;
  const caso = vi.fn(async () => {});
  const fallo: unknown = await conUsuarioExclusivo('barista', caso).catch(error => error);
  expect(caso).not.toHaveBeenCalled();
  expect(eventos).not.toContain('baja');
  expect([...filas.keys()]).toEqual([1, 99]);
  expect(eventos.slice(eventos.indexOf('alta') + 1)).toContain('lectura');
  expect(fallo).toBeInstanceOf(AggregateError);
  if (fallo instanceof AggregateError) {
    expect(fallo.errors[0]).toEqual(new Error('Alta sin respuesta'));
    expect(fallo.errors[1]).toBeInstanceOf(Error);
  }
});

it('CA-71: si el id conserva otro username, falla sin borrar', async () => {
  const { filas, eventos } = escenario();
  const ajena = { id: 1, username: randomUUID() };
  const fallo: unknown = await conUsuarioExclusivo('barista', async ({ id }) => {
    filas.set(id, { id, username: ajena.username });
  }).catch(error => error);
  expect(eventos).not.toContain('baja');
  expect([...filas.values()]).toEqual([ajena]);
  expect(fallo).toBeInstanceOf(Error);
});

it('CA-71: si el nombre pasa a otro id, falla sin borrar', async () => {
  const { filas, eventos } = escenario();
  const fallo = await conUsuarioExclusivo('barista', async ({ id, username }) => {
    filas.delete(id);
    filas.set(99, { id: 99, username });
  }).catch(error => error);
  expect(eventos).not.toContain('baja');
  expect(filas.has(99)).toBe(true);
  expect(fallo).toBeInstanceOf(Error);
});

it('CA-72: ante fallo del caso limpia y confirma la ausencia por relectura', async () => {
  const { filas, eventos } = escenario();
  const original = new Error('Fallo del caso');
  await expect(conUsuarioExclusivo('admin', async () => { throw original; })).rejects.toBe(original);
  expect(filas.size).toBe(0);
  expect(eventos.slice(-2)).toEqual(['baja', 'lectura']);
});

it('CA-72: falla si la baja informa éxito pero queda el usuario', async () => {
  const { opciones } = escenario();
  opciones.residuo = true;
  const fallo = await conUsuarioExclusivo('admin', async () => {}).catch(error => error);
  expect(fallo).toBeInstanceOf(Error);
});

it('CA-72: conserva el error original junto al de limpieza', async () => {
  const { opciones } = escenario();
  opciones.falloBorrado = true;
  const original = new Error('Fallo del caso');
  const fallo: unknown = await conUsuarioExclusivo('admin', async () => { throw original; })
    .catch(error => error);
  expect(fallo).toBeInstanceOf(AggregateError);
  if (fallo instanceof AggregateError) {
    expect(fallo.errors[0]).toBe(original);
    expect(fallo.errors).toContainEqual(new Error('Fallo de baja'));
  }
});
