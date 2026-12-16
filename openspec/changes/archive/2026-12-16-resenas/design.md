# Design

## Context

Ver `proposal.md` (Why) y `specs/resenas/spec.md` (requisitos CA-1 a CA-25).

Estado actual (rama `feat/resenas`, desde `dev`, con `servidor-graphql`, `autorizacion-rol` y `sesion` ya mergeados):
- `/graphql` usa los resolvers de `src/graphql/resolvers/index.ts`: `Query` (`yo`), `Mutation` (`login` y `logout`) y `Usuario`. `resena.ts` existe y está vacío.
- El esquema ya declara `Resena`, `resenas`, `crearResena` y `eliminarResena`. Sin resolver, las tres operaciones responden `INTERNAL_SERVER_ERROR`, porque sus campos no admiten nulos.
- `requerirSesion(ctx)` y `requerirRol(ctx, ...roles)` (`src/graphql/seguridad.ts`) devuelven el usuario de la sesión o lanzan `UNAUTHENTICATED` o `FORBIDDEN`.
- `validar(esquema, datos)` (`src/graphql/validacion.ts`) valida con Zod y lanza `BAD_USER_INPUT`.
- `src/services/comentarios.service.ts` tiene `listar`, `crear` y `eliminar`, que usa el REST. `listar` no tiene límite. `crear` recorta el texto, acepta de 3 a 1000 caracteres y recibe el autor del cliente. `eliminar(id)` devuelve la fila borrada o `null`.
- `UsuarioSesion` es `{ id, username, rol, nombre }`, con `nombre` nullable.
- La tabla `comentarios` guarda el puntaje en `calificacion` y la fecha en `creado_en`. No tiene relación con `usuarios`.

## Goals / Non-Goals

**Goals:**
- `resenas`, `crearResena` y `eliminarResena` por GraphQL, sobre la misma tabla que usa el REST.
- Resolvers delgados: controlan la sesión o el rol, validan con Zod, llaman al service y convierten el resultado en el error con su código.
- Dejar intactas las funciones y las rutas del REST (CA-25).

**Non-Goals:**
- Cambiar `/api/comentarios`. Qué hacer con esa ruta está pendiente de revisión del grupo (propuesta de dec. 41).
- Migrar el sitio y el panel.
- Cambiar el esquema GraphQL, la base de datos o las dependencias.
- GraphQL Code Generator: los argumentos salen de los esquemas de Zod, como en `sesion`.

## Decisions

### 1. Resolvers

- `src/graphql/resolvers/resena.ts`: resolver del tipo `Resena`. El padre es un `Comentario`, la fila de la tabla.
  - `puntaje: (c) => c.calificacion`
  - `creadaEn: (c) => c.creado_en.toISOString()`
  - `id`, `autor` y `texto` se resuelven solos.
- `src/graphql/resolvers/query.ts`: `resenas`. Valida `limit` y devuelve `comentarios.listarRecientes(limit)`. No controla la sesión: es pública.
- `src/graphql/resolvers/mutation.ts`: `crearResena` y `eliminarResena` (secciones 2 y 3).
- `src/graphql/resolvers/index.ts`: agrega `Resena` al objeto `resolvers`.

### 2. `crearResena`: orden de las comprobaciones

1. **Sesión:** `const usuario = requerirSesion(ctx)`. Cualquier rol alcanza. Va primero, para que un visitante reciba `UNAUTHENTICATED` también con datos inválidos (CA-7).
2. **Validar con Zod:** sección 4. Si falla, `BAD_USER_INPUT`.
3. **Crear:** `comentarios.publicarResena(usuario, datos)` devuelve la fila creada.

El autor no es un argumento del esquema. Si el cliente lo agrega, GraphQL rechaza la operación antes de ejecutarla y `formatError` la convierte en `BAD_USER_INPUT` (CA-10, dec. 31).

### 3. `eliminarResena`: orden de las comprobaciones

1. **Rol:** `requerirRol(ctx, 'ADMIN')`. Va antes de validar el id (CA-21 y CA-22).
2. **Validar el id con Zod:** sección 4. Si falla, `BAD_USER_INPUT`, sin consultar la base (CA-24).
3. **Eliminar:** `comentarios.eliminar(id)`. Si devuelve `null`, el resolver lanza `NOT_FOUND` (CA-23). Si no, devuelve `true`.

### 4. Validación con Zod

| Entrada | Esquema | Criterios |
|---|---|---|
| `limit` | `z.number().int().min(1).max(100).nullish().transform((v) => v ?? 50)` | CA-3 a CA-5 |
| `texto` | `z.string().max(500)`, más dos `refine`: `t.trim().length > 0` y que no contenga `\u0000` | CA-11 a CA-16 |
| `puntaje` | `z.number().int().min(1).max(5)` | CA-18 y CA-19 |
| `id` | `z.string().regex(/^[0-9]+$/).transform(Number).pipe(z.number().min(1).max(2147483647))` | CA-24 |

- **Conteo Unicode (dec. 42):** `max(500)` de Zod 4.6.7 ya cuenta puntos de código en los textos. Comprobado: acepta 500 emojis (1000 unidades UTF-16) y rechaza 501. No hace falta código propio. La versión de Zod está fija, y CA-14 avisa si una actualización lo cambia.
- **Sin `z.string().trim()`:** Zod devolvería el texto recortado, y hay que guardarlo tal cual (CA-15). El recorte se usa solo dentro del `refine`.
- **`limit` `null`:** el valor por defecto del esquema cubre solo el argumento omitido. Con `null` explícito llega `null` al resolver, y por eso el 50 está también en Zod.
- **Máximo del id:** la columna es `SERIAL`. Un valor mayor hace fallar a PostgreSQL (error 22003) y saldría como `INTERNAL_SERVER_ERROR`. Es el mismo criterio que `gestion-pedidos`.
- **Puntaje 4.5 o `"5"`:** los rechaza GraphQL al convertir el `Int`, antes del resolver, también como variables. Comprobado: responden `BAD_USER_INPUT` con el mensaje fijo. Zod cubre el rango.

Los mensajes los fija `formatError` según el código (dec. 30).

### 5. Service

En `src/services/comentarios.service.ts` se agregan dos funciones para GraphQL. `listar`, `crear` y `eliminar` no se modifican.

- `listarRecientes(limite: number): Promise<Comentario[]>`: `SELECT id, autor, texto, calificacion, creado_en FROM comentarios ORDER BY id DESC LIMIT $1`.
- `publicarResena(usuario: UsuarioSesion, { texto, puntaje }): Promise<Comentario>`: calcula el autor e inserta con parámetros, sin recortar el texto.
  - El autor es `usuario.nombre`, o `usuario.username` si el nombre es nulo, vacío o de solo espacios (dec. 21).
  - El cálculo va en el service porque es una regla de negocio.

`eliminarResena` reutiliza `eliminar(id)`: ya es parametrizada y distingue la reseña inexistente. Duplicarla no agrega nada.

**Alternativa descartada:** reutilizar `crear`. Recorta el texto, rechaza los de 1 y 2 caracteres y limita el autor a 40, así que contradice CA-11 y CA-15. Cambiarla modificaría el REST.

El service no conoce GraphQL ni vuelve a validar: recibe datos ya validados por el resolver.

### 6. Tests

Dos archivos, con `node:test` y la app real. Los tests se nombran `CA-N: <comportamiento>`, uno por criterio.
- `tests/resenas.test.ts` (`npm test`): CA-1 a CA-4, CA-6, CA-8, CA-9, CA-11, CA-14, CA-15, CA-18, CA-20, CA-23 y CA-25.
- `tests/seguridad-resenas-graphql.test.ts` (`test:seguridad`): CA-5, CA-7, CA-10, CA-12, CA-13, CA-16, CA-17, CA-19, CA-21, CA-22 y CA-24.

Cómo se arman:
- **Sesiones:** con `sesiones.set(sid, { usuario, … })`, como en `tests/autorizacion.test.ts`. El autor y el rol salen de la sesión y la tabla no se relaciona con `usuarios`, así que no hace falta crear usuarios ni hacer logins. Así se prueban los cuatro roles y los nombres vacíos sin sumar intentos al límite de login.
- **Datos:** la base es la misma que usa la app. Cada archivo usa autores propios y borra sus filas al terminar, por autor.
- **Límite (CA-3 y CA-4):** se insertan 101 filas con una sola consulta y se comparan los ids recibidos con los últimos insertados. No depende de las reseñas que ya existan.
- **"No se crea ninguna reseña":** se compara la cantidad de filas de `comentarios` antes y después.

## Risks / Trade-offs

- **El REST permite saltear las reglas nuevas** (proposal, Riesgos). Pendiente de revisión del grupo.
- **Filas con nulos:** una fila con `autor`, `texto`, `calificacion` o `creado_en` nulo dentro del `limit` hace fallar toda la query con `INTERNAL_SERVER_ERROR`. No se cambia la base; se anota en el PR.
- **El nombre del autor es el que tenía la sesión al iniciarse.** Si cambia después, las reseñas usan el anterior hasta el próximo login. Es lo que fija la dec. 21.
- **Caracteres invisibles:** `trim()` no considera espacio a algunos, como U+200B. Un texto formado solo por ellos se acepta. Se acepta el riesgo: no afecta la seguridad.
- **Unicode mal formado:** un sustituto UTF-16 suelto (`\ud800`) se guarda como `�`, porque UTF-8 no lo puede representar. Es la única entrada aceptada que no se guarda tal cual.
- **Sin límite de publicaciones:** un usuario con sesión puede publicar muchas reseñas, hasta 5 por operación (dec. 36). Está fuera de alcance.
- **`package.json`:** `infra-testing` también va a cambiar los scripts de test. Quien integre segundo tiene que conservar los dos archivos de este change.

## Open Questions

- **Dec. 41 (REST de reseñas):** pendiente de revisión del grupo. No bloquea este change. Si se decide cambiar el REST, se corrigen `proposal.md` y CA-25.
