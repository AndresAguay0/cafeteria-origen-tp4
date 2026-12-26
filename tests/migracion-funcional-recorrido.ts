import type { Pool } from 'pg';
import type { Rol as RolGraphQL } from '../src/graphql/generated/types';
import type { Rol, Sesion } from '../src/tipos';
import type { CasoTransporteHttp, IdentidadCasoHttp } from '../scripts/testing/transporte-http-seguridad';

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
  const http = await puertos.abrirHttp({ tipo: 'anonimo' }, puertos.vigencia);
  await caso({
    nuevoAgente: () => http.cliente,
    conUsuario: (rol, usar) => puertos.conUsuario(rol.toLowerCase() as Rol, usuario => usar({ ...usuario, registrarSidDevuelta() {} })),
    async registrarIdDevuelto() {},
    async finalizarIntentoDePedido() {},
  });
  await http.cerrarListener();
}

export type ResultadoMigracion = { nombre: string; aprobado: boolean; omitido?: boolean; nivel?: number };

export async function observarMigracion(resultados: AsyncIterable<ResultadoMigracion>) {
  const observados = [];
  for await (const resultado of resultados) observados.push(resultado);
  return observados;
}
