## MODIFIED Requirements

### Requirement: POST /api/admin/subir-archivo deja de existir
`POST /api/admin/subir-archivo` MUST NOT atender subidas. La ruta retirada SHALL responder con el 404 de las rutas inexistentes de `/api`, con o sin sesión, sin ejecutar los controles de un router administrativo general.

#### Scenario: CA-12 la ruta vieja responde 404
- **GIVEN** un ADMIN con sesión
- **WHEN** envía `POST /api/admin/subir-archivo` con `nombre` `foto.png`, un PNG válido y token válido
- **AND** se repite como visitante sin sesión ni token
- **THEN** recibe 404 con `error` `Ruta no encontrada.`
- **AND** sin archivos nuevos
