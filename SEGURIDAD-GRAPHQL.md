# Seguridad GraphQL — Cafetería Origen

## 1. Introducción

Este informe del TP Final de Programación IV analiza las fallas 25 a 32 durante la migración de REST a GraphQL. El corte corresponde a `b22f007` de `dev`, después del PR #102. No se encontró la consigna original del TP Final en el repositorio. El alcance sigue los requisitos comunicados por el integrante C, las [decisiones del equipo](decisiones.md) y las [especificaciones de OpenSpec](openspec/specs/).

La lectura del código permite identificar controles. Los tests escritos indican qué casos se cubren. Para afirmar que pasaron se necesita además un registro de ejecución. La sección 5 distingue las fuentes históricas. Esta revisión fue documental.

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

Dos operaciones de igual profundidad pueden recorrer cantidades muy distintas de registros. Según las decisiones 9 y 49, el [plugin de costo](src/graphql/maximoCosto.ts) evalúa la operación seleccionada en `didResolveOperation`, con las variables de esa petición, antes de ejecutar resolvers.

- Cada hoja cuesta 1. Un objeto cuesta 1 más la suma de sus subcampos. Para una lista con argumento `limit` se calcula `1 + limit × suma de subcampos`.
- Se consideran literales, variables y sus valores predeterminados. Un límite omitido o `null` usa el valor del SDL, 50. El cálculo acota el multiplicador a 1–100 y usa 100 si no obtiene un número. Esa acotación solo sirve para estimar. Los resolvers implementados rechazan enteros fuera de rango con `BAD_USER_INPUT` si la operación llega a ejecutarse.
- Se suma cada selección, incluidos alias, fragmentos en línea y cada aparición de un fragmento nombrado, aunque su costo se calcule una sola vez. `__schema` y `__type` aportan cero sin eximir a los campos vecinos. El cálculo puede detenerse en 1001.
- El [diseño de limites-consulta](openspec/changes/archive/2026-12-17-limites-consulta/design.md) cuenta una sola vez los subcampos de listas sin `limit` como `Pedido.items`, `usuarios`, `variedades`, `reportePorOrigen` y `cantidadVendidaPorTipo`. Los pedidos nuevos admiten hasta 20 ítems. Usuarios y reportes requieren ADMIN, pero su volumen puede variar.

Por ejemplo, `{ productos(limit: 2) { id nombre } }` cuesta 5 aunque no haya productos disponibles. **1000 se admite por costo**. Superarlo produce HTTP 429, `TOO_MANY_REQUESTS` y «La consulta supera el costo permitido.». Repetir la misma selección no reduce el costo.

| Colección | Aplicación efectiva del límite en este corte |
|---|---|
| `Query.productos` | [Query](src/graphql/resolvers/query.ts) valida con Zod y pasa el límite al [catálogo](src/services/catalogo.service.ts), que agrega un parámetro a `LIMIT`. [Tests de catálogo](tests/catalogo-graphql.test.ts) cubren el máximo y valores inválidos. |
| `Query.resenas` | La misma validación alimenta [listarRecientes](src/services/comentarios.service.ts), con orden desde la más reciente y `LIMIT $1`. [Tests de reseñas](tests/resenas.test.ts) cubren omisión, `null`, 1 y 100. |
| `Query.pedidos` | Declarada en el SDL, sin resolver de listado en Query. Falta verificar filtros, orden y límite SQL. El argumento `orden` de la decisión 50 todavía no está en este SDL. |
| `Mesa.pedidos` | El [resolver](src/graphql/resolvers/mesa.ts) verifica el rol y devuelve la lista del objeto padre. Ignora los argumentos. [crearPedido](src/graphql/resolvers/mutation.ts) construye la mesa con `pedidos: []`. Falta el historial real. |

En las dos primeras colecciones hay un recorte efectivo de resultados mediante `LIMIT`, sin cursor ni desplazamiento para recorrer páginas sucesivas. El costo no establece una cantidad exacta de filas SQL, tiempo, memoria ni bytes.

Los [tests de limites-consulta](tests/seguridad-limites-consulta.test.ts), CA-4 a CA-15, usan SDL real y resolvers de prueba con contador. Cubren 1000/1001, variables, fragmentos, límites inválidos, panel, barra, introspección y mensajes. Pasar esas operaciones con dobles deja pendiente medir el acceso real a PostgreSQL. El [archivo de loaders](src/graphql/loaders.ts) aún no implementa DataLoader. La integración del integrante A debe comprobar también el objetivo de hasta cuatro consultas SQL para `ConsultarBarra` (decisión 50).

### 3.5. Falla 29 — Batching

Un array JSON permitiría enviar varias operaciones independientes en una sola petición, por ejemplo varias mutaciones. A diferencia de los alias, cada elemento tendría su propia operación. [Apollo](src/graphql/servidor.ts) fija `allowBatchedHttpRequests: false`. El rechazo se publica como `BAD_USER_INPUT` según el tratamiento de errores de petición de la decisión 34.

En [servidor-graphql, CA-16](tests/seguridad-graphql.test.ts), se envían dos mutaciones de prueba y se compara el contador antes y después. La aserción exige que ninguna se ejecute. La evidencia histórica es la del conjunto de tests. Este control limita el transporte HTTP. DataLoader agrupa lecturas internas durante una petición para reducir consultas repetidas y cumple otra función.

### 3.6. Falla 30 — Autorización por campo

Autenticar permite identificar a quien realiza una petición. Autorizar implica decidir qué puede hacer o leer. Una persona puede crear un pedido sin iniciar sesión. Si bastara ese permiso para resolver todos los campos anidados, podría ver nombres o pedidos de otras personas a través de la mesa.

Las decisiones 2, 23 y 28 y la capacidad [autorizacion, CA-6 a CA-9 y CA-17 a CA-19](openspec/specs/autorizacion/spec.md) se reflejan en dos controles de producción. [Pedido.cliente](src/graphql/resolvers/pedido.ts) consulta `tieneRol` y oculta el nombre sin emitir error. [Mesa.pedidos](src/graphql/resolvers/mesa.ts) llama a `requerirRol` antes de devolver la lista. Ambos usan los [helpers de seguridad](src/graphql/seguridad.ts), incluso cuando la raíz permite acceso público.

| Identidad | `Pedido.cliente` | `Mesa.pedidos` si hay mesa |
|---|---|---|
| Anónimo | `null` sin error | `UNAUTHENTICATED` |
| CLIENTE | `null` sin error | `FORBIDDEN` |
| MOZO | Nombre si existe | Lista permitida |
| BARISTA | Nombre si existe | Lista permitida |
| ADMIN | Nombre si existe | Lista permitida |

En el SDL, `cliente: String` admite `null`. En cambio, `pedidos: [Pedido!]!` no admite una lista nula. Si falla la autorización, el error se propaga hasta `mesa: Mesa`, que sí admite `null`. Así se pueden conservar `id` y `total`. Un error en la selección anidada tampoco implica que se haya revertido la creación.

Los [tests de autorización](tests/autorizacion.test.ts) ejercitan helpers. Los [funcionales de creación](tests/crear-pedido.test.ts) comprueban, entre otros casos, que un nombre guardado quede oculto en la respuesta pública. La [ampliación de autorizacion](openspec/changes/verificacion-autorizacion-campos/specs/autorizacion/spec.md), integrada como especificación por PR #102 (`adaa0ef`), exige comprobar por HTTP los siguientes resultados de `crearPedido` con estado 200.

| CA | Resultado esperado de la regresión pendiente |
|---|---|
| 24 y 25 | Anónimo y CLIENTE reciben id y total, clave `cliente` presente en `null`, sin errores ni nombre en la respuesta. |
| 26 | MOZO, BARISTA y ADMIN reciben por separado el nombre sintético enviado y el id, sin errores. |
| 27 | Sin sesión, `mesa: null`, id y total conservados. Único error `UNAUTHENTICATED`, «Necesitás iniciar sesión.». |
| 28 | Con CLIENTE, misma propagación. Único error `FORBIDDEN`, «No tenés permisos para esta operación.». |
| 29 | Cada rol del personal recibe id, número de mesa y lista no nula, vacía o con pedidos de id válido, sin errores. |

En CA-27 y CA-28 solo se admiten `message` y `extensions.code` dentro del error. Los seis criterios se desglosan en **diez escenarios pendientes**. CA-29 admite una lista vacía, por lo que aun si pasa habrá que verificar el historial y los permisos desde las consultas definitivas. El grupo aprobó expresamente la excepción de verde inicial según confirmación humana. El único bloqueo informado para implementar esta regresión es el aislamiento exigido por la decisión 56 (sección 6).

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

## 5. Evidencias y resultados de testing

Los comandos definidos en [package.json](package.json) separan funcionales, seguridad, chequeo estático y tipos. Cada fila corresponde a su propia etapa. **No se ejecutaron baterías durante esta revisión.**

| Fuente y etapa | Archivo específico | Seguridad | Funcionales | Críticos | Typecheck |
|---|---|---|---|---|---|
| [32, rojo](openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) | seguridad-graphql 17/21 | 137/141 | 472/472 | Sin dato | Sin errores |
| [32, verde](openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) | seguridad-graphql 21/21 | 141/141 | 472/472 | 37/37 | Sin errores |
| [25, base con imagen actualizada](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md) | Sin dato en esta fila | 156/156 | 481/481 | — | — |
| [25, regresión](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md) | seguridad-graphql 25/25 | 160/160 | 481/481 | 37/37 | Sin errores |
| [28, costo (S08)](docs/sesiones/2026-12-18-auditoria-costo-graphql-abreviada.md) | seguridad-limites-consulta 16/16 | 160/160 | 481/481 | 37/37 | Sin errores |
| [30, autorización (S09)](docs/sesiones/2026-12-18-autorizacion-campos-aislamiento-abreviada.md) | autorizacion 20/20 | 160/160 | 481/481 | 37/37 | Sin errores |

Para la falla 32, los funcionales suman 172 de Node y 300 de Vitest. Para la 25 suman 181 y 300. C comunicó la actualización de la imagen de Docker. La imagen anterior omitía archivos y había fallos de Vitest. La base actualizada en `c98de81` se tomó antes de incorporar los cuatro casos, verdes desde el primer intento. La especificación `b3bc0c7` se integró por PR #99 y la regresión `4c96a19` por PR #101 (`d497732`). El archivo de 25 casos incluye las comprobaciones de alias, batching, sugerencias y tamaño.

Los resultados comunicados por C coinciden con las salidas históricas de S08 y S09 que recogen las [sesiones abreviadas](docs/sesiones/). Los 20 casos de S09 son anteriores al bloqueo por falta de aislamiento de PostgreSQL. Las confirmaciones humanas posteriores sobre el verde inicial no acreditan la ejecución de los diez escenarios pendientes. La [bitácora](USO-DE-IA.md) distingue esas intervenciones de las comprobaciones documentales de enlaces y requisitos.

El [checklist estático](scripts/check-security.ts) revisa patrones del proyecto. Los registros verdes de 25 y 32 conservan tres recomendaciones pendientes, AUTH-13 (credenciales triviales de fábrica), AUTH-15 (verificación del rol) y CFG-05 (contenedor sin root). Son advertencias para revisión. Los 37 controles críticos no prueban por sí solos las ocho fallas GraphQL.

## 6. Estado de implementación y verificaciones pendientes

En [archive](openspec/changes/archive/) figuran `servidor-graphql`, `limites-consulta`, `autorizacion-rol` y `sesion`. Entre los commits de producción están `cefedcb` (límites), `414b757` y `d2737d2` (roles) y `4dd7de8` (sesión). OpenSpec archivó primero `limite-body-graphql` (12/12 tareas) y luego `introspeccion-produccion` (14/14). La especificación consolidada incorpora CA-18 a CA-24 y CA-25 a CA-28, respectivamente.

| Falla | Protección implementada | Cobertura | Evidencia histórica | Integración o bloqueo | Próxima acción |
|---|---|---|---|---|---|
| 25 | Introspección según entorno | Procesos aislados | 25/25, PR #101 | Archivado, CA-25 a CA-28 consolidados | Confirmar entorno del despliegue |
| 26 | Alias y contador por IP | Reglas y login compartido | Incluidos en 160/160 | Sin bloqueo identificado | Revalidar junto con sesión |
| 27 | Máximo 6 | Fronteras y fragmentos | 16/16 en S08 | Sin bloqueo identificado | Repetir con consultas finales |
| 28 | Costo y dos colecciones limitadas en SQL | Operaciones con dobles y listados reales parciales | 16/16 en S08 | Falta integración de pedidos, integrante A | Verificar límites, orden, historial y consultas SQL |
| 29 | Lotes HTTP desactivados | Contador de mutaciones | CA-16 incluido en 25/25 | Sin bloqueo identificado | Conservar la regresión |
| 30 | Permisos en ambos campos | Helpers y creación parcial | 20/20 en S09, PR #102 de spec | Decisión 56 para regresión y pedidos para integración final | Ejecutar los diez casos tras aislar la base y luego revisar las otras rutas |
| 31 | Mensajes fijos y trazas desactivadas | Cuatro clases de sugerencia y errores | Incluidos en 25/25 | Sin bloqueo identificado | Mantener cobertura en desarrollo |
| 32 | Parser y respuesta 413 específica | Siete criterios | 17/21 a 21/21, PR #96 | Archivado, CA-18 a CA-24 consolidados | Sin pendientes de archivado |

**Pedidos.** Siguen activos [consulta-pedido](openspec/changes/consulta-pedido/tasks.md) (0/13), [gestion-pedidos](openspec/changes/gestion-pedidos/tasks.md) (0/18), [cola-barra](openspec/changes/cola-barra/tasks.md) (0/12) y [dataloader-pedidos](openspec/changes/dataloader-pedidos/tasks.md) (0/15). Las cifras son tareas marcadas. La creación ya integrada no acredita esos recorridos.

**Aislamiento.** La [decisión 56](decisiones.md) exige base PostgreSQL exclusiva y rol dedicado sin privilegios sobre desarrollo o producción. Hay que verificar la identidad efectiva antes de reset o seed. El [pool](src/db.ts) toma sus parámetros de configuración. El [Compose](docker-compose.yml) y el nombre del entorno por sí solos no acreditan aislamiento.

Según el informe de C, consultas anteriores de solo lectura confirmaron que el pool apuntaba a la base de desarrollo mediante un rol con permisos efectivos de escritura y eliminación. No se acreditaron base y rol exclusivos. En ese intento no hubo nuevos tests, ejecución de baterías ni escrituras. El [plan de verificacion-autorizacion-campos](openspec/changes/verificacion-autorizacion-campos/tasks.md) registra 0/22 tareas. La preparación corresponde al integrante E en [base-testing, tarea 1.4](openspec/changes/base-testing/tasks.md) (0/32 del cambio). También sigue activa [limpieza-pedidos-test](openspec/changes/limpieza-pedidos-test/tasks.md) (0/14). Limpiar residuos de pruebas es complementario al aislamiento.

El informe deberá actualizarse tras integrar las funcionalidades pendientes y registrar la verificación final sobre una revisión identificada.

## 7. Reflexión final

GraphQL permite que el cliente elija qué relaciones recorrer. Esa flexibilidad amplía el trabajo de revisión. Una operación válida puede resultar demasiado costosa, y una operación barata puede solicitar un dato privado. Validar la estructura, estimar recursos y autorizar cada campo responden a preguntas diferentes. El caso de la mesa muestra por qué un permiso en la raíz resulta insuficiente y cómo la nulabilidad determina qué información pública se conserva.

La migración también mantiene responsabilidades del TP4. Una selección acotada todavía necesita SQL parametrizado, sesiones seguras y una presentación cuidadosa del texto. El costo estimado, los contadores locales y las listas sin multiplicador dejan límites que conviene contrastar con datos y consultas reales.

SDD permitió precisar qué debía observar el cliente. En la falla 32, TDD distinguió un rechazo de tamaño ya operativo de un formato de error incorrecto. En la 25, una regresión inicialmente verde documentó una protección existente. En la 30, una prueba que crea pedidos podría alterar los reportes de desarrollo, incluso si todas sus aserciones pasan. El aislamiento es parte de la calidad de la evidencia.

La revisión humana del trabajo generado por agentes debe contrastar cada afirmación con el SDL, el código, las aserciones y el entorno efectivo. Una lista vacía puede satisfacer el tipo y ocultar que falta el historial. Detectar esa diferencia evita dar por cerrada una integración a partir de un resultado parcial.
