
import { Buffer } from 'node:buffer';
import { Socket } from 'node:net';
import { Pool, Client } from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { conUsuarioExclusivo } from '../usuario-exclusivo';

type Rol = Parameters<typeof conUsuarioExclusivo>[0];
type Caso = Parameters<typeof conUsuarioExclusivo>[1];
type Identidad = Parameters<Caso>[0];

type Fila = {
  id: number;
  username: string;
  hash: string;
};

type Resultado = {
  rows: Fila[];
  rowCount: number;
};

type Consulta = (
  sql: string,
  valores?: unknown[]
) => Promise<Resultado>;

type Cliente = {
  host: string;
  port: number;
  database: string;
  user: string;
  query: ReturnType<typeof vi.fn<Consulta>>;
  release: ReturnType<typeof vi.fn>;
};

// Permite probar la interfaz aprobada antes de implementarla,
// sin convertir un fallo de tipado en evidencia RED.
const ejecutarFixture = conUsuarioExclusivo as (
  rol: Rol,
  caso: Caso,
  opciones?: unknown
) => Promise<void>;

const dobles = vi.hoisted(() => ({
  destino: {
    host: '127.0.0.1',
    port: 5432,
    database: 'origen_test',
    user: 'origen_test_app',
  },
  connect: vi.fn<() => Promise<Cliente>>(),
  validar: vi.fn(),
  verificar: vi.fn(),
  hash: vi.fn<(password: string, rounds: number) => Promise<string>>(),
  randomBytes: vi.fn<(size: number) => Buffer>(),
  Pool: vi.fn(function () {
    throw new Error('Acceso directo a Pool bloqueado.');
  }),
  Client: vi.fn(function () {
    throw new Error('Acceso directo a Client bloqueado.');
  }),
}));

vi.mock('pg', () => ({
  Pool: dobles.Pool,
  Client: dobles.Client,
  default: {
    Pool: dobles.Pool,
    Client: dobles.Client,
  },
}));

vi.mock('node:crypto', async importOriginal => ({
  ...await importOriginal<typeof import('node:crypto')>(),
  randomBytes: dobles.randomBytes,
}));

vi.mock('bcryptjs', () => ({
  default: { hash: dobles.hash },
}));

vi.mock('../../src/db', () => ({
  pool: {
    options: dobles.destino,
    connect: dobles.connect,
  },
}));

vi.mock('../../src/testing/arranque', () => ({
  validarEntornoTesting: dobles.validar,
}));

vi.mock('../../src/testing/aislamiento', () => ({
  verificarPrivilegiosTesting: dobles.verificar,
}));

const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
const usernameEsperado = `fx_${uuid}`;

let red: ReturnType<typeof vi.spyOn>;
let inconsistencias: string[];

beforeEach(() => {
  vi.clearAllMocks();
  inconsistencias = [];

  Object.assign(dobles.destino, {
    host: '127.0.0.1',
    port: 5432,
    database: 'origen_test',
    user: 'origen_test_app',
  });

  expect(Pool).toBe(dobles.Pool);
  expect(Client).toBe(dobles.Client);

  red = vi.spyOn(Socket.prototype, 'connect')
    .mockImplementation(() => {
      throw new Error('Acceso real de red bloqueado.');
    });
});

afterEach(() => {
  try {
    expect(inconsistencias).toEqual([]);
    expect(dobles.Pool).not.toHaveBeenCalled();
    expect(dobles.Client).not.toHaveBeenCalled();
    expect(red).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  }
});

function casoVacio() {
  return vi.fn(async (_usuario: Identidad) => {});
}

function escenario() {
  vi.stubEnv('DB_PORT', '5432');

  const filas = new Map<number, Fila>();
  const eventos: string[] = [];
  const clientes: Cliente[] = [];

  const altas: unknown[][] = [];
  const propiedades: unknown[][] = [];
  const bajas: unknown[][] = [];
  const relecturas: unknown[][] = [];

  const opciones = {
    carrera: false,
    altaSinRespuesta: false,
    ambiguo: false,
    propietarioAusente: false,
    respuestaContradictoria: false,
    residuo: false,
    bajaCero: false,
    clienteAjeno: false,
    errorBaja: undefined as Error | undefined,
    errorAlta: undefined as Error | undefined,
  };

  let siguienteId = 1;
  let siguienteAleatorio = 1;

  dobles.randomBytes.mockImplementation(size =>
    Buffer.alloc(size, siguienteAleatorio++)
  );

  dobles.hash.mockImplementation(async password =>
    `hash:${password}`
  );

  dobles.validar.mockReturnValue({
    host: '127.0.0.1',
    database: 'origen_test',
    usuario: 'origen_test_app',
  });

  dobles.verificar.mockResolvedValue(undefined);

  const ejecutar: Consulta = async (sql, valores = []) => {
    const sentencia = sql.trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

    const resultado = (rows: Fila[] = []): Resultado => ({
      rows,
      rowCount: rows.length,
    });

    if (sentencia ===
        'select id from usuarios where username = $1') {
      eventos.push('lectura-previa');
      return resultado([...filas.values()].filter(
        fila => fila.username === valores[0]
      ));
    }

    if (sentencia ===
        'insert into usuarios (username, password, rol, nombre) values ($1, $2, $3, $4) returning id') {
      eventos.push('alta');
      altas.push([...valores]);

      const [username, hash] = valores;

      if (typeof username !== 'string' ||
          typeof hash !== 'string') {
        inconsistencias.push('Parámetros de alta incompletos.');
        throw new Error('Alta inválida.');
      }

      if (opciones.carrera) {
        filas.set(90, { id: 90, username, hash: 'hash-rival' });
        eventos.push('rival-insertado');
      }

      if ([...filas.values()].some(
        fila => fila.username === username
      )) {
        eventos.push('23505');
        throw Object.assign(new Error('Colisión.'), {
          code: '23505',
        });
      }

      if (opciones.errorAlta) throw opciones.errorAlta;

      const fila = { id: siguienteId++, username, hash };
      filas.set(fila.id, fila);

      if (opciones.altaSinRespuesta) {
        if (opciones.ambiguo) {
          filas.set(99, { ...fila, id: 99 });
        }
        if (opciones.propietarioAusente) {
          filas.set(fila.id, { ...fila, hash: 'hash-ajeno' });
        }
        throw new Error('Alta sin respuesta.');
      }

      return resultado([fila]);
    }

    if (sentencia ===
        'select id, username from usuarios where username = $1 and password = $2') {
      eventos.push('lectura-propiedad');
      propiedades.push([...valores]);

      const propias = [...filas.values()].filter(
        fila => fila.username === valores[0] &&
                fila.hash === valores[1]
      );

      if (opciones.respuestaContradictoria) {
        return resultado(propias.map(fila => ({
          ...fila,
          username: 'identidad-contradictoria',
        })));
      }

      return resultado(propias);
    }

    if (sentencia ===
        'delete from usuarios where id = $1 and username = $2 and password = $3') {
      eventos.push('baja');
      bajas.push([...valores]);

      if (opciones.errorBaja) throw opciones.errorBaja;
      if (opciones.bajaCero) return resultado();

      const propias = [...filas.values()].filter(
        fila => fila.id === valores[0] &&
                fila.username === valores[1] &&
                fila.hash === valores[2]
      );

      if (!opciones.residuo) {
        propias.forEach(fila => filas.delete(fila.id));
      }

      return resultado(propias);
    }

    if (sentencia ===
        'select id from usuarios where id = $1 or username = $2') {
      eventos.push('lectura-residuo');
      relecturas.push([...valores]);

      return resultado([...filas.values()].filter(
        fila => fila.id === valores[0] ||
                fila.username === valores[1]
      ));
    }

    inconsistencias.push(`SQL no reconocido: ${sentencia}`);
    throw new Error('SQL inesperado.');
  };

  dobles.connect.mockImplementation(async () => {
    const cliente: Cliente = {
      ...dobles.destino,
      host: opciones.clienteAjeno
        ? 'destino-no-autorizado'
        : dobles.destino.host,
      query: vi.fn(ejecutar),
      release: vi.fn(),
    };

    clientes.push(cliente);
    return cliente;
  });

  return {
    filas,
    eventos,
    clientes,
    opciones,
    altas,
    propiedades,
    bajas,
    relecturas,
  };
}

it('CA-14: dos fixtures superpuestos mantienen sus identidades', async () => {
  const s = escenario();
  const usuarios: Identidad[] = [];
  let filasSuperpuestas: Fila[] = [];
  let filasTrasSegundo: Fila[] = [];

  await conUsuarioExclusivo('barista', async primero => {
    usuarios.push(primero);

    await ejecutarFixture('admin', async segundo => {
      usuarios.push(segundo);
      filasSuperpuestas = [...s.filas.values()];
    }, undefined);

    filasTrasSegundo = [...s.filas.values()];
  });

  expect(usuarios).toHaveLength(2);
  expect(usuarios[0].username).toMatch(/^fx_[a-f0-9]{28}$/);
  expect(usuarios[1].username).toMatch(/^fx_[a-f0-9]{28}$/);
  expect(usuarios[0].username).not.toBe(usuarios[1].username);
  expect(usuarios[0].password).not.toBe(usuarios[1].password);
  expect(filasSuperpuestas).toHaveLength(2);
  expect(filasTrasSegundo.map(f => f.id)).toEqual([usuarios[0].id]);
  expect(s.filas.size).toBe(0);
});

it('CA-15: usa el UUID exacto, rol, hash e id', async () => {
  const s = escenario();
  const caso = casoVacio();

  await ejecutarFixture('barista', caso, { uuid });

  expect(caso).toHaveBeenCalledTimes(1);
  const usuario = caso.mock.calls[0][0];

  expect(usuario.username).toBe(usernameEsperado);
  expect(usuario.username).toHaveLength(39);
  expect(usuario.id).toBe(1);

  expect(s.altas).toEqual([[
    usernameEsperado,
    `hash:${usuario.password}`,
    'barista',
    'Usuario de prueba',
  ]]);

  expect(dobles.hash).toHaveBeenCalledWith(usuario.password, 12);
  expect(usuario.password).not.toBe(uuid);
  expect(s.filas.size).toBe(0);
});

it.each([
  null,
  {},
  { uuid: undefined },
  { uuid: null },
  { uuid: '' },
  { uuid: 42 },
  { uuid: ' ' },
  { uuid: ` ${uuid}` },
  { uuid: `${uuid}x` },
  { uuid: uuid.toUpperCase() },
  { uuid: uuid.replaceAll('-', '') },
  { uuid: `{${uuid}}` },
  { uuid: uuid.replace('4b52', '1b52') },
  { uuid: uuid.replace('8a35', '7a35') },
])('CA-16: rechaza opciones inválidas (%j)', async opciones => {
  const s = escenario();
  const caso = casoVacio();

  const fallo = await ejecutarFixture('barista', caso, opciones)
    .catch(error => error);

  expect(dobles.connect).not.toHaveBeenCalled();
  expect(s.eventos).toEqual([]);
  expect(caso).not.toHaveBeenCalled();
  expect(fallo).toBeInstanceOf(Error);
  expect(fallo.message).toMatch(/uuid|opci|marca|válid/i);
});

it('CA-17: rechaza colisión previa sin modificar la fila', async () => {
  const s = escenario();
  const ajena = {
    id: 90,
    username: usernameEsperado,
    hash: 'hash-rival',
  };

  s.filas.set(ajena.id, ajena);
  const caso = casoVacio();

  await expect(
    ejecutarFixture('barista', caso, { uuid })
  ).rejects.toThrow();

  expect(s.eventos).toEqual(['lectura-previa']);
  expect(caso).not.toHaveBeenCalled();
  expect([...s.filas.values()]).toEqual([ajena]);
});

it('CA-17: carrera después de lectura previa produce 23505', async () => {
  const s = escenario();
  s.opciones.carrera = true;
  const caso = casoVacio();

  await expect(
    ejecutarFixture('barista', caso, { uuid })
  ).rejects.toThrow('Falló la operación de alta');

  expect(s.eventos).toEqual([
    'lectura-previa',
    'alta',
    'rival-insertado',
    '23505',
  ]);

  expect(caso).not.toHaveBeenCalled();
  expect(s.bajas).toHaveLength(0);
  expect(s.altas).toHaveLength(1);
  expect([...s.filas.values()]).toEqual([{
    id: 90,
    username: usernameEsperado,
    hash: 'hash-rival',
  }]);
});

it.each(['hash', 'id', 'contradicción'] as const)(
  'CA-18: rechaza propiedad insuficiente (%s)',
  async variante => {
    const s = escenario();
    let conservada: Fila | undefined;

    const fallo = await ejecutarFixture('barista', async usuario => {
      const fila = s.filas.get(usuario.id)!;

      if (variante === 'hash') {
        conservada = { ...fila, hash: 'hash-ajeno' };
        s.filas.set(fila.id, conservada);
      } else if (variante === 'id') {
        s.filas.delete(fila.id);
        conservada = { ...fila, id: 99 };
        s.filas.set(99, conservada);
      } else {
        conservada = { ...fila };
        s.opciones.respuestaContradictoria = true;
      }
    }, { uuid }).catch(error => error);

    expect(fallo).toBeInstanceOf(Error);
    expect(fallo.message).toMatch(/propiedad/i);
    expect(s.eventos).toContain('lectura-propiedad');
    expect(s.bajas).toHaveLength(0);
    expect([...s.filas.values()]).toEqual([conservada]);
  }
);

it('CA-19: recupera alta sin respuesta por username y hash propios', async () => {
  const s = escenario();
  s.opciones.altaSinRespuesta = true;
  const caso = casoVacio();

  await expect(
    ejecutarFixture('barista', caso, { uuid })
  ).rejects.toThrow('Alta sin respuesta.');

  const [nombre, hash] = s.altas[0];

  expect(caso).not.toHaveBeenCalled();
  expect(s.propiedades).toEqual([[nombre, hash]]);
  expect(s.bajas).toEqual([[1, nombre, hash]]);
  expect(s.relecturas).toEqual([[1, nombre]]);
  expect(s.filas.size).toBe(0);
});

it.each(['ambiguo', 'propietarioAusente'] as const)(
  'CA-19: alta incierta sin propiedad acreditada (%s)',
  async variante => {
    const s = escenario();
    s.opciones.altaSinRespuesta = true;
    s.opciones[variante] = true;
    const caso = casoVacio();

    const fallo = await ejecutarFixture('barista', caso, { uuid })
      .catch(error => error);

    expect(caso).not.toHaveBeenCalled();
    expect(s.bajas).toHaveLength(0);
    expect(s.filas.size).toBe(variante === 'ambiguo' ? 2 : 1);

    expect(fallo).toBeInstanceOf(AggregateError);
    expect((fallo as AggregateError).errors[0].message)
      .toBe('Alta sin respuesta.');
    expect((fallo as AggregateError).errors[1].message)
      .toMatch(/propiedad/i);
  }
);

it.each(['entorno', 'pool', 'cliente', 'privilegios'] as const)(
  'CA-20: impide escrituras con guarda incompatible (%s)',
  async variante => {
    const s = escenario();
    const caso = casoVacio();

    if (variante === 'entorno') {
      dobles.validar.mockImplementation(() => {
        throw new Error('Entorno incompatible.');
      });
    } else if (variante === 'pool') {
      dobles.destino.database = 'destino-no-autorizado';
    } else if (variante === 'cliente') {
      s.opciones.clienteAjeno = true;
    } else {
      dobles.verificar.mockRejectedValue(
        new Error('Privilegios incompatibles.')
      );
    }

    await expect(
      ejecutarFixture('barista', caso, { uuid })
    ).rejects.toThrow();

    expect(s.altas).toHaveLength(0);
    expect(s.bajas).toHaveLength(0);
    expect(caso).not.toHaveBeenCalled();

    for (const cliente of s.clientes) {
      expect(cliente.release).toHaveBeenCalledTimes(1);
    }
  }
);

it('CA-20: valida cada cliente antes de escribir', async () => {
  const s = escenario();

  await ejecutarFixture('barista', casoVacio(), { uuid });

  expect(s.clientes).toHaveLength(2);

  for (const [i, cliente] of s.clientes.entries()) {
    expect(dobles.verificar.mock.calls[i][0]).toBe(cliente);
    expect(dobles.verificar.mock.calls[i].slice(1))
      .toEqual(['origen_test', 'origen_test_app']);

    const escritura = cliente.query.mock.calls.findIndex(
      ([sql]) => /^\s*(insert|delete)/i.test(sql)
    );

    expect(escritura).toBeGreaterThanOrEqual(0);
    expect(dobles.validar.mock.invocationCallOrder[i])
      .toBeLessThan(dobles.verificar.mock.invocationCallOrder[i]);
    expect(dobles.verificar.mock.invocationCallOrder[i])
      .toBeLessThan(cliente.query.mock.invocationCallOrder[escritura]);

    expect(cliente.release).toHaveBeenCalledTimes(1);
  }
});

it('CA-20: revocación posterior al alta impide la baja', async () => {
  const s = escenario();

  await expect(
    ejecutarFixture('barista', async () => {
      dobles.verificar.mockRejectedValue(
        new Error('Privilegios revocados.')
      );
    }, { uuid })
  ).rejects.toThrow('Privilegios revocados.');

  expect(s.bajas).toHaveLength(0);
  expect(s.filas.size).toBe(1);
  expect(dobles.verificar).toHaveBeenCalledTimes(2);

  for (const cliente of s.clientes) {
    expect(cliente.release).toHaveBeenCalledTimes(1);
  }
});

it.each([false, true])(
  'CA-21: limpia tras ejecutar el caso (fallo=%s)',
  async fallaCaso => {
    const s = escenario();
    const ajena = { id: 90, username: 'ajeno', hash: 'ajeno' };
    s.filas.set(90, ajena);

    const original = new Error('Error original del caso.');

    const fallo = await ejecutarFixture('barista', async () => {
      if (fallaCaso) throw original;
    }, { uuid }).catch(error => error);

    if (fallaCaso) {
      expect(fallo).toBe(original);
    } else {
      expect(fallo).toBeUndefined();
    }

    const [nombre, hash] = s.altas[0];

    expect(s.bajas).toEqual([[1, nombre, hash]]);
    expect(s.relecturas).toEqual([[1, nombre]]);
    expect([...s.filas.values()]).toEqual([ajena]);
  }
);

it.each(['residuo', 'bajaCero'] as const)(
  'CA-21: detecta baja sin confirmación (%s)',
  async variante => {
    const s = escenario();
    s.opciones[variante] = true;

    await expect(
      ejecutarFixture('barista', casoVacio(), { uuid })
    ).rejects.toThrow('No se confirmó la eliminación');

    expect(s.bajas).toHaveLength(1);
    expect(s.relecturas).toHaveLength(1);
    expect(s.filas.size).toBe(1);
  }
);

it('CA-22: conserva error ordinario y error de limpieza en orden', async () => {
  const s = escenario();
  const original = new Error('Error original.');
  const limpieza = new Error('Error de limpieza.');
  s.opciones.errorBaja = limpieza;

  const fallo = await ejecutarFixture('barista', async () => {
    throw original;
  }, { uuid }).catch(error => error);

  expect(fallo).toBeInstanceOf(AggregateError);
  const errores = (fallo as AggregateError).errors;

  expect(errores).toHaveLength(2);
  expect(errores[0]).toBe(original);
  expect(errores[1]).toBe(limpieza);
});

it('CA-22: sanea errores del driver durante alta y limpieza', async () => {
  const s = escenario();

  const errorDriver = Object.assign(
    new Error('SQL y datos sensibles sintéticos'),
    { code: 'XX000', detail: 'secreto-sintetico' }
  );

  s.opciones.errorAlta = errorDriver;
  const caso = casoVacio();

  const fallo = await ejecutarFixture('barista', caso, { uuid })
    .catch(error => error);

  expect(fallo).toBeInstanceOf(AggregateError);
  const errores = (fallo as AggregateError).errors;

  expect(errores[0].message).toBe(
    'Falló la operación de alta del usuario de prueba.'
  );
  expect(errores[1].message).toMatch(/propiedad/i);
  expect(JSON.stringify(errores)).not.toContain('secreto-sintetico');
  expect(caso).not.toHaveBeenCalled();
});

it('CA-22: sanea el error del driver durante la baja', async () => {
  const s = escenario();

  const original = new Error('Error original del caso.');

  s.opciones.errorBaja = Object.assign(
    new Error('Datos sensibles sintéticos'),
    {
      code: 'XX000',
      detail: 'secreto-sintetico',
    }
  );

  const fallo = await ejecutarFixture('barista', async () => {
    throw original;
  }, { uuid }).catch(error => error);

  expect(fallo).toBeInstanceOf(AggregateError);

  const errores = (fallo as AggregateError).errors;

  expect(errores).toHaveLength(2);
  expect(errores[0]).toBe(original);
  expect(errores[1].message).toBe(
    'Falló la operación de limpieza del usuario de prueba.'
  );
  expect(errores[1]).not.toHaveProperty('detail');
  expect(s.filas.size).toBe(1);
});