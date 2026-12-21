import { z } from 'zod';
import type { Contexto, Entrada, Resultado, Seleccion } from './contratos';
import { configuracionValida } from './validacion';
import { prepararYRecorrer } from './controlador';

export async function disponible(control: { consultar: typeof fetch; plazoMs: number }, origen: string,
  listo: Promise<boolean>, activa: AbortSignal): Promise<boolean> {
  const plazo = new AbortController();
  const signal = AbortSignal.any([activa, plazo.signal]);
  const reloj = setTimeout(() => plazo.abort(), control.plazoMs);

  async function verificar() {
    if (await listo !== true || signal.aborted) return false;
    const respuesta = await control.consultar(origen + '/graphql', {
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

export class FinNoConfirmado extends Error {}

export async function detener(proceso: { cerrar(): Promise<void>; fin?: Promise<void> }) {
  try {
    await proceso.cerrar();
  } finally {
    if (!(proceso.fin instanceof Promise)) throw new Error();
    try { await proceso.fin; } catch { throw new FinNoConfirmado(); }
  }
}

export async function lanzar<T extends Contexto>(control: Entrada<T>): Promise<Resultado> {
  const cierres: Array<[string, () => Promise<void>]> = [];
  const fallos: string[] = [];
  let confirmado = true;
  let etapa = 'configuracion';
  let resultado: Resultado = { salida: 1, etapa };
  let signal = control.signal;
  try {
    const { origen, enviar, casos } = control;
    const token = control.entorno.TEST_RESET_TOKEN;
    if (!configuracionValida(control) || !token || typeof enviar !== 'function' ||
        !Array.isArray(casos) || !casos.length) return resultado;
    const seleccion: readonly Seleccion<T>[] = [...casos];
    for (const caso of seleccion) {
      if (typeof caso?.contexto !== 'function' || typeof caso.recorrer !== 'function') return resultado;
    }

    signal.throwIfAborted();
    etapa = 'conexion';
    const conexion = await control.conectar();
    cierres.push(['desconectar', () => conexion.cerrar()]);
    if (!conexion.perdida) throw new Error();
    signal = AbortSignal.any([signal, conexion.perdida]);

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
    cierres.push(['detener', () => detener(servidor)]);
    if (!servidor.caida || !(servidor.fin instanceof Promise) || servidor.origen !== origen ||
        !(servidor.listo instanceof Promise)) {
      // Resolver el intento de listen pendiente antes de cerrar, sin habilitar la sonda.
      if (servidor.listo instanceof Promise) {
        let reloj: NodeJS.Timeout | undefined;
        try {
          await Promise.race([servidor.listo, new Promise<void>(resolve => {
            reloj = setTimeout(resolve, control.plazoMs);
          })]);
        } finally { clearTimeout(reloj); }
      }
      throw new Error();
    }
    signal = AbortSignal.any([signal, servidor.caida]);
    if (!await disponible(control, origen, servidor.listo, signal) || control.origen !== origen) throw new Error();

    etapa = 'navegador';
    signal.throwIfAborted();
    const navegador = await control.navegador({}, []);
    cierres.push(['cerrar', () => detener(navegador)]);
    if (!(navegador.fin instanceof Promise)) throw new Error();
    if (navegador.caida) signal = AbortSignal.any([signal, navegador.caida]);

    etapa = 'casos';
    for (const caso of seleccion) {
      signal.throwIfAborted();
      if (control.origen !== origen) throw new Error();
      resultado = await prepararYRecorrer<T>({
        origen: caso.origen ?? origen, origenVerificado: origen, token, signal, enviar,
        contexto: () => caso.contexto(signal),
        recorrer: contexto => caso.recorrer(contexto, signal),
      });
      control.registrarResultado?.({ ...resultado });
      if (resultado.salida !== 0) break;
    }
  } catch (error) {
    resultado = { salida: 1, etapa };
    if (error instanceof FinNoConfirmado) {
      confirmado = false;
      fallos.push('cierre sin confirmar (' + etapa + ')');
    }
  }
  for (const [paso, cerrar] of cierres.reverse()) {
    // Desconectar también suelta el bloqueo de sesión. Ante pérdida definitiva
    // del observador, conservar el cliente y su vigilancia para intervención.
    if (!confirmado && (paso === 'liberar' || paso === 'desconectar')) continue;
    try {
      await cerrar();
    } catch (error) {
      if (error instanceof FinNoConfirmado) {
        confirmado = false;
        fallos.push('cierre sin confirmar (' + paso + ')');
      } else {
        fallos.push('fallo de cierre (' + paso + ')');
      }
    }
  }
  if (signal.aborted) fallos.unshift('interrupcion');
  if (!confirmado) {
    resultado.bloqueoOperativo = true;
    fallos.push('bloqueo operativo: no reiniciar hasta verificar el árbol y la sesión');
  }
  if (!fallos.length) return resultado;
  if (resultado.etapa) fallos.unshift(resultado.etapa);
  return { ...resultado, salida: 1, etapa: fallos.join(' + ') };
}
