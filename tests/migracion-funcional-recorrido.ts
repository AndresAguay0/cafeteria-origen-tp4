import type { Pool } from 'pg';
import type { Rol as RolGraphQL } from '../src/graphql/generated/types';
import type { Rol, Sesion } from '../src/tipos';
import type { CasoTransporteHttp, IdentidadCasoHttp } from '../scripts/testing/transporte-http-seguridad';
import { conCicloHttpSeguridad, confirmarDrenaje } from '../scripts/testing/ciclo-http-seguridad';
import { altaPropia, leerEstadoPedidos, limpiarPedidoPropio } from './limpieza-transaccional-pedidos';

export const titulosMigracion = [
  'CA-1: login ADMIN exclusivo y consulta yo con su sid',
  'CA-2: logout MOZO vence la sid e invalida la sesión original',
  'CA-3: catálogo público con siete nombres únicos y seis precios de referencia',
  'CA-4: pedido mixto de Ana en mesa 3, con cliente visible al MOZO',
  'CA-5: pedido de Beto en mesa 1 con tres filtrados a 6700 y total 20100',
  'CA-6: BARISTA consulta el pedido de Caro y el nombre permanece privado',
  'CA-7: facturación ADMIN aumenta 10040 y un pedido, y recupera la base al retirarlo',
] as const;

type Peticion = { metodo: 'POST'; ruta: '/graphql'; tipo: 'application/json'; json: { query: string; variables: object }; cookie?: string };
type Respuesta = { estado: number; cuerpo: unknown; setCookie: readonly string[] };
export type EnviarMigracion = (peticion: Peticion) => Promise<Respuesta>;
type Usuario = { id: number; username: string; password: string };
export interface PuertosCasoMigracion {
  readonly sesiones: ReadonlyMap<string, Sesion>;
  readonly vigencia: AbortSignal;
  readonly persistencia: Pick<Pool, 'query'>;
  readonly limpieza: Pick<Pool, 'connect'>;
  verificar(): Promise<void>;
  retener(motivo: 'escritura-incierta' | 'propiedad-dudosa' | 'limpieza-pendiente' | 'cierre'): void;
  abrirHttp(identidad: IdentidadCasoHttp, vigencia: AbortSignal): Promise<CasoTransporteHttp<EnviarMigracion>>;
  conUsuario(rol: Rol, caso: (usuario: Usuario) => Promise<void>): Promise<void>;
}
export interface ContextoCasoMigracion {
  nuevoAgente(): EnviarMigracion;
  conUsuario(rol: RolGraphQL, caso: (usuario: Usuario & { registrarSidDevuelta(cookie: string): void }) => Promise<void>): Promise<void>;
  registrarIdDevuelto(id: string): Promise<void>;
  finalizarIntentoDePedido(id?: string): Promise<void>;
}

export async function conCasoMigracion(puertos: PuertosCasoMigracion, caso: (contexto: ContextoCasoMigracion) => Promise<void>) {
  type Estado = Awaited<ReturnType<typeof leerEstadoPedidos>>;
  type Http = CasoTransporteHttp<EnviarMigracion>;
  const errores: unknown[] = [];
  let antes: Estado | undefined;
  let acreditado: { id: number; despues: Estado } | undefined;
  let finalizado = false;
  let enviando = false;
  let httpUsuario: Http | undefined;
  await puertos.verificar();
  const anonimo = await abrirHttp();
  const roles: Record<RolGraphQL, Rol> = { ADMIN: 'admin', BARISTA: 'barista', MOZO: 'mozo', CLIENTE: 'cliente' };

  async function abrirHttp() {
    const http = await puertos.abrirHttp({ tipo: 'anonimo' }, puertos.vigencia);
    if (http.almacenSesiones === puertos.sesiones) return http;
    await cerrarHttp(http);
    throw new Error('El listener no usa el almacén de sesiones acreditado.');
  }

  async function cerrarHttp(http: Http) {
    try {
      if (await http.cerrarListener() !== 'confirmado') throw new Error('Cierre del listener sin confirmar.');
    } catch (error) {
      errores.push(error);
      try { puertos.retener('cierre'); } catch (retencion) { errores.push(retencion); }
    }
  }

  try {
    await caso({
      nuevoAgente: () => async peticion => {
        if (peticion.metodo !== 'POST' || peticion.ruta !== '/graphql' || peticion.tipo !== 'application/json') {
          throw new Error('Petición ajena a la selección GraphQL.');
        }
        await puertos.verificar();
        const http = httpUsuario ?? anonimo;
        if (!Object.hasOwn(peticion.json.variables, 'input')) return http.cliente(peticion);
        if (antes || enviando) throw new Error('El caso ya inició una creación de pedido.');
        enviando = true;
        try {
          antes = await leerEstadoPedidos(puertos.persistencia);
          await puertos.verificar();
          return await http.cliente(peticion);
        } finally { enviando = false; }
      },
      async conUsuario(rol, usar) {
        if (httpUsuario) throw new Error('El caso ya tiene una fixture de usuario activa.');
        const anteriores = new Map(puertos.sesiones);
        const http = await abrirHttp();
        let propia: Usuario | undefined;
        try {
          await conCicloHttpSeguridad(() => http, puertos.vigencia, () => puertos.conUsuario(roles[rol], async usuario => {
            propia = usuario;
            httpUsuario = http;
            try {
              await usar({ ...usuario, registrarSidDevuelta(cookie) {
                const sid = cookie.match(/^sid=([^\s;,]+)$/)?.[1];
                const sesion = sid && puertos.sesiones.get(sid);
                if (!sid || anteriores.has(sid) || !sesion || sesion.usuario.id !== usuario.id || sesion.usuario.username !== usuario.username) {
                  puertos.retener('propiedad-dudosa');
                  throw new Error('La cookie devuelta no acredita una sesión propia.');
                }
              } });
            } finally { httpUsuario = undefined; }
          }));
        } catch (error) { errores.push(error); }
        finally { await cerrarHttp(http); }
        if ([...anteriores].some(([sid, sesion]) => puertos.sesiones.get(sid) !== sesion) ||
            (propia && [...puertos.sesiones.values()].some(({ usuario }) => usuario.id === propia?.id || usuario.username === propia?.username))) {
          puertos.retener('limpieza-pendiente');
          throw new Error('El almacén de sesiones no quedó restaurado.');
        }
        propagar(errores.splice(0));
      },
      async registrarIdDevuelto(valor) {
        const id = Number(valor);
        if (!antes || enviando || acreditado || !/^[1-9][0-9]*$/.test(valor) || !Number.isInteger(id) || id > 2147483647) {
          throw new Error('No hay un ID nuevo de pedido acreditable.');
        }
        await puertos.verificar();
        const despues = await leerEstadoPedidos(puertos.persistencia);
        await puertos.verificar();
        if (!altaPropia(antes, despues, id)) throw new Error('El ID no acredita la propiedad del pedido.');
        acreditado = { id, despues };
      },
      async finalizarIntentoDePedido(id) {
        if (finalizado) throw new Error('El intento ya fue finalizado.');
        finalizado = true;
        if (!antes && !enviando && !acreditado) return;
        try {
          await puertos.verificar();
          if (!antes || enviando || !acreditado || String(acreditado.id) !== id) {
            throw new Error('No se confirmó el pedido propio para limpiar.');
          }
          await limpiarPedidoPropio(puertos, acreditado.id, antes, acreditado.despues);
        } catch (error) {
          try { puertos.retener('escritura-incierta'); }
          catch (retencion) { throw new AggregateError([error, retencion], 'Fallaron la limpieza y la retención del pedido.'); }
          throw error;
        }
      },
    });
  } catch (error) { errores.push(error); }
  finally {
    try {
      if (antes && !finalizado) {
        puertos.retener('limpieza-pendiente');
        throw new Error('La mutación quedó sin conciliación.');
      }
      anonimo.cerrarAdmision();
      await confirmarDrenaje(puertos.vigencia, anonimo.confirmarFinSolicitudes.bind(anonimo), anonimo.confirmarFinTrabajoAsociado.bind(anonimo));
    } catch (error) {
      errores.push(error);
      try { puertos.retener('limpieza-pendiente'); } catch (retencion) { errores.push(retencion); }
    } finally { await cerrarHttp(anonimo); }
  }
  propagar(errores);
}

function propagar(errores: unknown[]) {
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, 'Fallaron el caso reservado o su cierre.');
}

export type ResultadoMigracion = { nombre: string; aprobado: boolean; omitido?: boolean; nivel?: number };

export async function observarMigracion(resultados: AsyncIterable<ResultadoMigracion>) {
  const observados: ResultadoMigracion[] = [];
  for await (const resultado of resultados) {
    if (observados.length <= titulosMigracion.length) observados.push(resultado);
  }
  if (!resultadosMigracionCompletos(observados)) throw new Error('La selección reservada no obtuvo los siete resultados esperados.');
  return observados;
}

export function resultadosMigracionCompletos(resultados: readonly ResultadoMigracion[]) {
  return resultados.length === titulosMigracion.length && resultados.every((resultado, indice) =>
    resultado.nombre === titulosMigracion[indice] && resultado.aprobado === true && !resultado.omitido && !resultado.nivel);
}
