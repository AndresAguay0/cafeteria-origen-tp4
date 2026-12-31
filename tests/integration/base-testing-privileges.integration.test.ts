import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pool } from 'pg';

const integrationHabilitada = process.env.TEST_BASE_TESTING_INTEGRATION === '1';

test(
  'CA-5: privilegios locales mínimos y aislamiento visible desde origen_test',
  { skip: !integrationHabilitada },
  async () => {
    assert.ok(process.env.NODE_ENV === 'test', 'La integración requiere NODE_ENV=test.');
    const variablesRequeridas = [
      'DB_HOST',
      'DB_PORT',
      'DB_NAME',
      'DB_USER',
      'DB_PASSWORD',
    ] as const;
    const faltantes = variablesRequeridas.filter((nombre) => !process.env[nombre]?.trim());
    assert.deepEqual(faltantes, [], 'Falta configuración explícita de integración.');
    assert.ok(process.env.DB_NAME === 'origen_test');
    assert.ok(process.env.DB_USER === 'origen_test_app');
    assert.ok(
      process.env.DB_HOST === '127.0.0.1' || process.env.DB_HOST === 'db-test',
      'El host debe ser el PostgreSQL dedicado local o Docker de testing.'
    );
    const puerto = process.env.DB_PORT ?? '';
    assert.ok(/^\d+$/.test(puerto) && Number(puerto) >= 1 && Number(puerto) <= 65535);

    const pool = new Pool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      max: 1,
      options: '-c default_transaction_read_only=on',
    });

    try {
      const identidad = await pool.query<{
        database: string;
        username: string;
        session_username: string;
      }>(
        `SELECT current_database() AS database,
                current_user AS username,
                session_user AS session_username`
      );
      assert.deepEqual(identidad.rows[0], {
        database: 'origen_test',
        username: 'origen_test_app',
        session_username: 'origen_test_app',
      });

      const atributos = await pool.query<{
        superuser: boolean;
        createdb: boolean;
        createrole: boolean;
        replication: boolean;
        bypassrls: boolean;
      }>(
        `SELECT rolsuper AS superuser,
                rolcreatedb AS createdb,
                rolcreaterole AS createrole,
                rolreplication AS replication,
                rolbypassrls AS bypassrls
           FROM pg_roles
          WHERE rolname = current_user`
      );
      assert.deepEqual(atributos.rows[0], {
        superuser: false,
        createdb: false,
        createrole: false,
        replication: false,
        bypassrls: false,
      });

      const permisoEsquema = await pool.query<{ create_public: boolean }>(
        `SELECT has_schema_privilege(current_user, 'public', 'CREATE') AS create_public`
      );
      assert.equal(permisoEsquema.rows[0]?.create_public, false);

      const membresias = await pool.query<{ rolname: string }>(
        `SELECT rolname
           FROM pg_roles
          WHERE rolname <> current_user
            AND pg_has_role(current_user, oid, 'MEMBER')`
      );
      assert.deepEqual(membresias.rows, []);

      const tablasEsperadas = [
        'pedido_items',
        'pedidos',
        'comentarios',
        'productos',
        'usuarios',
      ];
      const tablas = await pool.query<{
        relname: string;
        owner: string;
        truncate: boolean;
      }>(
        `SELECT c.relname,
                pg_get_userbyid(c.relowner) AS owner,
                has_table_privilege(current_user, c.oid, 'TRUNCATE') AS truncate
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND c.relkind = 'r'
            AND c.relname = ANY($1::text[])`,
        [tablasEsperadas]
      );
      assert.deepEqual(
        tablas.rows.map(({ relname }) => relname).sort(),
        [...tablasEsperadas].sort()
      );
      for (const tabla of tablas.rows) {
        assert.equal(tabla.owner, 'origen_test_app');
        assert.equal(tabla.truncate, true);
      }

      const secuenciasEsperadas = [
        'pedido_items_id_seq',
        'pedidos_id_seq',
        'comentarios_id_seq',
        'productos_id_seq',
        'usuarios_id_seq',
      ];
      const secuencias = await pool.query<{ relname: string; owner: string }>(
        `SELECT c.relname, pg_get_userbyid(c.relowner) AS owner
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND c.relkind = 'S'
            AND c.relname = ANY($1::text[])`,
        [secuenciasEsperadas]
      );
      assert.deepEqual(
        secuencias.rows.map(({ relname }) => relname).sort(),
        [...secuenciasEsperadas].sort()
      );
      for (const secuencia of secuencias.rows) {
        assert.equal(secuencia.owner, 'origen_test_app');
      }

      const extras = await pool.query(
        `SELECT n.nspname, c.relname
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
            AND CASE
              WHEN c.relkind = 'S' THEN
                NOT (n.nspname = 'public' AND c.relname = ANY($1::text[]))
                AND has_sequence_privilege(current_user, c.oid, 'USAGE,UPDATE')
              WHEN c.relkind IN ('r','p','v','f','m') THEN
                NOT (n.nspname = 'public' AND c.relname = ANY($2::text[]))
                AND (has_table_privilege(current_user, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE')
                     OR has_any_column_privilege(current_user, c.oid, 'INSERT,UPDATE'))
              ELSE false END`,
        [secuenciasEsperadas, tablasEsperadas]
      );
      assert.deepEqual(extras.rows, []);
      const creacion = await pool.query(
        `SELECT nspname FROM pg_namespace
          WHERE nspname !~ '^pg_' AND has_schema_privilege(current_user, oid, 'CREATE')
         UNION ALL
         SELECT datname FROM pg_database WHERE datname = current_database()
           AND has_database_privilege(current_user, oid, 'CREATE')`
      );
      assert.deepEqual(creacion.rows, []);

      // Los ACL de objetos externos requieren auditoría administrativa en cada base.
      // En postgres TEMPORARY vía PUBLIC no permite escribir tablas persistentes.
      const permisosOtrasBases = await pool.query<{
        database: string;
        create: boolean;
        temporary: boolean;
        connect: boolean;
        grant_directo: boolean;
      }>(
        `SELECT datname AS database,
                has_database_privilege(current_user, datname, 'CREATE') AS create,
                has_database_privilege(current_user, datname, 'TEMPORARY') AS temporary,
                has_database_privilege(current_user, datname, 'CONNECT') AS connect,
                EXISTS (SELECT 1 FROM aclexplode(datacl) a
                         WHERE a.grantee = current_user::regrole::oid) AS grant_directo
           FROM pg_database
          WHERE datallowconn
            AND NOT datistemplate
            AND datname <> current_database()`
      );
      for (const permiso of permisosOtrasBases.rows) {
        assert.equal(permiso.create, false, `CREATE en ${permiso.database}`);
        assert.equal(permiso.grant_directo, false, `Grant directo en ${permiso.database}`);
        if (permiso.database !== 'postgres') {
          assert.equal(permiso.connect, false, `CONNECT en ${permiso.database}`);
          assert.equal(permiso.temporary, false, `TEMPORARY en ${permiso.database}`);
        }
      }

      const temporales = await pool.query<{ permitido: boolean }>(
        `SELECT has_database_privilege(current_user, current_database(), 'TEMPORARY') AS permitido`
      );
      assert.equal(temporales.rows[0]?.permitido, true, 'Falta TEMPORARY en origen_test');
    } finally {
      await pool.end();
    }
  }
);
