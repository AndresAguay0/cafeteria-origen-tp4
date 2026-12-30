# reserva-exclusiva-testing Specification

## Purpose

Coordinar ejecuciones de pruebas sobre destinos privados autorizados, con una reserva exclusiva por destino y evidencia de su vigencia antes de cargar la aplicación, durante las operaciones y hasta confirmar el cierre.

## Requirements

### Requirement: Admisión de destinos privados de testing

El runner SHALL admitir únicamente destinos dedicados autorizados según la decisión 56 y `base-testing`. MUST evaluar evidencia de topología, configuración y alcance según el perfil antes de conectar al destino. La autorización operativa exige una frontera vigente que restrinja el acceso de escritura a participantes admitidos.

#### Scenario: CA-1 Perfil local acreditado o incompleto

- **GIVEN** una entrada local con servicio e instancia autorizados, listener en loopback y puerto explícito, ámbito supervisado, esquema preparado y constancia operativa vigente de la política de acceso
- **WHEN** el runner contrasta la entrada con la evidencia del adaptador local
- **THEN** acepta iniciar la admisión solo si la evidencia requerida coincide
- **AND** ante servicio distinto, acceso externo observable, evidencia ausente o una entrada que solo declara `127.0.0.1`, rechaza sin invocar el conector ni habilitar trabajo de la suite.

#### Scenario: CA-2 Perfil Docker acreditado o incompleto

- **GIVEN** un perfil Docker que identifica daemon, proyecto de testing, contenedor de PostgreSQL, volumen, red y miembros permitidos, sin puerto de PostgreSQL publicado y sin app preexistente activa
- **WHEN** el runner compara el inventario del host con el perfil, incluido el destino efectivo de `db-test:5432`
- **THEN** solo admite la topología coincidente, preparada y con acceso restringido
- **AND** rechaza sin conectar ni lanzar la suite si faltan datos, hay un miembro externo, infraestructura compartida con desarrollo, un observador no autorizado con credenciales de escritura o un servicio distinto aunque se llame `db-test`.

### Requirement: Reserva por destino y acreditación anterior a la carga

El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.

#### Scenario: CA-3 Arranque sin reserva autorizada

- **GIVEN** la entrada de un consumidor que exige reserva, sin canal autorizado o con una referencia copiada, señal de entorno o acreditación de otra ejecución
- **WHEN** el bootstrap intenta acreditar al proceso
- **THEN** informa el rechazo con salida de error antes de evaluar la suite o la aplicación, construir su pool, preparar datos o iniciar el listener.

#### Scenario: CA-4 Admisión y reconocimiento de participantes legítimos

- **GIVEN** un runner con evidencia admitida, marca persistente propia y bloqueo vigente, y un proceso supervisado designado para esa misma ejecución
- **WHEN** el proceso se presenta por el canal asignado y registra sus recursos
- **THEN** recibe una acreditación para su destino, modo y capacidades y puede cargar su ruta autorizada en ese orden
- **AND** otro proceso, canal o capacidad queda denegado sin efecto, aun si conoce el identificador de ejecución.

#### Scenario: CA-5 Rechazo de otra ejecución independiente

- **GIVEN** dos invocaciones independientes que apuntan a la misma instancia y base autorizadas, incluso desde copias distintas o mediante alias
- **WHEN** la segunda intenta admitir su recorrido mientras existe la marca de la primera o el bloqueo compartido ya está ocupado
- **THEN** la segunda falla sin importar la suite, preparar datos, iniciar el servidor ni modificar la reserva ajena.

#### Scenario: CA-6 Imports y preparación antes del primer efecto

- **GIVEN** una suite cuyo grafo de imports estáticos alcanza la app y el pool y un hook que inicializa datos, o un servidor de pruebas con imports equivalentes
- **WHEN** se observa el arranque por la entrada reservada con la acreditación pendiente, rechazada y aceptada
- **THEN** la evaluación de módulos, la construcción del pool, la preparación y la escucha solo aparecen en la traza después de la acreditación y de instalar la guarda
- **AND** una precarga no autorizada se rechaza en la entrada controlada antes de iniciar la suite.

#### Scenario: CA-7 Modo y selección efectivos

- **GIVEN** una selección aprobada para `test` y otra delegación histórica con su modo explícito separado
- **WHEN** la entrada reservada recibe un entorno ausente, otro modo, una selección no autorizada o configuración heredada incompatible
- **THEN** la entrada deniega el arranque afectado sin cambiar el modo, ampliar la selección, ejecutar hooks ni omitir casos para producir una salida exitosa
- **AND** la configuración autorizada se conserva al crear sus procesos, sin propagarse al runner aislado ni a las delegaciones no incorporadas.

### Requirement: Control de conexiones y operaciones durante el recorrido

La infraestructura SHALL comprobar la reserva en cada operación de una conexión potencialmente escritora. MUST verificar destino, identidad efectiva y de sesión y privilegios de `base-testing` en el mismo cliente que escribe, incluso tras un préstamo o reconexión. La preparación, las peticiones, la verificación de persistencia y la limpieza propia MUST permanecer dentro del recorrido acreditado.

#### Scenario: CA-8 Destino, identidad o privilegios incompatibles

- **GIVEN** un proceso admitido y una conexión candidata que tiene endpoint, base, usuario efectivo, usuario de sesión o privilegios incompatibles, o que no puede acreditar alguno
- **WHEN** la aplicación, un fixture o la preparación intenta operar con ese cliente
- **THEN** la guarda rechaza y cierra o descarta la conexión afectada sin despachar SQL de negocio en ella, conserva el diagnóstico y revoca la admisión afectada.

#### Scenario: CA-9 Continuidad y capacidades del recorrido

- **GIVEN** un runner activo con app o servidor propio y participantes, pools y clientes explícitamente admitidos
- **WHEN** se preparan datos autorizados, se hacen peticiones, se verifica persistencia y se limpia con los clientes prestados o nuevos
- **THEN** se observa la autorización vigente en cada camino de acceso y la verificación del cliente real antes de habilitar su tramo escritor
- **AND** solicitar reset o seed desde una selección de limpieza individual o usar un cliente no registrado se rechaza antes de la operación, incluso con un token de reset válido.

#### Scenario: CA-10 Pérdida observable antes de una escritura o limpieza

- **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
- **WHEN** llega esa señal antes de despachar una nueva operación o un `COMMIT`
- **THEN** la infraestructura invalida las acreditaciones afectadas y bloquea ese despacho y las limpiezas que necesiten la reserva, incluidas las originadas por una petición o un hook de cierre
- **AND** permite notificar, contener y cerrar los recursos propios, registra el riesgo y preserva cualquier error anterior.

#### Scenario: CA-11 Propiedad dudosa, fallo previo y resultado de escritura incierto

- **GIVEN** un error del caso y un recurso cuya propiedad no está acreditada, o una escritura ya enviada cuyo resultado no se pudo conocer tras perder garantías
- **WHEN** el recorrido intenta resolver la limpieza y termina
- **THEN** conserva el recurso dudoso y evita reintentar a ciegas, informa residuos o incertidumbre junto al error original, con salida de error
- **AND** si el estado del destino requiere recuperación, conserva la barrera persistente aunque PostgreSQL ya no mantenga el bloqueo de sesión
- **AND** los diagnósticos de ejecución omiten secretos, SQL, trazas y datos de filas.

### Requirement: Cierre acreditado y liberación segura

El runner SHALL supervisar la ejecución desde la primera admisión hasta el cierre de todos sus recursos. MUST bloquear nuevas admisiones si falla la comprobación de cierre, propiedad de la marca o recuperación segura.

#### Scenario: CA-12 Liberación con confirmación positiva

- **GIVEN** un recorrido finalizado con propiedad y resultado determinados y con servidor, procesos hijos, pools o clientes registrados
- **WHEN** el supervisor drena el recorrido y recibe evidencia de cierre de los procesos y sus descendientes, listeners y conexiones, incluidos los backends identificados
- **THEN** bloquea nuevo trabajo, libera su bloqueo, confirma el cierre de la sesión de control y retira su marca persistente en ese orden
- **AND** recién entonces otra ejecución puede volver a iniciar la admisión.

#### Scenario: CA-13 Descendiente o conexión sin cierre acreditado

- **GIVEN** un intento de cierre cuyo hijo directo terminó, pero un descendiente, listener, pool, backend o sesión de control sigue pendiente o sin evidencia concluyente
- **WHEN** vence el plazo de cierre, cae el supervisor o el bloqueo de sesión se pierde y se intenta una nueva invocación
- **THEN** el destino sigue retenido y la nueva invocación se rechaza aunque el bloqueo esté disponible
- **AND** solo la recuperación autorizada con evidencia de cierre y resolución de residuos o descarte del destino puede levantar la retención. El cierre del hijo, una instantánea vacía o el vencimiento de un plazo no la levantan por sí solos.

### Requirement: Verificación de infraestructura aislada

Las suites aisladas de Vitest SHALL evaluar la infraestructura mediante dobles de sus límites operativos, sin credenciales, sin canal real de reserva y sin acceso a PostgreSQL. MUST conservar el patrón y el orden de guardas de `testing-infrastructure`.

#### Scenario: CA-14 Vitest sin acceso a PostgreSQL

- **GIVEN** Vitest con el guard anterior al setup de estado, puertos de control simulados y detectores de acceso por `Pool`, `Client` y apertura de red
- **WHEN** se evalúan admisión, importación, operación, pérdida y cierre con dobles
- **THEN** toda conexión observada pertenece a un doble sin red, los detectores registran cero accesos reales y ninguna suite invoca el runner operativo, Docker, PostgreSQL ni un bloqueo real.
