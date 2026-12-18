# Design

## Context

Ver `proposal.md` (Why) y `specs/administracion-usuarios/spec.md` (requisitos CA-1 a CA-23).

Estado actual (`dev`, `773cc51`):
- El esquema declara `cambiarMiContrasena(nueva: String!): Usuario!` y `actualizarUsuario(id: ID!, input: ActualizarUsuarioInput!): Usuario!`. `src/graphql/resolvers/mutation.ts` no tiene sus resolvers. En el servidor real responden `INTERNAL_SERVER_ERROR` sin sesión, con ADMIN y con CLIENTE.
- `src/services/usuarios.service.ts`:
  - `actualizar(id, cambios)` arma el `SET` con las claves del objeto y guarda el hash si viene `password`. Devuelve `null` si no hay cambios y también si el usuario no existe.
  - `cambiarPassword(id, nueva)` guarda el hash sin validar nada.
  - Ninguna de las dos cierra sesiones: solo lo hace `cambiarRol` (dec. 44).
- REST:
  - `PUT /api/admin/usuarios/:id` pasa `username`, `nombre`, `rol` y `password` a `actualizar`.
  - `POST /api/admin/cambiar-contrasena` solo controla que `nueva` no esté vacía.
  - Un `username` repetido viola el `UNIQUE` de la tabla y hoy responde 500.
- Cada sesión guarda una copia de `{ id, username, nombre, rol }`.
- Los services marcan una entrada inválida con un `ErrorHttp` con `status` 400, como en `pedidos` y `reportes`. El manejador del REST responde ese estado con el mensaje. `formatError` lo convierte en `INTERNAL_SERVER_ERROR`, porque no tiene `extensions.code`.

## Goals / Non-Goals

**Goals:**
- Las dos mutaciones por GraphQL, con sus permisos.
- Una sola regla de contraseña para GraphQL y REST.
- Cerrar las sesiones cuando cambian la contraseña o los datos que la sesión copia.

**Non-Goals:**
- Cambiar el esquema, las rutas REST, la base o las dependencias.
- Pedir la contraseña actual.
- Validar las contraseñas que ya están guardadas.

## Decisions

### 1. Resolvers

Los dos siguen el orden de los demás: control de sesión o rol, después `validar(...)`, y después el service.

- `cambiarMiContrasena`:
  - Controla la sesión con `requerirSesion(ctx)`, con cualquier rol.
  - Valida con Zod `{ nueva: z.string() }`. La regla se controla en el service.
  - Llama a `usuarios.cambiarPassword(usuario.id, nueva)`.
  - Si el service devuelve `null`, el usuario de la sesión ya no existe en la base: responde `UNAUTHENTICATED`.
- `actualizarUsuario`:
  - Controla el rol con `requerirRol(ctx, 'ADMIN')`.
  - Valida `id` con `esquemaId`, el mismo de `cambiarRol`.
  - En `input`, Zod distingue un campo omitido de uno en `null`. `usuario` y `contrasena`, si vienen, son textos: `null` es `BAD_USER_INPUT`. `nombre` admite `null`. El input tiene que traer al menos un campo.
  - Traduce los nombres del esquema a las columnas, solo para los campos presentes: `usuario` a `username`, `nombre` a `nombre` y `contrasena` a `password`.
  - Llama a `usuarios.actualizar(id, cambios)`. Si devuelve `null`, responde `NOT_FOUND`.
- `rol` ya lo rechaza el esquema, porque no está en `ActualizarUsuarioInput`. Zod además descarta las claves que no conoce (design de `autorizacion-rol`).

Los errores de entrada del service se traducen con un ayudante en `src/graphql/validacion.ts`. Un `ErrorDatosInvalidos` pasa a `GraphQLError` con `BAD_USER_INPUT`. Cualquier otro error sigue igual. El mensaje que ve el cliente de GraphQL lo fija `formatError` (dec. 30), como se explica en la sección 2.

### 2. Errores de entrada

`src/services/errores.ts`, nuevo, define `ErrorDatosInvalidos`, que extiende `Error` con `status` 400. Lo lanza el service, y el mismo error llega por dos caminos.

**GraphQL:** el ayudante de la sección 1 lo convierte en `BAD_USER_INPUT`, y `formatError` reemplaza el mensaje por el fijo del código (dec. 30). El cliente siempre recibe "Los datos enviados no son válidos.", sin importar el motivo (CA-6). El mensaje del service no llega al cliente.

**REST:** el manejador de errores responde estado 400 con el mensaje del service, como hoy con `ErrorHttp`. Los mensajes del service se ven solo en el REST. Son fijos, en castellano, y no repiten la entrada:
- Contraseña que no cumple la regla: "La contraseña nueva no cumple los requisitos." Es uno solo para todas las reglas.
- `username` `null` o vacío: "El usuario no es válido."
- `username` repetido: "Ya existe un usuario con ese nombre de usuario."
- `nombre` que no es texto ni `null`: "El nombre no es válido."
- Sin cambios: "No hay cambios para guardar."

### 3. Regla de contraseña (dec. 54)

La regla va en una función del service que recibe la contraseña nueva, el usuario que va a quedar guardado y el hash actual:
1. La longitud se mide en bytes con `Buffer.byteLength(nueva, 'utf8')` y tiene que estar entre 8 y 72.
2. Tiene que tener una letra (`\p{L}`) y un dígito (`[0-9]`).
3. `nueva.toLowerCase()` tiene que ser distinta de `usuario.toLowerCase()`.
4. `bcrypt.compare(nueva, hashActual)` tiene que ser falso.

Los controles 1 a 3 se hacen antes que el 4, para no gastar un `compare` en una contraseña que ya no cumple. La contraseña no se recorta ni se normaliza.

**Por qué en bytes:** bcrypt usa solo los primeros 72 bytes. Si se contaran caracteres, una contraseña con ñ o tildes podría superar los 72 bytes y el resto se ignoraría sin aviso.

### 4. Service

- `cambiarPassword(id, nueva)`:
  - Lee `username` y `password` del usuario, y devuelve `null` si no existe.
  - Aplica la regla, guarda el hash y, después de guardar, llama a `cerrarSesionesDe(id)`.
  - La usan GraphQL y REST.
- `actualizar(id, cambios)`:
  - Acepta solo las claves `username`, `nombre`, `rol` y `password`, y descarta las demás. El `SET` se arma con esa lista fija, y los valores van siempre como parámetros.
  - Sin cambios, lanza `ErrorDatosInvalidos`.
  - `username` `null` o vacío: `ErrorDatosInvalidos`.
  - `nombre` `null` o vacío: se guarda `null`.
  - `nombre` que no es texto ni `null`: `ErrorDatosInvalidos`.
  - Si viene `password`, lee el usuario (`null` si no existe) y aplica la regla con el `username` que va a quedar guardado.
  - Un `23505` (violación de `UNIQUE`) se traduce a `ErrorDatosInvalidos`.
  - Después de guardar, si cambió `username`, `nombre` o `password`, llama a `cerrarSesionesDe(id)`. Un cambio solo de `rol` no cierra sesiones acá: `cambiarRol` las cierra por su cuenta (dec. 44), y el REST queda como hoy.
- Un rechazo no cierra ninguna sesión, porque el cierre va después de guardar.

### 5. Sesiones

- **Qué cierra `cerrarSesionesDe`:** todas las sesiones del usuario, también la de la petición.
- **Qué ve quien cambió su contraseña:** `cambiarMiContrasena` devuelve el usuario igual. La respuesta no vence la cookie, porque el servidor ya no reconoce ese `sid`. En la siguiente petición, `yo` es `null` y el REST responde 401.
- **Alternativa descartada:** conservar la sesión de la petición. La dec. 54 elige cerrarlas todas, que es más simple.

### 6. REST

Las rutas no cambian: los cambios llegan por el service.

- `PUT /api/admin/usuarios/:id`:
  - Responde 400 en vez de 404 si el cuerpo no trae cambios, y 400 en vez de 500 si el `username` está repetido.
  - Si cambia `username`, `nombre` o `password`, cierra las sesiones del usuario.
- `POST /api/admin/cambiar-contrasena`:
  - Responde 400 si la contraseña no cumple la regla.
  - Cierra todas las sesiones del usuario. La página actual del panel (`admin.js`), que usa esta ruta, pierde su sesión y tiene que volver a iniciarla.

### 7. Tests

Dos archivos nuevos, con `node:test` y la app real. Cada test se nombra `CA-N: <comportamiento>`.
- `tests/administracion-usuarios.test.ts` (`npm test`): CA-4, CA-5, CA-7 a CA-11, CA-13 y CA-20. Son 9.
- `tests/seguridad-administracion-usuarios.test.ts` (`test:seguridad`): CA-1 a CA-3, CA-6, CA-12 y CA-14 a CA-23, salvo CA-20. Son 14.

Cómo se arman:
- **Usuarios:** se insertan por SQL con nombres `sec_usr_*` y el hash de bcrypt. Se borran en `before` y en `after`. Los nombres de usuario tienen letras y dígitos, para poder probar "igual al usuario" sin chocar con las demás reglas.
- **Sesiones:** se arman en el `Map` `sesiones` con el id real de cada usuario, porque el service lee la base y cierra por id.
- **Contraseña nueva:** se comprueba con un `login` exitoso.
- **Contraseña anterior:** se comprueba con `bcrypt.compare` contra el hash guardado. Un login fallido suma un intento al límite compartido (dec. 35).
- **Errores de GraphQL:** se comparan con el mensaje fijo de `formatError`. Los del REST, con su estado 400.
- **CA-7:** usa letras de dos bytes. Por ejemplo, `a1` seguido de 35 `ñ` son 37 caracteres y 72 bytes; con una letra más son 73 bytes y se rechaza.

La referencia `approved-node-selections.json` pasa de 10 a 11 en `functional`, de 12 a 13 en `security` y de 24 a 26 en `root`.

## Risks / Trade-offs

- **No se pide la contraseña actual:** con una sesión ajena se puede cambiar la contraseña, y eso además cierra la sesión del dueño. Pedirla exige cambiar el esquema y una spec aprobada.
- **Igual a la actual:** un intento rechazado no cambia nada, y un intento aceptado cambia la contraseña. El rechazo confirma que la contraseña probada es la actual, pero eso no le da ventaja a un atacante. Para probarla ya necesita una sesión del usuario, o ser ADMIN, y con eso cualquier contraseña válida que envíe la cambia directamente, sin conocer la actual.
- **ADMIN sobre otro usuario:** con `actualizarUsuario` pasa lo mismo. Un intento rechazado no cambia nada, uno aceptado cambia la contraseña y cierra las sesiones del usuario. Un ADMIN ya puede reemplazar cualquier contraseña, así que conocer la actual no le agrega nada.
- **Carrera:** entre leer el usuario y guardar puede entrar otro cambio. Se acepta: son operaciones de administración, poco frecuentes.
- **Panel REST:** la página actual del panel recibe 401 en la siguiente petición después de cambiar su propia contraseña.
- **Contraseñas viejas:** las que ya están guardadas y no cumplen la regla siguen sirviendo para entrar, incluidas las de la carga inicial (AUTH-13).
- **`usuario`:** no tiene reglas de longitud ni de espacios.
- **Archivos compartidos:** `mutation.ts` lo modifican otros changes, y `package.json`, `graphql-codegen`. Quien integre segundo tiene que conservar las dos partes.

## Open Questions

Ninguna.
