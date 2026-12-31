import { readFileSync } from 'node:fs';
import { strictEqual } from 'node:assert/strict';
import { expect, it, vi } from 'vitest';
import { conCasoDiagnosticoTp4, diagnosticoReservaTp4 } from '../../src/testing/vigencia-http-reservada';
import { archivoMigracionFuncional } from '../adopcion-reserva-migracion-funcional-tp4';
import { conCasoMigracion, observarMigracion, titulosMigracion,
  type ResultadoMigracion } from '../migracion-funcional-recorrido';
import { casosMigracion } from '../migracion-tests-funcionales-tp4.preparacion';
import { entornoMigracion as entorno } from './helpers/migracion-funcional';

const crear = { metodo: 'POST', ruta: '/graphql', tipo: 'application/json', json: {
  query: 'mutation CrearPedido { crearPedido { id } }', variables: { input: {} },
} } as const;
const yo = { ...crear, json: { query: 'query Yo { yo { id } }', variables: {} } };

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

it.each([
  { identificacion: 'con ID acreditable', id: '2' },
  { identificacion: 'sin ID', id: undefined },
])('4.1 CA-5: concilia una respuesta parcial $identificacion', async ({ id }) => {
  const f = entorno({
    async responder({ json: { query } }) {
      if (query.startsWith('query Productos')) {
        return { estado: 200, cuerpo: { data: { productos: [
          { id: '17', nombre: 'Filtrado Taza grande Brasil', precio: 6700 },
        ] } }, setCookie: [] };
      }
      if (!query.startsWith('mutation CrearPedido')) throw new Error('Operación inesperada en CA-5.');
      return { estado: 200, cuerpo: {
        data: { crearPedido: id === undefined ? null : { id } },
        errors: [{ message: 'Respuesta parcial simulada.' }],
      }, setCookie: [] };
    },
  });
  const anterior = f.estadoPedidos();
  const resultado = conCasoMigracion(f.puertos, casosMigracion[titulosMigracion[4]]);
  if (id !== undefined) {
    await expect(resultado).rejects.toThrow('crearPedido: la respuesta contiene errors');
    expect(f.estadoPedidos()).toEqual(anterior);
    expect(f.puertos.retener).not.toHaveBeenCalled();
  } else {
    await expect(resultado).rejects.toMatchObject({ errors: [
      expect.objectContaining({ message: 'crearPedido: la respuesta contiene errors' }),
      expect.objectContaining({ message: 'No se confirmó el pedido propio para limpiar.' }),
    ] });
    const posterior = f.estadoPedidos();
    expect(posterior.pedidos.filter(pedido => pedido.id !== 2)).toEqual(anterior.pedidos);
    expect(posterior.items.filter(item => item.pedido_id !== 2)).toEqual(anterior.items);
    expect(posterior.pedidos).toContainEqual(expect.objectContaining({ id: 2 }));
    expect(posterior.items).toContainEqual(expect.objectContaining({ pedido_id: 2 }));
    expect(f.puertos.retener).toHaveBeenCalledWith('escritura-incierta');
    expect(f.traza.some(sql => sql.startsWith('DELETE'))).toBe(false);
  }
});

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
