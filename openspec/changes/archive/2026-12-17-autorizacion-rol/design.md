# Design

## Context

Ver `proposal.md` (Why) y `specs/autorizacion/spec.md` (requisitos).

Estado actual:
- `src/graphql/contexto.ts` y `src/graphql/seguridad.ts` existen pero están vacíos.
- La sesión se lee con `obtenerSesion(req)` (`src/middleware/sesion.ts`) y guarda un `UsuarioSesion` con `rol` en minúsculas (`src/tipos.ts`).
- El esquema (`src/graphql/schema.graphql`) usa el enum `Rol` en mayúsculas. `ActualizarUsuarioInput` no tiene el campo `rol`.
- Los tests corren con `node:test` contra la misma base que el entorno de desarrollo (`docker-compose.yml`: `NODE_ENV: development`). No hay una base de test separada.

## Goals / Non-Goals

**Goals:**
- Un único punto donde se decide si hay sesión y si el rol alcanza, reutilizado por todos los resolvers.
- Respuestas de error uniformes: `extensions.code` correcto y mensaje fijo en castellano, sin datos de la entrada, sin stack trace y sin SQL.

**Non-Goals:**
- Directivas de esquema (`@auth`) o librerías de permisos: agregan dependencias fuera del stack.
- Implementar los resolvers de cada operación y sus tests de punta a punta.
- La UI del panel ante `FORBIDDEN` (change D).
- Una base de datos de test separada (área E).

## Decisions

### 1. Contexto de la sesión en `contexto.ts`
`contexto.ts` arma `{ usuario: UsuarioSesion | null, req, res }` con `obtenerSesion(req)`, una vez por request. Los resolvers leen el usuario del contexto y nunca leen cookies.
- Alternativa descartada: leer la sesión en cada resolver. Repite código y puede dar resultados distintos dentro de una misma request.

### 2. Funciones de autorización en `seguridad.ts`
- `requerirSesion(ctx)`: devuelve el usuario de la sesión, o lanza `GraphQLError` con `UNAUTHENTICATED` si no hay sesión.
- `requerirRol(ctx, ...roles)`: llama a `requerirSesion` y lanza `GraphQLError` con `FORBIDDEN` si el rol del usuario no está en la lista. Si está, devuelve el usuario.
- `tieneRol(ctx, ...roles)`: devuelve `true` o `false` sin lanzar nada. Sirve para campos que se ocultan sin error, como `Pedido.cliente`, que devuelve `null` sin permiso.

Los roles se comparan con el tipo `Rol` de `src/tipos.ts` (minúsculas). La traducción del enum GraphQL (mayúsculas) se hace en un solo lugar de `seguridad.ts`.
- Alternativa descartada: reutilizar `requiereRol` de Express. Es un middleware por ruta, y en GraphQL todo entra por un único endpoint.

### 3. Restricciones de implementación

**El control de rol precede a la validación.** Cada resolver sensible sigue este orden: (1) `requerirSesion` o `requerirRol`; (2) validación con Zod; (3) llamada al service. Quien no tiene permiso recibe `UNAUTHENTICATED` o `FORBIDDEN` y nunca `BAD_USER_INPUT`, así no se entera de las reglas de validación de una operación que no puede usar.
- Límite: los errores de tipo que GraphQL detecta antes de ejecutar el resolver (por ejemplo, un `String` donde va un `Int`) ocurren antes del control de rol. No se pueden evitar.
- Alternativa descartada: validar primero. Expone las reglas de validación a usuarios sin permiso.

**`actualizarUsuario` no acepta `rol`** (dec. 5 y 7). El rol se protege en tres capas:
1. **Esquema:** `ActualizarUsuarioInput` no tiene `rol`, así que GraphQL rechaza la petición antes del resolver.
   - Si `rol` llega en una variable, Apollo responde `BAD_USER_INPUT`.
   - Si llega escrito en la query, responde `GRAPHQL_VALIDATION_FAILED`, que `formatError` convierte en `BAD_USER_INPUT` (ver sección 5).
2. **Zod:** el esquema de Zod del resolver no declara `rol`. Por defecto, Zod descarta las claves que no conoce, y eso es lo que pide la dec. 7.
3. **Service:** el resolver arma la lista de cambios con nombres permitidos (`usuario`, `nombre`, `contrasena`) y nunca le pasa `rol` al service.

El único camino para cambiar un rol es `cambiarRol`, que además compara `usuarioId` con el id del usuario de la sesión (dec. 26).

### 4. Mensajes de error (dec. 30)
Los mensajes son fijos por código:

| `extensions.code` | Mensaje |
|---|---|
| `UNAUTHENTICATED` | "Necesitás iniciar sesión." |
| `FORBIDDEN` | "No tenés permisos para esta operación." |
| `BAD_USER_INPUT` | "Los datos enviados no son válidos." |
| `NOT_FOUND` | "El recurso no existe." |
| `TOO_MANY_REQUESTS` | "Demasiados intentos. Probá más tarde." |
| `INTERNAL_SERVER_ERROR` | "Error interno." |

Ningún mensaje repite valores, nombres de campos ni tipos de la entrada, para no reflejar contenido del cliente (VUL-06) ni describir el esquema interno. Los dos primeros son los textos que ya usa el REST (`src/middleware/auth.ts`).

### 5. `formatError` (dec. 31)
`seguridad.ts` exporta el `formatError` que se le pasa a Apollo Server:
- `GRAPHQL_VALIDATION_FAILED` se convierte en `BAD_USER_INPUT`, con el mensaje fijo de la sección 4.
- Los errores con un código esperado (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`) se devuelven con su código y su mensaje fijo.
- Cualquier otro error se convierte en `INTERNAL_SERVER_ERROR` con el mensaje "Error interno.", y el detalle se registra solo en el log del servidor.
- La respuesta nunca incluye `stacktrace` ni texto de SQL.

Alternativa descartada: dejar el código de Apollo tal cual. `GRAPHQL_VALIDATION_FAILED` no está en la lista de códigos de AGENTS.md, y su mensaje nombra campos y tipos del esquema.

### 6. Tests de este change: solo unitarios
Los tests de este change son unitarios y cubren `requerirSesion`, `requerirRol`, `tieneRol` y `formatError`. Llaman a las funciones con contextos y errores armados en el test. No levantan Apollo ni usan la base de datos, así que no importan `tests/helpers.ts`, que abre el pool de PostgreSQL. Van en un archivo nuevo en `tests/`, que se agrega al script `npm test`.

Los tests de punta a punta de cada operación se escriben en el change del resolver correspondiente, y citan los requisitos de `specs/autorizacion/spec.md`.
- Alternativa descartada: montar Apollo y los resolvers en este change. Mezcla la autorización con el resto de la funcionalidad y agranda el alcance.

## Risks / Trade-offs

- [Convertir todo `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT` también afecta a queries mal escritas (por ejemplo, un campo inexistente)] → se acepta: igual es entrada inválida del cliente, y el mensaje fijo no revela el esquema.
- [`Mesa.pedidos` es `[Pedido!]!`: su error sube hasta `Pedido.mesa`, que es nullable, así que `mesa` llega en `null`] → es el comportamiento esperado, y se documenta para que no se lea como un bug.
- [Hasta que existan los resolvers, los tests unitarios no prueban que cada operación llame a la función correcta] → cada change de resolver incluye sus tests de punta a punta.
- [Los tests comparten la base de desarrollo] → este change no agrega tests que escriban en la base.

## Open Questions

- **Verificación del requisito de lista vacía de `pedidos`:** necesita una base sin pedidos. La base de test separada se decide en el área E. Hasta entonces no se usa `NODE_ENV=test` ni `TRUNCATE` sobre la base de desarrollo, y esa verificación queda pendiente.
