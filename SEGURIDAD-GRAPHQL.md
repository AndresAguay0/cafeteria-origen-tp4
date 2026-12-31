# Seguridad GraphQL — Cafetería Origen

## 1. Introducción

Este informe del TP Final de Programación IV analiza las fallas 25 a 32 durante la migración de REST a GraphQL, y las fallas 8 y 17 a 20 en la sección 4. La revisión documental de C llega a `aff96f5` (PR #141). La sección 4 conserva el corte de B en `00766e5` (PR #138). No se encontró la consigna original del TP Final en el repositorio. El alcance sigue los requisitos comunicados por el integrante C, las [decisiones del equipo](decisiones.md) y las [especificaciones de OpenSpec](openspec/specs/).

La lectura del código permite identificar controles. Los tests escritos indican qué casos se cubren. Para afirmar que pasaron se necesita además un registro de ejecución. La sección 5 identifica las ejecuciones históricas. En esta actualización solo se revisaron artefactos y registros.

## 2. Estrategia general de seguridad

En un mismo endpoint se puede pedir el catálogo, iniciar sesión o seleccionar datos de una mesa. Por eso el tamaño del mensaje, el trabajo que pide la operación y el permiso para leer cada dato requieren controles distintos.

1. [Express](src/app.ts) limita el JSON antes de entregarlo a Apollo.
2. [Apollo Server](src/graphql/servidor.ts) aplica prevención de CSRF, desactiva lotes HTTP y valida la operación contra el [SDL](src/graphql/schema.graphql). Las reglas adicionales cuentan alias y profundidad. Un plugin estima el costo antes de ejecutar los campos.
3. El [contexto por petición](src/graphql/contexto.ts) recupera el usuario de la sesión o usa `null`. Los resolvers validan argumentos y aplican permisos. Los servicios acceden a PostgreSQL.
4. El [formateador de errores](src/graphql/seguridad.ts) separa los mensajes públicos de los detalles internos. Los rechazos anteriores a Apollo requieren tratamiento propio.

Los números de decisión remiten a [decisiones.md](decisiones.md). Los CA se identifican por capacidad. Para `servidor-graphql` se consulta la [especificación consolidada](openspec/specs/servidor-graphql/spec.md) (CA-1 a CA-28). Los ejemplos de cálculo son ilustrativos.

## 3. Vulnerabilidades específicas de GraphQL

### 3.1. Falla 25 — Introspección en producción

La introspección describe tipos, campos, argumentos y operaciones. Publicarla facilita identificar, por ejemplo, las mutaciones administrativas. La decisión 38 conserva esa herramienta para desarrollo. El [servidor](src/graphql/servidor.ts) usa `introspection: config.nodeEnv !== 'production'`. La [configuración](src/config.ts) toma `NODE_ENV` y, si falta, usa `development`. El despliegue debe fijar **`NODE_ENV=production`**. Desactivar la página de bienvenida con `ApolloServerPluginLandingPageDisabled()` elimina la interfaz interactiva en ambos entornos. La regla de introspección controla las consultas al esquema.

Los [tests HTTP](tests/seguridad-graphql.test.ts) arrancan un proceso Node por caso con el entorno fijado antes de importar la aplicación. Así evitan reutilizar configuración de otro caso. Los [CA-25 a CA-28 de servidor-graphql](openspec/specs/servidor-graphql/spec.md) tienen estos [resultados registrados](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md).

| CA | Entorno y selección | Resultado |
|---|---|---|
| 25 | Producción, `__schema` | HTTP 400, solo errores, `BAD_USER_INPUT` |
| 26 | Producción, `__type` | HTTP 400, solo errores, `BAD_USER_INPUT` |
| 27 | Desarrollo, introspección estándar | HTTP 200, raíz `Query` sin errores |
| 28 | Producción, `{ __typename }` | HTTP 200, devuelve `Query` |

Se conserva la [comprobación manual de ambos entornos](scripts/verificar-introspeccion.sh). CA-28 confirma que sigue disponible una consulta ordinaria, sin probar acceso a datos privados. Aunque alguien conozca todo el SDL, la autenticación y los permisos deben seguir funcionando.

### 3.2. Falla 26 — Alias y fuerza bruta

Los alias permiten seleccionar varias veces un campo con distintos argumentos en una operación. Contar solo solicitudes HTTP podría subestimar los intentos de inicio de sesión. Se combinan dos medidas.

- La [regla de alias](src/graphql/maximoAlias.ts) admite hasta **5 por operación**. Suma los campos con alias en cualquier nivel, incluidos fragmentos en línea y cada uso de un fragmento nombrado. Con seis rechaza antes de ejecutar y se publica `BAD_USER_INPUT` (decisiones 31 y 36).
- El [resolver de login](src/graphql/resolvers/mutation.ts) registra cada intento que llega a ejecutarse antes de validar las credenciales. El [servicio](src/services/sesion.service.ts) y el [limitador compartido con REST](src/middleware/limiteLogin.ts) usan `MemoryStore`, clave `req.ip ?? ''` y **5 fallos en 15 minutos**. El sexto intento queda bloqueado con `TOO_MANY_REQUESTS` y «Demasiados intentos. Probá más tarde.». Un éxito descuenta su incremento, conservando fallos previos. Las entradas vacías cuentan aunque devuelvan `BAD_USER_INPUT`. Las credenciales inválidas reciben `UNAUTHENTICATED` (decisiones 16, 33 y 35).

La mutación ejecuta los campos raíz en serie. Como `login` devuelve `Usuario!`, el primer error de login se propaga hasta `data: null` e interrumpe los campos siguientes. Varios login inválidos con alias en esa operación suman un solo fallo (decisión 39). El contador depende del proceso, se pierde al reiniciarlo y no se comparte entre réplicas. Distintos usuarios con la misma IP comparten cupo.

Los [CA-13 a CA-15 de servidor-graphql](tests/seguridad-graphql.test.ts) cubren cinco, seis y fragmentos. Para [sesion](openspec/specs/sesion/spec.md), [CA-7 a CA-10](tests/seguridad-sesion-limite.test.ts) cubren el contador, éxitos y corte por nulabilidad, y [CA-11](tests/seguridad-sesion-graphql.test.ts) verifica el exceso de alias. La batería histórica incluye ambos niveles de control.

### 3.3. Falla 27 — Profundidad de consultas

Recorrer repetidamente relaciones como `Pedido.mesa` y `Mesa.pedidos` puede encadenar resoluciones costosas. La [regla de profundidad](src/graphql/maximaProfundidad.ts) mide el camino más largo desde el primer campo, incluida la hoja. Los fragmentos aportan sus campos sin agregar un nivel por el envoltorio. Se excluyen las ramas `__schema` y `__type`.

La decisión 49 admite **6 niveles**. El séptimo se rechaza durante la validación con `BAD_USER_INPUT`, antes de ejecutar resolvers. En [limites-consulta](openspec/specs/limites-consulta/spec.md), los [tests de CA-1 a CA-3 y CA-12 a CA-14](tests/seguridad-limites-consulta.test.ts) comprueban las fronteras, los fragmentos, la convivencia con introspección y el mensaje fijo. El resultado histórico de S08 figura en la sección 5. Una consulta poco profunda todavía puede solicitar muchos productos o pedidos simultáneamente.

### 3.4. Falla 28 — Costo de consultas y paginación

**Evidencia estática en `aff96f5`.** Las cuatro colecciones de la decisión 9 aplican `LIMIT` parametrizado. En cada una se valida el entero de 1 a 100 antes de llamar al servicio de listado. Si se omite o llega `null`, se usa 50. La validación del campo anidado puede ocurrir después de leer el pedido padre.

Dos operaciones de igual profundidad pueden recorrer cantidades muy distintas de registros. Según las decisiones 9 y 49, el [plugin de costo](src/graphql/maximoCosto.ts) evalúa la operación seleccionada en `didResolveOperation`, con las variables de esa petición, antes de ejecutar resolvers.

- Cada hoja cuesta 1. Un objeto cuesta 1 más la suma de sus subcampos. Para una lista con argumento `limit` se calcula `1 + limit × suma de subcampos`.
- Se consideran literales, variables y sus valores predeterminados. Un límite omitido o `null` usa el valor del SDL, 50. El cálculo acota el multiplicador a 1–100 y usa 100 si no obtiene un número. Esa acotación solo sirve para estimar. Los resolvers implementados rechazan enteros fuera de rango con `BAD_USER_INPUT` si la operación llega a ejecutarse.
- Se suma cada selección, incluidos alias, fragmentos en línea y cada aparición de un fragmento nombrado, aunque su costo se calcule una sola vez. `__schema` y `__type` aportan cero sin eximir a los campos vecinos. El cálculo puede detenerse en 1001.
- El [diseño de limites-consulta](openspec/changes/archive/2026-12-17-limites-consulta/design.md) cuenta una sola vez los subcampos de listas sin `limit` como `Pedido.items`, `usuarios`, `variedades`, `reportePorOrigen` y `cantidadVendidaPorTipo`. Los pedidos nuevos admiten hasta 20 ítems. Usuarios y reportes requieren ADMIN, pero su volumen puede variar.

Por ejemplo, `{ productos(limit: 2) { id nombre } }` cuesta 5 aunque no haya productos disponibles. **1000 se admite por costo**. Superarlo produce HTTP 429, `TOO_MANY_REQUESTS` y «La consulta supera el costo permitido.». Repetir la misma selección no reduce el costo.

| Colección | Aplicación efectiva del límite en este corte |
|---|---|
| `Query.productos` | [Query](src/graphql/resolvers/query.ts) valida con Zod y pasa el límite al [catálogo](src/services/catalogo.service.ts), que filtra, ordena por tipo, variedad e id y agrega un parámetro a `LIMIT`. [Tests de catálogo](tests/catalogo-graphql.test.ts) cubren el máximo y valores inválidos. |
| `Query.resenas` | La misma validación alimenta [listarRecientes](src/services/comentarios.service.ts), con orden por ID descendente y `LIMIT $1`. [Tests de reseñas](tests/resenas.test.ts) cubren omisión, `null`, 1 y 100. |
| `Query.pedidos` | [Query](src/graphql/resolvers/query.ts) exige personal autorizado. El [listado compartido](src/graphql/resolvers/pedido.ts) valida y delega al [servicio](src/services/pedidos.service.ts). Se filtra por mesa y estado cuando corresponde, se ordena por ID numérico (`DESC` por defecto o con `null`, `ASC` admitido) y se aplica `LIMIT $3`. |
| `Mesa.pedidos` | El [resolver](src/graphql/resolvers/mesa.ts) exige el rol, fija el número de la mesa padre y pasa estado y límite al mismo listado. El SQL filtra antes de ordenar por ID descendente y limitar. |

**Cobertura existente.** [Filtros](tests/gestion-pedidos-filtros.test.ts) y [límites](tests/gestion-pedidos-limites.test.ts) cubren ambas rutas, incluidos 50 por defecto, 1, 7 y 100, y rechazo de 0, negativos y 101 sin delegar. [Cola de barra](tests/cola-barra-listado.test.ts) distingue el orden de raíz del de mesa y comprueba las dos direcciones SQL fijas. Estos topes recortan resultados sin cursor ni desplazamiento. El costo puede subestimar listas sin multiplicador y no predice filas leídas, tiempo, memoria ni bytes.

Los [tests de limites-consulta](tests/seguridad-limites-consulta.test.ts), CA-4 a CA-15, usan SDL real y resolvers de prueba con contador. Cubren 1000/1001, variables, fragmentos, límites inválidos, panel, barra, introspección y mensajes. Pasar esas operaciones con dobles deja pendiente medir el acceso real a PostgreSQL. **Pendiente de integración.** El [archivo de loaders](src/graphql/loaders.ts) aún no implementa DataLoader. La integración del integrante A debe comprobar también el objetivo de hasta cuatro consultas SQL para `ConsultarBarra` (decisión 50).

### 3.5. Falla 29 — Batching

Un array JSON permitiría enviar varias operaciones independientes en una sola petición, por ejemplo varias mutaciones. A diferencia de los alias, cada elemento tendría su propia operación. [Apollo](src/graphql/servidor.ts) fija `allowBatchedHttpRequests: false`. El rechazo se publica como `BAD_USER_INPUT` según el tratamiento de errores de petición de la decisión 34.

En [servidor-graphql, CA-16](tests/seguridad-graphql.test.ts), se envían dos mutaciones de prueba y se compara el contador antes y después. La aserción exige que ninguna se ejecute. La evidencia histórica es la del conjunto de tests. Este control limita el transporte HTTP. DataLoader agrupa lecturas internas durante una petición para reducir consultas repetidas y cumple otra función.

### 3.6. Falla 30 — Autorización por campo

Autenticar permite identificar a quien realiza una petición. Autorizar implica decidir qué puede hacer o leer. Una persona puede crear un pedido sin iniciar sesión. Si bastara ese permiso para resolver todos los campos anidados, podría ver nombres o pedidos de otras personas a través de la mesa.

Las decisiones 2, 23 y 28 y la capacidad [autorizacion, CA-6 a CA-9 y CA-17 a CA-19](openspec/specs/autorizacion/spec.md) se reflejan en dos controles de producción. [Pedido.cliente](src/graphql/resolvers/pedido.ts) consulta `tieneRol` y oculta el nombre sin emitir error. [Mesa.pedidos](src/graphql/resolvers/mesa.ts) llama a `requerirRol` antes de validar y consultar el historial de la mesa. Ambos usan los [helpers de seguridad](src/graphql/seguridad.ts), incluso cuando la raíz permite acceso público.

| Identidad | `Pedido.cliente` | `Mesa.pedidos` si hay mesa |
|---|---|---|
| Anónimo | `null` sin error | `UNAUTHENTICATED` |
| CLIENTE | `null` sin error | `FORBIDDEN` |
| MOZO | Nombre si existe | Lista permitida |
| BARISTA | Nombre si existe | Lista permitida |
| ADMIN | Nombre si existe | Lista permitida |

En el SDL, `cliente: String` admite `null`. En cambio, `pedidos: [Pedido!]!` no admite una lista nula. Si falla la autorización, el error se propaga hasta `mesa: Mesa`, que sí admite `null`. Así se pueden conservar `id` y `total`. Un error en la selección anidada tampoco implica que se haya revertido la creación.

Los [tests de autorización](tests/autorizacion.test.ts) ejercitan helpers. Los [funcionales de creación](tests/crear-pedido.test.ts) comprueban, entre otros casos, que un nombre guardado quede oculto en la respuesta pública. La [ampliación de autorizacion](openspec/changes/archive/2026-12-28-verificacion-autorizacion-campos/specs/autorizacion/spec.md), integrada como especificación por PR #102 (`adaa0ef`), exige comprobar por HTTP los siguientes resultados de `crearPedido` con estado 200.

| CA | Resultado esperado de la regresión |
|---|---|
| 24 y 25 | Anónimo y CLIENTE reciben id y total, clave `cliente` presente en `null`, sin errores ni nombre en la respuesta. |
| 26 | MOZO, BARISTA y ADMIN reciben por separado el nombre sintético enviado y el id, sin errores. |
| 27 | Sin sesión, `mesa: null`, id y total conservados. Único error `UNAUTHENTICATED`, «Necesitás iniciar sesión.». |
| 28 | Con CLIENTE, misma propagación. Único error `FORBIDDEN`, «No tenés permisos para esta operación.». |
| 29 | Cada rol del personal recibe id, número de mesa y lista no nula, vacía o con pedidos de id válido, sin errores. |

**Evidencia disponible y alcance pendiente.** En [consulta-pedido](openspec/specs/consulta-pedido/spec.md), los [casos HTTP CA-12 a CA-14](tests/consulta-pedido-http.test.ts) cubren el nombre oculto o visible con pedidos persistidos. Los [casos con alias](tests/consulta-pedido.test.ts) complementan esa lectura. [CA-15 a CA-17](tests/consulta-pedido-mesa.test.ts) cubren propagación hasta `mesa`, historial filtrado y delegación por rol. En [gestion-pedidos](openspec/specs/gestion-pedidos/spec.md), [CA-1 a CA-4](tests/gestion-pedidos-acceso.test.ts) comprueban la denegación sin delegar, el acceso del personal por ambas rutas y listas vacías.

Los diez escenarios CA-24 a CA-29 sobre la respuesta de `crearPedido` aprobaron en `a9d6c5b`, según la acreditación operativa de E de la sección 6.4. Las pruebas de lectura tienen un alcance distinto. CA-29 admite una lista vacía. La [confirmación previa de C](docs/sesiones/2026-12-18-autorizacion-campos-aislamiento-abreviada.md) documenta el acuerdo metodológico de verde inicial.

### 3.7. Falla 31 — Sugerencias del esquema

Incluso con introspección restringida, una sugerencia ante un nombre mal escrito podría revelar campos de administración, argumentos, tipos o valores de enum. Por las decisiones 30, 31 y 34, [formatError](src/graphql/seguridad.ts) convierte `GRAPHQL_VALIDATION_FAILED` y `BAD_REQUEST` en `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Reconstruye los errores esperados con mensajes fijos y código, sin copiar la entrada ni extensiones internas. Para errores inesperados registra el detalle internamente con `console.error` y devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». [Apollo](src/graphql/servidor.ts) también desactiva `includeStacktraceInErrorResponses`.

Los [tests de servidor-graphql, CA-9 a CA-12 y CA-17](tests/seguridad-graphql.test.ts) comprueban el formato, los errores inesperados y la conservación de códigos permitidos. En `development`, CA-17 cubre las cuatro clases de sugerencia y CA-12 revisa la ausencia de trazas. Están incluidos en el resultado histórico del archivo. Reducir las pistas no impide inferir partes del esquema a partir del cliente o de respuestas válidas. El registro interno también requiere acceso restringido.

### 3.8. Falla 32 — Tamaño del cuerpo HTTP

Un JSON excesivo consume recursos antes de que GraphQL pueda validar profundidad o costo. [Express](src/app.ts) monta en `/graphql` un parser de `100kb` antes del general de REST de `1mb`. Para `POST /graphql` la frontera inclusiva es **102400 bytes** del JSON codificado en UTF-8. Contar caracteres sería incorrecto para texto multibyte.

El middleware específico intercepta `entity.too.large` con estado 413 antes de Apollo. Usa [errorConMensajeFijo](src/graphql/seguridad.ts) (decisiones 30 y 31). A los 102401 bytes responde HTTP 413, `application/json`, sin `data` ni ejecución de resolvers.

```json
{"errors":[{"message":"Los datos enviados no son válidos.","extensions":{"code":"BAD_USER_INPUT"}}]}
```

Los [CA-18 a CA-24 de servidor-graphql](openspec/specs/servidor-graphql/spec.md) y sus [tests HTTP](tests/seguridad-graphql.test.ts) separan la protección de tamaño del contrato de respuesta.

| CA | Comprobación | Primera ejecución |
|---|---|---|
| 18 y 19 | Se aceptan 102399 y 102400 bytes respectivamente. | Pasaron |
| 20 | Un byte de exceso, sin datos y con un solo error. | Faltaba el arreglo `errors`. |
| 21 | HTTP 413, JSON y `BAD_USER_INPUT`. | Faltaba el código. |
| 22 | Solo mensaje fijo y código permitido. | Se exponía el mensaje del parser. |
| 23 | El contador de `Query.yo` permanece en uno tras el control positivo y el rechazo. | Falló solo por el código ausente. |
| 24 | Dos respuestas REST 404 iguales y salud HTTP 200. | Pasó |

El [registro TDD](openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) muestra que antes ya se rechazaba el exceso con HTTP 413 y `{"error":"request entity too large"}`. La especificación `660b684` entró por PR #93. Al commit rojo `5c219eb` siguió el verde `ba3cd1c` sin cambiar las aserciones. El PR #96 (`7d02376`) integró el cambio. Los siete criterios pasaron. El caso muestra por qué conviene verificar tanto el código HTTP como el cuerpo y los efectos de la operación. El límite de entrada deja a cargo de otros controles el trabajo de una consulta pequeña.

### 3.9. Compatibilidad de las operaciones del frontend

La [ampliación de limites-consulta](openspec/changes/archive/2026-12-21-compatibilidad-seguridad-frontend/specs/limites-consulta/spec.md) del PR #134 actualizó CA-11 y agregó diez escenarios CA-16 a CA-20. El PR #141 integró las [regresiones HTTP](tests/seguridad-limites-consulta.test.ts). En `aff96f5` se distinguen dos fuentes.

- [El auxiliar de documentos](tests/documentos-frontend.ts) extrae los literales del AST JavaScript, compara el AST GraphQL con el contrato y revisa las variables y llamadas. Las diez operaciones efectivas son `ConsultarBarra`, `CambiarEstadoBarra`, `ObtenerCatalogo`, `ConsultarSesion`, `IniciarSesion`, `CerrarSesion`, `CrearPedido`, `ConsultarPedido`, `ConsultarResenas` y `PublicarResena`. [El cliente común](src/public/js/graphql.js) se comprueba por separado para POST `/graphql` y el cuerpo JSON `{ query, variables }`.
- `CrearPedido` y `ConsultarPedido` siguen el [contrato de carrito y seguimiento](openspec/changes/frontend-carrito-pedidos/specs/frontend-carrito-pedidos/spec.md), CA-12 y CA-21. `ConsultarResenas` y `PublicarResena` siguen el [diseño de reseñas](openspec/changes/frontend-resenas/design.md). PR #163 corrigió la detección AST. `4a504db` vinculó los literales reales de pedidos y `9e990c6` hizo lo propio para reseñas, conservando los contratos aprobados.

**ConsultarBarra.** El CA-11 anterior omitía el orden. La operación real pide `pendientes` (`PENDIENTE`) y `enPreparacion` (`EN_PREPARACION`), ambos con `orden: ASC` y `limit: 50`. Son dos alias de los cinco permitidos. El camino hasta `items.producto.nombre` alcanza profundidad 4 de 6. Cada columna cuesta `1 + 50 × 8 = 401`, en total **802 de 1000**. Se comprueban dos llamadas diferenciadas al sustituto de `Query.pedidos`, una por estado. El cuerpo medido fue de **713 bytes**. Las llamadas al sustituto no permiten contar consultas SQL.

Los escenarios pasan por Express y Apollo con el SDL y las protecciones reales. Se contrasta la longitud en bytes UTF-8 del JSON serializado con `Content-Length`, y se comprueban variables, argumentos recibidos, llamadas, HTTP 200, datos y ausencia de errores. Los resolvers sustituidos permiten comprobar compatibilidad con profundidad, costo, alias y tamaño HTTP sin acreditar autenticación, autorización, persistencia ni rendimiento SQL.

**Mediciones históricas** de la [revisión con cambios locales](docs/sesiones/2026-12-19-implementacion-compatibilidad-seguridad-frontend-abreviada.md). Corresponden a contratos de reseñas y documentos de pedidos que en ese corte eran provisionales. Se conservan como registro de aquella ejecución y no se atribuyen al HEAD actual.

| Operación | Bytes UTF-8 |
|---|---:|
| ConsultarBarra | 713 |
| ObtenerCatalogo | 252 |
| ConsultarSesion | 81 |
| IniciarSesion | 278 |
| CerrarSesion | 59 |
| CrearPedido | 1129 |
| ConsultarPedido | 174 |
| ConsultarResenas | 124 |
| PublicarResena multibyte | 2166 |
| PublicarResena escapable | 1166 |
| CambiarEstadoBarra | 253 |

**Mediciones actuales** de los documentos reales, registradas en ambas ejecuciones locales de cierre sobre `a9b4b5e80debd0ef77c931074d6b830089de932e`.

| Operación real | JSON UTF-8 | Límite |
|---|---:|---:|
| ConsultarBarra | 713 bytes | 102400 |
| ObtenerCatalogo | 252 bytes | 102400 |
| ConsultarSesion | 81 bytes | 102400 |
| IniciarSesion | 278 bytes | 102400 |
| CerrarSesion | 59 bytes | 102400 |
| CrearPedido | 1166 bytes | 102400 |
| ConsultarPedido | 204 bytes | 102400 |
| ConsultarResenas | 180 bytes | 102400 |
| PublicarResena, 500 puntos U+1F600 | 2200 bytes | 102400 |
| PublicarResena, 250 pares comilla y barra inversa | 1200 bytes | 102400 |
| CambiarEstadoBarra | 253 bytes | 102400 |

#### Aislamiento de la suite de límites

La precarga de [aislar-pg.cjs](tests/aislar-pg.cjs) solo instala el bloqueo en el hilo principal del proceso hijo de `node:test` que ejecuta el archivo objetivo. Los demás procesos conservan su controlador. Se protege la instancia de `pg` resuelta desde la capa de datos. En `Pool` y `Client` se fijan `connect` y `query` tanto en el prototipo de la clase como en el que define el método heredado. Cada intento incrementa un contador irreversible y fuerza el fallo aunque se capture la excepción.

Durante la revisión humana, C pidió comprobar la activación antes de importar la aplicación. Con dobles inertes se reprodujo un defecto real. Un envoltorio podía precargar el auxiliar fuera del proceso objetivo. Node lo guardaba inactivo en caché y la importación posterior por efectos laterales no lo reinstalaba. La suite podía continuar sin bloqueo. Ahora la exportación predeterminada lanza un error. Solo una instalación válida entrega el verificador que la suite invoca explícitamente antes y después de cargar la aplicación. Se revisan identidad del proceso y del controlador, descriptores y contador al iniciar, después de cada caso, al terminar la suite y de forma síncrona en `exit`.

El [auxiliar manual](tests/comprobar-aislamiento.cjs) usa un entorno sintético y procesos separados. Comprueba con dobles los intentos bloqueados, la independencia entre procesos y los fallos de activación. En modo protegido contrasta las marcas de instalación y cierre del mismo PID, los intentos, el resultado TAP y los criterios esperados con la ausencia de señal de terminación y el código de salida. La cobertura se limita a las vías instrumentadas de `pg`. Otros controladores o transportes requieren revisión propia. La decisión 56 sigue exigiendo una base y un usuario exclusivos para pruebas con datos.

## 4. Conservación de las protecciones del TP4

El [catálogo del TP4](VULNERABILIDADES.md) y la [guía práctica](GUIA-PRACTICA.md) describen los riesgos originales. La siguiente comparación se apoya en el código vigente y en casos concretos de prueba.

| Área | Continuidad y alcance |
|---|---|
| Validación e inyección SQL | El SDL controla tipos. [Zod](src/graphql/validacion.ts) y las [mutaciones](src/graphql/resolvers/mutation.ts) comprueban restricciones adicionales, como 1 a 20 ítems. Los servicios de [pedidos](src/services/pedidos.service.ts) y [usuarios](src/services/usuarios.service.ts) separan valores y SQL mediante parámetros. Hay pruebas de [catálogo](tests/catalogo-seguridad.test.ts), [sesión](tests/seguridad-sesion-graphql.test.ts) y [reseñas](tests/seguridad-resenas-graphql.test.ts). |
| Autenticación y sesiones | El login comparte el límite de intentos y evita distinguir cuentas inexistentes de contraseñas incorrectas. La [sesión](src/middleware/sesion.ts) se renueva al ingresar, usa 32 bytes aleatorios para el identificador y dura 30 minutos. La cookie usa `HttpOnly`, `SameSite=Lax` y `Secure` en producción. La decisión 47 y los [tests de cookies](tests/seguridad-sesion-cookies.test.ts) contemplan cookies mal codificadas. |
| Permisos | Además de los campos de pedidos, se restringen administración y reportes a ADMIN. Los tests de [administración](tests/seguridad-administracion-graphql.test.ts), [usuarios](tests/seguridad-administracion-usuarios.test.ts) y [reportes](tests/seguridad-reportes-graphql.test.ts) incluyen rechazos por sesión o rol. |
| CSRF | Apollo activa `csrfPrevention`. [Servidor-graphql, CA-5 a CA-7](tests/seguridad-graphql.test.ts) verifica rechazos de mutaciones en formatos simples y por GET. REST conserva su [middleware de CSRF](src/middleware/csrf.ts) y el token para subidas (decisión 17). |
| XSS | Los mensajes fijos evitan reflejar entradas en errores GraphQL. El [sitio](src/public/js/app.js) y el [panel](src/public/js/admin.js) usan `textContent` para insertar texto. Los datos válidos también deben tratarse según el contexto de salida. Estos ejemplos no acreditan todos los puntos de renderizado. |
| Errores y configuración | Se distinguen el formateador de Apollo, el límite previo y el [manejador general](src/middleware/errores.ts). El entorno condiciona cookies e introspección. La decisión 37 registra el riesgo aceptado de mantener Apollo Server 4.13.0. La decisión 48 deja pendiente revisar la respuesta de diagnóstico REST para ADMIN. |

Las subsecciones 4.1 a 4.5 detallan las fallas de sesión, roles y administración sobre `00766e5` de `dev`. La tabla anterior queda como resumen.

### 4.1. Falla 8 — CSRF

Un sitio ajeno podría hacer que el navegador de una persona con sesión envíe una petición que cambie datos, con la cookie incluida. GraphQL y REST usan controles distintos.

En `/graphql`, [Apollo](src/graphql/servidor.ts) activa `csrfPrevention`. Rechaza una mutación enviada como petición simple (`text/plain`, `application/x-www-form-urlencoded` o `multipart/form-data`, sin cabecera de preflight) o por GET, sin ejecutarla. Un formulario de otro sitio no puede enviar `application/json` sin preflight, y el servidor no publica cabeceras CORS. El rechazo llega como `BAD_REQUEST` y [formatError](src/graphql/seguridad.ts) lo publica como `BAD_USER_INPUT` con el mensaje fijo, porque el mensaje original describe cómo saltear la protección (decisión 34). La cookie `sid` usa además `SameSite=Lax` ([sesión](src/middleware/sesion.ts)).

En REST, el [middleware de CSRF](src/middleware/csrf.ts) se aplica a los métodos que cambian datos en administración, reseñas, pedidos y `POST /api/auth/logout`. Primero compara el host de `Origin`, o de `Referer` si falta, con el de la petición. Si hay sesión, exige además el token en `X-CSRF-Token` o en `_csrf` y lo compara en tiempo constante con el de la sesión. El token se obtiene mediante `Query.csrfToken: String`, sin argumentos, en una operación válida enviada por POST JSON a `/graphql`. Devuelve el token existente de la sesión de la petición o `null` si falta una sesión válida, sin generar ni renovar el token. El GET transitorio `/api/auth/csrf-token` se retiró y devuelve 404 sin token con y sin sesión (decisión 17 y CA-32). El panel usa `ObtenerCsrfToken` antes de subir una imagen y envía el token en `X-CSRF-Token` a `POST /api/admin/imagenes` con sesión ADMIN. En administración, el control va antes que el de sesión y rol, así que un `Origin` ajeno sin sesión recibe 403. [Contrato de sesión](openspec/specs/sesion/spec.md)

| Superficie | Tests |
|---|---|
| Mutaciones GraphQL | [servidor-graphql, CA-5 a CA-7](tests/seguridad-graphql.test.ts): `text/plain`, formularios y GET |
| `logout` por GraphQL | [sesion, CA-15 y CA-16](tests/seguridad-sesion-graphql.test.ts): petición simple y GET |
| Productos del panel | [csrf-admin-productos, CA-1 a CA-15](tests/historicos-rest/seguridad-csrf-admin-productos.test.ts): sin token, token incorrecto, token de otra sesión, `Origin` y `Referer` ajenos |
| Borrado de reseñas | [resenas-rest, CA-5](tests/historicos-rest/seguridad-resenas-rest.test.ts): ADMIN sin token |
| Pedidos | [Batería del TP4](tests/seguridad.test.ts), «existe un token anti-CSRF y las peticiones sin token se rechazan» |

La [especificación de csrf-admin-productos](openspec/changes/csrf-admin-productos/) sigue en `openspec/changes/`. Sus tests arman la sesión y el token en el servidor, así que no dependen del front. El test del TP4 solo prueba `POST /api/pedidos` y acepta cualquier estado mayor o igual a 400.

Quedan dos puntos abiertos. El [panel](src/public/js/admin.js) todavía no envía `X-CSRF-Token`, así que con sesión sus altas, ediciones y bajas de productos responden 403. No es una vulnerabilidad, pero rompe el funcionamiento del front y su corrección está pendiente en el cambio del panel. Además, una petición sin `Origin` ni `Referer` pasa el control de origen. El token sigue siendo obligatorio cuando hay sesión, pero en ese caso la protección depende solo del token.

### 4.2. Falla 17 — Enumeración de usuarios

Si el login respondiera distinto para un usuario inexistente y para una contraseña incorrecta, se podría armar una lista de cuentas válidas. Las respuestas pueden diferir en tres aspectos: el código, el mensaje y el tiempo.

El código y el mensaje son iguales en cada interfaz. Por GraphQL, `login` responde `UNAUTHENTICATED` con «Necesitás iniciar sesión.» ante un usuario inexistente, una contraseña incorrecta o un payload de inyección SQL. El texto lo fija `formatError` y no el resolver (decisiones 16 y 33). `POST /api/auth/login` responde 401 con «Usuario o contraseña incorrectos.» en los dos casos.

Para el tiempo, [autenticar](src/services/usuarios.service.ts), que usan los dos logins, ejecuta siempre un único `bcrypt.compare`. Si el usuario no existe o tiene la contraseña guardada vacía, compara contra un hash ficticio con el mismo costo que los hashes reales. El hash ficticio se calcula una sola vez al cargar el módulo. El rechazo no depende solo del resultado de `compare`: un usuario sin contraseña guardada se rechaza aunque `compare` diera `true`.

- [sesion, CA-4 a CA-6](tests/seguridad-sesion-graphql.test.ts) comprueban el mismo código y el mismo mensaje en los tres casos. La [batería de login del TP4](tests/seguridad-login.test.ts) incluye «los mensajes de login son genéricos (sin enumeración de usuarios)».
- [login-tiempo-uniforme, CA-1 a CA-6](tests/seguridad-login-tiempo.test.ts) cubren GraphQL y REST, el usuario sin contraseña guardada, que el hash ficticio sea siempre el mismo y el rechazo aunque `compare` diera `true`. La [especificación](openspec/changes/login-tiempo-uniforme/) sigue en `openspec/changes/`, con 18/18 tareas. Al commit rojo `8d79b49` siguió el verde `a9c3681`. CA-2 pasó desde el principio, como guarda contra una implementación que usara siempre el hash ficticio.

Los tests no miden tiempos: espían `bcrypt.compare` y cuentan las llamadas. Comprueban que el trabajo de verificación sea el mismo, no que la diferencia de tiempo sea imperceptible en la red. La búsqueda por nombre de usuario se ejecuta en los dos casos. El límite de 5 fallos en 15 minutos por IP (sección 3.2) también frena una enumeración masiva.

### 4.3. Falla 18 — Autorización por rol

Ocultar un botón en el front no impide llamar a la operación directamente. El rol se controla en el servidor, en cada operación sensible y en cada interfaz que siga activa.

En GraphQL, cada resolver de administración, reportes y borrado de reseñas llama a `requerirRol` de los [helpers de seguridad](src/graphql/seguridad.ts) antes de validar la entrada. Sin sesión responde `UNAUTHENTICATED`, y con otro rol, `FORBIDDEN`. Validar después del rol evita que alguien sin permiso aprenda algo de la entrada esperada. En REST, los routers de [administración](src/routes/admin.routes.ts), [reportes](src/routes/reportes.routes.ts) y [diagnóstico](src/routes/debug.routes.ts) aplican `requiereSesion` y `requiereRol('admin')` a todas sus rutas. [DELETE /api/comentarios/:id](src/routes/comentarios.routes.ts) los aplica en la ruta (decisión 41). Una cookie vencida o desconocida cuenta como falta de sesión.

| Superficie | Tests de rechazo sin sesión y con otro rol |
|---|---|
| `usuarios`, `cambiarRol`, `reportePorOrigen`, `probarConexion` | [administracion, CA-1 y CA-2](tests/seguridad-administracion-graphql.test.ts) |
| `actualizarUsuario`, `cambiarMiContrasena` | [administracion-usuarios, CA-1 a CA-3](tests/seguridad-administracion-usuarios.test.ts) |
| Mutaciones de productos | [administracion-productos, CA-1 y CA-2](tests/seguridad-administracion-productos.test.ts) |
| Reportes GraphQL | [reportes, CA-1 y CA-2](tests/seguridad-reportes-graphql.test.ts) |
| `eliminarResena` | [resenas, CA-21 y CA-22](tests/seguridad-resenas-graphql.test.ts) |
| Cinco rutas GET de `/api/reportes` | [autorizacion-reportes-rest, CA-1 a CA-3](tests/historicos-rest/seguridad-reportes-rest.test.ts) |
| `DELETE /api/comentarios/:id` | [resenas-rest, CA-1 a CA-3](tests/historicos-rest/seguridad-resenas-rest.test.ts) |

La última brecha cerrada fue la de los reportes REST, que respondían sin sesión. La [especificación](openspec/changes/archive/2026-12-19-autorizacion-reportes-rest/specs/autorizacion-reportes-rest/spec.md) pide 401 sin sesión, o con sesión vencida o desconocida, y 403 para CLIENTE, MOZO y BARISTA, sin datos de los reportes en el rechazo. Al commit rojo `9b0d35c`, con CA-1 y CA-2 fallando por estado 200, siguió el verde `c4fd561`. PR #136 lo integró. CA-3, la lectura de un ADMIN, pasó desde el principio. El [registro de tareas](openspec/changes/archive/2026-12-19-autorizacion-reportes-rest/tasks.md) anota la comprobación sobre el servidor real (401 sin cookie) y el panel de un ADMIN con datos.

`GET /api/pedidos`, `GET /api/pedidos/:id`, `PATCH /api/pedidos/:id/estado` y `POST /api/comentarios` no tenían el control que exige la consigna. Se retiraron en `cf480e1` y responden 404. El front usa las operaciones GraphQL, donde consultar la mesa requiere personal, cambiar el estado, BARISTA o ADMIN, y `crearResena`, una sesión (decisión 41).

### 4.4. Falla 19 — Escalada de privilegios por cambio de rol

Si alguien pudiera asignarse un rol, saltearía todos los controles de la sección 4.3. La consigna pide además que nadie pueda cambiar su propio rol, ni siquiera un ADMIN.

En GraphQL hay una sola vía para cambiar un rol. El [SDL](src/graphql/schema.graphql) no incluye `rol` en `ActualizarUsuarioInput` (decisión 5), y [cambiarRol](src/graphql/resolvers/mutation.ts) exige ADMIN. Si `usuarioId` es el de la sesión, responde `FORBIDDEN` con «No se puede cambiar el propio rol.», aunque se pida el rol actual (decisión 26). Un cambio aceptado cierra todas las sesiones del usuario afectado, porque cada sesión guarda una copia del rol ([usuarios](src/services/usuarios.service.ts), decisión 44). Un rechazo no cierra ninguna.

- [administracion, CA-6, CA-7 y CA-13](tests/seguridad-administracion-graphql.test.ts) cubren que un CLIENTE no puede darse el rol ADMIN, que un ADMIN no puede cambiar su propio rol y que un rechazo no cierra sesiones.
- [administracion-usuarios, CA-14](tests/seguridad-administracion-usuarios.test.ts) comprueba que `actualizarUsuario` no acepta `rol`.
- Los [funcionales de administración](tests/administracion.test.ts), CA-11 y CA-12, comprueban que un cambio cierra las sesiones del afectado y no las de otros usuarios.

En REST, `PUT /api/admin/usuarios/:id` se retiró en `cf480e1` y responde 404. Aceptaba `rol` con una lista blanca de valores y quedaba detrás de `requiereRol('admin')`, así que un CLIENTE no podía usarlo. En el código anterior al retiro había dos diferencias con GraphQL:
- No compara el id de la ruta con el de la sesión, así que un ADMIN puede cambiarse su propio rol.
- Un cambio de solo `rol` no cierra sesiones: el afectado conserva el rol anterior hasta que su sesión vence, a los 30 minutos.

Las dos están especificadas en [autorizacion-usuarios-rest-rol](openspec/changes/archive/2026-12-31-autorizacion-usuarios-rest-rol/), con 0/18 tareas. El cambio se archivó sin implementar, porque la consigna elimina esa ruta junto con el REST.

La evidencia del TP4 es más débil de lo que parece. En la [batería del TP4](tests/seguridad.test.ts), «un usuario NO puede cambiar su propio rol a admin» envía el PUT sin token anti-CSRF. El middleware de CSRF lo rechaza antes de llegar al control de rol, y el test solo comprueba que el rol guardado no cambie. El control AUTH-15 del [checklist](scripts/check-security.ts), uno de los tres pendientes, busca el patrón `req.usuario.rol ===`. El código usa `req.usuario?.rol !==` y la protección efectiva está en `requiereRol`, así que el checklist no la reconoce.

### 4.5. Falla 20 — Inyección de comandos en la prueba de conexión

La prueba de conexión con el proveedor ejecuta `ping` en el servidor. Si el host llegara a un shell, un valor como `127.0.0.1; comando` ejecutaría otro programa con los permisos del proceso Node.

En GraphQL, [probarConexion](src/graphql/resolvers/mutation.ts) exige ADMIN y valida el host con Zod contra la lista blanca `proveedor.origen.com` y `127.0.0.1`, con comparación exacta (decisión 43). Cualquier otro valor recibe `BAD_USER_INPUT` sin ejecutar ningún proceso. Los hosts `db` y `app` quedan afuera porque exponen la red interna. El [servicio de conexión](src/services/conexion.service.ts) usa `spawn` con `shell: false` y pasa el host como un argumento separado. Corta el proceso a los 10 segundos y, si un host permitido no responde, informa el motivo en el campo `error` de `ResultadoPing`, sin error de GraphQL.

- [administracion, CA-23 a CA-25](tests/seguridad-administracion-graphql.test.ts) cubren un host fuera de la lista, un comando inyectado y el corte por tiempo.
- [probar-conexion-sin-shell, CA-1](tests/seguridad-probar-conexion.test.ts) espía `child_process.spawn` y comprueba una sola llamada a `ping` con `['-c', '3', '127.0.0.1']` y sin shell. La [especificación](openspec/changes/probar-conexion-sin-shell/) sigue en `openspec/changes/`, con 9/9 tareas. El test nació verde porque protege un control existente. Para probar que detecta la falla, se cambió `shell: false` por `shell: true` sin commitear: fallaron solo este CA-1 y CA-25 de administración (192/194). Al revertir, la batería volvió a 194/194.
- El control CMD-01 del [checklist](scripts/check-security.ts) busca `exec(` o `shell: true` en `src/`.

`POST /api/admin/probar-conexion` se retiró en `cf480e1` y responde 404. El panel usa la mutación. La ruta exigía ADMIN y token anti-CSRF, y también usaba `spawn` sin shell con el host como argumento. La [batería del TP4](tests/seguridad.test.ts) comprobaba que no se ejecutara un comando inyectado ni uno encadenado. En cambio, solo validaba el formato del host, no la lista blanca, y no tenía tiempo máximo. Un ADMIN podía hacer ping a cualquier nombre válido, incluidos los hosts internos que la decisión 43 excluye en GraphQL. No había inyección de comandos, pero quedaba una vía de reconocimiento de la red interna, que se cerró con el retiro.

probarConexion no expone la salida de error del proceso: el campo error devuelve un mensaje fijo (CA-29). Verificado sobre 8aec419 el 31/12/2026 con check:security (39/39 críticos) y test:seguridad directo (181/181).

## 5. Evidencias y resultados de testing

Los comandos definidos en [package.json](package.json) separan funcionales, seguridad, chequeo estático y tipos. Cada fila corresponde a su propia etapa. La fila de `00766e5` recoge la ejecución histórica de B en el contenedor (PR #139 de documentación) y la de `8aec419`, las corridas del 31/12/2026.

| Fuente y etapa | Archivo específico | Seguridad | Funcionales | Críticos | Typecheck |
|---|---|---|---|---|---|
| [32, rojo](openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) | seguridad-graphql 17/21 | 137/141 | 472/472 | Sin dato | Sin errores |
| [32, verde](openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) | seguridad-graphql 21/21 | 141/141 | 472/472 | 37/37 | Sin errores |
| [25, base con imagen actualizada](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md) | Sin dato en esta fila | 156/156 | 481/481 | — | — |
| [25, regresión](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md) | seguridad-graphql 25/25 | 160/160 | 481/481 | 37/37 | Sin errores |
| [28, costo (S08)](docs/sesiones/2026-12-18-auditoria-costo-graphql-abreviada.md) | seguridad-limites-consulta 16/16 | 160/160 | 481/481 | 37/37 | Sin errores |
| [30, autorización (S09)](docs/sesiones/2026-12-18-autorizacion-campos-aislamiento-abreviada.md) | autorizacion 20/20 | 160/160 | 481/481 | 37/37 | Sin errores |
| Fallas 8 y 17 a 20, corrida sobre `00766e5` | Suites de 4.1 a 4.5 en verde | 197/197 | 655/655 | 37/37 | Sin errores |
| Corridas del 31/12/2026 sobre `8aec419` | — | 181/181 (`test:seguridad` directo) | Node 302/302 (`test:node:docker`) | 39/39 | — |

Las filas anteriores a la de `8aec419` no se revisaron el 31/12/2026.

Para la falla 32, los funcionales suman 172 de Node y 300 de Vitest. Para la 25 suman 181 y 300. C comunicó la actualización de la imagen de Docker. La imagen anterior omitía archivos y había fallos de Vitest. La base actualizada en `c98de81` se tomó antes de incorporar los cuatro casos, verdes desde el primer intento. La especificación `b3bc0c7` se integró por PR #99 y la regresión `4c96a19` por PR #101 (`d497732`). El archivo de 25 casos incluye las comprobaciones de alias, batching, sugerencias y tamaño.

En la corrida sobre `00766e5`, los funcionales suman 298 de Node y 357 de Vitest. Las cuatro baterías terminaron con código de salida 0, con el árbol de trabajo limpio antes y después, y sin filas nuevas en usuarios, pedidos, reseñas ni productos.

Los resultados comunicados por C coinciden con las salidas históricas de S08 y S09 que recogen las [sesiones abreviadas](docs/sesiones/). Los 20 casos de S09 son anteriores al bloqueo por falta de aislamiento de PostgreSQL. Las confirmaciones humanas posteriores documentan el acuerdo metodológico. La ejecución de los diez escenarios reservados se acreditó después en `a9d6c5b`, según la sección 6.4. La [bitácora](USO-DE-IA.md) recoge el alcance de cada intervención.

**Compatibilidad de C.** La [sesión de implementación y revisión](docs/sesiones/2026-12-19-implementacion-compatibilidad-seguridad-frontend-abreviada.md) distingue dos etapas. En `5299c02` la base fue 16/16. Con los cambios locales, la primera selección (CA-10, CA-11 y CA-16 a CA-20) dio 12/12 y el archivo completo 26/26. En `01264c9` con los cambios locales y el aislamiento reforzado se registraron 27/27 experimentos definitivos con dobles inertes, 12/12 selectivos y 26/26 del archivo. Las ejecuciones protegidas de la aplicación registraron cero intentos por las vías vigiladas. En ambas etapas pasaron typecheck y OpenSpec estricto.

En el cierre actual de `a9b4b5e80debd0ef77c931074d6b830089de932e`, cada modalidad del supervisor volvió a aprobar 27/27 controles. La selección aprobó 12/12 y el archivo completo 26/26. Typecheck de ambos proyectos y OpenSpec estricto pasaron. Node funcional aprobó 308/308, Vitest 1157/1157 en 59 archivos y el total funcional fue 1465/1465. Seguridad aprobó 213/213. En esa batería la guarda registró instalación y cierre con cero intentos para PID 357, 382 y 411. Las delegaciones CA-12 y CA-13 en `development` fueron aprobadas y verificadas. La imagen fue reconstruida y los comandos informados terminaron con salida 0.

Después de esas validaciones C confirmó CA-5 en solo lectura: 1/1, salida 0, reset y seed desactivados e identidad del contenedor conservada. Confirmó también base saludable, volumen exclusivo, red reservada y ausencia de puertos publicados. Esa acreditación posterior no se presenta como condición previa documentada para las otras ejecuciones.

La ejecución actual sustituye la proyección histórica de 207 para este cierre. No modifica los resultados de ejecuciones anteriores. `npm run test:todo` no se ejecutó.

El [checklist estático](scripts/check-security.ts) aprobó 39/39 controles críticos sobre `8aec419` el 31/12/2026. Mantuvo las recomendaciones AUTH-13 y CFG-05 como advertencias no bloqueantes del análisis estático. No se consideran vulnerabilidades confirmadas únicamente por esos avisos.

### Validación externa del PR #182 · CA-18 de cliente-graphql

El equipo validó `2bb5137602d5d87e506e84ad4edcc17424cde231` de `fix/operaciones-constantes-frontend-admin` con Node v22.24.0. La corrida integral aprobada usó `origen_test` aislada con el entorno de desarrollo detenido.

| Comprobación | Resultado comunicado por el equipo |
|---|---|
| `npm test` | Node 308/308 y Vitest 1198/1198, 1506/1506 en total. Salida 0 |
| Vitest por separado | 1198/1198 en 61 archivos |
| `npm run test:seguridad` | 213/213. Salida 0 |
| `npm run check:security` | 37/37 controles críticos. El equipo lo ejecutó sobre el clon de la rama, fuera del comando Docker de `AGENTS.md` |
| Typecheck, `codegen:check` y `openspec validate cliente-graphql --strict` | Aprobados |

AUTH-13, AUTH-15 y CFG-05 siguen pendientes fuera del alcance del PR. En una ejecución con desarrollo encendido, CA-7 de `ca-6-8-runner-aggregation.vitest.test.ts` agotó el límite de 60 segundos. El equipo señaló la carga de la máquina como posible causa. E tiene pendiente revisarla. La [sesión abreviada de CA-18](docs/sesiones/2026-12-21-cliente-graphql-ca-18-abreviada.md) distingue esta validación del registro inicial.

## 6. Estado de implementación y verificaciones pendientes

Estado documental actualizado al 23/12/2026 sobre `dbee999f1d0e4a2369d60b219b1a4c6d9c9a8da9`. La tabla conserva evidencia histórica; las cifras actuales de tareas corresponden a las casillas de OpenSpec.

En [archive](openspec/changes/archive/) figuran `servidor-graphql`, `limites-consulta`, `autorizacion-rol` y `sesion`. Entre los commits de producción están `cefedcb` (límites), `414b757` y `d2737d2` (roles) y `4dd7de8` (sesión). OpenSpec archivó primero `limite-body-graphql` (12/12 tareas) y luego `introspeccion-produccion` (14/14). La especificación consolidada incorpora CA-18 a CA-24 y CA-25 a CA-28, respectivamente.

| Falla | Protección implementada | Cobertura | Evidencia histórica | Integración o bloqueo | Próxima acción |
|---|---|---|---|---|---|
| 25 | Introspección según entorno | Procesos aislados | 25/25, PR #101 | Archivado, CA-25 a CA-28 consolidados | Confirmar entorno del despliegue |
| 26 | Alias y contador por IP | Reglas y login compartido | Incluidos en 160/160 | Sin bloqueo identificado | Revalidar junto con sesión |
| 27 | Máximo 6 | Fronteras y fragmentos | 16/16 en S08 | Sin bloqueo identificado | Repetir con consultas finales |
| 28 | Costo máximo 1000 y cuatro listados con límite SQL | Listados, orden y compatibilidad HTTP | 26/26 de límites con cambios locales | DataLoader archivado; medición integral pendiente | Medir consultas del grafo y repetir la integración |
| 29 | Lotes HTTP desactivados | Contador de mutaciones | CA-16 incluido en 25/25 | Sin bloqueo identificado | Conservar la regresión |
| 30 | Permisos en ambos campos | Lectura y respuesta de creación | 20/20 históricos en S09, 10/10 escenarios reservados en `a9d6c5b` y 2/2 pruebas aisladas en `1453fec` y `c899660` | Archivado con 22/22 tareas y CA-24 a CA-29 consolidados | Sin pendientes de archivado |
| 31 | Mensajes fijos y trazas desactivadas | Cuatro clases de sugerencia y errores | Incluidos en 25/25 | Sin bloqueo identificado | Mantener cobertura en desarrollo |
| 32 | Parser y respuesta 413 específica | Siete criterios | 17/21 a 21/21, PR #96 | Archivado, CA-18 a CA-24 consolidados | Sin pendientes de archivado |

**Pedidos.** Están archivados [consulta-pedido](openspec/changes/archive/2026-12-19-consulta-pedido/tasks.md) y [gestion-pedidos](openspec/changes/archive/2026-12-19-gestion-pedidos/tasks.md). También está archivado [dataloader-pedidos](openspec/changes/archive/2026-12-20-dataloader-pedidos/tasks.md) (15/15). También está archivado [cola-barra](openspec/changes/archive/2026-12-20-cola-barra/tasks.md) (12/12). La [compatibilidad del frontend](openspec/changes/archive/2026-12-21-compatibilidad-seguridad-frontend/tasks.md) está archivada con 19/19 tareas completadas.

**Aislamiento.** La [decisión 56](decisiones.md) exige base PostgreSQL exclusiva y rol dedicado sin privilegios sobre desarrollo o producción. Hay que verificar la identidad efectiva antes de reset o seed. El [pool](src/db.ts) toma sus parámetros de configuración. El [Compose](docker-compose.yml) y el nombre del entorno por sí solos no acreditan aislamiento.

El diagnóstico histórico de C detectó acceso a desarrollo sin aislamiento acreditado. Desde entonces E integró infraestructura dedicada y reserva compartida. [base-testing](openspec/changes/archive/2026-12-29-base-testing/tasks.md) registra 34/36 tareas y [limpieza-pedidos-test](openspec/changes/archive/2026-12-29-limpieza-pedidos-test/tasks.md) 16/16; esto no acredita las selecciones de C. [La evidencia de E](docs/base-testing.md) distingue su recorrido reservado de seguridad y las validaciones locales de las baterías integrales aún pendientes.

### 6.1. Actualización de C — 23/12/2026

- Compatibilidad de entorno: PR #158, archivado por #159. Evidencia histórica: seguridad 207/207, test:todo Node 523/523 y Vitest 549/549, funcional 857/857, checklist 37/37. No se repitieron en esta actualización.
- [Autorización por campo](openspec/changes/archive/2026-12-28-verificacion-autorizacion-campos/tasks.md): PR #220 integra consumidores de diez escenarios, doce registros de admisión. 0/22 tareas; falta composición, drenaje y acreditación con E.
- [Migración CSRF](openspec/changes/archive/2026-12-28-migracion-csrf-token-graphql/tasks.md): PR #160 añade Query.csrfToken; RED de seis casos y GREEN posterior, seguridad histórica 213/213. 7/18 tareas; GET REST aún transitorio, integración CA-30–32 pendiente.
- [Adaptación TP4](openspec/changes/archive/2026-12-28-adaptacion-tests-tp4-csrf-graphql/tasks.md): 0/23 tareas. Draft PR separado, commit `bf2a5f662e780e864e4ae94898ecdcedbdf43361`, no integrado en esta base. 36 casos aislados preparados, ocho registros reservados y cuatro cuerpos parciales. Correcciones estáticas de continuidad ADMIN, calibración de un solo uso, preservación de sesiones ajenas e identidad de archivo. Pendientes composición, confinamiento, precarga, drenaje y acreditación con E. No se ejecutaron estos casos.

### 6.2. Revisión estática del frontend administrativo y barra

Sobre el ZIP de la revisión indicada, C revisó las operaciones administrativas y su compatibilidad con límites de costo 1000, profundidad 6 y aliases 5. El transporte CSRF y las restricciones de archivos son compatibles estáticamente; la acreditación integral sigue pendiente. El renderizado mediante texto evita interpretar las salidas como HTML, pero `src/services/conexion.service.ts:48–66` devuelve stdout en la salida del servicio y, en el campo `error`, un mensaje fijo (CA-29). La confidencialidad de esas salidas queda por acreditar conforme a la decisión 21 de [frontend-admin](openspec/changes/frontend-admin/design.md). No se demuestra una fuga efectiva.

Para barra, la lectura conjunta cuesta 802, profundidad 4, dos aliases y limit 50 por estado. C considera favorable la política CA-24 de pausa por TOO_MANY_REQUESTS, sin reenvío automático de mutaciones, con recuperación manual y reactivación solo después de lectura válida. `src/public/js/barra.js:632–637` inicia el reloj antes de confirmar esa lectura; un fallo de red o interno puede dejarlo activo. La línea 208 rechaza ítems vacíos pese al contrato documentado por A. Son observaciones para D, no correcciones implementadas por C. No se acredita recepción ni cierre de tareas de D.

Registros: [panel](docs/sesiones/2026-12-23-c-revision-frontend-admin.md) y [barra](docs/sesiones/2026-12-23-c-revision-frontend-barra.md). Esta actualización es documental: no ejecuta suites, servidores ni operaciones persistentes.

El informe deberá actualizarse tras integrar las funcionalidades pendientes y registrar la verificación final sobre una revisión identificada.

### 6.3. Evidencia de C posterior al PR #230

Esta sección registra el estado de esa revisión. Las secciones 6.4 y 6.5 incorporan las acreditaciones posteriores.

- **Adaptación TP4, PR #225.** La revisión [`ba0234745d746abc2a9b2b3c4f129d9d443bc59a`](https://github.com/AndresAguay0/cafeteria-origen-tp4/commit/ba0234745d746abc2a9b2b3c4f129d9d443bc59a) está disponible en la rama de trabajo del PR. Completa los consumidores CA-73 a CA-76 y consolida el registro de los doce casos reservados. CA-69 HTTP se contempla dentro del recorrido de CA-71. Quedan pendientes la confirmación de esa atribución en el registro operativo y la acreditación por selección.
- **Validación aislada del PR #225.** El arranque ordinario con `tsx` falló con `uv_os_get_passwd ENOMEM`. Los mismos tres archivos se ejecutaron con un cargador CommonJS en memoria basado en `typescript.transpileModule`: 39/39 pruebas aprobadas y salida 0. El typecheck focalizado pasó. El general quedó condicionado por la ausencia local de `@playwright/test` y sus tipos.
- **Falla 30.** La revisión estática confirmó que las tres huellas coincidían con el grafo de E y que el consumidor era compatible con sus interfaces de cierre y drenaje. Sigue pendiente observar el fin efectivo del trabajo GraphQL en la selección reservada.
- **Migración CSRF, PR #253.** El commit [`40c8c4a`](https://github.com/AndresAguay0/cafeteria-origen-tp4/commit/40c8c4a), integrado en [`069215d`](https://github.com/AndresAguay0/cafeteria-origen-tp4/commit/069215d), agrega la regresión que descarta el token pendiente de ADMIN A al detectar el cambio a ADMIN B y refuerza las comprobaciones de ausencia de lectura de cookies y de persistencia del token. Para la ejecución focalizada de [`frontend-admin-imagenes.dom.vitest.test.ts`](tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts) se informó Vitest 5.0.5, 36/36 pruebas aprobadas, salida 0 y 9,71 segundos en total. Fue la primera ejecución verde observada de las nuevas comprobaciones de CA-30, sin RED registrado. Queda pendiente cotejar la salida original.
- **CA-31 y CA-32.** CA-31 requiere acreditar dos sesiones ADMIN propias e independientes y confirmar el fin del handler y su trabajo asociado en cada POST antes de comprobar el árbol de imágenes. CA-32 sigue pendiente de completar y acreditar la migración de los consumidores.

### 6.4. Acreditación operativa incorporada por C — 26/12/2026

El PR #225 integró los consumidores reservados de C en `8574fde`, incluida la revisión `ba02347`. El PR #256 (`951827b`) integró el despacho de las selecciones TP4 en los runners. E confirmó que la evidencia HTTP de CA-69 queda dentro del resultado de CA-71 y se contabiliza en ese recorrido. Las comprobaciones con dobles conservan su alcance aislado. [Integración de runners](openspec/changes/archive/2026-12-29-integracion-runners-reserva/tasks.md)

E acreditó `npm run test:seguridad` en `a9d6c5bc6e5a76de603d1753f39608a459ec4859` (PR #260), con Docker Desktop, Ubuntu WSL2 y Node 22.24.0. Las cinco selecciones TP4 aprobaron 12/12 casos. Falla 30 aprobó 10/10 escenarios y emitió 12 registros, incluidos los padres CA-26 y CA-29. Los 20 archivos del complemento histórico aprobaron con salida 0. E informó seis reservas liberadas, cierre confirmado, salida general 0, registro persistente vacío y ausencia de contenedores, redes y volúmenes de los pilotos. [Acreditación de E](docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026)

La referencia informada por E es `origen-seguridad-a9d6c5b-20261226T071511Z.log`, SHA256 `8c8efa71b7dfbae527314fa3ab39372fc5fc90ff83987282b98a0836de112b2b`. C incorpora la evidencia de la documentación integrada. El registro original no estuvo disponible para cotejo en esta actualización.

| PR y revisión | Resultado informado por E |
| --- | --- |
| #257 · `2aa062b` | La composición se interrumpió en sesión con salida 1, cierre incierto y retención `limpieza-pendiente`. |
| #258 · `dcb1b4a` | El diagnóstico recuperó la causa del reintento fallido en CA-66, con `apollo-no-observado` durante la petición y `reserva-perdida` durante el drenaje. |
| #259 · `138ad83` | La corrección del observador de CA-66 permitió aprobar los 12 casos TP4 y liberar sus cinco reservas. Falla 30 quedó retenida con salida 1, cierre incierto y `limpieza-pendiente`. |
| #260 · `a9d6c5b` | La corrección de la observación de Apollo en falla 30 precedió al verde integral acreditado por E. |

Las interrupciones anteriores se clasifican como incidencias de infraestructura, observación o cierre. La evidencia integrada no registra un incumplimiento contractual ni un RED contractual en esa secuencia. E informó recuperaciones supervisadas para cerrar los destinos y las marcas retenidas.

El PR #261 (`f118016`) integró la acreditación. La base de esta actualización, `a5657a0` (PR #262), incorpora además la integración reservada de la migración funcional TP4. Los resultados de seguridad citados corresponden a `a9d6c5b`.

Al 26/12 quedaban pendientes el cotejo por caso, las verificaciones de cierre y la acreditación de CA-31 y CA-32. La sección siguiente incorpora los resultados posteriores.

### 6.5. Consolidación documental de C sobre `1411fb6`

C comunicó que el equipo aprobó los PR #143, #225 y #253 fuera de GitHub y acordó la excepción metodológica de verde inicial para los casos correspondientes. Para CA-30, la primera ejecución focalizada aprobó 36/36 pruebas con salida 0, según el registro histórico de la sección 6.3.

| Revisión | Acreditación operativa informada por E |
|---|---|
| `2e48096` | Acreditación inicial de CA-31. |
| `1d8b20b` | RED contractual de CA-32 con HTTP 401 sin sesión y 200 con sesión frente al 404 esperado, salida 1 y cierre confirmado. |
| `be10715` y `a9c8ecb` | Implementación del retiro del GET en el primero y actualización exclusiva de huella en el segundo. |
| `a9c8ecb` | GREEN de CA-32 con 404 con y sin sesión y regresiones CA-24 a CA-31. Node 8/8, CA-30 36/36 y CA-31 aprobado con reserva liberada. Salidas 0 y cierres confirmados. |

El PR #280 se integró en `1411fb6`. Git confirmó la equivalencia completa de su árbol con `a9c8ecb`. Las ejecuciones operativas conservan la revisión en que se realizaron.

Huellas SHA-256 informadas por E, sin cotejo independiente de los registros originales en este cierre documental.

- RED de CA-32 · `8c30663479df18c58a5781cb952503de2cdab854e39d0891aad4df1bfbb540f7`.
- GREEN de CA-32 · `0d824d93c711f1c5c580a58ab6dbd10bff152425641d1c643d55f31dbd37fb4b`.
- CA-31 · `d927c46ed75e4a4122103b4cbb4d6ffa52580271446fec49a960752afc0db7f0`.

Según las validaciones locales informadas sobre `1411fb6`, con Node 26.12.0 y npm 11.20.0, el typecheck quedó inicialmente bloqueado por la ausencia local de `@playwright/test`. Se restauraron las dependencias con `npm ci --include=dev --ignore-scripts` sin cambios versionados. El typecheck posterior aprobó con salida 0. El checklist aprobó 37/37 controles críticos con salida 0 y tres recomendaciones pendientes (AUTH-13, AUTH-15 y CFG-05). OpenSpec estricto aprobó para los tres cambios y Git quedó limpio. Las advertencias de compatibilidad de Node y de npm audit se registran como observaciones del entorno local, sin resolución acreditada.

Siguen pendientes las baterías integrales finales funcional y de seguridad y el cotejo completo del aislamiento por caso, incluida la limpieza y preservación de recursos ajenos. El cierre de tareas y el archivo quedan sujetos a esas verificaciones.

### 6.6. Cierre documental de C sobre `3579fa1`

Git confirma que `3579fa1` parte de `43b173378c80c696d127c4400b22a26439136839` (PR #281). La diferencia entre esas revisiones se limita a los dos informes y los tres archivos de tareas de C.

| Revisión | Evidencia final comunicada | Resultado |
|---|---|---|
| `43b1733` | Funcional | Node 304/304 y Vitest 2172/2172 en 128 archivos. Salida 0. |
| `43b1733` | Seguridad reservada e histórica | Cinco selecciones TP4, 12/12 casos. Falla 30, 10/10 escenarios efectivos y 12 registros. Seis reservas liberadas. Complemento histórico de 20 archivos con cierre confirmado. Salida 0 y ambos registros de reservas vacíos. |
| `43b1733` | Incidencia previa | Recuperación autorizada de CA-13 antes de la ejecución integral exitosa. |
| `3579fa1` | Validación local informada por C | Typecheck general, checklist 37/37 controles críticos y OpenSpec estricto de los tres cambios, todos con salida 0. Git limpio. Node 26.12.0 y npm 11.20.0. |

El cotejo estático del [registro TP4](tests/registro-tp4-reservado.ts) da 12 casos: sesión 4 (CA-66, CA-67, CA-70 y CA-71), pedidos 1 (CA-72), imágenes 2 (CA-73 y CA-74), administración 2 (CA-75 y CA-76) y cookies 3 (CA-1 a CA-3). La acreditación histórica de E y el resultado final comunicado atribuyen CA-69 HTTP a CA-71. CA-68 y las variantes de CA-69 con dobles conservan su evidencia aislada. El [inventario de falla 30](scripts/testing/registro-falla-30.ts) suma cuatro casos directos y seis subcasos por rol, más los padres CA-26 y CA-29. El [inventario histórico](scripts/testing/inventario-seguridad-aprobado.json) enumera 20 archivos y el [runner](scripts/testing/runner-seguridad.ts) conserva las exclusiones de los casos trasladados. El [inventario funcional](scripts/testing/inventario-funcional-aprobado.json) fija los archivos Node. El JSONL coincide con esas seis selecciones en revisión, perfil `docker-desktop-wsl2-default`, modo `test`, archivo, bloque, criterios y roles. Los 24 registros individuales están aprobados, incluidos los dos padres. Cada selección informa salida 0 y reserva liberada. El séptimo registro confirma la salida 0 y el cierre del complemento de 20 archivos. El extracto funcional confirma 304 pruebas Node aprobadas y 128 archivos Vitest. El total de 2172 pruebas Vitest y los estados de ambos registros constan en la constancia operativa y en el [PR #282](docs/base-testing.md#acreditación-integral-de-la-revisión-común). Esa constancia identifica por separado la recuperación supervisada de CA-13. El JSONL registra un total para el complemento histórico y el extracto funcional es parcial.

En `9009f1f`, sobre la base `51d73a5` (PR #282), se verificaron las cuatro entradas de `SHA256-evidencias.txt`. El manifiesto de originales es el cuarto archivo verificado. Su contenido coincide con las dos huellas informadas abajo. Los registros originales permanecen en custodia de E.

| Archivo verificado | SHA-256 |
|---|---|
| `npm-test-saneado.txt` | `c6077ca1438ffc359275a4729f4fda97908e1941f47690e8d7b19f4138c6ea47` |
| `seguridad-saneado.jsonl` | `26cf17f6ba9edd50002c022aa7042434b30bcffbc44003822c3b132a1918924a` |
| `cierre-operativo.txt` | `761fbc9643fdace5948fa2f1cf45f8d655eef545cd62a4d5066864e9bdb7cf91` |
| `SHA256-originales.txt` | `7b990cf6857a6082892c2fcacc2e3c79b67415445e9f0f1804d68ba42e110cc7` |

El manifiesto `SHA256-evidencias.txt` tiene SHA-256 `977813cf027df806383cf5d8162586d64c43c3ed6faa5cddcd3faec6dd9cb97f`, calculado en este cotejo. Las huellas siguientes corresponden a registros originales ausentes del cotejo y siguen siendo informadas.

| Original | SHA-256 informado |
|---|---|
| Funcional | `8f02dab0c9cccd77ca84061badd7de0c2ca0fb12d7d98a03836c461e69ca9d0d` |
| Seguridad | `999facd30c124ab2238e1188d161fbddd348d08c68b4e9a51d87712fb71a775d` |

Las ejecuciones de las secciones 6.3 a 6.5 conservan su revisión y alcance. La regresión de migración sobre `a9c8ecb` acredita CA-24 a CA-32, incluido el 404 con y sin sesión y el cierre reservado de CA-31. En el código activo, las únicas llamadas al GET retirado son las comprobaciones de CA-32. El consolidado de `sesion-cookies` conserva referencias al GET en CA-1 y CA-2. El delta aprobado de adaptación TP4 contiene su reemplazo.

El cierre TP4 se cotejó por las comprobaciones obligatorias de sus consumidores y proveedores, que condicionan el aprobado y la liberación: drenaje, bajas por identidad, comparación del estado previo y restauración del árbol de imágenes. Las pruebas aisladas y los intentos retenidos documentados por E delimitan los fallos cubiertos. Para falla 30, el verde acredita el recorrido normal. Queda pendiente evidencia del consumidor concreto con aserción fallida o respuesta parcial, que muestre la limpieza segura o la retención con los recursos dudosos preservados. La consolidación de `imagenes-ruta` debe preceder al delta TP4 de imágenes. El cambio base `sesion` ya está archivado. Los deltas de los tres cambios de C siguen activos mientras sus listas conservan condiciones pendientes.

C confirmó por comunicaciones externas a GitHub la revisión y aprobación previa de B para migración CSRF, la coordinación previa con D para CA-30 y la entrega a B y D de la comprobación de consumidores antes de retirar el GET. Con la secuencia de integración del PR #143 y las regresiones del PR #280, se cierran migración 1.3 y adaptación TP4 6.3.

La secuencia de OpenSpec parte de `sesion`, que ya está consolidado. El responsable de `imagenes-ruta` debe completar sus tareas 1.0, 3.4 y 4.4 y consolidar su capacidad base. Luego adaptación TP4 puede consolidar sus deltas, incluido el reemplazo de CA-1 a CA-3 del requisito de cookies mal codificadas. Ese reemplazo elimina las dos referencias activas al GET y conserva CA-4 a CA-9. Con el consolidado verificado, migración puede completar 4.2 y 4.3 y aplicar su propio delta de `sesion` para archivar. Falla 30 sigue una ruta independiente, condicionada a la comprobación aislada del consumidor en sus recorridos de fallo.

### 6.7. Archivado de la migración CSRF — 28/12/2026

El PR #287 integró la capacidad base de imágenes (`99cd163`, merge `c461512`). El PR #288 integró el archivo de adaptación TP4 (`525627f`, merge `b68c5d6`), incluida la consulta GraphQL en CA-1 y CA-2 de `sesion-cookies` y la cobertura previa de CA-3 a CA-9. [Adaptación TP4 archivada](openspec/changes/archive/2026-12-28-adaptacion-tests-tp4-csrf-graphql/tasks.md)

La migración quedó archivada con 18/18 tareas. La spec de `sesion` incorpora los dos requisitos aprobados y CA-24 a CA-32, con el texto histórico de CA-1 a CA-23 y CA-66 a CA-71 intacto. El cierre reutiliza la evidencia selectiva de la sección 6.5 y las baterías integrales de la sección 6.6 en sus revisiones acreditadas. [Tareas y cotejo final](openspec/changes/archive/2026-12-28-migracion-csrf-token-graphql/tasks.md#cierre-del-28122026)

### 6.8. Comprobaciones aisladas del consumidor de falla 30

En `1453fec`, las dos pruebas aisladas del consumidor y la fixture reales terminaron con 2/2 aprobadas y salida 0. La primera entrega una respuesta parcial inesperada de CA-29 después de registrar el pedido. La aserción falla y se propaga. Mientras el trabajo asociado sigue pendiente se conservan todos los recursos. Tras confirmar el drenaje, se comprueba el orden de limpieza de pedido e ítems, producto, sesión y usuario, la ausencia de residuos propios y la preservación de recursos ajenos en memoria.

La segunda prueba introduce una discordancia de propiedad tras el fallo de la aserción. Comprueba que se conservan ambos errores saneados, se comunica `propiedad-dudosa`, se invalida la vigencia y se preservan los recursos dudosos y ajenos. El primer intento que alcanzó las aserciones falló por una consulta de la fixture ausente del doble SQL. La corrección se limitó al doble y el incidente se clasifica como fallo de preparación, sin RED contractual.

Estas pruebas usan fachadas en memoria y transporte doble. Complementan las acreditaciones operativas de `a9d6c5b` y `43b1733` con evidencia del camino de error, dentro del modelo aislado. [Pruebas del consumidor](tests/vitest/cierre-falla-30-consumidor.vitest.test.ts)

### 6.9. Cierre definitivo de falla 30 sobre `c899660`

El PR #286 incorporó las dos pruebas aisladas de la sección 6.8 en `1453fec`, con documentación en `37ec14d` e integración en `1964630`. Git confirmó que los tres commits son ancestros de `c899660ed98b2a8bc8607733d8a8178ecdbcdb32`, HEAD al iniciar el cierre. E acreditó posteriormente `npm test` sobre esa revisión común.

| Revisión | Selección y perfil | Salida, cierre y alcance |
|---|---|---|
| `a9d6c5b` | Seguridad reservada y complemento histórico, Docker Desktop privado desde Ubuntu WSL2, Node 22.24.0. | Salida 0. Falla 30 aprobó 10/10 escenarios con 12 registros, cinco selecciones TP4 aprobaron 12/12 casos y aprobaron los 20 archivos históricos. Seis reservas liberadas y registro vacío. El original sigue bajo custodia de E. Véase §6.4. |
| `43b1733` | Funcional local y seguridad reservada e histórica en perfil `docker-desktop-wsl2-default`, modo `test`. | Ambas salidas 0. Node 304/304 y Vitest 2172/2172 en 128 archivos. Seguridad repitió los diez escenarios de falla 30, los doce casos TP4 y el complemento histórico de 20 archivos. Seis reservas liberadas, cierre del complemento confirmado y ambos registros vacíos. Las exclusiones del complemento corresponden a los casos trasladados al runner reservado. Véase §6.6. |
| `1453fec` | Archivo focalizado de Vitest con consumidor y fixture reales, fachadas en memoria y transporte doble. | Salida 0 y 2/2. Drenaje y limpieza ante respuesta parcial de CA-29, y conservación de errores y retención ante propiedad dudosa. Los resultados de los puertos y recursos se observan en memoria. Véase §6.8. |
| `c899660` | `npm test`, entrada funcional local. El extracto carece del detalle del perfil efectivo y las omisiones. | Salida 0. Node 304/304. Vitest aprobó 130/130 archivos, incluidas las dos pruebas de `cierre-falla-30-consumidor.vitest.test.ts`. El extracto omite el total de pruebas individuales de Vitest. Registro de reservas vacío tras la ejecución. |

El cotejo de `validacion-integral-c899660.txt` y `SHA256.txt` confirmó que el SHA-256 calculado del extracto coincide con el manifiesto: `55d59924d78abb3c883ab35a2a10c2cf71b95b7cee3ceefea5b0e65aa4d61a3e`. E informó la huella `ce5738a89704c4200cbb224ff1318241c5ed6a502b22d4ba2034763e9264dc9e` para el original completo, que permanece bajo su custodia y quedó fuera del cotejo directo.

Se cerraron 3.5, 5.3 y 5.5 al reunir las comprobaciones aisladas, las acreditaciones operativas y la validación funcional posterior. El archivado consolidó en `autorizacion` los dos requisitos para la respuesta de `crearPedido` sobre `Pedido.cliente` y `Mesa.pedidos`, con CA-24 a CA-29. Se conservaron CA-1 a CA-23 de esa capacidad y las especificaciones de los archivos anteriores. [Tareas y cotejo final](openspec/changes/archive/2026-12-28-verificacion-autorizacion-campos/tasks.md#cierre-definitivo-sobre-la-revisión-común-c899660) · [Especificación consolidada](openspec/specs/autorizacion/spec.md)

| Cambio de C archivado | Tareas |
|---|---|
| [Adaptación de tests TP4](openspec/changes/archive/2026-12-28-adaptacion-tests-tp4-csrf-graphql/tasks.md) | 23/23 |
| [Migración del token CSRF](openspec/changes/archive/2026-12-28-migracion-csrf-token-graphql/tasks.md) | 18/18 |
| [Verificación de autorización por campo](openspec/changes/archive/2026-12-28-verificacion-autorizacion-campos/tasks.md) | 22/22 |
| **Total** | **63/63** |

## 7. Reflexión final

GraphQL permite que el cliente elija qué relaciones recorrer. Esa flexibilidad amplía el trabajo de revisión. Una operación válida puede resultar demasiado costosa, y una operación barata puede solicitar un dato privado. Validar la estructura, estimar recursos y autorizar cada campo responden a preguntas diferentes. El caso de la mesa muestra por qué un permiso en la raíz resulta insuficiente y cómo la nulabilidad determina qué información pública se conserva.

La migración también mantiene responsabilidades del TP4. Una selección acotada todavía necesita SQL parametrizado, sesiones seguras y una presentación cuidadosa del texto. El costo estimado, los contadores locales y las listas sin multiplicador dejan límites que conviene contrastar con datos y consultas reales.

SDD permitió precisar qué debía observar el cliente. En la falla 32, TDD distinguió un rechazo de tamaño ya operativo de un formato de error incorrecto. En la 25, una regresión inicialmente verde documentó una protección existente. En la 30, una prueba que crea pedidos podría alterar los reportes de desarrollo, incluso si todas sus aserciones pasan. El aislamiento es parte de la calidad de la evidencia.

La revisión humana del trabajo generado por agentes debe contrastar cada afirmación con el SDL, el código, las aserciones y el entorno efectivo. Una lista vacía puede satisfacer el tipo y ocultar que falta el historial. Detectar esa diferencia evita dar por cerrada una integración a partir de un resultado parcial.

## 8. Validación de retirada REST (31/12/2026)

En `d500ac5` se acreditaron las cinco selecciones de seguridad, CA-75/76 incluidos, el complemento histórico de 17 archivos, el CA-31 independiente y el checklist de 39/39 críticos. Se conservan las correcciones GraphQL, las protecciones de imágenes y el 404 de diagnóstico y negocio retirado. Las constancias anteriores conservan su revisión y alcance. Véanse las [equivalencias por caso](docs/sesiones/retirada-rest-complemento-seguridad.md) y el [registro final de perfiles, resultados, huellas y cierres](docs/sesiones/retirada-rest-validacion-final-d500ac5.md).
