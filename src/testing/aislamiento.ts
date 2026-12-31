import { timingSafeEqual } from 'node:crypto';
import { GraphQLError } from 'graphql';

export interface EstadoPrivilegiosTesting {
  readonly database: string | null;
  readonly username: string | null;
  readonly session_username: string | null;
  readonly superuser: boolean;
  readonly createdb: boolean;
  readonly createrole: boolean;
  readonly replication: boolean;
  readonly bypassrls: boolean;
  readonly heredaPrivilegiosIncompatibles: boolean;
  readonly grantsFueraDeTesting: boolean;
}

export interface ClienteTesting {
  query(sql: string, values?: readonly unknown[]): Promise<{
    readonly rows: readonly EstadoPrivilegiosTesting[];
  }>;
  release(descartar?: boolean): void;
}

export interface DependenciasOperacionTesting {
  readonly token: string | undefined;
  readonly tokenEsperado: string;
  readonly databaseEsperada: string;
  readonly usernameEsperado: string;
  adquirirCliente(): Promise<ClienteTesting>;
  escribir(cliente: ClienteTesting): Promise<void>;
}

export const formatoToken = /^[a-fA-F0-9]{64}$/;

export function denegarTesting(): never {
  throw new GraphQLError('No tenés permisos para esta operación.', {
    extensions: { code: 'FORBIDDEN' },
  });
}

export async function ejecutarOperacionTesting(
  dependencias: DependenciasOperacionTesting
): Promise<void> {
  const { token, tokenEsperado, databaseEsperada, usernameEsperado } = dependencias;
  if (!token || !formatoToken.test(token) || !formatoToken.test(tokenEsperado) ||
      !timingSafeEqual(Buffer.from(token), Buffer.from(tokenEsperado))) {
    denegarTesting();
  }

  const cliente = await dependencias.adquirirCliente();
  let descartar = true;
  try {
    await cliente.query('BEGIN');
    try {
      await verificarPrivilegiosTesting(cliente, databaseEsperada, usernameEsperado);
      await dependencias.escribir(cliente);
      await cliente.query('COMMIT');
      descartar = false;
    } catch (error) {
      await cliente.query('ROLLBACK');
      descartar = false;
      throw error;
    }
  } finally {
    cliente.release(descartar);
  }
}

const tablas = ['pedido_items', 'pedidos', 'comentarios', 'productos', 'usuarios'];
const secuencias = tablas.map(tabla => tabla + '_id_seq');

// Los ACL de objetos en otras bases requieren además la auditoría administrativa de CA-5.
const consultaPrivilegios = `
  SELECT current_database() AS database, current_user AS username, session_user AS session_username,
         r.rolsuper AS superuser, r.rolcreatedb AS createdb, r.rolcreaterole AS createrole,
         r.rolreplication AS replication, r.rolbypassrls AS bypassrls,
         EXISTS (
           SELECT FROM pg_catalog.pg_roles m
           WHERE m.oid <> r.oid AND pg_has_role(r.oid, m.oid, 'MEMBER')
         ) AS "heredaPrivilegiosIncompatibles",
         (
           EXISTS (
             SELECT FROM pg_catalog.pg_database d
             WHERE d.datallowconn AND NOT d.datistemplate AND (
               has_database_privilege(r.oid, d.oid, 'CREATE')
               OR (d.datname <> current_database() AND (
                 EXISTS (SELECT FROM aclexplode(d.datacl) a WHERE a.grantee = r.oid)
                 OR (d.datname <> 'postgres' AND has_database_privilege(r.oid, d.oid, 'CONNECT,TEMPORARY'))
               ))
             )
           )
           OR EXISTS (
             SELECT FROM pg_catalog.pg_namespace n
             WHERE n.nspname !~ '^pg_' AND has_schema_privilege(r.oid, n.oid, 'CREATE')
           )
           OR (
             SELECT count(*) FROM pg_catalog.pg_class c
             JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relowner = r.oid AND (
               (c.relkind = 'r' AND c.relname = ANY($1::text[])
                -- El vaciado también alcanzaría tablas hijas por herencia.
                AND NOT EXISTS (SELECT FROM pg_catalog.pg_inherits i WHERE i.inhparent = c.oid)
                AND has_table_privilege(r.oid, c.oid, 'TRUNCATE'))
               OR (c.relkind = 'S' AND c.relname = ANY($2::text[]))
             )
           ) <> cardinality($1::text[]) + cardinality($2::text[])
           OR EXISTS (
             SELECT FROM pg_catalog.pg_class c
             JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
               AND CASE
                 WHEN c.relkind = 'S' THEN
                   NOT (n.nspname = 'public' AND c.relname = ANY($2::text[]))
                   AND has_sequence_privilege(r.oid, c.oid, 'USAGE,UPDATE')
                 WHEN c.relkind IN ('r','p','v','f','m') THEN
                   NOT (n.nspname = 'public' AND c.relname = ANY($1::text[]))
                   AND (has_table_privilege(r.oid, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE')
                        OR has_any_column_privilege(r.oid, c.oid, 'INSERT,UPDATE'))
                 ELSE false END
           )
         ) AS "grantsFueraDeTesting"
  FROM pg_catalog.pg_roles r WHERE r.rolname = current_user
`;

export async function verificarPrivilegiosTesting(
  cliente: ClienteTesting,
  databaseEsperada: string,
  usernameEsperado: string
): Promise<void> {
  const { rows } = await cliente.query(consultaPrivilegios, [tablas, secuencias]);
  const estado = rows[0];
  if (
    rows.length !== 1 || databaseEsperada !== 'origen_test' || usernameEsperado !== 'origen_test_app' ||
    estado.database !== databaseEsperada || estado.username !== usernameEsperado ||
    estado.session_username !== usernameEsperado || estado.superuser !== false ||
    estado.createdb !== false || estado.createrole !== false || estado.replication !== false ||
    estado.bypassrls !== false || estado.heredaPrivilegiosIncompatibles !== false ||
    estado.grantsFueraDeTesting !== false
  ) {
    denegarTesting();
  }
}
