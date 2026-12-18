# administracion-usuarios Specification

## Purpose
Define el cambio de la contraseña propia y la edición de usuarios por GraphQL, la regla de contraseña que también rige en el REST, y el cierre de sesiones cuando cambian la contraseña o los datos de un usuario.

## Requirements

### Requirement: Permisos de las operaciones de usuarios
`cambiarMiContrasena` SHALL ejecutarse con sesión y cualquier rol (dec. 29), y `actualizarUsuario` solo con rol ADMIN. Sin sesión, la API MUST responder `extensions.code` `UNAUTHENTICATED`. `actualizarUsuario` con otro rol MUST responder `FORBIDDEN`. El control MUST hacerse antes de validar la entrada. Un rechazo MUST NOT cambiar ningún dato ni cerrar sesiones. Origen: falla 18.

#### Scenario: CA-1 rechaza cambiarMiContrasena sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `cambiarMiContrasena` con una contraseña válida, y después con una que no cumple la regla
- **THEN** cada respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y no trae datos
- **AND** ninguna contraseña cambia

#### Scenario: CA-2 rechaza actualizarUsuario sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión y un usuario existente
- **WHEN** ejecuta `actualizarUsuario` sobre ese usuario con datos válidos, y después con datos inválidos
- **THEN** cada respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y no trae datos
- **AND** el usuario no cambia

#### Scenario: CA-3 rechaza actualizarUsuario con otro rol con FORBIDDEN
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **AND** otro usuario existente
- **WHEN** ejecuta `actualizarUsuario` sobre el otro usuario y sobre sí mismo, con datos válidos y con datos inválidos
- **THEN** cada respuesta tiene un error con `extensions.code` `FORBIDDEN` y no trae datos
- **AND** ningún usuario cambia y ninguna sesión se cierra

### Requirement: Cambio de la contraseña propia
`cambiarMiContrasena` SHALL cambiar solo la contraseña del usuario de la sesión, guardar su hash y devolver ese usuario. La respuesta MUST NOT incluir la contraseña ni su hash.

#### Scenario: CA-4 cambiarMiContrasena cambia solo la contraseña propia con cualquier rol
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO, BARISTA y ADMIN
- **AND** otro usuario existente
- **WHEN** ejecuta `cambiarMiContrasena` con una contraseña válida
- **THEN** la respuesta no tiene errores
- **AND** el usuario puede iniciar sesión con la contraseña nueva, y la anterior ya no coincide con el hash guardado
- **AND** la contraseña del otro usuario no cambia

#### Scenario: CA-5 cambiarMiContrasena devuelve el usuario de la sesión
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `cambiarMiContrasena` con una contraseña válida y pide `id`, `usuario`, `nombre` y `rol`
- **THEN** la respuesta devuelve esos datos del usuario de la sesión
- **AND** la respuesta no contiene la contraseña ni un hash de bcrypt

### Requirement: Regla de contraseña
Toda contraseña nueva, en `cambiarMiContrasena` y en `actualizarUsuario`, SHALL tener entre 8 y 72 bytes en UTF-8, al menos una letra y al menos un dígito del 0 al 9 (dec. 54). MUST NOT ser igual al usuario que queda guardado, sin distinguir mayúsculas, ni a la contraseña actual del usuario. Si no cumple, la API MUST responder `BAD_USER_INPUT` con el mensaje fijo de la dec. 30, sin cambiar ningún dato ni cerrar sesiones.

#### Scenario: CA-6 cambiarMiContrasena rechaza una contraseña que no cumple la regla con BAD_USER_INPUT
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `cambiarMiContrasena`, en un caso por cada contraseña: vacía, de 7 bytes, de 73 bytes con menos de 72 caracteres, solo con letras, solo con dígitos, igual a su usuario con otras mayúsculas e igual a su contraseña actual
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y el mensaje "Los datos enviados no son válidos.", y no trae datos
- **AND** la contraseña no cambia y la sesión sigue activa

#### Scenario: CA-7 acepta los extremos de la regla
- **GIVEN** un usuario con sesión
- **WHEN** ejecuta `cambiarMiContrasena` con una contraseña de 8 bytes, y después, con una sesión nueva, con una de 72 bytes que tiene letras de dos bytes
- **THEN** las dos respuestas no tienen errores
- **AND** el usuario puede iniciar sesión con la última

### Requirement: Cierre de sesiones al cambiar la contraseña propia
Un `cambiarMiContrasena` aceptado SHALL cerrar todas las sesiones del usuario, incluida la de la petición, después de guardar. La respuesta MUST llegar igual. Las sesiones de otros usuarios MUST NOT cerrarse.

#### Scenario: CA-8 cambiarMiContrasena cierra todas las sesiones del usuario
- **GIVEN** un usuario con dos sesiones activas, y otro usuario con sesión
- **WHEN** ejecuta `cambiarMiContrasena` con una de sus sesiones y una contraseña válida
- **THEN** la respuesta devuelve el usuario sin errores
- **AND** con cualquiera de sus dos cookies, `yo` es `null` y `GET /api/auth/yo` responde 401
- **AND** la sesión del otro usuario sigue activa

### Requirement: Edición de usuarios
`actualizarUsuario` SHALL guardar solo los campos presentes en `input` y devolver el usuario actualizado, sin la contraseña ni su hash. Se permite sobre el propio ADMIN. `usuario` MUST NOT ser `null`, vacío ni igual al de otro usuario. Un `nombre` `null` o vacío MUST guardarse como `null`. `contrasena` MUST cumplir la regla de contraseña. El rol MUST NOT cambiar por esta vía (dec. 5 y 7). Un `input` sin campos y un id mal formado MUST responder `BAD_USER_INPUT`, y un id inexistente, `NOT_FOUND`.

#### Scenario: CA-9 actualizarUsuario guarda el usuario y el nombre
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `actualizarUsuario` sobre ese usuario con `usuario` y `nombre` nuevos
- **THEN** la respuesta devuelve el mismo `id` y el mismo `rol`, con `usuario` y `nombre` nuevos
- **AND** la base guarda los dos valores
- **AND** el usuario puede iniciar sesión con el usuario nuevo y su contraseña de siempre

#### Scenario: CA-10 actualizarUsuario guarda un nombre null o vacío como null
- **GIVEN** un ADMIN con sesión y dos usuarios con nombre
- **WHEN** ejecuta `actualizarUsuario` con `nombre: null` sobre uno y con `nombre: ""` sobre el otro
- **THEN** las dos respuestas devuelven `nombre` `null`
- **AND** la base guarda `NULL` en los dos

#### Scenario: CA-11 actualizarUsuario cambia la contraseña de otro usuario
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `actualizarUsuario` sobre ese usuario con una `contrasena` válida
- **THEN** la respuesta no tiene errores ni contiene un hash de bcrypt
- **AND** el usuario puede iniciar sesión con la contraseña nueva, y la anterior ya no coincide con el hash guardado

#### Scenario: CA-12 actualizarUsuario rechaza una contraseña que no cumple la regla con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `actualizarUsuario` sobre ese usuario con cada contraseña de CA-6, y con una igual al `usuario` nuevo enviado en el mismo `input`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** el usuario no cambia, tampoco el `usuario` ni el `nombre` enviados junto con la contraseña

#### Scenario: CA-13 actualizarUsuario se permite sobre el propio ADMIN con la misma regla
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `actualizarUsuario` sobre sí mismo con su contraseña actual, y después con una contraseña nueva válida
- **THEN** la primera respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`, y no cambia nada
- **AND** la segunda no tiene errores, guarda la contraseña y cierra todas sus sesiones, incluida la de la petición

#### Scenario: CA-14 actualizarUsuario no acepta el rol
- **GIVEN** un ADMIN con sesión y otro usuario con rol CLIENTE
- **WHEN** ejecuta `actualizarUsuario` con `rol: ADMIN` dentro de `input`, escrito en la consulta y en una variable
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** el usuario sigue con rol CLIENTE

#### Scenario: CA-15 actualizarUsuario rechaza un usuario inexistente con NOT_FOUND
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `actualizarUsuario` con un `id` que no existe y un `input` válido
- **THEN** la respuesta tiene un error con `extensions.code` `NOT_FOUND` y no trae datos
- **AND** ningún usuario cambia y ninguna sesión se cierra

#### Scenario: CA-16 actualizarUsuario rechaza un id mal formado con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `actualizarUsuario` con un `id` mal formado: `abc`, `0`, `-1`, `1.5`, `1e1`, vacío y `2147483648`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

#### Scenario: CA-17 actualizarUsuario rechaza un input vacío con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `actualizarUsuario` sobre ese usuario con `input: {}`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

#### Scenario: CA-18 actualizarUsuario rechaza un usuario null o vacío con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `actualizarUsuario` sobre ese usuario con `usuario: null`, y después con `usuario: ""`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** el usuario no cambia

#### Scenario: CA-19 actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y dos usuarios
- **WHEN** ejecuta `actualizarUsuario` sobre uno con el `usuario` del otro
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** ninguno de los dos cambia

### Requirement: Cierre de sesiones al editar un usuario
Un `actualizarUsuario` aceptado SHALL cerrar todas las sesiones del usuario afectado si cambia `usuario`, `nombre` o `contrasena`, después de guardar, con el mismo criterio que la dec. 44. Las sesiones de otros usuarios MUST NOT cerrarse. Una operación rechazada, en `actualizarUsuario` o en `cambiarMiContrasena`, MUST NOT cerrar ninguna.

#### Scenario: CA-20 actualizarUsuario cierra las sesiones del usuario afectado
- **GIVEN** un ADMIN con sesión, otro usuario con dos sesiones activas y un tercer usuario con sesión
- **WHEN** el ADMIN cambia el `usuario` del otro usuario, y en otros casos el `nombre` o la `contrasena`
- **THEN** en cada caso, las dos sesiones del usuario afectado ya no existen
- **AND** la sesión del ADMIN y la del tercer usuario siguen activas

#### Scenario: CA-21 una operación rechazada no cierra sesiones
- **GIVEN** un usuario con sesión activa y un ADMIN con sesión
- **WHEN** el usuario ejecuta `cambiarMiContrasena` con una contraseña que no cumple la regla
- **AND** el ADMIN ejecuta `actualizarUsuario` sobre ese usuario con una contraseña que no cumple la regla, con un `usuario` repetido y con un `input` vacío, y sobre un id inexistente
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`, o `NOT_FOUND` en el id inexistente
- **AND** las dos sesiones siguen activas

### Requirement: Regla y cierre de sesiones en el REST
Mientras exista el REST, `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id` SHALL aplicar la misma regla de contraseña, las mismas reglas de `username` y `nombre`, y el mismo cierre de sesiones, porque usan el mismo service (dec. 54). Un rechazo MUST responder 400 sin cambiar datos ni cerrar sesiones.

#### Scenario: CA-22 POST /api/admin/cambiar-contrasena aplica la regla y cierra las sesiones
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **WHEN** envía una contraseña de 7 bytes, una solo con letras y una igual a la actual
- **THEN** cada respuesta tiene estado 400, la contraseña no cambia y la sesión sigue activa
- **WHEN** después envía una contraseña válida
- **THEN** la respuesta tiene estado 200 y sus sesiones ya no existen

#### Scenario: CA-23 PUT /api/admin/usuarios/:id aplica las reglas y cierra las sesiones
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido, y otro usuario con sesión
- **WHEN** el ADMIN envía, en un caso por cada uno, un `password` que no cumple la regla, un `username` repetido, un `username` vacío y un cuerpo sin cambios
- **THEN** cada respuesta tiene estado 400, el usuario no cambia y su sesión sigue activa
- **WHEN** después envía un `nombre` nuevo
- **THEN** la respuesta tiene estado 200 y la sesión del otro usuario ya no existe
