## ADDED Requirements

### Requirement: Autorización por proceso

El auxiliar SHALL admitir exclusivamente tests/seguridad-limites-consulta.test.ts y tests/seguridad-csrf-token-graphql.test.ts (futura). MUST fijar y revalidar la identidad absoluta resuelta y física de entrada y consumidor, PID, hilo principal y NODE_TEST_CONTEXT=child-v8. Los controles se repiten con dobles inertes para ambas rutas.

#### Scenario: CA-46 Entrada autorizada
- **GIVEN** cada ruta exacta en su proceso node:test independiente con concurrencia 1
- **WHEN** la suite invoca directamente al auxiliar antes y después de app con marco inmediato identificable y módulo CommonJS de entrada estable
- **THEN** coinciden la ruta física del marco y la entrada fijada, el módulo consumidor conserva su identidad y el registro y la caché reconocen una única instancia activa y exportación por PID

#### Scenario: CA-47 Ruta ajena
- **GIVEN** un homónimo en otro directorio, sufijo, enlace, grafía ambigua de Windows o ruta arbitraria
- **WHEN** se intenta activar incluso con comodín, patrón o filtro de CA coincidente
- **THEN** ninguno autoriza, la invocación falla antes de app sin delegar

#### Scenario: CA-48 Proceso incompatible
- **GIVEN** ejecución directa, envoltorio con o sin precarga, worker o contexto distinto
- **WHEN** se invoca la exportación desde la suite
- **THEN** la exportación inactiva lanza y el proceso falla sin instalación, app, db ni delegación

#### Scenario: CA-49 Caché y cambio de identidad
- **GIVEN** una exportación inactiva cacheada, instancia duplicada, caché sustituida, cambio de argv, marco ambiguo o consumidor ajeno incluso otra suite en el mismo hijo
- **WHEN** se intenta reutilizar o reinstalar la protección incluso presentando la ruta o el módulo legítimo desde otro consumidor
- **THEN** la invocación falla aun si se captura el error, sin reasignar la autorización ni aceptar cierre limpio. Ningún argumento declarado acredita al llamador

### Requirement: Arranque y alcance del bloqueo

El supervisor SHALL exigir Node oficial 22.22.2 verificado, entorno sintético, controles inertes previos, proceso node:test independiente por suite, concurrencia 1 y precarga antes de tsx. Solo la supervisión completa acredita regresiones selectivas antes del entorno de la decisión 56. En ambos modos cada suite MUST importar primero el auxiliar y verificarlo antes e inmediatamente después del require diferido de app.

#### Scenario: CA-50 Orden selectivo
- **GIVEN** un hijo supervisado con el entorno previsto
- **WHEN** se observa la carga
- **THEN** instalación precede a tsx, app y db en ese orden, con verificaciones a ambos lados de app, cierre limpio y cero delegaciones

#### Scenario: CA-51 Arranque inválido
- **GIVEN** precarga supervisada ausente o tardía, import inicial incorrecto, runtime sin verificar, configuración heredada o resolución incierta
- **WHEN** se revisan lanzamiento, entorno y orden
- **THEN** se aborta antes de app real sin aceptar el primer import ordinario como evidencia supervisada

#### Scenario: CA-52 Caché crítica
- **GIVEN** pg, pg/lib, pg-pool, src/app.ts o src/db.ts precargados individualmente o controlador nativo habilitado
- **WHEN** se intenta instalar
- **THEN** cada variante falla sin señal de instalación ni nuevas cargas de app o db ni llamadas originales

#### Scenario: CA-53 Independencia ordinaria
- **GIVEN** ambas suites inertes y una tercera libre con una consulta al doble
- **WHEN** se ejecutan con parámetros ordinarios sin precarga y se repite el experimento con precarga
- **THEN** hay tres PID distintos, dos instalaciones con cierre limpio y cero intentos, una sola delegación de la tercera y ninguna protección activa en ella ni en el supervisor
- **AND** en modo ordinario el primer import instala localmente todas las protecciones de integridad sin precarga global, sin presumir entorno sintético ni habilitar por sí mismo app real mientras falte el entorno de la decisión 56

### Requirement: Integridad y detección de accesos

El auxiliar SHALL resolver pg desde src/db.ts y sellar connect y query en Pool, Client y cada propietario efectivo heredado. MUST verificar antes y después de cada caso, al finalizar y en exit, además de al instalar y alrededor de app. Nunca restaurar ni delegar.

#### Scenario: CA-54 Referencias y descriptores
- **GIVEN** módulo, clases, prototipos, cadena de propietarios y funciones bloqueadoras registrados
- **WHEN** se intenta sustituir cada referencia o redefinir cada descriptor
- **THEN** los descriptores propios permanecen no escribibles, no configurables y no enumerables, toda redefinición incompatible lanza y toda divergencia efectiva invalida la ejecución al verificar

#### Scenario: CA-55 Cobertura temporal
- **GIVEN** marcadores de cada verificación y alteraciones efectivas independientes en cada frontera
- **WHEN** se recorre instalación, carga, dos casos, limpieza y salida
- **THEN** el control sano registra todas las fronteras y cada alteración persistente se detecta en la primera comprobación correspondiente con salida fallida

#### Scenario: CA-56 Intentos capturados
- **GIVEN** cada combinación de clase, propietario propio o heredado y método en importación, cuerpo, limpieza y salida antes del cierre
- **WHEN** se llama una vez y se captura el error
- **THEN** el contador irreversible pasa de 0 a 1, se fija salida 1, se emite bloqueado síncrono con PID y se lanza sin delegación, seguido de fallo con 1 al salir

#### Scenario: CA-57 Acceso posterior al cierre
- **GIVEN** un listener posterior a cierre con cero intentos
- **WHEN** se repite la matriz de métodos y receptores capturando dos intentos consecutivos
- **THEN** se observan bloqueado con 1 y 2 tras cierre, cero delegaciones y salida fallida, y el supervisor invalida incluso si se fuerza salida cero

### Requirement: Supervisión de evidencia

El supervisor SHALL repetir primero los controles inertes sin PostgreSQL y validar señales síncronas, identidad, terminación y TAP completos. MUST informar aislamiento y resultado funcional por separado y descartar evidencia anómala sin convertir fallos en aprobaciones.

#### Scenario: CA-58 Protocolo de señales
- **GIVEN** instalado y cierre únicos en orden con cero intentos del mismo hijo esperado
- **WHEN** se elimina, altera, duplica o invierte una marca, cambia PID, suite o ejecución, o aparece bloqueado, fallo o una marca tardía
- **THEN** cada variante invalida incluso con TAP aprobado y salida cero

#### Scenario: CA-59 Terminación anormal
- **GIVEN** un hijo que excede 60 segundos, termina por señal, falla al arrancar o deja salida truncada
- **WHEN** se supervisa la ejecución
- **THEN** se interrumpe si corresponde, se informa infraestructura inválida y no se acredita aislamiento ni rojo

#### Scenario: CA-60 TAP inconsistente
- **GIVEN** plan incompleto, totales contradictorios, caso omitido, adicional, duplicado, cancelado, skip, todo, fallo de hook o aborto
- **WHEN** se contrasta el TAP con el inventario exacto del modo
- **THEN** cada alteración invalida incluso si coinciden los totales de éxitos o fallos esperados

### Requirement: Modos y regresiones

Sin argumentos el supervisor SHALL ejecutar solo dobles, incluyendo el bloque contractual futuro hasta disponer del real. MUST rechazar modos desconocidos, argumentos adicionales y ausencia de la fuente requerida para una ejecución real. Todo modo real exige aislamiento acreditado, una suite y cero intentos hasta terminar.

#### Scenario: CA-61 Límites conservados
- **GIVEN** los controles negativos anteriores y ampliados pasan sin delegaciones protegidas
- **WHEN** se ejecutan seleccion y completo por separado
- **THEN** pasan 12 de 12 y 26 de 26 respectivamente con salida cero, inventario exacto del diseño y todas las aserciones funcionales intactas

#### Scenario: CA-62 Admisión de CSRF
- **GIVEN** la futura fuente ya existe y se solicita csrf-rojo o csrf-verde sin filtros
- **WHEN** se verifica el grafo, regresiones vigentes y ambos bloques reales de carga con dobles antes de ejecutar criterios
- **THEN** solo tras acreditar todos los controles se admite Supertest con app, SDL, contexto, sesiones en memoria y resolvers reales sin sustituciones ni preparación SQL

#### Scenario: CA-63 Verde auténtico
- **GIVEN** csrf-verde con infraestructura íntegra
- **WHEN** pasan exactamente una vez cada uno de sesion CA-24 a CA-29 con sus recorridos completos
- **THEN** se informan seis aprobados y cero fallos, aislamiento acreditado, verde auténtico y salida cero del hijo y supervisor

#### Scenario: CA-64 Rojo auténtico
- **GIVEN** csrf-rojo con infraestructura íntegra y Query sin csrfToken
- **WHEN** fallan exactamente una vez cada uno de sesion CA-24 a CA-29 exclusivamente por validación del campo ausente
- **THEN** cada fallo MUST correlacionar envío JSON, fuente y AST reales, único error efectivo de validación del nodo raíz csrfToken, su identidad en GRAPHQL_VALIDATION_FAILED antes de formatear, respuesta observada y recibida con único BAD_USER_INPUT y diagnóstico TAP de 200 esperado frente a 400. Exigir la cadena completa y corroboración independiente del diseño, seis fallos, cero aprobados, aislamiento acreditado y salida 1 conservada

#### Scenario: CA-65 Falso rojo o modo discordante
- **GIVEN** campo ausente con igual 400 sanitizado por transporte, parser, CSRF u otra causa incluso con control exitoso, eventos incompletos o cruzados, identidad de error distinta, otro campo, fallo de preparación o limpieza, diagnóstico ausente, mezcla de resultados, código contradictorio o resultado opuesto al solicitado
- **WHEN** se intenta acreditar el modo
- **THEN** el supervisor conserva los datos observados, informa la discrepancia y devuelve 2 sin acreditar el objetivo, igual que ante cualquier anomalía de aislamiento
