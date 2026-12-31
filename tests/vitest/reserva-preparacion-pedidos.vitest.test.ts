import { expect, it, vi } from 'vitest';
import { acreditarParticipante, type SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
import { ejecutarParticipantePedidos } from '../../scripts/testing/participante-pedidos';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';

const puertosPrueba = vi.hoisted(() => ({ crear: vi.fn(), instalar: vi.fn() }));
vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({
  crearPoolReservado: puertosPrueba.crear,
  instalarProveedorReservado: puertosPrueba.instalar,
}));

function preparar() {
  const control = new AbortController();
  const solicitud = {
    ejecucion: 'pedidos-reservados', modo: 'test', proceso: { pid: 19, inicio: '20' },
    destino: { instancia: 'piloto', base: 'origen_test' },
    seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'],
  } as const satisfies SolicitudParticipante;
  const entrada = { solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } };
  const canal = {
    etiqueta: 'canal-propio',
    desconexion: control.signal,
    async solicitar(presentada: SolicitudParticipante) {
      return acreditarParticipante({
        marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
      }, canal, presentada, { estado: () => 'activo', registrar() {} });
    },
  };
  const instalacion: Omit<InstalacionProveedorReservado, 'proposito'> = {
    contexto: {
      ejecucion: solicitud.ejecucion, participante: '19', destino: solicitud.destino,
      ruta: { host: 'db-test', puerto: 5432 }, usuario: 'origen_test_app',
      capacidades: ['peticion', 'preparacion', 'persistencia', 'limpieza'],
    },
    acreditarParticipante: async () => !control.signal.aborted,
    puertos: {
      sesion: { perdida: control.signal, invalidar: () => control.abort(), comprobar: async () => 'vigente' },
      diagnosticar() {}, retenerBarrera() { control.abort(); },
    },
    async adquirir() { throw new Error('La regresión no abre conexiones.'); },
  };
  const alta = vi.fn(async () => ({ rowCount: 1, rows: [{ id: 42 }] }));
  const baja = vi.fn(async () => ({ rowCount: 1, rows: [{ id: 42 }] }));
  const end = vi.fn(async () => undefined);
  puertosPrueba.crear.mockImplementation(({ proposito }) => ({
    query: proposito === 'preparacion' ? alta : baja, end,
  }));
  return { entrada, canal, instalacion, control, alta, baja, end };
}

it('CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar', async () => {
  const f = preparar();
  const autorizarEscucha = vi.fn(async () => false);
  await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha))
    .rejects.toThrow(/ejecución reservada/);
  expect(f.alta).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^INSERT INTO public\.productos/),
    ['Muffin de chocolate', 'pasteleria', true, 2500]);
  expect(f.alta).toHaveBeenCalledBefore(autorizarEscucha);
  expect(f.baja).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('WHERE id = $1 AND nombre = $2'),
    [42, 'Muffin de chocolate', 'pasteleria', true, 2500]);
  expect(f.end).toHaveBeenCalledTimes(3);
});

it('CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado', async () => {
  const f = preparar();
  f.alta.mockImplementationOnce(async () => {
    f.control.abort();
    return { rowCount: 1, rows: [{ id: 42 }] };
  });
  const autorizarEscucha = vi.fn();
  await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha)).rejects.toThrow();
  expect(autorizarEscucha).not.toHaveBeenCalled();
  expect(f.baja).not.toHaveBeenCalled();
  expect(f.end).toHaveBeenCalledTimes(3);
});

it('CA-AD-2: el perfil local conserva el Muffin preexistente de la delegación histórica', async () => {
  const f = preparar();
  f.alta.mockResolvedValueOnce({ rowCount: 0, rows: [] });
  const autorizarEscucha = vi.fn(async () => false);
  await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha, 'local'))
    .rejects.toThrow(/ejecución reservada/);
  expect(f.alta).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('WHERE nombre = $1'),
    ['Muffin de chocolate', 'pasteleria', true, 2500]);
  expect(autorizarEscucha).toHaveBeenCalledOnce();
  expect(f.baja).not.toHaveBeenCalled();
  expect(f.end).toHaveBeenCalledTimes(3);
});
