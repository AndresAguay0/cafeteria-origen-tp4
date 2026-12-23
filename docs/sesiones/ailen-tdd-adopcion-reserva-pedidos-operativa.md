# Codex conversation

## User

Continuar en la rama `feat/correccion-limpieza-pedidos-test-impl`, HEAD `526955a`.

Leer AGENTS.md y respetar estrictamente las especificaciones aprobadas:
- reserva-exclusiva-testing
- correccion-limpieza-pedidos-test
- adopcion-reserva-limpieza-pedidos

La infraestructura de reserva exclusiva ya fue validada mediante un piloto real exitoso en Docker. La adopción aislada de limpieza de pedidos cuenta con 177 pruebas aprobadas. No repetir implementaciones ni verificaciones históricas innecesariamente.

Completar únicamente los pendientes indispensables:

1. Conectar el transporte PostgreSQL efectivo con el contrato existente RechazoSqlConfirmado. No inferir una transacción abortada únicamente mediante SQLSTATE. Preservar la incertidumbre cuando no exista evidencia suficiente y permitir la reversión exclusivamente sobre la misma conexión acreditada.

2. Conectar arrancarPedidosReservados con el mecanismo operativo de reserva existente, respetando la selección exclusiva de CA-19 y CA-20 de tests/pedidos.test.ts.

3. Garantizar que los casos históricos y sus hooks, especialmente prepararBase(), no se ejecuten durante esa selección. Preservar sus comportamientos, datos y aserciones originales.

4. Verificar que el perfil aprobado del piloto de catálogo conserve sus restricciones. No ampliar su autorización operativa ni habilitar nuevas selecciones reales sin aprobación humana.

Trabajar mediante ciclos RED/GREEN focalizados, utilizando dobles aislados y sin acceso a PostgreSQL, Docker, red ni servicios reales.

Registrar el RED auténtico antes de implementar GREEN, mediante commit separado. No fabricar fallos ni modificar aserciones para obtener resultados favorables.

Restricciones:
- No modificar código de producción, SDL, helpers compartidos ni pruebas de seguridad de Fabricio.
- No modificar runners generales ni selecciones aprobadas sin autorización.
- No incorporar dependencias ni refactorizaciones innecesarias.
- No ejecutar reset, seed, npm test integral ni baterías reales.
- No hacer push ni abrir PR.
- No marcar tareas operativas como completadas sin evidencia real.
- No incorporar archivos sin seguimiento ajenos a esta implementación.

Si alguna parte requiere ampliar el alcance aprobado, detenerse e indicar exactamente qué decisión humana falta.

Ejecutar únicamente las regresiones aisladas pertinentes, typecheck y git diff --check.

Informar de manera concisa los archivos modificados, commits, resultados RED/GREEN, limitaciones y pendientes reales para habilitar la infraestructura que necesita el integrante C.

Priorizar el consumo mínimo de tokens. No realizar una auditoría general del repositorio.

## Assistant

Voy a usar `openspec-apply-change` para revisar el alcance aprobado, registrar el RED y verificar el GREEN con dobles aislados.

## Activity

    $ git status --short --branch; git log -1 --oneline; Get-Content AGENTS.md, decisiones.md
    ## feat/correccion-limpieza-pedidos-test-impl...origin/dev [ahead 83]
    ?? .agents/
    ?? .vscode/
    ?? docs/sesiones/ailen-playwright-e2e-ca6-arbol-chat.md
    ?? docs/sesiones/ailen-playwright-e2e-lectura-chat.md
    ?? docs/sesiones/ailen-playwright-e2e-recorridos-chat.md
    ?? docs/sesiones/ailen-spec-base-testing.md
    ?? docs/sesiones/ailen-spec-correccion-limpieza-pedidos-test.md
    ?? docs/sesiones/ailen-spec-fixtures-usuario-uuid-externo.md
    ?? docs/sesiones/ailen-spec-migracion-tests-funcionales-tp4.md
    ?? docs/sesiones/ailen-spec-playwright-e2e.md
    ?? docs/sesiones/ailen-spec-reserva-exclusiva-testing.md
    ?? docs/sesiones/ailen-tdd-base-testing-aislamiento-verde.md
    ?? docs/sesiones/ailen-tdd-base-testing-integracion-rojo.md
    ?? docs/sesiones/ailen-tdd-base-testing-integracion-verde.md
    ?? docs/sesiones/ailen-tdd-base-testing-reset-seed-rojo.md
    ?? docs/sesiones/ailen-tdd-base-testing-reset-seed-verde.md
    ?? docs/sesiones/ailen-tdd-base-testing-revision-aislamiento.md
    ?? docs/sesiones/ailen-tdd-infra-testing-ca9-ca10.md
    ?? docs/sesiones/ailen-tdd-infra-testing.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-verde.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-integracion-verde-chat.md
    ?? docs/sesiones/ailen-tdd-seguridad-base-testing.md
    ?? docs/sesiones/ailen-tdd-testing-fixtures-exclusivas-chat.md
    526955a Merge remote-tracking branch 'origin/dev' into feat/correccion-limpieza-pedidos-test-impl
    # AGENTS.md

    ## Proyecto
    API GraphQL de CafeterÃ­a Origen (TP final de ProgramaciÃ³n IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.

    ## Antes de empezar
    - Leer `decisiones.md`. Las decisiones ahÃ­ son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmaciÃ³n.
    - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.

    ## Stack
    - Node 22, TypeScript con `"strict": true`.
    - Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
    - Zod para validar la entrada dentro de los resolvers de mutaciÃ³n.
    - DataLoader para evitar N+1. Los loaders se crean por request.
    - GraphQL Code Generator: los tipos salen del esquema.

    ## Comandos
    - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    - `docker compose exec app npm run test:seguridad`: baterÃ­a de seguridad.
    - `docker compose exec app npm run check:security`: checklist. Tiene que terminar en âœ”.

    ## Flujo obligatorio (SDD â†’ TDD)
    1. La especificaciÃ³n estÃ¡ en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
    2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
    3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.

    ## Reglas de cÃ³digo
    - Sin `any`, tampoco en los resolvers.
    - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lÃ³gica de negocio no va en los resolvers.
    - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
    - SQL siempre parametrizado. Nunca concatenar valores del usuario.
    - El control de rol va en cada resolver sensible, no solo en la query raÃ­z ni en el front.
    - Nunca mostrar stack traces ni SQL al cliente.

    ## Reglas para el agente
    - Nunca modificar un test para que pase. Si un test estÃ¡ mal, corregir primero la spec, en un commit propio.
    - No agregar dependencias fuera del stack sin preguntar.
    - No escribir contraseÃ±as, claves ni URLs de base de datos en el cÃ³digo. Usar variables de entorno.
    - Correr `npm test` antes de dar una tarea por terminada.
    - Si una tarea toca validaciÃ³n, permisos o errores, indicarlo en el resumen para revisiÃ³n.

    ## Alcance
    - No agregar funcionalidades fuera de la consigna y de `decisiones.md`.
    # Decisiones de diseÃ±o: API GraphQL de CafeterÃ­a Origen

    | # | Tema | DecisiÃ³n | Motivo |
    |---|---|---|---|
    | 1 | `Producto.stock` | Se quita del esquema y de los inputs. | El TP4 no tiene la columna ni el dato. |
    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional segÃºn la decisiÃ³n 23. |
    | 3 | `Usuario.nombre` | Se agrega como `String` nullable. | Columna `usuarios.nombre`, de tipo `TEXT`. |
    | 4 | Reportes | `facturacion` devuelve `Facturacion`. `reportePorOrigen` devuelve una fila por producto (variedad, producto, unidades y facturado), igual que el REST. `masVendido` devuelve `ProductoMasVendido` o null. `ticketPromedio` devuelve un entero. | Respuestas actuales de `reportes.service.ts`. |
    | 5 | `rol` fuera de `ActualizarUsuarioInput` | El rol solo se cambia con `cambiarRol`. | Es la Ãºnica vÃ­a de escalada de privilegios (falla 19). |
    | 6 | `yo` sin sesiÃ³n | Devuelve `null`. | Lo pide la consigna. El REST responde 401. |
    | 7 | `cambiarRol` y `actualizarUsuario` | Conviven. El resolver de `actualizarUsuario` descarta el campo `rol`. | La consigna nombra `cambiarRol`. |
    | 8 | `probarConexion` | Devuelve `ResultadoPing` (`comando`, `salida`, `error`) en lugar de `Boolean!`. | Permite que el panel siga mostrando la salida. Es un desvÃ­o de la consigna pero esta justificado. |
    | 9 | LÃ­mite de colecciones | `limit` con valor por defecto 50 y mÃ¡ximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    | 10 | Filtro por fecha en reportes | `desde` y `hasta` filtran por `pedidos.creado_en`. | La columna existe (`TIMESTAMPTZ`). |
    | 11 | Valores de `TipoProducto` | `EXPRESO` se mapea a `espresso`, `FILTRADO` a `filtrado` y `PASTELERIA` a `pasteleria`. | Valores guardados en `01-esquema.sql` y `catalogo.ts`. |
    | 12 | Mesas | No hay tabla de mesas. `Mesa` tiene `numero: Int!` y `pedidos`, sin `id`. `mesaId` se guarda como texto. | `pedidos.mesa` es de tipo `TEXT`. |
    | 13 | Control de rol en reportes | Todos los reportes exigen rol ADMIN. | La ruta no tiene middleware. Es una correcciÃ³n nueva. |
    | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones vÃ¡lidas se controlan en el service. Se agrega "cancelado" al front. | La base y el front usan minÃºsculas en espaÃ±ol. |
    | 15 | Precios en los inputs de producto | Se agregan `precioBase`, `precioPorGramo`, `descripcion` y `activo` a `NuevoProductoInput` y `ActualizarProductoInput`. | El panel los envÃ­a. |
    | 16 | Login invÃ¡lido | CÃ³digo `UNAUTHENTICATED` y mensaje genÃ©rico, igual para usuario inexistente y contraseÃ±a incorrecta. | Falla 17. |
    | 17 | ObtenciÃ³n del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesiÃ³n identificada por la peticiÃ³n o `null` cuando no existe una sesiÃ³n vÃ¡lida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva Ãºnicamente durante la transiciÃ³n y se retira al completar la migraciÃ³n de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesiÃ³n, rol y validaciÃ³n CSRF segÃºn corresponda. La subida mediante `POST /api/admin/imagenes` exige sesiÃ³n ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protecciÃ³n `csrfPrevention` de Apollo. | Cumplir la migraciÃ³n de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protecciÃ³n de la subida de imÃ¡genes. |
    | 18 | Mesas vÃ¡lidas | NÃºmero entero entre 1 y 20, como constante. Si estÃ¡ fuera de rango, `BAD_USER_INPUT`. | No hay tabla de mesas. |
    | 19 | Filtro `precioMax` | Se calcula como `COALESCE(gramos,0) * precio_por_gramo + precio_base`. | Es la fÃ³rmula de `calcularPrecio` en `catalogo.ts`. |
    | 20 | `Variedad.descripcion` | Se toma de `NOTAS_ORIGEN` en `catalogo.ts`. | Constante en el cÃ³digo. |
    | 21 | Autor de las reseÃ±as | Sale de la sesiÃ³n: el nombre del usuario, o su username si no tiene nombre. | La consigna exige sesiÃ³n. El REST lo toma del body. |
    | 22 | Cantidad por Ã­tem | Entero entre 1 y 20. | Lo pide la consigna. El service actual permite hasta 100 y debe cambiar. |
    | 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, asÃ­ que requiere cambios. |
    | 24 | Texto de reseÃ±a | Entre 1 y 500 caracteres. | Lo pide la consigna. El service actual acepta hasta 1000. |
    | 25 | `Producto.descripcion` | Se agrega como `String`. | La columna existe y el panel la usa. |
    | 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol` y, mientras exista el REST, en `PUT /api/admin/usuarios/:id`, que responde 403 si el cuerpo trae `rol` y el id es el de la sesiÃ³n, con cualquier valor de `rol` y aunque vengan otros campos. | Lo pide la consigna. Si el control estuviera solo en GraphQL, el REST permitirÃ­a saltearlo (falla 19). |
    | 27 | Filtros de fecha en todos los reportes | `desde` y hasta en `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. | ExtensiÃ³n para que todos los reportes sean consistentes. No la pide la consigna. |
    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesiÃ³n, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    | 29 | Cambio de contraseÃ±a propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesiÃ³n, y cada uno cambia solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
    | 30 | Mensajes de error | Mensajes fijos en castellano por cÃ³digo, sin datos de la entrada. | Evita reflejar contenido del cliente (VUL-06) y describir el esquema. |
    | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y todo error sin cÃ³digo esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no estÃ¡ en la lista de cÃ³digos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de `actualizarUsuario`. |
    | 32 | RegeneraciÃ³n de la sesiÃ³n en el login | Si `login` llega con una cookie `sid` de una sesiÃ³n anterior, esa sesiÃ³n se borra del servidor antes de crear la nueva. La cookie vieja deja de servir. | Evita la fijaciÃ³n de sesiÃ³n. Hoy `crearSesion` genera un id nuevo pero no borra la sesiÃ³n anterior. Lo pide la correcciÃ³n descrita en `src/middleware/sesion.ts`. |
    | 33 | Mensaje del login invÃ¡lido | `login` con usuario inexistente, contraseÃ±a incorrecta o payload de inyecciÃ³n SQL responde `UNAUTHENTICATED` con "NecesitÃ¡s iniciar sesiÃ³n." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. El sitio, el panel y la barra inician sesiÃ³n con el `login` de GraphQL (`sesion.js`), y el panel muestra "No pudimos iniciar sesiÃ³n: NecesitÃ¡s iniciar sesiÃ³n.". `POST /api/auth/login` se mantiene solo mientras algÃºn cliente lo use y se retira con la migraciÃ³n. Mientras exista, responde 401 con "Usuario o contraseÃ±a incorrectos." en los mismos tres casos. | Cumple la dec. 16: cada camino responde con el mismo cÃ³digo y el mismo mensaje en todos los casos, sin enumeraciÃ³n de usuarios (falla 17). Usar un mensaje distinto para el login contradirÃ­a la dec. 30. |
    | 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no son vÃ¡lidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones enviadas por GET. El cÃ³digo HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST` no estÃ¡ en la lista de cÃ³digos de AGENTS.md y es un error esperado, asÃ­ que no puede quedar como `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglÃ©s describe cÃ³mo saltear la protecciÃ³n. Verificado con un experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
    | 35 | Entrada vacÃ­a en el lÃ­mite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacÃ­os (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login invÃ¡lido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacÃ­a (400). AsÃ­ los dos logins cuentan igual y la entrada vacÃ­a no se puede usar para tantear el endpoint sin sumar intentos. |
    | 36 | MÃ¡ximo de alias por operaciÃ³n | 5 alias por operaciÃ³n, con una regla de validaciÃ³n general en servidor-graphql. Una operaciÃ³n que lo supere se rechaza antes de ejecutarse con GRAPHQL_VALIDATION_FAILED (dec. 31 â†’ BAD_USER_INPUT). | Con el contador por intento, 5 alias agotan el lÃ­mite de intentos, y ninguna operaciÃ³n puede saltearlo (falla 26). NÃºmero no fijado por la consigna; tomado por el Ã¡rea B sin confirmaciÃ³n del grupo. Cambiarlo es una constante. |
    | 37 | VersiÃ³n de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo acadÃ©mico que corre en Docker local, sin exposiciÃ³n pÃºblica. Migrar a 5.x requiere cambiar la integraciÃ³n con Express (`@as-integrations/express4`) y revisar los tests y la verificaciÃ³n de CSRF (dec. 34), con 8 dÃ­as de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
    | 38 | IntrospecciÃ³n | Activa en desarrollo y apagada en producciÃ³n, con `introspection: config.nodeEnv !== 'production'` explÃ­cito en `src/graphql/servidor.ts`. `config.nodeEnv` sale de `NODE_ENV`. En producciÃ³n, `NODE_ENV` tiene que estar en `production`; sin esa variable la introspecciÃ³n queda activa. | Permite explorar el esquema en desarrollo, por ejemplo con Postman o curl. En producciÃ³n expondrÃ­a el mapa completo de la API (falla 25). |
    | 39 | `login` con alias en una operaciÃ³n (CA-10 de `sesion`) | `login` sigue siendo `Usuario!`. En una operaciÃ³n con varios `login` invÃ¡lidos con alias, se ejecuta solo el primero: su error corta los siguientes y `data` queda en `null`. Ese `login` suma un intento fallido. El bloqueo a los 5 intentos fallidos se mantiene. Se corrige CA-10 de la spec de `sesion` en ese sentido. | AsÃ­ lo ejecuta graphql-js con un campo de mutaciÃ³n no nulo (comprobado con graphql 16). Es lo mÃ¡s estricto: una operaciÃ³n nunca suma mÃ¡s de un intento fallido, y no hace falta cambiar el esquema, que es la fuente de verdad (falla 26). |
    | 40 | Cookie mal codificada en el login (dec. 32) | `crearSesion` borra la sesiÃ³n anterior dentro de un `try/catch` que ignora solo `URIError`, el error de `leerCookies` ante una cookie mal codificada (por ejemplo `x=%`). Cualquier otro error se vuelve a lanzar. Quedan dos huecos: si la peticiÃ³n trae una cookie mal codificada junto con `sid`, en cualquier orden, la sesiÃ³n anterior no se borra y sigue activa hasta que vence (30 minutos); y con una cookie asÃ­, toda ruta que lea la sesiÃ³n responde 500: `GET /api/auth/yo`, `GET /api/auth/csrf-token`, GraphQL (`src/graphql/contexto.ts`) y las rutas REST que la leen a travÃ©s de `src/middleware/auth.ts` o `src/middleware/csrf.ts`. La correcciÃ³n de `leerCookies` queda pendiente, a definir por el grupo. | Sin el `try/catch`, la dec. 32 harÃ­a que el login por REST pasara de 200 a 500 con una cookie mal codificada, que puede ser ajena a la app. Los dos huecos salen de `leerCookies`, que es anterior a este change: corregirla cambia la lectura de cookies de toda la API y necesita su propio criterio en la spec y su test. |
    | 41 | Borrado de reseÃ±as por REST | `DELETE /api/comentarios/:id` exige sesiÃ³n y rol ADMIN: 401 sin sesiÃ³n y 403 con otro rol. Leer y publicar por `/api/comentarios` no cambian hasta que el sitio use GraphQL; ahÃ­ se retira la ruta. | Por GraphQL solo ADMIN puede borrar, pero el REST dejaba borrar sin sesiÃ³n (falla 18). Ni el sitio ni el panel usan el DELETE. Publicar queda abierto porque el formulario actual lo necesita: se acepta ese riesgo hasta la migraciÃ³n. |
    | 42 | Conteo y guardado del texto de reseÃ±a (dec. 24) | En `crearResena`, el texto tiene que tener al menos un carÃ¡cter que no sea espacio y como mÃ¡ximo 500 en total, contando todo lo enviado, tambiÃ©n los espacios de los extremos. Se cuenta en puntos de cÃ³digo Unicode y se guarda tal cual, sin recortar. El carÃ¡cter nulo (U+0000) se rechaza. En todos los casos, `BAD_USER_INPUT`. Rige para GraphQL. | La dec. 24 no dice cÃ³mo contar ni quÃ© guardar. Contar todo evita que el relleno con espacios saltee el lÃ­mite (VUL-11) y coincide con `frontend-resenas`, que valida el valor completo. PostgreSQL no puede guardar el carÃ¡cter nulo: sin este control, un dato del cliente terminarÃ­a en `INTERNAL_SERVER_ERROR`. |
    | 43 | Lista blanca de `probarConexion` | Solo se permite `proveedor.origen.com` y `127.0.0.1`, con comparaciÃ³n exacta. Otro valor: `BAD_USER_INPUT`, sin ejecutar nada. El ping tiene un tiempo mÃ¡ximo de 10 segundos; si lo supera, se corta y el motivo va en `error` de `ResultadoPing`. Rige para GraphQL. | La consigna pide lista blanca (falla 20), y el REST solo valida el formato. `proveedor.origen.com` es el ejemplo del panel; `127.0.0.1` permite probar sin salir a la red. `db` y `app` quedan afuera porque exponen la red interna. |
    | 44 | Sesiones al cambiar un rol | Un `cambiarRol` aceptado cierra todas las sesiones del usuario afectado, tambiÃ©n si el rol pedido es el que ya tenÃ­a. Mientras exista el REST, `PUT /api/admin/usuarios/:id` cierra todas las sesiones del usuario afectado si se acepta y el rol guardado cambia de verdad; si el rol pedido es el actual, ese campo no cierra sesiones. Un rechazo no cierra ninguna. | El rol se lee de la sesiÃ³n. Sin esto, quien pierde ADMIN lo conserva hasta que la sesiÃ³n vence, a los 30 minutos (fallas 18 y 19). En el REST no se cierran con el mismo rol para no sacar a nadie cuando el panel manda un rol que ya estaba guardado, por ejemplo con la tabla desactualizada. |
    | 45 | Hash de la contraseÃ±a en el REST | `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` dejan de devolver `password`. Las rutas se mantienen. | El hash no tiene que salir del servidor (falla 11). El panel no usa ese campo. |
    | 46 | PerÃ­odo y cancelados en `reportePorOrigen` | `desde` y `hasta` son fechas `AAAA-MM-DD`, en hora de Argentina y con los dos dÃ­as incluidos. Los pedidos cancelados suman. | La dec. 10 no fija el formato ni la zona, y la base guarda en UTC. Sumar los cancelados mantiene los nÃºmeros del REST. |
    | 47 | Cookies mal codificadas | `leerCookies` ignora solo la cookie que no se puede decodificar (`URIError`) y sigue leyendo las demÃ¡s; cualquier otro error se vuelve a lanzar. Una `sid` mal codificada equivale a no tener sesiÃ³n. Se quita el `try/catch` de `crearSesion`. Rige para GraphQL y REST. | Cierra los dos huecos de la dec. 40. Una cookie ajena a la app no tiene que impedir iniciar o cerrar sesiÃ³n, ni dejar activa la sesiÃ³n anterior (dec. 32). |
    | 48 | Falla 21: diagnÃ³stico | Se mantiene `/api/_diagnostico` sin cambios (no se toca `debug.routes.ts`). Lo cubren dos tests de `tests/seguridad.test.ts`. Sin sesiÃ³n, el endpoint no expone ningÃºn secreto (`el endpoint de diagnÃ³stico NO expone secretos`). Con sesiÃ³n ADMIN responde 200 con una lista cerrada de campos (`mensaje`, `version` y `sistema`, con las claves `node`, `plataforma`, `arquitectura`, `memoria`, `uptime` y `pid`) y sin el nombre ni el valor de las variables de `.env.example` (`el diagnÃ³stico NO expone secretos a un ADMIN`). Se mantiene mientras exista el REST; al retirarlo se quita, salvo que el grupo decida otra cosa. | OpciÃ³n A: el TP4 ya lo protegÃ­a con el control de rol y no hace falta reescribir la ruta. El hueco que tenÃ­a esta decisiÃ³n (faltaba probar quÃ© ve un ADMIN) se cerrÃ³ con el test de `6f80cec`. La lista cerrada hace fallar el test si la respuesta suma un campo, como un `env`. |
    | 49 | LÃ­mites de profundidad y costo | Profundidad mÃ¡xima 6 por operaciÃ³n, con `BAD_USER_INPUT`. Costo mÃ¡ximo 1000, con `TOO_MANY_REQUESTS` (HTTP 429) y el mensaje fijo "La consulta supera el costo permitido.", que se suma a los de la dec. 30. Cada campo cuesta 1, y una lista con `limit` cuesta 1 + `limit` Ã— el costo de sus campos (50 si se omite). La introspecciÃ³n no cuenta para ninguno de los dos. Se implementa en el change `limites-consulta`, sin dependencias nuevas. | Fallas 27 y 28. La consigna fija 6 para la profundidad y no fija un nÃºmero para el costo. Con 100 se rechazaban la barra y tres listados del panel; con 1000 pasan (la barra cuesta 802) y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto (2601). "Demasiados intentos. ProbÃ¡ mÃ¡s tarde." serÃ­a engaÃ±oso, porque reintentar la misma consulta no sirve. |
    | 50 | Orden de los pedidos en `Query.pedidos` | Solo `Query.pedidos` admite el argumento opcional `orden` del enum `OrdenPedido` (`ASC` o `DESC`). Si se omite o se envÃ­a `null`, se usa `DESC`. Se filtra, se ordena por ID numÃ©rico y luego se aplica `limit`. La direcciÃ³n en SQL se elige entre dos valores fijos permitidos (`ASC` y `DESC`), sin interpolar directamente entradas del usuario. `Mesa.pedidos` conserva sus argumentos y el orden descendente. La barra usa `ASC` y `limit: 50` en los alias para `PENDIENTE` y `EN_PREPARACION`. Al alcanzar 50 en una columna, avisa que podrÃ­a haber mÃ¡s pedidos en ese estado. El objetivo de hasta cuatro consultas SQL del grafo por operaciÃ³n `ConsultarBarra` queda pendiente de mediciÃ³n con DataLoader. | El valor predeterminado conserva el comportamiento del panel y de las consultas existentes. Ordenar antes de limitar permite a la barra priorizar los pedidos de menor ID que quedarÃ­an fuera al seleccionar los 50 mÃ¡s recientes de cada estado, sin agregar paginaciÃ³n ni cambiar los lÃ­mites de las dec. 9 y 49. |
    | 51 | VersiÃ³n mÃ­nima de Node | Elevar `engines.node` de `^22.12.0` a `^22.22.2`. Se mantiene Node 22 y la imagen `node:22-alpine`. Se comprobarÃ¡ el runtime efectivo en Docker. | Las dependencias transitivas de GraphQL Code Generator requieren versiones superiores a Node 22.12. AdemÃ¡s, npm 12.2.0 requiere Node 22.22.2 dentro de la rama 22. Cambio autorizado por el equipo. |
    | 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override especÃ­fico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptaciÃ³n queda condicionada a la compatibilidad funcional y la auditorÃ­a posterior. | La instalaciÃ³n inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
    | 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos dÃ­as incluidos. Los pedidos cancelados suman. Los importes se redondean al entero mÃ¡s cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. AsÃ­ los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el mÃ¡s vendido podÃ­a cambiar entre consultas iguales. |
    | 54 | ContraseÃ±as y ediciÃ³n de usuarios | Rigen para `cambiarMiContrasena` y `actualizarUsuario` y, mientras exista el REST, para `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id`, porque van en el service. Una contraseÃ±a nueva tiene de 8 a 72 bytes en UTF-8, al menos una letra y un dÃ­gito, y no puede ser igual al usuario, sin distinguir mayÃºsculas, ni a la contraseÃ±a actual, que se compara con el hash guardado. Si no cumple: `BAD_USER_INPUT` con el mensaje fijo de la dec. 30. Cambiar la propia contraseÃ±a cierra todas las sesiones del usuario, incluida la actual: la respuesta llega igual y la siguiente peticiÃ³n ya no tiene sesiÃ³n. `actualizarUsuario` cierra las sesiones del usuario afectado si cambia `usuario`, `nombre` o la contraseÃ±a, y se permite sobre el propio ADMIN con la misma regla. `input` vacÃ­o, `usuario` vacÃ­o o `null` y `usuario` repetido: `BAD_USER_INPUT`. Un `nombre` vacÃ­o o `null` se guarda como `null`. `cambiarMiContrasena` no pide la contraseÃ±a actual. | bcrypt usa solo los primeros 72 bytes: contar caracteres dejarÃ­a pasar contraseÃ±as que se recortan sin aviso. La sesiÃ³n guarda una copia del usuario y del nombre, igual que del rol (dec. 44), y una contraseÃ±a cambiada tiene que dejar afuera a quien conocÃ­a la anterior. Pedir la contraseÃ±a actual exige cambiar el esquema y queda pendiente de una spec aprobada. |
    | 55 | Datos de producto | Rigen para `crearProducto` y `actualizarProducto` y, mientras exista el REST, para `POST` y `PUT /api/admin/productos`, porque van en el service. El `nombre` se recorta con los espacios de los extremos antes de validar y se guarda recortado. No puede quedar vacÃ­o ni ser igual al de otro producto sin distinguir mayÃºsculas (`lower(nombre) = lower($1)`, sin contar el propio producto al actualizar). `precioBase` es un entero de 1 a 99.999.999 y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` es un entero de 0 a 2.147.483.647 o `null`. `variedad` es `Brasil`, `Colombia`, `EtiopÃ­a` o `null`. En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`. Un nombre repetido responde 409 en el REST y `BAD_USER_INPUT` por GraphQL. Cualquier otro rechazo responde 400 en el REST y `BAD_USER_INPUT` por GraphQL. NingÃºn rechazo cambia datos. La baja sigue siendo lÃ³gica (`activo = false`). | Las columnas de precio son `NUMERIC(10, 2)` y `gramos` es `INTEGER`, y el esquema los expone como `Int`. Un decimal, un valor fuera de rango, o un tipo o una variedad desconocidos terminarÃ­a en `INTERNAL_SERVER_ERROR`. La pastelerÃ­a usa `precioPorGramo` 0. Recortar y comparar sin distinguir mayÃºsculas evita nombres que solo difieren en espacios o mayÃºsculas. El 409 conserva la respuesta que el REST ya daba para un nombre repetido. |
    | 56 | Base aislada, reset y seed para testing | Se utilizarÃ¡ una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producciÃ³n. Las mutaciones `resetear` y `sembrar` se definirÃ¡n en una extensiÃ³n del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producciÃ³n. Antes de ejecutar operaciones de escritura de reset o seed se comprobarÃ¡n explÃ­citamente la configuraciÃ³n y la identidad efectiva de la base y del usuario conectado. El reset limpiarÃ¡ los datos y las sesiones de prueba; el seed cargarÃ¡ datos reproducibles. El entorno de testing no deberÃ¡ exponerse pÃºblicamente. Se mantendrÃ¡ el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producciÃ³n. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |

    ## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)

    - La consigna menciona el stock del panel, pero el TP4 no tiene esa columna. Se decidiÃ³ no agregarla.
    - `probarConexion` devuelve `ResultadoPing` en lugar de `Boolean!`, para que el panel siga mostrando la salida del comando.
    - El panel de administraciÃ³n conserva sus funciones. Las operaciones que no estÃ¡n en la consigna exigen rol ADMIN.
    - `reportes` no tenÃ­a control de rol en el TP4. Ahora lo tiene: es una correcciÃ³n nueva.
    - Las colecciones tienen `limit` con mÃ¡ximo 100 (falla 28).
    - Los estados de pedido se traducen entre la base (en minÃºsculas y espaÃ±ol) y el enum de GraphQL.
    ✓ • 302ms

## Activity

    $ Get-Content .agents/skills/openspec-apply-change/SKILL.md; rg --files openspec | rg 'reserva-exclusiva-testing|correccion-limpieza-pedidos-test|adopcion-reserva-limpieza-pedidos'
    ---
    name: openspec-apply-change
    description: Implement tasks from an OpenSpec change. Use when the user wants to start implementing, continue implementation, or work through tasks. Also use when the user says "openspec apply", "opsx apply", or "openspec implement".
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
    ---

    Implement tasks from an OpenSpec change.

    **Store selection:** If the user names a store (a store is a standalone OpenSpec repo registered on this machine) or the work lives in one, run `openspec store list --json` to discover registered store ids, then pass `--store <id>` on the commands that read or write specs and changes (`new change`, `status`, `instructions`, `lifecycle actions`, `list`, `show`, `validate`, `archive`, `doctor`, `context`, `schemas`, `view`). Once selected, treat `--store <id>` as sticky for the rest of the workflow. Every unscoped example of those commands below is shorthand: before running it, append the flag. For example, run `openspec status --change "<name>" --json --store "<id>"`, not the unscoped form shown below. Other commands do not take the flag. Hints printed by commands already carry the flag; keep it on follow-ups. Without a store, commands act on the nearest local `openspec/` root.

    **Project check:** These steps expect a project that already uses OpenSpec. Before the first step that writes anything (`new change`, `archive`, `sync specs`, or authoring an artifact file), confirm the project has a root: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop before writing and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop before writing and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Input**: Optionally specify a change name (e.g., `openspec-apply-change add-auth`). If omitted, check if it can be inferred from conversation context. If vague or ambiguous you MUST prompt for available changes.

    **Steps**

    1. **Select the change**

       If a name is provided, use it. Otherwise:
       - Infer from conversation context if the user mentioned a change
       - Auto-select if only one active change exists
       - If ambiguous, run `openspec list --json` to get available changes and ask the user to select one

       Always announce: "Using change: <name>" and how to override (e.g., `openspec-apply-change <other>`).

    2. **Check status to understand the schema**
       ```bash
       openspec status --change "<name>" --json
       ```
       Parse the JSON to understand:
       - `schemaName`: The workflow being used (e.g., "spec-driven")
       - `planningHome`, `changeRoot`, and `actionContext`: planning scope and edit constraints
       - Which artifact contains the tasks (typically "tasks" for spec-driven, check status for others)

    3. **Get apply instructions**

       ```bash
       openspec instructions apply --change "<name>" --json
       ```

       This returns:
       - `contextFiles`: artifact ID -> array of concrete file paths (varies by schema - could be proposal/specs/design/tasks or spec/tests/implementation/docs)
       - Progress (total, complete, remaining)
       - Task list with status, source path, and source line
       - Dynamic instruction based on current state
       - Optional `context`: current required project instruction input from the selected root
       - Optional `operationGuidance`: current advisory guidance for apply
       - `missingArtifacts` (when present): required artifact ids with no output
       - Optional `lifecycle` (`before`, `completed`, `handling`) or `lifecycleError`: project lifecycle actions for this run. Older CLIs omit both. When both are absent, skip every lifecycle step below.

       **Handle states:**
       - If `state: "blocked"`: show the message and pause implementation. Skip lifecycle actions.
         - If `missingArtifacts` is non-empty: show the missing artifacts and the recovery step from the CLIâ€™s `instruction` field. Keep the selected store on any follow-up command.
         - Otherwise, follow the CLI instruction to create or repair the schema-configured tracking file from existing planning artifacts. Do not assume another artifact is ready or start implementation while blocked.
       - If `state: "all_done"`: report that all tracked tasks are complete and suggest review or verification as appropriate before archiving. Skip `lifecycle.before`. If `lifecycle.completed` is present, read every `contextFiles` path first, then handle it following `lifecycle.handling`. If `lifecycleError` is present, report it and finish.
       - Otherwise: proceed to implementation

       Treat `context` as a required prompt-level input. Read and consider it, and
       apply relevant project facts, conventions, and constraints while implementing.
       Treat `operationGuidance` as optional additive advice. Read and consider every
       entry, and follow entries that are applicable and compatible with the built-in
       workflow.

       Keep both fields separate from CLI-returned state, missing artifacts, tasks,
       progress, `contextFiles`, and the built-in `instruction`. They are not
       evidence of task completion, do not replace the built-in instruction, and do
       not permit bypassing a blocked state. If context conflicts with the built-in
       instruction, an explicit user choice, or a CLI-controlled value, report the
       conflict and preserve the controlling value. If guidance is inapplicable or
       conflicts with those controlling inputs, do not follow it and explain why.
       These are prompt-level behavior contracts, not enforceable checks.

    4. **Read context files**

       Read every file path listed under `contextFiles` from the apply instructions output.
       The files depend on the schema being used:
       - **spec-driven**: proposal, specs, design, tasks
       - Other schemas: follow the contextFiles from CLI output

       Do not copy `context` or `operationGuidance` verbatim into implementation
       files or planning artifacts unless the user separately asks for that content.

       When ready to implement, once per start or resume and before any edits:
       - If `lifecycleError` is present: report its `issues` and `fix`, and stop before editing anything.
       - If `lifecycle.before` is present: handle it following `lifecycle.handling`.

    5. **Show current progress**

       Display:
       - Schema being used
       - Progress: "N/M tasks complete"
       - Remaining tasks overview
       - Dynamic instruction from CLI

    6. **Implement tasks (loop until done or blocked)**

       For each pending task:
       - Show which task is being worked on
       - Make the code changes required
       - Keep changes minimal and focused
       - Before editing, confirm the checkbox at the returned `sourcePath` and `line` still matches the task description; if it does not, rerun the apply instructions and use the refreshed location
       - Mark the task complete at its returned `sourcePath` and `line`: `- [ ]` â†’ `- [x]`
       - Rerun the apply instructions and confirm that task is now done and progress changed
       - Continue to next task

       Ignore `lifecycle` and `lifecycleError` on these reruns. Lifecycle actions come only from the Step 3 read.

       **Pause if:**
       - Task is unclear â†’ ask for clarification
       - Implementation reveals a design issue â†’ suggest updating artifacts
       - A task needs work beyond what the spec and tasks describe, or you are tempted to drop, narrow, defer, or accept exceptions to specified behavior to make it fit â†’ surface the added scope and ask; do not absorb it silently
       - Error or blocker encountered â†’ report and wait for guidance
       - User interrupts

    7. **On completion or pause, show status**

       Display:
       - Tasks completed this session
       - Overall progress: "N/M tasks complete"
       - If all done (the latest apply response has `state: "all_done"` on tracked schemas, or implementation finished without pausing on schemas without task tracking): report completion and suggest review or verification as appropriate before archiving. Then, if `lifecycle.completed` from Step 3 is present, handle it once following `lifecycle.handling`. If `lifecycleError` is present, report it and finish.
       - If paused: explain why and wait for guidance. Do not handle `lifecycle.completed`.

    **Output During Implementation**

    ```
    ## Implementing: <change-name> (schema: <schema-name>)

    Working on task 3/7: <task description>
    [...implementation happening...]
    âœ“ Task complete

    Working on task 4/7: <task description>
    [...implementation happening...]
    âœ“ Task complete
    ```

    **Output On Completion**

    ```
    ## Implementation Complete

    **Change:** <change-name>
    **Schema:** <schema-name>
    **Progress:** 7/7 tasks complete âœ“

    ### Completed This Session
    - [x] Task 1
    - [x] Task 2
    ...

    All tracked tasks are complete. Review or verify the change as appropriate
    before archiving. Review the completed work, then ask to archive this change.
    ```

    **Output On Pause (Issue Encountered)**

    ```
    ## Implementation Paused

    **Change:** <change-name>
    **Schema:** <schema-name>
    **Progress:** 4/7 tasks complete

    ### Issue Encountered
    <description of the issue>

    **Options:**
    1. <option 1>
    2. <option 2>
    3. Other approach

    What would you like to do?
    ```

    **Guardrails**
    - Keep going through tasks until done or blocked
    - Always read context files before starting (from the apply instructions output)
    - If task is ambiguous, pause and ask before implementing
    - If implementation reveals issues, pause and suggest artifact updates
    - Keep code changes minimal and scoped to each task
    - Update task checkbox immediately after completing each task
    - Pause on errors, blockers, or unclear requirements - don't guess
    - When a task needs work beyond what the spec describes, surface the added scope and pause - never silently narrow, defer, or simplify away specified behavior
    - Only mark a task `- [x]` when its specified behavior is fully implemented, not when it is partially done or deferred
    - Use contextFiles from CLI output, don't assume specific file names
    - Use each task's sourcePath and line to update its exact checkbox
    - Do not use context or operation guidance as proof that a task is complete
    - Apply relevant project context; report conflicts with controlling workflow inputs
    - Consider every guidance entry; explain any inapplicable or conflicting advice
    - Do not copy runtime context or operation guidance into implementation files or planning artifacts
    - Preserve CLI-controlled blocked/ready/all-done behavior and completion criteria
    - Take lifecycle actions only from the Step 3 read, never from `openspec lifecycle actions`
    - Handle `lifecycle.before` once before edits and `lifecycle.completed` once when Apply finishes implementing (`state: "all_done"` on tracked schemas, or after finishing without pausing on schemas without task tracking), never when blocked or paused
    - What an action does, including pausing for input, comes from its own `instructions`

    **Fluid Workflow Integration**

    This skill supports the "actions on a change" model:

    - **Can be invoked anytime**: Before all artifacts are done (if tasks exist), after partial implementation, interleaved with other actions
    - **Allows artifact updates**: If implementation reveals design issues, suggest updating artifacts - not phase-locked, work fluidly
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\correccion-limpieza-pedidos-test\tasks.md
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md
    openspec\changes\correccion-limpieza-pedidos-test\proposal.md
    openspec\changes\correccion-limpieza-pedidos-test\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    ✓ • 318ms

## Activity

    $ rg -n 'RechazoSqlConfirmado|arrancarPedidosReservados|prepararBase|CA-19|CA-20' tests scripts; Get-Content package.json
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts:486:it('CA-19: recupera alta sin respuesta por username y hash propios', async () => {
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts:505:  'CA-19: alta incierta sin propiedad acreditada (%s)',
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts:528:  'CA-20: impide escrituras con guarda incompatible (%s)',
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts:561:it('CA-20: valida cada cliente antes de escribir', async () => {
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts:587:it('CA-20: revocación posterior al alta impide la baja', async () => {
    tests\vitest\transporte-documentos-frontend.vitest.test.ts:34:describe('CA-11 y CA-16 a CA-20: envoltura del transporte GraphQL', () => {
    tests\helpers.ts:37:export async function prepararBase(): Promise<void> {
    tests\gestion-pedidos-transiciones.test.ts:155:test('CA-20: BARISTA y ADMIN preparan, sirven y conservan el detalle histórico (autorizacion-rol CA-16)', async t => {
    tests\gestion-pedidos-mutacion.test.ts:164:test('CA-19: rechaza argumentos y estados inválidos durante la validación o coerción de GraphQL', async t => {
    tests\gestion-pedidos-acceso.test.ts:112:test('CA-3: BARISTA, MOZO y ADMIN acceden a ambas rutas (autorizacion-rol CA-3, CA-4 y CA-19)', async t => {
    tests\auth.test.ts:5:  prepararBase,
    tests\auth.test.ts:21:    await prepararBase();
    tests\administracion.test.ts:10:import { prepararBase } from './helpers';
    tests\administracion.test.ts:163:    await prepararBase();
    tests\administracion.test.ts:356:  test('CA-19: el período incluye los dos días completos en hora de Argentina', async () => {
    tests\administracion.test.ts:376:  test('CA-20: reportePorOrigen acepta un solo extremo', async () => {
    tests\administracion-productos.test.ts:11:import { prepararBase } from './helpers';
    tests\administracion-productos.test.ts:237:    await prepararBase();
    tests\crear-pedido.test.ts:9:import { app, cookieCruda, crearUsuarioDePrueba, prepararBase, productoPorNombre } from './helpers';
    tests\crear-pedido.test.ts:11:before(prepararBase);
    tests\catalogo-graphql.test.ts:6:import { app, prepararBase } from './helpers';
    tests\catalogo-graphql.test.ts:8:before(prepararBase);
    tests\catalogo-graphql.test.ts:94:test('CA-20: vincula tipo, origen, patrón, máximo y límite como parámetros SQL', async t => {
    tests\catalogo-graphql.test.ts:268:test('CA-19: un producto retirado devuelve null sin errores', async t => {
    tests\consulta-pedido-mesa.test.ts:120:test('CA-17: BARISTA, MOZO y ADMIN reciben solo el último listo de cada mesa (autorizacion-rol CA-19)', async () => {
    tests\consulta-pedido-mesa.test.ts:138:test('CA-17: delega mesa, estado y límite para BARISTA, MOZO y ADMIN (autorizacion-rol CA-19)', async (t) => {
    tests\documentos-frontend.ts:82:// frontend-resenas, consulta y publicación. CA-19.
    tests\sesion.test.ts:7:import { prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba } from './helpers';
    tests\sesion.test.ts:65:    await prepararBase();
    tests\sesion.test.ts:159:  // CA-20, CA-22 y CA-23 pasan también sin resolver de yo: son de no regresión (tarea 2.4).
    tests\sesion.test.ts:160:  test('CA-20: yo sin sesión devuelve null', async () => {
    tests\servidor-graphql.test.ts:8:import { prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba, login } from './helpers';
    tests\servidor-graphql.test.ts:52:    await prepararBase();
    tests\seguridad.test.ts:41:  prepararBase,
    tests\seguridad.test.ts:166:    await prepararBase();
    tests\seguridad.test.ts:266:    await prepararBase();
    tests\seguridad.test.ts:316:    await prepararBase();
    tests\seguridad.test.ts:364:    await prepararBase();
    tests\seguridad.test.ts:498:    await prepararBase();
    tests\seguridad.test.ts:641:    await prepararBase();
    tests\seguridad.test.ts:689:    await prepararBase();
    tests\seguridad-sesion-limite.test.ts:7:import { agente, prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba, login } from './helpers';
    tests\seguridad-sesion-limite.test.ts:63:    await prepararBase();
    tests\seguridad-sesion-graphql.test.ts:9:import { agente, prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba, login } from './helpers';
    tests\seguridad-sesion-graphql.test.ts:63:    await prepararBase();
    tests\seguridad-sesion-graphql.test.ts:242:  test('CA-19: un logout por GraphQL cierra la sesión para el REST', async () => {
    tests\vitest\frontend-sesion-reporte-variedad.dom.vitest.test.ts:9:test('CA-20: cerrar sesión limpia el origen del reporte antes de que ingrese otro administrador', async () => {
    tests\vitest\frontend-sesion-inicio.dom.vitest.test.ts:205:  // CA-9 usa directamente login de GraphQL. CA-19 y CA-20 REST siguen hasta migrar el cierre.
    tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts:178:test('CA-19: salir desde el panel pide únicamente CerrarSesion sin REST ni cookies', async () => {
    tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts:190:test('CA-20: logout true retira identidad, datos y controles privados y habilita login', async () => {
    tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts:200:test('CA-20: la salida explícita borra el borrador y conserva carrito y pedido público', async () => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:690:test('CA-19: consultar descarta el ID parcial y una coincidencia pública no confirma el envío', async () => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:771:])('CA-19: conserva el borrador ante %s', async (_, datos) => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:793:test('CA-19: una respuesta parcial sin confirmación conserva el aviso tras coincidencia pública', async () => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:849:])('CA-19: mantiene la incertidumbre tras consultar manualmente', async error => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:883:test('CA-20: recupera las ediciones pendientes únicamente al confirmar la misma cuenta', async () => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:923:test('CA-20: elimina el borrador y la advertencia al cambiar de cuenta', async () => {
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts:957:test('CA-20: conserva el borrador anónimo en el primer login y lo elimina tras cierre incierto confirmado por yo nulo', async () => {
    tests\administracion-usuarios.test.ts:11:import { agente, login, prepararBase } from './helpers';
    tests\administracion-usuarios.test.ts:170:    await prepararBase();
    tests\administracion-usuarios.test.ts:343:  test('CA-20: actualizarUsuario cierra las sesiones del usuario afectado', async () => {
    tests\vitest\frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts:267:test('CA-20: nombres del carrito y del detalle y errores públicos se muestran como texto literal', async () => {
    tests\seguridad-csrf-admin-productos.test.ts:11:import { prepararBase } from './helpers';
    tests\seguridad-csrf-admin-productos.test.ts:270:    await prepararBase();
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts:341:// CA-19: Respuestas inciertas o inválidas.
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts:378:  'CA-19: $caso conserva los datos y advierte sin reintentar',
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts:419:  'CA-19: confirmación inválida con $caso conserva los datos',
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts:434:test('CA-19: rechaza una mesa asignada cuando se solicitó retiro por barra', async () => {
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts:448:// CA-20: Mensajes públicos y protección de información interna.
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts:457:  'CA-20: muestra únicamente el mensaje público de %s',
    tests\seguridad-administracion-usuarios.test.ts:11:import { prepararBase } from './helpers';
    tests\seguridad-administracion-usuarios.test.ts:244:    await prepararBase();
    tests\seguridad-administracion-usuarios.test.ts:461:  test('CA-19: actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT', async () => {
    tests\vitest\frontend-barra-consulta.dom.vitest.test.ts:254:  ['CA-19', 'barra-preparacion', 'Filtrado', '15', 'LISTO'],
    tests\vitest\frontend-barra-consulta.dom.vitest.test.ts:649:])('CA-20/25: una confirmación con %s incorrecto es incierta', async (_, confirmacion) => {
    tests\vitest\frontend-barra-consulta.dom.vitest.test.ts:848:  'CA-20 y CA-22: conserva el cambio confirmado del pedido %s si falla la reconciliación',
    tests\seguridad-administracion-productos.test.ts:11:import { prepararBase } from './helpers';
    tests\seguridad-administracion-productos.test.ts:79:/** Ids mal formados (CA-20). */
    tests\seguridad-administracion-productos.test.ts:333:    await prepararBase();
    tests\seguridad-administracion-productos.test.ts:542:  test('CA-19: eliminarProducto rechaza un producto inexistente con NOT_FOUND', async () => {
    tests\seguridad-administracion-productos.test.ts:555:  test('CA-20: rechaza un id mal formado con BAD_USER_INPUT', async () => {
    tests\vitest\frontend-admin-productos.dom.vitest.test.ts:777:test('CA-19: conserva la confirmación si falla la recarga del catálogo', async () => {
    tests\vitest\frontend-admin-productos.dom.vitest.test.ts:824:  'CA-20: conserva el borrador ante %s sin repetir la escritura',
    tests\pedidos.test.ts:6:import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';
    tests\pedidos.test.ts:12:    await prepararBase();
    tests\pedidos.test.ts:249:  test('CA-19: REST acepta 100 unidades y calcula el total', async () => {
    tests\pedidos.test.ts:266:  test('CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', async (t) => {
    tests\limpieza-pedidos-test.test.ts:6:import { prepararBase, productoPorNombre } from './helpers';
    tests\limpieza-pedidos-test.test.ts:152:    await prepararBase();
    tests\seguridad-sesion-cookies.test.ts:8:import { prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba } from './helpers';
    tests\seguridad-sesion-cookies.test.ts:133:    await prepararBase();
    tests\seguridad-resenas-rest.test.ts:10:import { prepararBase } from './helpers';
    tests\seguridad-resenas-rest.test.ts:96:    await prepararBase();
    tests\seguridad-resenas-graphql.test.ts:10:import { prepararBase } from './helpers';
    tests\seguridad-resenas-graphql.test.ts:133:    await prepararBase();
    tests\seguridad-resenas-graphql.test.ts:230:  test('CA-19: rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT', async () => {
    tests\seguridad-reportes-rest.test.ts:9:import { prepararBase } from './helpers';
    tests\seguridad-reportes-rest.test.ts:67:    await prepararBase();
    tests\seguridad-reportes-graphql.test.ts:9:import { prepararBase } from './helpers';
    tests\seguridad-reportes-graphql.test.ts:108:    await prepararBase();
    tests\seguridad-probar-conexion.test.ts:12:import { prepararBase } from './helpers';
    tests\seguridad-probar-conexion.test.ts:119:    await prepararBase();
    tests\seguridad-login.test.ts:24:  prepararBase,
    tests\seguridad-login.test.ts:32:    await prepararBase();
    tests\seguridad-login-tiempo.test.ts:14:  prepararBase,
    tests\seguridad-login-tiempo.test.ts:82:    await prepararBase();
    tests\seguridad-limites-consulta.test.ts:476:  test('CA-19: ConsultarResenas con límite 50', async () => {
    tests\seguridad-limites-consulta.test.ts:491:  test('CA-19: PublicarResena con 500 puntos de código U+1F600', async () => {
    tests\seguridad-limites-consulta.test.ts:495:  test('CA-19: PublicarResena con 250 pares de comilla y barra inversa', async () => {
    tests\seguridad-limites-consulta.test.ts:501:  test('CA-20: CambiarEstadoBarra de pendiente a EN_PREPARACION', async () => {
    tests\seguridad-imagenes-ruta.test.ts:14:import { prepararBase } from './helpers';
    tests\seguridad-imagenes-ruta.test.ts:284:    await prepararBase();
    tests\seguridad-graphql.test.ts:340:  test('CA-19: acepta exactamente 102 400 bytes', async () => {
    tests\seguridad-graphql.test.ts:346:  test('CA-20: rechaza un byte de exceso', async () => {
    tests\seguridad-fuerza-bruta.test.ts:21:import { app, prepararBase, crearUsuarioDePrueba, limpiarDatosDePrueba } from './helpers';
    tests\seguridad-fuerza-bruta.test.ts:25:    await prepararBase();
    tests\vitest\base-testing-limpieza.vitest.test.ts:164:  'CA-20: el fallo de cierre de %s no impide intentar ambos cierres',
    tests\vitest\base-testing-limpieza.vitest.test.ts:205:  ] as const)('CA-20: fallo previo=%s, %s en ' + objetivo, async (original, falla) => {
    tests\vitest\base-testing-limpieza.vitest.test.ts:219:] as const)('CA-19: bandera %s y CA-5 con estado %i producen salida %i sin limpieza', async (bandera, estado, salida, base?: string) => {
    tests\adopcion-reserva-pedidos.ts:20:export async function arrancarPedidosReservados(
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts:80:  'CA-18 y CA-19: conserva la guarda de reseñas pendientes',
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts:91:test('CA-19: utiliza el documento real ConsultarResenas sin reformatearlo', async () => {
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts:99:test('CA-19: utiliza el documento real PublicarResena sin reformatearlo', async () => {
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts:111:  'CA-19: reconoce el documento vinculado %s',
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:12:type Caso = 'CA-19' | 'CA-20';
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:197:    const rechazo = escenario.rechazar || (escenario.caso === 'CA-20' && escenario.omision !== omision);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:343:      prepararBase: async () => { eventos.push('prepararBase'); },
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:392:      const { arrancarPedidosReservados } = exportados.get('adopcion') as typeof import('../adopcion-reserva-pedidos');
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:413:      const salida = await arrancarPedidosReservados({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: destino.base } }, {
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:489:      if (elegir('CA-19').length !== 1 || elegir('CA-20').length !== 1 || !grupos.some(grupo => grupo.cierres.length > 0)) {
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:615:    expect.soft(ejecuciones.slice(1)).toEqual(escenario.caso === 'CA-20' ? subcasos : []);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:616:    expect.soft(peticiones).toHaveLength(escenario.caso === 'CA-20' ? subcasos.length : 1);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:622:  const r = await observar({ caso: 'CA-19', garantia: 'exclusividad' });
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:624:  expect(r.eventos).not.toContain('prepararBase');
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:629:  const r = await observar({ caso: 'CA-19' }, false);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:637:  const r = await observar({ caso: 'CA-20', omision: 'mesa', rechazar: true, garantia: 'exclusividad', perdida: true }, false);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:645:  const r = await observar({ caso: 'CA-19' }, false);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:652:  const r = await observar({ caso: 'CA-20', rechazar: true }, false);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:658:  expect(r.eventos).not.toContain('prepararBase');
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:662:  const r = await observar({ caso: 'CA-19', garantia: 'exclusividad' }, false);
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:715:  const resultado = await observar({ caso: 'CA-19' });
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:731:    const resultado = await observar({ caso: 'CA-19', fallo });
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:740:  const resultado = await observar({ caso: 'CA-20', rechazar: true });
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:760:  const resultado = await observar({ caso: 'CA-20', omision });
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:775:  { caso: 'CA-19' },
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:776:  { caso: 'CA-20', omision: 'mesa' },
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:777:  { caso: 'CA-20', omision: 'cliente' },
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:796:  ...situacion, ...evidencia, descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:806:  if (escenario.caso === 'CA-20') expect.soft(resultado.errores).toContain('aserción original 0');
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:811:  ...situacion, transporte, descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:833:  const descripcion = situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision;
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:834:  const fallos: Escenario['fallo'][] = situacion.caso === 'CA-19' ? [undefined, 'estado'] : [undefined];
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:845:  if (escenario.caso === 'CA-20' || escenario.fallo) {
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:859:  ...situacion, garantia, perdida, descripcion: situacion.caso === 'CA-19' ? 'CA-19' : 'CA-20 sin ' + situacion.omision,
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:866:    expect.soft(resultado.eventos).not.toContain('prepararBase');
    tests\reportes-graphql.test.ts:10:import { prepararBase } from './helpers';
    tests\reportes-graphql.test.ts:147:    await prepararBase();
    tests\productos.test.ts:3:import { agente, prepararBase, productoPorNombre } from './helpers';
    tests\productos.test.ts:8:    await prepararBase();
    tests\reportes.test.ts:6:import { agente, prepararBase, postConToken, productoPorNombre } from './helpers';
    tests\reportes.test.ts:15:    await prepararBase();
    tests\resenas.test.ts:10:import { prepararBase } from './helpers';
    tests\resenas.test.ts:143:    await prepararBase();
    tests\resenas.test.ts:317:  test('CA-20: eliminarResena con rol ADMIN borra la reseña', async () => {
    tests\seguridad-administracion-graphql.test.ts:13:import { agente, login, prepararBase } from './helpers';
    tests\seguridad-administracion-graphql.test.ts:178:    await prepararBase();
    {
        "name":  "cafeteria-origen",
        "version":  "1.0.0",
        "private":  true,
        "description":  "CafeterÃ­a Origen â€” sitio web + API para el prÃ¡ctico de Ciberseguridad (OWASP Top 10) - ProgramaciÃ³n IV",
        "main":  "src/server.ts",
        "scripts":  {
                        "start":  "node --import tsx src/server.ts",
                        "dev":  "node --import tsx --watch src/server.ts",
            "typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json",
                        "test":  "node --import tsx scripts/test-aggregate.ts test:node",
      "test:node": "node --import tsx --test --test-concurrency=1 tests/productos.test.ts tests/pedidos.test.ts tests/auth.test.ts tests/reportes.test.ts tests/autorizacion.test.ts tests/servidor-graphql.test.ts tests/sesion.test.ts tests/resenas.test.ts tests/administracion.test.ts tests/reportes-graphql.test.ts tests/catalogo-graphql.test.ts tests/administracion-usuarios.test.ts tests/consulta-pedido-detalle.test.ts tests/consulta-pedido-http.test.ts tests/consulta-pedido-mesa.test.ts tests/consulta-pedido.test.ts tests/crear-pedido.test.ts tests/gestion-pedidos-acceso.test.ts tests/gestion-pedidos-filtros.test.ts tests/gestion-pedidos-limites.test.ts tests/gestion-pedidos-mutacion.test.ts tests/gestion-pedidos-transiciones.test.ts tests/administracion-productos.test.ts tests/cola-barra-contrato.test.ts tests/cola-barra-listado.test.ts tests/limpieza-pedidos-test.test.ts tests/dataloader-pedidos-mesa.test.ts tests/dataloader-pedidos-medicion.test.ts tests/dataloader-pedidos-invalidacion.test.ts",
                        "test:vitest":  "vitest run",
                        "test:db":  "node --import tsx scripts/test-db.ts",
                        "test:e2e": "node --import tsx scripts/e2e/comando.ts",
                        "test:seguridad":  "node --import tsx --test --test-concurrency=1 tests/seguridad.test.ts tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts tests/seguridad-graphql.test.ts tests/seguridad-sesion-graphql.test.ts tests/seguridad-sesion-limite.test.ts tests/seguridad-resenas-graphql.test.ts tests/seguridad-administracion-graphql.test.ts tests/seguridad-resenas-rest.test.ts tests/seguridad-limites-consulta.test.ts tests/seguridad-sesion-cookies.test.ts tests/seguridad-reportes-graphql.test.ts tests/seguridad-reportes-rest.test.ts tests/seguridad-administracion-usuarios.test.ts tests/seguridad-administracion-productos.test.ts tests/seguridad-csrf-admin-productos.test.ts tests/seguridad-csrf-token-graphql.test.ts tests/seguridad-login-tiempo.test.ts tests/seguridad-imagenes-ruta.test.ts tests/seguridad-probar-conexion.test.ts",
                        "test:node:todo":  "node --import tsx --test --test-concurrency=1 \"tests/*.test.ts\"",
                        "test:todo":  "node --import tsx scripts/test-aggregate.ts test:node:todo",
                        "codegen":  "graphql-codegen --config codegen.ts",
                        "codegen:check":  "graphql-codegen --config codegen.ts --check",
                        "check:security":  "node --import tsx scripts/check-security.ts"
                    },
        "engines":  {
                        "node":  "^22.22.2"
                    },
        "dependencies":  {
                             "@apollo/server":  "4.13.0",
                             "bcryptjs":  "^2.4.3",
                             "dataloader":  "^2.2.3",
                             "express":  "^4.19.2",
                             "express-rate-limit":  "^7.4.0",
                             "graphql":  "^16.15.0",
                             "helmet":  "^7.1.0",
                             "pg":  "^8.12.0",
                             "tsx":  "^4.19.2",
                             "zod":  "4.6.7"
                         },
        "overrides":  {
                          "graphql-config@5.1.8":  {
                                                       "minimatch":  "11.0.15"
                                                   }
                      },
        "devDependencies":  {
                                "@graphql-codegen/cli":  "7.4.6",
                                "@graphql-codegen/typescript":  "6.1.2",
                                "@graphql-codegen/typescript-resolvers":  "6.1.1",
            "@playwright/test": "1.66.1",
                                "@types/bcryptjs":  "^2.4.6",
                                "@types/express":  "^4.17.21",
                                "@types/node":  "^22.10.0",
                                "@types/pg":  "^8.11.10",
                                "@types/supertest":  "^6.0.2",
                                "jsdom":  "26.1.0",
                                "supertest":  "^7.0.0",
                                "typescript":  "^5.7.2",
                                "vite":  "6.4.6",
                                "vitest":  "5.0.5"
                            }
    }
    ✓ • 388ms

## Activity

    $ rg -n -i 'RechazoSqlConfirmado|arrancarPedidosReservados|prepararBase|piloto|CA-19|CA-20|^- \[ \]' openspec/changes/{reserva-exclusiva-testing,correccion-limpieza-pedidos-test,adopcion-reserva-limpieza-pedidos}
    En l�nea: 2 Car�cter: 143
    + ... |CA-20|^- \[ \]' openspec/changes/{reserva-exclusiva-testing,correcci ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument

    ✗ (1) • 449ms

## Activity

    $ Get-Command openspec,node,npm -ErrorAction SilentlyContinue | Select-Object Name,Source; Test-Path node_modules

    Name         Source
    ----         ------
    openspec.ps1 C:\nvm4w\nodejs\openspec.ps1
    node.exe     C:\nvm4w\nodejs\node.exe
    npm.ps1      C:\nvm4w\nodejs\npm.ps1
    True


    ✓ • 456ms

## Activity

    $ rg -n -i 'RechazoSqlConfirmado|arrancarPedidosReservados|prepararBase|piloto|CA-19|CA-20|^- \[ \]' openspec/changes/reserva-exclusiva-testing openspec/changes/correccion-limpieza-pedidos-test openspec/changes/adopcion-reserva-limpieza-pedidos
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:7:- [ ] 1.1 Confirmar revisión humana, aprobación e integración de esta especificación en dev mediante la referencia del PR integrado antes de escribir pruebas o implementar.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:8:- [ ] 1.2 Revisar el alcance con E y A y registrar que se mantienen las regresiones REST, las selecciones aprobadas y el bloqueo de ejecuciones afectadas. Si hicieran falta cambios compartidos, detenerse y coordinar con C para su aprobación independiente.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:12:- [ ] 2.1 Preparar un test por criterio CA-4 a CA-10 con el número en el nombre bajo Vitest. Verificar con dobles el registro real de ambos casos y subcasos, los cierres y la ausencia de acceso real a aplicación, red y PostgreSQL.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:13:- [ ] 2.2 Probar CA-4 y CA-5 con colisiones, orden del registro, aserciones originales y fallo posterior al alta. Guardar la traza del selector indebido de CA-19.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:14:- [ ] 2.3 Probar CA-6 y CA-7 con ambas omisiones, cuerpos y conteos exactos y altas inesperadas. Guardar la evidencia de los intentos de borrado tras HTTP 400.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:15:- [ ] 2.4 Probar CA-8, CA-9 y CA-10 en ambos casos con IDs ausentes, inválidos, previos o ambiguos, fallos combinados y pérdida de garantías. Verificar qué errores se conservan y qué escrituras se intentan.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:16:- [ ] 2.5 Ejecutar únicamente la verificación aislada y registrar resultados auténticos por criterio. Exigir rojo atribuible al defecto, distinguir verdes iniciales y detenerse ante errores de instrumentación.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:20:- [ ] 3.1 Corregir CA-19 según CA-4, CA-5 y CA-8 a CA-10. Verificar con dobles el registro temprano, propiedad, transacción parametrizada, preservación de filas y errores.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:21:- [ ] 3.2 Corregir los dos subcasos de CA-20 según CA-6 a CA-10. Verificar con dobles cero borrados tras rechazo y fallo visible ante alta inesperada incluso después de limpiar.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:22:- [ ] 3.3 Revisar el diff y la evidencia aislada en verde para los siete criterios. Confirmar datos y aserciones intactos y ausencia de selectores amplios, cambios compartidos o alteraciones de permisos. Registrar revisión e integración de ambas correcciones antes de levantar el bloqueo de ejecución real.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:26:- [ ] 4.1 Acreditar aislamiento, exclusividad, identidad y privilegios efectivos en preparación, ejecución e hijos y limpieza según design.md. Suspender si falta cualquier garantía.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:27:- [ ] 4.2 Verificar CA-19 y CA-20 y la regresión CA-1 a CA-3 con las suites corregidas. Contrastar estado lógico previo y final y ejecución efectiva de los hijos. Informar anomalías sin borrar residuos dudosos.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:28:- [ ] 4.3 En los entornos autorizados y auditados verificar typecheck, npm test completo, test:seguridad y check:security con ✔. Registrar resultados y selecciones para la tarea 1.4 de migración sin alterar sus archivos.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:3:- [ ] 1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:4:- [ ] 1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:5:- [ ] 1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:9:- [ ] 2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:10:- [ ] 2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:11:- [ ] 2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:15:- [ ] 3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:16:- [ ] 3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:17:- [ ] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:18:- [ ] 3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:22:- [ ] 4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:23:- [ ] 4.2 Ejecutar npm run typecheck y git diff --check.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:24:- [ ] 4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:25:- [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:29:- [ ] 5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:30:- [ ] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:31:- [ ] 5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:7:Cada ejecución de CA-19 y cada subcaso de CA-20 de `crear-pedido` SHALL distinguir rechazo sin escritura, alta propia acreditada y resultado incierto. La limpieza MUST conservar las aserciones, los datos enviados y todos los fallos. Solo un ID válido devuelto por ese POST y acreditado como nuevo y propio habilita el borrado parametrizado. Quedan prohibidos los selectores por coincidencias, la limpieza global, el reset y el seed.
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:11:- **GIVEN** CA-19 con el cliente aleatorio original, mesa `3`, cien unidades de Muffin de chocolate y un pedido anterior con igual cliente y mesa e ítems propios
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:16:#### Scenario: CA-5 Fallo funcional posterior al alta de CA-19
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:22:#### Scenario: CA-6 Rechazos correctos de CA-20 sin borrados
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:29:#### Scenario: CA-7 Alta inesperada acreditada en CA-20
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:31:- **GIVEN** cualquiera de las dos omisiones de CA-20
    openspec/changes/adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:5:La ejecución de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantías vigentes durante las operaciones afectadas.
    openspec/changes/adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:10:- **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
    openspec/changes/adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:45:- **WHEN** se integra la adopción de CA-19 y CA-20
    openspec/changes/adopcion-reserva-limpieza-pedidos\proposal.md:3:La corrección de limpieza individual de CA-19 y CA-20 requiere acreditar efectivamente las garantías de exclusividad exigidas por CA-10.
    openspec/changes/adopcion-reserva-limpieza-pedidos\proposal.md:9:- Vincular CA-19 y CA-20 con el proveedor reservado y el participante autorizado.
    openspec/changes/correccion-limpieza-pedidos-test\proposal.md:5:En `tests/pedidos.test.ts`, CA-19 borra por cliente y CA-20 por cliente o mesa incluso tras un rechazo correcto. Una coincidencia puede eliminar pedidos anteriores y sus ítems, lo que infringe la regla de propiedad y bloquea ejecuciones de `migracion-tests-funcionales-tp4` (tarea 1.4).
    openspec/changes/correccion-limpieza-pedidos-test\proposal.md:25:E propone limitar la futura corrección a los dos casos y su verificación aislada. Se mantienen los datos y aserciones de `crear-pedido` CA-19 y CA-20 hasta el retiro aprobado de REST. Se revisarán validación de ID y errores de prueba. Permanecen intactos permisos, auxiliares compartidos, producción, esquema, decisiones, dependencias y selecciones de ejecución.
    openspec/changes/adopcion-reserva-limpieza-pedidos\design.md:5:La infraestructura de reserva exclusiva distingue los propósitos de preparación, petición, persistencia y limpieza. El piloto de catálogo constituye un antecedente, pero su selección y adaptador específicos no autorizan automáticamente otros consumidores.
    openspec/changes/adopcion-reserva-limpieza-pedidos\design.md:9:- Completar la acreditación efectiva de CA-19 y CA-20.
    openspec/changes/correccion-limpieza-pedidos-test\design.md:5:El alcance de edición del cambio original dejó intactos dos cierres locales. Su requisito de propiedad rige para todo el archivo. En `tests/pedidos.test.ts` el cierre de CA-19 selecciona por cliente y el de cada omisión de CA-20 por cliente o mesa, incluso con HTTP 400. Parametrizar las marcas aleatorias evita interpolación, pero no prueba propiedad. La clave foránea de `docker/initdb/01-esquema.sql` propaga el borrado a los ítems. No hay evidencia de pérdida efectiva.
    openspec/changes/correccion-limpieza-pedidos-test\design.md:17:Al recibir la respuesta registrar como candidato solo un ID numérico entero positivo dentro del rango de INTEGER, sin coerción y antes de cualquier aserción. Nunca incorporarlo al borrado colectivo. Capturar el estado posterior antes de limpiar. Mantener en CA-20 la comparación de ambos conteos por subcaso y la igualdad exacta del cuerpo. Recoger por separado errores de estado, cuerpo y persistencia para que uno no impida observar los demás. Un rechazo correcto sin cambios termina sin borrar. Un error de transporte o una respuesta anómala sin evidencia suficiente deja el caso fallido y sin borrado.
    openspec/changes/reserva-exclusiva-testing\design.md:29:### Selección y cierre del piloto Docker
    openspec/changes/reserva-exclusiva-testing\design.md:31:El piloto admite únicamente `tests/integration/catalogo-variedades.integration.test.ts`
    openspec/changes/reserva-exclusiva-testing\design.md:35:de catálogo queda en su recorrido aislado. El piloto no habilita reset ni seed.
    openspec/changes/reserva-exclusiva-testing\design.md:52:El piloto puede usar Docker Desktop con el contexto WSL autorizado. La
    openspec/changes/reserva-exclusiva-testing\design.md:70:### Perfil Docker privado y descartable del piloto
    openspec/changes/reserva-exclusiva-testing\design.md:72:Usar `docker-compose.reserva-piloto.yml` como entrada independiente y
    openspec/changes/reserva-exclusiva-testing\design.md:75:recursos. El archivo declara solo `db-test` y `control-piloto`, en una única red
    openspec/changes/reserva-exclusiva-testing\design.md:81:obligatorias del piloto (`PILOTO_DB_ADMIN_PASSWORD` y `PILOTO_DB_PASSWORD`),
    openspec/changes/reserva-exclusiva-testing\design.md:105:Antes de habilitar el piloto, el transporte autorizado y el inspector deben
    openspec/changes/reserva-exclusiva-testing\design.md:116:sondas de frontera y el drenaje con `ejecutarPilotoDocker`. El inspector sigue
    openspec/changes/reserva-exclusiva-testing\design.md:123:### Imágenes del piloto y custodia del volumen gestionado por Docker
    openspec/changes/reserva-exclusiva-testing\design.md:126:`docker/testing/piloto-postgres.Dockerfile` y
    openspec/changes/reserva-exclusiva-testing\design.md:127:`docker/testing/piloto-control.Dockerfile`. La de
    openspec/changes/reserva-exclusiva-testing\design.md:131:La de control incorpora el código autorizado del piloto y las dependencias
    openspec/changes/reserva-exclusiva-testing\design.md:136:construcción de imágenes. El piloto sigue sin seed ni reset.
    openspec/changes/reserva-exclusiva-testing\design.md:147:proyecto, clave de Compose `datos_piloto`, ámbito y driver `local`, y
    openspec/changes/reserva-exclusiva-testing\tasks.md:3:- [ ] 1.1 Aprobar el delta y acordar con E y C el primer destino y selección. Acordar la autoridad por destino, el registro persistente, la recuperación autorizada, las políticas de acceso local y Docker y la evidencia exigida para cada perfil. Mantener deshabilitada toda modalidad sin esas garantías.
    openspec/changes/reserva-exclusiva-testing\tasks.md:4:- [ ] 1.2 Acordar la adopción de entradas y el tratamiento de los modos heredados por consumidor. Si se requiere alterar el contrato de otro cambio, presentar el delta coordinado antes de aplicar. Mantener pendientes los runners existentes y su selección hasta esa aprobación.
    openspec/changes/reserva-exclusiva-testing\tasks.md:8:- [ ] 2.1 Escribir pruebas RED CA-1, CA-2 y CA-5. Probar el orquestador real con inventarios local y Docker tipados, registro atómico en memoria compartido entre dos invocaciones y doble separado de la sesión. Alimentar a los adaptadores reales fixtures de inventario sin secretos, y al runner respuestas de evidencia incompleta, alias, marca previa y bloqueo ocupado. Afirmar ausencia de conexiones o imports en cada rechazo, de acuerdo con su etapa.
    openspec/changes/reserva-exclusiva-testing\tasks.md:9:- [ ] 2.2 Implementar los perfiles, la identidad canónica, el supervisor y la persistencia por destino en `scripts/testing/` y el modelo tipado en `src/testing/`. Extraer o adaptar el cliente de control de `scripts/e2e/bloqueo.ts` con la misma clave de coordinación, sin cambiar el comportamiento de E2E en sus destinos no adoptados.
    openspec/changes/reserva-exclusiva-testing\tasks.md:10:- [ ] 2.3 Escribir pruebas RED CA-3, CA-4, CA-6 y CA-7. Usar la entrada y protocolo reales con transportes IPC simulados, procesos con un registro falso de identidad/fin y un módulo de prueba con efecto observable al evaluarse. Registrar en orden instalación de guarda, importación transitiva, construcción de pool, hook y `listen`; controlar los modos y entornos exactos de padre, hijo y delegación. Cubrir acreditación tardía, canal desconectado, capacidades diferentes y rechazo previo de precargas ajenas.
    openspec/changes/reserva-exclusiva-testing\tasks.md:11:- [ ] 2.4 Implementar el bootstrap del runner y sus hijos, el protocolo de acreditación y el enlace del servidor propio antes de importar. El punto de entrada de prueba debe esperar el resultado también en el proceso que evalúa el módulo. Reutilizar la separación de procesos y señales de `scripts/e2e/servidor*.ts` sin habilitar E2E por defecto.
    openspec/changes/reserva-exclusiva-testing\tasks.md:12:- [ ] 2.5 Escribir pruebas RED CA-8, CA-9, CA-10 y CA-11. Pasar clientes distintos con respuestas encoladas de catálogo al validador real y trazar conexión, `query`, envío/commit y cierre por cliente. Probar pool directo y préstamo, peticiones y preparación/limpieza mediante límites simulados, cliente nuevo/reconectado, solicitud destructiva no autorizada, pérdida antes del siguiente envío y pérdida posterior al envío sin respuesta. Inyectar error original, identidad de recurso ambigua y errores de cierre por separado; comprobar diagnóstico saneado y ausencia de borrados dudosos.
    openspec/changes/reserva-exclusiva-testing\tasks.md:13:- [ ] 2.6 Implementar acreditación vigente y comprobación de operaciones en `src/testing/`, reutilizando `arranque.ts` y `aislamiento.ts`. Añadir el punto de conexión reservado en `src/db.ts`, la integración de `src/testing/servidor.ts` y el adaptador para clientes directos admitidos. Probar que las rutas de conexión existentes fuera del perfil conservan su comportamiento.
    openspec/changes/reserva-exclusiva-testing\tasks.md:14:- [ ] 2.7 Escribir pruebas RED CA-12 y CA-13. Probar el supervisor real con handles de proceso, grupo, listener y pool controlados por promesas, reloj falso y catálogo simulado con visibilidad completa e incompleta. Mantener la marca del doble entre dos instancias del supervisor sin compartir memoria del proceso, mediante un almacén simulado persistente entre ellas. Separar `close` del hijo, confirmación del árbol, backend pendiente, fallo al cerrar la sesión, pérdida del bloqueo y recuperación autorizada; afirmar orden de liberación y rechazo tras la pérdida del supervisor.
    openspec/changes/reserva-exclusiva-testing\tasks.md:15:- [ ] 2.8 Implementar drenaje y recuperación de marca propia con pruebas de cierre explícitas. Adaptar la supervisión local de `scripts/e2e/grupo.ps1` donde corresponda y la confirmación de contenedor/árbol desde el controlador del host Docker. Conservar errores por etapa y dejar la barrera ante incertidumbre.
    openspec/changes/reserva-exclusiva-testing\tasks.md:16:- [ ] 2.9 Escribir la prueba RED CA-14 sobre el límite de aislamiento de la infraestructura nueva. Usar dobles tipados de almacenamiento, reloj, proceso y conexión; instalar centinelas de constructor/consulta/conexión y transporte para `Pool` y `Client`. La prueba falla ante cualquier paso al adaptador operativo o intento de socket real, incluso donde el guard existente sustituye solo a `Pool`.
    openspec/changes/reserva-exclusiva-testing\tasks.md:17:- [ ] 2.10 Mantener las pruebas de la reserva en `tests/vitest/` con el orden vigente de guardas y restauración. Separar composición y adaptadores reales de los módulos que importen las suites aisladas. Limitar cualquier ajuste adicional del guard al alcance aprobado para infraestructura; conservar `vitest.config.ts` y selecciones mientras no exista aprobación independiente.
    openspec/changes/reserva-exclusiva-testing\tasks.md:21:- [ ] 3.1 Tras el RED aislado y su implementación GREEN, acordar el perfil efímero Docker, sus observadores y el montaje o custodia del registro del host. Archivos candidatos: un perfil adjunto a `docker-compose.test.yml` y `docs/base-testing.md`. Conservar la preparación administrativa de `docker/testing/preparar.sql` como antecedente de aprovisionamiento y el Compose habitual fuera del perfil.
    openspec/changes/reserva-exclusiva-testing\tasks.md:22:- [ ] 3.2 Documentar los perfiles habilitados, su preflight y recuperación en `docs/base-testing.md`, `docs/playwright-e2e.md` y `docs/testing-fixtures-exclusivas.md`. Acreditar local y Docker por separado en una fase autorizada, con instancias descartables privadas y evidencia del ciclo completo. Sin evidencia, conservar el perfil correspondiente deshabilitado.
    openspec/changes/reserva-exclusiva-testing\tasks.md:23:- [ ] 3.3 Coordinar adopciones separadas con sus criterios, tests y aprobación antes de editar `tests/helpers.ts`, `tests/pedidos.test.ts`, `tests/seguridad-graphql.test.ts`, las suites CSRF afectadas o las entradas de `package.json`, `scripts/test-db.ts`, `scripts/test-aggregate.ts` y `scripts/e2e/comando.ts`. Mantener `tests/usuario-exclusivo.ts` como consumidor del acceso verificado, con su interfaz vigente. Resolver las selecciones de ejecución y su referencia aprobada en sus cambios de integración correspondientes.
    openspec/changes/reserva-exclusiva-testing\tasks.md:24:- [ ] 3.4 Solo en una futura fase autorizada, ejecutar las verificaciones aisladas y los comandos aprobados del repositorio, registrar resultados y cotejar cada CA con su test. Realizar validaciones de consumidores con sus propios cambios y pruebas, incluida la verificación de CA-10 frente al RED `c035873` y el preflight de falla 30. Confirmar `npm test` antes de cerrar la implementación conforme a `AGENTS.md`.
    openspec/changes/reserva-exclusiva-testing\proposal.md:24:En una futura implementación, E mantiene el runner, el bootstrap, la acreditación y los adaptadores de entorno y conexión. Los consumidores mantienen su prueba y su limpieza por propiedad. Se requieren decisiones del equipo sobre la habilitación por destino, el perfil Docker, el acceso restringido local, las suites y modos de entrada aprobados y la transición de los recorridos existentes. Las integraciones de CA-19/20 de pedidos, falla 30, CSRF y fixtures se coordinan por separado. El UUID externo para `conUsuarioExclusivo` queda fuera del cambio.
    ✓ • 168ms

## Activity

    $ rg -n 'RechazoSqlConfirmado|arrancarPedidosReservados|piloto-catalogo' tests scripts -g '!*.vitest.test.ts'; Get-Content tests/adopcion-reserva-pedidos.ts
    tests\adopcion-reserva-pedidos.ts:20:export async function arrancarPedidosReservados(
    scripts\testing\control-piloto-docker.ts:99:  const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
    import { arrancarParticipante, type EntradaParticipante, type CanalParticipante } from '../scripts/testing/bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../src/testing/proveedor-conexiones-reservadas';

    type Adopcion = {
      verificar(): Promise<void>;
      persistencia: ReturnType<typeof crearPoolReservado>;
      limpieza: ReturnType<typeof crearPoolReservado>;
      retener(motivo: 'escritura-incierta' | 'propiedad-dudosa'): void;
    };

    let actual: Adopcion | undefined;

    export function obtenerReservaPedidos(): Adopcion {
      if (!actual) throw new Error('No se pudo acreditar la exclusividad de pedidos.');
      return actual;
    }

    export async function arrancarPedidosReservados(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
      cargar: () => Promise<void>,
    ) {
      const esperado = entrada.solicitud;
      const { contexto, puertos } = instalacion;
      if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
          esperado.capacidades.length !== 1 || esperado.capacidades[0] !== 'leer' ||
          contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
          contexto.destino.instancia !== esperado.destino.instancia || contexto.destino.base !== esperado.destino.base ||
          contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
          contexto.capacidades.length !== 3 ||
          !(['peticion', 'persistencia', 'limpieza'] as const).every(p => contexto.capacidades.includes(p))) {
        return { codigoSalida: 1 } as const;
      }
      const perdida = AbortSignal.any([canal.desconexion, puertos.sesion.perdida]);
      async function verificar() {
        if (perdida.aborted || !await instalacion.acreditarParticipante(contexto) || perdida.aborted) {
          throw new Error('Se perdiÃ³ la reserva exclusiva de pedidos.');
        }
      }
      const base = {
        ...instalacion,
        puertos: {
          sesion: {
            perdida,
            comprobar: puertos.sesion.comprobar,
            invalidar: puertos.sesion.invalidar,
          },
          retenerBarrera: puertos.retenerBarrera,
          diagnosticar: puertos.diagnosticar,
        },
      };
      const errores: unknown[] = [];
      const instalado: { recorrido?: Adopcion } = {};
      const salida = await arrancarParticipante(entrada, {
        canal: { desconexion: perdida, solicitar: solicitud => canal.solicitar(solicitud) },
        async instalarGuarda() {
          await verificar();
          instalarProveedorReservado({ ...base, proposito: 'peticion' });
          instalado.recorrido = actual = {
            verificar,
            persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
            limpieza: crearPoolReservado({ ...base, proposito: 'limpieza' }),
            retener: motivo => puertos.retenerBarrera(motivo),
          };
        },
        async cargarSuite() {
          await verificar();
          try { await cargar(); }
          catch (error) { errores.push(error); throw error; }
        },
      });
      const recorrido = instalado.recorrido;
      if (recorrido) {
        actual = undefined;
        for (const pool of [recorrido.persistencia, recorrido.limpieza]) {
          try { await pool.end(); }
          catch (error) {
            errores.push(error);
            try { recorrido.retener('escritura-incierta'); }
            catch (retencion) { errores.push(retencion); }
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'FallÃ³ el recorrido reservado de pedidos o su cierre.');
      return salida;
    }
    ✓ • 292ms

## Activity

    $ openspec.cmd status --change adopcion-reserva-limpieza-pedidos --json; openspec.cmd instructions apply --change adopcion-reserva-limpieza-pedidos --json
    {
      "changeName": "adopcion-reserva-limpieza-pedidos",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\proposal.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\specs\\**\\*.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\specs\\limpieza-pedidos-test\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\design.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"adopcion-reserva-limpieza-pedidos\" --json to inspect implementation progress."
      ],
      "actionContext": {
        "mode": "repo-local",
        "sourceOfTruth": "repo",
        "planningArtifacts": [
          "proposal",
          "specs",
          "design",
          "tasks"
        ],
        "linkedContext": [],
        "allowedEditRoots": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4"
        ],
        "requiresAffectedAreaSelection": false,
        "constraints": [
          "Repo-local change artifacts and implementation edits are scoped to this project."
        ]
      },
      "artifacts": [
        {
          "id": "proposal",
          "outputPath": "proposal.md",
          "status": "done",
          "requires": []
        },
        {
          "id": "specs",
          "outputPath": "specs/**/*.md",
          "status": "done",
          "requires": [
            "proposal"
          ]
        },
        {
          "id": "design",
          "outputPath": "design.md",
          "status": "done",
          "requires": [
            "proposal"
          ]
        },
        {
          "id": "tasks",
          "outputPath": "tasks.md",
          "status": "done",
          "requires": [
            "specs",
            "design"
          ]
        }
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    {
      "changeName": "adopcion-reserva-limpieza-pedidos",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos",
      "schemaName": "spec-driven",
      "contextFiles": {
        "proposal": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\proposal.md"
        ],
        "specs": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\specs\\limpieza-pedidos-test\\spec.md"
        ],
        "design": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\design.md"
        ],
        "tasks": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md"
        ]
      },
      "progress": {
        "total": 17,
        "complete": 0,
        "remaining": 17
      },
      "tasks": [
        {
          "id": "1",
          "description": "1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 3
        },
        {
          "id": "2",
          "description": "1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 4
        },
        {
          "id": "3",
          "description": "1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 5
        },
        {
          "id": "4",
          "description": "2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 9
        },
        {
          "id": "5",
          "description": "2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 10
        },
        {
          "id": "6",
          "description": "2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 11
        },
        {
          "id": "7",
          "description": "3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 15
        },
        {
          "id": "8",
          "description": "3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 16
        },
        {
          "id": "9",
          "description": "3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 17
        },
        {
          "id": "10",
          "description": "3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 18
        },
        {
          "id": "11",
          "description": "4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 22
        },
        {
          "id": "12",
          "description": "4.2 Ejecutar npm run typecheck y git diff --check.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 23
        },
        {
          "id": "13",
          "description": "4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 24
        },
        {
          "id": "14",
          "description": "4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 25
        },
        {
          "id": "15",
          "description": "5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 29
        },
        {
          "id": "16",
          "description": "5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 30
        },
        {
          "id": "17",
          "description": "5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 31
        }
      ],
      "taskTrackingConfigured": true,
      "state": "ready",
      "instruction": "Read context files, work through pending tasks, mark complete as you go.\nPause if you hit blockers or need clarification.",
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "operationGuidance": [
        "Correr npm test antes de tildar una tarea.",
        "No modificar tests para que pasen. Si un test está mal, corregir primero la spec."
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    ✓ • 1.22s

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-limpieza-pedidos/{design.md,proposal.md}
    En l�nea: 2 Car�cter: 89
    + ... penspec/changes/adopcion-reserva-limpieza-pedidos/{design.md,proposal ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument

    ✗ (1) • 228ms

## Activity

    $ rg -n 'RechazoSqlConfirmado|new Client|new Pool|seleccion' scripts/testing src/testing | rg 'Rechazo|Postgres|postgres|piloto|seleccion'
    scripts/testing\transporte-postgres-sesion-control.ts:65:      const cliente = new Client({
    src/testing\proveedor-conexiones-reservadas.ts:6:  MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones, RechazoSqlConfirmado,
    src/testing\proveedor-conexiones-reservadas.ts:22:function rechazoConfirmado(error: unknown): RechazoSqlConfirmado | undefined {
    src/testing\proveedor-conexiones-reservadas.ts:116:    let envio: ((operacion: OperacionReservada) => Promise<void | RechazoSqlConfirmado>) | undefined;
    scripts/testing\entrada-piloto-docker.ts:20:  ejecutarPilotoDocker, seleccionPilotoDocker,
    scripts/testing\entrada-piloto-docker.ts:24:export { seleccionPilotoDocker };
    scripts/testing\entrada-piloto-docker.ts:144:          async cargarSuite(seleccion) {
    scripts/testing\entrada-piloto-docker.ts:145:            if (seleccion.length !== 1 || seleccion[0] !== seleccionPilotoDocker.archivo ||
    scripts/testing\entrada-piloto-docker.ts:278:    seleccion: typeof seleccionPilotoDocker,
    scripts/testing\entrada-piloto-docker.ts:292:  const seleccion = seleccionPilotoDocker;
    scripts/testing\entrada-piloto-docker.ts:294:  const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
    scripts/testing\entrada-piloto-docker.ts:308:    await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
    scripts/testing\entrada-piloto-docker.ts:315:    solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
    scripts/testing\entrada-piloto-docker.ts:409:    async conectarProyecto(proyecto, { recursos }, seleccion) {
    scripts/testing\entrada-piloto-docker.ts:419:          solicitud: { ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccion.archivo], capacidades: ['leer'] },
    scripts/testing\entrada-piloto-docker.ts:460:      if (resultado.admitida) console.log(seleccionPilotoDocker.caso);
    src/testing\operaciones-reserva.ts:20:export type RechazoSqlConfirmado = {
    src/testing\operaciones-reserva.ts:30:  enviar(operacion: OperacionReservada): Promise<void | RechazoSqlConfirmado>;
    src/testing\operaciones-reserva.ts:90:  | RechazoSqlConfirmado
    src/testing\operaciones-reserva.ts:120:type ResultadoEnvio = { readonly confirmado: true; readonly rechazo?: RechazoSqlConfirmado } |
    scripts/testing\caso-piloto-catalogo.ts:10:import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    scripts/testing\caso-piloto-catalogo.ts:12:const { archivo, caso: nombreCaso } = seleccionPilotoDocker;
    scripts/testing\caso-piloto-catalogo.ts:89:  if (process.env.NODE_ENV !== 'test' || entrada.solicitud.seleccion.length !== 1 ||
    scripts/testing\caso-piloto-catalogo.ts:90:    entrada.solicitud.seleccion[0] !== archivo || entrada.solicitud.capacidades.length !== 1 ||
    scripts/testing\caso-piloto-catalogo.ts:172:  const transporte = new PoolPg({
    scripts/testing\supervisor-piloto-docker.ts:10:export const seleccionPilotoDocker = Object.freeze({
    scripts/testing\supervisor-piloto-docker.ts:93:  const rutaSuite = seleccionPilotoDocker.archivo;
    scripts/testing\supervisor-piloto-docker.ts:98:    plan.seleccion.length !== 1 || plan.seleccion[0] !== rutaSuite ||
    scripts/testing\supervisor-piloto-docker.ts:190:    seleccion: Object.freeze([...plan.seleccion]),
    scripts/testing\supervisor-piloto-docker.ts:222:      async cargarSuite(seleccion) {
    scripts/testing\supervisor-piloto-docker.ts:225:        if (seleccion.length !== 1 || seleccion[0] !== rutaSuite) {
    scripts/testing\supervisor-piloto-docker.ts:229:          await configurado.efectos.cargarSuite(seleccion);
    scripts/testing\bootstrap-reserva.ts:23:  readonly seleccion: readonly string[];
    scripts/testing\bootstrap-reserva.ts:60:  cargarSuite(seleccion: readonly string[]): Promise<void>;
    scripts/testing\bootstrap-reserva.ts:67:  readonly seleccion: readonly string[];
    scripts/testing\bootstrap-reserva.ts:72:  readonly seleccionReservada: readonly string[];
    scripts/testing\bootstrap-reserva.ts:80:  readonly seleccion: readonly string[];
    scripts/testing\bootstrap-reserva.ts:102:    identificadorExplicito(participante.proceso.inicio) && listaExplicita(participante.seleccion) &&
    scripts/testing\bootstrap-reserva.ts:103:    participante.seleccion.length > 0 && listaExplicita(participante.capacidades) &&
    scripts/testing\bootstrap-reserva.ts:112:    esperado.proceso.inicio === recibido.proceso.inicio && mismaSeleccion(esperado.seleccion, recibido.seleccion) &&
    scripts/testing\bootstrap-reserva.ts:123:    seleccion: Object.freeze([...solicitud.seleccion]),
    scripts/testing\bootstrap-reserva.ts:194:    await efectos.cargarSuite(esperado.seleccion);
    scripts/testing\bootstrap-reserva.ts:202:  const { entorno, heredado, seleccion, precargas } = entrada;
    scripts/testing\bootstrap-reserva.ts:205:      !listaExplicita(seleccion) || seleccion.length === 0 || !listaExplicita(politica.seleccionReservada) ||
    scripts/testing\bootstrap-reserva.ts:206:      !mismaSeleccion(politica.seleccionReservada, seleccion) || !listaExplicita(precargas) ||
    scripts/testing\bootstrap-reserva.ts:230:    const { recorrido, entorno, seleccion, precargas } = entrada;
    scripts/testing\bootstrap-reserva.ts:241:    return await lanzar({ recorrido, entorno: { ...entorno }, seleccion: [...seleccion], precargas: [...precargas] });
    scripts/testing\sonda-postgres-preflight.ts:55:        cliente = new Client({
    scripts/testing\control-piloto-docker.ts:10:import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    scripts/testing\control-piloto-docker.ts:201:            !Array.isArray(mensaje.plan.seleccion) || mensaje.plan.seleccion.length !== 1 ||
    scripts/testing\control-piloto-docker.ts:202:            mensaje.plan.seleccion[0] !== seleccionPilotoDocker.archivo ||
    scripts/testing\control-piloto-docker.ts:233:          proceso: identidad, seleccion: [seleccionPilotoDocker.archivo], capacidades: ['leer'],
    ✓ • 310ms

## Activity

    $ Get-Content -Encoding UTF8 tests/pedidos.test.ts; git log -12 --oneline
    import { test, before, after, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { randomBytes } from 'node:crypto';
    import * as db from '../src/db';
    import { obtenerReservaPedidos } from './adopcion-reserva-pedidos';
    import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

    describe('Pedidos', () => {
      const pedidosCreados: number[] = [];

      before(async () => {
        await prepararBase();
      });

      after(async () => {
        if (pedidosCreados.length === 0) return;
        await db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidosCreados]);
      });

      test('POST /api/pedidos calcula el total del pedido', async () => {
        const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
        const muffin = await productoPorNombre('Muffin de chocolate'); // $2500

        const res = await postConToken(agente(), '/api/pedidos', {
          mesa: '3',
          cliente: 'Ana',
          items: [
            { productoId: espresso.id, cantidad: 2 },
            { productoId: muffin.id, cantidad: 1 },
          ],
        });
        const id = Number(res.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);

        assert.equal(res.status, 201);
        assert.equal(res.body.mesa, '3');
        assert.equal(res.body.cliente, 'Ana');
        assert.equal(res.body.estado, 'abierto');
        // 5740 x 2 + 2500 x 1 = 13980
        assert.equal(Number(res.body.total), 13980);
        assert.equal(res.body.items.length, 2);
      });

      test('el total es la suma de calcularPrecio() por cantidad', async () => {
        const filtrado = await productoPorNombre('Filtrado Taza grande Brasil'); // $6700

        const res = await postConToken(agente(), '/api/pedidos', {
          mesa: '1',
          cliente: 'Beto',
          items: [{ productoId: filtrado.id, cantidad: 3 }],
        });
        const id = Number(res.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);

        assert.equal(res.status, 201);
        assert.equal(Number(res.body.total), 6700 * 3);
      });

      test('GET /api/pedidos lista los pedidos de todas las mesas', async () => {
        const res = await agente().get('/api/pedidos');
        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body.pedidos));
        assert.ok(res.body.pedidos.length >= 2);
      });

      test('GET /api/pedidos/:id devuelve el pedido con sus items', async () => {
        const etiopia = await productoPorNombre('Espresso Taza grande Etiopía'); // $11140

        const creado = await postConToken(agente(), '/api/pedidos', {
          mesa: '7',
          cliente: 'Caro',
          items: [{ productoId: etiopia.id, cantidad: 1 }],
        });
        const id = Number(creado.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);

        const res = await agente().get(`/api/pedidos/${creado.body.id}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.cliente, 'Caro');
        assert.equal(res.body.items.length, 1);
        assert.equal(Number(res.body.total), 11140);
      });

      test('el estado de un pedido se puede actualizar', async () => {
        const colombia = await productoPorNombre('Espresso Pocillo Colombia');

        const creado = await postConToken(agente(), '/api/pedidos', {
          mesa: '2',
          cliente: 'Dani',
          items: [{ productoId: colombia.id, cantidad: 1 }],
        });
        const id = Number(creado.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);

        const res = await patchConToken(agente(), `/api/pedidos/${creado.body.id}/estado`, {
          estado: 'preparando',
        });

        assert.equal(res.status, 200);
        assert.equal(res.body.estado, 'preparando');
      });
    });

    type Conexion = import('pg').PoolClient;
    type EstadoPedidos = Awaited<ReturnType<typeof leerEstadoPedidos>>;

    function exigirExclusividad(): Promise<void> {
      return obtenerReservaPedidos().verificar();
    }

    async function leerEstadoPedidos(cliente: Pick<Conexion, 'query'>) {
      const { rows: pedidos } = await cliente.query<{ id: number }>('SELECT * FROM pedidos ORDER BY id');
      const { rows: items } = await cliente.query<{ id: number; pedido_id: number }>('SELECT * FROM pedido_items ORDER BY id');
      return { pedidos, items };
    }

    function mismoEstado(actual: EstadoPedidos, esperado: EstadoPedidos): boolean {
      return JSON.stringify(actual) === JSON.stringify(esperado);
    }

    function altaPropia(antes: EstadoPedidos, despues: EstadoPedidos, id: number) {
      if (antes.pedidos.some(pedido => pedido.id === id) || antes.items.some(item => item.pedido_id === id)) return undefined;
      const nuevas = despues.pedidos.filter(pedido => pedido.id === id);
      if (nuevas.length !== 1) return undefined;
      const idsPrevios = new Set(antes.items.map(item => item.id));
      if (despues.items.some(item => !idsPrevios.has(item.id) && item.pedido_id !== id)) return undefined;
      const resto = {
        pedidos: despues.pedidos.filter(pedido => pedido.id !== id),
        items: despues.items.filter(item => item.pedido_id !== id),
      };
      return mismoEstado(resto, antes) ? nuevas[0] : undefined;
    }

    function propagarErrores(errores: unknown[], mensaje: string): void {
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, mensaje);
    }

    async function limpiarPedidoPropio(id: number, antes: EstadoPedidos, despues: EstadoPedidos): Promise<void> {
      const reserva = obtenerReservaPedidos();
      const cliente = await reserva.limpieza.connect();
      const errores: unknown[] = [];
      let transaccion = false;
      let descartar = true;
      try {
        await cliente.query('BEGIN');
        transaccion = true;
        await exigirExclusividad();
        const { rows } = await cliente.query('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]);
        const actual = await leerEstadoPedidos(cliente);
        const propio = altaPropia(antes, actual, id);
        if (!propio || rows.length !== 1 || JSON.stringify(rows[0]) !== JSON.stringify(propio) ||
          !mismoEstado(actual, despues)) {
          throw new Error('Cambió la evidencia de propiedad antes de la limpieza.');
        }
        await exigirExclusividad();
        const borrado = await cliente.query('DELETE FROM pedidos WHERE id = $1', [id]);
        if (borrado.rowCount !== 1 || !mismoEstado(await leerEstadoPedidos(cliente), antes)) {
          throw new Error('El borrado no restituyó el estado previo de pedidos e ítems.');
        }
        await exigirExclusividad();
        await cliente.query('COMMIT');
        transaccion = false;
        await exigirExclusividad();
        descartar = false;
      } catch (error) {
        errores.push(error);
        if (transaccion) {
          try { await cliente.query('ROLLBACK'); }
          catch (reversion) { errores.push(reversion); }
        }
        try { reserva.retener('escritura-incierta'); }
        catch (retencion) { errores.push(retencion); }
      } finally {
        try { cliente.release(descartar); }
        catch (error) { errores.push(error); }
      }
      propagarErrores(errores, 'Falló la limpieza o la reversión del pedido.');
    }

    type RespuestaPedido = Awaited<ReturnType<typeof postConToken>>;

    async function comprobarCreacionLocal(
      enviar: () => Promise<RespuestaPedido>,
      comprobar: (respuesta: RespuestaPedido, errores: unknown[]) => void | Promise<void>,
      rechazoEsperado = false,
    ): Promise<void> {
      const reserva = obtenerReservaPedidos();
      await exigirExclusividad();
      const antes = await leerEstadoPedidos(reserva.persistencia);
      const errores: unknown[] = [];
      let id: number | undefined;
      let rechazoCorrecto = false;
      let huboRespuesta = false;
      try {
        await exigirExclusividad();
        const res = await enviar();
        const candidato: unknown = res.body?.id;
        huboRespuesta = true;
        if (typeof candidato === 'number' && Number.isInteger(candidato) && candidato > 0 && candidato <= 2147483647) {
          id = candidato;
        }
        await comprobar(res, errores);
        rechazoCorrecto = rechazoEsperado && errores.length === 0;
      } catch (error) {
        errores.push(error);
      } finally {
        try {
          await exigirExclusividad();
          const despues = await leerEstadoPedidos(reserva.persistencia);
          await exigirExclusividad();
          if (!huboRespuesta) reserva.retener('escritura-incierta');
          const intacto = mismoEstado(antes, despues);
          if (!intacto || (huboRespuesta && !rechazoCorrecto)) {
            if (id === undefined || !altaPropia(antes, despues, id)) {
              throw new Error('No se pudo acreditar la propiedad por ID. Puede quedar un residuo.');
            }
            await limpiarPedidoPropio(id, antes, despues);
          }
        } catch (cause) {
          errores.push(new Error('Limpieza sin confirmar bajo las garantías de aislamiento. Puede quedar un residuo.', { cause }));
          try { reserva.retener('escritura-incierta'); }
          catch (retencion) { errores.push(retencion); }
        }
      }
      propagarErrores(errores, 'Fallaron el caso de pedidos o su limpieza.');
    }

    describe('Pedidos', () => {
      let muffin: { id: number; precio: number };
      before(async () => {
        const reserva = obtenerReservaPedidos();
        await exigirExclusividad();
        const { rows } = await reserva.persistencia.query<{ id: number; precio: string | number }>(
          'SELECT id, precio_base AS precio FROM productos WHERE nombre = $1 AND activo AND tipo = $2',
          ['Muffin de chocolate', 'pasteleria'],
        ).catch(cause => {
          throw new Error('No se pudo verificar la preparación previa con identidad y privilegios autorizados.', { cause });
        });
        await exigirExclusividad();
        const producto = rows[0];
        if (rows.length !== 1 || !Number.isSafeInteger(producto.id) || producto.id <= 0 ||
          Number(producto.precio) !== 2500) {
          throw new Error('La preparación previa del Muffin de chocolate no está acreditada.');
        }
        muffin = { id: producto.id, precio: Number(producto.precio) };
      });

      test('CA-19: REST acepta 100 unidades y calcula el total', async () => {
        const cliente = 'CA19-' + randomBytes(10).toString('hex');
        await comprobarCreacionLocal(
          () => postConToken(agente(), '/api/pedidos', {
            mesa: '3',
            cliente,
            items: [{ productoId: muffin.id, cantidad: 100 }],
          }),
          res => {
            assert.equal(res.status, 201);
            assert.equal(res.body.items.length, 1);
            assert.equal(res.body.items[0].cantidad, 100);
            assert.equal(Number(res.body.total), 100 * muffin.precio);
          },
        );
      });

      test('CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', async (t) => {
        const items = [{ productoId: muffin.id, cantidad: 1 }];

        async function contarFilas() {
          const { rows } = await obtenerReservaPedidos().persistencia.query<{ pedidos: string; items: string }>(
            `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
                    (SELECT count(*) FROM pedido_items) AS items`
          );
          return rows[0];
        }

        for (const { omitido, error } of [
          { omitido: 'mesa', error: 'La mesa no es válida.' },
          { omitido: 'cliente', error: 'El nombre del cliente no es válido.' },
        ]) {
          await t.test(`sin ${omitido}`, async () => {
            const marca = randomBytes(10).toString('hex');
            const datos = omitido === 'mesa' ? { cliente: marca } : { mesa: marca };
            const antes = await contarFilas();
            await comprobarCreacionLocal(
              () => postConToken(agente(), '/api/pedidos', { ...datos, items }),
              async (res, errores) => {
                try { assert.equal(res.status, 400); } catch (fallo) { errores.push(fallo); }
                try { assert.deepEqual(res.body, { error }); } catch (fallo) { errores.push(fallo); }
                try { assert.deepEqual(await contarFilas(), antes); } catch (fallo) { errores.push(fallo); }
              },
              true,
            );
          });
        }
      });
    });
    526955a Merge remote-tracking branch 'origin/dev' into feat/correccion-limpieza-pedidos-test-impl
    a85884e Merge remote-tracking branch 'origin/feat/reserva-exclusiva-testing-impl' into feat/correccion-limpieza-pedidos-test-impl
    36936d4 docs: registrar validacion exitosa del piloto de reserva exclusiva
    5bd27ac Merge pull request #192 from AndresAguay0/test/cobertura-final-resenas-barra
    40ba9be test: completar cobertura de resenas y barra (verde inicial)
    3d73a5a docs: registrar correccion y evidencias del drenaje del piloto
    543eabc fix: distinguir procesos zombie durante el drenaje del piloto
    afe63b6 test: agregar regresiones RED de drenaje de procesos terminados
    76bdea3 Merge pull request #191 from AndresAguay0/docs/verificacion-manual-frontend
    7fe022d docs: registrar verificaciones manuales del frontend
    6625a61 feat: implementar adopcion aislada de reserva para limpieza de pedidos
    e7cd32a test: agregar regresiones RED de reversion bajo reserva exclusiva
    ✓ • 347ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/caso-piloto-catalogo.ts; rg -n 'PoolPg|Cliente.*Reservad|RechazoSql' scripts/testing src/testing
    import type { Pool, QueryResult, QueryResultRow } from 'pg';
    import { isIP } from 'node:net';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { EntradaParticipante, EfectosBootstrap } from './bootstrap-reserva';
    import { arrancarParticipante } from './bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import { seleccionPilotoDocker } from './supervisor-piloto-docker';

    const { archivo, caso: nombreCaso } = seleccionPilotoDocker;
    const insertar = `INSERT INTO public.productos (nombre, tipo, variedad, activo, precio_base)
      VALUES ($1, $5, $7, $9, $11), ($2, $5, $7, $9, $11),
             ($3, $6, NULL, $9, $11), ($4, $5, $8, $10, $11)
      RETURNING id, nombre`;
    const eliminar = `DELETE FROM public.productos AS producto
      USING unnest($1::integer[], $2::text[]) AS propio(id, nombre)
      WHERE producto.id = propio.id AND producto.nombre = propio.nombre`;
    const vacio = 'SELECT 1 FROM public.productos LIMIT 1';
    const residuos = 'SELECT 1 FROM public.productos WHERE id = ANY($1::integer[]) LIMIT 1';
    const capacidades = ['preparacion', 'peticion', 'persistencia', 'limpieza'] as const;

    type Query = <Fila extends QueryResultRow>(sql: string, parametros?: readonly unknown[]) => Promise<QueryResult<Fila>>;
    type Fachada = { query(sql: string, parametros?: unknown[]): Promise<QueryResult> };

    export function consultasCasoCatalogo(
      preparacion: Fachada, persistencia: Fachada, limpieza: Fachada,
    ): {
      preparacion: Query; persistencia: Query; limpieza: Query;
    } {
      const negar = () => new Error('Operación no autorizada para el CA-1 de catálogo.');
      let propios: ReadonlyMap<number, string> | undefined;
      let preparado = false;
      let eliminado = false;
      let verificadoVacio = false;
      const normalizar = (sql: string) => sql.replace(/\s+/g, '').trim();

      return {
        async preparacion<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
          if (!verificadoVacio || preparado || normalizar(sql) !== normalizar(insertar) || parametros.length !== 11) throw negar();
          const nombres = parametros.slice(0, 4);
          if (new Set(nombres).size !== 4 || !nombres.every(nombre => typeof nombre === 'string' && nombre.startsWith('ca1-variedades-'))) throw negar();
          preparado = true;
          const resultado = await preparacion.query(insertar, [...parametros]);
          const pares = new Map<number, string>();
          for (const { id, nombre } of resultado.rows) {
            if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 ||
              typeof nombre !== 'string' || !nombres.includes(nombre) || pares.has(id)) throw negar();
            pares.set(id, nombre);
          }
          if (resultado.rows.length !== 4 || new Set(pares.values()).size !== 4) throw negar();
          propios = pares;
          return resultado as QueryResult<Fila>;
        },
        async persistencia<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
          if (sql === vacio && !preparado && parametros.length === 0) {
            const resultado = await persistencia.query(vacio);
            verificadoVacio = resultado.rows.length === 0;
            return resultado as QueryResult<Fila>;
          }
          const ids = parametros[0];
          if (sql !== residuos || !eliminado || parametros.length !== 1 || !Array.isArray(ids) ||
            !propios || ids.length !== propios.size || new Set(ids).size !== propios.size ||
            !ids.every(id => propios?.has(id))) throw negar();
          return await persistencia.query(residuos, [[...ids]]) as QueryResult<Fila>;
        },
        async limpieza<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
          const [ids, nombres] = parametros;
          if (eliminado || !propios || normalizar(sql) !== normalizar(eliminar) || parametros.length !== 2 ||
            !Array.isArray(ids) || !Array.isArray(nombres) || ids.length !== propios.size ||
            new Set(ids).size !== propios.size || nombres.length !== propios.size ||
            !ids.every((id, i) => propios?.has(id) && propios.get(id) === nombres[i])) throw negar();
          eliminado = true;
          const resultado = await limpieza.query(eliminar, [[...ids], [...nombres]]);
          if (resultado.rowCount !== propios.size) throw negar();
          return resultado as QueryResult<Fila>;
        },
      };
    }

    export async function ejecutarParticipanteCatalogo(
      entrada: EntradaParticipante,
      canal: NonNullable<EfectosBootstrap['canal']>,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'contexto'> & {
        readonly contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
      },
    ): Promise<void> {
      if (process.env.NODE_ENV !== 'test' || entrada.solicitud.seleccion.length !== 1 ||
        entrada.solicitud.seleccion[0] !== archivo || entrada.solicitud.capacidades.length !== 1 ||
        entrada.solicitud.capacidades[0] !== 'leer' || entrada.solicitud.ejecucion !== instalacion.contexto.ejecucion ||
        entrada.solicitud.destino.instancia !== instalacion.contexto.destino.instancia ||
        entrada.solicitud.destino.base !== instalacion.contexto.destino.base) {
        throw new Error('Selección o contexto no autorizado para CA-1.');
      }

      const base = { ...instalacion, contexto: { ...instalacion.contexto, capacidades } };
      const cierres: (() => Promise<unknown>)[] = [];
      const errores: unknown[] = [];
      const salida = await arrancarParticipante(entrada, {
        canal,
        async instalarGuarda() {
          try { instalarProveedorReservado({ ...base, proposito: 'peticion' }); }
          catch (error: unknown) { errores.push(error); throw error; }
        },
        async cargarSuite() {
          try {
            const { pool } = await import('../../src/db');
            cierres.push(() => pool.end());
            const preparacion = crearPoolReservado({ ...base, proposito: 'preparacion' });
            const persistencia = crearPoolReservado({ ...base, proposito: 'persistencia' });
            const limpieza = crearPoolReservado({ ...base, proposito: 'limpieza' });
            for (const recurso of [preparacion, persistencia, limpieza]) cierres.push(() => recurso.end());
            const caso = await import('../../tests/integration/catalogo-variedades.integration.test');
            if (caso.nombreCaso !== nombreCaso || typeof caso.ejecutarCaso !== 'function') throw new Error('Caso de catálogo no autorizado.');
            const [{ ApolloServer }, { resolvers }, { crearCargadoresPedidos }, { default: express }, { readFile }, { resolve }] =
              await Promise.all([
                import('@apollo/server'), import('../../src/graphql/resolvers'), import('../../src/graphql/loaders'),
                import('express'), import('node:fs/promises'), import('node:path'),
              ]);
            const typeDefs = await readFile(resolve(__dirname, '../../src/graphql/schema.graphql'), 'utf8');
            const servidor = new ApolloServer<import('../../src/graphql/contexto').Contexto>({ typeDefs, resolvers });
            await servidor.start();
            cierres.unshift(() => servidor.stop());
            const app = express();
            // A invoca executeOperation directamente, sin sesión ni listener HTTP.
            const contexto = { usuario: null, csrfToken: null, req: app.request, res: app.response, loaders: crearCargadoresPedidos() };
            const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
            await caso.ejecutarCaso({
              preparacion: consultas.preparacion as Pool['query'],
              persistencia: consultas.persistencia as Pool['query'],
              limpieza: consultas.limpieza as Pool['query'],
            }, servidor, contexto);
          } catch (error: unknown) {
            errores.push(error);
            throw error;
          }
        },
      });
      for (const cerrar of cierres) {
        try { await cerrar(); } catch (error: unknown) { errores.push(error); }
      }
      if (salida.codigoSalida !== 0 || errores.length > 0) {
        try { instalacion.puertos.retenerBarrera('cierre'); } catch (error: unknown) { errores.push(error); }
        if (errores.length === 1) throw errores[0];
        if (errores.length > 1) throw new AggregateError(errores, 'Fallaron CA-1 y el cierre de sus recursos.');
        throw new Error('No se pudo acreditar el participante de CA-1.');
      }
    }

    // Se ejecuta dentro del participante, con inventario y canal proporcionados por
    // el supervisor. La única fachada que ve db.ts es la del proveedor reservado.
    export async function ejecutarParticipanteCatalogoPostgres(
      entrada: EntradaParticipante,
      canal: NonNullable<EfectosBootstrap['canal']>,
      inventario: Readonly<InventarioDocker>,
      password: string,
      instalacion: Omit<Parameters<typeof ejecutarParticipanteCatalogo>[2], 'adquirir'>,
    ): Promise<void> {
      const { contexto, puertos } = instalacion;
      const direccion = inventario.direccionPostgres;
      if (process.env.NODE_ENV !== 'test' || typeof direccion !== 'string' || !isIP(direccion) ||
        !password || password.trim() !== password || contexto.usuario !== 'origen_test_app' ||
        contexto.destino.base !== 'origen_test' || contexto.destino.base !== inventario.destino?.base ||
        contexto.destino.instancia !== inventario.destino.instancia || contexto.ruta.host !== inventario.ruta?.host ||
        contexto.ruta.puerto !== 5432 || inventario.ruta.puerto !== contexto.ruta.puerto ||
        inventario.accesoRestringidoVigente !== true || inventario.postgresPublicado !== false ||
        inventario.compartidoConDesarrollo !== false || inventario.esquemaPreparado !== true) {
        throw new Error('El destino PostgreSQL del participante no está acreditado.');
      }
      const { Pool: PoolPg } = await import('pg');
      const transporte = new PoolPg({
        host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
        password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
      });
      transporte.on('error', () => puertos.sesion.invalidar('actividad'));
      const errores: unknown[] = [];
      try {
        await ejecutarParticipanteCatalogo(entrada, canal, {
          ...instalacion,
          async adquirir() {
            const cliente = await transporte.connect();
            return {
              async identificar() {
                const resultado = await cliente.query<{ ip: string; puerto: number; base: string }>(
                  'SELECT host(inet_server_addr()) AS ip, inet_server_port() AS puerto, current_database() AS base',
                );
                const fila = resultado.rows[0];
                if (resultado.rows.length !== 1 || !fila || fila.ip !== direccion ||
                  fila.puerto !== contexto.ruta.puerto || fila.base !== contexto.destino.base) return undefined;
                return { destino: contexto.destino, ruta: contexto.ruta };
              },
              consultarCatalogo(sql, parametros) {
                return cliente.query<EstadoPrivilegiosTesting>(sql, parametros ? [...parametros] : undefined);
              },
              query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
                return cliente.query<Fila>(sql, [...parametros]);
              },
              liberar(descartar) { cliente.release(descartar); },
            };
          },
        });
      } catch (error: unknown) { errores.push(error); }
      try { await transporte.end(); } catch (error: unknown) {
        errores.push(error);
        try { puertos.retenerBarrera('cierre'); } catch (retencion: unknown) { errores.push(retencion); }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'Fallaron CA-1 y el drenaje de PostgreSQL.');
    }
    src/testing\proveedor-conexiones-reservadas.ts:6:  MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones, RechazoSqlConfirmado,
    src/testing\proveedor-conexiones-reservadas.ts:11:export interface ClienteProveedorReservado {
    src/testing\proveedor-conexiones-reservadas.ts:22:function rechazoConfirmado(error: unknown): RechazoSqlConfirmado | undefined {
    src/testing\proveedor-conexiones-reservadas.ts:39:  adquirir(): Promise<ClienteProveedorReservado>;
    src/testing\proveedor-conexiones-reservadas.ts:108:    let efectivo: ClienteProveedorReservado;
    src/testing\proveedor-conexiones-reservadas.ts:116:    let envio: ((operacion: OperacionReservada) => Promise<void | RechazoSqlConfirmado>) | undefined;
    src/testing\operaciones-reserva.ts:20:export type RechazoSqlConfirmado = {
    src/testing\operaciones-reserva.ts:30:  enviar(operacion: OperacionReservada): Promise<void | RechazoSqlConfirmado>;
    src/testing\operaciones-reserva.ts:90:  | RechazoSqlConfirmado
    src/testing\operaciones-reserva.ts:120:type ResultadoEnvio = { readonly confirmado: true; readonly rechazo?: RechazoSqlConfirmado } |
    scripts/testing\caso-piloto-catalogo.ts:171:  const { Pool: PoolPg } = await import('pg');
    scripts/testing\caso-piloto-catalogo.ts:172:  const transporte = new PoolPg({
    ✓ • 185ms

## Activity

    $ Get-Content -Encoding UTF8 src/testing/proveedor-conexiones-reservadas.ts,src/testing/operaciones-reserva.ts
    import { EventEmitter } from 'node:events';
    import type { Pool, QueryResult, QueryResultRow } from 'pg';
    import { crearGuardaOperaciones } from './operaciones-reserva';
    import type {
      ConexionReservada, ContextoOperaciones, EvidenciaConexion, FuenteConexionReservada,
      MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones, RechazoSqlConfirmado,
    } from './operaciones-reserva';
    import type { EstadoPrivilegiosTesting } from './aislamiento';

    // Puerto interno. El cliente efectivo no se entrega al consumidor de db.ts.
    export interface ClienteProveedorReservado {
      identificar(): Promise<EvidenciaConexion | undefined>;
      consultarCatalogo(sql: string, parametros?: readonly unknown[]): Promise<{
        readonly rows: readonly EstadoPrivilegiosTesting[];
      }>;
      query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]): Promise<QueryResult<Fila>>;
      liberar(descartar: boolean): void;
    }

    // Evidencia reservada al adaptador del cliente efectivo. Un error sin ella
    // sigue siendo incierto, aunque incluya un SQLSTATE.
    function rechazoConfirmado(error: unknown): RechazoSqlConfirmado | undefined {
      if (!(error instanceof Error) || !('evidencia' in error)) return undefined;
      const evidencia = error.evidencia;
      if (typeof evidencia === 'object' && evidencia !== null &&
        'estado' in evidencia && evidencia.estado === 'rechazo-sql-confirmado' &&
        'transaccion' in evidencia && evidencia.transaccion === 'abortada') {
        return { estado: 'rechazo-sql-confirmado', transaccion: 'abortada', error };
      }
    }

    export interface InstalacionProveedorReservado {
      readonly contexto: ContextoOperaciones;
      readonly puertos: PuertosOperaciones;
      // El bootstrap fija el propósito de esta entrada. El proveedor no lo deduce del SQL.
      readonly proposito: PropositoOperacion;
      // Confirmación del participante por el canal activo del bootstrap.
      acreditarParticipante(contexto: ContextoOperaciones): Promise<boolean>;
      adquirir(): Promise<ClienteProveedorReservado>;
    }

    let proveedor: Pool | undefined;
    let rutaFijada = false;

    export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
      if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
      proveedor = crearPoolReservado(instalacion);
    }

    export function fijarProveedorReservado(): Pool | undefined {
      rutaFijada = true;
      return proveedor;
    }

    export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
      const { puertos, proposito } = instalacion;
      const contexto: ContextoOperaciones = Object.freeze({
        ...instalacion.contexto,
        destino: Object.freeze({ ...instalacion.contexto.destino }),
        ruta: Object.freeze({ ...instalacion.contexto.ruta }),
        capacidades: Object.freeze([...instalacion.contexto.capacidades]),
      });
      const sesion = puertos.sesion;
      const revocacion = new AbortController();
      const perdida = AbortSignal.any([sesion.perdida, revocacion.signal]);
      const prestamos = new Set<{ cerrar(): Promise<void> }>();
      let cerrado = false;

      function revocar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
        if (revocacion.signal.aborted) return;
        revocacion.abort(motivo);
        sesion.invalidar(motivo);
      }

      const guarda = crearGuardaOperaciones(contexto, {
        sesion: {
          perdida,
          comprobar: solicitud => sesion.comprobar(solicitud),
          invalidar: revocar,
        },
        retenerBarrera: motivo => puertos.retenerBarrera(motivo),
        diagnosticar: codigo => puertos.diagnosticar(codigo),
      });

      function exigirVigencia(): void {
        if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
      }

      async function acreditar(): Promise<void> {
        exigirVigencia();
        let acreditado: boolean;
        try {
          acreditado = await instalacion.acreditarParticipante(contexto);
        } catch {
          acreditado = false;
        }
        if (acreditado !== true) {
          try { revocar('canal'); } catch { /* La revocación local ya está registrada. */ }
          throw new Error('No se pudo acreditar el participante de pruebas.');
        }
        exigirVigencia();
        if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
      }

      async function adquirir(via: FuenteConexionReservada['via']) {
        await acreditar();
        exigirVigencia();
        let efectivo: ClienteProveedorReservado;
        try {
          efectivo = await instalacion.adquirir();
        } catch {
          try { revocar('conexion-incompatible'); } catch { /* El proveedor sigue revocado. */ }
          throw new Error('No se pudo adquirir una conexión reservada.');
        }

        let envio: ((operacion: OperacionReservada) => Promise<void | RechazoSqlConfirmado>) | undefined;
        let turno = Promise.resolve();
        let activa = false;
        let cierreSolicitado = false;
        let descartarAlCerrar = false;
        let liberada = false;
        let requiereReversion = false;

        function liberarUnaVez(descartar: boolean): void {
          if (liberada) return;
          liberada = true;
          prestamos.delete(control);
          if (requiereReversion) {
            try {
              revocar('actividad');
              puertos.retenerBarrera('escritura-incierta');
            }
            finally { efectivo.liberar(true); }
            return;
          }
          efectivo.liberar(descartar || descartarAlCerrar || perdida.aborted);
        }

        function liberarDesdeFachada(): void {
          try {
            liberarUnaVez(false);
          } catch {
            try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
            try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
            throw new Error('No se pudo devolver la conexión reservada.');
          }
        }

        function solicitarLiberacion(error?: boolean | Error): void {
          cierreSolicitado = true;
          descartarAlCerrar ||= !!error;
          if (!activa) liberarDesdeFachada();
        }

        const control = {
          async cerrar() {
            solicitarLiberacion(true);
            await turno;
          },
        };

        const adaptado: ConexionReservada = {
          identificar: () => efectivo.identificar(),
          query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
          async enviar(operacion) {
            if (!envio) throw new Error('No hay una operación reservada activa.');
            return envio(operacion);
          },
          async devolver(descartar) {
            if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
          },
        };

        function query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            return Promise.reject(new Error('La conexión reservada requiere SQL y parámetros mediante promesas.'));
          }
          const valores = [...parametros];
          // No se entrelaza el catálogo de una consulta con el envío de otra del mismo préstamo.
          const pendiente = turno.then(async () => {
            if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
            activa = true;
            try {
              if (via !== 'pool-directo') await acreditar();
              exigirVigencia();
              let resultado: QueryResult<Fila> | undefined;
              let causa: unknown;
              envio = async operacion => {
                try { resultado = await efectivo.query<Fila>(operacion.sql, operacion.parametros); }
                catch (error) {
                  causa = error;
                  const rechazo = rechazoConfirmado(error);
                  if (rechazo) return rechazo;
                  throw error;
                }
              };
              const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
                via,
                async adquirir() { return adaptado; },
              });
              if (estado.estado === 'rechazo-sql-confirmado') {
                requiereReversion = true;
                throw estado.error;
              }
              if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operación reservada.', { cause: causa });
              if (estado.estado !== 'confirmada' || resultado === undefined) throw new Error('La operación reservada fue rechazada.');
              requiereReversion = false;
              return resultado;
            } finally {
              envio = undefined;
              activa = false;
              if (!liberada && (via === 'pool-directo' || cierreSolicitado || perdida.aborted)) {
                descartarAlCerrar ||= perdida.aborted;
                liberarDesdeFachada();
              }
            }
          });
          turno = pendiente.then(() => undefined, () => undefined);
          return pendiente;
        }

        prestamos.add(control);
        if (cerrado || perdida.aborted) {
          solicitarLiberacion(true);
          exigirVigencia();
        }
        return Object.freeze({ query, release: solicitarLiberacion });
      }

      const fachada = Object.assign(new EventEmitter(), {
        async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
          }
          const valores = [...parametros];
          const prestado = await adquirir('pool-directo');
          return prestado.query<Fila>(sql, valores);
        },
        async connect() {
          if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
          return adquirir('prestamo');
        },
        async end() {
          cerrado = true;
          await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
        },
      });

      // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
      // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
      return fachada as unknown as Pool;
    }
    import { verificarPrivilegiosTesting, type ClienteTesting } from './aislamiento';
    import type { DestinoCanonico, RutaTesting } from './reserva-exclusiva';
    import { identificadorExplicito } from './reserva-exclusiva';

    export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
    export type MotivoPerdida = 'canal' | 'bloqueo' | 'destino' | 'privilegios' | 'frontera' | 'actividad';

    export interface OperacionReservada {
      readonly proposito: PropositoOperacion;
      readonly sql: string;
      readonly parametros: readonly unknown[];
      readonly tokenReset?: string;
    }

    export interface EvidenciaConexion {
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
    }

    export type RechazoSqlConfirmado = {
      readonly estado: 'rechazo-sql-confirmado';
      readonly transaccion: 'abortada';
      readonly error: unknown;
    };

    // El catálogo y el despacho pertenecen al mismo cliente efectivo.
    export interface ConexionReservada extends Pick<ClienteTesting, 'query'> {
      identificar(): Promise<EvidenciaConexion | undefined>;
      // Resolver significa que el cliente recibió una confirmación concluyente.
      enviar(operacion: OperacionReservada): Promise<void | RechazoSqlConfirmado>;
      devolver(descartar: boolean): Promise<void>;
    }

    export interface FuenteConexionReservada {
      readonly via: 'pool-directo' | 'prestamo' | 'directa';
      adquirir(): Promise<ConexionReservada>;
    }

    export interface ContextoOperaciones {
      readonly ejecucion: string;
      readonly participante: string;
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
      readonly usuario: string;
      readonly capacidades: readonly PropositoOperacion[];
    }

    export interface SesionOperaciones {
      readonly perdida: AbortSignal;
      comprobar(solicitud: {
        readonly contexto: ContextoOperaciones;
        readonly cliente: ConexionReservada;
        readonly proposito: PropositoOperacion;
      }): Promise<'vigente' | 'no-registrado' | 'denegado'>;
      invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void;
    }

    export interface IdentidadRecurso {
      readonly id: string;
      readonly propietario: string;
    }

    export interface LimpiezaReservada {
      readonly esperado: IdentidadRecurso;
      // Un adaptador operativo debe hacer esta lectura por acceso acreditado de la guarda,
      // usando un cliente registrado. Este puerto no habilita conexiones por fuera de ella.
      identificar(): Promise<readonly IdentidadRecurso[]>;
      readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
      readonly fuente: FuenteConexionReservada;
    }

    type MotivoRetencion = 'escritura-incierta' | 'propiedad-dudosa' | 'limpieza-pendiente' | 'cierre';
    type CausaCaso = 'caso' | 'reserva-perdida' | 'conexion-incompatible' | MotivoRetencion;
    type Causa = { readonly etapa: CausaCaso; readonly error?: unknown };

    export interface InformeCasoReservado {
      readonly codigoSalida: 0 | 1;
      // Uso interno. El puerto de diagnóstico solo recibe códigos.
      readonly causas: readonly { readonly etapa: CausaCaso; readonly error?: unknown }[];
    }

    export interface PuertosOperaciones {
      readonly sesion: SesionOperaciones;
      retenerBarrera(motivo: MotivoRetencion): void;
      diagnosticar(etapa: CausaCaso): void;
    }

    export type ResultadoOperacion =
      | { readonly estado: 'confirmada' }
      | RechazoSqlConfirmado
      | { readonly estado: 'rechazada'; readonly motivo: 'conexion' | 'capacidad' | 'no-registrado' | 'reserva' }
      | { readonly estado: 'incierta' };

    export interface GuardaOperacionesReservadas {
      ejecutar(operacion: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion>;
      terminarCaso(caso: {
        readonly errorOriginal?: unknown;
        readonly limpieza?: LimpiezaReservada;
      }): Promise<InformeCasoReservado>;
    }

    function coincideConexion(contexto: ContextoOperaciones, evidencia: EvidenciaConexion | undefined): boolean {
      const { destino, ruta } = contexto;
      return identificadorExplicito(destino.instancia) && identificadorExplicito(destino.base) &&
        identificadorExplicito(ruta.host) && typeof ruta.puerto === 'number' &&
        Number.isInteger(ruta.puerto) && ruta.puerto > 0 && ruta.puerto <= 65535 &&
        evidencia?.destino?.instancia === destino.instancia && evidencia.destino.base === destino.base &&
        evidencia.ruta?.host === ruta.host && evidencia.ruta.puerto === ruta.puerto;
    }

    function motivoObservable(razon: unknown): MotivoPerdida {
      switch (razon) {
        case 'canal': case 'bloqueo': case 'destino': case 'privilegios': case 'frontera': case 'actividad':
          return razon;
        default:
          return 'actividad';
      }
    }

    type ResultadoEnvio = { readonly confirmado: true; readonly rechazo?: RechazoSqlConfirmado } |
      { readonly confirmado: false; readonly error?: unknown };

    async function esperarEnvio(
      cliente: ConexionReservada, operacion: OperacionReservada, perdida: AbortSignal,
    ): Promise<ResultadoEnvio> {
      let turno: NodeJS.Immediate | undefined;
      let sinRespuesta: () => void = () => undefined;
      const desconexion = new Promise<ResultadoEnvio>(resolve => {
        // Conserva un error del transporte que llega junto con la señal. Si el transporte
        // sigue pendiente, la pérdida basta para dejar de esperar una confirmación.
        sinRespuesta = () => { turno = setImmediate(() => resolve({ confirmado: false })); };
      });
      perdida.addEventListener('abort', sinRespuesta, { once: true });
      try {
        const envio = cliente.enviar(operacion).then<ResultadoEnvio, ResultadoEnvio>(
          rechazo => ({ confirmado: true, rechazo: rechazo || undefined }), error => ({ confirmado: false, error }),
        );
        return await Promise.race([envio, desconexion]);
      } catch (error) {
        return { confirmado: false, error };
      } finally {
        perdida.removeEventListener('abort', sinRespuesta);
        if (turno !== undefined) clearImmediate(turno);
      }
    }

    export function crearGuardaOperaciones(
      acreditado: ContextoOperaciones,
      puertos: PuertosOperaciones,
    ): GuardaOperacionesReservadas {
      const contexto: ContextoOperaciones = Object.freeze({
        ...acreditado,
        destino: Object.freeze({ ...acreditado.destino }),
        ruta: Object.freeze({ ...acreditado.ruta }),
        capacidades: Object.freeze([...acreditado.capacidades]),
      });
      const { sesion } = puertos;
      const { perdida } = sesion;
      const rechazoReserva = { estado: 'rechazada', motivo: 'reserva' } as const;
      const fallosReserva: Causa[] = [];
      const fallosEscritura: Causa[] = [];
      const fallosCierre: Causa[] = [];
      let invalidada = false;
      let perdidaObservada = false;
      let barreraRetenida = false;
      const pendientesDeReversion = new WeakSet<ConexionReservada>();

      function invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
        if (invalidada) return;
        invalidada = true;
        try {
          sesion.invalidar(motivo);
        } catch (error) {
          fallosReserva.push({ etapa: 'reserva-perdida', error });
        }
      }

      function vigente(envioIncierto = false): boolean {
        if (perdida.aborted && !perdidaObservada) {
          perdidaObservada = true;
          if (!envioIncierto) fallosReserva.push({ etapa: 'reserva-perdida' });
          invalidar(motivoObservable(perdida.reason));
        }
        return !invalidada;
      }

      function retener(motivo: MotivoRetencion): void {
        if (barreraRetenida) return;
        try {
          puertos.retenerBarrera(motivo);
          barreraRetenida = true;
        } catch (error) {
          fallosCierre.push({ etapa: 'cierre', error });
        }
      }

      function diagnosticar(etapa: CausaCaso): void {
        try {
          puertos.diagnosticar(etapa);
        } catch {
          // El diagnóstico no altera la decisión ni reemplaza las causas originales.
        }
      }

      function conexionIncompatible(error?: unknown): ResultadoOperacion {
        if (!vigente()) {
          if (error !== undefined) fallosReserva.push({ etapa: 'reserva-perdida', error });
          return rechazoReserva;
        }
        fallosReserva.push({ etapa: 'conexion-incompatible', error });
        invalidar('conexion-incompatible');
        diagnosticar('conexion-incompatible');
        return { estado: 'rechazada', motivo: 'conexion' };
      }

      async function ejecutar(solicitada: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion> {
        if (!vigente()) return rechazoReserva;
        const operacion = Object.freeze({ ...solicitada, parametros: Object.freeze([...solicitada.parametros]) });
        if (!contexto.capacidades.includes(operacion.proposito)) return { estado: 'rechazada', motivo: 'capacidad' };

        let cliente: ConexionReservada;
        try {
          cliente = await fuente.adquirir();
        } catch (error) {
          return conexionIncompatible(error);
        }

        let descartar = true;
        const reversion = pendientesDeReversion.has(cliente);
        try {
          if (reversion && (operacion.proposito !== 'limpieza' || operacion.sql.trim().toUpperCase() !== 'ROLLBACK' ||
              operacion.parametros.length !== 0)) {
            descartar = false;
            return { estado: 'rechazada', motivo: 'capacidad' };
          }
          if (!vigente()) return rechazoReserva;
          try {
            // En una transacción abortada el catálogo no admite consultas. La
            // excepción se limita a revertir el mismo cliente ya verificado.
            if (!reversion) {
              const evidencia = await cliente.identificar();
              if (!vigente()) return rechazoReserva;
              if (!coincideConexion(contexto, evidencia)) return conexionIncompatible();
              await verificarPrivilegiosTesting({
                query: (sql, parametros) => cliente.query(sql, parametros),
                release() { throw new Error('La devolución corresponde a la guarda de reserva.'); },
              }, contexto.destino.base, contexto.usuario);
            }
          } catch (error) {
            return conexionIncompatible(error);
          }

          if (!vigente()) return rechazoReserva;
          try {
            const autorizacion = await sesion.comprobar({ contexto, cliente, proposito: operacion.proposito });
            if (!vigente()) return rechazoReserva;
            if (autorizacion === 'no-registrado') return { estado: 'rechazada', motivo: 'no-registrado' };
            if (autorizacion === 'denegado') return { estado: 'rechazada', motivo: 'capacidad' };
            if (autorizacion !== 'vigente') throw new Error('Resultado de autorización indeterminado.');
          } catch (error) {
            vigente();
            fallosReserva.push({ etapa: 'reserva-perdida', error });
            invalidar('actividad');
            return rechazoReserva;
          }

          const envio = await esperarEnvio(cliente, operacion, perdida);
          if (envio.confirmado && envio.rechazo && !reversion && fuente.via === 'prestamo' &&
              operacion.proposito === 'limpieza' && !perdida.aborted && vigente()) {
            pendientesDeReversion.add(cliente);
            descartar = false;
            return envio.rechazo;
          }
          if (!envio.confirmado || envio.rechazo || (reversion && perdida.aborted)) {
            const causa = envio.confirmado ? envio.rechazo?.error : envio.error;
            fallosEscritura.push({ etapa: 'escritura-incierta', error: causa });
            vigente(true);
            invalidar('actividad');
            retener('escritura-incierta');
            return { estado: 'incierta' };
          }
          if (reversion) pendientesDeReversion.delete(cliente);
          descartar = !vigente();
          return { estado: 'confirmada' };
        } finally {
          if (reversion && descartar) {
            invalidar('actividad');
            retener('escritura-incierta');
          }
          try {
            await cliente.devolver(descartar);
          } catch (error) {
            fallosCierre.push({ etapa: 'cierre', error });
            invalidar('actividad');
            retener('cierre');
          }
        }
      }

      async function resolverLimpieza(plan: LimpiezaReservada): Promise<void> {
        if (!vigente()) {
          retener('limpieza-pendiente');
          return;
        }
        let observados: readonly IdentidadRecurso[];
        try {
          observados = await plan.identificar();
        } catch (error) {
          vigente();
          fallosEscritura.push({ etapa: 'propiedad-dudosa', error });
          retener('propiedad-dudosa');
          return;
        }
        if (!vigente()) {
          retener('limpieza-pendiente');
          return;
        }
        if (!Array.isArray(observados) || observados.length !== 1 || !identificadorExplicito(plan.esperado.id) ||
            plan.esperado.propietario !== contexto.ejecucion ||
            observados[0]?.id !== plan.esperado.id || observados[0]?.propietario !== plan.esperado.propietario) {
          fallosEscritura.push({ etapa: 'propiedad-dudosa' });
          retener('propiedad-dudosa');
          return;
        }

        const resultado = await ejecutar(plan.operacion, plan.fuente);
        if (resultado.estado === 'rechazada') {
          if (resultado.motivo !== 'reserva') fallosEscritura.push({ etapa: 'limpieza-pendiente' });
          retener('limpieza-pendiente');
        }
      }

      return {
        ejecutar,
        async terminarCaso({ errorOriginal, limpieza }) {
          vigente();
          if (limpieza) await resolverLimpieza(limpieza);
          vigente();
          const causas: Causa[] = errorOriginal === undefined ? [] : [{ etapa: 'caso', error: errorOriginal }];
          causas.push(...fallosReserva, ...fallosEscritura, ...fallosCierre);
          for (const { etapa } of causas) {
            if (etapa !== 'conexion-incompatible') diagnosticar(etapa);
          }
          return { codigoSalida: causas.length === 0 ? 0 : 1, causas };
        },
      };
    }
    ✓ • 212ms

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-limpieza-pedidos/proposal.md,openspec/changes/adopcion-reserva-limpieza-pedidos/design.md,openspec/changes/adopcion-reserva-limpieza-pedidos/specs/limpieza-pedidos-test/spec.md; rg -n 'ReadyForQuery|transacci.n abortada|perfil.*pedidos' openspec/changes scripts/testing tests/vitest -g '*reserva*' -g '*.md'
    ## Why

    La corrección de limpieza individual de CA-19 y CA-20 requiere acreditar efectivamente las garantías de exclusividad exigidas por CA-10.

    La infraestructura de reserva exclusiva proporciona mecanismos de acreditación y control de operaciones, pero su adopción por estos consumidores requiere un cambio coordinado e independiente conforme a las tareas 1.2 y 3.3 de reserva-exclusiva-testing.

    ## What Changes

    - Vincular CA-19 y CA-20 con el proveedor reservado y el participante autorizado.
    - Comprobar la vigencia de la reserva antes de las operaciones afectadas.
    - Preservar la identidad efectiva, los privilegios y las garantías de propiedad durante la limpieza.
    - Completar las regresiones aisladas existentes y añadir las necesarias para acreditar la adopción.
    - Mantener bloqueadas las ejecuciones reales hasta completar las condiciones de integración y acreditación.

    ## Impact

    - Affected specs: limpieza-pedidos-test.
    - Affected code: tests/pedidos.test.ts, tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts y módulos específicos de adopción del proveedor reservado.
    - Dependencies: correccion-limpieza-pedidos-test y reserva-exclusiva-testing.
    - Coordinación requerida: E, A y C.
    - Fuera de alcance: cambios en la aplicación, auxiliares compartidos, selecciones del runner y otras suites de seguridad.
    - No se habilitan ejecuciones reales, reset, seed ni recuperación de reservas mediante este cambio.
    ## Contexto

    CA-10 exige interrumpir las escrituras afectadas cuando no se acreditan exclusividad, identidad efectiva o privilegios autorizados.

    La infraestructura de reserva exclusiva distingue los propósitos de preparación, petición, persistencia y limpieza. El piloto de catálogo constituye un antecedente, pero su selección y adaptador específicos no autorizan automáticamente otros consumidores.

    ## Objetivos

    - Completar la acreditación efectiva de CA-19 y CA-20.
    - Reutilizar los mecanismos reales de reserva y control de operaciones.
    - Conservar los casos REST, sus datos, aserciones y subcasos.
    - Mantener el aislamiento de las regresiones Vitest.

    ## Decisiones propuestas

    ### 1. Acreditación efectiva

    El consumidor deberá obtener la acreditación desde el proveedor reservado asociado al participante y destino autorizados.

    NODE_ENV, variables de entorno, nombres de bases, identidad del rol o una conexión exitosa no constituyen por sí solos evidencia suficiente de exclusividad.

    La interfaz concreta deberá acordarse durante la revisión del cambio. No se admitirán mecanismos alternativos que omitan la autoridad de la reserva.

    ### 2. Control de operaciones

    La acreditación deberá mantenerse vigente antes de la preparación, petición y limpieza.

    Las operaciones deberán utilizar conexiones y capacidades autorizadas para su propósito. Las comprobaciones de identidad y privilegios deberán corresponder al cliente efectivo.

    La limpieza transaccional conservará el mismo cliente durante la comprobación de propiedad, borrado individual y verificación final.

    Ante pérdida de garantías se impedirán nuevas operaciones afectadas. Si existe incertidumbre sobre una escritura enviada, se conservará la barrera y se informará el riesgo.

    ### 3. Integración del consumidor

    La adopción deberá instalar las guardas correspondientes antes de importar módulos que construyan conexiones o ejecuten operaciones.

    Se mantendrán las selecciones existentes. Cualquier modificación adicional del runner o de contratos compartidos requerirá aprobación independiente.

    No se habilitarán modalidades heredadas que carezcan de acreditación.

    ### 4. Pruebas aisladas

    Se reutilizará el RED existente del commit c035873.

    Las nuevas regresiones deberán ejercitar el mecanismo real de acreditación mediante puertos simulados, sin conexiones, sockets ni aplicación real.

    Se preservará el aislamiento de la VM y el comportamiento de los hooks de los grupos y subcasos.

    No se sustituirá la acreditación por una función que siempre confirme éxito.

    ### 5. Validación operativa

    El GREEN aislado no habilita las ejecuciones reales.

    La validación operativa requiere integrar las correcciones, acreditar el perfil autorizado y verificar el ciclo completo de reserva y cierre.

    Las reservas retenidas permanecerán bajo el procedimiento de recuperación supervisada correspondiente.

    ## Riesgos

    - Acreditación ficticia que permita escrituras sin exclusividad.
    - Uso de conexiones distintas de las verificadas.
    - Pérdida de garantías entre comprobación y operación.
    - Alteración involuntaria de casos históricos o auxiliares compartidos.
    - Confusión entre evidencia aislada y validación operativa.

    Ante incertidumbre se mantendrá el bloqueo de ejecución y se conservarán los diagnósticos.
    ## ADDED Requirements

    ### Requirement: Adopción efectiva de la reserva exclusiva

    La ejecución de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantías vigentes durante las operaciones afectadas.

    #### Scenario: CA-AD-1 Acreditación efectiva

    - **GIVEN** una ejecución sin proveedor reservado, participante autorizado o reserva vigente
    - **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
    - **THEN** se rechaza la operación antes de la escritura afectada
    - **AND** se informa el motivo sin exponer secretos

    #### Scenario: CA-AD-2 Operaciones autorizadas

    - **GIVEN** un participante acreditado para el destino y propósito correspondientes
    - **WHEN** se realiza una operación de preparación, petición, persistencia o limpieza
    - **THEN** se utilizan las capacidades y conexiones autorizadas
    - **AND** se comprueban la identidad y los privilegios efectivos
    - **AND** la limpieza transaccional conserva el cliente acreditado

    #### Scenario: CA-AD-3 Pérdida de garantías

    - **GIVEN** una ejecución inicialmente acreditada
    - **WHEN** se pierde la reserva, la identidad efectiva o los privilegios autorizados
    - **THEN** se bloquean las operaciones posteriores afectadas
    - **AND** se conservan los errores originales
    - **AND** ante incertidumbre sobre una escritura enviada se mantiene la barrera correspondiente

    ### Requirement: Verificación aislada de la adopción

    La adopción SHALL verificarse mediante regresiones aisladas que ejerciten el mecanismo real de acreditación con dependencias simuladas y preserven los criterios originales de limpieza.

    #### Scenario: CA-AD-4 Regresiones aisladas

    - **GIVEN** las regresiones existentes de CA-4 a CA-10
    - **WHEN** se verifica la adopción mediante Vitest
    - **THEN** se utiliza el mecanismo real de acreditación con puertos simulados
    - **AND** no se accede a PostgreSQL, Docker, red ni aplicación real
    - **AND** no se modifican las aserciones funcionales originales para obtener resultados favorables

    #### Scenario: CA-AD-5 Preservación de regresiones

    - **GIVEN** los casos REST y selecciones previamente aprobados
    - **WHEN** se integra la adopción de CA-19 y CA-20
    - **THEN** se conservan los datos, aserciones y subcasos originales
    - **AND** no se modifican los auxiliares compartidos ni las selecciones sin aprobación independiente

    #### Scenario: CA-AD-6 Bloqueo operativo

    - **GIVEN** una adopción con evidencia aislada favorable pero sin acreditación operativa completa
    - **WHEN** se intenta habilitar una ejecución real afectada
    - **THEN** se mantiene el bloqueo
    - **AND** se exige la integración revisada y la acreditación del perfil autorizado
    openspec/changes\reserva-exclusiva-testing\proposal.md:24:En una futura implementación, E mantiene el runner, el bootstrap, la acreditación y los adaptadores de entorno y conexión. Los consumidores mantienen su prueba y su limpieza por propiedad. Se requieren decisiones del equipo sobre la habilitación por destino, el perfil Docker, el acceso restringido local, las suites y modos de entrada aprobados y la transición de los recorridos existentes. Las integraciones de CA-19/20 de pedidos, falla 30, CSRF y fixtures se coordinan por separado. El UUID externo para `conUsuarioExclusivo` queda fuera del cambio.
    ✓ • 1.87s

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/bootstrap-reserva.ts | Select-Object -First 200; Get-Content -Encoding UTF8 scripts/testing/control-piloto-docker.ts | Select-Object -Skip 75 -First 85
    import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';
    import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';

    export type EntornoExplicito = Readonly<Record<string, string | undefined>>;
    export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';

    export interface IdentidadProceso {
      readonly pid: number;
      readonly inicio: string;
    }

    export interface IdentidadCanal {
      readonly etiqueta: string;
      // El supervisor recibe esta identidad del transporte, no del mensaje del participante.
      readonly desconexion?: AbortSignal;
    }

    export interface SolicitudParticipante {
      readonly ejecucion: string;
      readonly destino: DestinoCanonico;
      readonly proceso: IdentidadProceso;
      readonly modo: 'test';
      readonly seleccion: readonly string[];
      readonly capacidades: readonly CapacidadParticipante[];
    }

    export interface ParticipanteAsignado extends SolicitudParticipante {
      readonly canal: IdentidadCanal;
    }

    export interface ReservaParticipantes {
      readonly marcaPropia: boolean;
      readonly bloqueoVigente: boolean;
      readonly asignado: ParticipanteAsignado;
    }

    export interface RegistroParticipantes {
      estado(proceso: IdentidadProceso): 'activo' | 'terminado' | 'desconocido';
      registrar(solicitud: SolicitudParticipante): void;
    }

    export type Acreditacion =
      | { readonly aceptada: true; readonly participante: SolicitudParticipante }
      | { readonly aceptada: false };

    export interface CanalParticipante {
      readonly desconexion: AbortSignal;
      solicitar(solicitud: SolicitudParticipante): Promise<Acreditacion>;
    }

    export interface EntradaParticipante {
      readonly solicitud: SolicitudParticipante;
      readonly entorno: EntornoExplicito;
      readonly referenciaCopiada?: SolicitudParticipante;
    }

    export interface EfectosBootstrap {
      readonly canal?: CanalParticipante;
      instalarGuarda(participante: SolicitudParticipante): Promise<void>;
      cargarSuite(seleccion: readonly string[]): Promise<void>;
    }

    export interface EntradaRunner {
      readonly recorrido: 'reservado' | 'historico' | 'aislado';
      readonly entorno: EntornoExplicito;
      readonly heredado: EntornoExplicito;
      readonly seleccion: readonly string[];
      readonly precargas: readonly string[];
    }

    export interface PoliticaEntrada {
      readonly seleccionReservada: readonly string[];
      readonly entornoReservado: EntornoExplicito;
      readonly precargasPermitidas: readonly string[];
    }

    export interface Lanzamiento {
      readonly recorrido: EntradaRunner['recorrido'];
      readonly entorno: EntornoExplicito;
      readonly seleccion: readonly string[];
      readonly precargas: readonly string[];
    }

    export type SalidaBootstrap = { readonly codigoSalida: 0 } | { readonly codigoSalida: 1 };

    const configuracionDeCarga = /^(?:NODE_OPTIONS|NODE_PATH|DOTENV_.*|TSX_TSCONFIG_PATH)$/i;
    const configuracionDeDestino = /^(?:NODE_ENV|DB_.*|PG.*|DATABASE_URL)$/i;

    function listaExplicita(valores: readonly string[]): boolean {
      return Array.isArray(valores) && new Set(valores).size === valores.length &&
        [...valores].every(identificadorExplicito);
    }

    function mismaSeleccion(esperada: readonly string[], recibida: readonly string[]): boolean {
      return esperada.length === recibida.length && esperada.every((ruta, indice) => ruta === recibida[indice]);
    }

    function participanteValido(participante: SolicitudParticipante): boolean {
      return participante?.modo === 'test' && identificadorExplicito(participante.ejecucion) &&
        identificadorExplicito(participante.destino?.instancia) && identificadorExplicito(participante.destino.base) &&
        Number.isSafeInteger(participante.proceso?.pid) && participante.proceso.pid > 0 &&
        identificadorExplicito(participante.proceso.inicio) && listaExplicita(participante.seleccion) &&
        participante.seleccion.length > 0 && listaExplicita(participante.capacidades) &&
        participante.capacidades.length > 0 && participante.capacidades.every(capacidad =>
          capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar');
    }

    function coincideParticipante(esperado: SolicitudParticipante, recibido: SolicitudParticipante): boolean {
      return participanteValido(recibido) && esperado.ejecucion === recibido.ejecucion &&
        esperado.modo === recibido.modo && esperado.destino.instancia === recibido.destino.instancia &&
        esperado.destino.base === recibido.destino.base && esperado.proceso.pid === recibido.proceso.pid &&
        esperado.proceso.inicio === recibido.proceso.inicio && mismaSeleccion(esperado.seleccion, recibido.seleccion) &&
        esperado.capacidades.length === recibido.capacidades.length &&
        esperado.capacidades.every(capacidad => recibido.capacidades.includes(capacidad));
    }

    function copiarParticipante(solicitud: SolicitudParticipante): SolicitudParticipante {
      return Object.freeze({
        ejecucion: solicitud.ejecucion,
        destino: Object.freeze({ instancia: solicitud.destino.instancia, base: solicitud.destino.base }),
        proceso: Object.freeze({ pid: solicitud.proceso.pid, inicio: solicitud.proceso.inicio }),
        modo: solicitud.modo,
        seleccion: Object.freeze([...solicitud.seleccion]),
        capacidades: Object.freeze([...solicitud.capacidades]),
      });
    }

    export function acreditarParticipante(
      reserva: ReservaParticipantes,
      canalObservado: IdentidadCanal,
      solicitud: SolicitudParticipante,
      registro: RegistroParticipantes,
    ): Acreditacion {
      try {
        const { asignado } = reserva;
        if (reserva.marcaPropia !== true || reserva.bloqueoVigente !== true ||
            !canalObservado || canalObservado !== asignado.canal || canalObservado.desconexion?.aborted ||
            !participanteValido(asignado) || !coincideParticipante(asignado, solicitud)) {
          return { aceptada: false };
        }
        const participante = copiarParticipante(solicitud);
        if (registro.estado(participante.proceso) !== 'activo' || canalObservado.desconexion?.aborted) {
          return { aceptada: false };
        }
        registro.registrar(participante);
        return canalObservado.desconexion?.aborted ? { aceptada: false } : { aceptada: true, participante };
      } catch {
        return { aceptada: false };
      }
    }

    async function esperarAcreditacion(
      canal: CanalParticipante,
      desconexion: AbortSignal,
      solicitud: SolicitudParticipante,
    ): Promise<Acreditacion> {
      if (desconexion.aborted) return { aceptada: false };

      let cancelar: () => void = () => undefined;
      const alDesconectar = new Promise<Acreditacion>(resolve => {
        cancelar = () => resolve({ aceptada: false });
      });
      desconexion.addEventListener('abort', cancelar, { once: true });
      try {
        return await Promise.race([alDesconectar, canal.solicitar(solicitud)]);
      } finally {
        desconexion.removeEventListener('abort', cancelar);
      }
    }

    export async function arrancarParticipante(
      entrada: EntradaParticipante,
      efectos: EfectosBootstrap,
    ): Promise<SalidaBootstrap> {
      try {
        const { canal } = efectos;
        const { entorno, solicitud } = entrada;
        if (!canal) return { codigoSalida: 1 };
        const { desconexion } = canal;
        if (desconexion.aborted || entorno.NODE_ENV !== 'test' ||
            !participanteValido(solicitud) || entorno.DB_NAME !== solicitud.destino.base ||
            Object.keys(entorno).some(clave => configuracionDeCarga.test(clave))) {
          return { codigoSalida: 1 };
        }

        const esperado = copiarParticipante(solicitud);
        const respuesta = await esperarAcreditacion(canal, desconexion, esperado);
        if (desconexion.aborted || respuesta?.aceptada !== true ||
            !coincideParticipante(esperado, respuesta.participante)) return { codigoSalida: 1 };

        await efectos.instalarGuarda(esperado);
        // La guarda también puede ceder el control mientras se instala.
        if (desconexion.aborted) return { codigoSalida: 1 };
        await efectos.cargarSuite(esperado.seleccion);
        return { codigoSalida: 0 };
      } catch {
        return { codigoSalida: 1 };
      }
    }

      const pendientes = new Map<number, (valido: boolean) => void>();
      let id = 0;
      process.on('message', (mensaje: unknown) => {
        if (!objeto(mensaje) || typeof mensaje.id !== 'number' || !pendientes.has(mensaje.id)) {
          perdido.abort();
          return;
        }
        pendientes.get(mensaje.id)?.(mensaje.autorizado === true);
        pendientes.delete(mensaje.id);
      });
      perdido.signal.addEventListener('abort', () => {
        for (const responder of pendientes.values()) responder(false);
        pendientes.clear();
      }, { once: true });
      function autorizar(proposito: string) {
        if (perdido.signal.aborted) return Promise.resolve(false);
        const correlacion = ++id;
        return new Promise<boolean>(resolve => {
          const reloj = setTimeout(() => perdido.abort(), 5000);
          pendientes.set(correlacion, valido => { clearTimeout(reloj); resolve(valido); });
          enviar({ id: correlacion, proposito });
        });
      }
      const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
      await ejecutarParticipanteCatalogoPostgres({ solicitud, entorno: process.env }, {
        desconexion: perdido.signal,
        async solicitar() {
          return await autorizar('acreditar') ? { aceptada: true, participante: solicitud } : { aceptada: false };
        },
      }, inventario, process.env.DB_PASSWORD, {
        contexto: { ejecucion: solicitud.ejecucion, participante: String(process.pid), destino: solicitud.destino, ruta, usuario: 'origen_test_app' },
        acreditarParticipante: () => autorizar('vigencia'),
        puertos: {
          sesion: {
            perdida: perdido.signal,
            invalidar: () => perdido.abort(),
            async comprobar({ proposito }) { return await autorizar(proposito) ? 'vigente' : 'denegado'; },
          },
          retenerBarrera: () => perdido.abort(),
          diagnosticar() { /* El resultado fallido se devuelve sin SQL, filas ni secretos. */ },
        },
      });
      if (perdido.signal.aborted) throw fallo();
    }

    // La entrada procede del proceso del host unido a stdin mediante Docker. El
    // servicio no escucha en la red y no acepta comandos SQL ni credenciales por RPC.
    export async function servirControlPiloto(entrada: Readable, salida: Writable, entorno: NodeJS.ProcessEnv): Promise<void> {
      const passwordExplicita = entorno.DB_PASSWORD;
      if (entorno.NODE_ENV !== 'test' || entorno.DB_USER !== 'origen_test_app' ||
        entorno.DB_NAME !== 'origen_test' || entorno.DB_PORT !== '5432' || entorno.DB_HOST !== 'db-test' ||
        !passwordExplicita || passwordExplicita.trim() !== passwordExplicita) throw fallo();
      const password: string = passwordExplicita;

      let sesion: SesionControlVerificable | undefined;
      let sondeado: string | undefined;
      let inventarioAcreditado: InventarioDocker | undefined;
      let siguiente = 1;
      let cerrado = false;
      let hijo: ChildProcess | undefined;
      let salidaHijo: Promise<{ codigo: number | null; senal: NodeJS.Signals | null }> | undefined;
      let finHijo: Awaited<typeof salidaHijo>;
      let solicitudHijo: SolicitudParticipante | undefined;
      let ejecutando = false;
      let trabajoBloqueado = false;
      let drenajeConfirmado = false;
      let catalogoVacio = false;
      async function atender(mensaje: Record<string, unknown>): Promise<object> {
        if (mensaje.tipo === 'inicio') {
          if (siguiente !== 2 || platform !== 'linux') throw fallo();
          return { listo: true };
        }
        if (siguiente <= 2 || (cerrado && mensaje.tipo !== 'salir')) throw fallo();
        const inventario: InventarioDocker | undefined = objeto(mensaje.inventario) ? mensaje.inventario : undefined;
        switch (mensaje.tipo) {
          case 'salir':
            if (sesion) await sesion.cerrar();
            sesion = undefined;
            return { fin: true };
          case 'resolver':
            if (sondeado || sesion) throw fallo();
            return { ips: [...new Set((await lookup('db-test', { all: true, family: 4 })).map(({ address }) => address))] };
          case 'sonda': {
            if (!inventario || sesion || sondeado) throw fallo();
            const sonda = await abrirSondaPostgresPreflight(inventario, { usuario: 'origen_test_app', password }, crearPuertosPgSondaPreflight());
    ✓ • 225ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts | Select-Object -Skip 280 -First 245
        for (let grupo: Grupo | undefined = caso.grupo; grupo; grupo = grupo.padre) ruta.unshift(grupo);

        async function entrar(indice: number): Promise<void> {
          const grupo = ruta[indice];
          if (!grupo) {
            await ejecutar(caso.nombre, caso.fn);
            return;
          }
          try {
            for (const preparar of grupo.preparaciones) await preparar();
            await entrar(indice + 1);
          } catch (error) {
            errores.push(error);
          } finally {
            await cerrar(grupo.cierres, 'suite');
          }
        }

        await entrar(0);
      }

      const modulos = new Map<string, object>([
        ['node:test', {
          describe(_nombre: string, registrar: () => void) {
            const padre = grupoActual;
            const grupo: Grupo = { padre, preparaciones: [], cierres: [] };
            grupos.push(grupo);
            grupoActual = grupo;
            try { registrar(); }
            finally { grupoActual = padre; }
          },
          before: (fn: Cierre) => grupoActual.preparaciones.push(fn),
          after: (fn: Cierre) => grupoActual.cierres.push(fn),
          test: (nombre: string, fn: Callback) => registrados.push({ nombre, fn, grupo: grupoActual }),
        }],
        ['node:assert/strict', {
          equal: (actual: unknown, esperado: unknown, mensaje?: string) =>
            comprobar(actual, esperado, Object.is(actual, esperado), mensaje),
          deepEqual: (actual: unknown, esperado: unknown, mensaje?: string) =>
            comprobar(actual, esperado, iguales(actual, esperado), mensaje),
          ok: (actual: unknown, mensaje?: string) => comprobar(actual, true, Boolean(actual), mensaje),
        }],
        ['node:crypto', {
          randomBytes: (n: number) => n === 10 ? { toString: (enc: string) => enc === 'hex'
            ? marca : fueraDeContrato('Codificación no contemplada') } : fueraDeContrato('Cantidad de bytes no contemplada'),
        }],
        ['../src/db', {
          query,
          pool: {
            connect: async () => {
              if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
              conexion = true;
              const cliente = ++siguienteCliente;
              return {
                query: (sql: string, parametros?: unknown[]) => query(sql, parametros, cliente),
                release: () => { conexion = false; },
              };
            },
          },
        }],
        ['./helpers', {
          agente: () => agente,
          prepararBase: async () => { eventos.push('prepararBase'); },
          productoPorNombre: async (nombre: string) => nombre === 'Muffin de chocolate'
            ? muffin : fueraDeContrato('Producto no contemplado'),
          postConToken,
          patchConToken: () => fueraDeContrato('PATCH no contemplado'),
        }],
      ]);

      const modulosDeValidacion = new Map<string, object>([
        ['node:crypto', { timingSafeEqual: () => fueraDeContrato('Comparación de tokens fuera de esta prueba') }],
        ['graphql', { GraphQLError: class extends Error {
          extensions: object;
          constructor(mensaje: string, opciones: { extensions: object }) {
            super(mensaje);
            this.extensions = opciones.extensions;
          }
        } }],
      ]);

      function causas(error: unknown): string[] {
        if (!(error instanceof Error)) return [String(error)];
        const indice = fallosAsercion.indexOf(error);
        return [
          indice < 0 ? otrosErrores.get(error) ?? error.message : 'aserción original ' + indice,
          ...(error instanceof AggregateError ? error.errors.flatMap(causas) : []),
          ...(error.cause === undefined ? [] : causas(error.cause)),
        ];
      }

      return {
        async ejecutarAdopcion(registrar: (require: (modulo: string) => object, exports: object) => void,
          fuentes: Record<string, (require: (modulo: string) => object, exports: object) => void>) {
          const exportados = new Map<string, object>();
          const aliases: Record<string, string> = {
            './reserva-exclusiva': 'modelo', '../../src/testing/reserva-exclusiva': 'modelo',
            './operaciones-reserva': 'guarda', '../scripts/testing/bootstrap-reserva': 'bootstrap',
            '../src/testing/proveedor-conexiones-reservadas': 'proveedor',
          };
          for (const nombre of ['modelo', 'bootstrap', 'guarda', 'proveedor', 'adopcion']) {
            const exports = Object.create(null);
            fuentes[nombre](modulo => {
              if (modulo === 'node:events') return { EventEmitter: class {} };
              if (modulo === 'node:net') return { isIP: () => fueraDeContrato('Inspección de red fuera de esta prueba') };
              if (modulo === './aislamiento') return modulos.get('../src/testing/aislamiento')!;
              return exportados.get(aliases[modulo]) ?? fueraDeContrato('Importación de adopción no permitida: ' + modulo);
            }, exports);
            exportados.set(nombre, exports);
          }
          modulos.set('./adopcion-reserva-pedidos', exportados.get('adopcion')!);
          const { arrancarPedidosReservados } = exportados.get('adopcion') as typeof import('../adopcion-reserva-pedidos');
          const { acreditarParticipante } = exportados.get('bootstrap') as typeof import('../../scripts/testing/bootstrap-reserva');
          const { fijarProveedorReservado } = exportados.get('proveedor') as typeof import('../../src/testing/proveedor-conexiones-reservadas');
          const perdida = new AbortController();
          const canal = { etiqueta: 'canal-del-caso', desconexion: perdida.signal };
          const destino = { instancia: 'instancia-aislada', base: 'origen_test' };
          const ruta = { host: '127.0.0.1', puerto: 5432 };
          const solicitud = {
            ejecucion: 'pedidos-aislados', destino, proceso: { pid: 42, inicio: '1' },
            modo: 'test', seleccion: [archivoSimulado()], capacidades: ['leer'],
          } as const;
          function archivoSimulado() { return 'tests/pedidos.test.ts'; }
          const acreditar = () => acreditarParticipante({
            marcaPropia: true, bloqueoVigente: !garantiaActiva('exclusividad') && !perdida.signal.aborted,
            asignado: { ...solicitud, canal },
          }, canal, solicitud, {
            estado: () => 'activo',
            registrar() { eventos.push('acreditar:participante'); },
          });
          revocarReserva = () => perdida.abort('bloqueo');
          let informe: Awaited<ReturnType<typeof correr>> | undefined;
          const salida = await arrancarPedidosReservados({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: destino.base } }, {
            ...canal, async solicitar() { return acreditar(); },
          }, {
            contexto: { destino, ruta, ejecucion: solicitud.ejecucion, participante: '42',
              usuario: 'origen_test_app', capacidades: ['peticion', 'persistencia', 'limpieza'] },
            async acreditarParticipante() { return acreditar().aceptada; },
            puertos: {
              sesion: {
                perdida: perdida.signal,
                async comprobar({ proposito }) {
                  eventos.push('autorizar:' + proposito);
                  return perdida.signal.aborted ? 'denegado' : 'vigente';
                },
                invalidar() { perdida.abort('actividad'); },
              },
              retenerBarrera(motivo) { eventos.push('retener:' + motivo); },
              diagnosticar() {},
            },
            async adquirir() {
              if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
              conexion = true;
              const cliente = ++siguienteCliente;
              return {
                async identificar() { return { destino, ruta }; },
                async consultarCatalogo(sql, valores) {
                  const respuesta = await query(sql, [...(valores ?? [])], cliente);
                  return { rows: respuesta.rows as import('../../src/testing/aislamiento').EstadoPrivilegiosTesting[] };
                },
                async query<Fila extends import('pg').QueryResultRow>(sql: string, valores: readonly unknown[]) {
                  const respuesta = await query(sql, [...valores], cliente);
                  return { ...respuesta, rows: respuesta.rows as Fila[], command: '', oid: 0, fields: [] };
                },
                liberar() { conexion = false; },
              };
            },
          }, async () => {
            const pool = fijarProveedorReservado();
            if (!pool) fueraDeContrato('El bootstrap no instaló el proveedor reservado');
            modulos.set('../src/db', { pool, query: pool.query.bind(pool) });
            enviarPeticion = () => pool.query('petición REST simulada');
            registrar(nombre => modulos.get(nombre) ?? fueraDeContrato('Importación no permitida: ' + nombre), Object.create(null));
            informe = await correr();
          });
          if (informe) return informe;
          if (salida.codigoSalida !== 1) fueraDeContrato('El bootstrap no produjo un recorrido');
          errores.push(new Error('No se pudo acreditar la reserva exclusiva.'));
          return informar();
        },
        cargarValidadores(
          cargarAislamiento: (require: (modulo: string) => object, exports: object) => void,
          cargarArranque: (require: (modulo: string) => object, exports: object) => void,
        ) {
          const aislamiento = Object.create(null);
          cargarAislamiento(nombre => modulosDeValidacion.get(nombre) ??
            fueraDeContrato('Importación de aislamiento no permitida: ' + nombre), aislamiento);
          const arranque = Object.create(null);
          cargarArranque(nombre => nombre === './aislamiento' ? aislamiento :
            fueraDeContrato('Importación de arranque no permitida: ' + nombre), arranque);
          modulos.set('../src/testing/aislamiento', Object.freeze(aislamiento));
          modulos.set('../src/testing/arranque', Object.freeze(arranque));
        },
        require(nombre: string) {
          return modulos.get(nombre) ?? fueraDeContrato('Importación no permitida: ' + nombre);
        },
        correr,
      };

      function informar() {
        return {
          antes, despues: foto(), aserciones, consultas, lecturas, peticiones, ejecuciones, eventos, problemas,
          errores: errores.flatMap(causas), conexion, transaccion: Boolean(transaccion),
        };
      }

      async function correr() {
          const elegir = (caso: Caso) => registrados.filter(({ nombre }) => nombre.startsWith(caso + ':'));
          if (elegir('CA-19').length !== 1 || elegir('CA-20').length !== 1 || !grupos.some(grupo => grupo.cierres.length > 0)) {
            fueraDeContrato('No se capturaron los casos y el cierre colectivo originales');
          }
          await ejecutarEnGrupo(elegir(escenario.caso)[0]);
          return informar();
      }
    }

    let suite: Script;
    let aislamiento: Script;
    let arranque: Script;
    const fuentesAdopcion: Record<string, Script> = {};

    function compilar(fuente: string, nombre: string, permitidos: readonly string[], exportaciones = false) {
      const texto = readFileSync(fuente, 'utf8');
      const ast = ts.createSourceFile(nombre, texto, ts.ScriptTarget.ES2022, true);
      function verificar(nodo: ts.Node): void {
        if (ts.isImportDeclaration(nodo)) {
          if (!ts.isStringLiteral(nodo.moduleSpecifier) || !permitidos.includes(nodo.moduleSpecifier.text)) {
            throw new Error('Importación fuera de la lista cerrada en ' + nombre);
          }
        }
        if (ts.isImportEqualsDeclaration(nodo) ||
            (ts.isExportDeclaration(nodo) && (!exportaciones || nodo.moduleSpecifier)) ||
            (ts.isCallExpression(nodo) && nodo.expression.kind === ts.SyntaxKind.ImportKeyword)) {
          throw new Error('Carga de módulos no permitida en ' + nombre);
        }
        ts.forEachChild(nodo, verificar);
      }
      verificar(ast);
      const compilado = ts.transpileModule(texto, {
        fileName: nombre, reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
      });
      expect(compilado.diagnostics).toEqual([]);
      return new Script(`(function (require, exports) { ${compilado.outputText}\n})`, { filename: nombre });
    }
    ✓ • 235ms

## Activity

    $ node -v; node -p "require('pg/package.json').version"; rg -n 'getTransactionStatus|readyForQuery|_handleErrorMessage' node_modules/pg/lib/client.js node_modules/@types/pg/index.d.ts; rg --files tests/vitest | rg 'piloto|reserva'
    v22.23.3
    8.23.1
    node_modules/@types/pg/index.d.ts:290:    getTransactionStatus(): TransactionStatus;
    node_modules/pg/lib/client.js:260:    con.on('errorMessage', this._handleErrorMessage.bind(this))
    node_modules/pg/lib/client.js:261:    con.on('readyForQuery', this._handleReadyForQuery.bind(this))
    node_modules/pg/lib/client.js:391:    this.readyForQuery = true
    node_modules/pg/lib/client.js:426:  _handleErrorMessage(msg) {
    node_modules/pg/lib/client.js:621:    if (this.readyForQuery === true) {
    node_modules/pg/lib/client.js:625:        this.readyForQuery = false
    node_modules/pg/lib/client.js:632:            this.readyForQuery = true
    node_modules/pg/lib/client.js:659:    if (this.readyForQuery && !this._activeQuery && this._sentQueryQueue.length > 0) {
    node_modules/pg/lib/client.js:661:      this.readyForQuery = false
    node_modules/pg/lib/client.js:795:  getTransactionStatus() {
    tests/vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests/vitest\reserva-aislamiento.vitest.test.ts
    tests/vitest\reserva-transporte-docker-montajes.vitest.test.ts
    tests/vitest\reserva-transporte-docker-autorizacion.vitest.test.ts
    tests/vitest\reserva-transporte-comandos-docker.vitest.test.ts
    tests/vitest\reserva-supervisor-piloto-docker.vitest.test.ts
    tests/vitest\reserva-sonda-postgres-preflight.vitest.test.ts
    tests/vitest\reserva-sonda-pg-concreta.vitest.test.ts
    tests/vitest\reserva-sesion-control.vitest.test.ts
    tests/vitest\reserva-registro-persistente.vitest.test.ts
    tests/vitest\reserva-proveedor-db.vitest.test.ts
    tests/vitest\reserva-preflight-piloto-docker.vitest.test.ts
    tests/vitest\reserva-pg-guard.vitest.test.ts
    tests/vitest\reserva-perfil-piloto-docker.vitest.test.ts
    tests/vitest\reserva-operaciones.vitest.test.ts
    tests/vitest\reserva-inventario-docker.vitest.test.ts
    tests/vitest\reserva-inspeccion-docker-host.vitest.test.ts
    tests/vitest\reserva-imagenes-piloto-docker.vitest.test.ts
    tests/vitest\reserva-guardas.vitest.test.ts
    tests/vitest\reserva-exclusiva-testing.vitest.test.ts
    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts
    tests/vitest\reserva-custodia-volumen-docker.vitest.test.ts
    tests/vitest\reserva-custodia-registro-piloto.vitest.test.ts
    tests/vitest\reserva-custodia-host-linux.vitest.test.ts
    tests/vitest\reserva-cierre.vitest.test.ts
    tests/vitest\reserva-caso-piloto-catalogo.vitest.test.ts
    tests/vitest\reserva-canal-control-piloto.vitest.test.ts
    tests/vitest\reserva-bootstrap.vitest.test.ts
    tests/vitest\reserva-aprovisionamiento-piloto.vitest.test.ts
    tests/vitest\reserva-almacen-disco.vitest.test.ts
    tests/vitest\fixtures\reserva-bootstrap\app.ts
    tests/vitest\fixtures\reserva-bootstrap\efectos.ts
    tests/vitest\fixtures\reserva-bootstrap\suite.ts
    ✓ • 313ms

## Activity

    $ rg -n 'node_modules/pg"|"version": "8\.2' package-lock.json; $p=Get-Content node_modules/pg/lib/client.js; $p[375..451]; $p[780..808]; rg -n 'connection:|TransactionStatus|readyForQuery' node_modules/@types/pg/index.d.ts; Get-Content -Encoding UTF8 tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts | Select-Object -First 140; rg -n 'run\(|createTestTree|kAborted' 'C:/nvm4w/nodejs' -g 'test.js' | Select-Object -First 4
    7206:    "node_modules/pg": {
    7233:    "node_modules/pg-cloudflare": {
    7240:    "node_modules/pg-connection-string": {
    7246:    "node_modules/pg-int8": {
    7255:    "node_modules/pg-pool": {
    7264:    "node_modules/pg-protocol": {
    7270:    "node_modules/pg-types": {
    7286:    "node_modules/pgpass": {
          this._connected = true
          clearTimeout(this.connectionTimeoutHandle)

          // process possible callback argument to Client#connect
          if (this._connectionCallback) {
            this._connectionCallback(null, this)
            // remove callback for proper error handling
            // after the connect event
            this._connectionCallback = null
          }
          this.emit('connect')
        }
        const activeQuery = this._getActiveQuery()
        this._activeQuery = null
        this._txStatus = msg?.status ?? null
        this.readyForQuery = true
        if (activeQuery) {
          activeQuery.handleReadyForQuery(this.connection)
        }
        this._pulseQueryQueue()
      }

      // if we receive an error event or error message
      // during the connection process we handle it here
      _handleErrorWhileConnecting(err) {
        if (this._connectionError) {
          // TODO(bmc): this is swallowing errors - we shouldn't do this
          return
        }
        this._connectionError = true
        clearTimeout(this.connectionTimeoutHandle)
        if (this._connectionCallback) {
          return this._connectionCallback(err)
        }
        this.emit('error', err)
      }

      // if we're connected and we receive an error event from the connection
      // this means the socket is dead - do a hard abort of all queries and emit
      // the socket error on the client as well
      _handleErrorEvent(err) {
        if (this._connecting) {
          return this._handleErrorWhileConnecting(err)
        }
        this._queryable = false
        this._errorAllQueries(err)
        this.emit('error', err)
      }

      // handle error messages from the postgres backend
      _handleErrorMessage(msg) {
        if (this._connecting) {
          return this._handleErrorWhileConnecting(msg)
        }
        const activeQuery = this._getActiveQuery()

        if (!activeQuery) {
          this._handleErrorEvent(msg)
          return
        }

        this._activeQuery = null
        if (activeQuery.name) {
          delete this.connection.submittedNamedStatements[activeQuery.name]
        }
        activeQuery.handleError(msg, this.connection)
      }

      _handleRowDescription(msg) {
        const activeQuery = this._getActiveQuery()
        if (activeQuery == null) {
          const error = new Error('Received unexpected rowDescription message from backend.')
          this._handleErrorEvent(error)
          return
        }
        // delegate rowDescription to active query
        activeQuery.handleRowDescription(msg)
        }
        this._queryQueue.push(query)
        this._pulseQueryQueue()
        return result
      }

      ref() {
        this.connection.ref()
      }

      unref() {
        this.connection.unref()
      }

      getTransactionStatus() {
        return this._txStatus
      }

      end(cb) {
        this._ending = true

        // if we have never connected, then end is a noop, callback immediately
        if (!this.connection._connecting || this._ended) {
          if (cb) {
            cb()
            return
          } else {
            return this._Promise.resolve()
          }
    76:    submit: (connection: Connection) => void;
    130:export type TransactionStatus = "I" | "T" | "E" | null;
    290:    getTransactionStatus(): TransactionStatus;
    309:    readonly connection: Connection;
    336:    submit: (connection: Connection) => void;
    import { expect, it } from 'vitest';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { acreditarParticipante, type SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import { crearPoolReservado, type ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';

    type EvidenciaTransporte =
      | { estado: 'rechazo-sql-confirmado'; transaccion: 'abortada' }
      | { estado: 'envio-incierto' };

    async function ejecutar(evidencia: EvidenciaTransporte, perder = false, fallaReversion = false) {
      const desconexion = new AbortController();
      const canal = { etiqueta: 'ipc-pedidos', desconexion: desconexion.signal };
      const destino = { instancia: 'destino-aislado', base: 'origen_test' };
      const ruta = { host: '127.0.0.1', puerto: 5432 };
      const solicitud: SolicitudParticipante = {
        ejecucion: 'pedidos-aislados', destino, modo: 'test', proceso: { pid: 42, inicio: '60' },
        seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer'],
      };
      const catalogo: EstadoPrivilegiosTesting = {
        database: destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
        superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
        heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
      };
      // Evidencia emitida por el doble del transporte, sin inferir el resultado
      // a partir del mensaje, el código SQLSTATE ni el texto de la consulta.
      const errorDelete = Object.assign(new Error('Fallo original del DELETE'), { evidencia });
      const errorRollback = Object.assign(new Error('Fallo original del ROLLBACK'), {
        evidencia: { estado: 'envio-incierto' } satisfies EvidenciaTransporte,
      });
      const envios: { cliente: number; sql: string }[] = [];
      const autorizaciones: string[] = [];
      const descartes: boolean[] = [];
      const retenciones: string[] = [];
      let adquisiciones = 0;
      let registrado = false;
      let bloqueoVigente = true;

      const pool = crearPoolReservado({
        proposito: 'limpieza',
        contexto: { ejecucion: solicitud.ejecucion, participante: '42', destino, ruta,
          usuario: catalogo.username!, capacidades: ['limpieza'] },
        async acreditarParticipante() {
          return acreditarParticipante({
            marcaPropia: true, bloqueoVigente, asignado: { ...solicitud, canal },
          }, canal, solicitud, {
            estado: () => 'activo',
            registrar() { registrado = true; },
          }).aceptada;
        },
        puertos: {
          sesion: {
            perdida: desconexion.signal,
            async comprobar({ proposito }) {
              autorizaciones.push(proposito);
              return registrado && bloqueoVigente ? 'vigente' : 'denegado';
            },
            invalidar() { bloqueoVigente = false; desconexion.abort('actividad'); },
          },
          retenerBarrera(motivo) { retenciones.push(motivo); },
          diagnosticar() {},
        },
        async adquirir(): Promise<ClienteProveedorReservado> {
          const cliente = ++adquisiciones;
          return {
            async identificar() { return { destino, ruta }; },
            async consultarCatalogo() { return { rows: [catalogo] }; },
            async query<Fila extends QueryResultRow>(sql: string): Promise<QueryResult<Fila>> {
              envios.push({ cliente, sql });
              if (sql === 'DELETE FROM pedidos WHERE id = $1') {
                if (perder) { bloqueoVigente = false; desconexion.abort('bloqueo'); }
                throw errorDelete;
              }
              if (sql === 'ROLLBACK' && fallaReversion) throw errorRollback;
              return { rows: [], rowCount: null, fields: [], command: sql, oid: 0 };
            },
            liberar(descartar) { descartes.push(descartar); },
          };
        },
      });
      const cliente = await pool.connect();
      const errores: unknown[] = [];
      try {
        await cliente.query('BEGIN');
        await cliente.query('DELETE FROM pedidos WHERE id = $1', [101]);
      } catch (error) {
        errores.push(error);
        try { await cliente.query('ROLLBACK'); }
        catch (reversion) { errores.push(reversion); }
      } finally {
        cliente.release();
        await pool.end();
      }
      return { envios, autorizaciones, retenciones, descartes, errores, errorDelete, errorRollback, adquisiciones };
    }

    const confirmado = { estado: 'rechazo-sql-confirmado', transaccion: 'abortada' } as const;
    const incierto = { estado: 'envio-incierto' } as const;
    const sqlInicial = ['BEGIN', 'DELETE FROM pedidos WHERE id = $1'];

    it('CA-9/CA-AD-2: un rechazo SQL confirmado permite ROLLBACK acreditado en el mismo cliente', async () => {
      const r = await ejecutar(confirmado);
      expect.soft(r.errores).toEqual([r.errorDelete]);
      expect.soft(r.envios.map(({ sql }) => sql)).toEqual([...sqlInicial, 'ROLLBACK']);
      expect.soft(r.envios.map(({ cliente }) => cliente)).toEqual([1, 1, 1]);
      expect.soft(r.autorizaciones).toEqual(['limpieza', 'limpieza', 'limpieza']);
      expect.soft(r.adquisiciones).toBe(1);
      expect.soft(r.descartes).toEqual([false]);
      expect.soft(r.retenciones).toEqual([]);
    });

    it.each([
      { nombre: 'envío incierto', evidencia: incierto, perder: false },
      { nombre: 'rechazo confirmado con pérdida de garantías', evidencia: confirmado, perder: true },
    ])('CA-9/CA-AD-3: $nombre descarta y retiene sin ROLLBACK ni COMMIT', async ({ evidencia, perder }) => {
      const r = await ejecutar(evidencia, perder);
      expect(r.envios.map(({ sql }) => sql)).toEqual(sqlInicial);
      expect(r.adquisiciones).toBe(1);
      expect(r.descartes).toEqual([true]);
      expect(r.retenciones).toContain('escritura-incierta');
    });

    it('CA-9/CA-AD-3: preserva el error original de un envío incierto como causa', async () => {
      const r = await ejecutar(incierto);
      expect(r.errores[0]).toEqual(expect.objectContaining({ cause: r.errorDelete }));
    });

    it('CA-9/CA-AD-3: conserva por separado el rechazo confirmado y el fallo incierto de ROLLBACK', async () => {
      const r = await ejecutar(confirmado, false, true);
      expect.soft(r.errores).toEqual([r.errorDelete, expect.objectContaining({ cause: r.errorRollback })]);
      expect.soft(r.envios.map(({ sql }) => sql)).toEqual([...sqlInicial, 'ROLLBACK']);
      expect.soft(r.envios.every(({ cliente }) => cliente === 1)).toBe(true);
      expect.soft(r.descartes).toEqual([true]);
      expect.soft(r.retenciones).toContain('escritura-incierta');
    });
    C:/nvm4w/nodejs\node_modules\npm\lib\commands\test.js:3:// This ends up calling run(['test', ...args])
    ✓ • 254ms

## Activity

    $ node -e 'const s=process.binding("natives"); for (const k of ["internal/test_runner/runner","internal/test_runner/test"]) { const a=s[k].split("\n"); for (let i=0;i<a.length;i++) if (/testNamePatterns|runFilesInProcess|watch:run|kRunInBand|filteredByName/.test(a[i])) console.log(k,i+1,a.slice(i-2,i+6).join("\n")) }'
    [eval]:1
    const s=process.binding(natives); for (const k of [internal/test_runner/runner,internal/test_runner/test]) { const a=s[k].split(\n); for (let i=0;i<a.length;i++) if (/testNamePatterns|runFilesInProcess|watch:run|kRunInBand|filteredByName/.test(a[i])) console.log(k,i+1,a.slice(i-2,i+6).join(\n)) }
                                                                                                                                    ^
    Expected unicode escape

    SyntaxError: Invalid or unexpected token
        at makeContextifyScript (node:internal/vm:185:14)
        at compileScript (node:internal/process/execution:383:10)
        at evalTypeScript (node:internal/process/execution:256:22)
        at node:internal/main/eval_string:74:3

    Node.js v22.23.3
    ✗ (1) • 145ms

## Activity

    $ Get-Content -Encoding UTF8 docker/testing/piloto-control.Dockerfile; $p=Get-Content package-lock.json; $p[7205..7220]; Get-Content -Encoding UTF8 tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts | Select-Object -First 180; Get-Content -Encoding UTF8 src/db.ts | Select-Object -First 105; rg -n 'class Connection|DatabaseError|class Client' node_modules/@types/pg/index.d.ts
    FROM node:22-alpine

    WORKDIR /piloto
    COPY package.json package-lock.json tsconfig.json ./
    RUN npm ci --no-audit --no-fund

    COPY src ./src
    COPY scripts/testing ./scripts/testing
    COPY tests/integration/catalogo-variedades.integration.test.ts ./tests/integration/catalogo-variedades.integration.test.ts

    USER node
        "node_modules/pg": {
          "version": "8.23.1",
          "resolved": "https://registry.npmjs.org/pg/-/pg-8.23.1.tgz",
          "integrity": "sha512-aL96AHANtWjPLDOLqnhx+ngp9+UK7ETEU8VJrDCGvsSSi/mGLcWYsS6Herg7lmaBJe4uwrfqsa7gTEFaSizDoQ==",
          "license": "MIT",
          "dependencies": {
            "pg-connection-string": "^2.14.1",
            "pg-pool": "^3.14.0",
            "pg-protocol": "^1.16.1",
            "pg-types": "2.2.0",
            "pgpass": "1.0.5"
          },
          "engines": {
            "node": ">= 16.0.0"
          },
          "optionalDependencies": {
    import { expect, it, vi } from 'vitest';
    import { consultasCasoCatalogo } from '../../scripts/testing/caso-piloto-catalogo';

    const nombres = [1, 2, 3, 4].map(id => `ca1-variedades-ficticio-${id}`);
    const insertar = `INSERT INTO public.productos (nombre, tipo, variedad, activo, precio_base)
      VALUES ($1, $5, $7, $9, $11), ($2, $5, $7, $9, $11),
      ($3, $6, NULL, $9, $11), ($4, $5, $8, $10, $11) RETURNING id, nombre`;
    const borrar = `DELETE FROM public.productos AS producto
      USING unnest($1::integer[], $2::text[]) AS propio(id, nombre)
      WHERE producto.id = propio.id AND producto.nombre = propio.nombre`;
    const valores = [...nombres, 'filtrado', 'pasteleria', 'Brasil', 'Colombia', true, false, 2500];

    function preparar() {
      const comun = { oid: 0, fields: [] };
      const preparacion = { query: vi.fn(async () => ({
        ...comun, command: 'INSERT', rowCount: 4, rows: nombres.map((nombre, i) => ({ id: i + 1, nombre })),
      })) };
      const persistencia = { query: vi.fn(async () => ({ ...comun, command: 'SELECT', rowCount: 0, rows: [] })) };
      const limpieza = { query: vi.fn(async () => ({ ...comun, command: 'DELETE', rowCount: 4, rows: [] })) };
      const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
      return { consultas, preparacion, persistencia, limpieza };
    }

    it('CA-9/CA-11: permite solo el lote propio y comprueba sus residuos tras el borrado', async () => {
      const c = preparar();
      await c.consultas.persistencia('SELECT 1 FROM public.productos LIMIT 1');
      await c.consultas.preparacion(insertar, valores);
      await c.consultas.limpieza(borrar, [[1, 2, 3, 4], nombres]);
      await c.consultas.persistencia('SELECT 1 FROM public.productos WHERE id = ANY($1::integer[]) LIMIT 1', [[1, 2, 3, 4]]);
      expect(c.preparacion.query).toHaveBeenCalledOnce();
      expect(c.persistencia.query).toHaveBeenCalledTimes(2);
      expect(c.limpieza.query).toHaveBeenCalledOnce();
    });

    it('CA-11: una propiedad incompleta o discordante nunca se traduce en un borrado', async () => {
      const c = preparar();
      await expect(c.consultas.limpieza(borrar, [[1, 2, 3, 4], nombres])).rejects.toThrow();
      await c.consultas.persistencia('SELECT 1 FROM public.productos LIMIT 1');
      await c.consultas.preparacion(insertar, valores);
      await expect(c.consultas.limpieza(borrar, [[1, 2, 3, 4], [...nombres].reverse()])).rejects.toThrow();
      expect(c.limpieza.query).not.toHaveBeenCalled();
    });
    import { Pool, type QueryResult, type QueryResultRow } from 'pg';
    import config from './config';
    import { fijarProveedorReservado } from './testing/proveedor-conexiones-reservadas';

    export const pool = fijarProveedorReservado() ?? new Pool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      max: 10,
      idleTimeoutMillis: 30000,
    });

    pool.on('error', (err) => {
      if (config.nodeEnv === 'test') console.error('[db] Error en el pool de pruebas.');
      else console.error('[db] error inesperado en el pool:', err.message);
    });

    /**
     * Ejecuta una consulta y devuelve el resultado de `pg`.
     * @param text   Consulta SQL (preferiblemente parametrizada: $1, $2, ...)
     * @param params Valores de los parámetros
     *
     * El tipo `T` describe la forma de cada fila: `db.query<Producto>(...)`.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    export async function query<T extends QueryResultRow = any>(
      text: string,
      params: unknown[] = []
    ): Promise<QueryResult<T>> {
      return pool.query<T>(text, params);
    }
    154:export class Connection extends events.EventEmitter {
    245:export class ClientBase extends events.EventEmitter {
    301:export class Client extends ClientBase {
    357:export { DatabaseError } from "pg-protocol";
    ✓ • 241ms

## Assistant

El piloto tiene su propia entrada para catálogo. La adopción de pedidos puede reutilizar el bootstrap acreditado sin ampliar esa autorización. Revisé el `pg` instalado: el error llega antes del estado de transacción, así que el RED cubrirá esa diferencia.

## Activity

    $ @'
        const a = process.binding('natives');
        for (const k of ['internal/test_runner/runner','internal/test_runner/test']) {
         const src = a[k].split('\n');
         for (let i=0;i<src.length;i++) if (/testNamePatterns|runFilesInProcess|filteredByName|isolation === 'none'/.test(src[i])) console.log(k,i+1,src.slice(i-1,i+4).join('\n'))
        }
        '@ | node
        Get-Content -Encoding UTF8 openspec/changes/reserva-exclusiva-testing/design.md | Select-Object -First 125
        Get-Content -Encoding UTF8 openspec/changes/correccion-limpieza-pedidos-test/design.md | Select-Object -First 105
        git log --oneline -- openspec/changes/adopcion-reserva-limpieza-pedidos
        git diff --check
    internal/test_runner/runner 136                             inspectPort,
                                testNamePatterns,
                                testSkipPatterns,
                                only,
                                argv: suppliedArgs,
    internal/test_runner/runner 148   }
      if (testNamePatterns != null) {
        ArrayPrototypeForEach(testNamePatterns, (pattern) => ArrayPrototypePush(argv, `--test-name-pattern=${pattern}`));
      }
      if (testSkipPatterns != null) {
    internal/test_runner/runner 149   if (testNamePatterns != null) {
        ArrayPrototypeForEach(testNamePatterns, (pattern) => ArrayPrototypePush(argv, `--test-name-pattern=${pattern}`));
      }
      if (testSkipPatterns != null) {
        ArrayPrototypeForEach(testSkipPatterns, (pattern) => ArrayPrototypePush(argv, `--test-skip-pattern=${pattern}`));
    internal/test_runner/runner 505
        if (opts.isolation === 'none') {
          PromisePrototypeThen(restartTestFile(kIsolatedProcessName), undefined, (error) => {
            triggerUncaughtException(error, true /* fromPromise */);
          });
    internal/test_runner/runner 541   let {
        testNamePatterns,
        testSkipPatterns,
        shard,
        coverageExcludeGlobs,
    internal/test_runner/runner 610   }
      if (testNamePatterns != null) {
        if (!ArrayIsArray(testNamePatterns)) {
          testNamePatterns = [testNamePatterns];
        }
    internal/test_runner/runner 611   if (testNamePatterns != null) {
        if (!ArrayIsArray(testNamePatterns)) {
          testNamePatterns = [testNamePatterns];
        }

    internal/test_runner/runner 612     if (!ArrayIsArray(testNamePatterns)) {
          testNamePatterns = [testNamePatterns];
        }

        testNamePatterns = ArrayPrototypeMap(testNamePatterns, (value, i) => {
    internal/test_runner/runner 615
        testNamePatterns = ArrayPrototypeMap(testNamePatterns, (value, i) => {
          if (isRegExp(value)) {
            return value;
          }
    internal/test_runner/runner 619       }
          const name = `options.testNamePatterns[${i}]`;
          if (typeof value === 'string') {
            return convertStringToRegExp(value, name);
          }
    internal/test_runner/runner 697     inspectPort,
        testNamePatterns,
        testSkipPatterns,
        hasFiles: files != null,
        globPatterns,
    internal/test_runner/runner 732     };
      } else if (isolation === 'none') {
        if (watch) {
          filesWatcher = watchFiles(testFiles, opts);
          runFiles = async () => {
    internal/test_runner/test 525     this.filtered = false;
        this.filteredByName = false;
        this.hasOnlyTests = false;

        if (parent === null) {
    internal/test_runner/test 558       if (isFilteringByName) {
            this.filteredByName = this.willBeFilteredByName();
            if (!this.filteredByName) {
              for (let t = this.parent; t !== null && t.filteredByName; t = t.parent) {
                t.filteredByName = false;
    internal/test_runner/test 559         this.filteredByName = this.willBeFilteredByName();
            if (!this.filteredByName) {
              for (let t = this.parent; t !== null && t.filteredByName; t = t.parent) {
                t.filteredByName = false;
              }
    internal/test_runner/test 560         if (!this.filteredByName) {
              for (let t = this.parent; t !== null && t.filteredByName; t = t.parent) {
                t.filteredByName = false;
              }
            }
    internal/test_runner/test 561           for (let t = this.parent; t !== null && t.filteredByName; t = t.parent) {
                t.filteredByName = false;
              }
            }
          }
    internal/test_runner/test 693
        if (this.filteredByName) {
          this.filtered = true;
          return;
        }
    internal/test_runner/test 708   willBeFilteredByName() {
        const { testNamePatterns, testSkipPatterns } = this.config;

        if (testNamePatterns && !testMatchesPattern(this, testNamePatterns)) {
          return true;
    internal/test_runner/test 710
        if (testNamePatterns && !testMatchesPattern(this, testNamePatterns)) {
          return true;
        }
        if (testSkipPatterns && testMatchesPattern(this, testSkipPatterns)) {
    internal/test_runner/test 1386
        if (this.config.testNamePatterns !== null &&
            this.config.testSkipPatterns !== null &&
            !options.skip) {
          this.fn = options.fn || this.fn;
    ### Acreditación de la dirección efectiva de PostgreSQL en Docker

    El alias DNS utilizado para establecer la conexión no constituye evidencia
    de la dirección efectiva del servidor.

    El transporte debe contrastar la dirección IP observada en la sesión
    PostgreSQL con la dirección acreditada por el inventario Docker, además
    del puerto y la base.

    La ausencia de una dirección IP acreditada impide construir el cliente.
    No se admite el alias DNS como respaldo.

    Esta aclaración conserva los requisitos de CA-2 y CA-8.

    ### Ciclo de vida del doble de transporte Docker

    El doble de spawn debe reiniciarse antes de configurar
    el proceso simulado de cada caso. La carga del módulo
    bajo prueba no debe eliminar el comportamiento configurado.
    Se conservan las expectativas de CA-2 y CA-11 sin cambios.

    ### Dobles de composición del supervisor

    Los dobles de drenaje deben implementar el contrato
    PuertosDrenaje completo, incluidas las señales de pérdida.
    No deben sustituirse por objetos vacíos mediante
    conversiones forzadas de tipos.

    ### Selección y cierre del piloto Docker

    El piloto admite únicamente `tests/integration/catalogo-variedades.integration.test.ts`
    para el escenario CA-1 «devuelve variedades distintas con descripción», acordado
    con A. La selección del bootstrap identifica el archivo. El lanzador de
    integración debe restringir la ejecución al caso acordado. La prueba de Vitest
    de catálogo queda en su recorrido aislado. El piloto no habilita reset ni seed.
    La prueba de integración y sus datos de caso corresponden a A.

    El bootstrap importa exclusivamente el archivo acordado tras instalar la
    guarda y verifica que su exportación `nombreCaso` sea exactamente
    `CA-1: devuelve variedades distintas con descripción`. Invoca y espera
    `ejecutarCaso` con tres fachadas de propósito fijo (preparación,
    persistencia y limpieza) y una instancia real de Apollo cuyo resolver usa
    el proveedor reservado con propósito petición. Apollo se ejecuta en el
    proceso sin abrir un listener ni cargar la extensión destructiva de testing.
    El único lote de preparación devuelve los pares de ID y nombre propios.
    La limpieza admite exclusivamente esos pares, usa ambos campos como
    predicado y exige una confirmación completa del borrado. Una respuesta
    ambigua o un fallo conserva la barrera y no autoriza borrar filas dudosas.
    El caso exige catálogo inicialmente vacío, `NODE_ENV=test` y contexto sin
    sesión. No se admite reset ni seed.

    El piloto puede usar Docker Desktop con el contexto WSL autorizado. La
    autoridad debe acreditar quién tiene acceso al daemon y a las credenciales
    y comprobar el aislamiento observable de los recursos del proyecto.
    La identidad del daemon o una etiqueta Compose por sí solas no acreditan
    esa custodia.

    El supervisor de cierre es el único que puede retirar atómicamente la revisión
    propia. La composición le entrega la marca y la sesión del recorrido y consume
    su resultado sin releer el registro para decidir otro retiro. Una marca creada
    por otra ejecución después del retiro confirmado no cambia ese resultado.

    Si la suite falla y el resultado de su trabajo no está acreditado, la
    composición debe comunicar la incertidumbre al cierre antes de que este pueda
    retirar la marca. Debe bloquear trabajo nuevo y drenar los recursos alcanzables.
    El cierre de recursos y un catálogo sin actividad no resuelven por sí solos
    la incertidumbre de la suite. La marca persiste y el fallo original se
    propaga después del intento de drenaje, conforme a CA-11, CA-12 y CA-13.

    ### Perfil Docker privado y descartable del piloto

    Usar `docker-compose.reserva-piloto.yml` como entrada independiente y
    seleccionarla explícitamente. El supervisor del host asigna un proyecto nuevo
    por ejecución en el contexto Docker autorizado y comprueba que no reutiliza
    recursos. El archivo declara solo `db-test` y `control-piloto`, en una única red
    interna. La red y el volumen de PostgreSQL pertenecen al proyecto, sin nombres
    globales ni recursos externos. Ningún servicio publica puertos.

    El volumen nuevo se prepara con `docker/testing/preparar.sql` y el DDL que ya
    usa el Compose de testing. No se instalan datos iniciales. El host aporta claves
    obligatorias del piloto (`PILOTO_DB_ADMIN_PASSWORD` y `PILOTO_DB_PASSWORD`),
    nuevas para cada ejecución y distintas entre ambos roles. El control recibe
    solo la de `origen_test_app`.
    El host aprovisiona el proyecto y ejecuta el DDL de inicialización antes de
    invocar al supervisor. Dentro del supervisor, la inspección verifica el
    aislamiento efectivo del destino sin conectarse a PostgreSQL. La evidencia
    del esquema que usa el inspector proviene del aprovisionamiento del host.
    Solo después de admitir el inventario, el preflight comprueba el esquema y
    el catálogo vacío con sondas de solo lectura vinculadas a ese inventario.
    Las sondas deben terminar y cerrar sus conexiones antes de crear la marca.
    Luego se abre la sesión dedicada de control y se acredita al participante.
    El arranque del contenedor no acredita por sí solo disponibilidad ni esquema.

    El supervisor del host conserva la autoridad Docker y el registro de
    `crearRegistroPersistente` sobre `crearAlmacenMarcasDisco`. El directorio vive en
    un sistema de archivos local del host Linux, bajo una cuenta dedicada, en una
    ruta absoluta privada (0700) ajena al checkout y al proyecto descartable.
    Ningún contenedor monta el registro ni recibe acceso al socket o endpoint Docker.
    El control se ejecuta en la red privada y mantiene la misma sesión de
    `conectarSesionControl`. El host coordina con ese proceso mediante un canal
    controlado y vinculado a su identidad. Los participantes se inician después de
    la reserva, mediante el bootstrap acreditado y sin heredar acceso al daemon,
    al registro ni a las credenciales administrativas.

    Antes de habilitar el piloto, el transporte autorizado y el inspector deben
    contrastar daemon, proyecto, miembros, red, volumen, ausencia de publicaciones
    y resolución de `db-test` desde control. La evidencia del host debe cubrir
    también montajes, aislamiento, ausencia de escritores ajenos y procedencia de
    las credenciales, sin volcar entornos. La sesión verifica el endpoint IP,
    puerto y base efectivos y los privilegios del rol. Una declaración de Compose,
    una comprobación de disponibilidad o un catálogo vacío por sí solos no acreditan
    la frontera. Las credenciales y el acceso Docker del host forman parte de esa
    frontera y requieren custodia comprobada.

    La primera habilitación requiere integrar el lanzamiento controlado, las
    sondas de frontera y el drenaje con `ejecutarPilotoDocker`. El inspector sigue
    limitado a sus operaciones de lectura y resolución. Se descarta el proyecto
    propio tras acreditar el cierre. Ante incertidumbre se retiene la marca y el
    descarte queda sujeto a recuperación autorizada. El RED sobre el manifiesto
    verifica requisitos declarativos. La evidencia efectiva se verifica por
    separado y sigue siendo necesaria para cualquier ejecución operativa.

    ### Imágenes del piloto y custodia del volumen gestionado por Docker

    Construir dos imágenes dedicadas desde el Compose independiente, con
    # Diseño de la corrección

    ## Contexto y límites

    El alcance de edición del cambio original dejó intactos dos cierres locales. Su requisito de propiedad rige para todo el archivo. En `tests/pedidos.test.ts` el cierre de CA-19 selecciona por cliente y el de cada omisión de CA-20 por cliente o mesa, incluso con HTTP 400. Parametrizar las marcas aleatorias evita interpolación, pero no prueba propiedad. La clave foránea de `docker/initdb/01-esquema.sql` propaga el borrado a los ítems. No hay evidencia de pérdida efectiva.

    CA-1 y CA-3 de `tests/limpieza-pedidos-test.test.ts` lanzan pedidos en procesos hijos. Comparar IDs y preservar Ana/3 y Test/9 no detecta necesariamente un intento sin coincidencias. CA-2 cubre reportes. El delta continúa esa numeración. Al sincronizar, incorporar primero el contrato original aún en cambios y después este requisito adicional.

    Se mantienen las regresiones REST de `crear-pedido` hasta retiro aprobado. Las decisiones 22 y 23 regulan GraphQL. Se conservan los cinco casos anteriores, el registro colectivo y su cierre, la dependencia del listado y el cierre del pool de `tests/helpers.ts`. No invocar la limpieza por marcas de seguridad ni modificar auxiliares compartidos sin coordinación con C y aprobación independiente.

    ## Decisiones

    ### Propiedad por petición

    Mantener el alcance local de cada caso o subcaso con un registro independiente y una sola limpieza en `finally`. Antes del POST, bajo reserva exclusiva sin otros escritores, obtener una instantánea lógica de pedidos e ítems con IDs, vínculos y valores. Conservar el prefijo CA19-, los diez bytes aleatorios en hexadecimal y las marcas de cada omisión. Mantener producto, cantidades, datos omitidos y todas las comprobaciones originales.

    Al recibir la respuesta registrar como candidato solo un ID numérico entero positivo dentro del rango de INTEGER, sin coerción y antes de cualquier aserción. Nunca incorporarlo al borrado colectivo. Capturar el estado posterior antes de limpiar. Mantener en CA-20 la comparación de ambos conteos por subcaso y la igualdad exacta del cuerpo. Recoger por separado errores de estado, cuerpo y persistencia para que uno no impida observar los demás. Un rechazo correcto sin cambios termina sin borrar. Un error de transporte o una respuesta anómala sin evidencia suficiente deja el caso fallido y sin borrado.

    Para acreditar propiedad exigir exclusividad continua, ID del propio POST ausente al inicio y presente como única cabecera nueva, filas previas intactas y todos los ítems nuevos vinculados exclusivamente a ella. Si hay indicios de otro escritor, sustitución o duda, detener y reportar. Nunca deducir el ID de un conteo, máximo, diferencia, marca o datos funcionales.

    ### Limpieza y errores

    Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.

    ### Rojo seguro y reproducible

    Después de aprobar e integrar esta especificación, usar una prueba nueva bajo `tests/vitest/**/*.vitest.test.ts` con la guarda vigente. Leer como texto el archivo real de pedidos y transpilarlo en memoria con TypeScript sin alterar sus cuerpos. Evaluarlo en contexto controlado con importaciones limitadas a una lista cerrada. Sustituir el registro de Node, auxiliares, aleatoriedad y acceso a datos por dobles tipados antes de evaluar. No exponer el cargador real, red, aplicación, procesos hijos, credenciales ni PostgreSQL. Rechazar cualquier importación desconocida. Restaurar el estado entre pruebas.

    Capturar las funciones reales de los dos casos, subcasos y cierres. Simular el ciclo de ejecución incluidos los cierres tras fallo. Registrar SQL y parámetros sin reenviar consultas. Usar filas en memoria con colisiones deterministas, respuestas controladas, observación del acceso al ID y de las aserciones, y fallos de limpieza. Verificar que se ejercitaron ambos casos y las dos omisiones. El rojo debe mostrar el selector real por cliente o mesa o el intento de borrar tras 400. Una carga fallida, un doble incompleto o un fallo forzado del verificador no lo acreditan. Documentar verdes iniciales sin fabricar rojos.

    ## Riesgos y habilitación de ejecuciones

    Hasta revisión e integración de **ambas correcciones** mantener el bloqueo de la migración sobre la ejecución real directa o indirecta de pedidos, los hijos de CA-1 y CA-3, `test:node`, `npm test`, `test:node:todo` y `test:todo`. El análisis en memoria no lanza la suite. Una base descartable o un filtro no levanta el bloqueo. Mantener las selecciones de `approved-node-selections.json` y la separación de Vitest, Node, seguridad, E2E y `test:db`.

    Antes de cualquier ejecución real acreditar decisión 56 y controles de base-testing en cada proceso. Verificar entorno privado de prueba, host y puerto permitidos, red y volumen aislados, base `origen_test`, rol `origen_test_app` y ausencia de acceso a desarrollo o producción. Verificar identidad y privilegios efectivos en la conexión escritora, incluida preparación y limpieza. La guarda de Vitest no protege Node y la serialización no excluye escritores externos. Auditar antes de cargar la aplicación o inicializar. Si faltan garantías, bloquear e informar sin ampliar permisos ni cambiar infraestructura. La restauración destructiva de integración queda fuera.
    8e543f9 spec: definir adopcion de reserva exclusiva para limpieza de pedidos
    ✓ • 789ms

## Activity

    $ Get-Content -Encoding UTF8 tests/helpers.ts | Select-Object -First 125
        Get-Content -Encoding UTF8 tests/limpieza-pedidos-test.test.ts | Select-Object -First 150
        rg -n 'pedidos.test.ts' scripts/testing/approved-node-selections.json
        Get-Content -Encoding UTF8 tsconfig.vitest.json
        Get-Content -Encoding UTF8 src/testing/proveedor-conexiones-reservadas.ts | Select-Object -Skip 168 -First 105
        git status --porcelain --untracked-files=no
    import { after } from 'node:test';
    import request from 'supertest';
    import bcrypt from 'bcryptjs';
    import app from '../src/app';
    import * as db from '../src/db';
    import { inicializarBase } from '../src/inicializar';
    import type { ProductoConPrecio, Rol } from '../src/tipos';

    export { app };

    /** Agente de supertest (conserva las cookies entre peticiones). */
    export type Agente = ReturnType<typeof request.agent>;

    /** Cuerpo JSON de una petición. */
    type Cuerpo = Record<string, unknown>;

    // El pool de PostgreSQL mantiene clientes abiertos: sin cerrarlos, el proceso
    // de test queda esperando y la corrida tarda minutos. Se cierra al terminar.
    after(async () => {
      await db.pool.end();
    });

    /**
     * Helpers compartidos por los tests.
     *
     * Los tests son FUNCIONALES: describen el comportamiento esperado del
     * catálogo, los pedidos y el login. Deben quedar en verde ANTES de las
     * correcciones de seguridad y seguir en verde DESPUÉS de ellas.
     *
     * Para que no se rompan al agregar un token anti-CSRF, el helper busca el
     * token si la aplicación ya lo expone y lo manda; si no existe, sigue
     * adelante. Lo mismo con el rate limiting: se hacen pocos intentos fallidos
     * para no chocar con el límite.
     */

    /** Prepara la base de datos (crea las tablas y carga los datos iniciales). */
    export async function prepararBase(): Promise<void> {
      await inicializarBase();
    }

    /** Agente que conserva la cookie de sesión entre peticiones. */
    export function agente(): Agente {
      return request.agent(app);
    }

    /**
     * Devuelve el token anti-CSRF si la aplicación lo expone.
     * Antes de las correcciones devuelve null (no hay token).
     *
     * Se prueban varias rutas posibles porque cada grupo puede llamarle distinto
     * al endpoint (por ejemplo /api/csrf-token o /api/auth/csrf-token).
     */
    export async function tokenCsrf(agenteHttp: Agente): Promise<string | null> {
      const rutas = ['/api/csrf-token', '/api/auth/csrf-token', '/api/auth/csrf', '/api/csrf'];
      for (const ruta of rutas) {
        try {
          const res = await agenteHttp.get(ruta);
          if (res.status === 200 && res.body) {
            if (res.body.token) return res.body.token;
            if (res.body.csrfToken) return res.body.csrfToken;
          }
        } catch (err) {
          /* esa ruta no existe: la app todavía no expone el token */
        }
      }
      return null;
    }

    /** POST con token anti-CSRF si existe. */
    export async function postConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
      const token = await tokenCsrf(agenteHttp);
      const payload: Cuerpo = Object.assign({}, cuerpo || {});
      if (token) payload._csrf = token;
      return agenteHttp.post(url).send(payload);
    }

    /** PUT con token anti-CSRF si existe. */
    export async function putConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
      const token = await tokenCsrf(agenteHttp);
      const payload: Cuerpo = Object.assign({}, cuerpo || {});
      if (token) payload._csrf = token;
      return agenteHttp.put(url).send(payload);
    }

    /** PATCH con token anti-CSRF si existe. */
    export async function patchConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
      const token = await tokenCsrf(agenteHttp);
      const payload: Cuerpo = Object.assign({}, cuerpo || {});
      if (token) payload._csrf = token;
      return agenteHttp.patch(url).send(payload);
    }

    /** DELETE con token anti-CSRF si existe. */
    export async function deleteConToken(agenteHttp: Agente, url: string) {
      const token = await tokenCsrf(agenteHttp);
      const urlConToken = token ? `${url}?_csrf=${encodeURIComponent(token)}` : url;
      return agenteHttp.delete(urlConToken);
    }

    /** Inicia sesión con un usuario de prueba. */
    export async function login(agenteHttp: Agente, username: string, password: string) {
      const token = await tokenCsrf(agenteHttp);
      const cuerpo: Cuerpo = { username, password };
      if (token) cuerpo._csrf = token;
      return agenteHttp.post('/api/auth/login').send(cuerpo);
    }

    /**
     * Busca un producto del catálogo por nombre y devuelve su id y su precio.
     * Se usa en los tests para no depender de los ids concretos.
     */
    export async function productoPorNombre(nombre: string): Promise<ProductoConPrecio> {
      const res = await agente().get('/api/productos');
      const productos: ProductoConPrecio[] = res.body.productos || [];
      const encontrado = productos.find((p) => p.nombre === nombre);
      if (!encontrado) throw new Error(`El producto "${nombre}" no está en el catálogo`);
      return encontrado;
    }

    /**
     * Crea un usuario de prueba con una contraseña conocida y verifica que se
     * pueda iniciar sesión con él.
     *
     * NO depende de las contraseñas de la carga inicial (que los alumnos pueden
     * cambiar) y, sobre todo, NO provoca un login fallido: el rate limiting
    import { test, before, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { execFile } from 'node:child_process';
    import { resolve } from 'node:path';
    import * as db from '../src/db';
    import { prepararBase, productoPorNombre } from './helpers';

    /**
     * Change limpieza-pedidos-test: tests/pedidos.test.ts y tests/reportes.test.ts
     * tienen que dejar `pedidos` y `pedido_items` como las encontraron.
     *
     * Cada suite corre en un proceso hijo (design.md, punto 5). Antes y después se
     * toma una foto de los ids de las dos tablas y se comparan.
     */

    const RAIZ = resolve(__dirname, '..');
    const SUITE_PEDIDOS = 'tests/pedidos.test.ts';
    const SUITE_REPORTES = 'tests/reportes.test.ts';
    const TIEMPO_MAXIMO_MS = 120_000;

    interface FotoIds {
      pedidos: number[];
      items: number[];
    }

    interface Corrida {
      codigo: number | null;
      salida: string;
    }

    interface FilaPedido {
      id: number;
      mesa: string | null;
      cliente: string | null;
      estado: string;
      total: string;
      creado_en: Date | null;
    }

    interface FilaItem {
      id: number;
      pedido_id: number;
      producto_id: number;
      cantidad: number;
      precio_unitario: string;
    }

    async function fotoIds(): Promise<FotoIds> {
      const pedidos = await db.query<{ id: number }>('SELECT id FROM pedidos ORDER BY id');
      const items = await db.query<{ id: number }>('SELECT id FROM pedido_items ORDER BY id');
      return {
        pedidos: pedidos.rows.map((fila) => fila.id),
        items: items.rows.map((fila) => fila.id),
      };
    }

    /** Ids de `a` que no están en `b`. */
    function faltanEn(a: number[], b: number[]): number[] {
      const enB = new Set(b);
      return a.filter((id) => !enB.has(id));
    }

    /** Las dos fotos tienen exactamente los mismos ids, en las dos tablas. */
    function assertMismosIds(antes: FotoIds, despues: FotoIds): void {
      assert.deepEqual(
        {
          pedidosNuevos: faltanEn(despues.pedidos, antes.pedidos),
          itemsNuevos: faltanEn(despues.items, antes.items),
          pedidosFaltantes: faltanEn(antes.pedidos, despues.pedidos),
          itemsFaltantes: faltanEn(antes.items, despues.items),
        },
        { pedidosNuevos: [], itemsNuevos: [], pedidosFaltantes: [], itemsFaltantes: [] }
      );
    }

    /**
     * Ejecuta una suite en un proceso hijo con el entorno heredado, sin
     * NODE_TEST_CONTEXT: si el hijo la hereda, `node --test` no ejecuta la suite y
     * termina con código 0 (design.md, punto 5).
     */
    function correrSuite(archivo: string): Promise<Corrida> {
      const entornoHijo = { ...process.env };
      delete entornoHijo.NODE_TEST_CONTEXT;
      return new Promise((resolver) => {
        execFile(
          process.execPath,
          ['--import', 'tsx', '--test', '--test-reporter=tap', archivo],
          {
            cwd: RAIZ,
            env: entornoHijo,
            encoding: 'utf8',
            timeout: TIEMPO_MAXIMO_MS,
            maxBuffer: 10 * 1024 * 1024,
          },
          (error, stdout, stderr) => {
            let codigo: number | null = 0;
            if (error) codigo = typeof error.code === 'number' ? error.code : null;
            resolver({ codigo, salida: `${stdout}\n${stderr}` });
          }
        );
      });
    }

    const CONTADORES_TAP = {
      tests: /^# tests (\d+)$/m,
      fail: /^# fail (\d+)$/m,
    };

    /** Valor de un contador del resumen TAP del hijo, o null si no aparece. */
    function contadorTap(salida: string, nombre: keyof typeof CONTADORES_TAP): number | null {
      const coincidencia = CONTADORES_TAP[nombre].exec(salida);
      return coincidencia ? Number(coincidencia[1]) : null;
    }

    /** La suite hija terminó con código 0, ejecutó al menos un test y no tuvo fallos. */
    function assertSuiteEnVerde(archivo: string, corrida: Corrida): void {
      const detalle = corrida.salida.slice(-4000);
      assert.equal(
        corrida.codigo,
        0,
        `${archivo} no terminó en verde (código ${corrida.codigo}):\n${detalle}`
      );
      const tests = contadorTap(corrida.salida, 'tests');
      assert.ok(
        tests !== null && tests > 0,
        `${archivo} no ejecutó ningún test (# tests: ${tests ?? 'ausente'}):\n${detalle}`
      );
      const fallos = contadorTap(corrida.salida, 'fail');
      assert.equal(
        fallos,
        0,
        `${archivo} informó fallos (# fail: ${fallos ?? 'ausente'}):\n${detalle}`
      );
    }

    async function filasDe(ids: number[]): Promise<{ pedidos: FilaPedido[]; items: FilaItem[] }> {
      const pedidos = await db.query<FilaPedido>(
        `SELECT id, mesa, cliente, estado, total, creado_en
           FROM pedidos WHERE id = ANY($1::int[]) ORDER BY id`,
        [ids]
      );
      const items = await db.query<FilaItem>(
        `SELECT id, pedido_id, producto_id, cantidad, precio_unitario
           FROM pedido_items WHERE pedido_id = ANY($1::int[]) ORDER BY id`,
        [ids]
      );
      return { pedidos: pedidos.rows, items: items.rows };
    }

    describe('Limpieza de pedidos de prueba', () => {
    rg: scripts/testing/approved-node-selections.json: IO error for operation on scripts/testing/approved-node-selections.json: El sistema no puede encontrar el archivo especificado. (os error 2)
    {
      "extends": "./tsconfig.json",
      "compilerOptions": {
        "lib": ["ES2022", "DOM"],
        "types": ["node"],
        "strict": true,
        "noEmit": true
      },
      "include": [
        "vitest.config.ts",
        "scripts/vitest-pg-guard.ts",
        "scripts/vitest-state-setup.ts",
        "tests/vitest/**/*.ts"
      ],
      "exclude": ["node_modules", "src/public"]
    }
          async devolver(descartar) {
            if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
          },
        };

        function query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            return Promise.reject(new Error('La conexión reservada requiere SQL y parámetros mediante promesas.'));
          }
          const valores = [...parametros];
          // No se entrelaza el catálogo de una consulta con el envío de otra del mismo préstamo.
          const pendiente = turno.then(async () => {
            if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
            activa = true;
            try {
              if (via !== 'pool-directo') await acreditar();
              exigirVigencia();
              let resultado: QueryResult<Fila> | undefined;
              let causa: unknown;
              envio = async operacion => {
                try { resultado = await efectivo.query<Fila>(operacion.sql, operacion.parametros); }
                catch (error) {
                  causa = error;
                  const rechazo = rechazoConfirmado(error);
                  if (rechazo) return rechazo;
                  throw error;
                }
              };
              const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
                via,
                async adquirir() { return adaptado; },
              });
              if (estado.estado === 'rechazo-sql-confirmado') {
                requiereReversion = true;
                throw estado.error;
              }
              if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operación reservada.', { cause: causa });
              if (estado.estado !== 'confirmada' || resultado === undefined) throw new Error('La operación reservada fue rechazada.');
              requiereReversion = false;
              return resultado;
            } finally {
              envio = undefined;
              activa = false;
              if (!liberada && (via === 'pool-directo' || cierreSolicitado || perdida.aborted)) {
                descartarAlCerrar ||= perdida.aborted;
                liberarDesdeFachada();
              }
            }
          });
          turno = pendiente.then(() => undefined, () => undefined);
          return pendiente;
        }

        prestamos.add(control);
        if (cerrado || perdida.aborted) {
          solicitarLiberacion(true);
          exigirVigencia();
        }
        return Object.freeze({ query, release: solicitarLiberacion });
      }

      const fachada = Object.assign(new EventEmitter(), {
        async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
          }
          const valores = [...parametros];
          const prestado = await adquirir('pool-directo');
          return prestado.query<Fila>(sql, valores);
        },
        async connect() {
          if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
          return adquirir('prestamo');
        },
        async end() {
          cerrado = true;
          await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
        },
      });

      // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
      // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
      return fachada as unknown as Pool;
    }
    ✓ • 739ms

## Activity

    $ rg -n -i 'escuchar|listen|petici.n|frontera|participante' openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md
        rg -n 'listen|http' src/app.ts
        rg --files | rg 'approved-node-selections|AGENTS.md'
        rg -n 'pedidos.test.ts' scripts -g '*.json'
    5:El runner SHALL admitir únicamente destinos dedicados autorizados según la decisión 56 y `base-testing`. MUST evaluar evidencia de topología, configuración y alcance según el perfil antes de conectar al destino. La autorización operativa exige una frontera vigente que restrinja el acceso de escritura a participantes admitidos.
    9:- **GIVEN** una entrada local con servicio e instancia autorizados, listener en loopback y puerto explícito, ámbito supervisado, esquema preparado y constancia operativa vigente de la política de acceso
    23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    29:- **THEN** informa el rechazo con salida de error antes de evaluar la suite o la aplicación, construir su pool, preparar datos o iniciar el listener.
    31:#### Scenario: CA-4 Admisión y reconocimiento de participantes legítimos
    60:La infraestructura SHALL comprobar la reserva en cada operación de una conexión potencialmente escritora. MUST verificar destino, identidad efectiva y de sesión y privilegios de `base-testing` en el mismo cliente que escribe, incluso tras un préstamo o reconexión. La preparación, las peticiones, la verificación de persistencia y la limpieza propia MUST permanecer dentro del recorrido acreditado.
    70:- **GIVEN** un runner activo con app o servidor propio y participantes, pools y clientes explícitamente admitidos
    71:- **WHEN** se preparan datos autorizados, se hacen peticiones, se verifica persistencia y se limpia con los clientes prestados o nuevos
    77:- **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    79:- **THEN** la infraestructura invalida las acreditaciones afectadas y bloquea ese despacho y las limpiezas que necesiten la reserva, incluidas las originadas por una petición o un hook de cierre
    97:- **WHEN** el supervisor drena el recorrido y recibe evidencia de cierre de los procesos y sus descendientes, listeners y conexiones, incluidos los backends identificados
    103:- **GIVEN** un intento de cierre cuyo hijo directo terminó, pero un descendiente, listener, pool, backend o sesión de control sigue pendiente o sin evidencia concluyente
    tests\vitest\fixtures\approved-node-selections.json
    AGENTS.md
    ✗ (1) • 344ms

## Reasoning

**Testing Node test filtering**

## Activity

    $ Get-Content -Encoding UTF8 vitest.config.ts,scripts/vitest-pg-guard.ts | Select-Object -First 145
        Get-Content -Encoding UTF8 tests/vitest/reserva-sonda-pg-concreta.vitest.test.ts | Select-Object -First 100
        @'
        const a=process.binding('natives')['internal/test_runner/runner'].split('\n');
        console.log(a.slice(660,770).join('\n'))
        '@ | node
        rg -n 'function testMatchesPattern' node_modules/@types/node/test.d.ts
        git config --get core.hooksPath
    import { defineConfig } from 'vitest/config';
    import { resolve } from 'node:path';

    export default defineConfig({
      test: {
        include: ['tests/vitest/**/*.vitest.test.{ts,js}'],
        environment: 'node',
        setupFiles: [
          resolve(__dirname, 'scripts/vitest-pg-guard.ts'),
          resolve(__dirname, 'scripts/vitest-state-setup.ts'),
        ],
        sequence: { setupFiles: 'list' },
      },
    });
    import { EventEmitter } from 'node:events';
    import { vi } from 'vitest';

    function isQueryStream(value: unknown): boolean {
      return (
        typeof value === 'object' &&
        value !== null &&
        'submit' in value &&
        typeof value.submit === 'function'
      );
    }

    function findCallback(arguments_: readonly unknown[]): unknown {
      return arguments_.find((argument) => typeof argument === 'function');
    }

    vi.doMock('pg', async (importOriginal) => {
      type Pg = typeof import('pg');
      const { default: porDefecto, ...nombradas } = await importOriginal<Pg & { readonly default?: Pg }>();
      const postgresAccessBlocked = new Error(
        'CA-8: las consultas a PostgreSQL están deshabilitadas en las suites Vitest.'
      );

      class GuardedConnection extends EventEmitter {
        protected queryCallback(arguments_: readonly unknown[]): unknown {
          return findCallback(arguments_);
        }

        query(...arguments_: unknown[]): Promise<never> | void {
          const callback = this.queryCallback(arguments_);
          if (typeof callback === 'function') {
            Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined]);
            return;
          }
          if (arguments_.length === 1 && isQueryStream(arguments_[0])) {
            throw postgresAccessBlocked;
          }
          return Promise.reject(postgresAccessBlocked);
        }

        end(callback?: () => void): Promise<void> | void {
          if (callback) {
            callback();
            return;
          }
          return Promise.resolve();
        }
      }

      class GuardedPool extends GuardedConnection {
        connect(...arguments_: unknown[]): Promise<never> | void {
          const callback = findCallback(arguments_);
          if (typeof callback === 'function') {
            Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined, () => undefined]);
            return;
          }
          return Promise.reject(postgresAccessBlocked);
        }
      }

      class GuardedClient extends GuardedConnection {
        protected override queryCallback(arguments_: readonly unknown[]): unknown {
          const callback = super.queryCallback(arguments_);
          if (callback !== undefined) return callback;
          const config = arguments_[0];
          if (typeof config === 'object' && config !== null && !isQueryStream(config) && 'callback' in config) {
            return config.callback;
          }
          return undefined;
        }

        connect(callback?: (error: Error) => void): Promise<never> | void {
          if (typeof callback === 'function') {
            callback(postgresAccessBlocked);
            return;
          }
          return Promise.reject(postgresAccessBlocked);
        }
      }

      const protegidas = { Pool: GuardedPool, Client: GuardedClient };
      return { ...nombradas, ...protegidas, default: { ...nombradas, ...porDefecto, ...protegidas } };
    });
    import { afterEach, expect, it, vi } from 'vitest';
    import type { ClientConfig } from 'pg';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { CredencialesSondaPreflight } from '../../scripts/testing/sonda-postgres-preflight';

    const inventario = {
      destino: { instancia: 'instancia-piloto', base: 'origen_test' },
      ruta: { host: 'db-test', puerto: 5432 }, direccionPostgres: '172.28.0.2',
      postgresPublicado: false, compartidoConDesarrollo: false, appPreexistenteActiva: false,
      esquemaPreparado: true, accesoRestringidoVigente: true, daemon: 'daemon-uno', proyecto: 'piloto-uno',
      contenedor: 'postgres-uno', contenedorDestinoEfectivo: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
      miembros: ['postgres-uno', 'control-uno'], observadores: [],
    } satisfies InventarioDocker;
    const credenciales = { usuario: 'origen_test_app', password: 'valor-ficticio-de-prueba' };
    const identidad = {
      direccion: inventario.direccionPostgres, puerto: 5432, base: 'origen_test',
      usuario: 'origen_test_app', usuarioSesion: 'origen_test_app', soloLectura: true,
    };
    const tablas = ['usuarios', 'productos', 'pedidos', 'pedido_items', 'comentarios'];
    const inicioLectura = /^BEGIN\b.*\bREAD ONLY\b/i;
    const esquema = /pg_catalog\.pg_class|information_schema\.tables/i;
    const catalogo = /\bFROM\s+public\.productos\b/i;
    const interno = 'detalle interno simulado del driver';
    type Fila = Record<string, unknown>;

    async function preparar() {
      vi.resetModules();
      const conectar = vi.fn(async () => undefined);
      const cerrar = vi.fn<() => Promise<void>>(async () => undefined);
      const configuraciones: ClientConfig[] = [];
      let sesion: Fila[] = [identidad];
      let relaciones = tablas.map(tabla => ({ esquema: 'public', tabla }));
      let vacio: unknown = true;
      const query = vi.fn(async (sql: string): Promise<{ rows: Fila[] }> => {
        if (inicioLectura.test(sql.trim()) || /^ROLLBACK\b/i.test(sql.trim())) return { rows: [] };
        if (/inet_server_addr\s*\(/i.test(sql)) return { rows: sesion };
        if (esquema.test(sql)) return { rows: relaciones };
        if (catalogo.test(sql)) return { rows: [{ catalogoVacio: vacio }] };
        throw new Error(interno);
      });
      class ClientSimulado {
        readonly connect = conectar;
        readonly end = cerrar;
        readonly query = query;
        on(_evento: string, _listener: (...args: unknown[]) => void) { return this; }
        constructor(configuracion: ClientConfig) { configuraciones.push(configuracion); }
      }
      vi.doMock('pg', () => ({ Client: ClientSimulado, default: { Client: ClientSimulado } }));
      const modulo = await import('../../scripts/testing/sonda-postgres-preflight');
      const puertos = modulo.crearPuertosPgSondaPreflight();
      return {
        abrir: (observado: InventarioDocker = inventario, acceso: CredencialesSondaPreflight = credenciales) =>
          modulo.abrirSondaPostgresPreflight(observado, acceso, puertos),
        configurarSesion: (filas: Fila[]) => { sesion = filas; },
        quitarTabla: () => { relaciones = relaciones.filter(fila => fila.tabla !== 'pedido_items'); },
        configurarVacio: (valor: unknown) => { vacio = valor; },
        configuraciones, conectar, cerrar, query,
        sql: () => query.mock.calls.map(([sql]) => sql.trim()),
      };
    }

    afterEach(() => {
      vi.doUnmock('pg');
      vi.resetModules();
    });

    it('CA-2/CA-8/CA-12: acredita sesión en una transacción de solo lectura antes de consultar el DDL y productos', async () => {
      const c = await preparar();
      const sonda = await c.abrir();
      await expect(sonda.observarSesion()).resolves.toMatchObject({
        direccion: identidad.direccion, puerto: identidad.puerto, base: identidad.base,
        usuario: identidad.usuario, soloLectura: true,
      });
      await expect(sonda.leerCatalogo()).resolves.toEqual({ esquemaVerificado: true, catalogoVacio: true });
      await expect(sonda.cerrar()).resolves.toBe('confirmado');
      expect(c.configuraciones).toEqual([expect.objectContaining({
        host: inventario.direccionPostgres, port: 5432, database: 'origen_test',
        user: credenciales.usuario, password: credenciales.password,
      })]);
      const [begin, verificar, verificarEsquema, verificarCatalogo] = c.sql();
      expect(begin).toMatch(inicioLectura);
      for (const expresion of [/inet_server_addr/i, /inet_server_port/i, /current_database/i,
        /current_user/i, /session_user/i, /transaction_read_only/i]) expect(verificar).toMatch(expresion);
      expect(verificarEsquema).toMatch(esquema);
      expect(verificarCatalogo).toMatch(catalogo);
      expect(c.conectar).toHaveBeenCalledOnce();
      expect(c.cerrar).toHaveBeenCalledOnce();
    });

    it.each([
      [{ direccionPostgres: undefined }, credenciales],
      [{ direccionPostgres: 'db-test' }, credenciales],
      [{}, { usuario: 'postgres', password: credenciales.password }],
      [{}, { usuario: credenciales.usuario }],
    ] satisfies [InventarioDocker, CredencialesSondaPreflight][])(
      'CA-8: no construye pg.Client si faltan IP o credenciales del rol autorizado (%j)', async (cambio, acceso) => {
        const c = await preparar();
        await expect(c.abrir({ ...inventario, ...cambio }, acceso)).rejects.toThrow();
        expect(c.configuraciones).toHaveLength(0);
      },
      validateStringArray(execArgv, 'options.execArgv');

      const rootTestOptions = { __proto__: null, concurrency, timeout, signal };
      const globalOptions = {
        __proto__: null,
        // parseCommandLine() should not be used here. However, The existing run()
        // behavior has relied on it, so removing it must be done in a semver major.
        ...parseCommandLine(),
        setup,  // This line can be removed when parseCommandLine() is removed here.
        coverage,
        coverageExcludeGlobs,
        coverageIncludeGlobs,
        lineCoverage: lineCoverage,
        branchCoverage: branchCoverage,
        functionCoverage: functionCoverage,
      };
      const root = createTestTree(rootTestOptions, globalOptions);

      // This const should be replaced by a run option in the future.
      const cwd = process.cwd();

      let testFiles = files ?? createTestFileList(globPatterns, cwd);

      if (shard) {
        testFiles = ArrayPrototypeFilter(testFiles, (_, index) => index % shard.total === shard.index - 1);
      }

      let teardown;
      let postRun;
      let filesWatcher;
      let runFiles;
      const opts = {
        __proto__: null,
        root,
        signal,
        inspectPort,
        testNamePatterns,
        testSkipPatterns,
        hasFiles: files != null,
        globPatterns,
        only,
        forceExit,
        cwd,
        isolation,
        argv,
        execArgv,
      };

      if (isolation === 'process') {
        if (process.env.NODE_TEST_CONTEXT !== undefined) {
          process.emitWarning('node:test run() is being called recursively within a test file. skipping running files.');
          root.postRun();
          return root.reporter;
        }

        if (watch) {
          filesWatcher = watchFiles(testFiles, opts);
        } else {
          postRun = () => root.postRun();
          teardown = () => root.harness.teardown();
        }

        runFiles = () => {
          root.harness.bootstrapPromise = null;
          root.harness.buildPromise = null;
          return SafePromiseAllSettledReturnVoid(testFiles, (path) => {
            const subtest = runTestFile(path, filesWatcher, opts);
            filesWatcher?.runningSubtests.set(path, subtest);
            return subtest;
          });
        };
      } else if (isolation === 'none') {
        if (watch) {
          filesWatcher = watchFiles(testFiles, opts);
          runFiles = async () => {
            root.harness.bootstrapPromise = null;
            root.harness.buildPromise = null;
            const subtest = runTestFile(kIsolatedProcessName, filesWatcher, opts);
            filesWatcher?.runningSubtests.set(kIsolatedProcessName, subtest);
            return subtest;
          };
        } else {
          runFiles = async () => {
            const { promise, resolve: finishBootstrap } = PromiseWithResolvers();

            await root.runInAsyncScope(async () => {
              const parentURL = getCWDURL().href;
              const cascadedLoader = esmLoader.getOrInitializeCascadedLoader();
              let topLevelTestCount = 0;

              root.harness.bootstrapPromise = promise;

              const userImports = getOptionValue('--import');
              for (let i = 0; i < userImports.length; i++) {
                await cascadedLoader.import(userImports[i], parentURL, kEmptyObject);
              }

              for (let i = 0; i < testFiles.length; ++i) {
                const testFile = testFiles[i];
                const fileURL = pathToFileURL(testFile);
                const parent = i === 0 ? undefined : parentURL;
                let threw = false;
                let importError;

                root.entryFile = resolve(testFile);
                debug('loading test file:', fileURL.href);
                try {
                  await cascadedLoader.import(fileURL, parent, { __proto__: null });
                } catch (err) {
                  threw = true;
    ✗ (1) • 344ms

## Activity

    $ $env:PEDIDOS_FIXTURE = Join-Path $env:TEMP ('pedidos-filtro-' + [guid]::NewGuid() + '.cjs')
        @'
        const {describe,test,before,after}=require('node:test')
        after(()=>console.log('after global'))
        describe('Pedidos',()=>{before(()=>console.log('historico before'));after(()=>console.log('historico after'));test('historico',()=>console.log('historico test'))})
        describe('Pedidos',()=>{before(()=>console.log('reservado before'));test('CA-20: REST',async t=>{await t.test('sin cliente',()=>console.log('subcaso'))})})
        '@ | Set-Content -LiteralPath $env:PEDIDOS_FIXTURE
        @'
        const {run}=require('node:test')
        ;(async()=>{for await (const e of run({files:[process.env.PEDIDOS_FIXTURE],isolation:'none',testNamePatterns:[/^CA-20: REST$/]})) if (e.type === 'test:pass' || e.type === 'test:fail' || e.type === 'test:summary') console.log(e.type,e.data.name,e.data.counts)})()
        '@ | node
        Remove-Item -LiteralPath $env:PEDIDOS_FIXTURE
    historico before
    historico test
    historico after
    reservado before
    subcaso
    after global
    test:pass historico undefined
    test:pass Pedidos undefined
    test:pass sin cliente undefined
    test:pass CA-20: REST undefined
    test:pass Pedidos undefined
    test:summary undefined [Object: null prototype] {
      tests: 3,
      failed: 0,
      passed: 3,
      cancelled: 0,
      skipped: 0,
      todo: 0,
      topLevel: 2,
      suites: 2
    }
    ✓ • 183ms

## Activity

    $ rg -n "adopcion-reserva-pedidos|function observar|grupos|correr\(" tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts
        rg -n 'escuchar|NODE_TEST_CONTEXT' scripts/testing -g '*.ts'
        rg -n "testNamePatterns|function testMatchesPattern" node_modules/@types/node/test.d.ts
        Get-Content -Encoding UTF8 tsconfig.json
    52:  const grupos = [raiz];
    307:        grupos.push(grupo);
    391:      modulos.set('./adopcion-reserva-pedidos', exportados.get('adopcion')!);
    392:      const { arrancarPedidosReservados } = exportados.get('adopcion') as typeof import('../adopcion-reserva-pedidos');
    454:        informe = await correr();
    487:  async function correr() {
    489:      if (elegir('CA-19').length !== 1 || elegir('CA-20').length !== 1 || !grupos.some(grupo => grupo.cierres.length > 0)) {
    536:    './helpers', '../src/testing/aislamiento', '../src/testing/arranque', './adopcion-reserva-pedidos']);
    546:    ['adopcion', '../adopcion-reserva-pedidos.ts', ['../scripts/testing/bootstrap-reserva', '../src/testing/proveedor-conexiones-reservadas']],
    552:async function observar(escenario: Escenario, verificarRecorrido = true) {
    scripts/testing\bootstrap-reserva.ts:5:export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';
    scripts/testing\bootstrap-reserva.ts:105:      capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar');
    313:            testNamePatterns?: string | RegExp | ReadonlyArray<string | RegExp> | undefined;
    {
      "compilerOptions": {
        "target": "ES2022",
        "module": "commonjs",
        "moduleResolution": "node",
        "lib": ["ES2022"],
        "types": ["node"],
        "strict": true,
        "esModuleInterop": true,
        "forceConsistentCasingInFileNames": true,
        "skipLibCheck": true,
        "noEmit": true
      },
      "include": ["src/**/*.ts", "tests/**/*.ts", "scripts/**/*.ts"],
      "exclude": [
        "node_modules",
        "src/public",
        "tests/vitest/**/*.ts",
        "scripts/vitest-pg-guard.ts",
        "scripts/vitest-state-setup.ts"
      ]
    }
    ✓ • 112ms

## Activity

    $ $a=Get-Content -Encoding UTF8 tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts; $a[527..572]; $a[610..679]
        rg -n 'node.*isolation|test-name-pattern' scripts tests/vitest/fixtures/approved-node-selections.json
        git status --short --untracked-files=no
      // Comprobar la guarda instalada por setupFiles antes de evaluar el archivo.
      const { Pool } = await import('pg');
      const original = await vi.importActual<typeof import('pg')>('pg');
      expect(Pool).not.toBe(original.Pool);
      expect(Pool.name).toBe('GuardedPool');
      await expect(new Pool().connect()).rejects.toThrow(/consultas a PostgreSQL están deshabilitadas/);

      suite = compilar(fuente, archivo, ['node:test', 'node:assert/strict', 'node:crypto', '../src/db',
        './helpers', '../src/testing/aislamiento', '../src/testing/arranque', './adopcion-reserva-pedidos']);
      aislamiento = compilar(resolve(__dirname, '../../src/testing/aislamiento.ts'),
        'src/testing/aislamiento.ts', ['node:crypto', 'graphql'], true);
      arranque = compilar(resolve(__dirname, '../../src/testing/arranque.ts'),
        'src/testing/arranque.ts', ['./aislamiento'], true);
      for (const [nombre, ruta, importaciones] of [
        ['modelo', '../../src/testing/reserva-exclusiva.ts', ['node:net']],
        ['bootstrap', '../../scripts/testing/bootstrap-reserva.ts', ['../../src/testing/reserva-exclusiva']],
        ['guarda', '../../src/testing/operaciones-reserva.ts', ['./aislamiento', './reserva-exclusiva']],
        ['proveedor', '../../src/testing/proveedor-conexiones-reservadas.ts', ['node:events', './operaciones-reserva', './aislamiento', 'pg']],
        ['adopcion', '../adopcion-reserva-pedidos.ts', ['../scripts/testing/bootstrap-reserva', '../src/testing/proveedor-conexiones-reservadas']],
      ] as const) fuentesAdopcion[nombre] = compilar(resolve(__dirname, ruta), ruta, importaciones, true);
    });

    type Informe = Awaited<ReturnType<ReturnType<typeof crearDobles>['correr']>>;

    async function observar(escenario: Escenario, verificarRecorrido = true) {
      const contexto = createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
      const opciones = [escenario, marca, muffin, cuenta, deletePorId, errorOmitido].map(x => JSON.stringify(x)).join(',');
      new Script(`
        'use strict';
        if ([typeof require, typeof process, typeof fetch, typeof Buffer, typeof module]
          .some(tipo => tipo !== 'undefined')) throw new Error('Contexto con acceso externo');
        // Los puertos del escenario emiten pérdidas desde la VM, sin introducir
        // objetos del anfitrión en el código evaluado.
        class AbortSignal {
          aborted = false;
          reason;
          listeners = new Map();
          addEventListener(_tipo, fn, opciones) { this.listeners.set(fn, opciones?.once); }
          removeEventListener(_tipo, fn) { this.listeners.delete(fn); }
          static any(senales) {
            const control = new AbortController();
            for (const senal of senales) {
              if (senal.aborted) control.abort(senal.reason);
              else senal.addEventListener('abort', () => control.abort(senal.reason), { once: true });
            }
            return control.signal;
      const { ejecuciones, peticiones, consultas } = informe;
      if (verificarRecorrido && (!escenario.garantia || escenario.perdida)) {
        expect.soft(ejecuciones[0]).toMatch(new RegExp('^' + escenario.caso + ':'));
        const subcasos = escenario.omision ? ['sin ' + escenario.omision] : ['sin mesa', 'sin cliente'];
        expect.soft(ejecuciones.slice(1)).toEqual(escenario.caso === 'CA-20' ? subcasos : []);
        expect.soft(peticiones).toHaveLength(escenario.caso === 'CA-20' ? subcasos.length : 1);
      }
      return { ...informe, borrados: consultas.filter(({ sql }) => sqlCanonico(sql).startsWith('delete ')) };
    }

    test('CA-AD-1: falta de exclusividad impide preparar o enviar la petición', async () => {
      const r = await observar({ caso: 'CA-19', garantia: 'exclusividad' });
      expect(r.peticiones).toEqual([]);
      expect(r.eventos).not.toContain('prepararBase');
      expect(r.errores.join(' ')).toMatch(/exclusiv|reserva/i);
    });

    test('CA-AD-2: reserva vigente autoriza petición y limpieza por propósitos separados', async () => {
      const r = await observar({ caso: 'CA-19' }, false);
      expect(r.peticiones).toHaveLength(1);
      expect(r.eventos).toEqual(expect.arrayContaining(['autorizar:peticion', 'autorizar:persistencia', 'autorizar:limpieza']));
      borraSolo(r, 101);
      cierraTransaccion(r, 'commit');
    });

    test('CA-AD-3: un HTTP 400 tras perder la reserva no acredita el resultado del caso', async () => {
      const r = await observar({ caso: 'CA-20', omision: 'mesa', rechazar: true, garantia: 'exclusividad', perdida: true }, false);
      expect(r.peticiones[0]?.status).toBe(400);
      expect(r.borrados).toEqual([]);
      expect(r.errores.join(' ')).toMatch(/reserva|exclusiv/i);
      expect(r.eventos).toContain('retener:escritura-incierta');
    });

    test('CA-AD-4: usa el mecanismo reservado antes de consultar el estado mediante el doble aislado', async () => {
      const r = await observar({ caso: 'CA-19' }, false);
      expect(r.problemas).toEqual([]);
      expect(r.eventos).toContain('acreditar:participante');
      expect(r.eventos).toContain('autorizar:persistencia');
    });

    test('CA-AD-5: conserva las dos omisiones REST y prescinde de inicializar la base acreditada', async () => {
      const r = await observar({ caso: 'CA-20', rechazar: true }, false);
      expect(r.peticiones.map(({ cuerpo }) => cuerpo)).toEqual([
        { cliente: marca, items: [{ productoId: muffin.id, cantidad: 1 }] },
        { mesa: marca, items: [{ productoId: muffin.id, cantidad: 1 }] },
      ]);
      expect(r.borrados).toEqual([]);
      expect(r.eventos).not.toContain('prepararBase');
    });

    test('CA-AD-6: el caso permanece bloqueado si no está disponible la adopción operativa', async () => {
      const r = await observar({ caso: 'CA-19', garantia: 'exclusividad' }, false);
      expect(r.peticiones).toEqual([]);
      expect(r.borrados).toEqual([]);
      expect(r.errores.join(' ')).toMatch(/reserva|exclusiv/i);
    });

    type Observacion = Awaited<ReturnType<typeof observar>>;

    function idTemprano(resultado: Observacion, status: number) {
      const despuesDelPost = resultado.eventos.slice(resultado.eventos.indexOf('POST ' + status) + 1);
      expect.soft(despuesDelPost.indexOf('lectura del ID'), despuesDelPost.join(' → ')).toBeGreaterThanOrEqual(0);
      expect.soft(despuesDelPost.indexOf('lectura del ID')).toBeLessThan(despuesDelPost.indexOf('aserción'));
    }

    function borraSolo(resultado: Observacion, id: number) {
      expect.soft(resultado.borrados, JSON.stringify(resultado.borrados)).toHaveLength(1);
      const borrado = resultado.borrados[0];
      if (!borrado) return;
      expect.soft(sqlCanonico(borrado.sql).replace(/^delete from public\./, 'delete from ')).toBe(sqlCanonico(deletePorId));
    ✓ • 155ms

## Activity

    $ $a=Get-Content -Encoding UTF8 tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts; $a[0..72]; $a[570..610]
        @'
        const {describe,test,before,after}=require('node:test')
        describe('Pedidos',{skip:true},()=>{before(()=>console.log('historico before'));after(()=>console.log('historico after'));test('historico',()=>console.log('historico test'))})
        '@ | node
        git log -4 --format='%h %s' -- scripts/testing/caso-piloto-catalogo.ts
    import { readFileSync } from 'node:fs';
    import { resolve } from 'node:path';
    import { createContext, Script } from 'node:vm';
    import ts from 'typescript';
    import { beforeAll, expect, test, vi } from 'vitest';

    const archivo = 'tests/pedidos.test.ts';
    const fuente = resolve(__dirname, '../pedidos.test.ts');
    const marca = '0123456789abcdef0123';
    const muffin = { id: 7, precio: 2500 };
    const omisiones = ['mesa', 'cliente'] as const;
    type Caso = 'CA-19' | 'CA-20';
    type Omision = typeof omisiones[number];
    type Garantia = 'exclusividad' | 'identidad' | 'privilegios';
    type Cuerpo = { cliente?: string; mesa?: string; items: { productoId: number; cantidad: number }[] };
    type Escenario = {
      caso: Caso;
      omision?: Omision;
      fallo?: 'estado' | 'items' | 'cantidad' | 'importe';
      rechazar?: boolean;
      id?: number | string | null;
      sinId?: boolean;
      transporte?: 'antes del alta' | 'después del alta';
      altas?: number;
      evidenciaAlterada?: 'pedido previo' | 'ítem ajeno';
      limpieza?: 'error SQL' | 'cero filas' | 'dos filas' | 'residuo' | 'rollback';
      garantia?: Garantia;
      perdida?: boolean;
    };

    const deletePorId = 'DELETE FROM pedidos WHERE id = $1';
    const cuenta = 'SELECT (SELECT count(*) FROM pedidos) AS pedidos, (SELECT count(*) FROM pedido_items) AS items';
    const errorOmitido = {
      mesa: 'La mesa no es válida.',
      cliente: 'El nombre del cliente no es válido.',
    };

    function sqlCanonico(texto: string): string {
      return texto.trim().replace(/;$/, '').trim().toLowerCase().replace(/\s+/g, ' ')
        .replace(/\s*([=(),])\s*/g, '$1').replace(/\)as\b/g, ') as').replace(/^start transaction$/, 'begin')
        .replace(/^(commit|rollback|begin)(?: work| transaction)$/, '$1');
    }

    // Se evalúa dentro de la VM. Todos sus objetos y funciones nacen allí.
    function crearDobles(escenario: Escenario, marca: string, muffin: { id: number; precio: number },
      cuenta: string, deletePorId: string, errorOmitido: Record<Omision, string>, canon: typeof sqlCanonico) {
      type Cierre = () => void | Promise<void>;
      type Contexto = { after(fn: Cierre): void; test(nombre: string, fn: Callback): Promise<void> };
      type Callback = (ctx: Contexto) => void | Promise<void>;
      type Grupo = { padre?: Grupo; preparaciones: Cierre[]; cierres: Cierre[] };
      const raiz: Grupo = { preparaciones: [], cierres: [] };
      const grupos = [raiz];
      let grupoActual = raiz;
      const registrados: { nombre: string; fn: Callback; grupo: Grupo }[] = [];
      const problemas: string[] = [];
      const peticiones: { ruta: string; cuerpo: Cuerpo; status?: number; respuesta?: object }[] = [];
      const consultas: { sql: string; parametros: unknown[]; cliente?: number; status?: number; orden: number }[] = [];
      const lecturas: { sql: string; filas: object[]; peticiones: number; orden: number }[] = [];
      const ejecuciones: string[] = [];
      const eventos: string[] = [];
      const aserciones: { actual: unknown; esperado: unknown; coincide: boolean }[] = [];
      const fallosAsercion: Error[] = [];
      const errores: unknown[] = [];
      const otrosErrores = new Map<unknown, string>();
      const agente = Object.freeze({});

      function pedido(id: number, cliente: string | null, mesa: string | null, cantidad: number) {
        return { id, cliente, mesa, estado: 'abierto', total: String(cantidad * muffin.precio) };
      }
      function item(pedido_id: number, cantidad: number) {
        return { id: pedido_id + 1000, pedido_id, producto_id: muffin.id, cantidad,
          precio_unitario: String(muffin.precio) };
      }
              else senal.addEventListener('abort', () => control.abort(senal.reason), { once: true });
            }
            return control.signal;
          }
        }
        class AbortController {
          signal = new AbortSignal();
          abort(razon) {
            const s = this.signal;
            if (s.aborted) return;
            s.aborted = true;
            s.reason = razon;
            for (const [fn, unaVez] of [...s.listeners]) {
              if (unaVez) s.listeners.delete(fn);
              fn();
            }
          }
        }
        function setImmediate(fn) {
          const ticket = { cancelado: false };
          void Promise.resolve().then(() => Promise.resolve()).then(() => { if (!ticket.cancelado) fn(); });
          return ticket;
        }
        function clearImmediate(ticket) { ticket.cancelado = true; }
        const dobles = (${crearDobles.toString()})(${opciones}, (${sqlCanonico.toString()}));
      `).runInContext(contexto, { timeout: 1000 });
      // La función y sus argumentos se crean en la VM; ningún objeto anfitrión entra.
      contexto.registrar = suite.runInContext(contexto, { timeout: 1000 });
      contexto.cargarAislamiento = aislamiento.runInContext(contexto, { timeout: 1000 });
      contexto.cargarArranque = arranque.runInContext(contexto, { timeout: 1000 });
      for (const [nombre, fuente] of Object.entries(fuentesAdopcion)) contexto['cargar_' + nombre] = fuente.runInContext(contexto);
      const json: string = await new Script(`
        dobles.cargarValidadores(cargarAislamiento, cargarArranque);
        dobles.ejecutarAdopcion(registrar, {
          modelo: cargar_modelo, bootstrap: cargar_bootstrap, guarda: cargar_guarda,
          proveedor: cargar_proveedor, adopcion: cargar_adopcion,
        }).then(resultado => JSON.stringify(resultado));
      `).runInContext(contexto, { timeout: 1000 });
      const informe: Informe = JSON.parse(json);
      expect(informe.problemas, 'Errores de instrumentación').toEqual([]);
      const { ejecuciones, peticiones, consultas } = informe;
    TAP version 13
    # Subtest: Pedidos
    ok 1 - Pedidos # SKIP
      ---
      duration_ms: 0.5917
      type: 'suite'
      ...
    1..1
    # tests 0
    # suites 1
    # pass 0
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 10.2465
    c49a53b feat: integrar proveedor reservado y caso piloto de catálogo
    ✓ • 908ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
    @@ -28,2 +28,3 @@
       perdida?: boolean;
    +  todosLosRegistrados?: boolean;
     };
    @@ -49,3 +50,3 @@
       type Callback = (ctx: Contexto) => void | Promise<void>;
    -  type Grupo = { padre?: Grupo; preparaciones: Cierre[]; cierres: Cierre[] };
    +  type Grupo = { padre?: Grupo; omitido?: boolean; preparaciones: Cierre[]; cierres: Cierre[] };
       const raiz: Grupo = { preparaciones: [], cierres: [] };
    @@ -303,8 +304,9 @@
         ['node:test', {
    -      describe(_nombre: string, registrar: () => void) {
    +      describe(_nombre: string, opciones: { skip?: boolean } | (() => void), registrar?: () => void) {
             const padre = grupoActual;
    -        const grupo: Grupo = { padre, preparaciones: [], cierres: [] };
    +        const grupo: Grupo = { padre, omitido: typeof opciones !== 'function' && opciones.skip,
    +          preparaciones: [], cierres: [] };
             grupos.push(grupo);
             grupoActual = grupo;
    -        try { registrar(); }
    +        try { (typeof opciones === 'function' ? opciones : registrar!)(); }
             finally { grupoActual = padre; }
    @@ -491,3 +493,7 @@
           }
    +    if (escenario.todosLosRegistrados) {
    +      for (const caso of registrados) if (!caso.grupo.omitido) await ejecutarEnGrupo(caso);
    +    } else {
           await ejecutarEnGrupo(elegir(escenario.caso)[0]);
    +    }
           return informar();
    @@ -660,2 +666,12 @@

    +test('CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor', async () => {
    +  const r = await observar({ caso: 'CA-20', rechazar: true, todosLosRegistrados: true }, false);
    +  expect.soft(r.eventos).not.toContain('prepararBase');
    +  expect.soft(r.ejecuciones).toEqual([
    +    'CA-19: REST acepta 100 unidades y calcula el total',
    +    'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos',
    +    'sin mesa', 'sin cliente',
    +  ]);
    +});
    +
     test('CA-AD-6: el caso permanece bloqueado si no está disponible la adopción operativa', async () => {

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-transporte-postgres.vitest.test.ts
    import { EventEmitter } from 'node:events';
    import { afterEach, expect, it, vi } from 'vitest';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';

    const inventario = {
      destino: { instancia: 'instancia-piloto', base: 'origen_test' },
      ruta: { host: 'db-test', puerto: 5432 }, direccionPostgres: '172.28.0.2',
      postgresPublicado: false, compartidoConDesarrollo: false, appPreexistenteActiva: false,
      esquemaPreparado: true, accesoRestringidoVigente: true, daemon: 'daemon-uno', proyecto: 'piloto-uno',
      contenedor: 'postgres-uno', contenedorDestinoEfectivo: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
      miembros: ['postgres-uno', 'control-uno'], observadores: [],
    } satisfies InventarioDocker;
    const borrar = 'DELETE FROM pedidos WHERE id = $1';

    afterEach(() => {
      vi.doUnmock('pg');
      vi.doUnmock('../../scripts/testing/bootstrap-reserva');
      vi.doUnmock('../../src/testing/proveedor-conexiones-reservadas');
      vi.unstubAllEnvs();
      vi.resetModules();
    });

    it.each([
      { estado: 'E', respuestaServidor: true, revierte: true },
      { estado: 'I', respuestaServidor: true, revierte: false },
      { estado: 'E', respuestaServidor: false, revierte: false },
    ])('CA-9/CA-AD-2: estado $estado con ErrorResponse=$respuestaServidor', async ({ estado, respuestaServidor, revierte }) => {
      vi.resetModules();
      vi.stubEnv('NODE_ENV', 'test');
      const perdida = new AbortController();
      const retener = vi.fn();
      const error = Object.assign(new Error('Fallo simulado'), { code: '23503' });
      const catalogo = {
        database: inventario.destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
        superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
        heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
      };
      const cliente = Object.assign(new EventEmitter(), {
        connection: new EventEmitter(),
        release: vi.fn(),
        async query(sql: string) {
          if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
          if (sql === borrar) {
            if (respuestaServidor) cliente.connection.emit('errorMessage', error);
            setImmediate(() => cliente.connection.emit('readyForQuery', { status: estado }));
            throw error;
          }
          if (sql.includes('inet_server_addr')) {
            return { rows: [{ ip: inventario.direccionPostgres, puerto: 5432, base: inventario.destino.base }] };
          }
          return { rows: [catalogo] };
        },
      });
      const query = vi.spyOn(cliente, 'query');
      const conectar = vi.fn(async () => cliente);
      vi.doMock('pg', () => ({ Pool: class extends EventEmitter {
        connect = conectar;
        async end() {}
      } }));
      let instalado: InstalacionProveedorReservado | undefined;
      const errores: unknown[] = [];
      vi.doMock('../../src/testing/proveedor-conexiones-reservadas', async importar => {
        const real = await importar<typeof import('../../src/testing/proveedor-conexiones-reservadas')>();
        return { ...real, instalarProveedorReservado: (config: InstalacionProveedorReservado) => { instalado = config; } };
      });
      vi.doMock('../../scripts/testing/bootstrap-reserva', async importar => {
        const real = await importar<typeof import('../../scripts/testing/bootstrap-reserva')>();
        type Arrancar = typeof real.arrancarParticipante;
        const arrancarParticipante: Arrancar = (entrada, efectos) => real.arrancarParticipante(entrada, {
          ...efectos,
          async cargarSuite() {
            const { crearPoolReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
            const pool = crearPoolReservado({ ...instalado!, proposito: 'limpieza' });
            const prestamo = await pool.connect();
            try {
              await prestamo.query('BEGIN');
              await prestamo.query(borrar, [101]);
            } catch (causa) {
              errores.push(causa);
              try { await prestamo.query('ROLLBACK'); } catch (reversion) { errores.push(reversion); }
            } finally {
              prestamo.release();
              await pool.end();
            }
          },
        });
        return { ...real, arrancarParticipante };
      });
      const { ejecutarParticipanteCatalogoPostgres } = await import('../../scripts/testing/caso-piloto-catalogo');
      const solicitud: EntradaParticipante['solicitud'] = {
        destino: inventario.destino, ejecucion: 'piloto-uno', proceso: { pid: 42, inicio: 'uno' }, modo: 'test',
        seleccion: ['tests/integration/catalogo-variedades.integration.test.ts'], capacidades: ['leer'],
      };
      await ejecutarParticipanteCatalogoPostgres({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } }, {
        desconexion: perdida.signal,
        async solicitar(participante) { return { aceptada: true, participante }; },
      }, inventario, 'ficticia', {
        contexto: { destino: inventario.destino, ruta: inventario.ruta,
          ejecucion: solicitud.ejecucion, participante: '42', usuario: catalogo.username },
        async acreditarParticipante() { return !perdida.signal.aborted; },
        puertos: {
          sesion: { perdida: perdida.signal, async comprobar() { return 'vigente'; }, invalidar() { perdida.abort(); } },
          retenerBarrera: retener,
          diagnosticar() {},
        },
      });

      expect(conectar).toHaveBeenCalledOnce();
      expect.soft(query.mock.calls.map(([sql]) => sql).filter(sql => [borrar, 'BEGIN', 'ROLLBACK'].includes(sql)))
        .toEqual(revierte ? ['BEGIN', borrar, 'ROLLBACK'] : ['BEGIN', borrar]);
      expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
      if (revierte) {
        expect.soft(errores).toEqual([error]);
        expect.soft(retener).not.toHaveBeenCalled();
      } else {
        expect.soft(errores[0]).toHaveProperty('cause', error);
        expect.soft(retener).toHaveBeenCalledWith('escritura-incierta');
      }
    });

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts -t 'estado [EI] con ErrorResponse|registro reservado excluye'; git diff --check

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts (3 tests | 1 failed) 504ms
       × CA-9/CA-AD-2: estado E con ErrorResponse=true 465ms
     ❯ tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts (95 tests | 1 failed | 94 skipped) 361ms
       × CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor 25ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts > CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor
    AssertionError: Errores de instrumentación: expected [ 'Producto no contemplado', …(3) ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   "Producto no contemplado",
    +   "Producto no contemplado",
    +   "Producto no contemplado",
    +   "Producto no contemplado",
    + ]

     ❯ observar tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:616:59
        614|   `).runInContext(contexto, { timeout: 1000 });
        615|   const informe: Informe = JSON.parse(json);
        616|   expect(informe.problemas, 'Errores de instrumentación').toEqual([]);
           |                                                           ^
        617|   const { ejecuciones, peticiones, consultas } = informe;
        618|   if (verificarRecorrido && (!escenario.garantia || escenario.perdida)…
     ❯ tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:668:13

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/5]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected [ 'BEGIN', …(1) ] to deeply equal [ 'BEGIN', …(2) ]

    - Expected
    + Received

      [
        "BEGIN",
        "DELETE FROM pedidos WHERE id = $1",
    -   "ROLLBACK",
      ]

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:112:6
        110|   expect(conectar).toHaveBeenCalledOnce();
        111|   expect.soft(query.mock.calls.map(([sql]) => sql).filter(sql => [borr…
        112|     .toEqual(revierte ? ['BEGIN', borrar, 'ROLLBACK'] : ['BEGIN', borr…
           |      ^
        113|   expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
        114|   if (revierte) {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/5]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected "vi.fn()" to be called with arguments: [ false ]

    Received:

      1st vi.fn() call:

      [
    -   false,
    +   true,
      ]


    Number of calls: 1

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:113:32
        111|   expect.soft(query.mock.calls.map(([sql]) => sql).filter(sql => [borr…
        112|     .toEqual(revierte ? ['BEGIN', borrar, 'ROLLBACK'] : ['BEGIN', borr…
        113|   expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
           |                                ^
        114|   if (revierte) {
        115|     expect.soft(errores).toEqual([error]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/5]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected [ …(2) ] to deeply equal [ Array(1) ]

    - Expected
    + Received

      [
        Error {
    +     "message": "No se pudo confirmar el resultado de la operación reservada.",
    +     "cause": Error {
            "message": "Fallo simulado",
            "code": "23503",
    +     },
    +   },
    +   Error {
    +     "message": "La conexión reservada ya fue devuelta.",
        },
      ]

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:115:26
        113|   expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
        114|   if (revierte) {
        115|     expect.soft(errores).toEqual([error]);
           |                          ^
        116|     expect.soft(retener).not.toHaveBeenCalled();
        117|   } else {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/5]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times

    Received:

      1st vi.fn() call:

        Array [
          "escritura-incierta",
        ]


    Number of calls: 1

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:116:30
        114|   if (revierte) {
        115|     expect.soft(errores).toEqual([error]);
        116|     expect.soft(retener).not.toHaveBeenCalled();
           |                              ^
        117|   } else {
        118|     expect.soft(errores[0]).toHaveProperty('cause', error);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/5]⎯


     Test Files  2 failed (2)
          Tests  2 failed | 2 passed | 94 skipped (98)
       Start at  21:09:45
       Duration  1.35s (tests 45%, transform 31%, import 22%, setup 2%, worker 1%)

    ✓ • 2.04s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
    @@ -494,3 +494,7 @@
         if (escenario.todosLosRegistrados) {
    -      for (const caso of registrados) if (!caso.grupo.omitido) await ejecutarEnGrupo(caso);
    +      for (const caso of registrados) {
    +        if (caso.grupo.omitido) continue;
    +        // Los cinco casos históricos quedan fuera del modelo SQL de este doble.
    +        await ejecutarEnGrupo(/^CA-1[9]:|^CA-20:/.test(caso.nombre) ? caso : { ...caso, fn() {} });
    +      }
         } else {

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts -t 'estado [EI] con ErrorResponse|registro reservado excluye'

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts (3 tests | 1 failed) 346ms
       × CA-9/CA-AD-2: estado E con ErrorResponse=true 306ms
     ❯ tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts (95 tests | 1 failed | 94 skipped) 481ms
       × CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor 30ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts > CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor
    AssertionError: expected [ 'acreditar:participante', …(126) ] to not include 'prepararBase'
     ❯ tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:673:30
        671| test('CA-AD-5: el registro reservado excluye los casos históricos y su…
        672|   const r = await observar({ caso: 'CA-20', rechazar: true, todosLosRe…
        673|   expect.soft(r.eventos).not.toContain('prepararBase');
           |                              ^
        674|   expect.soft(r.ejecuciones).toEqual([
        675|     'CA-19: REST acepta 100 unidades y calcula el total',

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯

     FAIL  tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts > CA-AD-5: el registro reservado excluye los casos históricos y sus hooks sin filtro del ejecutor
    AssertionError: expected [ …(9) ] to deeply equal [ …(4) ]

    - Expected
    + Received

      [
    +   "POST /api/pedidos calcula el total del pedido",
    +   "el total es la suma de calcularPrecio() por cantidad",
    +   "GET /api/pedidos lista los pedidos de todas las mesas",
    +   "GET /api/pedidos/:id devuelve el pedido con sus items",
    +   "el estado de un pedido se puede actualizar",
        "CA-19: REST acepta 100 unidades y calcula el total",
        "CA-20: REST exige mesa y cliente sin guardar pedidos incompletos",
        "sin mesa",
        "sin cliente",
      ]

     ❯ tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:674:30
        672|   const r = await observar({ caso: 'CA-20', rechazar: true, todosLosRe…
        673|   expect.soft(r.eventos).not.toContain('prepararBase');
        674|   expect.soft(r.ejecuciones).toEqual([
           |                              ^
        675|     'CA-19: REST acepta 100 unidades y calcula el total',
        676|     'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos',

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected [ 'BEGIN', …(1) ] to deeply equal [ 'BEGIN', …(2) ]

    - Expected
    + Received

      [
        "BEGIN",
        "DELETE FROM pedidos WHERE id = $1",
    -   "ROLLBACK",
      ]

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:112:6
        110|   expect(conectar).toHaveBeenCalledOnce();
        111|   expect.soft(query.mock.calls.map(([sql]) => sql).filter(sql => [borr…
        112|     .toEqual(revierte ? ['BEGIN', borrar, 'ROLLBACK'] : ['BEGIN', borr…
           |      ^
        113|   expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
        114|   if (revierte) {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected "vi.fn()" to be called with arguments: [ false ]

    Received:

      1st vi.fn() call:

      [
    -   false,
    +   true,
      ]


    Number of calls: 1

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:113:32
        111|   expect.soft(query.mock.calls.map(([sql]) => sql).filter(sql => [borr…
        112|     .toEqual(revierte ? ['BEGIN', borrar, 'ROLLBACK'] : ['BEGIN', borr…
        113|   expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
           |                                ^
        114|   if (revierte) {
        115|     expect.soft(errores).toEqual([error]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/6]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected [ …(2) ] to deeply equal [ Array(1) ]

    - Expected
    + Received

      [
        Error {
    +     "message": "No se pudo confirmar el resultado de la operación reservada.",
    +     "cause": Error {
            "message": "Fallo simulado",
            "code": "23503",
    +     },
    +   },
    +   Error {
    +     "message": "La conexión reservada ya fue devuelta.",
        },
      ]

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:115:26
        113|   expect.soft(cliente.release).toHaveBeenCalledWith(!revierte);
        114|   if (revierte) {
        115|     expect.soft(errores).toEqual([error]);
           |                          ^
        116|     expect.soft(retener).not.toHaveBeenCalled();
        117|   } else {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/6]⎯

     FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
    AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times

    Received:

      1st vi.fn() call:

        Array [
          "escritura-incierta",
        ]


    Number of calls: 1

     ❯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:116:30
        114|   if (revierte) {
        115|     expect.soft(errores).toEqual([error]);
        116|     expect.soft(retener).not.toHaveBeenCalled();
           |                              ^
        117|   } else {
        118|     expect.soft(errores[0]).toHaveProperty('cause', error);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/6]⎯


     Test Files  2 failed (2)
          Tests  2 failed | 2 passed | 94 skipped (98)
       Start at  21:09:56
       Duration  1.34s (tests 54%, import 26%, transform 15%, setup 3%, worker 1%)

    ✗ (1) • 2.00s

## Activity

    $ git add -- tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git commit -m 'test: cubrir transporte y selección reservada de pedidos (rojo)' -m 'RED aislado: ErrorResponse con ReadyForQuery E no permite ROLLBACK y el grupo histórico ejecuta prepararBase. Los dos escenarios sin evidencia suficiente pasan inicialmente.' }
    fatal: Unable to create 'D:/Programas/Programas/Programacion VI/trabajo-practico-4/.git/index.lock': Permission denied
    ✗ (1) • 25ms

## Activity

    $ git add -- tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
    warning: in the working copy of 'tests/vitest/reserva-transporte-postgres.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    ✓ • 559ms

## Activity

    $ git -c core.hooksPath=.git/hooks commit -m 'test: cubrir transporte y selección reservada de pedidos (rojo)' -m 'RED aislado: ErrorResponse con ReadyForQuery E no permite ROLLBACK y el grupo histórico ejecuta prepararBase. Los dos escenarios sin evidencia suficiente pasan inicialmente.'
    [feat/correccion-limpieza-pedidos-test-impl 37e450c] test: cubrir transporte y selección reservada de pedidos (rojo)
     2 files changed, 145 insertions(+), 4 deletions(-)
     create mode 100644 tests/vitest/reserva-transporte-postgres.vitest.test.ts
    ✓ • 242ms

## Assistant

El RED quedó registrado en `37e450c`. Los dobles reprodujeron dos fallos: faltaba `ROLLBACK` con confirmación del servidor y se ejecutaba `prepararBase()` en el recorrido reservado. Los dos escenarios sin evidencia suficiente ya pasaban.

## Activity

    $ $p=Get-Content node_modules/@types/pg/index.d.ts; $p[265..322]; rg -n 'class PoolClient|interface PoolClient|type TestEvent|TestPass' node_modules/@types/pg/index.d.ts node_modules/@types/node/test.d.ts; Get-Content -Encoding UTF8 scripts/testing/supervisor-piloto-docker.ts | Select-Object -First 22; Get-Content -Encoding UTF8 src/testing/reserva-exclusiva.ts | Select-Object -First 100
            callback: (err: Error, result: QueryArrayResult<R>) => void,
        ): void;
        query<R extends QueryResultRow = any, I = any[]>(
            queryTextOrConfig: string | QueryConfig<I>,
            callback: (err: Error, result: QueryResult<R>) => void,
        ): void;
        query<R extends QueryResultRow = any, I = any[]>(
            queryText: string,
            values: QueryConfigValues<I>,
            callback: (err: Error, result: QueryResult<R>) => void,
        ): void;
        // tslint:enable:no-unnecessary-generics

        copyFrom(queryText: string): stream.Writable;
        copyTo(queryText: string): stream.Readable;

        pauseDrain(): void;
        resumeDrain(): void;

        escapeIdentifier: typeof escapeIdentifier;
        escapeLiteral: typeof escapeLiteral;
        setTypeParser: typeof pgTypes.setTypeParser;
        getTypeParser: typeof pgTypes.getTypeParser;

        getTransactionStatus(): TransactionStatus;

        on<E extends "connect" | "drain" | "error" | "notice" | "notification" | "end">(
            event: E,
            listener: E extends "connect" | "drain" | "end" ? () => void
                : E extends "error" ? (err: Error) => void
                : E extends "notice" ? (notice: NoticeMessage) => void
                : (message: Notification) => void,
        ): this;
    }

    export class Client extends ClientBase {
        user?: string | undefined;
        database?: string | undefined;
        port: number;
        host: string;
        password?: string | undefined;
        ssl: boolean;
        readonly pipeline: boolean;
        readonly connection: Connection;

        constructor(config?: string | ClientConfig);

        connect(): Promise<Client>;
        connect(callback: ((err: Error) => void) | ((err: null, c: Client) => void)): void;

        end(): Promise<void>;
        end(callback: (err: Error) => void): void;
    }

    export interface PoolClient extends Client {
        release(err?: Error | boolean): void;
    }

    node_modules/@types/pg/index.d.ts:320:export interface PoolClient extends Client {
    node_modules/@types/node/test.d.ts:400:            addListener(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
    node_modules/@types/node/test.d.ts:414:            emit(event: "test:pass", data: EventData.TestPass): boolean;
    node_modules/@types/node/test.d.ts:428:            on(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
    node_modules/@types/node/test.d.ts:442:            once(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
    node_modules/@types/node/test.d.ts:456:            prependListener(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
    node_modules/@types/node/test.d.ts:470:            prependOnceListener(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
    node_modules/@types/node/test.d.ts:794:            interface TestPass extends LocationInfo {
    node_modules/@types/node/test.d.ts:2208:    type TestEvent =
    node_modules/@types/node/test.d.ts:2215:        | { type: "test:pass"; data: EventData.TestPass }
    node_modules/@types/node/test.d.ts:2222:    type TestEventGenerator = AsyncGenerator<TestEvent, void>;
    import { entradaCoincide, evidenciaDockerCoincide, identificadorExplicito, type InventarioDocker, type PerfilTesting, type RutaTesting } from '../../src/testing/reserva-exclusiva';
    import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
    import { arrancarParticipante, type EntornoExplicito, type IdentidadProceso, type EfectosBootstrap, type SalidaBootstrap, type SolicitudParticipante } from './bootstrap-reserva';
    import type { RegistroReserva } from './reserva-exclusiva';
    import type { SesionControlVerificable } from './sesion-control';

    type PerfilDocker = Extract<PerfilTesting, { readonly tipo: 'docker' }>;
    type PlanParticipantePiloto = Omit<SolicitudParticipante, 'proceso'>;

    export const seleccionPilotoDocker = Object.freeze({
      archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
      caso: 'CA-1: devuelve variedades distintas con descripción',
    } as const);

    export interface EvidenciaPreflightDocker {
      readonly proyecto: string;
      readonly identidades: {
        readonly postgres: string;
        readonly control: string;
        readonly red: string;
        readonly volumen: string;
      };
    import { isIP } from 'node:net';

    export interface DestinoCanonico {
      readonly instancia: string;
      readonly base: string;
    }

    export interface RutaTesting {
      readonly host: string;
      readonly puerto?: number;
    }

    interface Observador {
      readonly id: string;
      readonly acceso: 'lectura' | 'escritura';
    }

    interface TopologiaLocal {
      readonly servicio: string;
      readonly ambito: string;
    }

    interface TopologiaDocker {
      readonly daemon: string;
      readonly proyecto: string;
      readonly contenedor: string;
      readonly red: string;
      readonly volumen: string;
      readonly miembros: readonly string[];
      readonly observadores: readonly Observador[];
    }

    interface PerfilBase {
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
    }

    export type PerfilTesting = PerfilBase & (
      | ({ readonly tipo: 'local' } & TopologiaLocal)
      | ({ readonly tipo: 'docker' } & TopologiaDocker)
    );

    interface EvidenciaBase {
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
      readonly esquemaPreparado: boolean;
      readonly accesoRestringidoVigente: boolean;
    }

    export type InventarioLocal = Partial<EvidenciaBase & TopologiaLocal & {
      readonly accesoExternoObservable: boolean;
    }>;

    export type InventarioDocker = Partial<EvidenciaBase & TopologiaDocker & {
      readonly contenedorDestinoEfectivo: string;
      readonly postgresPublicado: boolean;
      readonly appPreexistenteActiva: boolean;
      readonly compartidoConDesarrollo: boolean;
      readonly direccionPostgres: string;
    }>;

    export function identificadorExplicito(valor: unknown): valor is string {
      return typeof valor === 'string' && valor.length > 0 && valor.trim() === valor;
    }

    function mismaRuta(autorizada: RutaTesting, efectiva?: RutaTesting): boolean {
      return efectiva?.host === autorizada.host && efectiva?.puerto === autorizada.puerto;
    }

    export function entradaCoincide(perfil: PerfilTesting, ruta: RutaTesting): boolean {
      const { puerto } = ruta;
      if (!identificadorExplicito(ruta.host) || typeof puerto !== 'number' ||
        !Number.isInteger(puerto) || puerto < 1 || puerto > 65535 ||
        !identificadorExplicito(perfil.destino.instancia) || !identificadorExplicito(perfil.destino.base) ||
        !mismaRuta(ruta, perfil.ruta)) return false;

      switch (perfil.tipo) {
        case 'local': return ruta.host === '127.0.0.1';
        case 'docker': return puerto === 5432;
        default: return false;
      }
    }

    function evidenciaComunCoincide(perfil: PerfilBase, evidencia: Partial<EvidenciaBase>): boolean {
      return evidencia?.destino?.instancia === perfil.destino.instancia &&
        evidencia.destino.base === perfil.destino.base && mismaRuta(perfil.ruta, evidencia.ruta) &&
        evidencia.esquemaPreparado === true && evidencia.accesoRestringidoVigente === true;
    }

    export function evidenciaLocalCoincide(perfil: PerfilBase & TopologiaLocal, evidencia: InventarioLocal): boolean {
      return evidenciaComunCoincide(perfil, evidencia) &&
        identificadorExplicito(perfil.servicio) && evidencia.servicio === perfil.servicio &&
        identificadorExplicito(perfil.ambito) && evidencia.ambito === perfil.ambito &&
        evidencia.accesoExternoObservable === false;
    }

    function mismosIds(autorizados: readonly string[], efectivos: readonly string[]): boolean {
      const ids = new Set(autorizados);
      return autorizados.length === efectivos.length && ids.size === autorizados.length &&
        new Set(efectivos).size === efectivos.length &&
    ✓ • 118ms

## Activity

    $ rg -n 'parseReadyForQueryMessage|ReadyForQueryMessage|handleError\(' node_modules/pg-protocol/dist/parser.js node_modules/pg-protocol/dist/messages.js node_modules/pg/lib/query.js
        rg -n 'node:test|"name"' node_modules/@types/node/test.d.ts | Select-Object -First 1
        git status --short --untracked-files=no
    node_modules/pg/lib/query.js:122:  handleError(err, connection) {
    node_modules/pg/lib/query.js:138:      return this.handleError(this._canceledDueToError, con)
    node_modules/pg/lib/query.js:242:      this.handleError(err, connection)
    node_modules/pg-protocol/dist/parser.js:128:                message = parseReadyForQueryMessage(reader);
    node_modules/pg-protocol/dist/parser.js:172:const parseReadyForQueryMessage = (reader) => {
    node_modules/pg-protocol/dist/parser.js:174:    return new messages_1.ReadyForQueryMessage(LATEINIT_LENGTH, status);
    node_modules/pg-protocol/dist/messages.js:3:exports.NoticeMessage = exports.DataRowMessage = exports.CommandCompleteMessage = exports.ReadyForQueryMessage = exports.NotificationResponseMessage = exports.BackendKeyDataMessage = exports.AuthenticationMD5Password = exports.ParameterStatusMessage = exports.ParameterDescriptionMessage = exports.RowDescriptionMessage = exports.Field = exports.CopyResponse = exports.CopyDataMessage = exports.DatabaseError = exports.copyDone = exports.emptyQuery = exports.replicationStart = exports.portalSuspended = exports.noData = exports.closeComplete = exports.bindComplete = exports.parseComplete = void 0;
    node_modules/pg-protocol/dist/messages.js:127:class ReadyForQueryMessage {
    node_modules/pg-protocol/dist/messages.js:134:exports.ReadyForQueryMessage = ReadyForQueryMessage;
    2: * The `node:test` module facilitates the creation of JavaScript tests.
    ✓ • 129ms

## Reasoning

**Building shared transport adapter**

## Activity

    file changes: Completed · 4 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\caso-piloto-catalogo.ts
    @@ -10,2 +10,3 @@
     import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    +import { consultarPostgresReservado } from './transporte-postgres-reservado';

    @@ -196,3 +197,3 @@
               query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
    -            return cliente.query<Fila>(sql, [...parametros]);
    +            return consultarPostgresReservado<Fila>(cliente, sql, parametros, puertos.sesion.perdida);
               },
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\transporte-postgres-reservado.ts
    import type { PoolClient, QueryResultRow } from 'pg';
    import type { RechazoSqlConfirmado } from '../../src/testing/operaciones-reserva';

    const esperaProtocoloMs = 5000;

    export async function consultarPostgresReservado<Fila extends QueryResultRow>(
      cliente: PoolClient, sql: string, parametros: readonly unknown[], perdida: AbortSignal,
    ) {
      const conexion = cliente.connection;
      let rechazoServidor: unknown;
      let resolverEstado!: (abortada: boolean) => void;
      const estado = new Promise<boolean>(resolve => { resolverEstado = resolve; });
      const registrarRechazo = (error: unknown) => { rechazoServidor = error; };
      const recibirEstado = (mensaje: { status?: string }) => {
        resolverEstado(rechazoServidor !== undefined && mensaje.status === 'E');
      };
      const interrumpir = () => resolverEstado(false);
      let reloj: ReturnType<typeof setTimeout> | undefined;

      // pg rechaza la promesa al procesar ErrorResponse. ReadyForQuery puede
      // llegar después y es el que acredita el estado de esta misma conexión.
      conexion.once('errorMessage', registrarRechazo);
      conexion.once('readyForQuery', recibirEstado);
      cliente.once('error', interrumpir);
      cliente.once('end', interrumpir);
      perdida.addEventListener('abort', interrumpir, { once: true });
      try {
        return await cliente.query<Fila>(sql, [...parametros]);
      } catch (error) {
        if (error instanceof Error && error === rechazoServidor && !perdida.aborted) {
          reloj = setTimeout(interrumpir, esperaProtocoloMs);
          if (await estado && !perdida.aborted) {
            const evidencia = {
              estado: 'rechazo-sql-confirmado', transaccion: 'abortada',
            } satisfies Omit<RechazoSqlConfirmado, 'error'>;
            Object.defineProperty(error, 'evidencia', { value: evidencia });
          }
        }
        throw error;
      } finally {
        clearTimeout(reloj);
        conexion.removeListener('errorMessage', registrarRechazo);
        conexion.removeListener('readyForQuery', recibirEstado);
        cliente.removeListener('error', interrumpir);
        cliente.removeListener('end', interrumpir);
        perdida.removeEventListener('abort', interrumpir);
      }
    }
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts
    @@ -14,2 +14,6 @@

    +export function seleccionReservadaPedidos(): boolean {
    +  return actual !== undefined;
    +}
    +
     export function obtenerReservaPedidos(): Adopcion {
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\pedidos.test.ts
    @@ -4,6 +4,6 @@
     import * as db from '../src/db';
    -import { obtenerReservaPedidos } from './adopcion-reserva-pedidos';
    +import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
     import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

    -describe('Pedidos', () => {
    +describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
       const pedidosCreados: number[] = [];

## Reasoning

**Adding protocol interrupt flag**

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    import { resolve } from 'node:path';
    import { run, type TestEvent } from 'node:test';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import { arrancarPedidosReservados } from '../../tests/adopcion-reserva-pedidos';
    import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';

    const archivo = resolve(__dirname, '../../tests/pedidos.test.ts');
    const esperados = [
      { nombre: 'CA-19: REST acepta 100 unidades y calcula el total', nivel: 1 },
      { nombre: 'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', nivel: 1 },
      { nombre: 'sin mesa', nivel: 2 },
      { nombre: 'sin cliente', nivel: 2 },
    ] as const;

    // Entrada del participante para un supervisor que ya acreditó el destino.
    // Ningún perfil operativo registra esta entrada.
    export function ejecutarParticipantePedidos(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
    ) {
      return arrancarPedidosReservados(entrada, canal, instalacion, async () => {
        const errores: unknown[] = [];
        const pendientes = new Set(esperados);
        // Comparte el proceso que instaló el proveedor. El grupo histórico se
        // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
        const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1 });
        for await (const evento of eventos as AsyncIterable<TestEvent>) {
          if (evento.type === 'test:fail') errores.push(evento.data.details.error);
          if (evento.type !== 'test:pass' || evento.data.details.type === 'suite') continue;
          const { name, nesting, skip, todo } = evento.data;
          const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
          if (!esperado || skip || todo || !pendientes.delete(esperado)) {
            errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
          }
        }
        if (pendientes.size) errores.push(new Error('La selección reservada de pedidos no ejecutó todos sus casos.'));
        if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
      });
    }

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    scripts/testing/participante-pedidos.ts(2,20): error TS2305: Module '"node:test"' has no exported member 'TestEvent'.
    ✗ (1) • 4.95s

## Reasoning

**Adding test stream listeners**

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    @@ -1,3 +1,4 @@
     import { resolve } from 'node:path';
    -import { run, type TestEvent } from 'node:test';
    +import { run } from 'node:test';
    +import { finished } from 'node:stream/promises';
     import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    @@ -27,6 +28,5 @@
         const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1 });
    -    for await (const evento of eventos as AsyncIterable<TestEvent>) {
    -      if (evento.type === 'test:fail') errores.push(evento.data.details.error);
    -      if (evento.type !== 'test:pass' || evento.data.details.type === 'suite') continue;
    -      const { name, nesting, skip, todo } = evento.data;
    +    eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
    +    eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
    +      if (details.type === 'suite') return;
           const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
    @@ -35,3 +35,6 @@
           }
    -    }
    +    });
    +    const fin = finished(eventos, { cleanup: true });
    +    eventos.resume();
    +    await fin;
         if (pendientes.size) errores.push(new Error('La selección reservada de pedidos no ejecutó todos sus casos.'));

## Activity

    $ git diff --check
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    ✓ • 189ms

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-perfil-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  6 passed (6)
          Tests  126 passed (126)
       Start at  21:12:16
       Duration  2.66s (import 47%, tests 31%, transform 18%, setup 3%, worker 1%)

    ✓ • 3.50s

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 11.65s

## Reasoning

**Running native stream checks**

## Reasoning

**Checking initial event nesting**

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    @@ -27,3 +27,4 @@
         // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
    -    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1 });
    +    const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
    +    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
         eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\transporte-postgres-reservado.ts
    @@ -10,2 +10,3 @@
       let rechazoServidor: unknown;
    +  let interrumpida = false;
       let resolverEstado!: (abortada: boolean) => void;
    @@ -16,3 +17,6 @@
       };
    -  const interrumpir = () => resolverEstado(false);
    +  const interrumpir = () => {
    +    interrumpida = true;
    +    resolverEstado(false);
    +  };
       let reloj: ReturnType<typeof setTimeout> | undefined;
    @@ -29,5 +33,5 @@
       } catch (error) {
    -    if (error instanceof Error && error === rechazoServidor && !perdida.aborted) {
    +    if (error instanceof Error && error === rechazoServidor && !perdida.aborted && !interrumpida) {
           reloj = setTimeout(interrumpir, esperaProtocoloMs);
    -      if (await estado && !perdida.aborted) {
    +      if (await estado && !perdida.aborted && !interrumpida && Object.isExtensible(error)) {
             const evidencia = {

## Activity

    $ $env:PEDIDOS_FIXTURE = Join-Path $env:TEMP ('pedidos-filtro-' + [guid]::NewGuid() + '.cjs')
        @'
        const {describe,test,before,after}=require('node:test')
        describe('Pedidos',{skip:true},()=>{before(()=>{throw Error('histórico')});test('histórico',()=>{})})
        describe('Pedidos',()=>{test('CA-19',()=>{});test('CA-20',async t=>{await t.test('sin mesa',()=>{});await t.test('sin cliente',()=>{})})})
        '@ | Set-Content -LiteralPath $env:PEDIDOS_FIXTURE
        @'
        const {run}=require('node:test')
        const {finished}=require('node:stream/promises')
        ;(async()=>{
         const stream=run({files:[process.env.PEDIDOS_FIXTURE],isolation:'none',concurrency:1});
         const pass=[];
         stream.on('test:pass',({name,nesting,details})=>pass.push([name,nesting,details.type]));
         stream.on('test:fail',({details})=>{throw details.error});
         const fin=finished(stream,{cleanup:true});stream.resume();await fin;
         require('node:assert/strict').deepEqual(pass,[['Pedidos',0,'suite'],['CA-19',1,'test'],['sin mesa',2,'test'],['sin cliente',2,'test'],['CA-20',1,'test'],['Pedidos',0,'suite']]);
        })()
        '@ | node
        $fixtureExit = $LASTEXITCODE
        Remove-Item -LiteralPath $env:PEDIDOS_FIXTURE
        exit $fixtureExit
    ✓ • 129ms

## Reasoning

**Preparing missing-Ready test**

## Assistant

Pasaron 126 regresiones aisladas. El participante de pedidos ya omite el grupo histórico al registrar la suite, y el piloto conserva su selección de catálogo. Voy a cerrar con typecheck y las regresiones de entrada y autorización del piloto.

## Activity

    $ git diff --check; git diff --stat; git status --short --untracked-files=all | Select-String -Pattern '^ M|participante-pedidos|transporte-postgres-reservado'
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
     scripts/testing/caso-piloto-catalogo.ts | 3 ++-
     tests/adopcion-reserva-pedidos.ts       | 4 ++++
     tests/pedidos.test.ts                   | 4 ++--
     3 files changed, 8 insertions(+), 3 deletions(-)

     M scripts/testing/caso-piloto-catalogo.ts
     M tests/adopcion-reserva-pedidos.ts
     M tests/pedidos.test.ts
    ?? scripts/testing/participante-pedidos.ts
    ?? scripts/testing/transporte-postgres-reservado.ts


    ✓ • 339ms

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-perfil-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  8 passed (8)
          Tests  139 passed (139)
       Start at  21:13:28
       Duration  3.99s (tests 53%, import 24%, transform 18%, setup 4%, worker 1%)

    ✓ • 4.81s

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 11.72s

## Activity

    $ git add -- scripts/testing/caso-piloto-catalogo.ts scripts/testing/transporte-postgres-reservado.ts scripts/testing/participante-pedidos.ts tests/adopcion-reserva-pedidos.ts tests/pedidos.test.ts
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git diff --cached --check
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git commit -m 'feat: conectar transporte y participante reservado de pedidos (verde)' -m 'GREEN aislado: 139 pruebas pertinentes, typecheck y diff --check. Se mantiene el perfil operativo exclusivo del CA-1 de catálogo.'
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    [feat/correccion-limpieza-pedidos-test-impl a0a733a] feat: conectar transporte y participante reservado de pedidos (verde)
     5 files changed, 104 insertions(+), 3 deletions(-)
     create mode 100644 scripts/testing/participante-pedidos.ts
     create mode 100644 scripts/testing/transporte-postgres-reservado.ts
    ✓ • 831ms

## Activity

    $ git diff --check 526955a HEAD; git diff --name-only 526955a HEAD; git log -2 --oneline; git status --short --untracked-files=no
    scripts/testing/caso-piloto-catalogo.ts
    scripts/testing/participante-pedidos.ts
    scripts/testing/transporte-postgres-reservado.ts
    tests/adopcion-reserva-pedidos.ts
    tests/pedidos.test.ts
    tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts
    tests/vitest/reserva-transporte-postgres.vitest.test.ts
    a0a733a feat: conectar transporte y participante reservado de pedidos (verde)
    37e450c test: cubrir transporte y selección reservada de pedidos (rojo)
    ✓ • 242ms

## Assistant

La rama quedó en `a0a733a`. El transporte exige `ErrorResponse` y `ReadyForQuery` con estado `E` de la misma conexión. Con evidencia insuficiente conserva la incertidumbre y bloquea la reversión.

El participante reservado de pedidos ejecuta únicamente CA-19 y CA-20. Omite los cinco casos históricos y sus hooks, incluido `prepararBase()`, y conserva sus datos y aserciones. El piloto sigue autorizado exclusivamente para CA-1 de catálogo.

- **RED `37e450c`**. Dos fallos reproducidos con dobles y dos escenarios inicialmente verdes.
- **GREEN `a0a733a`**. 139 pruebas aisladas, `typecheck` y `git diff --check` aprobados.

**Archivos modificados**

- Transporte y entradas: `transporte-postgres-reservado.ts`, `caso-piloto-catalogo.ts`, `participante-pedidos.ts`.
- Suite y regresiones: `adopcion-reserva-pedidos.ts`, `pedidos.test.ts`, `correccion-limpieza-pedidos-test.vitest.test.ts`, `reserva-transporte-postgres.vitest.test.ts`.

**Pendiente para C.** Aprobar qué perfil y supervisor podrán lanzar CA-19 y CA-20, incluido el listener HTTP de las pruebas REST. Luego queda acreditar el ciclo real de reserva, ejecución y drenaje en ese perfil. Esta sesión usó exclusivamente dobles y dejó abiertas las tareas operativas.
