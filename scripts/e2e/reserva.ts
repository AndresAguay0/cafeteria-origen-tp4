// Solo una revisión del equipo puede autorizar la instancia y sus archivos.
// Ni los argumentos ni el entorno de la aplicación pueden ampliar esta lista.
export const reserva: {
  readonly puerto: number;
  readonly archivos: readonly string[];
} | undefined = undefined;
