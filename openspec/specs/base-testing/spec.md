# base-testing Specification

## Purpose

Proveer una base PostgreSQL exclusiva de testing y operaciones reproducibles de reset y seed, con aislamiento de desarrollo y producción.

## Requirements

### Requirement: Entorno aislado de testing

El servidor SHALL habilitar las operaciones de reset y seed únicamente con `NODE_ENV=test` y configuración explícita que apunte a una base PostgreSQL y un rol dedicados. La base, el rol, los permisos de escritura y los recursos Docker SHALL estar aislados de desarrollo y producción. No se considerará suficiente validar solo el nombre configurado: antes de cada operación se comprobarán la identidad y los privilegios efectivos en la conexión que ejecutará las escrituras.

#### Scenario: CA-1 Mutaciones inexistentes fuera de test

- **GIVEN** `NODE_ENV` vale `development`, `production` o no está definido
- **WHEN** se construye el esquema GraphQL de la aplicación
- **THEN** `resetear` y `sembrar` no están definidos
- **AND** una solicitud que los nombra se rechaza por validación GraphQL con `BAD_USER_INPUT` antes de ejecutar resolvers
- **AND** no se accede a PostgreSQL ni se modifican datos
- **AND** SDL y resolvers de producción permanecen sin esas operaciones.

#### Scenario: CA-2 Configuración ausente o insegura

- **GIVEN** `NODE_ENV=test` y falta alguna variable requerida, hay valores por defecto implícitos, o el destino configurado no es el destino de testing autorizado
- **WHEN** se intenta arrancar el servidor real de testing
- **THEN** el arranque falla cerrado antes de `inicializarBase`, seed o cualquier escritura
- **AND** las mutaciones no quedan habilitadas
- **AND** el error no revela credenciales ni datos de conexión.

#### Scenario: CA-3 Token ausente o inválido

- **GIVEN** el servidor de testing está configurado y la identidad fue validada al habilitarlo
- **WHEN** una mutación recibe `X-Test-Token` ausente o inválido
- **THEN** responde `FORBIDDEN`
- **AND** no ejecuta consultas ni escrituras PostgreSQL.

#### Scenario: CA-4 Identidad efectiva o privilegios no autorizados

- **GIVEN** una mutación de testing tiene token válido
- **WHEN** `current_database()` o `current_user` no coincide con el destino y rol de testing esperados, o el rol es superusuario, puede crear roles/bases, hereda privilegios incompatibles, o dispone de permisos fuera del ámbito de testing
- **THEN** la operación se rechaza con `FORBIDDEN` antes de escribir
- **AND** la comprobación usa el mismo cliente/conexión que la operación
- **AND** no se modifican datos.

#### Scenario: CA-5 Controles de privilegios en preparación

- **GIVEN** se prepara PostgreSQL local o Docker para testing
- **WHEN** se inspeccionan grants y atributos del rol de aplicación de testing
- **THEN** el rol no es superusuario ni puede crear roles o bases
- **AND** los permisos de escritura del rol se limitan a los objetos necesarios de la base dedicada
- **AND** la preparación administrativa verifica que no existan permisos sobre las bases de desarrollo y producción
- **AND** no posee permisos de escritura en las bases habituales
- **AND** las credenciales no están hardcodeadas ni versionadas.

### Requirement: Reset limitado y atómico

El reset SHALL vaciar solamente las tablas de datos de la aplicación enumeradas por la especificación, reiniciar sus secuencias y ejecutarse en una transacción PostgreSQL. SHALL usar una conexión única para validar identidad, iniciar la transacción, ejecutar SQL parametrizado o fijo y confirmar/revertir. No SHALL usar `CASCADE`, borrar recursos de infraestructura ni afectar la base de desarrollo.

#### Scenario: CA-6 Reset exitoso

- **GIVEN** la base aislada contiene usuarios, productos, pedidos, ítems, comentarios y sesiones de prueba
- **AND** la mutación tiene token válido e identidad efectiva autorizada
- **WHEN** se ejecuta `resetear`
- **THEN** responde `true`
- **AND** quedan vacías `pedido_items`, `pedidos`, `comentarios`, `productos` y `usuarios`
- **AND** se reinician las secuencias pertenecientes a esas tablas
- **AND** sesiones de negocio en memoria emitidas antes del reset dejan de ser válidas después del commit.

#### Scenario: CA-7 Reset repetible

- **GIVEN** la base ya está vacía y sus secuencias reiniciadas
- **WHEN** se ejecuta de nuevo `resetear` con autorización válida
- **THEN** responde `true` y el estado vacío se conserva sin error.

#### Scenario: CA-8 Fallo de reset

- **GIVEN** el reset inició su transacción
- **WHEN** se rechaza una verificación de seguridad
  o falla una sentencia de reset
- **THEN** se revierte la transacción sin cambios parciales
- **AND** las sesiones no se invalidan si no hubo confirmación
- **AND** un rechazo de seguridad devuelve `FORBIDDEN`
- **AND** un fallo interno devuelve `INTERNAL_SERVER_ERROR`
- **AND** no se exponen SQL, stack, secretos ni detalles internos.

### Requirement: Seed reproducible y atómico

El seed SHALL cargar un estado lógico determinista con el catálogo del proyecto y al menos un cliente y una barista identificables con credenciales exclusivas de testing. Las contraseñas SHALL venir de configuración obligatoria, almacenarse con bcrypt y nunca imprimirse. El seed SHALL ser transaccional e idempotente; todo dato existente con la misma identidad deberá quedar en el estado especificado, no ocultarse mediante un `DO NOTHING` que conserve valores divergentes.

#### Scenario: CA-9 Seed inicial

- **GIVEN** la base de testing está reseteada, la configuración de credenciales está completa y la autorización es válida
- **WHEN** se ejecuta `sembrar`
- **THEN** responde `true`
- **AND** carga los productos de `CATALOGO` con valores deterministas
- **AND** crea el usuario de testing cliente y barista con nombres y roles estables
- **AND** las credenciales configuradas permiten autenticar a ambos por el mecanismo de la aplicación
- **AND** las contraseñas almacenadas verifican con bcrypt y no aparecen en respuesta ni logs.

#### Scenario: CA-10 Seed repetido y reproducibilidad

- **GIVEN** el seed se ejecutó una vez
- **WHEN** se ejecuta nuevamente, o se repite la secuencia reset seguida de seed
- **THEN** no se duplican registros
- **AND** el estado lógico (identidades, roles, nombres, catálogo y valores funcionales) es idéntico
- **AND** no se exige igualdad binaria de hashes bcrypt por el salt.

#### Scenario: CA-11 Fallo de seed

- **GIVEN** el seed inició su transacción
- **WHEN** se rechaza una verificación de seguridad o falla una inserción
- **THEN** se revierte toda la transacción
- **AND** no quedan escrituras parciales
- **AND** un rechazo de seguridad devuelve `FORBIDDEN`
- **AND** un fallo interno devuelve `INTERNAL_SERVER_ERROR`
- **AND** no se exponen datos sensibles ni detalles internos.

### Requirement: Compatibilidad de ejecución e aislamiento de suites

La infraestructura SHALL permitir conexión a PostgreSQL local y al servicio Docker de testing sin reutilizar la base, usuario, volumen, red ni nombres de contenedor habituales. PostgreSQL de testing no SHALL publicar un puerto al host. El comando habitual de Docker SHALL conservar su comportamiento. Las suites Vitest SHALL seguir ejecutándose sin conexión real a PostgreSQL y el comando funcional general SHALL no ejecutar operaciones destructivas de testing.

#### Scenario: CA-12 PostgreSQL local

- **GIVEN** un PostgreSQL local preparado con la base y el rol exclusivos de testing
- **WHEN** se ejecuta explícitamente el comando de integración con variables requeridas
- **THEN** reset, seed y sus verificaciones funcionan sin Docker
- **AND** un destino distinto del autorizado se rechaza antes de escribir.

#### Scenario: CA-13 Docker aislado

- **GIVEN** el compose habitual y el compose separado de testing
- **WHEN** se inicia el entorno de testing y se ejecutan sus comprobaciones
- **THEN** app-test se conecta solo a db-test y usa credenciales de testing
- **AND** datos, roles, volúmenes, redes y nombres de contenedor no se comparten con desarrollo
- **AND** db-test no publica puertos
- **AND** el compose habitual sigue iniciando sus servicios sin cambios de comportamiento.

#### Scenario: CA-14 Guardia de Vitest conservado

- **GIVEN** el proceso padre contiene variables `DB_*`
- **WHEN** el agregador ejecuta las suites Vitest
- **THEN** las variables `DB_*` no se propagan al proceso hijo de Vitest
- **AND** el guard existente bloquea las consultas y conexiones realizadas mediante `pg.Pool`
- **AND** los tests unitarios nuevos no abren conexiones reales mediante `pg.Client` ni otro mecanismo
- **AND** el guard permanece efectivo durante la suite.

#### Scenario: CA-15 Separación de comandos y cobertura

- **GIVEN** el proyecto ejecuta sus comandos habituales
- **WHEN** se ejecutan `npm test`, seguridad, typecheck, codegen check y el comando explícito de integración
- **THEN** `npm test` no ejecuta las nuevas mutaciones`resetear` y `sembrar` ni las operaciones destructivasexclusivas de testing
- **AND** se conserva la inicialización utilizadapor las suites existentes
- **AND** la integración real requiere configuración explícita y ejecución separada
- **AND** se conservan las suites funcionales y de seguridad existentes
- **AND** typecheck y codegen check finalizan correctamente
- **AND** la estrategia está documentada para PostgreSQL local y Docker.

### Requirement: Limpieza final de la integración destructiva

La suite destructiva autorizada SHALL intentar restaurar el estado lógico de CA-9 al terminar, incluso si falla una prueba. Solo se considerará restaurada la base cuando tanto `resetear` como `sembrar` confirmen éxito, en ese orden.

#### Scenario: CA-16 Limpieza tras ejecución exitosa

- **GIVEN** la suite destructiva autorizada ha modificado datos de testing
- **WHEN** todas las pruebas terminan correctamente
- **THEN** se ejecuta y espera `resetear` y, tras su éxito, `sembrar` antes de detener Apollo o cerrar el pool
- **AND** al confirmar ambas operaciones quedan únicamente los productos activos de `CATALOGO` con sus valores originales y las dos cuentas de CA-9 con sus nombres, roles y credenciales configurados
- **AND** quedan vacías `pedidos`, `pedido_items` y `comentarios`, y las sesiones previas al reset dejan de ser válidas.

#### Scenario: CA-17 Limpieza tras fallo de una prueba

- **GIVEN** la suite destructiva autorizada ha comenzado y dispone de los recursos para ejecutar las mutaciones
- **WHEN** falla una prueba o una aserción
- **THEN** se intenta la misma limpieza de CA-16 antes de detener Apollo o cerrar el pool
- **AND** si ambas operaciones tienen éxito se alcanza el mismo estado final de CA-16
- **AND** el fallo original permanece visible y la ejecución termina con error incluso si la restauración tiene éxito.

#### Scenario: CA-18 Autorización de cada operación de limpieza

- **GIVEN** la suite destructiva inicia la limpieza final
- **WHEN** intenta ejecutar cada mutación
- **THEN** reutiliza las operaciones autorizadas de testing con la configuración explícita y el token exigidos por CA-1 a CA-4
- **AND** cada operación comprueba identidad y privilegios efectivos en la misma conexión que realizará sus escrituras
- **AND** un rechazo impide las escrituras de esa operación y si falla el reset se omite el seed
- **AND** no se utiliza SQL de limpieza alternativo ni se eluden las guardas.

#### Scenario: CA-19 Exclusión de la limpieza destructiva

- **GIVEN** `TEST_BASE_TESTING_RESET_SEED` está ausente o vale `0`, la configuración es inválida o CA-5 falla
- **WHEN** termina `test:db`
- **THEN** no se ejecuta ninguna operación destructiva de limpieza
- **AND** el modo de solo lectura conserva el resultado de CA-5 y una configuración inválida o un fallo de CA-5 producen una salida con error.

#### Scenario: CA-20 Fallo de la limpieza final

- **GIVEN** la suite destructiva intenta la limpieza tras pruebas exitosas o fallidas
- **WHEN** falla `resetear` o `sembrar`, o falta la confirmación de éxito de alguna operación ejecutada
- **THEN** se informa qué operación falló, la base queda señalada como no restaurada y la ejecución termina con error
- **AND** si hubo un fallo de prueba se informa también el fallo original, distinguible del de limpieza
- **AND** se intenta detener Apollo y cerrar el pool aunque falle la limpieza
- **AND** los diagnósticos no exponen credenciales, tokens, SQL, trazas ni detalles internos.
