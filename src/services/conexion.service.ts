import { spawn } from 'child_process';

/**
 * Prueba de conexión con el proveedor para GraphQL (design de `administracion`, sección 6).
 *
 * El ping se ejecuta sin shell y solo contra los hosts de la lista blanca, así que ningún
 * texto del cliente llega a un comando (dec. 43).
 */

/** Hosts a los que se puede hacer ping. El resolver los compara de forma exacta. */
export const SERVIDORES_PERMITIDOS = ['proveedor.origen.com', '127.0.0.1'] as const;

export type ServidorPermitido = (typeof SERVIDORES_PERMITIDOS)[number];

/** Resultado de ejecutar un comando, con los nombres del tipo `ResultadoPing` del esquema. */
export interface ResultadoPing {
  comando: string;
  salida: string;
  /** Motivo de la falla, o `null` si el comando terminó bien. */
  error: string | null;
}

/**
 * Ejecuta un comando sin shell y devuelve su salida. Si supera el tiempo máximo, lo corta.
 *
 * Que el comando falle no es un error: el motivo va en `error` (dec. 8). La promesa se
 * rechaza solo si el proceso no se puede ejecutar, por ejemplo porque el programa no existe.
 *
 * `comando` y `tiempoMaximoMs` son parámetros para poder probar el corte. No tienen que
 * recibir nunca datos del cliente: los resolvers llaman solo a `probarConexion`.
 */
export function ejecutarComando(
  comando: string,
  argumentos: readonly string[],
  tiempoMaximoMs = 10_000
): Promise<ResultadoPing> {
  return new Promise((resolve, reject) => {
    const proceso = spawn(comando, argumentos, { shell: false });
    let salida = '';
    let errores = '';
    let vencido = false;

    const temporizador = setTimeout(() => {
      vencido = true;
      proceso.kill('SIGKILL');
    }, tiempoMaximoMs);

    proceso.stdout.setEncoding('utf8').on('data', (texto: string) => {
      salida += texto;
    });
    proceso.stderr.setEncoding('utf8').on('data', (texto: string) => {
      errores += texto;
    });

    proceso.on('error', (err) => {
      clearTimeout(temporizador);
      reject(err);
    });

    proceso.on('close', (codigo) => {
      clearTimeout(temporizador);
      let error: string | null = null;
      if (vencido) error = 'Se superó el tiempo máximo de la prueba.';
      else if (errores !== '') error = 'No se pudo completar la prueba de conexión.';
      else if (codigo !== 0) error = 'El host no respondió.';
      resolve({ comando: [comando, ...argumentos].join(' '), salida, error });
    });
  });
}

/** Hace ping a un host de la lista blanca, con el tiempo máximo por defecto. */
export function probarConexion(host: ServidorPermitido): Promise<ResultadoPing> {
  return ejecutarComando('ping', ['-c', '3', host]);
}
