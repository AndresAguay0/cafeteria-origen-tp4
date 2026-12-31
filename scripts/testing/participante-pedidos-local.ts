import { ejecutarHijoPiloto } from './control-piloto-docker';
import { ejecutarParticipantePedidos } from './participante-pedidos';
import { conTransportePostgresLocal } from './transporte-postgres-reservado';
import { identificarProcesoLocal } from './vigilancia-local';
import type { InventarioLocal, PerfilTesting } from '../../src/testing/reserva-exclusiva';

if (require.main === module) {
  void ejecutarHijoPiloto(process, undefined, false, {
    identificar: pid => identificarProcesoLocal(pid, process.env),
    async ejecutar(entrada, canal, configuracion, instalacion, autorizarEscucha) {
      const perfil = configuracion.perfil as Extract<PerfilTesting, { tipo: 'local' }>;
      const inventario = configuracion.inventario as InventarioLocal;
      if (!perfil || perfil.tipo !== 'local') throw new Error('Falta acreditar el perfil del participante local.');
      await conTransportePostgresLocal(perfil, inventario, process.env.DB_PASSWORD ?? '', {
        ...instalacion, contexto: { ...instalacion.contexto, capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'] },
      }, acreditada => ejecutarParticipantePedidos(entrada, canal, acreditada, autorizarEscucha, 'local'));
    },
  }).catch(() => { process.exitCode = 1; }).finally(() => {
    if (process.connected) process.disconnect?.();
  });
}
