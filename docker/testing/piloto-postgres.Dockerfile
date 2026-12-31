FROM postgres:16-alpine

COPY docker/testing/preparar.sql /docker-entrypoint-initdb.d/01-preparar.sql
COPY docker/initdb/01-esquema.sql /initdb/01-esquema.sql
