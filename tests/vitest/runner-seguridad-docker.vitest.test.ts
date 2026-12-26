import { expect, it, vi } from 'vitest';
import { inventarioSeguridadDocker } from '../../scripts/testing/admision-seguridad';
import type { SeleccionCalificada } from '../../scripts/testing/bootstrap-reserva';
import {
  opcionFalla30Bateria, opcionHistoricoSeguridad, opcionTp4,
} from '../../scripts/testing/entrada-piloto-docker';
import { ejecutarBateriaSeguridadDocker } from '../../scripts/testing/runner-seguridad-docker';
import { entradaHistoricaSeguridad, seleccionesReservadas } from '../../scripts/testing/runner-seguridad';
import type { ResultadoPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';

const dobles = vi.hoisted(() => ({
  leer: vi.fn(),
  ejecutar: vi.fn(),
}));
vi.mock('../../scripts/testing/entrada-piloto-docker', () => ({
  abrirDocumentoCustodiaPiloto: async (ruta: string) => ({ leerAutoridad: () => dobles.leer(ruta) }),
  ejecutarDesdeWsl: dobles.ejecutar,
  opcionFalla30Bateria: '--seguridad-falla-30',
  opcionHistoricoSeguridad: '--seguridad-historico',
  opcionTp4: '--seguridad-tp4',
}));

const directorio = '/custodia/seguridad';
const registro = '/custodia/registro';
const entorno = { ORIGEN_RESERVA_SEGURIDAD_DOCKER: directorio, ORIGEN_REGISTRO_RESERVA_DOCKER: registro };
const revision = 'f'.repeat(40);
const perfil = 'docker-privado';
const constancia = {
  contexto: 'simulado', daemonId: 'daemon-simulado', endpoint: 'unix:///run/docker-simulado.sock',
  uidSocket: 1000, gidSocket: 1000, referencia: 'acuerdo-simulado', custodios: ['E'],
  alcance: 'custodia-daemon-y-credenciales', vigenteHasta: '2099-01-01',
};

it.each(['completo', 'revalidación rechazada', 'reserva retenida', 'constancia ajena'])(
  'CA-1/CA-2/CA-4: composición Docker con complemento histórico y resultado %s',
  async escenario => {
    const traza: string[] = [];
    const documentos = new Map<string, typeof constancia & { seleccion: SeleccionCalificada }>(
      seleccionesReservadas.map(({ capacidad, ...seleccion }) => [
      `${directorio}/${capacidad}.json`,
      { ...constancia, seleccion: { ...seleccion, capacidades: [capacidad], revision, perfil } },
      ]));
    documentos.set(`${directorio}/historico.json`, {
      ...constancia, seleccion: { cambio: 'integracion-runners-reserva', archivo: entradaHistoricaSeguridad,
        bloque: 'complemento histórico de seguridad', capacidades: ['historico'], revision, perfil },
    });
    if (escenario === 'constancia ajena') {
      const cookies = documentos.get(`${directorio}/sesion-cookies.json`)!;
      documentos.set(`${directorio}/sesion-cookies.json`, { ...cookies, daemonId: 'ajeno' });
    }

    dobles.leer.mockImplementation(async ruta => JSON.stringify(documentos.get(ruta)));
    dobles.ejecutar.mockImplementation(async (
      ruta: string, registroRecibido: string, opcion: string, acreditar?: (revalidar: () => Promise<boolean>) => Promise<boolean>,
      documento?: string,
    ): Promise<ResultadoPilotoDocker> => {
      expect(registroRecibido).toBe(registro);
      expect(documento).toBe(JSON.stringify(documentos.get(ruta)));
      if (opcion === opcionHistoricoSeguridad) {
        traza.push('preflight histórico');
        const autorizado = await acreditar?.(async () => {
          traza.push('revalidación histórica');
          return escenario !== 'revalidación rechazada';
        });
        traza.push(autorizado ? 'ejecución histórica' : 'histórico cerrado sin ejecución');
        return autorizado ? { admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } }
          : { admitida: false };
      }
      const seleccion = documentos.get(ruta)!.seleccion;
      const [capacidad] = seleccion.capacidades;
      expect(opcion).toBe(capacidad === 'autorizacion' ? opcionFalla30Bateria : opcionTp4);
      traza.push(capacidad);
      return {
        admitida: true, cierre: { estado: escenario === 'reserva retenida' ? 'retenida' : 'liberada' },
        bootstrap: { codigoSalida: 0, resultados: inventarioSeguridadDocker(seleccion)?.map(caso => ({ caso, resultado: 'aprobado' })) },
      };
    });

    expect(await ejecutarBateriaSeguridadDocker(entorno)).toBe(escenario === 'completo');
    const capacidades = seleccionesReservadas.map(({ capacidad }) => capacidad);
    if (escenario === 'constancia ajena') expect(traza).toEqual([]);
    else if (escenario === 'reserva retenida') expect(traza).toEqual([
      'preflight histórico', capacidades[0], 'histórico cerrado sin ejecución',
    ]);
    else expect(traza).toEqual([
      'preflight histórico', ...capacidades, 'revalidación histórica',
      escenario === 'completo' ? 'ejecución histórica' : 'histórico cerrado sin ejecución',
    ]);
  },
);
