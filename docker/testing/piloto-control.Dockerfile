FROM node:22-alpine

WORKDIR /piloto
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund

COPY src ./src
COPY scripts/testing ./scripts/testing
COPY tests/integration/catalogo-variedades.integration.test.ts ./tests/integration/catalogo-variedades.integration.test.ts
COPY tests/adopcion-reserva-pedidos.ts tests/helpers.ts tests/pedidos.test.ts tests/usuario-exclusivo.ts ./tests/

USER node
