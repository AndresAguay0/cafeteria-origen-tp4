import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { EventEmitter, once } from 'node:events';
import { PassThrough } from 'node:stream';
import { isDeepStrictEqual } from 'node:util';

export const rutaConexionTp4 = '/graphql';
export const operacionConexionTp4 = {
  operationName: 'ProbarConexion',
  query: 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) { comando salida error } }',
};
export const calibracionConexionTp4 = { host: '127.0.0.1' } as const;
export const conexionCa75 = { host: '127.0.0.1; echo INYECCION_DETECTADA' } as const;
export const conexionCa76 = { host: '127.0.0.1 && id' } as const;
const salidaSimulada = 'Respuesta simulada de ping\n';

type Respuesta = { readonly status: number; readonly body: unknown };

// E instala esta función antes de cargar la aplicación. Crear el doble no altera
// el módulo nativo ni instala una precarga en el proceso actual.
export function crearDobleConexionTp4(exigirSeguimiento = false) {
  const llamadas: unknown[][] = [];
  const pendientes = new Set<Promise<void>>();
  const seguimiento = new AsyncLocalStorage<(trabajo: Promise<void>) => void>();
  let cierres = 0;
  let calibrado = false;

  return {
    atenderConRegistro<T>(registrarTrabajo: (trabajo: Promise<void>) => void, atender: () => Promise<T>) {
      return seguimiento.run(registrarTrabajo, atender);
    },

    spawn(...argumentos: unknown[]) {
      llamadas.push(argumentos);
      const registrarTrabajo = seguimiento.getStore();
      assert.ok(registrarTrabajo || !exigirSeguimiento, 'El proceso simulado requiere seguimiento del handler.');
      const stdout = new PassThrough();
      const stderr = new PassThrough();
      const proceso = Object.assign(new EventEmitter(), { stdout, stderr });
      const terminar = Promise.all([once(stdout, 'end'), once(stderr, 'end')]).then(() => {
        cierres++;
        proceso.emit('close', 0, null);
      });
      pendientes.add(terminar);
      void terminar.then(() => pendientes.delete(terminar), () => {});
      queueMicrotask(() => {
        stdout.resume();
        stderr.resume();
        stdout.end(salidaSimulada);
        stderr.end();
      });
      registrarTrabajo?.(terminar);
      return proceso;
    },

    // Entregar las promesas al seguimiento del handler durante su ventana de registro.
    trabajosPendientes() { return [...pendientes]; },

    iniciarCalibracion() {
      assert.equal(pendientes.size, 0, 'Quedó trabajo pendiente del caso anterior.');
      llamadas.length = 0;
      cierres = 0;
      calibrado = false;
    },

    comprobarCalibracionYReiniciar(respuesta: Respuesta) {
      calibrado = false;
      assert.equal(respuesta.status, 200);
      assert.ok(isDeepStrictEqual(respuesta.body, {
        data: { probarConexion: {
          comando: 'ping -c 3 127.0.0.1', salida: salidaSimulada, error: null,
        } },
      }), 'La ruta no devolvió el resultado del proceso simulado.');
      assert.ok(isDeepStrictEqual(llamadas, [['ping', ['-c', '3', '127.0.0.1'], { shell: false }]]),
        'La calibración debe observar exactamente una llamada con los argumentos esperados.');
      assert.ok(cierres === 1 && pendientes.size === 0, 'El proceso simulado de calibración sigue pendiente.');
      llamadas.length = 0;
      cierres = 0;
      calibrado = true;
    },

    comprobarRechazo(criterio: 'CA-75' | 'CA-76', respuesta: Respuesta) {
      assert.ok(calibrado, 'Falta una calibración exitosa disponible para el rechazo.');
      calibrado = false;
      const marcador = criterio === 'CA-75' ? 'INYECCION_DETECTADA' : 'uid=';
      assert.equal(respuesta.status, 200);
      assert.ok(isDeepStrictEqual(respuesta.body, {
        data: null,
        errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
      }),
        'La respuesta no corresponde a la validación del host.');
      assert.ok(!JSON.stringify(respuesta.body).includes(marcador), 'La respuesta contiene el marcador prohibido.');
      assert.ok(llamadas.length === 0 && cierres === 0 && pendientes.size === 0,
        'La entrada inválida alcanzó el mecanismo de ejecución.');
    },
  };
}
