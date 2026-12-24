import type { Request, Response } from 'express';
import { setImmediate } from 'node:timers/promises';
import { afterEach, expect, it, vi } from 'vitest';
import type { CasoSeguridad, PuertosAdmisionSeguridad } from '../../scripts/testing/admision-seguridad';
import { arrancarParticipante, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
import { crearSupervisorCierre, type ConfirmacionCierre, type MarcaPersistente } from '../../scripts/testing/cierre-reserva';
import { conCicloHttpSeguridad, vincularHttpCasoSeguridad } from '../../scripts/testing/ciclo-http-seguridad';
import {
  abrirCasoTransporteHttpSeguridad, type IdentidadCasoHttp, type PuertosTransporteHttpSeguridad,
} from '../../scripts/testing/transporte-http-seguridad';
import { crearSesion, sesiones } from '../../src/middleware/sesion';

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

function sesion(id: number, username: string) {
  return crearSesion({ headers: {} } as Request, { cookie() {} } as unknown as Response, {
    id, username, rol: 'barista', nombre: null,
  });
}

afterEach(() => sesiones.clear());

const username = 'fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
const modos = ['usuario-exclusivo', 'sesion-sintetica', 'anonimo'] as const;

it.each(modos)('CA-19/CA-20/CA-23/CA-25: conecta %s a HTTP privado y observa el trabajo del servidor hasta su fin', async modo => {
  const traza: string[] = [];
  const ajena = sesion(3, 'sesion-ajena');
  const copiaAjena = sesiones.get(ajena);
  const propia = modo === 'sesion-sintetica' ? sesion(7, 'sesion-sintetica') : undefined;
  const identidad: IdentidadCasoHttp = modo === 'usuario-exclusivo' ? { tipo: modo, username }
    : propia ? { tipo: 'sesion-sintetica', sid: propia } : { tipo: 'anonimo' };
  const origen = new URL('http://127.0.0.1:15430');
  type Peticion = { readonly operacion: 'lectura' | 'escritura'; readonly sid?: string };
  const finHandler = diferida<void>();
  const finAsociado = diferida<void>();
  const handlerIniciado = diferida<void>();
  const clienteCancela = diferida<'cancelada'>();
  let entradaHttp: ((peticion: Peticion) => Promise<void>) | undefined;
  const clienteSimulado = {
    enviar(peticion: Peticion) {
      if (!entradaHttp) throw new Error('Falta el listener privado.');
      return entradaHttp(peticion);
    },
  };
  const crearCliente = vi.fn(() => clienteSimulado);
  const escuchar = vi.fn<PuertosTransporteHttpSeguridad<Peticion, typeof clienteSimulado>['escuchar']>(
    async (_direccion, atender) => {
      traza.push('escuchar en loopback simulado');
      entradaHttp = atender;
      return { origen, async cerrar() { traza.push('confirmar cierre de listener'); return 'confirmado'; } };
    },
  );
  const limpiar = vi.fn(async () => {
    traza.push('limpiar dependencias');
    if (propia) sesiones.delete(propia);
  });
  const caso = await abrirCasoTransporteHttpSeguridad(identidad, new AbortController().signal, {
    almacenSesiones: sesiones, escuchar, crearCliente,
    async atender(peticion, registrarTrabajo) {
      traza.push('servidor recibe ' + peticion.operacion);
      if (peticion.sid) expect(sesiones.get(peticion.sid)?.usuario.username).toBe('sesion-sintetica');
      if (peticion.operacion === 'lectura') return;
      registrarTrabajo(finAsociado.promesa.then(() => { traza.push('terminar trabajo asociado'); }));
      handlerIniciado.resolver();
      await finHandler.promesa;
      traza.push('terminar handler');
    },
  }, limpiar);

  expect(escuchar, traza.join(' → ') || 'El transporte no abrió el listener privado.').toHaveBeenCalledExactlyOnceWith(
    { host: '127.0.0.1', puerto: 0 }, expect.any(Function),
  );
  if (!caso) throw new Error('Falta el puerto HTTP del caso tras acreditar la escucha.');
  expect(crearCliente).toHaveBeenCalledExactlyOnceWith(origen);
  expect(caso.cliente).toBe(clienteSimulado);
  expect(caso.almacenSesiones).toBe(sesiones);

  await caso.cliente.enviar({ operacion: 'lectura', sid: propia });
  const enServidor = caso.cliente.enviar({ operacion: 'escritura', sid: propia });
  const resultadoServidor = enServidor.then(() => true, () => false);
  const resultadoCliente = Promise.race([resultadoServidor, clienteCancela.promesa]);
  let cierreCaso: Promise<void> | undefined;
  try {
    expect(await Promise.race([handlerIniciado.promesa.then(() => true), resultadoServidor.then(() => false)]))
      .toBe(true);
    clienteCancela.resolver('cancelada');
    expect(await resultadoCliente).toBe('cancelada');
    traza.push('cliente deja de esperar la respuesta');
    cierreCaso = conCicloHttpSeguridad(() => caso, new AbortController().signal, async () => {
      const marcaCaso = modo === 'usuario-exclusivo' ? username : modo;
      const vinculo = vincularHttpCasoSeguridad(marcaCaso, sesiones, { alRevocar() {} });
      if (!vinculo) throw new Error('Falta el vínculo del caso reservado.');
      try { await vinculo.ejecutar(() => vinculo.drenar(true)); }
      finally { vinculo.terminar(); }
    });
    const desenlace = cierreCaso.then(() => 'terminó', () => 'falló');
    expect(await Promise.race([desenlace, setImmediate('pendiente')])).toBe('pendiente');
    expect(limpiar).not.toHaveBeenCalled();
    await expect(caso.cliente.enviar({ operacion: 'lectura', sid: propia })).rejects.toThrow();
    if (propia) expect(sesiones.has(propia)).toBe(true);
    finHandler.resolver();
    expect(await resultadoServidor).toBe(true);
    expect(await Promise.race([desenlace, setImmediate('pendiente')])).toBe('pendiente');
    expect(limpiar).not.toHaveBeenCalled();
    finAsociado.resolver();
    await cierreCaso;

    expect(traza.slice(-3)).toEqual(['terminar handler', 'terminar trabajo asociado', 'limpiar dependencias']);
    if (propia) expect(sesiones.has(propia)).toBe(false);
    expect(sesiones.get(ajena)).toBe(copiaAjena);
    expect(await caso.cerrarListener()).toBe('confirmado');
  } finally {
    finHandler.resolver();
    finAsociado.resolver();
    await Promise.allSettled([resultadoServidor, cierreCaso]);
  }
});

it('CA-20/CA-24: una petición cuyo handler falla deja incierto el trabajo y bloquea la limpieza', async () => {
  let atender: ((peticion: undefined) => Promise<void>) | undefined;
  const limpiar = vi.fn(async () => {});
  const caso = await abrirCasoTransporteHttpSeguridad<undefined, () => Promise<void>>(
    { tipo: 'anonimo' }, new AbortController().signal, {
      almacenSesiones: sesiones,
      async escuchar(_direccion, entrada) {
        atender = entrada;
        return { origen: new URL('http://127.0.0.1:15430'), async cerrar() { return 'confirmado'; } };
      },
      crearCliente: () => () => atender!(undefined),
      async atender() { throw new Error('Se perdió el fin del handler simulado.'); },
    }, limpiar,
  );
  if (!caso) throw new Error('Falta el transporte simulado.');

  await expect(caso.cliente()).rejects.toThrow('Se perdió el fin');
  await expect(conCicloHttpSeguridad(() => caso, new AbortController().signal, async () => {
    const vinculo = vincularHttpCasoSeguridad(username, sesiones, { alRevocar() {} });
    if (!vinculo) throw new Error('Falta el vínculo simulado.');
    try { await vinculo.ejecutar(() => vinculo.drenar(true)); }
    finally { vinculo.terminar(); }
  })).rejects.toThrow('No se pudo confirmar el drenaje');
  expect(limpiar).not.toHaveBeenCalled();
  expect(await caso.cerrarListener()).toBe('confirmado');
});

function prepararAdmision(capacidad: 'imagenes-ruta' | 'sesion-cookies') {
  const imagenes = capacidad === 'imagenes-ruta';
  const seleccion = {
    cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: [capacidad],
    archivo: imagenes ? 'tests/seguridad.test.ts' : 'tests/seguridad-sesion-cookies.test.ts',
    bloque: 'bloque-simulado', revision: 'revision-simulada', perfil: 'perfil-simulado',
  };
  const inventario: CasoSeguridad[] = (imagenes ? ['CA-73', 'CA-74'] : ['CA-1', 'CA-2', 'CA-3']).map(criterio => ({
    archivo: seleccion.archivo, cambio: seleccion.cambio, bloque: seleccion.bloque, capacidad, criterio, tipo: 'caso',
  }));
  const entrada: EntradaParticipante = {
    entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
    solicitud: {
      ejecucion: 'ejecucion-simulada', modo: 'test', destino: { instancia: 'instancia-simulada', base: 'origen_test' },
      proceso: { pid: 101, inicio: 'inicio-simulado' }, capacidades: ['leer', 'preparar', 'escuchar'],
      seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
    },
  };
  const traza: string[] = [];
  const control = new AbortController();
  const modulos = ['suite-simulada'];
  function ejecutar(efectos: Pick<PuertosAdmisionSeguridad, 'acreditarRecursos' | 'confirmarFinCasos'>) {
    return arrancarParticipante(entrada, {
      canal: {
        desconexion: control.signal,
        async solicitar(participante) { traza.push('acreditar participante'); return { aceptada: true, participante }; },
        async solicitarEscuchaPrivada(alcance) { traza.push('autorizar escucha'); return { autorizada: true, alcance }; },
      },
      admisionSeguridad: {
        inventario, modulosAutorizados: modulos,
        async acreditarGrafo(alcance) {
          traza.push('acreditar grafo');
          return { alcance, modulos, actividadNoReservada: [] };
        },
        async escucharPrivado() { traza.push('escuchar en puerto simulado'); },
        ...efectos,
      },
      async instalarGuarda() { traza.push('instalar guarda'); },
      async cargarSuite() {
        traza.push('observar inventario aprobado');
        return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
      },
    });
  }
  return { entrada, inventario, traza, ejecutar };
}

it('CA-23/CA-25: un árbol propio sin acreditar impide escuchar y cargar incluso con el grafo autorizado', async () => {
  const f = prepararAdmision('imagenes-ruta');
  const acreditarRecursos = vi.fn<NonNullable<PuertosAdmisionSeguridad['acreditarRecursos']>>(async () => {
    f.traza.push('precondición de recursos incierta');
    return 'incierto';
  });
  const salida = await f.ejecutar({ acreditarRecursos });

  expect.soft(salida, f.traza.join(' → ')).toEqual({ codigoSalida: 1 });
  expect.soft(acreditarRecursos).toHaveBeenCalledExactlyOnceWith(
    { participante: f.entrada.solicitud, inventario: f.inventario }, expect.any(AbortSignal),
  );
  expect.soft(f.traza).not.toContain('escuchar en puerto simulado');
  expect(f.traza).not.toContain('observar inventario aprobado');
});

it.each(['confirmado', 'incierto'] as const)(
  'CA-24/CA-25: el supervisor decide sobre la marca tras observar el fin de casos (%s)',
  async fin => {
    const f = prepararAdmision('sesion-cookies');
    const { destino, ejecucion, proceso } = f.entrada.solicitud;
    const marca: MarcaPersistente = { destino, ejecucion, revision: 'revision-simulada' };
    let persistida: MarcaPersistente | undefined = marca;
    const cierre = crearSupervisorCierre({
      async leer() { return persistida; },
      async retirarSiCoincide(esperada) {
        expect(esperada).toEqual(marca);
        f.traza.push('retirar marca propia');
        persistida = undefined;
        return true;
      },
    });
    const confirmarFinCasos = vi.fn<NonNullable<PuertosAdmisionSeguridad['confirmarFinCasos']>>(async () => {
      f.traza.push('evidencia de fin de casos: ' + fin);
      return fin;
    });
    const salida = await f.ejecutar({ confirmarFinCasos });
    const control = new AbortController().signal;
    const confirmado = async (): Promise<ConfirmacionCierre> => 'confirmado';
    const resultado = await cierre.drenar({ marca, hijo: proceso, descendientes: [], backends: [] }, 100, {
      supervisorPerdido: control,
      reloj: { programar: () => () => {} },
      async bloquearTrabajo() {
        f.traza.push('observar salida del participante: ' + salida.codigoSalida);
        return salida.codigoSalida === 0 ? 'confirmado' : 'incierto';
      },
      async cerrarHijo() { f.traza.push('comprobar cese del proceso'); return proceso; },
      async cerrarArbol() { return { raiz: proceso, cobertura: 'completa', cerrados: [proceso], pendientes: [] }; },
      cerrarListeners: confirmado,
      cerrarConexiones: confirmado,
      cerrarPools: confirmado,
      async inspeccionarCatalogo() { return { visibilidad: 'completa', actividad: 'ninguna', activos: [] }; },
      sesion: {
        bloqueoPerdido: control,
        async liberarBloqueo() { f.traza.push('liberar bloqueo'); return 'confirmado'; },
        async cerrar() { f.traza.push('cerrar sesión de control'); return 'confirmado'; },
      },
    });

    expect.soft(resultado, f.traza.join(' → ')).toEqual({ estado: fin === 'confirmado' ? 'liberada' : 'retenida' });
    expect.soft(persistida).toBe(fin === 'confirmado' ? undefined : marca);
    expect.soft(confirmarFinCasos).toHaveBeenCalledExactlyOnceWith(
      { participante: f.entrada.solicitud, inventario: f.inventario }, expect.any(AbortSignal),
    );
    if (fin === 'confirmado') {
      expect(f.traza.slice(-4)).toEqual(['comprobar cese del proceso', 'liberar bloqueo', 'cerrar sesión de control', 'retirar marca propia']);
    } else {
      expect(salida).toEqual({ codigoSalida: 1 });
    }
  },
);
