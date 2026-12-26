## ADDED Requirements

### Requirement: Admisión reservada de consumidores de seguridad

La entrada reservada SHALL acreditar cada selección de seguridad de forma independiente y asociarla al destino, modo, ejecución, identidad del proceso, canal y capacidades aprobados. MUST validar la selección antes de cualquier efecto del participante y conservar el alcance de las autorizaciones previas.

#### Scenario: CA-15 Acreditación anterior a la carga

- **GIVEN** un participante designado para una selección exacta con la reserva persistente propia, bloqueo vigente y destino privado de la decisión 56
- **WHEN** se presenta por el canal asignado con la acreditación pendiente y luego aceptada
- **THEN** se observa, en orden, acreditación, instalación de la guarda y carga del grafo autorizado
- **AND** antes de la guarda hay cero evaluaciones de suite, aplicación o módulo de pool, registros o ejecuciones de hooks de la suite, preparaciones y escuchas
- **AND** la escucha privada requiere su autorización vigente.

#### Scenario: CA-16 Rechazo previo a efectos y autorizaciones independientes

- **GIVEN** una selección ausente, desconocida, parcial, duplicada, ampliada o incompatible con archivo, capacidad, revisión, modalidad o perfil, o una acreditación ajena, denegada, perdida o ausente
- **WHEN** se solicita la entrada reservada, incluida la solicitud directa del participante
- **THEN** se informa salida de error sin efectos de la suite ni sustitución por otra selección
- **AND** una autorización de catálogo, pedidos, migración funcional, falla 30 o de un recorrido CSRF no se acepta para otro
- **AND** ninguna habilita `npm test`, `test:seguridad` ni descubrimiento global.

#### Scenario: CA-17 Selección y evidencia de falla 30 por rol

- **GIVEN** la selección de `verificacion-autorizacion-campos` para `tests/seguridad-graphql.test.ts`
- **WHEN** el participante carga y ejecuta su bloque acreditado
- **THEN** registra una ejecución individual de CA-24, CA-25, CA-27 y CA-28, y de cada uno de los subtests MOZO, BARISTA y ADMIN de CA-26 y CA-29, con sus respectivos casos padre y sin superponer roles
- **AND** conserva evidencia individual de cada resultado y falla ante ausencias, duplicados, omisiones, pendientes o actividad ajena, incluidos CA homónimos e introspección de la misma suite.

#### Scenario: CA-18 Selecciones independientes de CSRF

- **GIVEN** los inventarios exactos de recorridos de `adaptacion-tests-tp4-csrf-graphql` en `tests/seguridad.test.ts` y `tests/seguridad-sesion-cookies.test.ts`, revisados con sus hooks, importaciones y requisitos de recursos
- **WHEN** se acredita uno de los recorridos persistentes
- **THEN** se carga y ejecuta una vez cada caso y subcaso autorizado del bloque correspondiente, con evidencia individual
- **AND** se excluyen el otro archivo, los bloques históricos, la preparación y limpieza globales y las comprobaciones que solo fueron aprobadas para dobles aislados
- **AND** si no se puede acreditar el inventario o aislar su grafo y sus hooks, se deniega la selección antes de la carga.

### Requirement: Sesiones y peticiones dentro del ciclo de la fixture

La infraestructura SHALL conservar la firma y el UUID externo de `conUsuarioExclusivo`. MUST acreditar la identidad del almacén usado por HTTP y por la fixture y el fin del trabajo HTTP asociado antes de habilitar la retirada de sesiones propias o la baja del usuario.

#### Scenario: CA-19 Propiedad de sesión con respuesta de login perdida

- **GIVEN** un usuario exclusivo identificado con UUID externo, sesiones ajenas y una petición real de login cuyo procesamiento creó una sesión propia aunque su respuesta no llegó al agente
- **WHEN** se confirma que terminó el trabajo HTTP asociado y se cierra la fixture con acreditación vigente
- **THEN** la aplicación y la fixture observan el mismo almacén, la sesión se identifica por id y username propios sin depender de la cookie recibida, y se comprueba su ausencia antes de eliminar el usuario
- **AND** se conservan las sesiones ajenas, el contrato de dos argumentos y el argumento opcional `{ uuid }`.

#### Scenario: CA-20 Drenaje HTTP antes de cualquier baja dependiente

- **GIVEN** un callback completado o fallido con una petición iniciada que todavía puede consultar, escribir o crear una sesión, incluso si el cliente canceló o perdió la respuesta
- **WHEN** comienza el cierre del caso
- **THEN** la infraestructura cierra la admisión HTTP del caso y espera evidencia de fin del trabajo del servidor antes de permitir la limpieza dependiente, la retirada de sesiones y la baja del usuario
- **AND** si el fin no puede confirmarse, no inicia las bajas afectadas, informa el fallo de drenaje junto al fallo original si existe, y conserva la barrera.

#### Scenario: CA-21 Revocación durante preparación, petición o cierre

- **GIVEN** un recorrido admitido y una pérdida observable de canal, bloqueo, identidad, permisos o custodia antes de operar o con trabajo pendiente
- **WHEN** se intenta iniciar una petición, despachar SQL o ejecutar una limpieza que dependa de esa acreditación
- **THEN** se bloquea el nuevo trabajo afectado y se intenta contener y cerrar los recursos propios
- **AND** las escrituras inciertas o la falta de evidencia para limpiar conservan los recursos dudosos y la barrera persistente, sin reintentos ciegos.

#### Scenario: CA-22 Limpieza individual y errores acumulados

- **GIVEN** recursos propios y ajenos, con una colisión, propiedad discordante, una operación incierta o un fallo del caso o de su limpieza
- **WHEN** se cierra el caso bajo la reserva
- **THEN** solo se retiran recursos inequívocamente propios mediante operaciones autorizadas y se verifica la ausencia de residuos propios y la preservación de recursos ajenos
- **AND** los fallos se conservan en orden causal, con el error original y los errores independientes de limpieza o cierre, sin exponer secretos, SQL ni detalles de filas
- **AND** se excluyen reset, seed, TRUNCATE, bajas por prefijo e inicializaciones globales y se retiene la barrera si queda incertidumbre.

### Requirement: Límites de transporte y recursos de CSRF

El recorrido operativo SHALL usar Supertest con aplicación, contexto y middleware reales sobre HTTP privado. MUST respetar los requisitos de identidad de sesión, archivos y procesos del contrato de C sin sustituir controles de seguridad.

#### Scenario: CA-23 Continuidad de agente y preparación de recursos CSRF

- **GIVEN** una selección CSRF con sus requisitos acreditados de sesión, destino y recursos, incluidas las selecciones que necesitan un árbol de archivos propio o aislamiento de procesos
- **WHEN** el participante habilita el recorrido HTTP previsto
- **THEN** la lectura GraphQL y la operación REST aplicable pueden compartir el mismo agente y sesión efectiva sin relajar cookies, origen, rol ni validación CSRF
- **AND** los recursos de archivo y los procesos autorizados quedan confinados al ámbito comprobado de esa selección y se acredita su cierre
- **AND** si falta una precondición específica se rechaza el recorrido afectado antes de cargar su suite.

### Requirement: Verificación aislada y cierre operativo de seguridad

La adopción SHALL distinguir evidencia de infraestructura obtenida con puertos simulados de evidencia operativa por selección. MUST usar el supervisor vigente para confirmar el cierre antes de liberar la reserva.

#### Scenario: CA-24 Cierre positivo o retención supervisada

- **GIVEN** una selección con resultados individuales y recursos registrados, incluidos HTTP, archivos o procesos cuando correspondan
- **WHEN** el supervisor comprueba la limpieza y el cese de listeners, procesos y descendientes, pools, clientes y backends, y tramita el cierre de la sesión de control
- **THEN** solo confirma cierre positivo y retira su marca tras verificar limpieza, cese de recursos, liberación del bloqueo y cierre de la sesión de control en el orden vigente
- **AND** un plazo vencido, residuo, cierre incierto o confirmación parcial produce salida de error y mantiene la barrera hasta la recuperación autorizada.

#### Scenario: CA-25 TDD aislado de los mecanismos de adopción

- **GIVEN** mecanismos reales de admisión, selección, drenaje y cierre bajo prueba con puertos simulados, opciones de rechazo y centinelas de efectos externos
- **WHEN** se ejercitan los caminos de aceptación, pérdida, incertidumbre y rechazo
- **THEN** la evidencia registra el incumplimiento contractual en RED y su corrección en GREEN para cada mecanismo nuevo, con cero conexiones reales de Pool, Client o red, y sin aplicación, procesos operativos, Docker o PostgreSQL reales
- **AND** esa evidencia por sí sola no acredita ningún consumidor operativo.

#### Scenario: CA-26 Acreditación operativa por ejecución

- **GIVEN** una revisión integrada y aprobada, custodia vigente, destino privado autorizado, ventana coordinada y selección exacta aprobada
- **WHEN** E acredita sus interfaces mediante un recorrido controlado, específico y autorizado en una modalidad existente, o se realiza la validación posterior de una selección de consumidores reales de C
- **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
- **AND** la acreditación de E puede completarse antes de que C implemente sus casos, habilita la entrega de las interfaces y tiene alcance limitado a los mecanismos evaluados
- **AND** la validación posterior de consumidores requiere su propia autorización y evidencia por selección
- **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.

### Requirement: Recorrido reservado del CA-31 de migración CSRF

La infraestructura SHALL acreditar este recorrido de manera independiente y aplicar CA-19 a CA-26 a sus sesiones, peticiones, archivos y cierre.

#### Scenario: CA-27 Admisión exacta del recorrido de migración CSRF

- **GIVEN** una solicitud para `migracion-csrf-token-graphql`, capacidad `imagenes-ruta`, CA-31, rol ADMIN, archivo `tests/reservados/seguridad-csrf-ca31.test.ts`
- **WHEN** se valida antes de cargar la suite
- **THEN** se exige autorización propia vigente y coincidencia exacta con un `describe` de nivel 0 número 1, `Seguridad · Migración CSRF reservada`, y un único caso directo de nivel 1 número 1 titulado `CA-31: rechaza el token CSRF de otra sesión ADMIN y acepta el propio`, sin subcasos ni hooks de Node
- **AND** la admisión operativa permanece bloqueada mientras falte acreditar el grafo efectivo, incluidas sus dependencias transitivas y huellas, o los recursos del perfil autorizado
- **AND** se rechaza antes de cualquier efecto de la suite un inventario pendiente, ajeno, parcial, ampliado o duplicado, y las autorizaciones de CA-73 y CA-74 conservan su alcance.

#### Scenario: CA-28 Dos sesiones propias de una fixture ADMIN

- **GIVEN** una única fixture ADMIN exclusiva y el almacén efectivo compartido con la aplicación
- **WHEN** el recorrido observa dos logins secuenciales sin cookie previa
- **THEN** acredita dos sesiones simultáneamente vigentes con `sid` distintas, propiedad por `id`, `username` y rol, y tokens propios distintos obtenidos por GraphQL
- **AND** atribuye como máximo una sesión nueva a cada login; si se pierde una respuesta, solo concilia tras el drenaje con evidencia inequívoca
- **AND** ante propiedad dudosa impide las bajas afectadas y retiene la barrera.

#### Scenario: CA-29 Drenaje por POST y observación de imágenes

- **GIVEN** el mismo recorrido HTTP y un árbol propio acreditado
- **WHEN** se observan los dos POST de CA-31 con la cookie B, el mismo origen y el mismo PNG, variando únicamente `X-CSRF-Token` de A a B
- **THEN** se registra el estado previo y solo se acredita el estado posterior después del fin confirmado del handler y de su trabajo asociado, antes de iniciar el siguiente POST
- **AND** el drenaje por petición conserva abierta la admisión; una confirmación incierta impide el siguiente envío y la limpieza dependiente, conserva el fallo original cuando exista y retiene la barrera.

#### Scenario: CA-30 Cierre supervisado del recorrido con dos sesiones

- **GIVEN** el recorrido completado o fallido con recursos registrados
- **WHEN** se cierra la admisión y se comprueba el drenaje global y la propiedad
- **THEN** el cierre positivo exige acreditar la restauración del árbol, el retiro de ambas sesiones propias que se hayan creado antes de la baja de la fixture, la preservación de recursos ajenos y el cierre del listener y de los recursos supervisados conforme a CA-24
- **AND** ante pérdida de vigencia, residuo o incertidumbre se contienen los recursos propios, se impiden las bajas afectadas y se conserva la barrera.
