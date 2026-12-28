# administracion Specification

## Purpose
Define las operaciones de administración de la funcionalidad 9 por GraphQL (usuarios, cambio de rol, reporte por origen y prueba de conexión), reservadas a ADMIN, y quita el hash de la contraseña de las respuestas REST de usuarios.

Todo error de GraphQL lleva el mensaje fijo de su código (dec. 30) y no repite la entrada.

## Requirements

### Requirement: Operaciones reservadas a ADMIN
`usuarios`, `cambiarRol`, `reportePorOrigen` y `probarConexion` SHALL ejecutarse solo con rol ADMIN. Sin sesión, la API MUST responder `extensions.code` `UNAUTHENTICATED`; con otro rol, `FORBIDDEN`. El control MUST hacerse antes de validar la entrada. Origen: falla 18.

#### Scenario: CA-1 rechaza las operaciones de administración sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta cada una de las cuatro operaciones con datos válidos, y las que tienen argumentos también con datos inválidos
- **THEN** cada respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y no trae datos
- **AND** no cambia ningún rol ni se ejecuta ningún ping

#### Scenario: CA-2 rechaza las operaciones de administración con otro rol con FORBIDDEN
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **WHEN** ejecuta cada una de las cuatro operaciones con datos válidos, y las que tienen argumentos también con datos inválidos
- **THEN** cada respuesta tiene un error con `extensions.code` `FORBIDDEN` y no trae datos
- **AND** no cambia ningún rol ni se ejecuta ningún ping

### Requirement: Listado de usuarios
La query `usuarios` SHALL devolver todos los usuarios ordenados por id ascendente, con `id`, `usuario`, `nombre` y `rol`. La contraseña y su hash MUST NOT poder consultarse. Origen: falla 11.

#### Scenario: CA-3 usuarios devuelve todos los usuarios con su rol
- **GIVEN** un ADMIN con sesión
- **AND** usuarios con cada rol, uno de ellos sin nombre
- **WHEN** consulta `usuarios` con `id`, `usuario`, `nombre` y `rol`
- **THEN** la respuesta no tiene errores y los incluye a todos, ordenados por id
- **AND** `rol` es un valor del enum `Rol`, y `nombre` es `null` en el que no tiene nombre

#### Scenario: CA-4 rechaza pedir la contraseña con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** consulta `usuarios` con el campo `password`, y después con `contrasena`
- **THEN** las dos respuestas tienen un error con `extensions.code` `BAD_USER_INPUT` y no traen datos

### Requirement: Cambio de rol
La mutación `cambiarRol` SHALL guardar el rol nuevo de otro usuario y devolverlo actualizado. Nadie MUST poder cambiarse su propio rol: la API responde `extensions.code` `FORBIDDEN` (dec. 26). `usuarioId` MUST ser un entero entre 1 y 2147483647, escrito solo con dígitos. Origen: falla 19.

#### Scenario: CA-5 cambiarRol guarda y devuelve el rol nuevo
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `cambiarRol` sobre ese usuario, en un caso por cada rol del enum
- **THEN** cada respuesta devuelve al usuario con el rol pedido, sin errores
- **AND** la base guarda ese rol en minúsculas

#### Scenario: CA-6 un CLIENTE no puede darse el rol ADMIN
- **GIVEN** un CLIENTE con sesión
- **WHEN** ejecuta `cambiarRol` con su propio id y rol `ADMIN`
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
- **AND** su rol sigue siendo CLIENTE en la base y en `yo`

#### Scenario: CA-7 un ADMIN no puede cambiar su propio rol
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `cambiarRol` con su propio id, con rol `CLIENTE` y después con rol `ADMIN`
- **THEN** las dos respuestas tienen un error con `extensions.code` `FORBIDDEN`
- **AND** su rol no cambia

#### Scenario: CA-8 rechaza un usuario inexistente con NOT_FOUND
- **GIVEN** un ADMIN con sesión y un id que no corresponde a ningún usuario
- **WHEN** ejecuta `cambiarRol` con ese id
- **THEN** la respuesta tiene un error con `extensions.code` `NOT_FOUND`

#### Scenario: CA-9 rechaza un usuarioId mal formado con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `cambiarRol` con `usuarioId` `0`, `-1`, `abc`, `1.5`, `1e1`, vacío o `2147483648`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no cambia ningún rol

#### Scenario: CA-10 rechaza un rol fuera del enum con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** ejecuta `cambiarRol` sobre ese usuario con rol `SUPERADMIN`, y después con `admin` en minúsculas
- **THEN** las dos respuestas tienen un error con `extensions.code` `BAD_USER_INPUT`
- **AND** el rol del usuario no cambia

### Requirement: Cierre de sesiones al cambiar el rol
Un `cambiarRol` aceptado SHALL cerrar todas las sesiones del usuario afectado, también si el rol pedido es el que ya tenía (dec. 44). Las sesiones de los demás usuarios MUST seguir activas. Un `cambiarRol` rechazado MUST NOT cerrar ninguna sesión.

#### Scenario: CA-11 cambiarRol cierra todas las sesiones del usuario afectado
- **GIVEN** un usuario con rol ADMIN y dos sesiones activas
- **WHEN** otro ADMIN le cambia el rol a `CLIENTE`
- **THEN** `yo` devuelve `null` con las dos cookies del usuario afectado
- **AND** `usuarios` con esas cookies responde `extensions.code` `UNAUTHENTICATED`

#### Scenario: CA-12 cambiarRol no cierra las sesiones de otros usuarios
- **GIVEN** un ADMIN con sesión, el usuario afectado y un tercer usuario con sesión
- **WHEN** el ADMIN cambia el rol del usuario afectado
- **THEN** `yo` sigue devolviendo al ADMIN y al tercer usuario con sus cookies

#### Scenario: CA-13 un cambio de rol rechazado no cierra sesiones
- **GIVEN** un ADMIN y un CLIENTE, los dos con sesión
- **WHEN** el ADMIN intenta cambiar su propio rol y el CLIENTE intenta cambiar el rol del ADMIN
- **THEN** las dos respuestas tienen un error con `extensions.code` `FORBIDDEN`
- **AND** `yo` sigue devolviendo a cada uno con su cookie

### Requirement: Reporte por origen
La query `reportePorOrigen` SHALL devolver una fila por producto vendido que tenga variedad, ordenadas por variedad y después por producto (dec. 4). `facturado` MUST ser la suma de cantidad por precio unitario guardado en cada ítem. Los pedidos de cualquier estado MUST sumar, también los cancelados (dec. 46).

#### Scenario: CA-14 reportePorOrigen devuelve unidades y facturado por producto
- **GIVEN** un ADMIN con sesión
- **AND** dos pedidos con el mismo producto, con precios unitarios distintos, en un período sin otros pedidos
- **WHEN** consulta `reportePorOrigen` para ese período
- **THEN** la respuesta tiene una sola fila para ese producto, sin errores
- **AND** `unidades` suma las cantidades, y `facturado` suma cada cantidad por su precio unitario

#### Scenario: CA-15 los pedidos cancelados suman en el reporte
- **GIVEN** un ADMIN con sesión
- **AND** un pedido entregado y uno cancelado del mismo producto, en un período sin otros pedidos
- **WHEN** consulta `reportePorOrigen` para ese período
- **THEN** `unidades` y `facturado` suman los dos pedidos

#### Scenario: CA-16 reportePorOrigen no incluye productos sin variedad
- **GIVEN** un ADMIN con sesión
- **AND** un período cuya única venta es un producto de pastelería, sin variedad, y otro período sin pedidos
- **WHEN** consulta `reportePorOrigen` para cada período
- **THEN** las dos respuestas son una lista vacía, sin errores

### Requirement: Filtro por origen
`origen` MUST ser `Brasil`, `Colombia` o `Etiopía`; omitido o `null`, `reportePorOrigen` SHALL traer los tres. Otro valor MUST rechazarse con `extensions.code` `BAD_USER_INPUT`. Origen: falla 4.

#### Scenario: CA-17 reportePorOrigen filtra por origen
- **GIVEN** un ADMIN con sesión y ventas de los tres orígenes en un período
- **WHEN** consulta ese período con cada `origen`, después sin `origen` y después con `origen` `null`
- **THEN** cada consulta con `origen` trae solo las filas de esa variedad
- **AND** las otras dos traen las de los tres orígenes

#### Scenario: CA-18 rechaza un origen inválido con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** consulta `reportePorOrigen` con `origen` `Perú`, `brasil`, vacío o `Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

### Requirement: Período del reporte por origen
`desde` y `hasta` SHALL ser fechas existentes con formato `AAAA-MM-DD`, interpretadas en hora de Argentina (`America/Argentina/Buenos_Aires`), y filtrar por la fecha de creación del pedido con los dos días completos incluidos (dec. 10 y 46). Omitidas o `null`, ese extremo no se limita. Una fecha inválida, o `desde` posterior a `hasta`, MUST rechazarse con `extensions.code` `BAD_USER_INPUT`.

#### Scenario: CA-19 el período incluye los dos días completos en hora de Argentina
- **GIVEN** un ADMIN con sesión
- **AND** pedidos creados, en hora de Argentina, a las 00:00:00 del día `desde` y a las 23:59:59 del día `hasta`
- **AND** pedidos creados un segundo antes del primero y un segundo después del segundo
- **WHEN** consulta `reportePorOrigen` con ese `desde` y ese `hasta`
- **THEN** el reporte suma los dos primeros y no suma los otros dos

#### Scenario: CA-20 reportePorOrigen acepta un solo extremo
- **GIVEN** un ADMIN con sesión y ventas de un producto en tres días distintos
- **WHEN** consulta solo con `desde` en el segundo día, y después solo con `hasta` en el segundo día
- **THEN** la primera respuesta incluye las ventas del segundo y el tercer día, y no las del primero
- **AND** la segunda incluye las del primero y el segundo, y no las del tercero
- **AND** enviar `null` en el otro extremo da el mismo resultado que omitirlo

#### Scenario: CA-21 rechaza fechas inválidas con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** consulta `reportePorOrigen` con `desde` o `hasta` `2026-02-30`, `0000-01-01`, `16/12/2026`, `2026-12-16T00:00:00Z`, `2026-1-5`, `abc` o vacío, y después con `desde` posterior a `hasta`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

### Requirement: Prueba de conexión con lista blanca
La mutación `probarConexion` SHALL ejecutar el ping sin shell y solo contra los hosts de la lista blanca: `proveedor.origen.com` y `127.0.0.1`, comparados de forma exacta (dec. 43). Cualquier otro valor MUST rechazarse con `extensions.code` `BAD_USER_INPUT`, sin ejecutar ningún proceso. El ping MUST terminar en 10 segundos como máximo. Un host permitido que no responde no es un error de GraphQL: el motivo va en `error` de `ResultadoPing` (dec. 8). Origen: falla 20.

#### Scenario: CA-22 probarConexion devuelve el resultado del ping
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `probarConexion` con `127.0.0.1`
- **THEN** la respuesta no tiene errores
- **AND** `comando` es `ping -c 3 127.0.0.1`, `salida` trae la salida del ping y `error` es `null`

#### Scenario: CA-23 rechaza un host fuera de la lista con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `probarConexion` con `db`, `app`, `localhost`, `10.89.0.1`, `PROVEEDOR.ORIGEN.COM`, `127.0.0.1` con un espacio al final o un texto vacío
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ningún ping

#### Scenario: CA-24 rechaza un comando inyectado con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `probarConexion` con `127.0.0.1; echo marca`, `127.0.0.1 && id`, `127.0.0.1 | id`, `$(id)` o `-c 100 127.0.0.1`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no repite el valor enviado
- **AND** no se ejecuta ningún proceso

#### Scenario: CA-25 corta un ping que supera el tiempo máximo
- **GIVEN** un ADMIN con sesión y un ping a un host permitido que no termina
- **WHEN** se cumple el tiempo máximo
- **THEN** el proceso se termina
- **AND** la respuesta no tiene errores, y `error` de `ResultadoPing` indica que se superó el tiempo máximo

### Requirement: Respuestas REST de usuarios sin hash
`GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` MUST NOT devolver la contraseña ni su hash (dec. 45). Los demás campos y el estado HTTP SHALL seguir igual. Origen: falla 11.

#### Scenario: CA-26 GET /api/admin/usuarios no devuelve el hash
- **GIVEN** un ADMIN con sesión
- **WHEN** consulta `GET /api/admin/usuarios`
- **THEN** la respuesta tiene estado 200, y cada usuario trae `id`, `username`, `rol`, `nombre` y `creado_en`
- **AND** ninguno trae `password`, y la respuesta no contiene ningún hash de bcrypt

#### Scenario: CA-27 PUT /api/admin/usuarios/:id no devuelve el hash
- **GIVEN** un ADMIN con sesión y otro usuario
- **WHEN** le cambia el nombre, y después la contraseña, por `PUT /api/admin/usuarios/:id`
- **THEN** las dos respuestas tienen estado 200 y los mismos campos que en CA-26, sin `password` ni ningún hash
- **AND** el usuario puede iniciar sesión con la contraseña nueva

#### Scenario: CA-28 POST /api/admin/cambiar-contrasena no devuelve el hash
- **GIVEN** un ADMIN con sesión
- **WHEN** cambia su contraseña por `POST /api/admin/cambiar-contrasena`
- **THEN** la respuesta tiene estado 200, con `mensaje` y `usuario`, sin `password` ni ningún hash
- **AND** la base guarda la contraseña nueva con bcrypt, y el usuario puede iniciar sesión con ella

### Requirement: Validación REST de host en las regresiones TP4
Cada prueba SHALL usar POST /api/admin/probar-conexion con sesión ADMIN verificada, mismo origen y X-CSRF-Token propio obtenido por GraphQL. MUST observar el spawn efectivo de la ruta sin ejecutar procesos reales en estos casos.

#### Scenario: CA-75 separador de comandos
- **GIVEN** el contador de invocaciones verificado y en cero
- **WHEN** se presenta el host heredado `127.0.0.1; echo INYECCION_DETECTADA`
- **THEN** recibe HTTP 400 con error `El servidor indicado no es válido.`, sin INYECCION_DETECTADA en salida ni error y con cero llamadas a spawn

#### Scenario: CA-76 encadenamiento de comandos
- **GIVEN** el contador de invocaciones verificado y en cero
- **WHEN** se presenta el host heredado `127.0.0.1 && id`
- **THEN** recibe HTTP 400 con error `El servidor indicado no es válido.`, sin `uid=` en salida ni error y con cero llamadas a spawn
