# playwright-e2e Specification

## Purpose

Verificar la creación y preparación de pedidos en un navegador real con datos de prueba aislados.

## Requirements

### Requirement: Ejecución exclusiva

El comando `npm run test:e2e` SHALL ejecutar únicamente Playwright en testing y propagar fallos con salida distinta de cero.

#### Scenario: CA-1 Descubrimiento separado

- **GIVEN** las suites instaladas
- **WHEN** se comparan los listados de cada comando
- **THEN** Playwright descubre los dos recorridos y ningún caso de Node, Vitest o integración, y ninguno de esos ejecutores descubre recorridos E2E.

#### Scenario: CA-2 Configuración insegura

- **GIVEN** NODE_ENV distinto de test o ausente, secretos incompletos o destino fuera de la lista autorizada
- **WHEN** se solicita la ejecución
- **THEN** falla antes de arrancar la aplicación, enviar mutaciones o escribir datos, sin recurrir a configuración de desarrollo.

#### Scenario: CA-3 Destino efectivo rechazado

- **GIVEN** configuración válida pero base, rol o privilegios efectivos incompatibles
- **WHEN** se valida el arranque o se vuelve a comprobar la conexión de cada mutación
- **THEN** se bloquea la escritura y se aborta la ejecución, con extensions.code FORBIDDEN si el rechazo ocurre en el resolver.

#### Scenario: CA-4 Servidor propio

- **GIVEN** un servidor ajeno en el puerto previsto o un proceso propio que no confirma disponibilidad a tiempo
- **WHEN** se intenta iniciar la suite
- **THEN** falla sin enviar secretos ni mutaciones al destino y deja intacto el proceso ajeno.

#### Scenario: CA-5 Exclusión entre ejecuciones E2E participantes

- **GIVEN** dos invocaciones E2E que participan del mismo bloqueo sobre una base reservada en exclusiva, sin otros clientes ni `test:db` concurrente
- **WHEN** se intenta solaparlas
- **THEN** los recorridos se ejecutan de a uno y la segunda invocación falla antes del reset mientras dure la primera. La exclusión de `test:db` es operativa mientras no comparta el bloqueo.

#### Scenario: CA-6 Cierre

- **GIVEN** una ejecución exitosa, fallida o interrumpida de forma controlada
- **WHEN** termina el lanzador
- **THEN** no quedan procesos propios de servidor o navegador, conexiones ni bloqueos y la salida solo es exitosa si pasaron todos los casos seleccionados.

### Requirement: Preparación por recorrido

Cada recorrido SHALL comenzar con datos reproducibles y contexto nuevo, sin compartir cookies, almacenamiento ni pedidos. Solo el proceso de pruebas SHALL enviar X-Test-Token al servidor propio.

#### Scenario: CA-7 Orden obligatorio

- **GIVEN** una ejecución completa o individual autorizada
- **WHEN** va a comenzar cada caso
- **THEN** antes de preparar pedidos o navegar se ejecutan por separado resetear y luego sembrar en /graphql, ambas con HTTP 2xx, sin errores GraphQL y con data.resetear y data.sembrar respectivamente iguales al booleano true.

#### Scenario: CA-8 Fallo de preparación

- **GIVEN** fallo de transporte, HTTP no exitoso, redirección, JSON inválido, errors no vacío, campo ausente o valor distinto de true en cualquier paso
- **WHEN** se procesa el resultado
- **THEN** falla el caso sin continuar ni reintentar, se omite sembrar si falló resetear y no hay navegación ni creación de pedidos. Se conserva el código seguro cuando exista, incluido extensions.code FORBIDDEN por token inválido o INTERNAL_SERVER_ERROR por fallo interno.

#### Scenario: CA-9 Confidencialidad

- **GIVEN** secretos exclusivos del entorno y una corrida con éxito o fallo
- **WHEN** se revisan el entorno del navegador, solicitudes, almacenamiento, salida y artefactos
- **THEN** el token solo viaja en X-Test-Token desde Node a las dos mutaciones, nunca llega al navegador ni a otros destinos y los registros y evidencias no contienen secretos, contraseñas ni cookies.

#### Scenario: CA-10 Contextos independientes

- **GIVEN** un primer contexto con sesión o almacenamiento local
- **WHEN** se cierra y se abre el siguiente recorrido
- **THEN** el nuevo contexto parte sin sesión ni carrito heredado, incluso al invertir el orden.

### Requirement: Pedidos reales desde el navegador

Los recorridos SHALL usar el frontend, GraphQL y PostgreSQL reales sin mocks, sustitución de respuestas ni acciones de negocio simuladas. Las aserciones SHALL usar controles estables y resultados visibles.

#### Scenario: CA-11 Cliente realiza un pedido

- **GIVEN** catálogo sembrado y visitante sin sesión en /index.html
- **WHEN** agrega dos productos distintos, comprueba ambos renglones y cantidades y envía el formulario con mesa válida
- **THEN** una sola CrearPedido confirma ID, PENDIENTE, mesa y total, la pantalla muestra esos datos en su formato visible, el carrito queda vacío y el seguimiento del mismo ID reproduce productos, cantidades y total en ARS.

#### Scenario: CA-12 Barista completa su propio pedido de prueba

- **GIVEN** el caso de barra ejecutado solo tras reset y seed propios y un pedido PENDIENTE creado con crearPedido a partir de productos activos reales
- **WHEN** la barista inicia sesión por la interfaz de /barra.html, identifica su ID en pendientes, pulsa «Comenzar preparación», observa ese pedido en preparación y pulsa «Marcar como listo»
- **THEN** cambiarEstadoPedido confirma para ese ID EN_PREPARACION y luego LISTO una vez por acción, los contadores se actualizan, la tarjeta desaparece de ambas columnas tras reconciliar y el seguimiento público muestra «Listo» para ese ID.

### Requirement: Compatibilidad

La suite SHALL funcionar en Windows local con Node ^22.22.2 y TypeScript ^5.7.2 estricto, conservando los comandos existentes.

#### Scenario: CA-13 Windows local

- **GIVEN** Windows con PostgreSQL de testing preparado y Docker detenido
- **WHEN** se ejecuta npm run test:e2e desde Git Bash o PowerShell
- **THEN** ambos recorridos pasan juntos y por separado usando solo la base local autorizada.

#### Scenario: CA-14 Continuidad del Compose habitual

- **GIVEN** la configuración habitual del proyecto independiente del entorno de testing
- **WHEN** se ejecuta `docker compose up -d --build`
- **THEN** los servicios habituales arrancan y permanecen operativos sin requerir Chromium. La ejecución E2E en Docker es opcional y requiere aprobación del equipo. Si se habilita, conserva todos los controles de base-testing, con db-test sin puertos publicados y sin compartir base, rol, red, volumen ni contenedores habituales.

#### Scenario: CA-15 No regresión

- **GIVEN** la evidencia de línea de base disponible por plataforma y comando, con sus faltantes históricos explícitos y una referencia autorizada e identificada para el cotejo de los tramos sin constancia previa
- **WHEN** se acredita la matriz de regresión de tasks.md en los perfiles autorizados, mediante sus entradas efectivas o evidencias equivalentes por caso y revisión
- **THEN** se conservan cobertura y resultados sin regresiones nuevas, pasan tipos incluidos los E2E y Codegen, check:security termina en ✔ y los comandos generales no lanzan navegador ni reset o seed de testing. CA-22 se ejecuta sin cambios y se informa su resultado y código de salida real. Solo se clasifica como preexistente si coincide la causa documentada en Windows. Se registran las salidas reales y los cierres aplicables para las ejecuciones acreditadas.
