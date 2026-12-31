import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { confirmarDrenaje } from '../../scripts/testing/ciclo-http-seguridad';
import { abrirCasoTransporteHttpSeguridad } from '../../scripts/testing/transporte-http-seguridad';

const archivo = 'tests/seguridad-graphql.test.ts';
const bloque = 'Seguridad · Falla 30 en crearPedido';
const raiz = resolve(__dirname, '../..');
const leer = (ruta: string) => readFile(resolve(raiz, ruta), 'utf8');

describe('Integración aislada de falla 30', () => {
  it('CA-15/17: acredita el grafo leído sin cargar la suite y conserva 25 tests históricos', async () => {
    const { acreditarFuentesFalla30 } = await import('../../scripts/testing/grafo-falla-30');
    const evidencia = await acreditarFuentesFalla30(leer, new AbortController().signal);
    expect(evidencia?.modulos).toEqual(expect.arrayContaining([
      archivo, 'tests/falla-30.ts', 'tests/falla-30-recursos.ts', 'tests/usuario-exclusivo.ts',
      'src/app.ts', 'src/db.ts', 'src/graphql/contexto.ts', 'src/graphql/schema.graphql',
    ]));
    expect(evidencia?.modulos).not.toEqual(expect.arrayContaining(['tests/helpers.ts']));
    expect(evidencia?.modulos).not.toContain('tests/entorno-seguridad.ts');
    expect(evidencia?.modulos).not.toContain('tests/introspeccion-hijo.ts');
    expect(evidencia?.historicos).toBe(25);
  });

  it('CA-15/16: deniega una fuente alterada y la pérdida de vigencia durante la lectura', async () => {
    const { acreditarFuentesFalla30 } = await import('../../scripts/testing/grafo-falla-30');
    const signal = new AbortController().signal;
    expect(await acreditarFuentesFalla30(async ruta => (await leer(ruta)) +
      (ruta === archivo ? '\nrequire("./helpers");' : ''), signal)).toBeUndefined();
    const perdida = new AbortController();
    expect(await acreditarFuentesFalla30(async ruta => {
      perdida.abort();
      return leer(ruta);
    }, perdida.signal)).toBeUndefined();
  });

  it('CA-17: contrasta títulos, archivo, padres y roles de los doce resultados', async () => {
    const { casosFalla30, observarFalla30 } = await import('../../scripts/testing/registro-falla-30');
    const eventos = casosFalla30.flatMap((caso, indice) => {
      if (caso.tipo === 'subcaso') return [];
      const evento = { file: resolve(raiz, archivo), name: caso.titulo, nesting: 1 };
      return [
        { ...evento, testNumber: caso.numero, type: 'test:start' as const },
        ...casosFalla30.slice(indice + 1, caso.tipo === 'padre' ? indice + 4 : indice + 1).flatMap(hijo => [
          { ...evento, name: hijo.titulo, nesting: 2, testNumber: hijo.numero, type: 'test:start' as const },
          { ...evento, name: hijo.titulo, nesting: 2, testNumber: hijo.numero, type: 'test:pass' as const },
        ]),
        { ...evento, testNumber: caso.numero, type: 'test:pass' as const },
      ];
    });
    const suite = { file: resolve(raiz, archivo), name: bloque, nesting: 0, testNumber: 1 };
    const observados = [{ ...suite, type: 'test:start' as const }, ...eventos,
      { ...suite, type: 'test:pass' as const, suite: true }];
    expect(observarFalla30(raiz, observados)?.length).toBe(12);
    expect(observarFalla30(raiz, observados.slice(0, -2))).toBeUndefined();
    expect(observarFalla30(raiz, [...observados, observados[1]])).toBeUndefined();
    expect(observarFalla30(raiz, observados.map(evento =>
      evento.name === 'CA-26: MOZO' ? { ...evento, nesting: 1 } : evento))).toBeUndefined();
    expect(observarFalla30(raiz, observados.map(evento =>
      evento.type === 'test:pass' && evento.nesting === 2 ? { ...evento, skip: true } : evento))).toBeUndefined();
  });

  const desenlaces = ['drenaje confirmado', 'revocación'] as const;
  it.each(desenlaces)('CA-20/21: con la respuesta perdida se condiciona la baja a %s', async desenlace => {
    const limpiar = vi.fn(async () => {});
    const perdida = new AbortController();
    let entregar!: () => void;
    let cliente!: () => Promise<void>;
    const trabajo = new Promise<void>(resolver => { entregar = resolver; });
    const caso = await abrirCasoTransporteHttpSeguridad<void, () => Promise<void>>(
      { tipo: 'anonimo' }, perdida.signal, {
        almacenSesiones: new Map(),
        async escuchar(_, atender) {
          cliente = atender;
          return { origen: new URL('http://127.0.0.1:23456'), cerrar: async () => 'confirmado' };
        },
        crearCliente: () => cliente,
        async atender(_, registrar) {
          registrar(trabajo);
          throw new Error('respuesta perdida');
        },
      }, limpiar,
    );
    expect(caso).toBeDefined();
    if (!caso) throw new Error('sin caso');
    await expect(caso.cliente()).rejects.toThrow('respuesta perdida');
    caso.cerrarAdmision();
    const cierre = confirmarDrenaje(perdida.signal, caso.confirmarFinSolicitudes, caso.confirmarFinTrabajoAsociado)
      .then(caso.limpiarDependencias);
    expect(limpiar).not.toHaveBeenCalled();
    await expect(caso.cliente()).rejects.toThrow('cerrada');
    if (desenlace === 'revocación') {
      perdida.abort();
      await expect(cierre).rejects.toThrow('drenaje');
      expect(limpiar).not.toHaveBeenCalled();
    }
    entregar();
    if (desenlace === 'drenaje confirmado') {
      await cierre;
      expect(limpiar).toHaveBeenCalledOnce();
    }
  });

  it('CA-24: conserva el motivo de retención y descarta diagnósticos con datos internos', async () => {
    const { leerRetencionFalla30 } = await import('../../scripts/testing/registro-falla-30');
    expect(leerRetencionFalla30('limpieza-pendiente')).toBe('limpieza-pendiente');
    expect(leerRetencionFalla30('propiedad-dudosa')).toBe('propiedad-dudosa');
    expect(leerRetencionFalla30({ motivo: 'cierre', sql: 'dato interno' })).toBeUndefined();
    expect(leerRetencionFalla30('dato interno')).toBeUndefined();
  });
});
