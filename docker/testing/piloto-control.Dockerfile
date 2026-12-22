FROM node:22-alpine

WORKDIR /piloto
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund

COPY src ./src
COPY scripts/testing ./scripts/testing

USER node
