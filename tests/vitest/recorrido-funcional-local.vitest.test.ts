import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { acreditarHostLocal, leerConstanciaLocal } from '../../scripts/testing/custodia-postgres-local';
import { crearRegistroPersistente, type AlmacenMarcas } from '../../scripts/testing/registro-persistente';
import { ejecutarBateriaFuncionalLocal } from '../../scripts/testing/runner-funcional-local';

const ahora = Date.parse('2026-01-01T00:00:00Z');
const constancia = leerConstanciaLocal({
  servicio: 'postgres-testing', instancia: 'instancia-simulada', base: 'origen_test', puerto: 15432,
  ambito: 'pedidos-ca19-ca20', registro: join(process.cwd(), 'registro-doble'),
  vigenteHasta: '2026-01-02T00:00:00Z', accesoRestringido: true, esquemaPreparado: true,
}, ahora);
const observacion = { servicio: constancia.servicio, instancia: constancia.instancia,
  pid: 42, inicio: 'inicio-simulado', custodiaPrivada: true, listeners: [{ direccion: '127.0.0.1', puerto: constancia.puerto }],
};
const { perfil, inventario } = acreditarHostLocal(constancia, observacion, ahora);
const archivos = JSON.parse(readFileSync('scripts/testing/inventario-funcional-aprobado.json', 'utf8')) as string[];

function dobles(opciones: { incompleto?: boolean; casosFallan?: boolean; cierreIncierto?: boolean; historicoFalla?: boolean } = {}) {
  const traza: string[] = [];
  const perdida = new AbortController().signal;
  const confirmar = async () => 'confirmado' as const;
  const hijo = { pid: 41, inicio: 'inicio-simulado' };
  let documento: string | undefined;
  const almacen: AlmacenMarcas = {
    async crearExclusiva(_clave, marca) {
      if (documento) return 'ocupada';
      documento = marca;
      traza.push('marca');
      return 'creada';
    },
    async leer() { return documento ? { estado: 'presente', documento } : { estado: 'ausente' }; },
    async retirarSiIgual(_clave, esperado) {
      if (esperado !== documento) return 'no-coincide';
      documento = undefined;
      traza.push('retirar');
      return 'retirada';
    },
  };
  const registro = crearRegistroPersistente(almacen, () => 'revision-prueba');
  const historico = vi.fn(async (_argumentos: string[]) => { traza.push('histórico'); return !opciones.historicoFalla; });
  const diagnosticar = vi.fn();
  const resultado = ejecutarBateriaFuncionalLocal(archivos, { perfil, ruta: perfil.ruta, ejecucion: 'ejecucion-prueba' }, {
    registro, diagnosticar, historico,
    async inventarioLocal() {
      traza.push('inventario');
      return opciones.incompleto ? { ...inventario, accesoRestringidoVigente: false } : inventario;
    },
    async conectarControl() {
      traza.push('conectar');
      return {
        perdida, identidadBackend: () => ({ pid: 100, inicio: 'inicio-backend' }),
        async validarDestino() { return true; },
        async verificarBloqueo() {},
        async intentarBloqueo() { traza.push('bloquear'); return true; },
        async sinOtrosBackends() { traza.push('catálogo'); return true; },
        async liberarBloqueo() { traza.push('liberar'); },
        async cerrar() { traza.push('cerrar control'); },
      };
    },
    async iniciarPedidos() {
      traza.push('CA-19', 'CA-20', 'sin mesa', 'sin cliente');
      return { proceso: hijo, fin: Promise.resolve(!opciones.casosFallan), backends: [], async cerrar() {},
        drenaje: { supervisorPerdido: perdida, reloj: { programar: () => () => undefined },
          bloquearTrabajo: confirmar, cerrarListeners: confirmar, cerrarPools: confirmar, cerrarConexiones: confirmar,
          async cerrarHijo() { return hijo; },
          async cerrarArbol() { return { raiz: hijo, cobertura: opciones.cierreIncierto ? 'incompleta' : 'completa', cerrados: [hijo], pendientes: [] }; },
        },
      };
    },
  });
  return { resultado, historico, diagnosticar, traza, registro };
}

it('CA-1 y CA-3: la admisión reserva los casos de pedidos y delega el inventario una sola vez tras el cierre', async () => {
  const { resultado, historico, traza } = dobles();
  expect(await resultado).toBe(true);
  expect(historico).toHaveBeenCalledExactlyOnceWith([
    '--import', 'tsx', '--test', '--test-concurrency=1', '--test-skip-pattern=^Pedidos reservados$', ...archivos,
  ]);
  expect(traza).toEqual(['inventario', 'marca', 'conectar', 'bloquear', 'catálogo',
    'CA-19', 'CA-20', 'sin mesa', 'sin cliente', 'catálogo', 'liberar', 'cerrar control', 'retirar', 'histórico']);
});

it('CA-2: rechaza evidencia incompleta antes de crear una marca o conectar', async () => {
  const { resultado, historico, traza } = dobles({ incompleto: true });
  expect(await resultado).toBe(false);
  expect(traza).toEqual(['inventario']);
  expect(historico).not.toHaveBeenCalled();
});

it.each([{ casosFallan: true }, { cierreIncierto: true }])('CA-4: conserva la marca y bloquea la delegación ante %j', async opciones => {
  const { resultado, registro, historico, traza, diagnosticar } = dobles(opciones);
  expect(await resultado).toBe(false);
  expect(await registro.leer(perfil.destino)).toMatchObject({ ejecucion: 'ejecucion-prueba' });
  expect(historico).not.toHaveBeenCalled();
  expect(traza).not.toContain('retirar');
  expect(diagnosticar).toHaveBeenCalled();
});

it('CA-4: un fallo histórico posterior al cierre hace fallar la batería', async () => {
  const { resultado, historico } = dobles({ historicoFalla: true });
  expect(await resultado).toBe(false);
  expect(historico).toHaveBeenCalledOnce();
});

it('CA-2: una constancia vencida, un puerto distinto o una escucha pública no acreditan el host', () => {
  expect(() => leerConstanciaLocal(constancia, Date.parse(constancia.vigenteHasta))).toThrow('vencida');
  expect(() => acreditarHostLocal(constancia, { ...observacion, listeners: [{ direccion: '127.0.0.1', puerto: 5432 }] }, ahora)).toThrow();
  expect(() => acreditarHostLocal(constancia, { ...observacion, listeners: [...observacion.listeners,
    { direccion: '0.0.0.0', puerto: constancia.puerto }] }, ahora)).toThrow();
  expect(() => acreditarHostLocal(constancia, { ...observacion, custodiaPrivada: false }, ahora)).toThrow();
});

it('CA-1: Node ejecuta el grupo histórico sin evaluar el hook del grupo reservado', async () => {
  const { resultado, historico } = dobles();
  expect(await resultado).toBe(true);
  const patron = historico.mock.calls[0][0].find(argumento => argumento.startsWith('--test-skip-pattern='));
  if (!patron) throw new Error('Falta el selector de los casos históricos.');
  const salida = spawnSync(process.execPath, [patron], { encoding: 'utf8', timeout: 8000, input: `
    const { before, describe, test } = require('node:test');
    describe('Pedidos', () => {
      before(() => console.log('HOOK_HISTORICO'));
      for (let i = 1; i <= 5; i++) test('caso histórico ' + i, () => {});
    });
    describe('Pedidos reservados', () => {
      before(() => { throw new Error('El hook reservado no debe evaluarse'); });
      test('CA-19', () => {});
      test('CA-20', () => {});
    });
  ` });
  expect(salida.error).toBeUndefined();
  expect(salida.status, salida.stdout + salida.stderr).toBe(0);
  expect(salida.stdout).toContain('HOOK_HISTORICO');
  expect(salida.stdout).toMatch(/^# pass 5$/m);
  expect(salida.stdout).not.toContain('CA-19');
  expect(salida.stdout).not.toContain('CA-20');
});
