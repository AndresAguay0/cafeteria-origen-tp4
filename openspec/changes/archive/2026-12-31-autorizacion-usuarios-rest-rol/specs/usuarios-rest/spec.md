# Spec Delta

## Purpose

Define cómo se cambia un rol por la ruta REST `PUT /api/admin/usuarios/:id`, mientras siga montada, para que no permita saltear el control del propio rol ni el cierre de sesiones de `cambiarRol` en GraphQL.

## ADDED Requirements

### Requirement: Cambio de rol de otro usuario con cierre de sesiones
Para un ADMIN, `PUT /api/admin/usuarios/:id` con `rol` sobre otro usuario SHALL guardar el rol pedido y responder 200 con el usuario actualizado. Si el rol guardado cambia, la API MUST cerrar todas las sesiones del usuario afectado después de guardar (dec. 44). Las sesiones de los demás usuarios MUST seguir activas. Origen: falla 19.

#### Scenario: CA-1 cambiar el rol de otro usuario cierra todas sus sesiones
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **AND** otro usuario con rol `admin` y dos sesiones activas
- **WHEN** el ADMIN envía `PUT /api/admin/usuarios/:id` con el id del otro usuario y `{ "rol": "cliente" }`
- **THEN** la respuesta tiene estado 200 y trae al usuario con rol `cliente`
- **AND** la base guarda el rol `cliente`
- **AND** `GET /api/auth/yo` con cada una de las dos cookies del usuario afectado responde 401

#### Scenario: CA-2 cambiar el rol no cierra las sesiones de otros usuarios
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido, otro usuario con rol `mozo` y sesión, y un tercer usuario con sesión
- **WHEN** el ADMIN envía `PUT /api/admin/usuarios/:id` con el id del otro usuario y `{ "rol": "barista" }`
- **THEN** la respuesta tiene estado 200
- **AND** `GET /api/auth/yo` sigue respondiendo 200 con la cookie del ADMIN y con la del tercer usuario

### Requirement: Cambio del propio rol rechazado
Si el cuerpo de `PUT /api/admin/usuarios/:id` trae `rol` y el id de la ruta es el del usuario de la sesión, la API MUST responder 403 con el mensaje exacto `No se puede cambiar el propio rol.` (dec. 26). Rige para cualquier valor de `rol`, también el actual, y aunque el cuerpo traiga otros campos. Un rechazo MUST NOT cambiar ningún campo ni cerrar sesiones. Origen: falla 19.

#### Scenario: CA-3 un ADMIN no puede cambiar su propio rol
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **WHEN** envía `PUT /api/admin/usuarios/:id` con su propio id y `{ "rol": "cliente" }`, después con `{ "rol": "admin" }` y después con `{ "rol": "superadmin" }`
- **THEN** las tres respuestas tienen estado 403 y el mensaje exacto `No se puede cambiar el propio rol.`
- **AND** su rol sigue siendo `admin` en la base
- **AND** `GET /api/auth/yo` con su cookie sigue respondiendo 200 con rol `admin`

#### Scenario: CA-4 el rechazo rige aunque el cuerpo traiga otros campos
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **WHEN** envía `PUT /api/admin/usuarios/:id` con su propio id y `{ "rol": "admin", "nombre": "Nombre nuevo" }`
- **THEN** la respuesta tiene estado 403 y el mensaje exacto `No se puede cambiar el propio rol.`
- **AND** su nombre y su rol no cambian en la base
- **AND** `GET /api/auth/yo` con su cookie sigue respondiendo 200

### Requirement: Rol igual al actual sin cierre de sesiones
Si `PUT /api/admin/usuarios/:id` se acepta y el rol pedido es el que el usuario ya tenía, el campo `rol` MUST NOT cerrar sesiones (dec. 44). La respuesta SHALL ser 200 con el usuario sin cambios de rol.

#### Scenario: CA-5 mandar el rol actual no cierra las sesiones del usuario
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **AND** otro usuario con rol `mozo` y sesión
- **WHEN** el ADMIN envía `PUT /api/admin/usuarios/:id` con el id del otro usuario y `{ "rol": "mozo" }`
- **THEN** la respuesta tiene estado 200 y trae al usuario con rol `mozo`
- **AND** `GET /api/auth/yo` con la cookie del otro usuario sigue respondiendo 200 con rol `mozo`

### Requirement: Comportamiento de la ruta que se conserva
Para un ADMIN, `PUT /api/admin/usuarios/:id` SHALL seguir respondiendo 400 con un rol fuera de la lista blanca (`admin`, `barista`, `mozo`, `cliente`) y 404 si el usuario no existe. Esos rechazos MUST NOT cambiar datos ni cerrar sesiones. Sin `rol` en el cuerpo, un ADMIN SHALL poder seguir editando sus propios datos, con las reglas y el cierre de sesiones de la dec. 54.

#### Scenario: CA-6 un rol inválido responde 400 y un usuario inexistente 404, sin cerrar sesiones
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **AND** otro usuario con rol `mozo` y sesión
- **WHEN** el ADMIN envía `PUT /api/admin/usuarios/:id` con el id del otro usuario y `{ "rol": "superadmin" }`, y después con `{ "rol": "ADMIN" }`
- **THEN** las dos respuestas tienen estado 400
- **AND** el rol del otro usuario sigue siendo `mozo` en la base
- **WHEN** después envía `{ "rol": "cliente" }` con un id que no corresponde a ningún usuario
- **THEN** la respuesta tiene estado 404
- **AND** `GET /api/auth/yo` sigue respondiendo 200 con la cookie del ADMIN y con la del otro usuario

#### Scenario: CA-7 sin rol, un ADMIN puede editar su propio nombre
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido
- **WHEN** envía `PUT /api/admin/usuarios/:id` con su propio id y `{ "nombre": "Nombre nuevo" }`
- **THEN** la respuesta tiene estado 200 y trae su nombre nuevo y el rol `admin`
- **AND** la base guarda el nombre nuevo
- **AND** `GET /api/auth/yo` con su cookie responde 401, porque cambiar el nombre cierra sus sesiones (dec. 54)
