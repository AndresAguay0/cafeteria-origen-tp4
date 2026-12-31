# Diseño de la verificación de campos

## Context

En la revisión `afd784d60f51ace06fcbb4b4503f36c11a081022`, `crearPedido` es pública y valida la entrada antes de llamar a `crearDesdeGraphQL`. El servicio confirma cabecera e ítems en una transacción antes de devolver el pedido al resolver. Por eso un error de campo en la respuesta puede coexistir con una creación confirmada.

El SDL declara `crearPedido: Pedido!`, `Pedido.cliente: String`, `Pedido.mesa: Mesa` y `Mesa.pedidos: [Pedido!]!`. `Pedido.cliente` usa `tieneRol` y devuelve `null` sin error para visitantes y CLIENTE. `Mesa.pedidos` aplica `requerirRol` antes de consultar `pedidosPorMesa`. Ante denegación, la nulabilidad propaga el error hasta `mesa` y conserva el pedido y los campos públicos seleccionados. `formatError` entrega solo el mensaje fijo y `extensions.code`. Se mantienen las decisiones 2, 6, 23, 28, 30 y 31.

El contexto obtiene la sesión desde la cookie y crea DataLoaders por petición. La mutación invalida las listas de mesa después de confirmar el pedido. Para el personal autorizado, el resolver de `Mesa.pedidos` usa el cargador del contexto con sus argumentos efectivos. El valor provisional incluido por la mutación queda fuera de las aserciones. Las selecciones de falla 30 tampoco solicitan los campos que activan `itemsPorPedido` y `productoHistorico`.

## Goals / Non-Goals

Verificar la falla 30 por HTTP con el SDL, los resolvers, el contexto y el middleware reales. Se mantienen las políticas y los criterios de consulta de `autorizacion`, incluido CA-19. La verificación de creación conserva CA-24 a CA-29 y es independiente de las consultas, el historial y las mediciones de DataLoader a cargo de A.

C prepara y verifica sus casos, hooks, agentes HTTP y recursos propios. E mantiene la reserva, la acreditación, el proveedor, el transporte, el supervisor y la integración de selecciones y runners. `reserva-exclusiva-testing` cubre destino, privilegios, exclusión, vigencia y cierre. `adopcion-reserva-seguridad` cubre admisión, inventario, almacén compartido, drenaje, limpieza individual, errores y acreditación por selección. `fixtures-usuario-uuid-externo` aporta el contrato de la fixture. `integracion-runners-reserva` gobierna las baterías generales.

## Decisions

### Admisión y registro de los casos

La selección calificada usa el cambio `verificacion-autorizacion-campos`, el archivo `tests/seguridad-graphql.test.ts` y la capacidad `autorizacion`. E vincula el bloque efectivo, la revisión y el perfil con la reserva y la asignación del participante. `arrancarParticipante` en `scripts/testing/bootstrap-reserva.ts` acredita por canal al participante y el grafo con su inventario, instala la guarda antes de fijar `src/db.ts`, obtiene el permiso de escucha privada y carga la selección en el ciclo HTTP. La acreditación del grafo se obtiene sin evaluar la suite ni sus dependencias con efectos. Un rechazo en la admisión previa impide cargar la aplicación, los resolvers, el pool, la fixture y los hooks de la selección.

La ruta reservada registra exclusivamente los casos y hooks propios. La futura separación excluye la llamada raíz `verificarEntrada(__filename)`, el `before(conservarDestino)`, el `beforeEach` que carga `app`, `Query` y `formatError` por `require`, y el grafo que usa `entorno-seguridad.ts` para las guardas y los workers de desarrollo. Excluye los bloques históricos `Seguridad · GraphQL` y `Seguridad · Introspección por entorno`, incluidos sus CA homónimos, el esquema de prueba y el `fork` de `introspeccion-hijo.ts`. La ruta histórica conserva su registro y sus guardas. La ruta reservada difiere los imports con efectos, incluido `tests/usuario-exclusivo.ts`, hasta quedar admitida. Mantener `tests/helpers.ts` fuera de su grafo porque importa app, db e inicializador y registra un `after` raíz de cierre de pool. El cierre del pool queda en el participante supervisado, después de los cierres por caso.

Cada prueba de `node:test` cita su CA. `copiarInventarioAutorizado` de `scripts/testing/admision-seguridad.ts` exige esta forma lógica.

| Criterio | Registros de admisión | Escenarios efectivos |
| --- | --- | --- |
| CA-24 | Un `caso` | Anónimo |
| CA-25 | Un `caso` | CLIENTE |
| CA-26 | Un `padre` y tres `subcaso` con rol | MOZO, BARISTA y ADMIN |
| CA-27 | Un `caso` | Anónimo |
| CA-28 | Un `caso` | CLIENTE |
| CA-29 | Un `padre` y tres `subcaso` con rol | MOZO, BARISTA y ADMIN |

Son doce registros de admisión, con cuatro casos directos, seis subcasos y dos padres de agrupación. Los padres esperan sus subcasos secuenciales y carecen de una operación o fixture propia. El campo `rol` de `CasoSeguridad` solo existe para `subcaso`. C obtendrá de la implementación los archivos y el grafo de carga, bloques, hooks, títulos efectivos, jerarquía y subcasos de Node para entregarlos a E. La tabla fija el alcance lógico. El inventario físico y su registro quedan pendientes.

### Preparación, identidad y transporte

- Generar un UUID v4 canónico por escenario efectivo y rol, también para los dos escenarios anónimos. Usarlo para correlacionar el cliente sintético y el producto exclusivo. Registrar la limpieza y las identidades esperadas antes de la primera operación capaz de crear cada recurso. El registro mutable conserva marcas, intentos e ids confirmados y queda disponible para el cierre aun ante errores.
- En la preparación acreditar ausencia de la marca de producto y crear un producto activo propio de precio conocido, con SQL parametrizado y alta sin sobrescritura. Capturar de inmediato el id confirmado por `RETURNING`; ante colisión conservar la fila ajena. Preparar las operaciones propias por los accesos que componga E con `crearPoolReservado`, usando propósitos fijos `preparacion`, `persistencia` y `limpieza`. El pool de la aplicación usa el proveedor instalado con `peticion`, incluida la transacción del servicio. Las guardas se aplican mediante el proveedor y sus puertos existentes. La selección debe acreditar las capacidades de participante `preparar`, `leer` y `escuchar` que respaldan esos propósitos.
- Para CLIENTE, MOZO, BARISTA y ADMIN usar `conUsuarioExclusivo(rol, caso, { uuid })` con el `Rol` interno en minúsculas. La fixture genera `fx_<uuid>`, entrega `{ id, username, password }` y hace su alta y baja a través del acceso reservado asociado al pool fijado. Registrar el puerto `HttpCasoSeguridad` para ese username antes de invocar la fixture, de modo que el ciclo pueda vincularlo antes del alta y ejecutar su `limpiarDependencias` después del drenaje. En los casos anónimos usar la identidad `anonimo` del transporte y cerrar el caso con las mismas interfaces de admisión y drenaje, sin fixture de usuario.
- En el callback de la fixture, preparar el producto y la sesión sintética vigente con la identidad y el rol leídos de la fila propia del usuario. Registrar el sid exclusivo y usar un token CSRF propio aleatorio. Antes de escribir la sesión, comprobar que el sid está libre en el mapa `sesiones` real que comparten aplicación y fixture. Abrir el transporte con la identidad `sesion-sintetica` y su sid. Usar `abrirCasoSupertestSeguridad` con el agente privado por caso contra la aplicación real en loopback y puerto efímero. Usar la cookie propia para `yo { id usuario rol }` y para la mutación. Comprobar id, nombre de usuario y rol mediante `yo` antes de escribir el pedido. En los casos anónimos comprobar `yo: null` y enviar ambas peticiones sin cookie. No compartir agentes ni iniciar un listener por fuera del transporte compartido.
- El puerto de atención observa el fin del handler y registra mediante `registrarTrabajo` el trabajo asociado que pueda continuar. El recorrido de E muestra la composición y la necesidad de reportar incertidumbre ante cierre prematuro. La implementación de C deberá acreditar este límite para GraphQL y la transacción de creación.

### Petición, persistencia y cierre

1. Enviar POST JSON a `/graphql` con variables, un ítem de cantidad uno y precio conocido, un cliente sintético único de menos de 100 caracteres y mesa válida de 1 a 20 para CA-27 a CA-29. Mantener el id raíz sin alias. En CA-25 usar `nombre: cliente` en un fragmento sobre Pedido y en CA-28 `historial: pedidos { id }` en un fragmento sobre Mesa. Validar el cuerpo desde `unknown` con tipos estrictos.
2. Registrar el intento antes de enviar y capturar el id positivo de `data.crearPedido.id` antes de las aserciones, incluso en respuestas parciales. Corroborar el id y su vínculo a través de `pedido_items` con el producto de propiedad confirmada. Leer la fila persistida y el ítem por acceso de `persistencia`. En CA-24 y CA-25 cotejar el nombre exacto por id en PostgreSQL y buscar su ausencia en todo el cuerpo HTTP. En CA-27 y CA-28 comparar la estructura completa de datos y el error público exacto, con `mesa: null` y sin historial, `path`, `locations`, trazas, SQL ni extensiones adicionales. En CA-29 comprobar número y forma de la lista y de cada id presente sin exigir cantidad, orden ni contenido histórico.
3. Cerrar la admisión HTTP y confirmar el fin de solicitudes y del trabajo asociado con el ciclo compartido antes de limpiar. Para casos con fixture, `conUsuarioExclusivo` aplica ese orden al salir del callback y llama a `limpiarDependencias` antes de retirar las sesiones y el usuario. Para los anónimos, cerrar admisión y usar `confirmarDrenaje` sobre el puerto del caso, seguido de la limpieza específica. Aplicar el mismo orden ante errores de preparación, respuesta perdida o aserción fallida, sobre los recursos que hayan podido crearse. Una promesa del agente resuelta o un socket cerrado no acreditan por sí solos el fin del trabajo del servidor.
4. Con drenaje confirmado y reserva vigente, buscar candidatos mediante el producto exclusivo aunque falte el id HTTP. Para recuperar un pedido, exigir vínculo inequívoco con el producto propio, correspondencia con el intento registrado y concordancia con los ids confirmados. La marca de cliente aporta evidencia adicional de correlación, y un nombre mal persistido puede ser el fallo que se investiga. Un id HTTP, un nombre, una mesa o una coincidencia de prefijo por sí solos son insuficientes. Preservar los candidatos con propiedad dudosa y señalizar el cierre incompleto. Ante una escritura que el proveedor declare incierta, respetar su revocación y retención. Una respuesta HTTP ausente solo permite conciliación dentro del caso si la reserva y las consultas siguen acreditadas y el trabajo terminó.
5. Borrar solo pedidos propios confirmados con SQL parametrizado y un predicado que compruebe el vínculo registrado. La FK elimina sus ítems en cascada. Verificar su ausencia y solo entonces retirar el producto propio por id y marca acreditados, comprobando que no quedan referencias. La fixture retira y verifica en el mapa efectivo las sesiones concordantes por id y username, valida la propiedad del usuario y comprueba su baja. Comparar la presencia de los recursos ajenos observados antes y después, mediante lecturas autorizadas y sin alterar esos recursos. Evitar reset, seed, TRUNCATE, inicializaciones y bajas globales, borrados por prefijos compartidos y reinicios de secuencia.
6. Conservar el error original y agregar los errores de drenaje, limpieza y cierre en orden causal. Completar los cierres independientes que sigan acreditados. La pérdida de vigencia impide nuevos despachos y las bajas afectadas. Ante propiedad ambigua, incertidumbre o residuos, preservar los recursos dudosos y comunicar al supervisor por los puertos de retención existentes. Confirmar el cierre del listener y reportar el resultado al participante. E supervisa el cese de listeners, procesos, pools, clientes y backends y decide la liberación de la barrera según el cierre acreditado. Una barrera retenida sigue el procedimiento de recuperación autorizado.

## Risks / Trade-offs

La acreditación de E en `docs/base-testing.md` corresponde a su recorrido `sesion-cookies` de Docker privado desde WSL2. La selección de falla 30 necesita autorización propia y un perfil existente acreditado para su destino. Los comandos históricos de Docker, una entrada directa de Node, un filtro `--test-name-pattern` y el preflight CA-5 por sí solos carecen de esa autorización. El avance de los runners generales verifica el inventario funcional por archivo. La integración y acreditación de las selecciones reservadas siguen pendientes.

Antes de habilitar la selección se debe confirmar con E el registro exclusivo, los propósitos y puertos compuestos, la observación del fin del trabajo GraphQL y el cierre. Reportar residuos o incertidumbre con identificadores sintéticos y diagnósticos saneados, sin cookies, secretos, SQL ni detalles internos.

### Secuencia de trabajo y metodología

1. Tomar como antecedente la acreditación de infraestructura de E ya documentada.
2. Adecuar esta especificación de C a las interfaces integradas.
3. Obtener revisión y aprobación grupal de la adecuación SDD.
4. Implementar el registro, los tests y los auxiliares de C sin ejecutar pruebas persistentes.
5. Obtener el inventario exacto y entregarlo a E.
6. Esperar la integración y autorización explícita de E para la selección revisada.
7. Coordinar la ventana, la custodia y el destino privado del perfil acreditado.
8. Ejecutar por primera vez los escenarios mediante la entrada autorizada.
9. Registrar los resultados efectivos y aplicar la excepción metodológica de verde inicial aprobada por el grupo cuando corresponda.
10. Completar las verificaciones integrales autorizadas, documentar la evidencia y cerrar el cambio.

La primera ejecución puede revelar un verde inicial o incumplimientos reales. Registrar los resultados de Node por caso y rol y el estado de la ejecución supervisada. La salida del bootstrap por sí sola solo indica si se acreditó el recorrido. Si la aplicación existente satisface los criterios, registrar el verde inicial y el commit de regresión después de la spec, sin exigir un `feat` vacío. Ante fallos, distinguir infraestructura, datos de preparación y sesión de incumplimientos de contrato. Analizar los fallos reales según el alcance de C y obtener la definición grupal que corresponda antes de corregir producción o el contrato. Mantener las aserciones y controles, sin introducir fallos artificiales ni commits vacíos. La adecuación documental no ejecuta ninguna fase TDD.
