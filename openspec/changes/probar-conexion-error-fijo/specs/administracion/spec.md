## ADDED Requirements

### Requirement: El campo error de probarConexion no expone la salida de error del proceso
Si el proceso escribe en stderr y termina con error, el campo `error` de `probarConexion` SHALL ser exactamente "No se pudo completar la prueba de conexión." y MUST NOT contener el texto de stderr.

#### Scenario: CA-29 error es un mensaje fijo sin el texto de stderr
- **GIVEN** un comando que escribe en stderr y termina con error
- **WHEN** un ADMIN ejecuta `probarConexion`
- **THEN** `error` es exactamente "No se pudo completar la prueba de conexión." y no contiene el texto de stderr
