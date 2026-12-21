## ADDED Requirements

### Requirement: Ejecución en desarrollo de las pruebas de errores GraphQL

La batería SHALL conservar íntegramente CA-17, CA-12 y CA-22 de esta capacidad en `tests/seguridad-graphql.test.ts`, incluidos sus nombres, precondiciones, aplicaciones y aserciones. Cada cuerpo seleccionado MUST ejecutarse exactamente una vez con `NODE_ENV=development` definido antes de cargar directa o indirectamente `src/config.ts`, `src/app.ts` o construir Apollo. La ejecución MUST NOT alterar el entorno del proceso principal ni cambiar temporalmente `NODE_ENV` tras importar la aplicación.

#### Scenario: CA-29 ejecución efectiva desde testing

- **GIVEN** la batería principal acreditada de `base-testing` con `NODE_ENV=test`
- **WHEN** selecciona CA-17, CA-12 y CA-22, juntos o por separado
- **THEN** cada criterio solicitado completa sus comprobaciones en un proceso independiente en desarrollo, sin recursión ni repetición en el principal, que permanece en `test` durante y después de la ejecución incluso ante fallos
- **AND** CA-17 usa la aplicación real y las cuatro consultas originales de campo, argumento, tipo y enum. Cada lista contiene errores y todos tienen `extensions.code` igual a `BAD_USER_INPUT` y mensaje «Los datos enviados no son válidos.». Cada cuerpo completo excluye «Did you mean» y el nombre sugerido correspondiente (`productos`, `limit`, `Query`, `EXPRESO`)
- **AND** CA-12 usa `appDePrueba()` para CSRF, validación y fallo interno. Cada lista contiene errores y en todos `extensions.stacktrace` es `undefined` y el mensaje pertenece a `MENSAJES_FIJOS` original
- **AND** CA-22 envía a la aplicación real el JSON original de 102 401 bytes UTF-8 con `Café-CA-22`, recibe HTTP 413, descarta la marca en el texto y exige igualdad estructural estricta con `{"errors":[{"message":"Los datos enviados no son válidos.","extensions":{"code":"BAD_USER_INPUT"}}]}`

#### Scenario: CA-30 ejecución habitual en desarrollo

- **GIVEN** el archivo iniciado en `development` con aislamiento acreditado
- **WHEN** se ejecutan CA-17, CA-12 y CA-22 por la vía habitual
- **THEN** se ejecuta directamente una vez cada cuerpo seleccionado con el mismo nombre y todas las comprobaciones de CA-29, sin nueva delegación ni cambios en el entorno

#### Scenario: CA-31 rechazo de una ejecución sin éxito comprobado

- **GIVEN** la delegación de cualquiera de CA-17, CA-12 y CA-22
- **WHEN** falta la selección, es vacía, incorrecta o ambigua, el caso se omite, queda pendiente, se cancela, se duplica o falta evidencia de finalización satisfactoria del cuerpo exacto
- **THEN** falla la prueba principal correspondiente incluso con salida 0
- **AND** también falla ante error de arranque, aserción fallida, señal, salida distinta de cero, cierre inesperado o vencimiento del plazo, y se espera la limpieza de todos los procesos iniciados sin modificar el entorno principal

#### Scenario: CA-32 destino exclusivo de testing

- **GIVEN** el entorno principal acreditado mediante `base-testing` de E y cualquier ejecución directa o delegada de CA-17, CA-12 y CA-22
- **WHEN** se determina la configuración efectiva del proceso que cargará la aplicación
- **THEN** antes de importar la aplicación se demuestra que el proceso conserva el destino y el rol exclusivos de testing acreditados, sin valores por defecto, credenciales externas, destinos no acreditados ni inicialización de datos comunes
- **AND** si la configuración explícita, el aislamiento efectivo de red y las restricciones del rol demuestran esa conservación, no se exige otra conexión de acreditación por hijo
- **AND** si falta esa garantía se bloquea la ejecución antes de cargar la aplicación, aunque el padre haya sido acreditado
