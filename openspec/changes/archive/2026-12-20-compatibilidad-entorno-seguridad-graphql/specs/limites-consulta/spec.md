## ADDED Requirements

### Requirement: Ejecución en desarrollo de las pruebas de introspección y límites

La batería SHALL conservar íntegramente CA-12 y CA-13 de esta capacidad en `tests/seguridad-limites-consulta.test.ts`, incluidos sus nombres, precondiciones, aplicaciones y aserciones. Cada cuerpo seleccionado MUST ejecutarse exactamente una vez con `NODE_ENV=development` definido antes de cargar directa o indirectamente `src/config.ts`, `src/app.ts` o construir Apollo. La ejecución MUST NOT alterar el entorno del proceso principal ni cambiar temporalmente `NODE_ENV` tras importar la aplicación.

#### Scenario: CA-21 ejecución efectiva desde testing

- **GIVEN** la batería principal acreditada de `base-testing` con `NODE_ENV=test`
- **WHEN** selecciona CA-12 y CA-13, juntos o por separado
- **THEN** cada criterio solicitado completa sus comprobaciones en un proceso independiente en desarrollo, sin recursión ni repetición en el principal, que permanece en `test` durante y después de la ejecución incluso ante fallos
- **AND** CA-12 usa `appDePrueba()` y `getIntrospectionQuery()` sin recortes, exige `errores(res.body)` estrictamente igual en estructura a `[]` y `data.__schema.queryType.name` igual a `Query`
- **AND** CA-13 usa una misma `appDePrueba()` y agrega `__schema { queryType { name } }` a las operaciones originales de profundidad 7 y costo 2601. Comprueba conjuntamente los códigos `extensions.code` respectivos `BAD_USER_INPUT` y `TOO_MANY_REQUESTS` y `ejecuciones() === 0` tras ambas

#### Scenario: CA-22 ejecución habitual en desarrollo

- **GIVEN** el archivo iniciado en `development` con aislamiento acreditado
- **WHEN** se ejecutan CA-12 y CA-13 por la vía habitual
- **THEN** se ejecuta directamente una vez cada cuerpo seleccionado con el mismo nombre y todas las comprobaciones de CA-21, sin nueva delegación ni cambios en el entorno

#### Scenario: CA-23 rechazo de una ejecución sin éxito comprobado

- **GIVEN** la delegación de cualquiera de CA-12 y CA-13
- **WHEN** falta la selección, es vacía, incorrecta o ambigua, el caso se omite, queda pendiente, se cancela, se duplica o falta evidencia de finalización satisfactoria del cuerpo exacto
- **THEN** falla la prueba principal correspondiente incluso con salida 0
- **AND** también falla ante error de arranque, aserción fallida, señal, salida distinta de cero, cierre inesperado o vencimiento del plazo, y se espera la limpieza de todos los procesos iniciados sin modificar el entorno principal

#### Scenario: CA-24 protección efectiva durante toda la ejecución

- **GIVEN** cualquier ejecución directa o delegada de CA-12 y CA-13
- **WHEN** `node:test` inicia el archivo exacto en su proceso independiente auténtico
- **THEN** `tests/aislar-pg.cjs` intacto bloquea `connect` y `query` de `Pool` y `Client` antes de cargar la aplicación y hasta la salida, con identidad e integridad verificadas y cero intentos
- **AND** se conservan el SDL real, los resolvers sustituidos y contadores originales. La falta de protección o cualquier intento, aunque se capture la excepción, hace fallar la ejecución. El proceso MUST NOT simular `NODE_TEST_CONTEXT` ni otras condiciones internas
