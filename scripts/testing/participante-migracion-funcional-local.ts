import { ambitoMigracionFuncional, propositosMigracionFuncional } from '../../tests/adopcion-reserva-migracion-funcional-tp4';
import type { InventarioLocal, PerfilTesting } from '../../src/testing/reserva-exclusiva';
import { ejecutarHijoPiloto } from './control-piloto-docker';
import { ejecutarParticipanteMigracionFuncional } from './participante-migracion-funcional';
import { conTransportePostgresLocal } from './transporte-postgres-reservado';
import { identificarProcesoLocal } from './vigilancia-local';

if (require.main === module) {
  void ejecutarHijoPiloto(process, undefined, false, {
    migracionFuncional: true,
    identificar: pid => identificarProcesoLocal(pid, process.env),
    async ejecutar(entrada, canal, configuracion, instalacion, autorizarEscucha, registrar) {
      const perfil = configuracion.perfil as Extract<PerfilTesting, { tipo: 'local' }>;
      const inventario = configuracion.inventario as InventarioLocal;
      if (perfil?.tipo !== 'local' || perfil.ambito !== ambitoMigracionFuncional || inventario.ambito !== ambitoMigracionFuncional) {
        throw new Error('Falta acreditar el ámbito local de la migración funcional.');
      }
      await conTransportePostgresLocal(perfil, inventario, process.env.DB_PASSWORD ?? '', {
        ...instalacion, contexto: { ...instalacion.contexto, capacidades: propositosMigracionFuncional },
      }, acreditada => ejecutarParticipanteMigracionFuncional(entrada, canal, acreditada, autorizarEscucha, registrar));
    },
  }).catch(() => { process.exitCode = 1; }).finally(() => {
    if (process.connected) process.disconnect?.();
  });
}
