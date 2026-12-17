# resenas Specification

## Purpose
Define la consulta, la publicación y la eliminación de reseñas por GraphQL en la API de Cafetería Origen, con el autor tomado de la sesión, el texto y el listado acotados y la eliminación solo para ADMIN.

Todo error lleva el mensaje fijo de su código (dec. 30) y no repite la entrada.

## Requirements

### Requirement: Consulta pública de reseñas
La query `resenas` SHALL ejecutarse sin sesión y devolver las reseñas de la más nueva a la más vieja (id descendente), con `creadaEn` en formato ISO 8601. `limit` MUST ser un entero entre 1 y 100; omitido o `null` vale 50 (dec. 9). Fuera de ese rango, la API MUST rechazar la consulta con `extensions.code` `BAD_USER_INPUT`. Origen: falla 28.

#### Scenario: CA-1 resenas sin sesión devuelve los datos de cada reseña
- **GIVEN** un visitante sin sesión
- **AND** existe una reseña
- **WHEN** consulta `resenas` con `id`, `autor`, `texto`, `puntaje` y `creadaEn`
- **THEN** la respuesta no tiene errores
- **AND** incluye esa reseña con sus valores, y `creadaEn` es una fecha ISO 8601

#### Scenario: CA-2 resenas devuelve primero las más nuevas
- **GIVEN** varias reseñas creadas una después de otra
- **WHEN** se consulta `resenas`
- **THEN** llegan ordenadas por id descendente

#### Scenario: CA-3 resenas sin limit o con limit null devuelve 50
- **GIVEN** más de 50 reseñas
- **WHEN** se consulta `resenas` sin `limit`, y después con `limit` `null`
- **THEN** las dos respuestas tienen las 50 reseñas más nuevas
- **AND** ninguna tiene errores

#### Scenario: CA-4 resenas acepta limit 1 y 100
- **GIVEN** más de 100 reseñas
- **WHEN** se consulta `resenas` con `limit` 1, y después con `limit` 100
- **THEN** las respuestas tienen 1 y 100 reseñas, sin errores

#### Scenario: CA-5 rechaza limit 0, -1 y 101 con BAD_USER_INPUT
- **GIVEN** un visitante sin sesión
- **WHEN** consulta `resenas` con `limit` 0, -1 o 101
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no incluye ninguna reseña

### Requirement: Publicación con sesión
La mutación `crearResena` SHALL ejecutarse con sesión y cualquier rol, y devolver la reseña creada. Sin sesión, la API MUST rechazarla con `extensions.code` `UNAUTHENTICATED`, antes de validar la entrada.

#### Scenario: CA-6 crearResena con cualquier rol crea la reseña
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO, BARISTA y ADMIN
- **WHEN** ejecuta `crearResena` con texto y puntaje válidos
- **THEN** la respuesta no tiene errores y devuelve la reseña con ese texto y ese puntaje
- **AND** `resenas` la incluye

#### Scenario: CA-7 rechaza crearResena sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `crearResena` con datos válidos, y después con un texto vacío y puntaje 0
- **THEN** las dos respuestas tienen un error con `extensions.code` `UNAUTHENTICATED`
- **AND** no se crea ninguna reseña

### Requirement: Autor tomado de la sesión
El autor de la reseña SHALL ser el nombre del usuario de la sesión, o su username si no tiene nombre (dec. 21). Un nombre vacío o de solo espacios MUST tratarse como ausente. El cliente MUST NOT poder indicar el autor.

#### Scenario: CA-8 el autor es el nombre del usuario de la sesión
- **GIVEN** un usuario con sesión y con nombre
- **WHEN** ejecuta `crearResena` con datos válidos
- **THEN** `autor` es su nombre

#### Scenario: CA-9 el autor es el username si el usuario no tiene nombre
- **GIVEN** un usuario con sesión y con nombre nulo, vacío o de solo espacios
- **WHEN** ejecuta `crearResena` con datos válidos
- **THEN** `autor` es su username

#### Scenario: CA-10 rechaza un autor enviado por el cliente con BAD_USER_INPUT
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con datos válidos y un argumento `autor`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se crea ninguna reseña

### Requirement: Validación y guardado del texto
El texto MUST tener al menos un carácter que no sea espacio y como máximo 500 caracteres, contando todo lo enviado, también los espacios de los extremos (dec. 24 y 42). Los caracteres SHALL contarse en puntos de código Unicode. El texto MUST NOT contener el carácter nulo (U+0000). Si no cumple, la API MUST rechazarlo con `extensions.code` `BAD_USER_INPUT`. Un texto aceptado SHALL guardarse y devolverse tal cual se envió. Origen: VUL-11 en `VULNERABILIDADES.md`.

#### Scenario: CA-11 acepta textos de 1 y de 500 caracteres
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con un texto de 1 carácter, y después con uno de 500
- **THEN** las dos reseñas se crean, sin errores

#### Scenario: CA-12 rechaza un texto vacío o de solo espacios con BAD_USER_INPUT
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con un texto vacío, o formado solo por espacios, tabulaciones o saltos de línea
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se crea ninguna reseña

#### Scenario: CA-13 rechaza un texto de 501 caracteres con BAD_USER_INPUT
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con un texto de 501 caracteres
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se crea ninguna reseña

#### Scenario: CA-14 cuenta los caracteres en puntos de código Unicode
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con 500 emojis de un punto de código cada uno, y después con 501
- **THEN** la reseña de 500 se crea
- **AND** la de 501 se rechaza con `extensions.code` `BAD_USER_INPUT` y no se crea

#### Scenario: CA-15 los espacios de los extremos cuentan para el máximo y se guardan
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con un texto que tiene espacios y saltos de línea en los extremos y suma 500 caracteres en total
- **THEN** la reseña se crea y el texto guardado es idéntico al enviado
- **AND** el mismo texto con un espacio más al final se rechaza con `extensions.code` `BAD_USER_INPUT` y no se crea

#### Scenario: CA-16 rechaza un texto con el carácter nulo con BAD_USER_INPUT
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con un texto que contiene U+0000
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se crea ninguna reseña

#### Scenario: CA-17 guarda como texto literal el marcado y el SQL
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con un texto que incluye `<script>`, comillas y `'); DROP TABLE comentarios; --`
- **THEN** la reseña se crea y el texto vuelve idéntico al enviado
- **AND** las reseñas anteriores siguen existiendo

### Requirement: Validación del puntaje
El puntaje MUST ser un entero entre 1 y 5. Si no cumple, la API MUST rechazarlo con `extensions.code` `BAD_USER_INPUT`.

#### Scenario: CA-18 acepta puntaje 1 y 5
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con `puntaje` 1, y después con `puntaje` 5
- **THEN** las dos reseñas se crean con ese puntaje, sin errores

#### Scenario: CA-19 rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `crearResena` con `puntaje` 0, 6, -1, 4.5 o `"5"`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se crea ninguna reseña

### Requirement: Eliminación restringida a ADMIN
La mutación `eliminarResena` SHALL ejecutarse solo con sesión y rol ADMIN, y devolver `true`. Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. La sesión y el rol MUST controlarse antes de validar el id. El id MUST estar formado solo por dígitos decimales, con un valor entre 1 y 2147483647; si no, `BAD_USER_INPUT`. Si la reseña no existe: `NOT_FOUND`.

#### Scenario: CA-20 eliminarResena con rol ADMIN borra la reseña
- **GIVEN** un usuario con sesión y rol ADMIN
- **AND** existe una reseña
- **WHEN** ejecuta `eliminarResena` con su id
- **THEN** `eliminarResena` devuelve `true` y la respuesta no tiene errores
- **AND** la reseña ya no está en la base

#### Scenario: CA-21 rechaza eliminarResena sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **AND** existe una reseña
- **WHEN** ejecuta `eliminarResena` con su id, y después con el id `abc`
- **THEN** las dos respuestas tienen un error con `extensions.code` `UNAUTHENTICATED`
- **AND** la reseña sigue en la base

#### Scenario: CA-22 rechaza eliminarResena con otro rol con FORBIDDEN
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **AND** existe una reseña
- **WHEN** ejecuta `eliminarResena` con su id, y después con el id `abc`
- **THEN** las dos respuestas tienen un error con `extensions.code` `FORBIDDEN`
- **AND** la reseña sigue en la base

#### Scenario: CA-23 rechaza un id sin reseña con NOT_FOUND
- **GIVEN** un usuario con sesión y rol ADMIN
- **WHEN** ejecuta `eliminarResena` con el id de una reseña ya eliminada
- **THEN** la respuesta tiene un error con `extensions.code` `NOT_FOUND`

#### Scenario: CA-24 rechaza un id mal formado con BAD_USER_INPUT
- **GIVEN** un usuario con sesión y rol ADMIN
- **WHEN** ejecuta `eliminarResena` con el id `0`, `-1`, `abc`, `1.5`, `1e1`, vacío o `2147483648`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se elimina ninguna reseña

### Requirement: REST de reseñas sin cambios
Leer y publicar por `/api/comentarios` SHALL conservar su comportamiento: autor enviado por el cliente y texto de 3 a 1000 caracteres, medido y guardado sin los espacios de los extremos. El borrado queda fuera de este requirement: exige rol ADMIN (dec. 41, capability `resenas-rest`).

#### Scenario: CA-25 el REST mantiene sus reglas para publicar
- **GIVEN** un visitante sin sesión
- **WHEN** publica por `POST /api/comentarios` un autor propio y un texto de 501 caracteres más espacios en los extremos
- **THEN** la respuesta tiene estado 201, con ese autor y el texto sin los espacios de los extremos
- **AND** si publica un texto de 2 caracteres, la respuesta tiene estado 400
