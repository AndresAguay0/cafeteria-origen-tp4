import type { Pool, QueryResult, QueryResultRow } from 'pg';
import { isIP } from 'node:net';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import type { EntradaParticipante, EfectosBootstrap } from './bootstrap-reserva';
import { arrancarParticipante } from './bootstrap-reserva';
import {
  crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
} from '../../src/testing/proveedor-conexiones-reservadas';
import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import { seleccionPilotoDocker } from './supervisor-piloto-docker';
import { consultarPostgresReservado } from './transporte-postgres-reservado';

const { archivo, caso: nombreCaso } = seleccionPilotoDocker;
const insertar = `INSERT INTO public.productos (nombre, tipo, variedad, activo, precio_base)
  VALUES ($1, $5, $7, $9, $11), ($2, $5, $7, $9, $11),
         ($3, $6, NULL, $9, $11), ($4, $5, $8, $10, $11)
  RETURNING id, nombre`;
const eliminar = `DELETE FROM public.productos AS producto
  USING unnest($1::integer[], $2::text[]) AS propio(id, nombre)
  WHERE producto.id = propio.id AND producto.nombre = propio.nombre`;
const vacio = 'SELECT 1 FROM public.productos LIMIT 1';
const residuos = 'SELECT 1 FROM public.productos WHERE id = ANY($1::integer[]) LIMIT 1';
const capacidades = ['preparacion', 'peticion', 'persistencia', 'limpieza'] as const;

type Query = <Fila extends QueryResultRow>(sql: string, parametros?: readonly unknown[]) => Promise<QueryResult<Fila>>;
type Fachada = { query(sql: string, parametros?: unknown[]): Promise<QueryResult> };

export function consultasCasoCatalogo(
  preparacion: Fachada, persistencia: Fachada, limpieza: Fachada,
): {
  preparacion: Query; persistencia: Query; limpieza: Query;
} {
  const negar = () => new Error('Operación no autorizada para el CA-1 de catálogo.');
  let propios: ReadonlyMap<number, string> | undefined;
  let preparado = false;
  let eliminado = false;
  let verificadoVacio = false;
  const normalizar = (sql: string) => sql.replace(/\s+/g, '').trim();

  return {
    async preparacion<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
      if (!verificadoVacio || preparado || normalizar(sql) !== normalizar(insertar) || parametros.length !== 11) throw negar();
      const nombres = parametros.slice(0, 4);
      if (new Set(nombres).size !== 4 || !nombres.every(nombre => typeof nombre === 'string' && nombre.startsWith('ca1-variedades-'))) throw negar();
      preparado = true;
      const resultado = await preparacion.query(insertar, [...parametros]);
      const pares = new Map<number, string>();
      for (const { id, nombre } of resultado.rows) {
        if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 ||
          typeof nombre !== 'string' || !nombres.includes(nombre) || pares.has(id)) throw negar();
        pares.set(id, nombre);
      }
      if (resultado.rows.length !== 4 || new Set(pares.values()).size !== 4) throw negar();
      propios = pares;
      return resultado as QueryResult<Fila>;
    },
    async persistencia<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
      if (sql === vacio && !preparado && parametros.length === 0) {
        const resultado = await persistencia.query(vacio);
        verificadoVacio = resultado.rows.length === 0;
        return resultado as QueryResult<Fila>;
      }
      const ids = parametros[0];
      if (sql !== residuos || !eliminado || parametros.length !== 1 || !Array.isArray(ids) ||
        !propios || ids.length !== propios.size || new Set(ids).size !== propios.size ||
        !ids.every(id => propios?.has(id))) throw negar();
      return await persistencia.query(residuos, [[...ids]]) as QueryResult<Fila>;
    },
    async limpieza<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
      const [ids, nombres] = parametros;
      if (eliminado || !propios || normalizar(sql) !== normalizar(eliminar) || parametros.length !== 2 ||
        !Array.isArray(ids) || !Array.isArray(nombres) || ids.length !== propios.size ||
        new Set(ids).size !== propios.size || nombres.length !== propios.size ||
        !ids.every((id, i) => propios?.has(id) && propios.get(id) === nombres[i])) throw negar();
      eliminado = true;
      const resultado = await limpieza.query(eliminar, [[...ids], [...nombres]]);
      if (resultado.rowCount !== propios.size) throw negar();
      return resultado as QueryResult<Fila>;
    },
  };
}

export async function ejecutarParticipanteCatalogo(
  entrada: EntradaParticipante,
  canal: NonNullable<EfectosBootstrap['canal']>,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'contexto'> & {
    readonly contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
  },
): Promise<void> {
  if (process.env.NODE_ENV !== 'test' || entrada.solicitud.seleccion.length !== 1 ||
    entrada.solicitud.seleccion[0] !== archivo || entrada.solicitud.capacidades.length !== 1 ||
    entrada.solicitud.capacidades[0] !== 'leer' || entrada.solicitud.ejecucion !== instalacion.contexto.ejecucion ||
    entrada.solicitud.destino.instancia !== instalacion.contexto.destino.instancia ||
    entrada.solicitud.destino.base !== instalacion.contexto.destino.base) {
    throw new Error('Selección o contexto no autorizado para CA-1.');
  }

  const base = { ...instalacion, contexto: { ...instalacion.contexto, capacidades } };
  const cierres: (() => Promise<unknown>)[] = [];
  const errores: unknown[] = [];
  const salida = await arrancarParticipante(entrada, {
    canal,
    async instalarGuarda() {
      try { instalarProveedorReservado({ ...base, proposito: 'peticion' }); }
      catch (error: unknown) { errores.push(error); throw error; }
    },
    async cargarSuite() {
      try {
        const { pool } = await import('../../src/db');
        cierres.push(() => pool.end());
        const preparacion = crearPoolReservado({ ...base, proposito: 'preparacion' });
        const persistencia = crearPoolReservado({ ...base, proposito: 'persistencia' });
        const limpieza = crearPoolReservado({ ...base, proposito: 'limpieza' });
        for (const recurso of [preparacion, persistencia, limpieza]) cierres.push(() => recurso.end());
        const caso = await import('../../tests/integration/catalogo-variedades.integration.test');
        if (caso.nombreCaso !== nombreCaso || typeof caso.ejecutarCaso !== 'function') throw new Error('Caso de catálogo no autorizado.');
        const [{ ApolloServer }, { resolvers }, { crearCargadoresPedidos }, { default: express }, { readFile }, { resolve }] =
          await Promise.all([
            import('@apollo/server'), import('../../src/graphql/resolvers'), import('../../src/graphql/loaders'),
            import('express'), import('node:fs/promises'), import('node:path'),
          ]);
        const typeDefs = await readFile(resolve(__dirname, '../../src/graphql/schema.graphql'), 'utf8');
        const servidor = new ApolloServer<import('../../src/graphql/contexto').Contexto>({ typeDefs, resolvers });
        await servidor.start();
        cierres.unshift(() => servidor.stop());
        const app = express();
        // A invoca executeOperation directamente, sin sesión ni listener HTTP.
        const contexto = { usuario: null, csrfToken: null, req: app.request, res: app.response, loaders: crearCargadoresPedidos() };
        const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
        await caso.ejecutarCaso({
          preparacion: consultas.preparacion as Pool['query'],
          persistencia: consultas.persistencia as Pool['query'],
          limpieza: consultas.limpieza as Pool['query'],
        }, servidor, contexto);
      } catch (error: unknown) {
        errores.push(error);
        throw error;
      }
    },
  });
  for (const cerrar of cierres) {
    try { await cerrar(); } catch (error: unknown) { errores.push(error); }
  }
  if (salida.codigoSalida !== 0 || errores.length > 0) {
    try { instalacion.puertos.retenerBarrera('cierre'); } catch (error: unknown) { errores.push(error); }
    if (errores.length === 1) throw errores[0];
    if (errores.length > 1) throw new AggregateError(errores, 'Fallaron CA-1 y el cierre de sus recursos.');
    throw new Error('No se pudo acreditar el participante de CA-1.');
  }
}

// Se ejecuta dentro del participante, con inventario y canal proporcionados por
// el supervisor. La única fachada que ve db.ts es la del proveedor reservado.
export async function ejecutarParticipanteCatalogoPostgres(
  entrada: EntradaParticipante,
  canal: NonNullable<EfectosBootstrap['canal']>,
  inventario: Readonly<InventarioDocker>,
  password: string,
  instalacion: Omit<Parameters<typeof ejecutarParticipanteCatalogo>[2], 'adquirir'>,
): Promise<void> {
  const { contexto, puertos } = instalacion;
  const direccion = inventario.direccionPostgres;
  if (process.env.NODE_ENV !== 'test' || typeof direccion !== 'string' || !isIP(direccion) ||
    !password || password.trim() !== password || contexto.usuario !== 'origen_test_app' ||
    contexto.destino.base !== 'origen_test' || contexto.destino.base !== inventario.destino?.base ||
    contexto.destino.instancia !== inventario.destino.instancia || contexto.ruta.host !== inventario.ruta?.host ||
    contexto.ruta.puerto !== 5432 || inventario.ruta.puerto !== contexto.ruta.puerto ||
    inventario.accesoRestringidoVigente !== true || inventario.postgresPublicado !== false ||
    inventario.compartidoConDesarrollo !== false || inventario.esquemaPreparado !== true) {
    throw new Error('El destino PostgreSQL del participante no está acreditado.');
  }
  const { Pool: PoolPg } = await import('pg');
  const transporte = new PoolPg({
    host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
    password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
  });
  transporte.on('error', () => puertos.sesion.invalidar('actividad'));
  const errores: unknown[] = [];
  try {
    await ejecutarParticipanteCatalogo(entrada, canal, {
      ...instalacion,
      async adquirir() {
        const cliente = await transporte.connect();
        return {
          async identificar() {
            const resultado = await cliente.query<{ ip: string; puerto: number; base: string }>(
              'SELECT host(inet_server_addr()) AS ip, inet_server_port() AS puerto, current_database() AS base',
            );
            const fila = resultado.rows[0];
            if (resultado.rows.length !== 1 || !fila || fila.ip !== direccion ||
              fila.puerto !== contexto.ruta.puerto || fila.base !== contexto.destino.base) return undefined;
            return { destino: contexto.destino, ruta: contexto.ruta };
          },
          consultarCatalogo(sql, parametros) {
            return cliente.query<EstadoPrivilegiosTesting>(sql, parametros ? [...parametros] : undefined);
          },
          query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
            return consultarPostgresReservado<Fila>(cliente, sql, parametros, puertos.sesion.perdida);
          },
          liberar(descartar) { cliente.release(descartar); },
        };
      },
    });
  } catch (error: unknown) { errores.push(error); }
  try { await transporte.end(); } catch (error: unknown) {
    errores.push(error);
    try { puertos.retenerBarrera('cierre'); } catch (retencion: unknown) { errores.push(retencion); }
  }
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, 'Fallaron CA-1 y el drenaje de PostgreSQL.');
}
