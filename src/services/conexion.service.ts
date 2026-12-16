/**
 * Prueba de conexión con el proveedor para GraphQL (design de `administracion`, sección 6).
 */

/** Resultado de ejecutar un comando, con los nombres del tipo `ResultadoPing` del esquema. */
export interface ResultadoPing {
  comando: string;
  salida: string;
  error: string | null;
}

/**
 * PROVISORIA (tarea 1.2): no ejecuta nada. Existe para que el test de CA-25 compile y falle
 * por su aserción. La implementación llega con la tarea 2.5.
 */
export async function ejecutarComando(
  comando: string,
  argumentos: readonly string[],
  tiempoMaximoMs = 10_000
): Promise<ResultadoPing> {
  return { comando: [comando, ...argumentos].join(' '), salida: '', error: null };
}
