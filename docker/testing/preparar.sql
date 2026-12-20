-- Ejecutar con psql 16 como administrador solo en una instancia nueva y dedicada.
\set ON_ERROR_STOP on
\set ECHO none
BEGIN;
SET LOCAL search_path = public;
SET LOCAL password_encryption = 'scram-sha-256';

DO $$
BEGIN
  IF current_database() <> 'origen_test'
     OR NOT EXISTS (SELECT FROM pg_roles WHERE rolname = current_user AND rolsuper)
     OR EXISTS (SELECT FROM pg_database WHERE NOT datistemplate
                  AND datname NOT IN ('postgres', 'origen_test'))
     OR EXISTS (SELECT FROM pg_roles WHERE rolname = 'origen_test_app')
     OR EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = 'public') THEN
    RAISE EXCEPTION 'Se requiere una base origen_test vacía en una instancia exclusiva y un rol nuevo.';
  END IF;
END
$$;

\set clave ''
\getenv clave DB_PASSWORD
SELECT :'clave' ~ '[^[:space:]]' AS clave_valida \gset
\if :clave_valida
  CREATE ROLE origen_test_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
    NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD :'clave';
\else
  DO $$ BEGIN RAISE EXCEPTION 'Falta la clave del rol de testing.'; END $$;
\endif
\unset clave

REVOKE ALL ON DATABASE origen_test FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE origen_test TO origen_test_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO origen_test_app;

-- Instalar únicamente el DDL compartido. El rol habitual de desarrollo queda fuera.
\ir ../initdb/01-esquema.sql

-- El cambio de propietario también transfiere las secuencias SERIAL vinculadas.
ALTER TABLE public.usuarios OWNER TO origen_test_app;
ALTER TABLE public.productos OWNER TO origen_test_app;
ALTER TABLE public.pedidos OWNER TO origen_test_app;
ALTER TABLE public.pedido_items OWNER TO origen_test_app;
ALTER TABLE public.comentarios OWNER TO origen_test_app;
COMMIT;
