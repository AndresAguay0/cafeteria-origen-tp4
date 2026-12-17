# resenas-rest Specification

## Purpose
Define quién puede borrar reseñas por la ruta REST `/api/comentarios`, mientras siga montada, para que no permita saltear el control de `eliminarResena` en GraphQL.

## Requirements

### Requirement: Borrado por REST restringido a ADMIN
`DELETE /api/comentarios/:id` SHALL borrar una reseña solo con sesión y rol ADMIN (dec. 41). Sin sesión, la API MUST responder 401; con otro rol, 403. La sesión y el rol MUST controlarse antes de validar el id. Una petición rechazada MUST NOT borrar ninguna reseña. Origen: falla 18.

#### Scenario: CA-1 rechaza borrar una reseña sin sesión con 401
- **GIVEN** un visitante sin sesión
- **AND** existe una reseña
- **WHEN** envía `DELETE /api/comentarios/:id` con su id, y después con el id `abc`
- **THEN** las dos respuestas tienen estado 401
- **AND** la reseña sigue en la base

#### Scenario: CA-2 rechaza borrar una reseña con otro rol con 403
- **GIVEN** un usuario con sesión y token anti-CSRF válido, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **AND** existe una reseña
- **WHEN** envía `DELETE /api/comentarios/:id` con su id, y después con el id `abc`
- **THEN** las dos respuestas tienen estado 403 y el mensaje exacto `No tenés permisos para esta operación.`
- **AND** la misma petición sin el token recibe 403 con otro mensaje, `Token anti-CSRF inválido o faltante.`, lo que confirma que el token enviado era válido
- **AND** la reseña sigue en la base

#### Scenario: CA-3 un ADMIN borra la reseña
- **GIVEN** un usuario con sesión, rol ADMIN y token anti-CSRF válido
- **AND** existen dos reseñas
- **WHEN** envía `DELETE /api/comentarios/:id` con el id de una
- **THEN** la respuesta tiene estado 200 y trae la reseña borrada
- **AND** esa reseña ya no está en la base, y la otra sigue

### Requirement: Comportamiento del borrado que se conserva
Para un ADMIN, `DELETE /api/comentarios/:id` SHALL seguir respondiendo 400 con un id que no es un entero positivo y 404 si la reseña no existe. El token anti-CSRF MUST seguir siendo obligatorio con sesión. Origen: falla 8.

#### Scenario: CA-4 un ADMIN recibe 400 con un id inválido y 404 con uno inexistente
- **GIVEN** un usuario con sesión, rol ADMIN y token anti-CSRF válido
- **WHEN** envía `DELETE /api/comentarios/:id` con el id `0`, `-1`, `abc` o `1.5`, y después con el de una reseña ya borrada
- **THEN** las primeras respuestas tienen estado 400, y la última, 404

#### Scenario: CA-5 rechaza el borrado de un ADMIN sin token anti-CSRF con 403
- **GIVEN** un usuario con sesión y rol ADMIN
- **AND** existe una reseña
- **WHEN** envía `DELETE /api/comentarios/:id` con su id, sin token anti-CSRF
- **THEN** la respuesta tiene estado 403
- **AND** la reseña sigue en la base
