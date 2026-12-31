# Cierre de Apollo desde Express para Supertest

## Motivo

CA-12 de [`infra-testing`](../2026-12-29-infra-testing/specs/testing-infrastructure/spec.md) queda bloqueado porque `crearApp` monta un servidor Apollo que el consumidor no puede detener. La misma limitación afecta a la aplicación por defecto que se crea al importar `src/app.ts`.

## Cambios

- Agregar un cierre asíncrono de Apollo por aplicación, disponible tanto en el resultado de `crearApp` como en el export por defecto.
- Verificar con Supertest una operación antes del cierre y comprobar que Apollo deja de procesar operaciones en esa aplicación después de cerrar.

## Capacidades

### Capacidades nuevas

### Capacidades modificadas

- `servidor-graphql` incorpora un requisito para el ciclo de vida de Apollo en aplicaciones Express.

## Impacto

El alcance abarca el cierre de Apollo desde `src/app.ts` y la coordinación con su arranque. Se conservan el retorno síncrono de Express, el export por defecto, las opciones de SDL y resolvers, y los contratos HTTP, de contexto y de seguridad. El helper reutilizable y la acreditación de CA-12 corresponden a `infra-testing` una vez integrado este cambio.
