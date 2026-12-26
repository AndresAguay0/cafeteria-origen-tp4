import { readFileSync } from 'node:fs';
import { strictEqual } from 'node:assert/strict';
import { expect, it, vi } from 'vitest';
import { conCasoDiagnosticoTp4, diagnosticoReservaTp4 } from '../../src/testing/vigencia-http-reservada';
import { vincularHttpCasoSeguridad } from '../../scripts/testing/ciclo-http-seguridad';
import type { CasoTransporteHttp } from '../../scripts/testing/transporte-http-seguridad';
import type { Sesion } from '../../src/tipos';
import { archivoMigracionFuncional } from '../adopcion-reserva-migracion-funcional-tp4';
import { conCasoMigracion, observarMigracion, titulosMigracion,
  type EnviarMigracion, type PuertosCasoMigracion, type ResultadoMigracion } from '../migracion-funcional-recorrido';

const crear = { metodo: 'POST', ruta: '/graphql', tipo: 'application/json', json: {
  query: 'mutation CrearPedido { crearPedido { id } }', variables: { input: {} },
} } as const;
const yo = { ...crear, json: { query: 'query Yo { yo { id } }', variables: {} } };

function entorno(opciones: { perdidaRespuesta?: boolean; cierreIncierto?: boolean; idPrevio?: boolean } = {}) {
  const control = new AbortController();
  const sesiones = new Map<string, Sesion>();
  const traza: string[] = [];
  const previas = [{ id: 1, mesa: '3', cliente: 'Ana' }];
  let pedidos = [...previas];
  let items = [{ id: 1, pedido_id: 1 }];
  const consulta = vi.fn(async (sql: string, parametros: readonly unknown[] = []) => {
    traza.push(sql);
    if (sql === 'SELECT * FROM pedidos ORDER BY id') return { rows: [...pedidos] };
    if (sql === 'SELECT * FROM pedido_items ORDER BY id') return { rows: [...items] };
    if (sql.endsWith('FOR UPDATE')) return { rows: pedidos.filter(pedido => pedido.id === parametros[0]) };
    if (sql.startsWith('DELETE')) {
      expect(parametros).toEqual([2]);
      pedidos = pedidos.filter(pedido => pedido.id !== 2);
      items = items.filter(item => item.pedido_id !== 2);
      return { rowCount: 1 };
    }
    return { rows: [] };
  });
  const cliente = { query: consulta, release: vi.fn() };
  const enviar = vi.fn<EnviarMigracion>(async peticion => {
    traza.push('POST ' + peticion.ruta);
    if ('input' in peticion.json.variables) {
      pedidos.push({ ...previas[0], id: 2 });
      items.push({ id: 2, pedido_id: 2 });
      if (opciones.perdidaRespuesta) throw new Error('respuesta perdida');
      return { estado: 200, cuerpo: {}, setCookie: [] };
    }
    if (opciones.perdidaRespuesta) throw new Error('respuesta perdida');
    return { estado: 200, cuerpo: {}, setCookie: [] };
  });
  const abrirHttp = vi.fn<PuertosCasoMigracion['abrirHttp']>(async () => ({
    cliente: enviar, almacenSesiones: sesiones,
    cerrarAdmision() { traza.push('cerrar admisión'); },
    async confirmarFinSolicitudes() { traza.push('solicitudes drenadas'); return 'confirmado'; },
    async confirmarFinTrabajoAsociado() { traza.push('trabajo drenado'); return 'confirmado'; },
    async limpiarDependencias() {},
    async cerrarListener() { return opciones.cierreIncierto ? 'incierto' : 'confirmado'; },
  } satisfies CasoTransporteHttp<EnviarMigracion>));
  const puertos: PuertosCasoMigracion = {
    sesiones, vigencia: control.signal,
    persistencia: { query: consulta } as unknown as PuertosCasoMigracion['persistencia'],
    limpieza: { connect: async () => cliente } as unknown as PuertosCasoMigracion['limpieza'],
    async verificar() { control.signal.throwIfAborted(); }, retener: vi.fn(), abrirHttp,
    async conUsuario(rol, operar) {
      expect(rol).toBe('admin');
      const vinculo = vincularHttpCasoSeguridad('exclusivo', sesiones, { alRevocar() {} });
      if (!vinculo) throw new Error('fixture sin ciclo HTTP');
      try { await vinculo.ejecutar(() => operar({ id: 9, username: 'exclusivo', password: 'prueba' })); }
      finally {
        await vinculo.drenar(true);
        vinculo.terminar();
        traza.push('baja de fixture');
      }
    },
  };
  return { abrirHttp, consulta, puertos, enviar, traza, control, pedidos: () => pedidos };
}

it('CA-AM-3 y CA-AM-4: enlaza la fixture al almacén efectivo y drena antes de su baja al perder la respuesta', async () => {
  const f = entorno({ perdidaRespuesta: true });
  await expect(conCasoMigracion(f.puertos, ctx => ctx.conUsuario('ADMIN', () => ctx.nuevoAgente()(yo).then(() => {}))))
    .rejects.toThrow('respuesta perdida');
  expect(f.traza.indexOf('POST /graphql')).toBeLessThan(f.traza.indexOf('trabajo drenado'));
  expect(f.traza.indexOf('trabajo drenado')).toBeLessThan(f.traza.indexOf('baja de fixture'));
});

it('CA-AM-5: envía solo POST GraphQL y cada agente usa su cookie explícita', async () => {
  const f = entorno();
  await conCasoMigracion(f.puertos, async ctx => {
    const primero = ctx.nuevoAgente();
    const segundo = ctx.nuevoAgente();
    await primero({ ...yo, cookie: 'sid=propia' });
    await segundo(yo);
    await expect(segundo({ ...yo, ruta: '/api/pedidos' as '/graphql' })).rejects.toThrow();
  });
  expect(f.enviar.mock.calls).toEqual([[{ ...yo, cookie: 'sid=propia' }], [yo]]);
});

it('CA-AM-6: acredita el ID y restaura pedidos e ítems tras fallar una aserción', async () => {
  const f = entorno();
  await expect(conCasoMigracion(f.puertos, async ctx => {
    await ctx.nuevoAgente()(crear);
    await ctx.registrarIdDevuelto('2');
    try { throw new Error('aserción'); } finally { await ctx.finalizarIntentoDePedido('2'); }
  })).rejects.toThrow('aserción');
  expect(f.traza.indexOf('SELECT * FROM pedidos ORDER BY id')).toBeLessThan(f.traza.indexOf('POST /graphql'));
  expect(f.traza).toContain('COMMIT');
  expect(f.pedidos().map(pedido => pedido.id)).toEqual([1]);
});

it.each(['sin ID', 'ID previo', 'escritura incierta', 'reserva perdida'])('CA-AM-7: retiene ante %s sin borrar pedidos', async problema => {
  const f = entorno({ perdidaRespuesta: problema === 'escritura incierta' });
  const errores: unknown[] = [];
  await expect(conCasoMigracion(f.puertos, async ctx => {
    try {
      await ctx.nuevoAgente()(crear);
      if (problema === 'ID previo') await ctx.registrarIdDevuelto('1');
      if (problema === 'reserva perdida') {
        await ctx.registrarIdDevuelto('2');
        f.control.abort();
      }
    } catch (error) { errores.push(error); }
    try { await ctx.finalizarIntentoDePedido(problema === 'reserva perdida' ? '2' : undefined); }
    catch (error) { errores.push(error); }
    throw new AggregateError(errores);
  })).rejects.toBeInstanceOf(AggregateError);
  expect(errores).not.toHaveLength(0);
  if (problema === 'escritura incierta') expect(errores).toHaveLength(2);
  expect(f.puertos.retener).toHaveBeenCalled();
  expect(f.traza.some(sql => sql.startsWith('DELETE'))).toBe(false);
});

const exitos = titulosMigracion.map(nombre => ({ nombre, aprobado: true }));

it('CA-AM-7: conserva por separado la causa del caso y el cierre posterior', async () => {
  const f = entorno({ cierreIncierto: true });
  const reportar = vi.fn();
  const criterio = 'CA-1';
  await expect(diagnosticoReservaTp4.run({ reportar, fallos: [], retencion: { emitida: false } }, () =>
    conCasoDiagnosticoTp4(criterio, () => conCasoMigracion(f.puertos, async () => {
      strictEqual('dato privado', 'valor esperado');
    })),
  )).rejects.toBeInstanceOf(AggregateError);
  expect(reportar.mock.calls).toEqual([
    [{ criterio, origen: 'consumidor', etapa: 'peticion', categoria: 'asercion' }],
    [{ criterio, origen: 'participante', etapa: 'cierre', categoria: 'no-confirmado' }],
  ]);
  expect(f.puertos.retener).toHaveBeenCalledWith('cierre');
});
async function* eventos(resultados: readonly ResultadoMigracion[]) { yield* resultados; }

it('CA-AM-8 y CA-AM-9: exige exactamente los siete títulos en orden y excluye el archivo de los inventarios generales', async () => {
  await expect(observarMigracion(eventos(exitos))).resolves.toEqual(exitos);
  for (const casos of [exitos.slice(1), [...exitos, exitos[0]], [{ ...exitos[0], omitido: true }, ...exitos.slice(1)],
    [...exitos.slice(0, 6), { nombre: 'otro', aprobado: true }], [...exitos].reverse()]) {
    await expect(observarMigracion(eventos(casos))).rejects.toThrow();
  }
  expect(archivoMigracionFuncional).toMatch(/^tests\/reservados\/[^/]+\.test\.ts$/);
  expect(readFileSync('scripts/testing/inventario-funcional-aprobado.json', 'utf8')).not.toContain(archivoMigracionFuncional);
  expect(readFileSync('vitest.config.ts', 'utf8')).toContain('tests/vitest/');
});

it('CA-AM-10: un listener sin cierre confirmado impide completar y retiene la barrera', async () => {
  const f = entorno({ cierreIncierto: true });
  await expect(conCasoMigracion(f.puertos, async ctx => { await ctx.nuevoAgente()(yo); })).rejects.toThrow();
  expect(f.puertos.retener).toHaveBeenCalledWith('cierre');
});
