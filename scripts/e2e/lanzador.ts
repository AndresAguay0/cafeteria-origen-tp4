import { z } from 'zod';
import type { Control, Resultado } from './contratos';
import { configuracionValida } from './validacion';

async function disponible(control: Control, listo: Promise<boolean>): Promise<boolean> {
  const plazo = new AbortController();
  const signal = AbortSignal.any([control.signal, plazo.signal]);
  const reloj = setTimeout(() => plazo.abort(), control.plazoMs);

  async function verificar() {
    if (await listo !== true || signal.aborted) return false;
    const respuesta = await control.consultar(control.origen + '/graphql', {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query { yo { __typename } }' }),
    });
    if (!respuesta.ok || respuesta.redirected) return false;
    return z.object({
      data: z.object({ yo: z.null() }),
      errors: z.array(z.unknown()).max(0).optional(),
    }).safeParse(await respuesta.json()).success;
  }

  const cancelado = new Promise<false>(resolve => {
    if (signal.aborted) resolve(false);
    else signal.addEventListener('abort', () => resolve(false), { once: true });
  });
  try {
    return await Promise.race([verificar(), cancelado]);
  } finally {
    clearTimeout(reloj);
    plazo.abort();
  }
}

export async function lanzar(control: Control): Promise<Resultado> {
  const cierres: Array<[string, () => Promise<void>]> = [];
  let etapa = 'configuracion';
  let resultado: Resultado;
  const { signal } = control;
  try {
    if (!configuracionValida(control)) return { salida: 1, etapa };
    signal.throwIfAborted();
    etapa = 'conexion';
    const conexion = await control.conectar();
    cierres.push(['desconectar', () => conexion.cerrar()]);

    etapa = 'validacion';
    signal.throwIfAborted();
    if (await conexion.validar() !== true) throw new Error();

    etapa = 'bloqueo';
    signal.throwIfAborted();
    if (await conexion.bloquear() !== true) throw new Error();
    cierres.push(['liberar', () => conexion.liberar()]);

    etapa = 'servidor';
    signal.throwIfAborted();
    const servidor = await control.iniciar();
    cierres.push(['detener', () => servidor.cerrar()]);
    if (!await disponible(control, servidor.listo)) throw new Error();

    etapa = 'navegador';
    signal.throwIfAborted();
    const navegador = await control.navegador({}, []);
    cierres.push(['cerrar', () => navegador.cerrar()]);

    etapa = 'casos';
    signal.throwIfAborted();
    const salida = await navegador.ejecutar(signal);
    resultado = salida === 0 ? { salida } : { salida: 1, etapa };
  } catch {
    resultado = { salida: 1, etapa };
  }

  // Cada cierre se espera incluso si falló uno anterior.
  for (const [paso, cerrar] of cierres.reverse()) {
    try {
      await cerrar();
    } catch {
      if (resultado.salida === 0) resultado = { salida: 1, etapa: paso };
    }
  }
  return signal.aborted ? { salida: 1, etapa: 'interrupcion' } : resultado;
}
