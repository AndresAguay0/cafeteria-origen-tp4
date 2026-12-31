# AGENTS.md

## Proyecto
API GraphQL de Cafetería Origen (TP final de Programación IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.

## Antes de empezar
- Leer `decisiones.md`. Las decisiones ahí son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmación.
- El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.

## Stack
- Node 22, TypeScript con `"strict": true`.
- Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
- Zod para validar la entrada dentro de los resolvers de mutación.
- DataLoader para evitar N+1. Los loaders se crean por request.
- GraphQL Code Generator: los tipos salen del esquema.

## Comandos
- `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
- `docker compose exec app npm run test:seguridad`: batería de seguridad.
- `docker compose exec app npm run check:security`: checklist. Tiene que terminar en ✔.

## Flujo obligatorio (SDD → TDD)
1. La especificación está en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.

## Reglas de código
- Sin `any`, tampoco en los resolvers.
- Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lógica de negocio no va en los resolvers.
- Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
- SQL siempre parametrizado. Nunca concatenar valores del usuario.
- El control de rol va en cada resolver sensible, no solo en la query raíz ni en el front.
- Nunca mostrar stack traces ni SQL al cliente.

## Reglas para el agente
- Nunca modificar un test para que pase. Si un test está mal, corregir primero la spec, en un commit propio.
- No agregar dependencias fuera del stack sin preguntar.
- No escribir contraseñas, claves ni URLs de base de datos en el código. Usar variables de entorno.
- Correr `npm test` antes de dar una tarea por terminada.
- Si una tarea toca validación, permisos o errores, indicarlo en el resumen para revisión.

## Alcance
- No agregar funcionalidades fuera de la consigna y de `decisiones.md`.