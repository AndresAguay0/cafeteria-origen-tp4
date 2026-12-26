import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
import { archivoMigracionFuncional } from '../adopcion-reserva-migracion-funcional-tp4';
import { titulosMigracion } from '../migracion-funcional-recorrido';
import { crearRegistroPersistente } from '../../scripts/testing/registro-persistente';
import { leerConstanciaLocal } from '../../scripts/testing/custodia-postgres-local';
import { crearRegistroDiagnosticoMigracion } from '../../scripts/testing/runner-funcional-local';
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

it('CA-AM-7: el receptor IPC limita el diagnóstico al inventario y a campos saneados', () => {
  const salida = vi.fn();
  const registrar = crearRegistroDiagnosticoMigracion(salida);
  const causa = { criterio: 'CA-1', origen: 'consumidor', etapa: 'peticion', categoria: 'asercion' };
  registrar({ ...causa, criterio: 'CA-31' }, true);
  registrar(causa, false);
  registrar({ ...causa, categoria: 'secreto' }, true);
  registrar({ ...causa, mensaje: 'secreto', stack: 'secreto' }, true);
  registrar({ ...causa, origen: 'participante', etapa: 'drenaje', categoria: 'reserva-perdida' }, true);
  expect(salida.mock.calls).toEqual([
    ['Migración funcional · primera causa · CA-1 · consumidor · peticion · asercion'],
    ['Migración funcional · fallo posterior · CA-1 · participante · drenaje · reserva-perdida'],
  ]);
});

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

it('CA-AM-9: Node registra y observa los siete títulos en serie con puertos simulados', async () => {
  const programa = `
    const assert = require('node:assert/strict');
    const { Module, registerHooks } = require('node:module');
    const { readFileSync } = require('node:fs');
    const ts = require('typescript');
    require.extensions['.ts'] = (modulo, archivo) => {
      const { outputText } = ts.transpileModule(readFileSync(archivo, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      });
      modulo._compile(outputText, archivo);
    };
    registerHooks({ load(url, contexto, siguiente) {
      return url.endsWith('.ts') ? { format: 'commonjs', shortCircuit: true } : siguiente(url, contexto);
    } });
    const { ejecutarRegistroMigracion } = require('./scripts/testing/participante-migracion-funcional.ts');
    const titulos = ${JSON.stringify(titulosMigracion)};
    const ruta = require.resolve('./tests/migracion-tests-funcionales-tp4.preparacion.ts');
    const simulado = new Module(ruta);
    const ejecutados = [];
    simulado.exports = { casosMigracion: Object.fromEntries(titulos.map(titulo => [titulo, async () => {
      assert.equal(titulos[ejecutados.length], titulo);
      ejecutados.push(titulo);
    }])) };
    require.cache[ruta] = simulado;
    const sesiones = new Map();
    const confirmar = async () => 'confirmado';
    const prohibido = () => assert.fail('efecto ajeno al registro aislado');
    let abiertos = 0;
    const puertos = {
      sesiones, vigencia: new AbortController().signal, verificar: async () => {},
      persistencia: { query: prohibido }, limpieza: { connect: prohibido }, retener: prohibido, conUsuario: prohibido,
      abrirHttp: async () => {
        assert.equal(abiertos++, 0);
        return { almacenSesiones: sesiones, cliente: prohibido, cerrarAdmision() {},
          confirmarFinSolicitudes: confirmar, confirmarFinTrabajoAsociado: confirmar, limpiarDependencias: async () => {},
          cerrarListener: async () => { abiertos--; return 'confirmado'; },
        };
      },
    };
    const observados = [];
    ejecutarRegistroMigracion(puertos, resultado => observados.push(resultado)).then(resultado => {
      assert.deepEqual(ejecutados, titulos);
      assert.deepEqual(observados.map(caso => caso.nombre), titulos);
      assert.equal(resultado.length, 7);
      assert.equal(abiertos, 0);
      console.log('7 títulos registrados en serie');
    }).catch(error => { console.error(error, observados); process.exitCode = 1; });
  `;
  const resultado = await promisify(execFile)(process.execPath, ['--eval', programa], {
    timeout: 7500, env: { ...process.env, NODE_ENV: 'test' },
  });
  expect(resultado.stdout.trim()).toBe('7 títulos registrados en serie');
}, 9000);

it('CA-AM-1 y CA-AM-9: la constancia y la entrada independiente fijan el nuevo ámbito sin ampliar pedidos', () => {
  const momento = Date.parse('2026-01-01');
  const constancia = { servicio: 'postgres-testing', instancia: 'instancia-prueba', base: 'origen_test',
    puerto: 15432, ambito: ambitoMigracionFuncional, registro: resolve('registro-prueba'),
    vigenteHasta: '2026-01-02T00:00:00Z', accesoRestringido: true, esquemaPreparado: true };
  expect(() => leerConstanciaLocal(constancia, momento)).toThrow();
  expect(Reflect.apply(leerConstanciaLocal, undefined, [constancia, momento, ambitoMigracionFuncional])).toEqual(constancia);
  expect(() => Reflect.apply(leerConstanciaLocal, undefined,
    [{ ...constancia, ambito: 'pedidos-ca19-ca20' }, momento, ambitoMigracionFuncional])).toThrow();
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
  expect(scripts['test:migracion-funcional-reservada']).toContain('scripts/testing/runner-migracion-funcional.ts');
  for (const [nombre, comando] of Object.entries(scripts)) {
    if (nombre !== 'test:migracion-funcional-reservada') expect(comando).not.toContain('runner-migracion-funcional');
  }
});
