# Spec Delta

## Purpose

Define los tests de seguridad que comprueban que `proteccionCsrf` protege las rutas REST de escritura de productos del panel: `POST /api/admin/productos`, `PUT /api/admin/productos/:id` y `DELETE /api/admin/productos/:id` (hallazgo H5, falla 8). Los criterios prueban el backend: arman la sesión y el token en el servidor y no dependen de que el panel mande el token (H1).

Condiciones comunes a todos los escenarios:
- La sesión ADMIN se abre en el `Map` `sesiones` con un `csrfToken` conocido, y la petición lleva su cookie `sid`.
- "Token válido" es ese `csrfToken`, enviado en la cabecera `X-CSRF-Token`.
- Cada petición fija `Host: localhost`. "Mismo origen" es `Origin: http://localhost`. "Origin ajeno" es `Origin: http://evil.example`.
- Si no se dice otra cosa, la petición no lleva `Origin` ni `Referer`.
- "Base sin cambios" significa que todos los productos (`instantanea()`) son iguales antes y después de la petición.
- Los rechazos de PUT y DELETE se hacen sobre un producto de prueba existente y activo. Los de POST, con un body válido.
- Son rutas REST: los errores se indican con el status HTTP y el campo `error` del body, no con `extensions.code`.

## ADDED Requirements

### Requirement: CSRF en POST /api/admin/productos
`POST /api/admin/productos` SHALL rechazar con 403 toda petición con sesión que no traiga el token anti-CSRF de esa sesión, y toda petición con un `Origin` ajeno. Un rechazo MUST NOT crear ningún producto. Una petición con token válido y del mismo origen MUST pasar el control de CSRF.

#### Scenario: CA-1 POST sin token se rechaza con 403
- **GIVEN** un ADMIN con sesión y un body válido de producto
- **WHEN** envía `POST /api/admin/productos` sin token y sin `Origin`
- **THEN** recibe 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** no se crea ningún producto

#### Scenario: CA-2 POST con token incorrecto se rechaza con 403
- **GIVEN** un ADMIN con sesión y un body válido de producto
- **WHEN** envía `POST /api/admin/productos` con un token incorrecto en `X-CSRF-Token`, en un caso del mismo largo que el válido y en otro de distinto largo
- **THEN** cada caso recibe 403 con el mismo mensaje, `Token anti-CSRF inválido o faltante.`
- **AND** la base queda sin cambios

#### Scenario: CA-3 POST con Origin ajeno se rechaza con 403
- **GIVEN** un ADMIN con sesión y un body válido de producto
- **WHEN** envía `POST /api/admin/productos` con token válido y `Origin: http://evil.example`
- **THEN** recibe 403 con `error` `Origen no permitido (CSRF).`
- **AND** la base queda sin cambios

#### Scenario: CA-4 POST con token válido y mismo origen pasa el CSRF
- **GIVEN** un ADMIN con sesión y un body inválido según la dec. 55
- **WHEN** envía `POST /api/admin/productos` con token válido y `Origin` igual a `Host`
- **THEN** pasa el CSRF: recibe 400, no 403
- **AND** la base queda sin cambios

### Requirement: CSRF en PUT /api/admin/productos/:id
`PUT /api/admin/productos/:id` SHALL rechazar con 403 toda petición con sesión que no traiga el token anti-CSRF de esa sesión, y toda petición con un `Origin` ajeno. Un rechazo MUST NOT cambiar el producto. Una petición con token válido y del mismo origen MUST pasar el control de CSRF.

#### Scenario: CA-5 PUT sin token se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** envía `PUT /api/admin/productos/:id` con un cambio válido, sin token
- **THEN** recibe 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** el producto queda sin cambios

#### Scenario: CA-6 PUT con token incorrecto se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** envía `PUT /api/admin/productos/:id` con un cambio válido y un token incorrecto en `X-CSRF-Token`, en un caso del mismo largo que el válido y en otro de distinto largo
- **THEN** cada caso recibe 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** el producto queda sin cambios

#### Scenario: CA-7 PUT con Origin ajeno se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** envía `PUT /api/admin/productos/:id` con un cambio válido, token válido y `Origin: http://evil.example`
- **THEN** recibe 403 con `error` `Origen no permitido (CSRF).`
- **AND** el producto queda sin cambios

#### Scenario: CA-8 PUT con token válido y mismo origen pasa el CSRF
- **GIVEN** un ADMIN con sesión y un id de producto que no existe
- **WHEN** envía `PUT /api/admin/productos/:id` a ese id con un cambio válido, token válido y `Origin` igual a `Host`
- **THEN** recibe 404 con `error` `Producto no encontrado.`
- **AND** la base queda sin cambios

### Requirement: CSRF en DELETE /api/admin/productos/:id
`DELETE /api/admin/productos/:id` SHALL rechazar con 403 toda petición con sesión que no traiga el token anti-CSRF de esa sesión, y toda petición con un `Origin` ajeno. Un rechazo MUST NOT dar de baja el producto. Una petición con token válido y del mismo origen MUST pasar el control de CSRF.

#### Scenario: CA-9 DELETE sin token se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente y activo
- **WHEN** envía `DELETE /api/admin/productos/:id` sin token
- **THEN** recibe 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** el producto sigue con `activo = true`

#### Scenario: CA-10 DELETE con token incorrecto se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente y activo
- **WHEN** envía `DELETE /api/admin/productos/:id` con un token incorrecto en `X-CSRF-Token`, en un caso del mismo largo que el válido y en otro de distinto largo
- **THEN** cada caso recibe 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** el producto queda sin cambios

#### Scenario: CA-11 DELETE con Origin ajeno se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente y activo
- **WHEN** envía `DELETE /api/admin/productos/:id` con token válido y `Origin: http://evil.example`
- **THEN** recibe 403 con `error` `Origen no permitido (CSRF).`
- **AND** el producto queda sin cambios

#### Scenario: CA-12 DELETE con token válido y mismo origen pasa el CSRF
- **GIVEN** un ADMIN con sesión y un id de producto que no existe
- **WHEN** envía `DELETE /api/admin/productos/:id` a ese id con token válido y `Origin` igual a `Host`
- **THEN** recibe 404 con `error` `Producto no encontrado.`
- **AND** la base queda sin cambios

### Requirement: Casos comunes a las tres rutas
Las tres rutas de escritura de productos SHALL rechazar con 403 una petición con `Referer` ajeno y sin `Origin`, una con `Origin` ajeno aunque no tenga sesión, y una con el token de otra sesión. Un rechazo MUST NOT cambiar la base.

#### Scenario: CA-13 Referer ajeno sin Origin se rechaza con 403
- **GIVEN** un ADMIN con sesión y un producto existente y activo
- **WHEN** envía `POST /api/admin/productos` (body válido), `PUT /api/admin/productos/:id` (cambio válido) y `DELETE /api/admin/productos/:id`, cada uno con token válido, sin `Origin` y con `Referer: http://evil.example/pagina`
- **THEN** las tres reciben 403 con `error` `Origen no permitido (CSRF).`
- **AND** la base queda sin cambios

#### Scenario: CA-14 Origin ajeno sin sesión se rechaza con 403 y no con 401
- **GIVEN** un producto existente y activo, y ninguna cookie de sesión
- **WHEN** se envían `POST /api/admin/productos` (body válido), `PUT /api/admin/productos/:id` (cambio válido) y `DELETE /api/admin/productos/:id`, cada uno con `Origin: http://evil.example`
- **THEN** las tres reciben 403 con `error` `Origen no permitido (CSRF).`, no 401
- **AND** la base queda sin cambios

#### Scenario: CA-15 el token de otra sesión se rechaza con 403
- **GIVEN** dos sesiones ADMIN, A y B, con `csrfToken` distintos, y un producto existente y activo
- **WHEN** con la cookie de A se envían `POST /api/admin/productos` (body válido), `PUT /api/admin/productos/:id` (cambio válido) y `DELETE /api/admin/productos/:id`, cada uno con el token de B en `X-CSRF-Token`
- **THEN** las tres reciben 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** la base queda sin cambios
