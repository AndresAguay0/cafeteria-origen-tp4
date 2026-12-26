import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import type { AlcanceSeguridad, CasoSeguridad } from '../../scripts/testing/admision-seguridad';
import type { SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
import { ejecutarHijoPiloto } from '../../scripts/testing/control-piloto-docker';
import { archivoFalla30, bloqueFalla30, inventarioFalla30 } from '../../scripts/testing/registro-falla-30';
import { archivoMigracionFuncional, capacidadesMigracionFuncional } from '../adopcion-reserva-migracion-funcional-tp4';

const { leerProceso } = vi.hoisted(() => ({ leerProceso: vi.fn() }));
vi.mock('node:fs/promises', async importar => ({
  ...await importar<typeof import('node:fs/promises')>(),
  readFile: leerProceso,
}));

function diferida() {
  let resolver!: () => void;
  const promesa = new Promise<void>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

it('CA-AM-7: el hijo local envía la causa por IPC antes de invalidar la reserva', async () => {
  const proceso = { pid: 777, inicio: '9876' };
  const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
  const solicitud: SolicitudParticipante = {
    ejecucion: 'ejecucion-simulada', modo: 'test', destino, proceso,
    seleccion: [archivoMigracionFuncional], capacidades: capacidadesMigracionFuncional,
  };
  const ipc = Object.assign(new EventEmitter(), {
    pid: proceso.pid,
    env: { NODE_ENV: 'test', DB_PASSWORD: 'simulada' },
    send: vi.fn((mensaje: { id?: number }, confirmar: (error: Error | null) => void) => {
      queueMicrotask(() => {
        confirmar(null);
        if (mensaje.id !== undefined) ipc.emit('message', { id: mensaje.id, autorizado: true });
      });
    }),
  });
  const causa = { criterio: 'CA-1', origen: 'consumidor', etapa: 'peticion', categoria: 'asercion' } as const;
  const desenlace = ejecutarHijoPiloto(ipc, undefined, false, {
    migracionFuncional: true,
    async identificar() { return proceso; },
    async ejecutar(entrada, canal, _configuracion, instalacion, escuchar, _registrar, diagnosticar) {
      expect((await canal.solicitar(entrada.solicitud)).aceptada).toBe(true);
      expect(await escuchar()).toBe(true);
      diagnosticar(causa);
      instalacion.puertos.retenerBarrera('cierre');
      throw new Error('fallo privado');
    },
  });
  ipc.emit('message', { tipo: 'ejecutar', solicitud, inventario: { destino, ruta: { host: '127.0.0.1', puerto: 55432 } } });
  await expect(desenlace).rejects.toThrow('fallo privado');
  expect(ipc.send.mock.calls.map(([mensaje]) => mensaje)).toEqual([
    { id: 1, proposito: 'acreditar' },
    { id: 2, proposito: 'escuchar' },
    { proposito: 'diagnostico-migracion', causa },
  ]);
});

it('CA-24/CA-25: el hijo IPC ejecuta el recorrido local autorizado de E y confirma el fin después de su cierre', async () => {
  const traza: string[] = [];
  const proceso = { pid: 777, inicio: '9876' };
  const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
  const ruta = { host: 'db-test', puerto: 5432 };
  const seleccionCalificada = {
    cambio: 'adopcion-reserva-seguridad', capacidades: ['sesion-cookies'],
    archivo: 'recorrido-e-simulado', bloque: 'bloque-e-simulado',
    revision: 'revision-simulada', perfil: 'perfil-simulado',
  };
  const planAutorizado = {
    ejecucion: 'ejecucion-simulada', modo: 'test', destino,
    seleccion: [seleccionCalificada.archivo], capacidades: ['leer', 'preparar', 'escuchar'], seleccionCalificada,
  } as const;
  const solicitud: SolicitudParticipante = { ...planAutorizado, proceso };
  const inventarioDocker = { destino, ruta, proyecto: planAutorizado.ejecucion, direccionPostgres: '172.28.0.2' };
  const caso: CasoSeguridad = {
    cambio: seleccionCalificada.cambio, archivo: seleccionCalificada.archivo, bloque: seleccionCalificada.bloque,
    capacidad: 'sesion-cookies', criterio: 'CA-24', tipo: 'caso',
  };
  const alcance: AlcanceSeguridad = { participante: solicitud, inventario: [caso] };

  leerProceso.mockResolvedValue(`777 (node) S ${'0 '.repeat(18)}9876 0`);
  const ipc = Object.assign(new EventEmitter(), {
    pid: proceso.pid,
    // Configuración sintética del hijo. No modifica process.env ni abre un destino.
    env: { NODE_ENV: 'test', DB_NAME: destino.base, DB_PASSWORD: planAutorizado.ejecucion },
    send: vi.fn((mensaje: object, confirmar: (error: Error | null) => void) => {
      expect(mensaje).toMatchObject({ id: expect.any(Number), proposito: expect.any(String) });
      const { id, proposito } = mensaje as { id: number; proposito: string };
      traza.push(`IPC ${proposito}`);
      queueMicrotask(() => {
        confirmar(null);
        ipc.emit('message', { id, autorizado: true });
      });
    }),
  });
  const cierreIniciado = diferida();
  const cierreAcreditado = diferida();
  const ejecutar = vi.fn<NonNullable<Parameters<typeof ejecutarHijoPiloto>[1]>['ejecutar']>(
    async (entrada, canal, inventarioObservado, instalacion) => {
      expect(entrada.solicitud).toEqual(solicitud);
      expect(inventarioObservado).toEqual(inventarioDocker);
      expect(instalacion.contexto).toMatchObject({ destino, ruta, participante: String(proceso.pid) });
      expect(instalacion.puertos.sesion.perdida).toBe(canal.desconexion);
      expect(await canal.solicitar(solicitud)).toEqual({ aceptada: true, participante: solicitud });
      expect(await instalacion.acreditarParticipante({ ...instalacion.contexto, capacidades: ['peticion'] })).toBe(true);
      expect(await canal.solicitarEscuchaPrivada?.(alcance, canal.desconexion)).toEqual({ autorizada: true, alcance });
      traza.push('recorrido E espera evidencia de cierre');
      cierreIniciado.resolver();
      await cierreAcreditado.promesa;
      traza.push('recorrido E acredita el cierre');
      return { codigoSalida: 0, resultados: [{ caso, resultado: 'aprobado' }] };
    },
  );

  const desenlace = ejecutarHijoPiloto(ipc, { planAutorizado, ejecutar }).then(
    () => ({ estado: 'terminó' as const }),
    (error: unknown) => {
      traza.push(error instanceof Error ? error.message : 'error del hijo');
      return { estado: 'rechazó' as const };
    },
  );
  ipc.emit('message', { tipo: 'ejecutar', solicitud, inventario: inventarioDocker });
  try {
    expect(await Promise.race([cierreIniciado.promesa.then(() => 'cierre pendiente'), desenlace]),
      traza.join(' → ') || 'El hijo no despachó el recorrido local de E.').toBe('cierre pendiente');
    expect(traza).toEqual(['IPC acreditar', 'IPC vigencia', 'IPC escuchar', 'recorrido E espera evidencia de cierre']);
  } finally {
    cierreAcreditado.resolver();
    await desenlace;
  }
  expect(await desenlace).toEqual({ estado: 'terminó' });
  expect(leerProceso).toHaveBeenCalledExactlyOnceWith('/proc/777/stat', 'utf8');
  expect(ejecutar).toHaveBeenCalledOnce();
  expect(traza.slice(-2)).toEqual(['recorrido E acredita el cierre', 'IPC completado']);
  expect(ipc.send).toHaveBeenLastCalledWith({
    id: 4, proposito: 'completado', resultados: [{ caso, resultado: 'aprobado' }],
  }, expect.any(Function));
});

it('CA-16/CA-24: el hijo niega un inventario incompleto y avisa la retención al control sin completar', async () => {
  const proceso = { pid: 777, inicio: '9876' };
  const seleccionCalificada = {
    archivo: archivoFalla30, bloque: bloqueFalla30, cambio: 'verificacion-autorizacion-campos',
    capacidades: ['autorizacion'], revision: 'a'.repeat(40), perfil: 'docker-privado',
  };
  const planAutorizado = {
    ejecucion: 'falla-30-aislada', modo: 'test', destino: { instancia: 'privada', base: 'origen_test' },
    seleccion: [archivoFalla30], capacidades: ['leer', 'preparar', 'escuchar'], seleccionCalificada,
  } as const;
  const solicitud = { ...planAutorizado, proceso };
  const inventario = inventarioFalla30(seleccionCalificada);
  if (!inventario) throw new Error('Falta el inventario aprobado.');
  leerProceso.mockResolvedValue(`777 (node) S ${'0 '.repeat(18)}9876 0`);
  const ipc = Object.assign(new EventEmitter(), {
    pid: proceso.pid,
    env: { NODE_ENV: 'test', DB_NAME: 'origen_test', DB_PASSWORD: 'simulada' },
    send: vi.fn((mensaje: { id: number; proposito: string }, confirmar: (error: Error | null) => void) => {
      queueMicrotask(() => {
        confirmar(null);
        if (mensaje.proposito !== 'retener') ipc.emit('message', { id: mensaje.id, autorizado: true });
      });
    }),
  });
  const desenlace = ejecutarHijoPiloto(ipc, {
    planAutorizado,
    async ejecutar(_, canal, __, instalacion) {
      expect((await canal.solicitar(solicitud)).aceptada).toBe(true);
      const incompleto = { participante: solicitud, inventario: inventario.slice(1) };
      expect(await canal.solicitarEscuchaPrivada?.(incompleto, canal.desconexion)).toEqual({ autorizada: false });
      expect(ipc.send).toHaveBeenCalledOnce();
      expect(await canal.solicitarEscuchaPrivada?.({ participante: solicitud, inventario }, canal.desconexion))
        .toMatchObject({ autorizada: true });
      instalacion.puertos.retenerBarrera('propiedad-dudosa');
      expect(canal.desconexion.aborted).toBe(true);
      return { codigoSalida: 0, resultados: inventario.map(caso => ({ caso, resultado: 'aprobado' })) };
    },
  });
  ipc.emit('message', { tipo: 'ejecutar', solicitud, inventario: {
    destino: solicitud.destino, ruta: { host: 'db-test', puerto: 5432 }, proyecto: solicitud.ejecucion,
  } });
  await expect(desenlace).rejects.toThrow('canal del control');
  expect(ipc.send.mock.calls.map(([mensaje]) => mensaje)).toEqual([
    { id: 1, proposito: 'acreditar' },
    { id: 2, proposito: 'escuchar' },
    { id: 3, proposito: 'retener', motivo: 'propiedad-dudosa' },
  ]);
});
