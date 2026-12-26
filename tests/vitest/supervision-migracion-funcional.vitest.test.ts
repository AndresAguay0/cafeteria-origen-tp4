import { expect, it, vi } from 'vitest';
import { archivoMigracionFuncional } from '../adopcion-reserva-migracion-funcional-tp4';
import { titulosMigracion } from '../migracion-funcional-recorrido';
import { crearRegistroPersistente } from '../../scripts/testing/registro-persistente';
import { ambitoMigracionFuncional, supervisarMigracionFuncional,
  type PuertosSupervisionMigracion } from '../../scripts/testing/supervisor-migracion-funcional';

function entorno(opciones: { incompleto?: boolean; cierre?: 'listener' | 'pool' | 'proceso' | 'control' } = {}) {
  let documento: string | undefined;
  const traza: string[] = [];
  const perfil = { tipo: 'local', ambito: ambitoMigracionFuncional, servicio: 'postgres-prueba',
    destino: { instancia: 'instancia-prueba', base: 'origen_test' }, ruta: { host: '127.0.0.1', puerto: 15432 } } as const;
  const perdida = new AbortController().signal;
  const proceso = { pid: 21, inicio: 'inicio-prueba' };
  const confirmar = async () => 'confirmado' as const;
  const registro = crearRegistroPersistente({
    async crearExclusiva(_destino, nueva) { documento = nueva; return 'creada'; },
    async leer() { return documento ? { estado: 'presente', documento } : { estado: 'ausente' }; },
    async retirarSiIgual(_destino, esperada) {
      if (esperada !== documento) return 'no-coincide';
      traza.push('retirar'); documento = undefined; return 'retirada';
    },
  }, () => 'revision-prueba');
  const puertos: PuertosSupervisionMigracion = {
    registro,
    inventarioLocal: vi.fn(async () => ({ ...perfil, accesoExternoObservable: false,
      accesoRestringidoVigente: true, esquemaPreparado: true })),
    async conectarControl() {
      return { perdida, identidadBackend: () => ({ pid: 22, inicio: 'control-prueba' }),
        async validarDestino() { return true; }, async verificarBloqueo() {}, async intentarBloqueo() { return true; },
        async sinOtrosBackends() { return true; }, async liberarBloqueo() { traza.push('liberar'); },
        async cerrar() { traza.push('cerrar control'); if (opciones.cierre === 'control') throw new Error('control'); },
      };
    },
    async iniciar() {
      const resultados = titulosMigracion.map(nombre => ({ nombre, aprobado: true }));
      if (opciones.incompleto) resultados.pop();
      return { proceso, backends: [], fin: Promise.resolve(resultados),
        async verificarCustodia() {}, async cerrar() {},
        drenaje: { supervisorPerdido: perdida, reloj: { programar: () => () => {} }, bloquearTrabajo: confirmar,
          async cerrarListeners() { return opciones.cierre === 'listener' ? 'incierto' : 'confirmado'; },
          async cerrarPools() { return opciones.cierre === 'pool' ? 'incierto' : 'confirmado'; },
          cerrarConexiones: confirmar,
          async cerrarHijo() { return opciones.cierre === 'proceso' ? undefined : proceso; },
          async cerrarArbol() { return { raiz: proceso, cobertura: 'completa', cerrados: [proceso], pendientes: [] }; },
        },
      };
    },
  };
  return { puerto: puertos, solicitud: { ejecucion: 'ejecucion-prueba', perfil, ruta: perfil.ruta }, traza, retuvo: () => !!documento };
}

it('CA-AM-9 y CA-AM-10: libera tras los siete resultados y el cierre de control supervisado', async () => {
  const f = entorno();
  expect(await supervisarMigracionFuncional([archivoMigracionFuncional], f.solicitud, f.puerto)).toBe(true);
  expect(f.traza).toEqual(['liberar', 'cerrar control', 'retirar']);
});

it.each([{ incompleto: true }, { cierre: 'listener' }, { cierre: 'pool' }, { cierre: 'proceso' }, { cierre: 'control' }] as const)(
  'CA-AM-10: conserva la marca ante resultados o cierres incompletos %j', async opciones => {
    const f = entorno(opciones);
    expect(await supervisarMigracionFuncional([archivoMigracionFuncional], f.solicitud, f.puerto)).toBe(false);
    expect(f.retuvo()).toBe(true);
    expect(f.traza).not.toContain('retirar');
  },
);

it('CA-AM-1 y CA-AM-9: no concede la selección a la constancia de pedidos', async () => {
  const f = entorno();
  const otraSeleccion = { ...f.solicitud, perfil: { ...f.solicitud.perfil, ambito: 'pedidos-ca19-ca20' } };
  expect(await supervisarMigracionFuncional([archivoMigracionFuncional], otraSeleccion, f.puerto)).toBe(false);
  expect(await supervisarMigracionFuncional(['tests/pedidos.test.ts'], f.solicitud, f.puerto)).toBe(false);
  expect(f.puerto.inventarioLocal).not.toHaveBeenCalled();
});
