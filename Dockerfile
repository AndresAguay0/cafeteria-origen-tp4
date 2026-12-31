# =============================================================================
# Imagen de la aplicación Cafetería Origen
# =============================================================================
FROM node:22-alpine

# Descripción de la imagen y usuario no root para reducir privilegios.
LABEL org.opencontainers.image.title="Cafetería Origen" \
      org.opencontainers.image.description="Sitio web + API para el práctico de Ciberseguridad"

WORKDIR /app

# Dependencias primero (capa cacheable). Se instalan también las de desarrollo
# porque `npm test` se ejecuta DENTRO del contenedor (npm test debe quedar en
# verde tal como se pide en la consigna del parcial).
# npm ci instala exactamente las versiones del package-lock.json.
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund


# Configuración de Vitest y TypeScript para ejecutar
# los tests y el typecheck dentro del contenedor.
COPY vitest.config.ts tsconfig.vitest.json ./

# Configuración de GraphQL Code Generator para generar
# y verificar tipos desde el SDL dentro del contenedor.
COPY codegen.ts ./

# Código de la aplicación (TypeScript: lo ejecuta tsx, sin paso de compilación)
COPY src ./src
COPY scripts ./scripts
COPY tests ./tests

# Archivos de infraestructura: el checklist de seguridad los revisa también
# (configuración de Docker, mínimos privilegios en la base de datos).
COPY docker-compose.yml docker-compose.test.yml Dockerfile ./
COPY docker/testing/preparar.sql ./docker/testing/preparar.sql

# Insumos versionados de las regresiones aisladas del piloto reservado.
COPY docker-compose.reserva-piloto.yml ./
COPY docker/testing/piloto-control.Dockerfile docker/testing/piloto-control.Dockerfile.dockerignore ./docker/testing/
COPY docker/testing/piloto-postgres.Dockerfile docker/testing/piloto-postgres.Dockerfile.dockerignore ./docker/testing/

# Carpeta de archivos subidos y directorio temporal
# utilizado por los fixtures de infraestructura de Vitest.
RUN mkdir -p /app/uploads /app/node_modules/.cache

EXPOSE 3000

# Liveness del contenedor: /api/salud
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/salud || exit 1

CMD ["node", "--import", "tsx", "src/server.ts"]
