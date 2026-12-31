import { expect, vi } from 'vitest';
import { vincularHttpCasoSeguridad } from '../../../scripts/testing/ciclo-http-seguridad';
import type { CasoTransporteHttp } from '../../../scripts/testing/transporte-http-seguridad';
import type { Sesion } from '../../../src/tipos';
import type { EnviarMigracion, PuertosCasoMigracion } from '../../migracion-funcional-recorrido';

export function entornoMigracion(opciones: {
  perdidaRespuesta?: boolean;
  cierreIncierto?: boolean;
  sesiones?: Map<string, Sesion>;
  conUsuario?: PuertosCasoMigracion['conUsuario'];
  responder?: EnviarMigracion;
} = {}) {
  const control = new AbortController();
  const sesiones = opciones.sesiones ?? new Map<string, Sesion>();
  const traza: string[] = [];
  const previas = [{ id: 1, mesa: '3', cliente: 'Ana' }];
  let pedidos = [...previas];
  let items = [{ id: 1, pedido_id: 1 }];
  const consulta = vi.fn(async (sql: string, parametros: readonly unknown[] = []) => {
    traza.push(sql);
    if (sql === 'SELECT * FROM pedidos ORDER BY id') return { rows: [...pedidos] };
    if (sql === 'SELECT * FROM pedido_items ORDER BY id') return { rows: [...items] };
    if (sql.endsWith('FOR UPDATE')) return { rows: pedidos.filter(pedido => pedido.id === parametros[0]) };
    if (sql.startsWith('DELETE')) {
      expect(parametros).toEqual([2]);
      pedidos = pedidos.filter(pedido => pedido.id !== 2);
      items = items.filter(item => item.pedido_id !== 2);
      return { rowCount: 1 };
    }
    return { rows: [] };
  });
  const cliente = { query: consulta, release: vi.fn() };
  const enviar = vi.fn<EnviarMigracion>(async peticion => {
    traza.push('POST ' + peticion.ruta);
    if ('input' in peticion.json.variables) {
      pedidos.push({ ...previas[0], id: 2 });
      items.push({ id: 2, pedido_id: 2 });
    }
    if (opciones.perdidaRespuesta) throw new Error('respuesta perdida');
    return opciones.responder?.(peticion) ?? { estado: 200, cuerpo: {}, setCookie: [] };
  });
  const abrirHttp = vi.fn<PuertosCasoMigracion['abrirHttp']>(async () => ({
    cliente: enviar, almacenSesiones: sesiones,
    cerrarAdmision() { traza.push('cerrar admisión'); },
    async confirmarFinSolicitudes() { traza.push('solicitudes drenadas'); return 'confirmado'; },
    async confirmarFinTrabajoAsociado() { traza.push('trabajo drenado'); return 'confirmado'; },
    async limpiarDependencias() {},
    async cerrarListener() { return opciones.cierreIncierto ? 'incierto' : 'confirmado'; },
  } satisfies CasoTransporteHttp<EnviarMigracion>));
  const puertos: PuertosCasoMigracion = {
    sesiones, vigencia: control.signal,
    persistencia: { query: consulta } as unknown as PuertosCasoMigracion['persistencia'],
    limpieza: { connect: async () => cliente } as unknown as PuertosCasoMigracion['limpieza'],
    async verificar() { control.signal.throwIfAborted(); }, retener: vi.fn(), abrirHttp,
    conUsuario: opciones.conUsuario ?? (async (rol, operar) => {
      expect(rol).toBe('admin');
      const vinculo = vincularHttpCasoSeguridad('exclusivo', sesiones, { alRevocar() {} });
      if (!vinculo) throw new Error('fixture sin ciclo HTTP');
      try { await vinculo.ejecutar(() => operar({ id: 9, username: 'exclusivo', password: 'prueba' })); }
      finally {
        await vinculo.drenar(true);
        vinculo.terminar();
        traza.push('baja de fixture');
      }
    }),
  };
  return {
    abrirHttp, consulta, puertos, enviar, traza, control, pedidos: () => pedidos,
    estadoPedidos: () => structuredClone({ pedidos, items }),
  };
}
