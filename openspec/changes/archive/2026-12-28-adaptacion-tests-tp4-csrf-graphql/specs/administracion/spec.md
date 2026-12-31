## ADDED Requirements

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
