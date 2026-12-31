import { ejecutarMigracionFuncionalLocal } from './runner-funcional-local';

if (require.main === module) {
  void (async () => {
    if (process.argv.length !== 2 || process.env.NODE_ENV !== 'test' || !process.env.ORIGEN_RESERVA_LOCAL) {
      throw new Error('La selección requiere NODE_ENV=test y una constancia de custodia local.');
    }
    process.exitCode = await ejecutarMigracionFuncionalLocal(process.env) ? 0 : 1;
  })().catch(() => {
    console.error('Falló la admisión, ejecución o cierre de la selección funcional reservada.');
    process.exitCode = 1;
  });
}
