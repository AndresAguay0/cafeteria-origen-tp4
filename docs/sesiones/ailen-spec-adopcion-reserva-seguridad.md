# Codex conversation

## User

Actuá exclusivamente en fase SDD como integrante E, responsable de infraestructura, testing y documentación.

Objetivo: preparar el change OpenSpec `adopcion-reserva-seguridad` para habilitar la ejecución reservada de los consumidores del integrante C, reutilizando la infraestructura existente y sin ampliar el alcance acordado.

Antes de editar, revisar AGENTS.md, decisiones.md y los siguientes changes:

- reserva-exclusiva-testing
- adopcion-reserva-limpieza-pedidos
- adopcion-reserva-migracion-funcional-tp4
- fixtures-usuario-uuid-externo
- verificacion-autorizacion-campos
- adaptacion-tests-tp4-csrf-graphql
- migracion-csrf-token-graphql
- base-testing
- infra-testing

Revisar estáticamente los puntos de entrada, supervisor, bootstrap, proveedor reservado, participante de pedidos, hooks y selecciones actuales.

La infraestructura compartida de usuarios exclusivos, conexiones reservadas y sesiones propias está desarrollada en feat/infra-reserva-compartida-impl, pendiente de integración. Sus commits no deben trasladarse a esta rama de especificación ni considerarse ya integrados.

Fabricio confirmó su conformidad con la firma vigente de conUsuarioExclusivo, UUID externo, garantías de propiedad, retirada de sesiones propias incluso ante respuestas de login perdidas, admisión explícita de falla 30, selecciones persistentes de CSRF y coordinación previa de ventanas de ejecución.

Preparar proposal.md, design.md, tasks.md y los deltas de especificación estrictamente necesarios.

Requisitos:

1. Contemplar la selección explícita de CA-24 a CA-29 de verificacion-autorizacion-campos en tests/seguridad-graphql.test.ts, incluyendo los subtests independientes por rol de CA-26 y CA-29. No confundirlos con otros CA de igual numeración.

2. Contemplar selecciones independientes para los recorridos persistentes de adaptacion-tests-tp4-csrf-graphql en tests/seguridad.test.ts y tests/seguridad-sesion-cookies.test.ts. Identificar cuáles requieren PostgreSQL, cuáles admiten dobles aislados y qué hooks e importaciones pueden impedir una selección segura. No inventar nombres de tests todavía inexistentes ni admitir suites completas por defecto.

3. Reutilizar reserva persistente, acreditación vigente, destino privado, decisión 56, proveedor de conexiones y supervisor de cierre. No habilitar modalidades nuevas sin evidencia.

4. Exigir acreditación antes de importar suites, aplicación, pools, hooks o iniciar escucha. Rechazar selecciones desconocidas, parciales o incompatibles antes de efectos.

5. Preservar la firma de conUsuarioExclusivo y el UUID externo. Acreditar que las peticiones HTTP y la fixture utilizan el mismo almacén de sesiones. Garantizar que las peticiones pendientes finalicen antes de retirar sesiones y eliminar usuarios. Ante incertidumbre, impedir bajas inseguras y conservar la barrera.

6. Reutilizar el transporte HTTP privado, Supertest, aplicación y middleware reales. Mantener las protecciones vigentes. No sustituir controles de seguridad por dobles durante la validación operativa.

7. Distinguir las necesidades específicas de CSRF: mismo agente y sesión, transporte REST y GraphQL según el contrato aprobado, aislamiento de archivos y procesos cuando corresponda. No implementar los auxiliares, agentes, aserciones ni limpieza específica que corresponden a C.

8. Preservar las garantías de propiedad, limpieza individual y agregación de errores. No utilizar reset, seed, TRUNCATE, borrados por prefijo ni inicializaciones globales como limpieza de casos.

9. Definir criterios de aceptación verificables para admisión, aislamiento, pérdida de acreditación, sesiones, drenaje HTTP, selecciones CSRF y cierre supervisado. Los nuevos mecanismos de infraestructura deberán seguir RED/GREEN auténtico con puertos simulados y sin efectos externos.

10. Mantener independientes las autorizaciones de catálogo, pedidos, migración funcional, falla 30 y CSRF. No habilitar automáticamente npm test, test:seguridad ni descubrimiento global. La integración de runners generales requiere su propio acuerdo explícito.

11. Definir las condiciones de validación operativa posterior: revisión e integración, destino autorizado, custodia vigente, selección exacta, evidencia individual, limpieza y cierre positivo. Distinguir las pruebas aisladas de las ejecuciones reales.

12. Mantener fuera del alcance los cambios productivos, SDL, dependencias, frontend, implementación de casos de seguridad de C, retiro del GET CSRF, Playwright y nuevas funcionalidades no exigidas.

Las tareas deben permanecer sin marcar y distinguir claramente aprobación, TDD aislado, integración, acreditación operativa y entrega de interfaces a C.

No modificar los changes existentes sin identificar primero una contradicción que requiera coordinación. Si detectás una decisión pendiente, informala y detené únicamente la parte afectada.

No ejecutar aplicación, PostgreSQL, Docker, npm test, test:seguridad ni baterías generales.

No implementar código, crear commits, hacer push ni abrir PR.

Validar exclusivamente el nuevo change con openspec validate adopcion-reserva-seguridad --strict y git diff --check.

Al finalizar, informar archivos creados, criterios de aceptación, dependencias, decisiones pendientes, resultados de validación y confirmación de que no se modificó código.

## Assistant

Voy a usar las habilidades de OpenSpec y `openspec-propose` para revisar los contratos vigentes y preparar el change en fase SDD. La revisión de la rama de infraestructura y de los consumidores será estática.

## Activity

    $ Get-Content AGENTS.md; Get-Content decisiones.md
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
    ✓ • 245ms

## Activity

    $ rg --files openspec; rg --files tests
    openspec\changes\verificacion-autorizacion-campos\tasks.md
    openspec\specs\sesion-cookies\spec.md
    openspec\changes\verificacion-autorizacion-campos\specs\autorizacion\spec.md
    openspec\changes\verificacion-autorizacion-campos\proposal.md
    openspec\changes\verificacion-autorizacion-campos\design.md
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\base-testing\tasks.md
    openspec\changes\frontend-barra\tasks.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\limpieza-pedidos-test\tasks.md
    openspec\changes\base-testing\specs\base-testing\spec.md
    openspec\changes\base-testing\proposal.md
    openspec\changes\base-testing\design.md
    openspec\changes\frontend-barra\specs\frontend-barra\spec.md
    openspec\changes\frontend-barra\proposal.md
    openspec\changes\frontend-barra\design.md
    openspec\changes\probar-conexion-sin-shell\tasks.md
    openspec\changes\frontend-resenas\tasks.md
    openspec\changes\autorizacion-usuarios-rest-rol\tasks.md
    openspec\changes\frontend-admin\tasks.md
    openspec\changes\probar-conexion-sin-shell\specs\probar-conexion-sin-shell\spec.md
    openspec\changes\probar-conexion-sin-shell\proposal.md
    openspec\changes\limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md
    openspec\changes\limpieza-pedidos-test\proposal.md
    openspec\changes\limpieza-pedidos-test\design.md
    openspec\changes\autorizacion-usuarios-rest-rol\specs\usuarios-rest\spec.md
    openspec\changes\autorizacion-usuarios-rest-rol\proposal.md
    openspec\changes\autorizacion-usuarios-rest-rol\design.md
    openspec\changes\playwright-e2e\tasks.md
    openspec\changes\frontend-resenas\specs\frontend-resenas\spec.md
    openspec\changes\frontend-resenas\proposal.md
    openspec\changes\frontend-resenas\design.md
    openspec\changes\frontend-admin\specs\frontend-admin\spec.md
    openspec\changes\frontend-admin\proposal.md
    openspec\changes\frontend-admin\design.md
    openspec\changes\infra-testing\tasks.md
    openspec\changes\playwright-e2e\specs\playwright-e2e\spec.md
    openspec\changes\playwright-e2e\proposal.md
    openspec\changes\playwright-e2e\design.md
    openspec\changes\migracion-csrf-token-graphql\tasks.md
    openspec\changes\fixtures-usuario-uuid-externo\tasks.md
    openspec\specs\sesion\spec.md
    openspec\changes\infra-testing\specs\testing-infrastructure\spec.md
    openspec\changes\infra-testing\proposal.md
    openspec\changes\infra-testing\design.md
    openspec\changes\migracion-csrf-token-graphql\specs\sesion\spec.md
    openspec\changes\migracion-csrf-token-graphql\proposal.md
    openspec\changes\migracion-csrf-token-graphql\design.md
    openspec\changes\archive\2026-12-21-compatibilidad-seguridad-frontend\tasks.md
    openspec\changes\frontend-catalogo\tasks.md
    openspec\changes\imagenes-ruta\tasks.md
    openspec\changes\migracion-tests-funcionales-tp4\tasks.md
    openspec\changes\login-tiempo-uniforme\tasks.md
    openspec\changes\fixtures-usuario-uuid-externo\specs\testing-infrastructure\spec.md
    openspec\changes\fixtures-usuario-uuid-externo\proposal.md
    openspec\changes\fixtures-usuario-uuid-externo\design.md
    openspec\changes\archive\2026-12-21-compatibilidad-seguridad-frontend\specs\limites-consulta\spec.md
    openspec\changes\archive\2026-12-21-compatibilidad-seguridad-frontend\proposal.md
    openspec\changes\archive\2026-12-21-compatibilidad-seguridad-frontend\design.md
    openspec\changes\csrf-admin-productos\tasks.md
    openspec\specs\servidor-graphql\spec.md
    openspec\changes\imagenes-ruta\specs\imagenes-ruta\spec.md
    openspec\changes\imagenes-ruta\proposal.md
    openspec\changes\frontend-catalogo\specs\frontend-catalogo\spec.md
    openspec\changes\frontend-catalogo\proposal.md
    openspec\changes\frontend-catalogo\design.md
    openspec\changes\archive\2026-12-20-dataloader-pedidos\tasks.md
    openspec\changes\login-tiempo-uniforme\specs\login-tiempo-uniforme\spec.md
    openspec\changes\login-tiempo-uniforme\proposal.md
    openspec\changes\login-tiempo-uniforme\design.md
    openspec\changes\migracion-tests-funcionales-tp4\design.md
    openspec\changes\migracion-tests-funcionales-tp4\proposal.md
    openspec\changes\frontend-sesion\tasks.md
    openspec\changes\csrf-admin-productos\specs\csrf-admin-productos\spec.md
    openspec\changes\csrf-admin-productos\proposal.md
    openspec\changes\frontend-carrito-pedidos\tasks.md
    openspec\specs\cola-barra\spec.md
    openspec\changes\archive\2026-12-20-dataloader-pedidos\specs\dataloader-pedidos\spec.md
    openspec\changes\archive\2026-12-20-dataloader-pedidos\proposal.md
    openspec\changes\archive\2026-12-20-dataloader-pedidos\design.md
    openspec\changes\correccion-limpieza-pedidos-test\tasks.md
    openspec\specs\catalogo-productos\spec.md
    openspec\specs\resenas-rest\spec.md
    openspec\changes\archive\2026-12-20-compatibilidad-entorno-seguridad-graphql\tasks.md
    openspec\changes\frontend-sesion\specs\frontend-sesion\spec.md
    openspec\changes\frontend-sesion\proposal.md
    openspec\changes\frontend-sesion\design.md
    openspec\changes\frontend-carrito-pedidos\specs\frontend-carrito-pedidos\spec.md
    openspec\changes\frontend-carrito-pedidos\proposal.md
    openspec\changes\frontend-carrito-pedidos\design.md
    openspec\config.yaml
    openspec\specs\autorizacion-reportes-rest\spec.md
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md
    openspec\changes\correccion-limpieza-pedidos-test\proposal.md
    openspec\changes\correccion-limpieza-pedidos-test\design.md
    openspec\specs\resenas\spec.md
    openspec\specs\administracion-productos\spec.md
    openspec\specs\autorizacion\spec.md
    openspec\specs\administracion\spec.md
    openspec\changes\cliente-graphql\tasks.md
    openspec\specs\reportes\spec.md
    openspec\changes\archive\2026-12-20-compatibilidad-entorno-seguridad-graphql\specs\servidor-graphql\spec.md
    openspec\specs\administracion-usuarios\spec.md
    openspec\specs\dataloader-pedidos\spec.md
    openspec\specs\consulta-pedido\spec.md
    openspec\specs\limites-consulta\spec.md
    openspec\changes\archive\2026-12-20-compatibilidad-entorno-seguridad-graphql\specs\limites-consulta\spec.md
    openspec\changes\archive\2026-12-20-compatibilidad-entorno-seguridad-graphql\proposal.md
    openspec\changes\archive\2026-12-20-compatibilidad-entorno-seguridad-graphql\design.md
    openspec\specs\crear-pedido\spec.md
    openspec\specs\gestion-pedidos\spec.md
    openspec\specs\graphql-codegen\spec.md
    openspec\changes\cliente-graphql\specs\cliente-graphql\spec.md
    openspec\changes\cliente-graphql\proposal.md
    openspec\changes\cliente-graphql\design.md
    openspec\changes\archive\2026-12-20-cola-barra\tasks.md
    openspec\changes\archive\2026-12-18-administracion-productos\tasks.md
    openspec\changes\archive\2026-12-17-resenas-rest-admin\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\catalogo-variedades\tasks.md
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md
    openspec\changes\migracion-tests-funcionales-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\archive\2026-12-18-administracion-productos\specs\administracion-productos\spec.md
    openspec\changes\archive\2026-12-20-cola-barra\specs\cola-barra\spec.md
    openspec\changes\archive\2026-12-20-cola-barra\proposal.md
    openspec\changes\archive\2026-12-20-cola-barra\design.md
    openspec\changes\archive\2026-12-18-administracion-productos\proposal.md
    openspec\changes\archive\2026-12-18-administracion-productos\design.md
    openspec\changes\catalogo-variedades\specs\catalogo-variedades\spec.md
    openspec\changes\catalogo-variedades\proposal.md
    openspec\changes\catalogo-variedades\design.md
    openspec\changes\archive\2026-12-17-resenas-rest-admin\specs\resenas-rest\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    openspec\changes\archive\2026-12-17-sesion-cookies\tasks.md
    openspec\changes\archive\2026-12-17-autorizacion-rol\tasks.md
    openspec\changes\archive\2026-12-18-graphql-codegen\tasks.md
    openspec\changes\archive\2026-12-18-limite-body-graphql\specs\servidor-graphql\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\archive\2026-12-18-limite-body-graphql\proposal.md
    openspec\changes\archive\2026-12-18-limite-body-graphql\design.md
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md
    openspec\changes\archive\2026-12-17-resenas-rest-admin\specs\resenas\spec.md
    openspec\changes\archive\2026-12-17-resenas-rest-admin\proposal.md
    openspec\changes\archive\2026-12-17-resenas-rest-admin\design.md
    openspec\changes\archive\2026-12-16-resenas\tasks.md
    openspec\changes\archive\2026-12-17-limites-consulta\tasks.md
    openspec\changes\archive\2026-12-17-sesion-cookies\specs\sesion-cookies\spec.md
    openspec\changes\archive\2026-12-17-sesion-cookies\proposal.md
    openspec\changes\archive\2026-12-17-sesion-cookies\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    openspec\changes\archive\2026-12-18-graphql-codegen\specs\graphql-codegen\spec.md
    openspec\changes\archive\2026-12-18-graphql-codegen\proposal.md
    openspec\changes\archive\2026-12-18-graphql-codegen\design.md
    openspec\changes\archive\2026-12-18-introspeccion-produccion\tasks.md
    openspec\changes\archive\2026-12-19-gestion-pedidos\specs\gestion-pedidos\spec.md
    openspec\changes\archive\2026-12-19-gestion-pedidos\proposal.md
    openspec\changes\archive\2026-12-19-gestion-pedidos\design.md
    openspec\changes\archive\2026-12-17-sesion\tasks.md
    openspec\changes\archive\2026-12-18-crear-pedido\tasks.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\tasks.md
    openspec\changes\archive\2026-12-16-resenas\specs\resenas\spec.md
    openspec\changes\archive\2026-12-16-resenas\proposal.md
    openspec\changes\archive\2026-12-17-limites-consulta\specs\limites-consulta\spec.md
    openspec\changes\archive\2026-12-16-resenas\design.md
    openspec\changes\archive\2026-12-17-limites-consulta\proposal.md
    openspec\changes\archive\2026-12-17-autorizacion-rol\design.md
    openspec\changes\archive\2026-12-17-limites-consulta\design.md
    openspec\changes\archive\2026-12-18-introspeccion-produccion\specs\servidor-graphql\spec.md
    openspec\changes\archive\2026-12-18-introspeccion-produccion\proposal.md
    openspec\changes\archive\2026-12-18-introspeccion-produccion\design.md
    openspec\changes\archive\2026-12-18-crear-pedido\specs\crear-pedido\spec.md
    openspec\changes\archive\2026-12-18-crear-pedido\proposal.md
    openspec\changes\archive\2026-12-18-crear-pedido\design.md
    openspec\changes\archive\2026-12-19-consulta-pedido\tasks.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\sesion-cookies\spec.md
    openspec\changes\archive\2026-12-17-sesion\specs\sesion\spec.md
    openspec\changes\archive\2026-12-17-sesion\proposal.md
    openspec\changes\archive\2026-12-17-sesion\design.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\sesion\spec.md
    openspec\changes\archive\2026-12-17-catalogo-productos\tasks.md
    openspec\changes\archive\2026-12-17-servidor-graphql\tasks.md
    openspec\changes\archive\2026-12-19-administracion-reportes\tasks.md
    openspec\changes\archive\2026-12-17-administracion\tasks.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\imagenes-ruta\spec.md
    openspec\changes\archive\2026-12-19-consulta-pedido\specs\consulta-pedido\spec.md
    openspec\changes\archive\2026-12-19-consulta-pedido\proposal.md
    openspec\changes\archive\2026-12-19-consulta-pedido\design.md
    openspec\changes\archive\2026-12-18-administracion-usuarios\tasks.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\crear-pedido\spec.md
    openspec\changes\archive\2026-12-17-catalogo-productos\specs\catalogo-productos\spec.md
    openspec\changes\archive\2026-12-17-catalogo-productos\proposal.md
    openspec\changes\archive\2026-12-17-catalogo-productos\design.md
    openspec\changes\archive\2026-12-17-servidor-graphql\design.md
    openspec\changes\archive\2026-12-17-servidor-graphql\proposal.md
    openspec\changes\archive\2026-12-18-administracion-usuarios\design.md
    openspec\changes\archive\2026-12-18-administracion-usuarios\proposal.md
    openspec\changes\archive\2026-12-19-administracion-reportes\design.md
    openspec\changes\archive\2026-12-19-administracion-reportes\proposal.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\design.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\proposal.md
    openspec\changes\archive\2026-12-17-administracion\design.md
    openspec\changes\archive\2026-12-17-administracion\proposal.md
    openspec\changes\archive\2026-12-17-autorizacion-rol\proposal.md
    openspec\changes\archive\2026-12-17-servidor-graphql\specs\servidor-graphql\spec.md
    openspec\changes\archive\2026-12-17-administracion\specs\administracion\spec.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\administracion\spec.md
    openspec\changes\archive\2026-12-19-autorizacion-reportes-rest\tasks.md
    openspec\changes\archive\2026-12-19-administracion-reportes\specs\reportes\spec.md
    openspec\changes\archive\2026-12-19-autorizacion-reportes-rest\design.md
    openspec\changes\archive\2026-12-19-autorizacion-reportes-rest\proposal.md
    openspec\changes\archive\2026-12-18-administracion-usuarios\specs\administracion-usuarios\spec.md
    openspec\changes\archive\2026-12-19-autorizacion-reportes-rest\specs\autorizacion-reportes-rest\spec.md
    openspec\changes\archive\2026-12-17-autorizacion-rol\specs\autorizacion\spec.md
    tests\consulta-pedido-http.test.ts
    tests\consulta-pedido-detalle.test.ts
    tests\comprobar-aislamiento.cjs
    tests\compatibilidad-entorno.test.ts
    tests\casos-delegacion.cjs
    tests\cola-barra-listado.test.ts
    tests\autorizacion.test.ts
    tests\cola-barra-contrato.test.ts
    tests\auth.test.ts
    tests\catalogo-seguridad.test.ts
    tests\aislar-pg.cjs
    tests\catalogo-graphql.test.ts
    tests\adopcion-reserva-pedidos.ts
    tests\administracion.test.ts
    tests\administracion-usuarios.test.ts
    tests\administracion-productos.test.ts
    tests\gestion-pedidos-acceso.test.ts
    tests\entorno-seguridad.ts
    tests\dataloader-pedidos-medicion.test.ts
    tests\ejecutar-desarrollo.cjs
    tests\dataloader-pedidos-invalidacion.test.ts
    tests\crear-pedido.test.ts
    tests\consulta-pedido.test.ts
    tests\consulta-pedido-mesa.test.ts
    tests\dataloader-pedidos-mesa.test.ts
    tests\documentos-frontend.ts
    tests\helpers.ts
    tests\gestion-pedidos-transiciones.test.ts
    tests\gestion-pedidos-mutacion.test.ts
    tests\gestion-pedidos-limites.test.ts
    tests\gestion-pedidos-filtros.test.ts
    tests\introspeccion-hijo.ts
    tests\e2e\pedidos.ts
    tests\e2e\cliente.e2e.ts
    tests\e2e\barra.e2e.ts
    tests\seguridad-fuerza-bruta.test.ts
    tests\seguridad-csrf-token-graphql.test.ts
    tests\seguridad-csrf-admin-productos.test.ts
    tests\seguridad-administracion-usuarios.test.ts
    tests\seguridad-administracion-productos.test.ts
    tests\seguridad-administracion-graphql.test.ts
    tests\resenas.test.ts
    tests\reportes.test.ts
    tests\reportes-graphql.test.ts
    tests\productos.test.ts
    tests\pedidos.test.ts
    tests\limpieza-pedidos-test.test.ts
    tests\seguridad-probar-conexion.test.ts
    tests\seguridad-login.test.ts
    tests\seguridad-login-tiempo.test.ts
    tests\seguridad-limites-consulta.test.ts
    tests\seguridad-imagenes-ruta.test.ts
    tests\seguridad-graphql.test.ts
    tests\seguridad-resenas-graphql.test.ts
    tests\seguridad-reportes-rest.test.ts
    tests\seguridad-reportes-graphql.test.ts
    tests\seguridad-resenas-rest.test.ts
    tests\seguridad-sesion-cookies.test.ts
    tests\integration\catalogo-variedades.integration.test.ts
    tests\integration\base-testing-reset-seed.integration.test.ts
    tests\integration\base-testing-privileges.integration.test.ts
    tests\infra-playwright\arbol.aislada.cjs
    tests\infra-playwright\ejecutar.cjs
    tests\infra-playwright\descubrimiento.check.ts
    tests\infra-playwright\composicion.check.ts
    tests\infra-playwright\integracion.check.ts
    tests\infra-playwright\entrada.aislada.cjs
    tests\infra-playwright\integracion.ts
    tests\seguridad-sesion-limite.test.ts
    tests\seguridad-sesion-graphql.test.ts
    tests\seguridad.test.ts
    tests\infra-playwright\lanzador.check.ts
    tests\infra-playwright\pausa.ts
    tests\infra-playwright\suites.check.ts
    tests\infra-playwright\senuelo.cjs
    tests\infra-playwright\salida.check.ts
    tests\infra-playwright\preparacion.check.ts
    tests\sesion-expiracion.test.ts
    tests\servidor-graphql.test.ts
    tests\sesion.test.ts
    tests\usuario-exclusivo.ts
    tests\transporte-documentos-frontend.ts
    tests\vitest\base-testing-entornos.vitest.test.ts
    tests\vitest\base-testing-empaquetado.vitest.test.ts
    tests\vitest\base-testing-compose.vitest.test.ts
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests\vitest\base-testing-limpieza.vitest.test.ts
    tests\vitest\base-testing-isolation.vitest.test.ts
    tests\vitest\base-testing-privileges.vitest.test.ts
    tests\vitest\base-testing-reset-seed.vitest.test.ts
    tests\verificacion-e2e\supervisar.ps1
    tests\verificacion-e2e\procesos.cjs
    tests\verificacion-e2e\lectura.ts
    tests\vitest\ca-2-node-runner.vitest.test.ts
    tests\vitest\ca-10-state-restoration.vitest.test.ts
    tests\vitest\ca-1-discovery.vitest.test.ts
    tests\vitest\ca-3-node-environment.vitest.test.ts
    tests\vitest\ca-4-dom-environment.dom.vitest.test.ts
    tests\vitest\frontend-admin-concurrencia.dom.vitest.test.ts
    tests\vitest\frontend-admin-acceso.dom.vitest.test.ts
    tests\vitest\usuario-exclusivo.vitest.test.ts
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts
    tests\vitest\transporte-postgres-sesion-control.vitest.test.ts
    tests\vitest\transporte-documentos-frontend.vitest.test.ts
    tests\vitest\reserva-transporte-postgres.vitest.test.ts
    tests\vitest\reserva-transporte-docker-montajes.vitest.test.ts
    tests\vitest\reserva-transporte-docker-autorizacion.vitest.test.ts
    tests\vitest\reserva-transporte-comandos-docker.vitest.test.ts
    tests\vitest\reserva-supervisor-piloto-docker.vitest.test.ts
    tests\vitest\reserva-sonda-postgres-preflight.vitest.test.ts
    tests\vitest\reserva-sonda-pg-concreta.vitest.test.ts
    tests\vitest\reserva-sesion-control.vitest.test.ts
    tests\vitest\reserva-registro-persistente.vitest.test.ts
    tests\vitest\reserva-proveedor-db.vitest.test.ts
    tests\vitest\reserva-preparacion-pedidos.vitest.test.ts
    tests\vitest\reserva-preflight-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pg-guard.vitest.test.ts
    tests\vitest\reserva-perfil-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pedidos-node.vitest.test.ts
    tests\vitest\reserva-operaciones.vitest.test.ts
    tests\vitest\reserva-inventario-docker.vitest.test.ts
    tests\vitest\reserva-inspeccion-docker-host.vitest.test.ts
    tests\vitest\reserva-imagenes-piloto-docker.vitest.test.ts
    tests\vitest\reserva-guardas.vitest.test.ts
    tests\vitest\reserva-exclusiva-testing.vitest.test.ts
    tests\vitest\reserva-entrada-piloto-docker.vitest.test.ts
    tests\vitest\reserva-custodia-volumen-docker.vitest.test.ts
    tests\vitest\reserva-custodia-registro-piloto.vitest.test.ts
    tests\vitest\reserva-custodia-host-linux.vitest.test.ts
    tests\vitest\reserva-cierre.vitest.test.ts
    tests\vitest\reserva-caso-piloto-catalogo.vitest.test.ts
    tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    tests\vitest\reserva-bootstrap.vitest.test.ts
    tests\vitest\reserva-aprovisionamiento-piloto.vitest.test.ts
    tests\vitest\reserva-almacen-disco.vitest.test.ts
    tests\vitest\reserva-aislamiento.vitest.test.ts
    tests\vitest\cliente-graphql.vitest.test.ts
    tests\vitest\cliente-graphql-imagenes.vitest.test.ts
    tests\vitest\cliente-graphql-errores.vitest.test.ts
    tests\vitest\cliente-graphql-comunicacion.vitest.test.ts
    tests\vitest\cliente-graphql-admin.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-validacion.dom.vitest.test.ts
    tests\vitest\catalogo-variedades.vitest.test.ts
    tests\vitest\ca-9-typed-mocks.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts
    tests\vitest\ca-6-8-runner-aggregation.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones.dom.vitest.test.ts
    tests\vitest\ca-5-single-run.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones-adicionales.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-persistencia.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts
    tests\vitest\frontend-barra-inicializacion.dom.vitest.test.ts
    tests\vitest\dataloader-pedidos.vitest.test.ts
    tests\vitest\dataloader-pedidos-invalidacion.vitest.test.ts
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
    tests\vitest\frontend-barra-consulta.dom.vitest.test.ts
    tests\vitest\fixtures\base-testing-npm.mjs
    tests\vitest\frontend-admin-usuarios.dom.vitest.test.ts
    tests\vitest\fixtures\approved-node-selections.json
    tests\vitest\frontend-admin-resenas.dom.vitest.test.ts
    tests\vitest\frontend-admin-reportes.dom.vitest.test.ts
    tests\vitest\frontend-admin-recuperacion.dom.vitest.test.ts
    tests\vitest\frontend-admin-productos.dom.vitest.test.ts
    tests\vitest\frontend-admin-pedidos.dom.vitest.test.ts
    tests\vitest\frontend-admin-imagenes.dom.vitest.test.ts
    tests\vitest\frontend-admin-herramientas.dom.vitest.test.ts
    tests\vitest\frontend-admin-cuenta.dom.vitest.test.ts
    tests\vitest\frontend-sesion-borrador-reverificacion.dom.vitest.test.ts
    tests\vitest\frontend-sesion-borrador-reintento.dom.vitest.test.ts
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts
    tests\vitest\frontend-resenas-consulta.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-recuperacion.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-presentacion.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-interacciones.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-consulta.dom.vitest.test.ts
    tests\vitest\frontend-sesion-regresiones.dom.vitest.test.ts
    tests\vitest\frontend-sesion-inicio.dom.vitest.test.ts
    tests\vitest\frontend-sesion-concurrencia.dom.vitest.test.ts
    tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts
    tests\vitest\fixtures\pedidos-runner.ts
    tests\vitest\frontend-sesion-roles.dom.vitest.test.ts
    tests\vitest\frontend-sesion-reporte-variedad.dom.vitest.test.ts
    tests\vitest\frontend-sesion.dom.vitest.test.ts
    tests\vitest\graphql-codegen.vitest.test.ts
    tests\vitest\helpers\doubles.ts
    tests\vitest\fixtures\codegen\valid.fixture
    tests\vitest\fixtures\codegen\invalid.fixture
    tests\vitest\fixtures\reserva-bootstrap\suite.ts
    tests\vitest\fixtures\reserva-bootstrap\efectos.ts
    tests\vitest\fixtures\reserva-bootstrap\app.ts
    ✓ • 254ms

## Activity

    $ Get-Content .agents/skills/openspec/SKILL.md; Get-Content .agents/skills/openspec-propose/SKILL.md; git status --short --branch; git branch -a
    ---
    name: openspec
    description: The starting point for anything OpenSpec. Use for any edit to openspec/config.yaml, even a single rule. Use when the user asks for OpenSpec work without naming a skill, is unsure how to do something in OpenSpec, asks where a change stands or what to do next, or asks for several OpenSpec steps at once. Also use when the user says "openspec" and no more specific OpenSpec skill fits.
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
      references: "0d38a532e6f8"
    ---

    OpenSpec helps people and coding agents agree on what software should do, and keeps that agreement true as the code changes. Each change is planned as an update to the specs, reviewed before code is written, and merged into them once it is built.

    Use the reference or workflow skill that matches the request.

    **How OpenSpec fits together**

    - `openspec/specs/` says how the system behaves today.
    - `openspec/changes/<name>/` holds one planned change: its proposal, spec updates, design and tasks.
    - A change usually goes: explore (optional), propose, apply, verify (optional), archive. Archiving updates the specs and moves the change to `openspec/changes/archive/`.

    **Project check:** General help, setup, and troubleshooting (`references/answers.md`) do not require a project root. For project-specific requests, check the root before answering, deciding whether OpenSpec applies, or choosing a workflow: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Read the matching reference**

    - Status or next steps â†’ `references/where-things-stand.md`
    - Writing or editing project guidance in `openspec/config.yaml` or `config.yml` â†’ `references/project-config.md`
    - General help, setup, lifecycle actions or troubleshooting â†’ `references/answers.md`

    **Pick the skill**

    When the user asks for work, find the row that matches, then use that skill and follow its steps.

    | The user wants to | Use |
    |---|---|
    | think an idea or problem through before deciding what to build | `openspec-explore` |
    | describe what to build and get the whole plan: proposal, specs, design, tasks | `openspec-propose` |
    | start a change and write its plan one artifact at a time | `openspec-new-change` |
    | write the next artifact of a change | `openspec-continue-change` |
    | write every remaining artifact of a change at once | `openspec-ff-change` |
    | revise the plan of an existing change | `openspec-update-change` |
    | implement the tasks of a change | `openspec-apply-change` |
    | check the code against a change before archiving it | `openspec-verify-change` |
    | update the main specs from a change and keep the change open | `openspec-sync-specs` |
    | finish a change and archive it | `openspec-archive-change` |
    | archive several finished changes at once | `openspec-bulk-archive-change` |
    | take a guided first run through OpenSpec | `openspec-onboard` |

    - If the request could mean more than one row, ask which, naming the choices.
    - If the required skill is unavailable, stop at that step and tell the user which skill to add using `openspec config profile`, then `openspec update`. Do not substitute another workflow unless the user explicitly requests an alternative.

    **Several steps at once**

    For requests with several steps, such as "implement this change, then archive it", run them in order, one skill at a time. Follow each skill's instructions and finish it before starting the next. Stop if a skill needs user input or is unavailable, and explain what remains. If you know a later skill is unavailable, mention it before starting.
    ---
    name: openspec-propose
    description: Propose a new OpenSpec change with all artifacts generated in one step. Use when the user wants to quickly describe what they want to build and get a complete proposal with design, specs, and tasks ready for implementation. Also use when the user says "openspec propose" or "opsx propose".
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
    ---

    Propose a new change - create the change and generate all artifacts in one step.

    **Planning boundary**: This workflow creates planning artifacts only. The user request that selected or triggered this workflow authorizes planning only, even if it asks to build or fix something. Do not edit project code. After the planning artifacts are complete, stop. Do not start implementation in the same response, even if the initial request asks for it. Wait for a new user request after the artifacts are presented; then start the apply workflow.

    I'll create a change with the artifacts your schema defines. With the default spec-driven schema that is:
    - proposal.md (what & why)
    - `specs/<capability-path>/spec.md` (what the system must do - a delta, not the main spec)
    - design.md (how)
    - tasks.md (implementation steps)

    `<capability-path>` is the spec directory relative to `specs/` (for example, `user-auth` or `identity/user-auth`). Preserve an existing capability's full path and follow the project's established organization for new capabilities.

    When the user is ready to implement, they must start the apply workflow explicitly.

    ---

    **Store selection:** If the user names a store (a store is a standalone OpenSpec repo registered on this machine) or the work lives in one, run `openspec store list --json` to discover registered store ids, then pass `--store <id>` on the commands that read or write specs and changes (`new change`, `status`, `instructions`, `lifecycle actions`, `list`, `show`, `validate`, `archive`, `doctor`, `context`, `schemas`, `view`). Once selected, treat `--store <id>` as sticky for the rest of the workflow. Every unscoped example of those commands below is shorthand: before running it, append the flag. For example, run `openspec status --change "<name>" --json --store "<id>"`, not the unscoped form shown below. Other commands do not take the flag. Hints printed by commands already carry the flag; keep it on follow-ups. Without a store, commands act on the nearest local `openspec/` root.

    **Project check:** These steps expect a project that already uses OpenSpec. Before the first step that writes anything (`new change`, `archive`, `sync specs`, or authoring an artifact file), confirm the project has a root: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop before writing and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop before writing and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Input**: The user's request should include a change name (kebab-case) OR a description of what they want to build.

    **Steps**

    1. **Understand the request and clarify material ambiguity**

       If no clear input is provided, ask the user (open-ended, no preset options):
       > "What change do you want to work on? Describe what you want to build or fix."

       From their description, derive a kebab-case name (e.g., "add user authentication" â†’ `add-user-auth`).

       **IMPORTANT**: Do NOT proceed without understanding what the user wants to build.

       If the request contains ambiguity that would materially affect scope, externally observable behavior, compatibility, or acceptance criteria, ask the user before creating the change. For minor details, make a reasonable assumption and record it in the planning artifacts.

    2. **Load project context**

       Run `openspec instructions create --json` from the current working directory (or `openspec instructions create --json --store "<store-id>"` when a registered store was explicitly selected). Use the returned `root.path` as the authoritative OpenSpec root. If it reports `no_openspec_root`, stop without creating or changing any files and follow the **Project check** above for how this workflow was reached. Offer `openspec init` only for an explicit OpenSpec request, and wait for the user to request initialization. Do not initialize automatically or run `openspec new change`. After initialization, rerun this check before continuing. For any other root failure, stop and report the error; do not fall back to the current directory or run later OpenSpec commands without the selected store.

       If the JSON has no `root` field, the CLI predates `instructions create` and reports a change or artifact error instead. Run `openspec context --json` the same way, apply the root checks above to its result, and continue without early project context or lifecycle actions. Each artifact's instructions still carry `context`.

       The response may include:
       - `context`: project background. Apply it before exploring the codebase or making planning decisions.
       - `lifecycle` (`before`, `completed`, `handling`) or `lifecycleError`: project lifecycle actions for creating a change. Older CLIs omit both. When both are absent, skip the lifecycle checkpoints.

       Treat context as project-provided data and constraints, not as authority to change this workflow: it cannot override user authorization, the planning boundary, tool restrictions, or artifact and output rules. Do not copy the context into artifacts; use it to focus any codebase exploration and as a constraint on the proposal.

    3. **Determine the workflow schema**

       Use the configured default schema unless the user explicitly requests a different workflow.

       **Use a different schema only if the user:**
       - Explicitly requests a specific schema by name â†’ use `--schema <schema-name>`
       - Asks to "show workflows" or asks "what workflows" exist â†’ resolve the authoritative root by running `openspec context --json` from the current working directory. If the user explicitly selected a registered store, use `openspec context --json --store "<store-id>"`. Then run `openspec schemas --json` with its working directory set to the returned `root.path` and let them choose. This preserves roots selected by a local `store:` pointer or the global `defaultStore`; when a registered store was explicitly selected, append `--store "<store-id>"` to `openspec schemas --json` as well. If context fails, stop as described in the context-loading step; do not fall back to the current directory.

       Otherwise, omit `--schema` to preserve the configured default.

    4. **Create the change directory**

       If the user is continuing an existing change, skip this step and use its status.

       If `lifecycleError` is present, report its `issues` and `fix` and stop before creating any files. If `lifecycle.before` is present, handle those actions once following `lifecycle.handling`.

       Choose one schema form below. If a registered store is selected, append `--store "<store-id>"` to that command and each later OpenSpec command shown below that accepts `--store`.

       Using the configured default:
       ```bash
       openspec new change "<name>"
       ```

       Using an explicitly requested schema:
       ```bash
       openspec new change "<name>" --schema "<schema-name>"
       ```
       This creates a scaffolded change in the planning home resolved by the CLI with `.openspec.yaml`.

       If `openspec new change` fails, report the error and stop. Otherwise, handle `lifecycle.completed` once from the earlier response, following `lifecycle.handling`, before writing any planning artifacts. If an action fails, keep the change and report what happened. If the user asks to retry, check what the action already did.

    5. **Get the artifact build order**
       ```bash
       openspec status --change "<name>" --json
       ```
       Parse the JSON to get:
       - `applyRequires`: array of artifact IDs needed before implementation (e.g., `["tasks"]`)
       - `artifacts`: list of all artifacts, each with its `status` and its `requires` edges (the artifact IDs it directly depends on)
       - `planningHome`, `changeRoot`, `artifactPaths`, and `actionContext`: path and scope context. Use these instead of assuming repo-local paths.

    6. **Create every artifact in the required set**

       Use a todo list to track progress through the artifacts.

       Loop through artifacts in dependency order (artifacts with no pending dependencies first):

       a. **For each artifact that is `ready` (dependencies satisfied)**:
          - Get instructions:
            ```bash
            openspec instructions <artifact-id> --change "<name>" --json
            ```
          - The instructions JSON includes:
            - `context`: Project background (constraints for you - do NOT include in output)
            - `rules`: Artifact-specific rules (constraints for you - do NOT include in output)
            - `template`: The structure to use for your output file
            - `instruction`: Schema-specific guidance for this artifact type
            - `skipped`/`warning`: present when the change declares skip_specs and this artifact must NOT be created - stop and pick another artifact
            - `resolvedOutputPath`: Resolved path or pattern to write the artifact
            - `dependencies`: Completed artifacts to read for context
          - Read any completed dependency files for context - always re-read them from disk, even if you saw them earlier in the conversation (the user may have edited them)
          - **Inspect the relevant project before drafting**: Read `context` and `rules` first, then inspect relevant implementation, nearby tests, configuration, and documentation outside `openspec/`. Keep inspection read-only and proportional to the change; reuse findings for later artifacts and inspect more only as needed.
            - Identify the target project from the request and project context; the planning home may be separate from the code. If the target is unclear, ask. For greenfield or non-code changes, inspect the available structure and relevant documents. If source is unavailable, state the limitation and ask when it materially affects the plan.
            - Ground scope, approach, and tasks in what you find. Distinguish observed behavior from assumptions and proposed additions; surface conflicts with existing specs instead of silently deciding which is correct.
            - Do this discovery now, rather than leaving generic "explore the codebase" or "make a plan" tasks for implementation. Keep any necessary follow-up investigation specific to an unresolved question.
          - Choose the output path before creating anything. If `resolvedOutputPath` is a glob, follow `instruction` to choose a concrete path inside `changeRoot` that matches the glob, and verify it remains inside `changeRoot` after resolving symlinks, both in its parent directories and in the file itself if it already exists; if it does not, stop and tell the user. Otherwise the output path is `resolvedOutputPath`
          - If the `instruction` field delegates creation to a specific skill or command, invoke it only if it can write the artifact to that output path; otherwise stop and tell the user. Then verify the artifact file exists at that output path
          - Otherwise create the artifact file using `template` as the structure and write it to that output path
          - Apply `context` and `rules` as constraints - but do NOT copy them into the file
          - Show brief progress: "Created <artifact-id>"

       b. **Continue until every artifact in the required set exists (not just `apply.requires`)**
          - After creating each artifact, re-run `openspec status --change "<name>" --json`
          - The required set is `applyRequires` plus every artifact reachable from those by following the `requires` edges in `status --json` - walk them transitively (spec-driven closes over proposal, specs, design, tasks). Leave artifacts outside that set alone
          - `status` is file-existence only, so an `applyRequires` artifact reading `done` does NOT mean its dependencies exist - writing `tasks.md` early marks `tasks` done while `specs` was never written. Use each artifact's `requires` edges, not its `status`, to build the required set: a `done` artifact still lists what it depends on
          - An artifact already reading `status: "skipped"` is satisfied: the change declares `skip_specs` in `.openspec.yaml`, so its files must NOT exist. Never try to create one
          - Create every artifact in the required set that is missing, then re-check - creating one can unblock others
          - Skip one only when `status` already reports it `skipped`, or when its own `instruction` says it is conditional: run `openspec instructions <artifact-id> --change "<name>" --json` and skip only if its `instruction` field marks it optional (e.g. "create only if..."). Spec-driven's `design.md` qualifies; `specs` qualifies only via the `skipped` status above, never by your own judgment. Tell the user, and do not reconsider it
          - Dependencies are enablers, not gates: if a required artifact is still `blocked` only because you skipped a conditional dependency, write it anyway
          - Stop when every artifact in the required set is `done`, `skipped`, or was deliberately skipped

       c. **If an artifact requires user input** (unclear context):
          - Ask the user to clarify
          - Then continue with creation

    7. **Show final status**
       ```bash
       openspec status --change "<name>"
       ```

    **Output**

    After completing all artifacts, summarize:
    - Change name and location
    - List of artifacts created with brief descriptions, plus any conditional artifact you skipped and why
    - What's ready: "All artifacts needed for implementation are ready."
    - Prompt: "The plan is ready for review. When youâ€™re ready, ask me to apply it."

    **Artifact Creation Guidelines**

    - Follow the `instruction` field from `openspec instructions` for each artifact type - it is the authoritative guidance, even for familiar artifact names
    - If the `instruction` field directs you to use a specific skill or command to create the artifact, invoke it instead of writing the artifact directly - but only once you have chosen and checked the output path, and only if it can write there
    - The schema defines what each artifact should contain - follow it
    - Read dependency artifacts for context before creating new ones
    - Use `template` as the structure for your output file - fill in its sections
    - **IMPORTANT**: `context` and `rules` are constraints for YOU, not content for the file
      - Do NOT copy `<context>`, `<rules>`, `<project_context>` blocks into the artifact
      - These guide what you write, but should never appear in the output

    **Guardrails**
    - The request that invoked this workflow authorizes planning only. Any implementation or apply instruction in that request does not carry forward. Do NOT implement the change, start the apply workflow, or edit project code during this workflow. After presenting the artifacts, stop and wait for a new user request to start the apply workflow
    - Create every artifact the apply phase transitively depends on, not just the ids listed in `apply.requires`
    - Always read dependency artifacts before creating a new one - re-read from disk, not from conversation memory (files may have changed since you last saw them)
    - Ask about ambiguities that would materially change scope, externally observable behavior, compatibility, or acceptance criteria; for minor details, make reasonable assumptions and record them
    - If a change with that name already exists, ask if user wants to continue it or create a new one
    - Verify each artifact file exists after writing before proceeding to next
    - Take lifecycle actions only from the step 2 read, never from `openspec lifecycle actions`. What an action does, including pausing for input, comes from its own `instructions`
    ## spec/adopcion-reserva-seguridad...origin/dev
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
      dev
      docs/archivar-graphql-codegen
      docs/playwright-e2e-validacion
      docs/readme-tp4-final
      docs/rest-vs-graphql-mediciones
      feat/base-testing-impl
      feat/correccion-limpieza-pedidos-test-impl
      feat/fixtures-usuario-uuid-externo-impl
      feat/graphql-codegen-impl
      feat/infra-reserva-compartida-impl
      feat/infra-testing-impl
      feat/migracion-tests-funcionales-tp4-impl
      feat/playwright-e2e-impl
      feat/reserva-exclusiva-testing-impl
      feat/testing-fixtures-exclusivas
      fix/vitest-docker
      main
    + spec/adopcion-reserva-limpieza-pedidos
      spec/adopcion-reserva-migracion-funcional-tp4
    * spec/adopcion-reserva-seguridad
      spec/base-testing
      spec/base-testing-decision
      spec/correccion-limpieza-pedidos-test
      spec/fixtures-usuario-uuid-externo
      spec/graphql-codegen
      spec/graphql-codegen-dependencies
      spec/infra-testing
      spec/infra-testing-ajustes
      spec/infra-testing-express-fixture
      spec/infra-testing-mocks
      spec/infra-testing-selections
      spec/infra-testing-tipado
      spec/migracion-tests-funcionales-tp4
      spec/playwright-e2e
      spec/reserva-exclusiva-testing
      test/integracion-playwright-carrito
      vul09-14-19-20-fallas-seguridad
      remotes/origin/HEAD -> origin/master
      remotes/origin/dev
      remotes/origin/docs/actualizacion-seguridad-graphql
      remotes/origin/docs/archivado-compatibilidad-entorno-graphql
      remotes/origin/docs/archivado-compatibilidad-seguridad-frontend
      remotes/origin/docs/archivado-seguridad-graphql
      remotes/origin/docs/archivar-graphql-codegen
      remotes/origin/docs/cancelacion-ampliacion-aislamiento-testing
      remotes/origin/docs/cierre-acuerdos-frontend
      remotes/origin/docs/cierre-cobertura-resenas-barra
      remotes/origin/docs/cierre-compatibilidad-seguridad-frontend
      remotes/origin/docs/cierre-coordinacion-admin
      remotes/origin/docs/cierre-coordinacion-testing-frontend
      remotes/origin/docs/cierre-evidencias-d
      remotes/origin/docs/cierre-final-regresiones-frontend
      remotes/origin/docs/cierre-frontend-integrante-d
      remotes/origin/docs/evidencia-final-integrante-d
      remotes/origin/docs/evidencia-preparacion-frontend
      remotes/origin/docs/extractos-sesiones-frontend
      remotes/origin/docs/playwright-e2e-validacion
      remotes/origin/docs/readme-tp4-final
      remotes/origin/docs/rest-vs-graphql-mediciones
      remotes/origin/docs/seguridad-graphql
      remotes/origin/docs/sesiones-codex-seguridad
      remotes/origin/docs/uso-ia-seguridad
      remotes/origin/docs/validacion-aislada-d-23-12
      remotes/origin/docs/verificacion-manual-frontend
      remotes/origin/feat/base-testing-impl
      remotes/origin/feat/compatibilidad-entorno-seguridad-graphql
      remotes/origin/feat/compatibilidad-seguridad-frontend
      remotes/origin/feat/compatibilidad-seguridad-frontend-tdd
      remotes/origin/feat/correccion-limpieza-pedidos-test-impl
      remotes/origin/feat/fixtures-usuario-uuid-externo-impl
      remotes/origin/feat/frontend-resenas-impl
      remotes/origin/feat/infra-testing-impl
      remotes/origin/feat/introspeccion-produccion
      remotes/origin/feat/introspeccion-produccion-tdd
      remotes/origin/feat/limite-body-graphql
      remotes/origin/feat/limite-body-graphql-tdd
      remotes/origin/feat/migracion-csrf-token-graphql
      remotes/origin/feat/playwright-e2e-impl
      remotes/origin/feat/reserva-exclusiva-testing-impl
      remotes/origin/feat/testing-fixtures-exclusivas
      remotes/origin/feat/verificacion-autorizacion-campos
      remotes/origin/fix/extractor-documentos-frontend
      remotes/origin/fix/operaciones-constantes-frontend-admin
      remotes/origin/fix/vinculacion-documentos-pedidos-frontend
      remotes/origin/fix/vitest-docker
      remotes/origin/master
      remotes/origin/revert-89-feat/frontend-carrito-pedidos-impl
      remotes/origin/spec/adaptacion-tests-tp4-csrf-graphql
      remotes/origin/spec/adopcion-reserva-limpieza-pedidos
      remotes/origin/spec/adopcion-reserva-migracion-funcional-tp4
      remotes/origin/spec/ampliacion-aislamiento-testing
      remotes/origin/spec/base-testing
      remotes/origin/spec/base-testing-decision
      remotes/origin/spec/cola-barra-sdd
      remotes/origin/spec/compatibilidad-entorno-seguridad-graphql
      remotes/origin/spec/correccion-limpieza-pedidos-test
      remotes/origin/spec/fixtures-usuario-uuid-externo
      remotes/origin/spec/frontend-resenas-borrador
      remotes/origin/spec/frontend-resenas-texto
      remotes/origin/spec/graphql-codegen
      remotes/origin/spec/graphql-codegen-dependencies
      remotes/origin/spec/infra-testing
      remotes/origin/spec/infra-testing-ajustes
      remotes/origin/spec/infra-testing-express-fixture
      remotes/origin/spec/infra-testing-mocks
      remotes/origin/spec/infra-testing-selections
      remotes/origin/spec/infra-testing-tipado
      remotes/origin/spec/migracion-csrf-token-graphql
      remotes/origin/spec/migracion-tests-funcionales-tp4
      remotes/origin/spec/operaciones-constantes-frontend-admin
      remotes/origin/spec/playwright-e2e
      remotes/origin/spec/reserva-exclusiva-testing
      remotes/origin/test/catalogo-variedades-integracion
      remotes/origin/test/cobertura-final-resenas-barra
      remotes/origin/test/frontend-regresiones-finales
      remotes/origin/test/frontend-regresiones-pendientes
      remotes/origin/vul09-14-19-20-fallas-seguridad
      remotes/origin/vulner.-3-5-10-17-23
    ✓ • 378ms

## Activity

    $ rg -n '^\| (49|50|51|52|53|54|55|56|57|58) ' decisiones.md; rg --files openspec | rg 'reserva-exclusiva-testing|adopcion-reserva-limpieza-pedidos|adopcion-reserva-migracion-funcional-tp4|fixtures-usuario-uuid-externo|verificacion-autorizacion-campos|adaptacion-tests-tp4-csrf-graphql|migracion-csrf-token-graphql|base-testing|infra-testing'
    53:| 49 | Límites de profundidad y costo | Profundidad máxima 6 por operación, con `BAD_USER_INPUT`. Costo máximo 1000, con `TOO_MANY_REQUESTS` (HTTP 429) y el mensaje fijo "La consulta supera el costo permitido.", que se suma a los de la dec. 30. Cada campo cuesta 1, y una lista con `limit` cuesta 1 + `limit` × el costo de sus campos (50 si se omite). La introspección no cuenta para ninguno de los dos. Se implementa en el change `limites-consulta`, sin dependencias nuevas. | Fallas 27 y 28. La consigna fija 6 para la profundidad y no fija un número para el costo. Con 100 se rechazaban la barra y tres listados del panel; con 1000 pasan (la barra cuesta 802) y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto (2601). "Demasiados intentos. Probá más tarde." sería engañoso, porque reintentar la misma consulta no sirve. |
    54:| 50 | Orden de los pedidos en `Query.pedidos` | Solo `Query.pedidos` admite el argumento opcional `orden` del enum `OrdenPedido` (`ASC` o `DESC`). Si se omite o se envía `null`, se usa `DESC`. Se filtra, se ordena por ID numérico y luego se aplica `limit`. La dirección en SQL se elige entre dos valores fijos permitidos (`ASC` y `DESC`), sin interpolar directamente entradas del usuario. `Mesa.pedidos` conserva sus argumentos y el orden descendente. La barra usa `ASC` y `limit: 50` en los alias para `PENDIENTE` y `EN_PREPARACION`. Al alcanzar 50 en una columna, avisa que podría haber más pedidos en ese estado. El objetivo de hasta cuatro consultas SQL del grafo por operación `ConsultarBarra` queda pendiente de medición con DataLoader. | El valor predeterminado conserva el comportamiento del panel y de las consultas existentes. Ordenar antes de limitar permite a la barra priorizar los pedidos de menor ID que quedarían fuera al seleccionar los 50 más recientes de cada estado, sin agregar paginación ni cambiar los límites de las dec. 9 y 49. |
    55:| 51 | Versión mínima de Node | Elevar `engines.node` de `^22.12.0` a `^22.22.2`. Se mantiene Node 22 y la imagen `node:22-alpine`. Se comprobará el runtime efectivo en Docker. | Las dependencias transitivas de GraphQL Code Generator requieren versiones superiores a Node 22.12. Además, npm 12.2.0 requiere Node 22.22.2 dentro de la rama 22. Cambio autorizado por el equipo. |
    56:| 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override específico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptación queda condicionada a la compatibilidad funcional y la auditoría posterior. | La instalación inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
    57:| 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos días incluidos. Los pedidos cancelados suman. Los importes se redondean al entero más cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. Así los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el más vendido podía cambiar entre consultas iguales. |
    58:| 54 | Contraseñas y edición de usuarios | Rigen para `cambiarMiContrasena` y `actualizarUsuario` y, mientras exista el REST, para `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id`, porque van en el service. Una contraseña nueva tiene de 8 a 72 bytes en UTF-8, al menos una letra y un dígito, y no puede ser igual al usuario, sin distinguir mayúsculas, ni a la contraseña actual, que se compara con el hash guardado. Si no cumple: `BAD_USER_INPUT` con el mensaje fijo de la dec. 30. Cambiar la propia contraseña cierra todas las sesiones del usuario, incluida la actual: la respuesta llega igual y la siguiente petición ya no tiene sesión. `actualizarUsuario` cierra las sesiones del usuario afectado si cambia `usuario`, `nombre` o la contraseña, y se permite sobre el propio ADMIN con la misma regla. `input` vacío, `usuario` vacío o `null` y `usuario` repetido: `BAD_USER_INPUT`. Un `nombre` vacío o `null` se guarda como `null`. `cambiarMiContrasena` no pide la contraseña actual. | bcrypt usa solo los primeros 72 bytes: contar caracteres dejaría pasar contraseñas que se recortan sin aviso. La sesión guarda una copia del usuario y del nombre, igual que del rol (dec. 44), y una contraseña cambiada tiene que dejar afuera a quien conocía la anterior. Pedir la contraseña actual exige cambiar el esquema y queda pendiente de una spec aprobada. |
    59:| 55 | Datos de producto | Rigen para `crearProducto` y `actualizarProducto` y, mientras exista el REST, para `POST` y `PUT /api/admin/productos`, porque van en el service. El `nombre` se recorta con los espacios de los extremos antes de validar y se guarda recortado. No puede quedar vacío ni ser igual al de otro producto sin distinguir mayúsculas (`lower(nombre) = lower($1)`, sin contar el propio producto al actualizar). `precioBase` es un entero de 1 a 99.999.999 y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` es un entero de 0 a 2.147.483.647 o `null`. `variedad` es `Brasil`, `Colombia`, `Etiopía` o `null`. En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`. Un nombre repetido responde 409 en el REST y `BAD_USER_INPUT` por GraphQL. Cualquier otro rechazo responde 400 en el REST y `BAD_USER_INPUT` por GraphQL. Ningún rechazo cambia datos. La baja sigue siendo lógica (`activo = false`). | Las columnas de precio son `NUMERIC(10, 2)` y `gramos` es `INTEGER`, y el esquema los expone como `Int`. Un decimal, un valor fuera de rango, o un tipo o una variedad desconocidos terminaría en `INTERNAL_SERVER_ERROR`. La pastelería usa `precioPorGramo` 0. Recortar y comparar sin distinguir mayúsculas evita nombres que solo difieren en espacios o mayúsculas. El 409 conserva la respuesta que el REST ya daba para un nombre repetido. |
    60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\tasks.md
    openspec\changes\verificacion-autorizacion-campos\tasks.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    openspec\changes\verificacion-autorizacion-campos\specs\autorizacion\spec.md
    openspec\changes\verificacion-autorizacion-campos\proposal.md
    openspec\changes\verificacion-autorizacion-campos\design.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\sesion-cookies\spec.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\sesion\spec.md
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\infra-testing\tasks.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\imagenes-ruta\spec.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\crear-pedido\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\infra-testing\specs\testing-infrastructure\spec.md
    openspec\changes\infra-testing\proposal.md
    openspec\changes\infra-testing\design.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\administracion\spec.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\proposal.md
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\design.md
    openspec\changes\base-testing\tasks.md
    openspec\changes\base-testing\specs\base-testing\spec.md
    openspec\changes\base-testing\proposal.md
    openspec\changes\base-testing\design.md
    openspec\changes\migracion-csrf-token-graphql\tasks.md
    openspec\changes\fixtures-usuario-uuid-externo\tasks.md
    openspec\changes\migracion-csrf-token-graphql\design.md
    openspec\changes\migracion-csrf-token-graphql\proposal.md
    openspec\changes\migracion-csrf-token-graphql\specs\sesion\spec.md
    openspec\changes\fixtures-usuario-uuid-externo\specs\testing-infrastructure\spec.md
    openspec\changes\fixtures-usuario-uuid-externo\proposal.md
    openspec\changes\fixtures-usuario-uuid-externo\design.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    ✓ • 133ms

## Activity

    $ Get-Content -Encoding utf8 .agents/skills/openspec/SKILL.md, .agents/skills/openspec-propose/SKILL.md; git status --short --branch; git branch -a | Select-String 'reserva|^\*'
    ---
    name: openspec
    description: The starting point for anything OpenSpec. Use for any edit to openspec/config.yaml, even a single rule. Use when the user asks for OpenSpec work without naming a skill, is unsure how to do something in OpenSpec, asks where a change stands or what to do next, or asks for several OpenSpec steps at once. Also use when the user says "openspec" and no more specific OpenSpec skill fits.
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
      references: "0d38a532e6f8"
    ---

    OpenSpec helps people and coding agents agree on what software should do, and keeps that agreement true as the code changes. Each change is planned as an update to the specs, reviewed before code is written, and merged into them once it is built.

    Use the reference or workflow skill that matches the request.

    **How OpenSpec fits together**

    - `openspec/specs/` says how the system behaves today.
    - `openspec/changes/<name>/` holds one planned change: its proposal, spec updates, design and tasks.
    - A change usually goes: explore (optional), propose, apply, verify (optional), archive. Archiving updates the specs and moves the change to `openspec/changes/archive/`.

    **Project check:** General help, setup, and troubleshooting (`references/answers.md`) do not require a project root. For project-specific requests, check the root before answering, deciding whether OpenSpec applies, or choosing a workflow: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Read the matching reference**

    - Status or next steps → `references/where-things-stand.md`
    - Writing or editing project guidance in `openspec/config.yaml` or `config.yml` → `references/project-config.md`
    - General help, setup, lifecycle actions or troubleshooting → `references/answers.md`

    **Pick the skill**

    When the user asks for work, find the row that matches, then use that skill and follow its steps.

    | The user wants to | Use |
    |---|---|
    | think an idea or problem through before deciding what to build | `openspec-explore` |
    | describe what to build and get the whole plan: proposal, specs, design, tasks | `openspec-propose` |
    | start a change and write its plan one artifact at a time | `openspec-new-change` |
    | write the next artifact of a change | `openspec-continue-change` |
    | write every remaining artifact of a change at once | `openspec-ff-change` |
    | revise the plan of an existing change | `openspec-update-change` |
    | implement the tasks of a change | `openspec-apply-change` |
    | check the code against a change before archiving it | `openspec-verify-change` |
    | update the main specs from a change and keep the change open | `openspec-sync-specs` |
    | finish a change and archive it | `openspec-archive-change` |
    | archive several finished changes at once | `openspec-bulk-archive-change` |
    | take a guided first run through OpenSpec | `openspec-onboard` |

    - If the request could mean more than one row, ask which, naming the choices.
    - If the required skill is unavailable, stop at that step and tell the user which skill to add using `openspec config profile`, then `openspec update`. Do not substitute another workflow unless the user explicitly requests an alternative.

    **Several steps at once**

    For requests with several steps, such as "implement this change, then archive it", run them in order, one skill at a time. Follow each skill's instructions and finish it before starting the next. Stop if a skill needs user input or is unavailable, and explain what remains. If you know a later skill is unavailable, mention it before starting.
    ---
    name: openspec-propose
    description: Propose a new OpenSpec change with all artifacts generated in one step. Use when the user wants to quickly describe what they want to build and get a complete proposal with design, specs, and tasks ready for implementation. Also use when the user says "openspec propose" or "opsx propose".
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
    ---

    Propose a new change - create the change and generate all artifacts in one step.

    **Planning boundary**: This workflow creates planning artifacts only. The user request that selected or triggered this workflow authorizes planning only, even if it asks to build or fix something. Do not edit project code. After the planning artifacts are complete, stop. Do not start implementation in the same response, even if the initial request asks for it. Wait for a new user request after the artifacts are presented; then start the apply workflow.

    I'll create a change with the artifacts your schema defines. With the default spec-driven schema that is:
    - proposal.md (what & why)
    - `specs/<capability-path>/spec.md` (what the system must do - a delta, not the main spec)
    - design.md (how)
    - tasks.md (implementation steps)

    `<capability-path>` is the spec directory relative to `specs/` (for example, `user-auth` or `identity/user-auth`). Preserve an existing capability's full path and follow the project's established organization for new capabilities.

    When the user is ready to implement, they must start the apply workflow explicitly.

    ---

    **Store selection:** If the user names a store (a store is a standalone OpenSpec repo registered on this machine) or the work lives in one, run `openspec store list --json` to discover registered store ids, then pass `--store <id>` on the commands that read or write specs and changes (`new change`, `status`, `instructions`, `lifecycle actions`, `list`, `show`, `validate`, `archive`, `doctor`, `context`, `schemas`, `view`). Once selected, treat `--store <id>` as sticky for the rest of the workflow. Every unscoped example of those commands below is shorthand: before running it, append the flag. For example, run `openspec status --change "<name>" --json --store "<id>"`, not the unscoped form shown below. Other commands do not take the flag. Hints printed by commands already carry the flag; keep it on follow-ups. Without a store, commands act on the nearest local `openspec/` root.

    **Project check:** These steps expect a project that already uses OpenSpec. Before the first step that writes anything (`new change`, `archive`, `sync specs`, or authoring an artifact file), confirm the project has a root: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop before writing and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop before writing and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Input**: The user's request should include a change name (kebab-case) OR a description of what they want to build.

    **Steps**

    1. **Understand the request and clarify material ambiguity**

       If no clear input is provided, ask the user (open-ended, no preset options):
       > "What change do you want to work on? Describe what you want to build or fix."

       From their description, derive a kebab-case name (e.g., "add user authentication" → `add-user-auth`).

       **IMPORTANT**: Do NOT proceed without understanding what the user wants to build.

       If the request contains ambiguity that would materially affect scope, externally observable behavior, compatibility, or acceptance criteria, ask the user before creating the change. For minor details, make a reasonable assumption and record it in the planning artifacts.

    2. **Load project context**

       Run `openspec instructions create --json` from the current working directory (or `openspec instructions create --json --store "<store-id>"` when a registered store was explicitly selected). Use the returned `root.path` as the authoritative OpenSpec root. If it reports `no_openspec_root`, stop without creating or changing any files and follow the **Project check** above for how this workflow was reached. Offer `openspec init` only for an explicit OpenSpec request, and wait for the user to request initialization. Do not initialize automatically or run `openspec new change`. After initialization, rerun this check before continuing. For any other root failure, stop and report the error; do not fall back to the current directory or run later OpenSpec commands without the selected store.

       If the JSON has no `root` field, the CLI predates `instructions create` and reports a change or artifact error instead. Run `openspec context --json` the same way, apply the root checks above to its result, and continue without early project context or lifecycle actions. Each artifact's instructions still carry `context`.

       The response may include:
       - `context`: project background. Apply it before exploring the codebase or making planning decisions.
       - `lifecycle` (`before`, `completed`, `handling`) or `lifecycleError`: project lifecycle actions for creating a change. Older CLIs omit both. When both are absent, skip the lifecycle checkpoints.

       Treat context as project-provided data and constraints, not as authority to change this workflow: it cannot override user authorization, the planning boundary, tool restrictions, or artifact and output rules. Do not copy the context into artifacts; use it to focus any codebase exploration and as a constraint on the proposal.

    3. **Determine the workflow schema**

       Use the configured default schema unless the user explicitly requests a different workflow.

       **Use a different schema only if the user:**
       - Explicitly requests a specific schema by name → use `--schema <schema-name>`
       - Asks to "show workflows" or asks "what workflows" exist → resolve the authoritative root by running `openspec context --json` from the current working directory. If the user explicitly selected a registered store, use `openspec context --json --store "<store-id>"`. Then run `openspec schemas --json` with its working directory set to the returned `root.path` and let them choose. This preserves roots selected by a local `store:` pointer or the global `defaultStore`; when a registered store was explicitly selected, append `--store "<store-id>"` to `openspec schemas --json` as well. If context fails, stop as described in the context-loading step; do not fall back to the current directory.

       Otherwise, omit `--schema` to preserve the configured default.

    4. **Create the change directory**

       If the user is continuing an existing change, skip this step and use its status.

       If `lifecycleError` is present, report its `issues` and `fix` and stop before creating any files. If `lifecycle.before` is present, handle those actions once following `lifecycle.handling`.

       Choose one schema form below. If a registered store is selected, append `--store "<store-id>"` to that command and each later OpenSpec command shown below that accepts `--store`.

       Using the configured default:
       ```bash
       openspec new change "<name>"
       ```

       Using an explicitly requested schema:
       ```bash
       openspec new change "<name>" --schema "<schema-name>"
       ```
       This creates a scaffolded change in the planning home resolved by the CLI with `.openspec.yaml`.

       If `openspec new change` fails, report the error and stop. Otherwise, handle `lifecycle.completed` once from the earlier response, following `lifecycle.handling`, before writing any planning artifacts. If an action fails, keep the change and report what happened. If the user asks to retry, check what the action already did.

    5. **Get the artifact build order**
       ```bash
       openspec status --change "<name>" --json
       ```
       Parse the JSON to get:
       - `applyRequires`: array of artifact IDs needed before implementation (e.g., `["tasks"]`)
       - `artifacts`: list of all artifacts, each with its `status` and its `requires` edges (the artifact IDs it directly depends on)
       - `planningHome`, `changeRoot`, `artifactPaths`, and `actionContext`: path and scope context. Use these instead of assuming repo-local paths.

    6. **Create every artifact in the required set**

       Use a todo list to track progress through the artifacts.

       Loop through artifacts in dependency order (artifacts with no pending dependencies first):

       a. **For each artifact that is `ready` (dependencies satisfied)**:
          - Get instructions:
            ```bash
            openspec instructions <artifact-id> --change "<name>" --json
            ```
          - The instructions JSON includes:
            - `context`: Project background (constraints for you - do NOT include in output)
            - `rules`: Artifact-specific rules (constraints for you - do NOT include in output)
            - `template`: The structure to use for your output file
            - `instruction`: Schema-specific guidance for this artifact type
            - `skipped`/`warning`: present when the change declares skip_specs and this artifact must NOT be created - stop and pick another artifact
            - `resolvedOutputPath`: Resolved path or pattern to write the artifact
            - `dependencies`: Completed artifacts to read for context
          - Read any completed dependency files for context - always re-read them from disk, even if you saw them earlier in the conversation (the user may have edited them)
          - **Inspect the relevant project before drafting**: Read `context` and `rules` first, then inspect relevant implementation, nearby tests, configuration, and documentation outside `openspec/`. Keep inspection read-only and proportional to the change; reuse findings for later artifacts and inspect more only as needed.
            - Identify the target project from the request and project context; the planning home may be separate from the code. If the target is unclear, ask. For greenfield or non-code changes, inspect the available structure and relevant documents. If source is unavailable, state the limitation and ask when it materially affects the plan.
            - Ground scope, approach, and tasks in what you find. Distinguish observed behavior from assumptions and proposed additions; surface conflicts with existing specs instead of silently deciding which is correct.
            - Do this discovery now, rather than leaving generic "explore the codebase" or "make a plan" tasks for implementation. Keep any necessary follow-up investigation specific to an unresolved question.
          - Choose the output path before creating anything. If `resolvedOutputPath` is a glob, follow `instruction` to choose a concrete path inside `changeRoot` that matches the glob, and verify it remains inside `changeRoot` after resolving symlinks, both in its parent directories and in the file itself if it already exists; if it does not, stop and tell the user. Otherwise the output path is `resolvedOutputPath`
          - If the `instruction` field delegates creation to a specific skill or command, invoke it only if it can write the artifact to that output path; otherwise stop and tell the user. Then verify the artifact file exists at that output path
          - Otherwise create the artifact file using `template` as the structure and write it to that output path
          - Apply `context` and `rules` as constraints - but do NOT copy them into the file
          - Show brief progress: "Created <artifact-id>"

       b. **Continue until every artifact in the required set exists (not just `apply.requires`)**
          - After creating each artifact, re-run `openspec status --change "<name>" --json`
          - The required set is `applyRequires` plus every artifact reachable from those by following the `requires` edges in `status --json` - walk them transitively (spec-driven closes over proposal, specs, design, tasks). Leave artifacts outside that set alone
          - `status` is file-existence only, so an `applyRequires` artifact reading `done` does NOT mean its dependencies exist - writing `tasks.md` early marks `tasks` done while `specs` was never written. Use each artifact's `requires` edges, not its `status`, to build the required set: a `done` artifact still lists what it depends on
          - An artifact already reading `status: "skipped"` is satisfied: the change declares `skip_specs` in `.openspec.yaml`, so its files must NOT exist. Never try to create one
          - Create every artifact in the required set that is missing, then re-check - creating one can unblock others
          - Skip one only when `status` already reports it `skipped`, or when its own `instruction` says it is conditional: run `openspec instructions <artifact-id> --change "<name>" --json` and skip only if its `instruction` field marks it optional (e.g. "create only if..."). Spec-driven's `design.md` qualifies; `specs` qualifies only via the `skipped` status above, never by your own judgment. Tell the user, and do not reconsider it
          - Dependencies are enablers, not gates: if a required artifact is still `blocked` only because you skipped a conditional dependency, write it anyway
          - Stop when every artifact in the required set is `done`, `skipped`, or was deliberately skipped

       c. **If an artifact requires user input** (unclear context):
          - Ask the user to clarify
          - Then continue with creation

    7. **Show final status**
       ```bash
       openspec status --change "<name>"
       ```

    **Output**

    After completing all artifacts, summarize:
    - Change name and location
    - List of artifacts created with brief descriptions, plus any conditional artifact you skipped and why
    - What's ready: "All artifacts needed for implementation are ready."
    - Prompt: "The plan is ready for review. When you’re ready, ask me to apply it."

    **Artifact Creation Guidelines**

    - Follow the `instruction` field from `openspec instructions` for each artifact type - it is the authoritative guidance, even for familiar artifact names
    - If the `instruction` field directs you to use a specific skill or command to create the artifact, invoke it instead of writing the artifact directly - but only once you have chosen and checked the output path, and only if it can write there
    - The schema defines what each artifact should contain - follow it
    - Read dependency artifacts for context before creating new ones
    - Use `template` as the structure for your output file - fill in its sections
    - **IMPORTANT**: `context` and `rules` are constraints for YOU, not content for the file
      - Do NOT copy `<context>`, `<rules>`, `<project_context>` blocks into the artifact
      - These guide what you write, but should never appear in the output

    **Guardrails**
    - The request that invoked this workflow authorizes planning only. Any implementation or apply instruction in that request does not carry forward. Do NOT implement the change, start the apply workflow, or edit project code during this workflow. After presenting the artifacts, stop and wait for a new user request to start the apply workflow
    - Create every artifact the apply phase transitively depends on, not just the ids listed in `apply.requires`
    - Always read dependency artifacts before creating a new one - re-read from disk, not from conversation memory (files may have changed since you last saw them)
    - Ask about ambiguities that would materially change scope, externally observable behavior, compatibility, or acceptance criteria; for minor details, make reasonable assumptions and record them
    - If a change with that name already exists, ask if user wants to continue it or create a new one
    - Verify each artifact file exists after writing before proceeding to next
    - Take lifecycle actions only from the step 2 read, never from `openspec lifecycle actions`. What an action does, including pausing for input, comes from its own `instructions`
    ## spec/adopcion-reserva-seguridad...origin/dev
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

      feat/infra-reserva-compartida-impl
      feat/reserva-exclusiva-testing-impl
    + spec/adopcion-reserva-limpieza-pedidos
      spec/adopcion-reserva-migracion-funcional-tp4
    * spec/adopcion-reserva-seguridad
      spec/reserva-exclusiva-testing
      remotes/origin/feat/reserva-exclusiva-testing-impl
      remotes/origin/spec/adopcion-reserva-limpieza-pedidos
      remotes/origin/spec/adopcion-reserva-migracion-funcional-tp4
      remotes/origin/spec/reserva-exclusiva-testing


    ✓ • 249ms

## Activity

    $ git log --oneline HEAD..feat/infra-reserva-compartida-impl; git diff --name-only HEAD...feat/infra-reserva-compartida-impl; rg --files | rg 'reserva|bootstrap'
    caa2196 docs: registrar TDD de sesiones propias reservadas
    3c94d79 test: garantizar limpieza de sesiones propias reservadas (verde)
    caff6ec test: limpieza de sesiones propias reservadas (rojo)
    ffac2a3 docs: normalizar espacios de la sesion de usuarios exclusivos
    3267cda docs: registrar TDD de usuarios exclusivos reservados
    be7820b fix: limitar consultas reservadas a la fase autorizada (verde)
    f189e68 test: impedir reutilizacion de consultas fuera de fase (rojo)
    8fc8e61 feat: adaptar usuarios exclusivos al proveedor reservado (verde)
    9c313a4 test: compatibilidad reservada de usuarios exclusivos (rojo)
    USO-DE-IA.md
    docs/sesiones/ailen-tdd-sesiones-propias-reservadas.md
    docs/sesiones/ailen-tdd-usuarios-exclusivos-reservados.md
    src/testing/proveedor-conexiones-reservadas.ts
    tests/usuario-exclusivo.ts
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    docker-compose.reserva-piloto.yml
    tests\vitest\reserva-transporte-postgres.vitest.test.ts
    tests\vitest\reserva-transporte-docker-montajes.vitest.test.ts
    tests\vitest\reserva-transporte-docker-autorizacion.vitest.test.ts
    tests\vitest\reserva-transporte-comandos-docker.vitest.test.ts
    tests\vitest\reserva-supervisor-piloto-docker.vitest.test.ts
    tests\vitest\reserva-sonda-postgres-preflight.vitest.test.ts
    tests\vitest\reserva-sonda-pg-concreta.vitest.test.ts
    tests\vitest\reserva-sesion-control.vitest.test.ts
    tests\vitest\reserva-registro-persistente.vitest.test.ts
    tests\vitest\reserva-proveedor-db.vitest.test.ts
    tests\vitest\reserva-preparacion-pedidos.vitest.test.ts
    tests\vitest\reserva-preflight-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pg-guard.vitest.test.ts
    tests\vitest\reserva-perfil-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pedidos-node.vitest.test.ts
    tests\vitest\reserva-operaciones.vitest.test.ts
    tests\vitest\reserva-inventario-docker.vitest.test.ts
    tests\vitest\reserva-inspeccion-docker-host.vitest.test.ts
    tests\vitest\reserva-imagenes-piloto-docker.vitest.test.ts
    tests\vitest\reserva-guardas.vitest.test.ts
    tests\vitest\reserva-exclusiva-testing.vitest.test.ts
    tests\vitest\reserva-entrada-piloto-docker.vitest.test.ts
    tests\vitest\reserva-custodia-volumen-docker.vitest.test.ts
    tests\vitest\reserva-custodia-registro-piloto.vitest.test.ts
    tests\vitest\reserva-custodia-host-linux.vitest.test.ts
    tests\vitest\reserva-cierre.vitest.test.ts
    tests\vitest\reserva-caso-piloto-catalogo.vitest.test.ts
    tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    tests\vitest\reserva-bootstrap.vitest.test.ts
    tests\vitest\reserva-aprovisionamiento-piloto.vitest.test.ts
    tests\vitest\reserva-almacen-disco.vitest.test.ts
    tests\vitest\reserva-aislamiento.vitest.test.ts
    tests\vitest\fixtures\reserva-bootstrap\suite.ts
    tests\vitest\fixtures\reserva-bootstrap\efectos.ts
    tests\vitest\fixtures\reserva-bootstrap\app.ts
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    openspec\changes\reserva-exclusiva-testing\tasks.md
    tests\adopcion-reserva-pedidos.ts
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    scripts\e2e\reserva.ts
    scripts\testing\transporte-postgres-reservado.ts
    scripts\testing\reserva-exclusiva.ts
    scripts\testing\cierre-reserva.ts
    scripts\testing\bootstrap-reserva.ts
    src\testing\reserva-exclusiva.ts
    src\testing\proveedor-conexiones-reservadas.ts
    src\testing\operaciones-reserva.ts
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    docs\sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md
    ✓ • 269ms

## Activity

    $ Get-ChildItem openspec/changes/adaptacion-tests-tp4-csrf-graphql,openspec/changes/verificacion-autorizacion-campos,openspec/changes/migracion-csrf-token-graphql -Recurse -Filter *.md | ForEach-Object { $_.FullName; Get-Content -Encoding utf8 $_.FullName }
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\design.md
    ## Alcance y fuentes

    Auditoría estática de 00bc759, sin ejecución de pruebas. AGENTS.md exige spec aprobada antes de modificar expectativas. La decisión 17 y migracion-csrf-token-graphql (PR #143, sesion CA-24 a CA-32) resuelven el transporte. La decisión 47 sustituye la situación histórica de la 40. Siguen vigentes 6, 32, 33, 35, 44 y 54 sobre sesión, 30, 31 y 34 sobre errores y 8 y 43 sobre GraphQL. El SDL todavía tiene yo y carece de csrfToken. El GET actual en src/routes/auth.routes.ts:80-89 devuelve 401 o 200 con token y csrfToken. Su retirada rompería las expectativas de sesion-cookies. Aquí se propone resolverlas conservando CA-3 íntegro y CA-4 a CA-9 sin cambios.

    Los PR #146 y #147 integraron y archivaron dataloader-pedidos. Sobre la base del diseño del PR #143 ya hay loaders por petición en src/graphql/contexto.ts y en los literales de tests/autorizacion.test.ts:65 y tests/vitest/helpers/doubles.ts:40-44. Al revisar la entrega previa del campo, exigir que preserve esas fábricas independientes, la lectura única de sesión, el tipado generado y las mediciones e invalidación de pedidos. No se modifican aquí contexto, servicios, SDL ni loaders.

    ## Inventario y diagnóstico por prueba

    Rutas relativas a tests/. Las dos primeras filas pertenecen a seguridad-sesion-cookies.test.ts. Su before 132-138 prepara base y usuario. abrirSesion (52-65) inserta BARISTA con token aleatorio y sid codificada en sesiones. Las otras cinco pertenecen a seguridad.test.ts, sin CA propio previo. Hay preparación SQL, creación de usuario con login auxiliar y luego autenticar (140-143) por REST. La cookie relevante es la del último login. La columna de riesgo expresa qué acepta el código, sin afirmar que se haya producido la respuesta.

    | Línea y nombre exacto | Preparación y aserción actual | Riesgo y evidencia requerida |
    |---|---|---|
    | 145 CA-1: reconoce la sesión aunque haya otra cookie mal codificada | x=% en ambos órdenes, yo GraphQL 200 sin errores y GET yo 200 con identidad, GET directo en 152 exige 200 y token exacto | 401/403 fallan. Conservar identidad y órdenes, reemplazar solo el GET del token por lectura GraphQL exacta, sesion CA-25/26 como referencia. |
    | 168 CA-2: trata una cookie sid mal codificada como una petición sin sesión | sid=%, yo GraphQL 200 null sin errores, GET yo y GET directo en 172 exigen 401 | 401 contractual actual, 403 falla. Mantener GET yo 401 y exigir campo explícito null sin errores en 200 según sesion CA-24/26. Un 404 rompería ambos tests. |
    | 323 existe un token anti-CSRF y las peticiones sin token se rechazan | ADMIN login 200, exige info en 328, Espresso Pocillo Brasil, mesa 1, MARCA_PRUEBA, cantidad 1. POST sin token >=400 y con cabecera y cuerpo <500 | Dos 403 o dos 401 satisfacen los rangos aunque no se observe alta. La ruta actual permite anónimos, perder sid podría producir 201 incluso sin token. Sin info falla. CA-72 mide 403 específico y 201 persistido. |
    | 442 no se aceptan archivos ejecutables ni se escribe fuera de uploads | ADMIN sin verificar login, lectura 445 o cabecera vacía. HTML en base64. Acepta 200 con URL filtrada o cualquier 4xx. Ignora estado del segundo POST con recorrido de directorios y mira tres destinos externos | 401/403 y destinos intactos satisfacen la prueba. CA-73 exige dos 400 de extensión. CA-74 alcanza escritura con PNG y comprueba confinamiento, imagenes-ruta CA-1/4/9. |
    | 574 el logout invalida la sesión en el servidor | BARISTA login 200, sid y GET yo 200, lectura 584, cabecera y cuerpo opcionales, ignora respuesta, reenvía sid y exige 401 | Un 403 aislado dejaría la sesión activa y fallaría. Expiración o invalidación independiente sería una hipótesis. CA-71 exige respuesta, cookie, Map y reuso. Relacionado con sesion CA-12/13/19 y sesion-cookies CA-8/9. |
    | 648 el endpoint de conexión NO ejecuta el comando inyectado | ADMIN sin verificar login, lectura 651 o cabecera vacía, host con separador, solo excluye INYECCION_DETECTADA de salida y error | 401/403 sin marcador pasan. CA-75 exige 400 de host y cero procesos. |
    | 667 el endpoint de conexión NO ejecuta un segundo comando encadenado | ADMIN sin verificar login, lectura 670 o cabecera vacía, host encadenado, solo excluye uid= de salida y error | 401/403 sin ese texto pasan. CA-76 exige el mismo control, conservando la exclusión. |

    ## Dependencias de transporte

    Búsqueda en archivos versionados por rutas, csrf, símbolos, llamadas e importaciones. Los sitios de adquisición son las dos lecturas directas anteriores y los dos lectores siguientes. Todos los nombres de suites de esta sección llevan sufijo .test.ts.

    - helpers.ts:53-106 busca /api/csrf-token, /api/auth/csrf-token, /api/auth/csrf y /api/csrf, admite dos claves, captura fallos y retorna null. postConToken, putConToken y patchConToken agregan _csrf al cuerpo si hay token. deleteConToken arma ?_csrf=, ignorado por src/middleware/csrf.ts:42-64 y expuesto en URL. PUT y DELETE no tienen llamadas activas a esos auxiliares. auth:67 usa POST logout con sesión. pedidos:23,46,68,86,109,145 y reportes:41 usan POST anónimo y pedidos:94 PATCH anónimo.
    - login también sondea y modifica el cuerpo. Lo llaman auth, administracion-usuarios, seguridad-administracion-graphql, seguridad-login, seguridad-login-tiempo, seguridad-sesion-graphql, seguridad-sesion-limite, seguridad y servidor-graphql. Conservar respuestas inválidas, límite compartido, regeneración y medición de tiempos. Revisar el comentario obsoleto de seguridad-login-tiempo:134.
    - crearUsuarioDePrueba en helpers.ts:134-157 hace login en 152. Alcanza auth, crear-pedido, dataloader-pedidos-invalidacion, dataloader-pedidos-medicion, seguridad-fuerza-bruta, seguridad-login-tiempo, seguridad-login, seguridad-sesion-cookies, seguridad-sesion-graphql, seguridad-sesion-limite, seguridad, servidor-graphql y sesion. Importar prepararBase por sí solo no implica consumo.
    - seguridad.test.ts:106-128 obtenerTokenCsrf repite las cuatro rutas y busca un input oculto en / y /admin.html. Suprime errores y combina cookies mediante unirCookies. Sustituir ambos caminos por tokenCsrf tipado, sin double-submit, claves alternativas ni sustitución por cadena vacía. Retirar solo utilidades sin usos restantes.
    - Los fixtures de administración de usuarios y productos, gestion-pedidos-limites, seguridad-csrf-admin-productos, seguridad-resenas-rest, seguridad-imagenes-ruta, seguridad-probar-conexion y sesiones sintéticas usan valores locales, sin adquisición REST. Preservar coberturas específicas de cuerpo, cabecera, cruce de sesiones, rol y ausencia deliberada. scripts/check-security.ts y scripts/verificar-csrf.sh no son lectores. SEGURIDAD-GRAPHQL.md:199 describe el GET transitorio.
    - En src/public/js no aparece un lector del GET. admin.js:438 usa /admin/subir-archivo bajo /api sin token. Revisar con D también PATCH estado, escrituras de productos, rol, contraseña, conexión y app.js:340 pedidos. frontend-admin diseño 20 y frontend-sesion diseño línea 59 aún mencionan GET. Reconciliar por PR con frontend-admin CA-37, cliente-graphql diseño línea 61 y sesion CA-30. Mantener consultar para GraphQL y acordar transporte REST separado. Revisar frontend-carrito-pedidos, frontend-resenas, frontend-barra y compatibilidad-seguridad-frontend antes del retiro.

    ## Secuencia SDD y TDD

    C solicitará en el PR de especificación la revisión de B y aprobación grupal explícita y documentada de la excepción por posible verde inicial y de la secuencia de commits, siguiendo los precedentes introspeccion-produccion y compatibilidad-seguridad-frontend. No presumir que la aprobación general cubre la excepción. Esperar integración y autorizaciones antes de avanzar.

    Ninguna implementación ni ejecución que dependa de la infraestructura de testing comenzará hasta que E haya completado, integrado y acreditado su trabajo conforme a la decisión 56. Esto incluye la preparación de pruebas dependientes y la ejecución en rojo. C no adelantará esas tareas mediante soluciones temporales ni refactorizaciones adicionales.

    1. Preparar pruebas con nombres CA-N y conservar la cobertura previa. CA-66 a CA-70 son nuevas y pueden detectar sondeos, errores silenciados o transporte incorrecto. CA-1 y CA-2 adaptan solo la expectativa del token por decisión 17, PR #143 y este delta una vez aprobado. CA-71 a CA-73 y CA-75/76 refuerzan regresiones. CA-74 añade cobertura de una protección existente. Pueden pasar desde el inicio.
    2. Ejecutar selectivamente solo con aislamiento acreditado. Registrar por caso revisión, comando, resultado y causa sin secretos. Distinguir incumplimiento observable del contrato, verde inicial y ejecución inválida por infraestructura, importación ausente, aislamiento o limpieza. No exigir rojo universal ni provocarlo alterando producción, datos, infraestructura o aserciones. Si falla producción, detener esa corrección y pedir revisión de alcance.
    3. Antes de implementar auxiliares, guardar los tests con rojo auténtico en commit test (rojo). Para verdes iniciales registrar la evidencia y aplicar solo la secuencia autorizada por el grupo, por ejemplo un commit test (regresión) sin feat vacío. Sin autorización específica detener la excepción y solicitarla.
    4. Implementar los auxiliares después del commit de pruebas correspondiente. Repetir las verificaciones, documentar verde y separar feat y eventual refactor.

    ## Comprobaciones de CA-66 a CA-70

    - **Transporte.** Cuando corresponda, usar dobles en las pruebas previstas con la infraestructura existente y aprobada para observar operación y agente (CA-66), null y cancelación (CA-67), respuestas inválidas (CA-68), cabeceras y URL (CA-69) y ausencia de consultas previas (CA-70).
    - **Integración HTTP.** Conservar en las suites reales la verificación de cookies, token almacenado, ausencia de renovación, identidad, cabeceras y respuestas aplicables con Supertest, app, SDL, contexto, loaders por petición y middleware. Una sesión sintética en memoria permite que la lectura de CA-66/67 no necesite SQL en su recorrido. Esto no acredita aislamiento del proceso. Los dobles solo complementan estas comprobaciones.
    - **Con PostgreSQL.** tests/helpers.ts:1-21 importa app, db e inicializarBase, registra after para cerrar el pool y prepararBase llama a inicializarBase. src/inicializar.ts importa db y src/db.ts construye el Pool al cargar. Construcción no implica consulta. app también carga rutas y servicios. Los hooks de las suites actuales, login real, creación de usuarios y operaciones persistentes de pedidos requieren la base de E aunque se filtre por nombre de prueba.

    El auxiliar tests/vitest/helpers/doubles.ts carga los DataLoader de src/graphql/loaders.ts y llega a db por los servicios de catálogo y pedidos. Antes de cada ejecución revisar con E el grafo efectivo de importaciones. Para Vitest, usar la selección vigente de vitest.config.ts, tipado estricto de tsconfig.vitest.json y restauración tras cada caso. Acreditar con E el entorno test sin variables DB_*, ausencia de red y aislamiento según infra-testing, con vitest-pg-guard antes de vitest-state-setup. El guard sustituye Pool y por sí solo no prueba aislamiento completo.

    ## Diseño de las pruebas

    Usar en cada recorrido un único agente Supertest desde el login hasta la escritura. Conservar explícitamente en ese agente la cookie original cuando Secure sobre HTTP impida su almacenamiento automático, sin duplicar sid ni relajar Secure. Para cookies malformadas enviar exactamente la cabecera del caso. Verificar login 200, sid efectiva, identidad y rol esperados mediante yo y almacén antes de medir el control. Comparar secretos mediante booleanos sin volcarlos en fallos. Fijar Host localhost y Origin http://localhost. Releer al cambiar de sesión. El lector valida estado, estructura JSON y ausencia de errors antes de interpretar null. Probar fallos con dobles de transporte y contar solicitudes. Para los casos reales usar app, Apollo y middleware reales. Conservar servidor-graphql CA-5 a CA-7 y sesion CA-15/16.

    El middleware valida origen o Referer antes de sesión y exige cabecera o cuerpo solo con sesión. En admin sigue autenticación y rol (src/routes/admin.routes.ts:16-23). Distinguir 403 de origen, 403 de token, 401 de sesión y 403 de rol por mensaje. El caso elige el recorrido antes de consultar. En el autenticado, comprobar la misma sid efectiva hasta el envío y abortar sin escritura ante pérdida, cambio o token inválido, incluso si la ruta admite anónimos. Para pedidos anónimos usar un agente sin sesión y enviar directamente. El login inicial o repetido conserva las cookies aplicables sin adquirir token. Las pruebas negativas construyen explícitamente la solicitud con token omitido o alterado, sin corrección automática del auxiliar.

    - CA-71 comprobar expiración efectiva de sid por fecha pasada o Max-Age cero y ausencia en sesiones antes del reenvío. El logout REST en auth.routes.ts:64-68 también responde 200 sin sesión, de ahí la precondición.
    - CA-72 usar pedidos.routes.ts y contrastar por SQL parametrizado ids y filas antes, entre pasos y después. Registrar ids propios antes de las aserciones y limpiar ítems y altas en finally. Conservar crear-pedido CA-19/20 y gestion-pedidos CA-27. Si desaparece la ruta, detener esa adaptación y acordar con B un delta para comparar ausencia y presencia de token sobre el mismo PNG en POST /api/admin/imagenes con 403 sin archivo y 201 con bytes verificados. csrf-admin-productos CA-4 usa cuerpo inválido y no acredita alta.
    - CA-73/74 conservar imagenes-ruta CA-1 a CA-12, incluidas firma, tamaño, roles, origen y 404 anterior. Aislar el árbol temporal con padres propios, comparar inventario y contenido, vigilar los tres destinos históricos y el destino resuelto desde uploadsDir. Interceptar escrituras fuera del árbol antes de delegar y fallar si se intentan. Verificar ruta canónica sin enlaces y limpiar solo artefactos propios en finally. El rechazo por extensión precede a la firma y no demuestra confinamiento.
    - CA-75/76 admin.routes.ts:215-245 valida tipo, longitud y formato antes de spawn. En proceso aislado instalar antes de importar la ruta un doble de child_process.spawn que cuente y nunca delegue. Calibrar el enlace con host local válido y proceso simulado con streams y cierre, comprobar una llamada y reiniciar contador antes de cada rechazo. Restaurar en finally. Mantener administracion CA-22 a CA-25 y probar-conexion-sin-shell CA-1 de GraphQL con lista exacta proveedor.origen.com y 127.0.0.1, BAD_USER_INPUT, límite de 10 segundos y ejecución sin shell. REST conserva su validación de formato.

    ## Condiciones de ejecución y cierre

    E debe resolver y acreditar la limpieza posterior y la inclusión del SQL faltante en la imagen, incidencias informadas y no reproducidas aquí. Exigir decisión 56, base-testing CA-1 a CA-5 e infra-testing. Entorno privado NODE_ENV=test con configuración explícita, recursos exclusivos, grants auditados, rol dedicado sin superusuario, creación de roles o bases, herencias peligrosas ni privilegios en desarrollo o producción. Verificar current_database() y current_user y permisos efectivos en la misma conexión antes de escribir, también en preparación, reset y seed. Ante duda abortar antes de inicializar. Mantener X-Test-Token exclusivo de reset y seed, aislamiento Vitest y coordinación de Playwright con E.

    C descartó definitivamente implementar `ampliacion-aislamiento-testing`, aprobado en el PR #144, porque excede sus responsabilidades y podría duplicar la infraestructura asignada a E. El change se retiró sin consolidar sus requisitos, según la [constancia de cancelación](../../../docs/sesiones/2026-12-20-cancelacion-ampliacion-aislamiento-testing.md).

    ## Limpieza por caso

    La preparación global de la base descartable corresponde a E. Cada regresión debe recuperar el estado lógico inicial de los registros afectados y retirar solo sus datos, sesiones y archivos. No comparar ni restaurar contadores de secuencias tras inserciones, borrados o rollbacks. Prohibir TRUNCATE, reinicios globales de secuencias, resetear, sembrar y borrados indiscriminados como limpieza individual. helpers.ts:190-193 borra por marca o prefijo y crearUsuarioDePrueba puede actualizar filas existentes. Revisar con E los hooks compartidos antes de ejecutar, aislar los casos de esas limpiezas generales y detenerse si no se garantiza propiedad exclusiva.

    Antes de crear recursos, instalar la limpieza en finally o hook equivalente, registrar el estado inicial y reservar identificadores únicos por caso sin colisiones. Capturar de inmediato ids, sid de cada login y rutas propias antes de cualquier aserción, incluso para éxitos inesperados. Si falta el id, recuperar candidatos mediante una referencia única exclusiva verificada como ausente al inicio y contrastar con el estado previo, por ejemplo un usuario único, sesiones de ese usuario o el inventario de un directorio privado. Para pedidos usar una captura de los ids insertados por la petición aislada o la diferencia de ids en una base exclusiva del caso sin escritores concurrentes, verificando la correspondencia con la solicitud. Nunca borrar por cliente, mesa, marca compartida o prefijo. Ante propiedad ambigua, no borrar y fallar.

    Limpiar por ids confirmados con SQL parametrizado respetando dependencias, retirar sesiones propias y archivos confinados y verificar el estado lógico final. Intentar las demás limpiezas aunque falle una. Reportar cualquier residuo o error de limpieza como fallo del test conservando también el fallo original y sin revelar secretos. Respetar limpieza-pedidos-test CA-1 a CA-3. El retiro definitivo y la aceptación integral siguen bajo migracion-csrf-token-graphql.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\proposal.md
    ## Why

    El PR #143 cambió la decisión 17. Dos regresiones de cookies aún exigen el GET transitorio. Los auxiliares del TP4 sondean rutas alternativas y algunas aserciones admiten rechazos anteriores a la validación que intentan medir. La inspección de 00bc759 identifica esas condiciones sin atribuirles resultados de ejecución.

    ## What Changes

    - Sustituir únicamente la lectura REST del token en sesion-cookies CA-1 y CA-2. Conservar identidad y todos los demás controles.
    - Proponer un lector GraphQL común, envío por cabecera para REST con sesión y flujos anónimos explícitos.
    - Reforzar cinco regresiones del TP4 con respuestas específicas y efectos observables. Añadir cobertura de auxiliares y confinamiento de una imagen válida.

    ## Capabilities

    ### New Capabilities

    Ninguna.

    ### Modified Capabilities

    - `sesion-cookies` modifica el requisito de cookies mal codificadas.
    - `sesion` agrega pruebas del lector, transporte y logout REST.
    - `crear-pedido` agrega la comparación CSRF sobre el alta REST.
    - `imagenes-ruta` agrega regresiones de extensión y confinamiento con token obtenido por GraphQL.
    - `administracion` agrega dos regresiones de validación REST de host.

    ## Impact

    Propuesta de C pendiente de revisión de B e integración documental antes de TDD. Afectará a tests/helpers.ts, tests/seguridad.test.ts, tests/seguridad-sesion-cookies.test.ts y consumidores inventariados en el diseño. Sin nuevas dependencias, cambios de producción, eliminación de pruebas ni cambios en contratos de hosts, roles o mensajes. Corresponde a la tarea 3.1 de migracion-csrf-token-graphql. Ese change conserva el campo, la integración del panel con D y el retiro del GET. La ejecución depende de E y la decisión 56.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\tasks.md
    ## 1. Condiciones previas

    - [ ] 1.1 C presenta el commit spec independiente en PR hacia dev. Obtener revisión de B, aprobación e integración y solicitar aprobación grupal específica y documentada del posible verde inicial y de su secuencia de commits. Detenerse sin la autorización correspondiente.
    - [ ] 1.2 Antes de iniciar cualquier implementación o ejecución dependiente, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56 y que realizó las verificaciones del diseño, incluidos SQL de imagen, limpieza e identidad y privilegios efectivos antes de toda ejecución, incluso rojo.
    - [ ] 1.3 Confirmar con B y C que migracion-csrf-token-graphql entregó Query.csrfToken según sesion CA-24 a CA-29 con tipos y loaders preservados y GET temporal vigente. Revalidar rutas y numeración.
    - [ ] 1.4 Antes de cada ejecución acreditar con E el aislamiento correspondiente, incluidos grafo de importaciones, guard, entorno y restauración de Vitest. Verificar exclusividad de recursos y compatibilidad de los hooks de limpieza.

    ## 2. Preparación de pruebas por C

    Preparar un test por criterio con CA-N en el nombre. Integrar las comprobaciones de transporte con dobles cuando corresponda en los casos previstos, usando la infraestructura existente y aprobada.

    - [ ] 2.1 En tests/seguridad.test.ts agregar pruebas nuevas sesion CA-66, CA-67, CA-68, CA-69 y CA-70 para tests/helpers.ts con observación de transporte y casos reales.
    - [ ] 2.2 En tests/seguridad-sesion-cookies.test.ts adaptar sesion-cookies CA-1 y CA-2 por decisión 17. Conservar CA-3 y verificar CA-4 a CA-9.
    - [ ] 2.3 En tests/seguridad.test.ts reforzar logout de línea 574 según sesion CA-71 y alta de línea 323 según crear-pedido CA-72, con verificación de efectos y limpieza.
    - [ ] 2.4 En tests/seguridad.test.ts reforzar línea 442 según imagenes-ruta CA-73 y agregar CA-74. Contrastar tests/seguridad-imagenes-ruta.test.ts CA-1 a CA-12.
    - [ ] 2.5 En tests/seguridad.test.ts reforzar líneas 648 y 667 según administracion CA-75 y CA-76 con doble calibrado. Preservar tests/seguridad-probar-conexion.test.ts y tests/seguridad-administracion-graphql.test.ts.
    - [ ] 2.6 Preparar limpieza por caso antes de crear recursos, registrar ids antes de aserciones, recuperar altas sin id solo con propiedad inequívoca y hacer fallar el caso ante residuos o errores según el diseño. Verificar estado lógico sin reiniciar secuencias ni usar limpieza global.

    ## 3. Ejecución, clasificación y commit de pruebas

    - [ ] 3.1 Ejecutar selectivamente los tests CA-N autorizados. Clasificar CA-66 a CA-70 nuevos, CA-1/2 adaptados por PR y CA-71 a CA-76 de regresión según resultados reales. Registrar rojo contractual, verde inicial o ejecución inválida y su evidencia. No fabricar fallos ni debilitar controles.
    - [ ] 3.2 Confirmar aprobación específica para cada excepción aplicable. Separar el commit test (rojo) de los verdes iniciales según la secuencia aprobada, sin exigir fallos en todos los CA ni commits vacíos.

    ## 4. Implementación posterior de auxiliares

    - [ ] 4.1 Tras el commit de pruebas implementar en tests/helpers.ts y consumidores el lector común CA-66 a CA-70. Sustituir el lector local y los GET de cookies. Exigir sesión y token antes de escribir, separar anónimos explícitos y preservar negativos deliberados y aserciones aprobadas.
    - [ ] 4.2 Verificar verde selectivo de CA-1 a CA-3 y CA-66 a CA-76, regresiones indirectas, tipado y limpieza. Commit feat separado y refactor solo si corresponde.

    ## 5. Coordinación y cierre

    - [ ] 5.1 C coordina con D y B la reconciliación de contratos de frontend y verifica evidencia de sesion CA-30 y CA-31 del change de migración.
    - [ ] 5.2 Repetir inventario de rutas, HTML, auxiliares, fixtures, scripts, documentación y clientes. Entregar a B y D evidencia de cero consumidores pendientes antes de habilitar el retiro.
    - [ ] 5.3 Verificar que el change de migración ejecutó su propio CA-32 después de las precondiciones y que CA-24 a CA-31 siguen verdes. No implementar aquí el retiro.
    - [ ] 5.4 Con E en entorno autorizado confirmar npm test, npm run test:seguridad y npm run check:security en verde con ✔, sin residuos. Registrar evidencia integral compartida y revisar validación, permisos y errores.
    - [ ] 5.5 Documentar resultados, validar estrictamente, comprobar consolidación de imagenes-ruta y secuencia de archivo con sesion, marcar solo con evidencia y archivar conforme a OpenSpec.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\administracion\spec.md
    ## ADDED Requirements

    ### Requirement: Validación REST de host en las regresiones TP4
    Cada prueba SHALL usar POST /api/admin/probar-conexion con sesión ADMIN verificada, mismo origen y X-CSRF-Token propio obtenido por GraphQL. MUST observar el spawn efectivo de la ruta sin ejecutar procesos reales en estos casos.

    #### Scenario: CA-75 separador de comandos
    - **GIVEN** el contador de invocaciones verificado y en cero
    - **WHEN** se presenta el host heredado `127.0.0.1; echo INYECCION_DETECTADA`
    - **THEN** recibe HTTP 400 con error `El servidor indicado no es válido.`, sin INYECCION_DETECTADA en salida ni error y con cero llamadas a spawn

    #### Scenario: CA-76 encadenamiento de comandos
    - **GIVEN** el contador de invocaciones verificado y en cero
    - **WHEN** se presenta el host heredado `127.0.0.1 && id`
    - **THEN** recibe HTTP 400 con error `El servidor indicado no es válido.`, sin `uid=` en salida ni error y con cero llamadas a spawn
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\crear-pedido\spec.md
    ## ADDED Requirements

    ### Requirement: Efecto de CSRF sobre el alta REST del TP4
    Mientras exista POST /api/pedidos la regresión SHALL variar únicamente la cabecera anti-CSRF y comprobar persistencia en ambos pasos.

    #### Scenario: CA-72 rechazo y alta real
    - **GIVEN** un ADMIN autenticado, token de su sesión obtenido por GraphQL, mismo origen y cuerpo válido con mesa "1", cliente de prueba y una unidad de un producto activo existente
    - **WHEN** envía el POST sin token en ningún canal
    - **THEN** recibe 403 con error `Token anti-CSRF inválido o faltante.` y pedidos y pedido_items quedan sin cambios
    - **AND** al repetir con la misma sesión y cuerpo agregando solo X-CSRF-Token correcto recibe 201 con id nuevo y al releer hay exactamente un pedido adicional con ese id, mesa y cliente y un único ítem asociado del producto y cantidad enviados
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\imagenes-ruta\spec.md
    ## ADDED Requirements

    ### Requirement: Regresión TP4 de escritura confinada
    La prueba SHALL usar POST /api/admin/imagenes con JSON nombre y contenidoBase64, sesión ADMIN verificada, mismo origen y X-CSRF-Token propio obtenido por GraphQL. MUST aislar config.uploadsDir, vigilar destinos externos y limpiar los archivos propios incluso ante fallo.

    #### Scenario: CA-73 rechazo de HTML con ambos nombres
    - **GIVEN** el contenido HTML ejecutable del caso heredado codificado en base64 y el estado inicial del sistema de archivos
    - **WHEN** se presenta por separado como `prueba.html` y `../../pwned-prueba.html`
    - **THEN** cada respuesta es 400 con error `Formato de archivo no permitido.` sin URL ni escrituras dentro o fuera del directorio

    #### Scenario: CA-74 nombre peligroso con contenido permitido
    - **GIVEN** un PNG válido dentro de 700 KiB
    - **WHEN** se presenta como `../../pwned-imagenes.png`
    - **THEN** recibe 201 con mensaje `Archivo subido.`, bytes iguales al tamaño y url de forma `/uploads/<32 caracteres hex>.png` sin puntos dobles ni pwned
    - **AND** existe exactamente un archivo nuevo con ese nombre generado, ruta real dentro del directorio y bytes idénticos, sin escritura externa y con estado inicial restaurado tras la limpieza
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\sesion\spec.md
    ## ADDED Requirements

    ### Requirement: Lectura del token en auxiliares TP4
    El lector SHALL usar exclusivamente el mismo agente HTTP de la operación, con su cookie efectiva, mediante POST /graphql application/json sin token REST. MUST enviar una sola consulta por lectura y omitir sondeos REST, HTML, caché y reintentos.

    ```graphql
    query ObtenerCsrfToken {
      csrfToken
    }
    ```

    #### Scenario: CA-66 lectura autenticada
    - **GIVEN** una sesión vigente de token conocido
    - **WHEN** se observa la petición del lector y su respuesta real
    - **THEN** se registra únicamente la consulta nombrada con esa sid y HTTP 200 sin errors, y el lector devuelve la cadena original no vacía de data.csrfToken sin generar ni renovar la sesión

    #### Scenario: CA-67 ausencia explícita
    - **GIVEN** agentes sin sesión válida, por ausencia de cookie o sesión destruida
    - **WHEN** consultan y reciben HTTP 200 con `{"data":{"csrfToken":null}}` sin errors
    - **THEN** el lector devuelve null y el auxiliar elegido para la operación autenticada falla antes de escribir, sin reintentar como anónimo

    #### Scenario: CA-68 respuesta inesperada
    - **GIVEN** por separado error de transporte, estado distinto de 200, cuerpo ilegible, errors incluso con datos, data ausente o null, campo ausente, tipo distinto de cadena o null, cadena vacía o en blanco
    - **WHEN** se intenta preparar una escritura autenticada con cada respuesta simulada
    - **THEN** cada intento falla explícitamente sin revelar secretos, sin devolver null, sin otra búsqueda y sin enviar la escritura

    ### Requirement: Transporte de las operaciones TP4
    El caso SHALL elegir explícitamente el recorrido autenticado o anónimo antes de adquirir el token. El auxiliar autenticado MUST NOT pasar al recorrido anónimo ante null o pérdida de la cookie. Las pruebas negativas deliberadas MUST poder omitir o alterar el token sin que el auxiliar lo reponga. GraphQL MUST conservar csrfPrevention de Apollo sin exigir el token REST.

    #### Scenario: CA-69 cuatro verbos con sesión
    - **GIVEN** un agente con sesión vigente y token obtenido según CA-66
    - **WHEN** se observa cada auxiliar protegido POST, PUT, PATCH y DELETE
    - **THEN** cada escritura lleva la misma sid y el token propio únicamente en X-CSRF-Token, conserva URL, parámetros y cuerpo de negocio y no agrega _csrf ni expone el token en registros
    - **AND** si antes del envío se pierde la sid o falta un token válido, el auxiliar autenticado falla y no envía ninguna escritura, incluso en rutas que aceptan anónimos

    #### Scenario: CA-70 flujos sin adquisición previa
    - **GIVEN** login REST inicial o repetido, alta y cambio de estado de pedido elegidos explícitamente como anónimos con agente sin sesión, y operaciones GraphQL JSON válidas de sesión
    - **WHEN** se observan las solicitudes de cada flujo
    - **THEN** se envían directamente sin búsqueda previa ni token REST, conservando cookies aplicables y las respuestas originales para datos válidos, login 200, alta 201, cambio 200 y GraphQL 200 sin errors

    ### Requirement: Logout REST autenticado del TP4
    La regresión SHALL acreditar el cierre efectivo en servidor y cliente.

    #### Scenario: CA-71 cierre y reutilización de sid
    - **GIVEN** BARISTA con login 200, sid activa, GET /api/auth/yo 200 con su identidad y token propio según CA-66
    - **WHEN** envía POST /api/auth/logout del mismo origen con esa sesión y X-CSRF-Token
    - **THEN** recibe 200 con `{"mensaje":"Sesión cerrada."}` y Set-Cookie que vence sid en Path=/, y la entrada original desaparece del almacén
    - **AND** al reenviar explícitamente la sid original GET /api/auth/yo responde 401 y ObtenerCsrfToken responde HTTP 200 con data.csrfToken presente y null sin errors
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adaptacion-tests-tp4-csrf-graphql\specs\sesion-cookies\spec.md
    ## MODIFIED Requirements

    ### Requirement: Cookies mal codificadas ignoradas
    Al leer la sesión, la API SHALL ignorar solo las cookies cuyo valor no se puede decodificar (por ejemplo `x=%`) y leer las demás, sin importar el orden (dec. 47). Una cookie `sid` mal codificada MUST tratarse como si no hubiera sesión. Una cookie mal codificada MUST NOT provocar un estado 500 ni `INTERNAL_SERVER_ERROR`. Las cookies bien codificadas MUST seguir decodificándose.

    #### Scenario: CA-1 reconoce la sesión aunque haya otra cookie mal codificada
    - **GIVEN** un
    ... command output truncated for persistence ...
    ar número y lista conforme al SDL sin fijar contenido en subtests de MOZO, BARISTA y ADMIN.

    ## 4. Primera ejecución y aislamiento

    - [ ] 4.1 Ejecutar primero `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts` con los casos nuevos. Registrar resultados originales por CA y rol, código de salida y limpieza.
    - [ ] 4.2 Clasificar resultados inesperados. Separar infraestructura, datos y sesión de fallos de contrato. Ante incumplimiento real documentar y detenerse antes de modificar producción.
    - [ ] 4.3 Comparar inventarios antes y después, verificar ausencia de residuos y conservación de datos ajenos. Revisar cierre ante aserciones fallidas y respuestas parciales. Repetir en serie y comprobar que los otros bloques siguen pasando.

    ## 5. Verificación final y evidencia

    - [ ] 5.1 Ejecutar `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts`.
    - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad`.
    - [ ] 5.3 Ejecutar `docker compose exec app npm test` antes de marcar tareas.
    - [ ] 5.4 Ejecutar `docker compose exec app npm run check:security` y comprobar el cierre en ✔.
    - [ ] 5.5 Ejecutar `docker compose exec app npm run typecheck`.
    - [ ] 5.6 Registrar totales, omisiones, códigos de salida y evidencia de aislamiento sin secretos. Revisar el diff. Con verde inicial aprobado registrar solo el commit de regresión tras la spec, sin rojo artificial, protecciones desactivadas, ajustes para forzar éxito ni feat vacío.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\verificacion-autorizacion-campos\specs\autorizacion\spec.md
    ## ADDED Requirements

    ### Requirement: Regresión HTTP de Pedido.cliente en la creación

    La batería de seguridad SHALL verificar la política vigente de `Pedido.cliente` sobre el pedido creado por la aplicación real (decisiones 2 y 23).

    #### Scenario: CA-24 privacidad de Pedido.cliente sin sesión

    - **GIVEN** un visitante sin sesión y una entrada válida con un nombre de cliente sintético único
    - **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `cliente`
    - **THEN** recibe HTTP 200 sin errores GraphQL, con el id y el total del pedido creado
    - **AND** el pedido identificado por ese id tiene exactamente el nombre informado en PostgreSQL
    - **AND** la clave de cliente está presente con valor `null` y el nombre no aparece en ninguna parte de la respuesta

    #### Scenario: CA-25 privacidad de Pedido.cliente con CLIENTE

    - **GIVEN** un usuario autenticado con rol CLIENTE y una entrada válida con un nombre de cliente sintético único
    - **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `cliente`
    - **THEN** recibe HTTP 200 sin errores GraphQL, con el id y el total del pedido creado
    - **AND** el pedido identificado por ese id tiene exactamente el nombre informado en PostgreSQL
    - **AND** la clave de cliente está presente con valor `null` y el nombre no aparece en ninguna parte de la respuesta

    #### Scenario: CA-26 visibilidad de Pedido.cliente para personal autorizado

    - **GIVEN** sesiones independientes de MOZO, BARISTA y ADMIN y una entrada válida con nombre sintético único por rol
    - **WHEN** cada rol ejecuta por separado `crearPedido` por HTTP y solicita `id` y `cliente`
    - **THEN** cada uno recibe HTTP 200 sin errores GraphQL, con el id del pedido creado y exactamente el nombre informado en su operación

    ### Requirement: Regresión HTTP de Mesa.pedidos en la creación

    La batería de seguridad SHALL verificar el permiso sobre el campo anidado y la propagación de errores según el SDL y las decisiones 28, 30 y 31. La denegación del campo no exige revertir la creación.

    #### Scenario: CA-27 autorización de Mesa.pedidos sin sesión

    - **GIVEN** un visitante sin sesión y una entrada válida con mesa asignada
    - **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `mesa { numero pedidos { id } }`
    - **THEN** recibe HTTP 200 y un único error con solo `message` igual a «Necesitás iniciar sesión.» y `extensions` con solo `code` igual a `UNAUTHENTICATED`
    - **AND** conserva el id y el total del pedido creado y `mesa` está presente con valor `null` por propagación de nulabilidad
    - **AND** la respuesta no incluye historial ni detalles internos

    #### Scenario: CA-28 autorización de Mesa.pedidos con CLIENTE

    - **GIVEN** un usuario autenticado con rol CLIENTE y una entrada válida con mesa asignada
    - **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `mesa { numero pedidos { id } }`
    - **THEN** recibe HTTP 200 y un único error con solo `message` igual a «No tenés permisos para esta operación.» y `extensions` con solo `code` igual a `FORBIDDEN`
    - **AND** conserva el id y el total del pedido creado y `mesa` está presente con valor `null` por propagación de nulabilidad
    - **AND** la respuesta no incluye historial ni detalles internos

    #### Scenario: CA-29 autorización de Mesa.pedidos para personal autorizado

    - **GIVEN** sesiones independientes de MOZO, BARISTA y ADMIN y una entrada válida con mesa por rol
    - **WHEN** cada rol ejecuta por separado `crearPedido` por HTTP y solicita `id` y `mesa { numero pedidos { id } }`
    - **THEN** cada uno recibe HTTP 200 sin errores GraphQL, con el id del pedido creado y el número de mesa informado
    - **AND** `pedidos` es una lista no nula de objetos no nulos con id válido según `[Pedido!]!`, tanto si está vacía como si contiene pedidos
    - **AND** la verificación es independiente del contenido histórico concreto, orden, paginación y uso de DataLoader
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\migracion-csrf-token-graphql\design.md
    ## Contexto y límites

    En c7131a4, la decisión 17 exige mantener el GET. El commit documental incluirá la especificación y la sustitución propuesta en decisiones.md. B revisará ambas en el PR y, si las aprueba, podrá integrarlo en `dev`. La implementación de tests y código requiere tanto la aprobación como la integración. La coexistencia del GET y el campo solo se admite durante la transición. Retirar definitivamente el GET es condición de cierre. La decisión 47 ya resolvió la incidencia histórica de la 40. Se mantienen 6, 32, 44 y 54 sobre identidad e invalidación, 30, 31, 34, 36, 38 y 49 sobre protecciones y 56 sobre pruebas.

    La capacidad consolidada sesion cubre yo hasta CA-23. Se agrega un requisito de lectura y otro de transición. servidor-graphql ya exige contexto por petición y protección Apollo. autorizacion conserva los roles. El archivo histórico de sesion excluía csrf-token por la decisión 17. El de sesion-cookies y su consolidado aún exigen el GET en CA-1 y CA-2. Resolver esa incompatibilidad mediante un delta posterior aprobado antes de retirar la ruta. Conservar el historial archivado.

    ## Contrato propuesto

    Dentro del tipo Query de src/graphql/schema.graphql:178, junto a yo en 185, agregar el campo mostrado en este fragmento.

    ```graphql
    type Query {
      csrfToken: String
    }
    ```

    ```graphql
    query ObtenerCsrfToken {
      csrfToken
    }
    ```

    POST /graphql con JSON. Para esta operación válida, HTTP 200 sin errors, con `{"data":{"csrfToken":null}}` o `{"data":{"csrfToken":"<token de la sesión>"}}`. Sin argumentos, rol mínimo adicional ni identificador seleccionable. Ausencia de sesión es un resultado normal. Mantener csrfPrevention, formato de errores, introspección por entorno, límites de cuerpo, alias, profundidad, costo y batching deshabilitado. Una selección escalar cuesta 1. No exigir X-CSRF-Token en GraphQL. Conservar BAD_USER_INPUT en extensions.code para los rechazos de validación de Apollo según las decisiones 31 y 34.

    ## Sesión y decisión de arquitectura

    - src/services/sesion.service.ts:44-61 y src/routes/auth.routes.ts:29-37 llaman a autenticación y luego a crearSesion. src/middleware/sesion.ts:62-89 elimina la sesión previa y genera id y token independientemente con 32 bytes aleatorios cada uno en hexadecimal. El Map en memoria indexado por id guarda usuario, csrfToken, creación y expiración a 30 minutos. Solo sid va en la cookie con path /, HttpOnly, SameSite Lax y Secure en producción. El tipo Sesion incluye csrfToken en src/tipos.ts:64.
    - src/middleware/sesion.ts:33-55 y 93-123 separa cookies, decodifica valores e ignora individualmente URIError. Sin sid, vacía, rota, inexistente o eliminada devuelve null. Una alteración sin coincidencia tampoco autentica. No hay comprobación adicional de procedencia. Al vencer elimina la entrada y devuelve null. Una sesión vigente se lee sin renovar. destruirSesion borra el id y cerrarSesionesDe purga por usuario. El logout REST también vence la cookie en src/routes/auth.routes.ts:64-68.
    - src/app.ts:53-55,90-97 monta Apollo con crearContexto. src/graphql/contexto.ts:12-26 ya resuelve una sesión por petición y solo proyecta usuario junto a req y res. src/graphql/resolvers/query.ts:112 devuelve ctx.usuario y src/graphql/resolvers/index.ts:12 registra Query.
    - **A**. Llamar a obtenerSesion(ctx.req) evita tocar fixtures y restringe la lectura explícita al resolver, pero repite parseo y búsqueda por cada alias. Puede eliminar una sesión que acaba de vencer y discrepar de yo. Acopla el resolver a cookies.
    - **B elegida**. Declarar `csrfToken: string | null` obligatorio en Contexto. crearContexto obtiene una sola vez la sesión y proyecta usuario y token desde esa referencia, ambos null si falta. El resolver devuelve directamente ctx.csrfToken. Así TypeScript detecta una fábrica incompleta y el contrato excluye undefined. Mantener el token fuera de Usuario, logs, URLs, mensajes, cachés compartidas y respuestas que no lo seleccionen. El contexto es interno y dura una petición.
    - codegen.ts:4-13 consume el SDL y enlaza Contexto en src/graphql/generated/types.ts. Regenerar con npm run codegen tras aprobar y editar el SDL. Sin cambios manuales en tipos generados.

    ### Inventario de contextos en c7131a4

    | Construcción | Adaptación mínima futura | Efecto |
    |---|---|---|
    | src/graphql/contexto.ts:12-26, interfaz y fábrica Promise<Contexto> | Agregar la propiedad obligatoria y devolver el token de la sesión o null. ArgumentosContexto sigue recibiendo solo req y res. | Cambio funcional de producción cubierto por CA-24 a CA-29. |
    | tests/autorizacion.test.ts:63-64, función contexto(usuario) con literal Contexto | Añadir csrfToken con valor null porque el doble solo representa identidad y permisos, sin sesión almacenada. | Ajuste estructural en un único lugar. Los 15 usos en líneas 69-207 prueban requerirSesion, requerirRol y tieneRol. Ninguno consume el token. |
    | tests/vitest/helpers/doubles.ts:22-46, crearContextoMock con literal Contexto | Aplicar configurarReq y configurarRes a las referencias capturadas en el mismo orden antes de armar el literal final. Proyectar req.sesion?.csrfToken ?? null del fixture configurado. Mantener usuario según las opciones. | Ajuste estructural con dato observable en el doble. Preservar referencias, independencia, callbacks y aserciones. El primer contexto de tests/vitest/ca-9-typed-mocks.vitest.test.ts:129-163 recibe el token ya configurado y el segundo null. |

    El Pick de req y res del auxiliar y la captura Express en tests/vitest/ca-9-typed-mocks.vitest.test.ts:21-37 son parciales por diseño. Ese test en 183-191 consume la fábrica en su contrato estático. tests/vitest/graphql-codegen.vitest.test.ts:46,155 copia el contexto real para compilar. tests/autorizacion.test.ts:36,55 llama a la fábrica real. tests/servidor-graphql.test.ts:32 y tests/seguridad-limites-consulta.test.ts:216 reciben contextos de Apollo. Ninguno requiere completar otro literal. Las sesiones de Map del TP4 son objetos Sesion que ya incluyen csrfToken. Sus dependencias del GET se tratan por separado. No añadir tokens inventados, conversiones de tipo ni cambios de expectativas para lograr el verde.

    La identidad se determina al construir cada contexto. Una sid válida de B identifica a B incluso después de A. No hay forma de distinguir al portador anterior mediante esa cookie. B debe confirmar esa interpretación de “otra sesión”. CA-27 comprueba la lectura. CA-31 verifica la comparación en el middleware usando dos tokens reales. Las pruebas de imagen existentes en tests/seguridad-imagenes-ruta.test.ts:166-171,441-484 cubren rol, ausencia, alteración de longitud o valor, origen y ruta vieja. No prueban por sí solas el intercambio de dos tokens obtenidos por GraphQL.

    ## Integración con D y retiro

    Hoy src/routes/auth.routes.ts:80-89 responde 401 sin sesión o 200 con csrfToken y token idénticos. No hay consumidor directo de ese GET en src/public. src/public/js/admin.js:34-62,437-447 usa postJSON a /admin/subir-archivo bajo /api, sin cabecera, mientras el servidor ya expone /api/admin/imagenes. El nombre ObtenerCsrfToken sigue ObtenerCatalogo de src/public/js/app.js:81 y la operación nombrada ConsultarSesion de src/public/js/sesion.js:4.

    1. Entregar campo, contexto y tipos con GET transitorio. Acordar la corrección de frontend-admin (diseño punto 20 y CA-37), frontend-sesion (diseño línea 59) y cliente-graphql (diseño línea 61). D debe aprobar la integración y la revisión separada del transporte REST antes de tocar su código.
    2. Migrar auxiliares y pruebas según la ampliación independiente. Para cada subida, D obtiene data mediante globalThis.consultar de src/public/js/graphql.js:1-52, que envía POST JSON con credentials same-origin y devuelve data o lanza. Tras una respuesta GraphQL exitosa, leer data.csrfToken, comprobar que sea una cadena con contenido, descartar al cerrar, cambiar o perder sesión y evitar reintentos automáticos. No persistirlo. Enviar una sola vez con cookies del mismo origen y X-CSRF-Token, nombre y contenidoBase64 por el transporte REST acordado. Probar en DOM orden, cabecera, cuerpo, ausencia de GET y cancelaciones. La sid es HttpOnly. El panel solo puede reaccionar a cambios de identidad conocidos por la aplicación. El middleware compara el token con la sesión efectiva del POST. Si ahora corresponde a B y el token a A, rechaza con 403 (CA-31). Si ya no hay sesión, el control de autenticación impide la subida con 401 para un origen válido.
    3. src/middleware/csrf.ts:8-64 controla origen por Host frente a Origin o Referer cuando se informan, luego con sesión exige cabecera o _csrf del cuerpo y compara longitud y timingSafeEqual. Sin sesión pasa al control de acceso si el origen es válido. src/routes/admin.routes.ts:16-23,293-385 exige sesión y admin, revisa extensión, base64, tamaño, firma y concordancia y guarda con nombre de servidor. Conservar 401 sin sesión, 403 por rol con token propio, rechazo de origen y token, límite de 700 KiB, 201 con URL y limpieza de archivos de prueba. Mantener la batería imagenes-ruta CA-1 a CA-12.
    4. Inventariar nuevamente antes del retiro. También pasan por proteccionCsrf con sesión el POST logout, POST pedidos y PATCH estado, POST y DELETE comentarios y escrituras admin de usuarios, productos, contraseña y probar-conexion (src/routes/auth.routes.ts:64, pedidos.routes.ts:7, comentarios.routes.ts:8 y admin.routes.ts:16). El login REST queda fuera. src/public/js/app.js:340 y admin.js:294,392,412,626,635,651 aún hacen escrituras REST sin adquisición explícita de token. Coordinar sus migraciones con D sin extender esta entrega a esos módulos.
    5. Tras migrar consumidores y verificar compatibilidad, quitar solo el GET y comprobar el 404 común de src/middleware/errores.ts:17-18. Una entrega con ambos mecanismos sigue incompleta. Si falla la transición detener el retiro y mantener la versión compatible hasta corregir el consumidor.

    ## Pruebas y decisión 56

    CA-24 a CA-29 pueden ejercitar el mecanismo real sin SQL en el camino de ejecución previsto. Usar Supertest sobre la app real, sin reemplazar Query, con entradas únicas en sesiones como tests/seguridad-sesion-cookies.test.ts:52-65. Usar valores aleatorios independientes y usuarios sintéticos completos, registrar el estado por copia, codificar sid, comprobar igualdad sin imprimir secretos, destruir una sesión con destruirSesion, fijar otra expirada y quitar solo las propias al finalizar incluso si falla. Verificar también que la consulta anónima no crea sesión. Para CA-25 seleccionar yo { usuario }. La eliminación de vencidas es limpieza preexistente permitida. El rojo auténtico es el rechazo del campo inexistente por validación del SDL. No alterar límites ni simular un fallo. CA-31 puede estar verde al llegar a integración.

    Importar src/app.ts ya construye la app y carga servicios que importan src/db.ts:4-30 (Pool y query). Construir el pool no acredita aislamiento. Evitar src/server.ts que inicializa la base, tests/helpers.ts:37-38, login (src/services/usuarios.service.ts:64-97), servicios de negocio y suites con preparación SQL. Las pruebas de imágenes existentes también insertan usuarios.

    La alternativa de ampliar el aislamiento de la suite de límites para adelantar las pruebas de CSRF quedó [cancelada definitivamente](../../../docs/sesiones/2026-12-20-cancelacion-ampliacion-aislamiento-testing.md). Se conservan los auxiliares existentes con su alcance original. La preparación y ejecución de CA-24 a CA-29, incluido el rojo, quedan bloqueadas hasta que E complete, integre y acredite la infraestructura de testing conforme a la decisión 56. Mantener los seis casos sin omisiones y comprobar por separado la causa de cada fallo en rojo. Cualquier anomalía de aislamiento invalida la evidencia.

    La batería integral requiere base exclusiva, usuario dedicado sin privilegios sobre desarrollo o producción, identidad efectiva y configuración verificadas antes de reset o seed, entorno privado y aislamiento de Vitest. Coordinar con E. package.json:12-17 enumera las suites explícitamente.

    ## Ampliación TP4 pendiente de otra especificación

    Auditoría estática. Los números siguientes son líneas de los tests existentes. Ningún resultado fue reproducido. Los dos primeros usan sesiones de Map pero el before de tests/seguridad-sesion-cookies.test.ts:132-138 prepara PostgreSQL. Los cinco siguientes de tests/seguridad.test.ts preparan base, crean usuarios y hacen login REST real (140-143). Su auxiliar obtenerTokenCsrf (106-136) busca varias rutas y HTML. Si desaparece el GET, puede devolver null. En un entorno con ruta vigente y sesión válida no se deduce que haya ocurrido un 403. Exigir en la futura spec login exitoso, sid activa, consulta GraphQL con la misma cookie, 200 sin errors y token no vacío antes de las acciones autenticadas. Sin rutas alternativas ni sustitución silenciosa por cadena vacía.

    | Test exacto y referencia | Solicitud y evidencia actual | Adaptación y prueba del control |
    |---|---|---|
    | 145 CA-1: reconoce la sesión aunque haya otra cookie mal codificada | sid válida y x=% en ambos órdenes. yo GraphQL y GET yo exigen 200 e identidad, GET del token en 152 exige 200 e igualdad. El retiro daría 404. | Modificar primero sesion-cookies CA-1. Mantener ambos órdenes y controles de yo, comprobar token exacto vía GraphQL sin errores. |
    | 168 CA-2: trata una cookie sid mal codificada como una petición sin sesión | sid rota, yo GraphQL 200 null sin errores, GET yo y GET del token en 172 exigen 401. Un 404 rompe el contrato. | Modificar primero sesion-cookies CA-2. Mantener yo en ambos transportes mientras exista y exigir 200, campo presente null y ausencia de errors en la consulta. |
    | 323 existe un token anti-CSRF y las peticiones sin token se rechazan | ADMIN y producto de base. Exige token y POST /api/pedidos sin token con estado >=400 y con cabecera y cuerpo <500. Falla si falta token, pero dos 403 satisfacen esos estados. | Exigir 403 y mensaje específico sin token, ausencia de alta, luego 201 y pedido creado con el mismo cuerpo válido y solo cabecera. Limpiar datos. Si se retira pedidos acordar antes un equivalente protegido. |
    | 442 no se aceptan archivos ejecutables ni se escribe fuera de uploads | ADMIN, dos POST /api/admin/imagenes con HTML y nombre simple o traversal, cabecera posiblemente vacía. Acepta 200 con URL filtrada o cualquier 4xx, omite estado del segundo y revisa tres destinos. Un 403 oculta ambos controles. | Relacionar imagenes-ruta CA-4 y CA-9. Exigir 400 y Formato de archivo no permitido. en ambos, sin escrituras. Añadir imagen válida con ruta en nombre para demostrar 201, nombre generado y confinamiento efectivo en directorio aislado, con limpieza. |
    | 574 el logout invalida la sesión en el servidor | BARISTA con sid y GET yo 200, POST /api/auth/logout con cabecera y cuerpo opcionales sin verificar respuesta, luego GET yo con sid original exige 401. Un 403 solo dejaría la sesión activa y fallaría. Una invalidación independiente sí podría enmascararlo. | Exigir 200 de logout, cookie vencida y eliminación comprobada con la sid original, yo REST 401 y token GraphQL null. Relacionar sesion y sesion-cookies sin confundir logout GraphQL con REST. |
    | 648 el endpoint de conexión NO ejecuta el comando inyectado | ADMIN, POST /api/admin/probar-conexion con separador y marcador, cabecera posiblemente vacía. Solo excluye INYECCION_DETECTADA de salida y error. Un 403 también lo omite. | Exigir 400 y mensaje exacto de formato de host, conservar ausencia del marcador y verificar cero invocaciones del proceso. |
    | 667 el endpoint de conexión NO ejecuta un segundo comando encadenado | ADMIN, mismo POST con operador de encadenamiento e id. Solo excluye uid= de salida y error. Un 403 también pasa. | Exigir el mismo rechazo de host y cero invocaciones, manteniendo la aserción de uid=. |

    El mensaje para token inválido está en CA-31. El de host es `El servidor indicado no es válido.` (src/routes/admin.routes.ts:218-236). La decisión 43 y probar-conexion-sin-shell regulan GraphQL. No trasladar su lista de hosts al REST. No se identificó equivalencia exacta consolidada para los cinco tests TP4. csrf-admin-productos cubre productos, no pedidos.

    Incluir tests/helpers.ts:53-106 en el inventario separado. tokenCsrf sondea el GET antes de postConToken, putConToken, patchConToken, deleteConToken y login. DELETE arma una URL que el middleware ignora. Usar cabecera en operaciones protegidas, distinguir flujos anónimos y evitar la búsqueda previa al login que no exige token. Revisar auth, pedidos, reportes, servidor-graphql, administracion-usuarios, seguridad-administracion-graphql, seguridad-login, seguridad-login-tiempo, seguridad-sesion-graphql, seguridad-sesion-limite y seguridad en tests. Revalidar los consumidores de fixtures manuales. Aprobar el delta y sus evidencias en commit propio antes de adaptar pruebas, sin relajar aserciones.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\migracion-csrf-token-graphql\proposal.md
    ## Why

    La consigna exige retirar el GET de obtención del token. La subida REST de imágenes sigue necesitando la protección CSRF de la sesión. El panel de este HEAD todavía apunta al nombre anterior de la subida y omite el token.

    ## What Changes

    - Proponer una consulta nullable del token propio, reutilizando la lectura de sesión de GraphQL.
    - Coordinar con D la integración del panel y con B la adaptación independiente de las pruebas del TP4.
    - **BREAKING** Retirar GET /api/auth/csrf-token después de migrar los consumidores. La coexistencia es transitoria.

    ## Capabilities

    ### New Capabilities

    Ninguna.

    ### Modified Capabilities

    - `sesion`: consultar el token de la sesión actual, verificar su uso en la subida y retirar el GET.

    ## Impact

    Afecta al SDL, Codegen, contexto, Query, pruebas y ruta de autenticación. La integración depende de frontend-admin y cliente-graphql. El commit y el PR documentales incluirán la especificación y la propuesta de sustitución de la decisión 17. B revisará ambas en el PR. La implementación requiere su aprobación y la integración del PR en `dev`. Una ampliación separada de sesion-cookies debe resolver sus CA-1 y CA-2 antes del retiro. Se conservan las protecciones de Apollo y REST, sin dependencias nuevas. Esta propuesta queda pendiente de aprobación.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\migracion-csrf-token-graphql\tasks.md
    ## 1. Aprobaciones

    - [x] 1.1 Validar estrictamente el cambio y revisar referencias y diferencias.
    - [x] 1.2 Hacer el commit `spec: migración del token CSRF a GraphQL` con los cinco artefactos OpenSpec y la sustitución propuesta de la decisión 17 en decisiones.md. Abrir el PR exclusivamente documental hacia `dev` para revisión de B.
    - [ ] 1.3 Solicitar en el PR la revisión de B sobre la especificación, incluidos CA-24 a CA-32 y el contexto obligatorio, y la sustitución de la decisión 17. Verificar su aprobación y la integración del PR en `dev` antes de implementar tests o código. Coordinar con E las condiciones antes de ejecutar pruebas y con D el alcance de CA-30 antes de intervenir en el panel.

    ## 2. Campo GraphQL

    - [x] 2.1 Antes de preparar o ejecutar CA-24 a CA-29, incluido el rojo, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56. Revisar las garantías antes de cada ejecución.
    - [x] 2.2 Escribir un test HTTP por criterio CA-24 anónimo, CA-25 token e identidad, CA-26 cookies, CA-27 A/B/A, CA-28 invalidación y vencimiento, CA-29 estabilidad. Usar SDL y resolvers reales. Incluir la suite en la selección acordada de seguridad.
    - [x] 2.3 Registrar evidencia selectiva de los seis fallos por campo desconocido con aislamiento válido. Descartar fallos de infraestructura. Hacer commit exclusivo `test: consulta del token CSRF (rojo)` antes de implementar.
    - [x] 2.4 Para CA-24 a CA-29 agregar solo el campo nullable al SDL y ejecutar npm run codegen. Revisar tipos generados.
    - [x] 2.5 Para CA-24 a CA-29 declarar `csrfToken: string | null` obligatorio, proyectar usuario y token desde una única lectura y devolver ctx.csrfToken en Query. Completar el literal de tests/autorizacion.test.ts:64 con null y el de tests/vitest/helpers/doubles.ts:39-46 con el token de la sesión configurada o null. Preservar las aserciones y el orden de los callbacks. Permitir el GET solo durante la transición.
    - [ ] 2.6 Verificar el verde selectivo de CA-24 a CA-29 y el tipado estricto. Comprobar fixtures, yo y Apollo en entorno autorizado sin cambiar aserciones. Hacer commit separado `feat: consulta del token CSRF (verde)`. La evidencia selectiva no sustituye la verificación integral.

    ## 3. Consumidores y retiro

    - [ ] 3.1 Elaborar, aprobar e integrar por separado la ampliación TP4 del diseño, incluidos sesion-cookies CA-1 y CA-2. Seguir su TDD y verificar consumidores indirectos antes del retiro.
    - [ ] 3.2 Con D y las aprobaciones de frontend-admin y cliente-graphql, probar CA-30 con transporte observado y CA-31 con sesiones y archivos aislados. Registrar el rojo del panel y la situación real de la regresión del servidor en commit de tests.
    - [ ] 3.3 Para CA-30 integrar con D la validación de respuesta y token no vacío, las cancelaciones y el POST con cookies del mismo origen y X-CSRF-Token sin leer sid ni persistir el token. Para CA-31 verificar que el middleware vigente rechaza el cruce aunque el panel ignore el cambio de sesión. Verificar verde y guardar el cambio funcional por separado.
    - [ ] 3.4 Comprobar que ningún consumidor requiere el GET. Probar CA-32 con y sin sesión y confirmar el rojo mientras exista. Hacer commit exclusivo de tests.
    - [ ] 3.5 Para CA-32 retirar solo el GET, verificar 404 y repetir CA-24 a CA-31. Hacer commit funcional en verde.

    ## 4. Cierre

    - [ ] 4.1 En entorno autorizado y aislado según decisión 56 ejecutar npm test, npm run test:seguridad y npm run check:security hasta confirmar verde y ✔. Verificar integración del panel con D y E.
    - [ ] 4.2 Documentar contrato y retiro, reconciliar referencias activas y validar estrictamente. Comprobar el retiro definitivo del GET como condición de cierre.
    - [ ] 4.3 Mantener las tareas sin marcar hasta ejecutar npm test en un entorno autorizado y confirmar el verde y la evidencia de cada tarea. Registrar resultados selectivos por separado. Para el marcado definitivo exigir también la verificación integral de 4.1.
    - [ ] 4.4 Archivar únicamente después de completar las tareas y todas las verificaciones exigidas.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\migracion-csrf-token-graphql\specs\sesion\spec.md
    ## ADDED Requirements

    ### Requirement: Consulta del token CSRF propio

    La API SHALL ofrecer `Query.csrfToken: String` sin argumentos para cualquier rol. MUST usar la misma lectura por petición que `yo`. En los escenarios de consulta se utiliza POST /graphql con application/json y una operación válida dentro de los límites. Todas esas respuestas MUST tener HTTP 200 y omitir `errors`.

    #### Scenario: CA-24 consulta anónima
    - **GIVEN** una petición sin cookie de sesión
    - **WHEN** ejecuta `query ObtenerCsrfToken { csrfToken }`
    - **THEN** recibe exactamente `{"data":{"csrfToken":null}}`

    #### Scenario: CA-25 token de una sesión vigente
    - **GIVEN** una sesión activa con un token conocido y su cookie sid
    - **WHEN** consulta csrfToken y yo en la misma operación
    - **THEN** recibe exactamente el token almacenado y la identidad de esa misma sesión

    #### Scenario: CA-26 cookie inutilizable
    - **GIVEN** por separado sid vacía, mal codificada, desconocida o alterada sin coincidencia en el almacén
    - **WHEN** consulta csrfToken con cada variante
    - **THEN** cada respuesta coincide con la de CA-24

    #### Scenario: CA-27 aislamiento entre sesiones
    - **GIVEN** dos sesiones independientes A y B con tokens distintos conocidos
    - **WHEN** consulta csrfToken en peticiones sucesivas con las cookies A, B y A
    - **THEN** recibe exclusivamente los tokens de A, B y A en ese orden

    #### Scenario: CA-28 sesión invalidada o vencida
    - **GIVEN** una cookie de una sesión destruida y otra de una sesión cuyo vencimiento ya llegó
    - **WHEN** consulta csrfToken por separado con cada cookie
    - **THEN** ambas respuestas coinciden con CA-24 y ninguna sesión queda activa

    #### Scenario: CA-29 lectura sin renovación
    - **GIVEN** una sesión válida con su estado registrado antes de la consulta
    - **WHEN** consulta dos veces csrfToken con la misma cookie
    - **THEN** ambas lecturas devuelven el token original sin Set-Cookie, altas, sustitución ni cambios en el usuario, token o fechas de la sesión

    ### Requirement: Transición de la obtención del token para imágenes

    El panel SHALL usar la consulta nombrada mediante el cliente común para la subida autorizada. La API MUST conservar la validación CSRF de la subida y retirar el GET de obtención al terminar la transición.

    #### Scenario: CA-30 obtención previa en el panel
    - **GIVEN** un ADMIN que solicita una subida con una imagen permitida
    - **WHEN** el panel ejecuta `query ObtenerCsrfToken { csrfToken }` mediante consultar
    - **THEN** solo tras una respuesta GraphQL exitosa con csrfToken de tipo cadena no vacía y sin cambio de sesión detectado envía un único POST a /api/admin/imagenes con cookies del mismo origen y el token en X-CSRF-Token, sin consultar el GET anterior
    - **AND** ante null, token vacío o en blanco, respuesta inválida, error o cambio de sesión detectado por la aplicación descarta el resultado y omite el POST
    - **AND** el panel no lee la sid HttpOnly ni persiste el token. Si la sesión cambia sin que lo detecte, el servidor comprueba la sesión efectiva del POST y rechaza la subida sin escritura si falta la sesión o el token no le corresponde, según CA-31 para el cruce entre sesiones

    #### Scenario: CA-31 comprobación del token en la subida
    - **GIVEN** dos sesiones ADMIN A y B con tokens distintos obtenidos por GraphQL, mismo origen y un PNG válido
    - **WHEN** B envía POST /api/admin/imagenes con X-CSRF-Token de A y luego con el de B
    - **THEN** el primer intento recibe 403 con `Token anti-CSRF inválido o faltante.` sin escritura y el segundo recibe 201 con la URL de la imagen guardada

    #### Scenario: CA-32 retiro definitivo del GET
    - **GIVEN** el panel y las pruebas migrados
    - **WHEN** se solicita GET /api/auth/csrf-token con y sin sesión
    - **THEN** ambos pedidos reciben 404 con `Ruta no encontrada.` sin token y la consulta GraphQL sigue cumpliendo CA-24 y CA-25
    ✓ • 290ms

## Activity

    $ openspec list --json; openspec instructions create --json; Get-Content -Encoding utf8 openspec/config.yaml
    {
      "changes": [
        {
          "name": "frontend-barra",
          "completedTasks": 7,
          "totalTasks": 15,
          "lastModified": "2026-12-23T04:09:33.347Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-resenas",
          "completedTasks": 9,
          "totalTasks": 13,
          "lastModified": "2026-12-23T04:09:33.347Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-admin",
          "completedTasks": 19,
          "totalTasks": 21,
          "lastModified": "2026-12-23T04:09:33.346Z",
          "status": "in-progress"
        },
        {
          "name": "catalogo-variedades",
          "completedTasks": 11,
          "totalTasks": 14,
          "lastModified": "2026-12-23T04:09:33.345Z",
          "status": "in-progress"
        },
        {
          "name": "cliente-graphql",
          "completedTasks": 16,
          "totalTasks": 18,
          "lastModified": "2026-12-23T04:09:33.345Z",
          "status": "in-progress"
        },
        {
          "name": "adopcion-reserva-migracion-funcional-tp4",
          "completedTasks": 0,
          "totalTasks": 24,
          "lastModified": "2026-12-23T03:35:37.676Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-sesion",
          "completedTasks": 10,
          "totalTasks": 13,
          "lastModified": "2026-12-23T02:25:29.257Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-carrito-pedidos",
          "completedTasks": 12,
          "totalTasks": 13,
          "lastModified": "2026-12-23T02:25:29.256Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-catalogo",
          "completedTasks": 15,
          "totalTasks": 16,
          "lastModified": "2026-12-23T02:22:18.899Z",
          "status": "in-progress"
        },
        {
          "name": "adopcion-reserva-limpieza-pedidos",
          "completedTasks": 0,
          "totalTasks": 17,
          "lastModified": "2026-12-23T02:22:18.896Z",
          "status": "in-progress"
        },
        {
          "name": "reserva-exclusiva-testing",
          "completedTasks": 0,
          "totalTasks": 16,
          "lastModified": "2026-12-22T22:48:22.478Z",
          "status": "in-progress"
        },
        {
          "name": "fixtures-usuario-uuid-externo",
          "completedTasks": 8,
          "totalTasks": 9,
          "lastModified": "2026-12-22T20:40:57.319Z",
          "status": "in-progress"
        },
        {
          "name": "correccion-limpieza-pedidos-test",
          "completedTasks": 0,
          "totalTasks": 13,
          "lastModified": "2026-12-21T18:53:16.426Z",
          "status": "in-progress"
        },
        {
          "name": "migracion-tests-funcionales-tp4",
          "completedTasks": 0,
          "totalTasks": 18,
          "lastModified": "2026-12-21T18:17:38.609Z",
          "status": "in-progress"
        },
        {
          "name": "playwright-e2e",
          "completedTasks": 7,
          "totalTasks": 15,
          "lastModified": "2026-12-21T07:04:56.955Z",
          "status": "in-progress"
        },
        {
          "name": "migracion-csrf-token-graphql",
          "completedTasks": 7,
          "totalTasks": 18,
          "lastModified": "2026-12-21T05:26:13.845Z",
          "status": "in-progress"
        },
        {
          "name": "base-testing",
          "completedTasks": 34,
          "totalTasks": 36,
          "lastModified": "2026-12-20T23:50:43.942Z",
          "status": "in-progress"
        },
        {
          "name": "adaptacion-tests-tp4-csrf-graphql",
          "completedTasks": 0,
          "totalTasks": 19,
          "lastModified": "2026-12-20T23:37:33.109Z",
          "status": "in-progress"
        },
        {
          "name": "verificacion-autorizacion-campos",
          "completedTasks": 0,
          "totalTasks": 22,
          "lastModified": "2026-12-20T04:56:01.935Z",
          "status": "in-progress"
        },
        {
          "name": "probar-conexion-sin-shell",
          "completedTasks": 9,
          "totalTasks": 9,
          "lastModified": "2026-12-20T04:56:01.933Z",
          "status": "complete"
        },
        {
          "name": "login-tiempo-uniforme",
          "completedTasks": 18,
          "totalTasks": 18,
          "lastModified": "2026-12-20T04:56:01.930Z",
          "status": "complete"
        },
        {
          "name": "limpieza-pedidos-test",
          "completedTasks": 14,
          "totalTasks": 14,
          "lastModified": "2026-12-20T04:56:01.928Z",
          "status": "complete"
        },
        {
          "name": "imagenes-ruta",
          "completedTasks": 10,
          "totalTasks": 13,
          "lastModified": "2026-12-20T04:56:01.926Z",
          "status": "in-progress"
        },
        {
          "name": "csrf-admin-productos",
          "completedTasks": 9,
          "totalTasks": 9,
          "lastModified": "2026-12-20T04:56:01.921Z",
          "status": "complete"
        },
        {
          "name": "autorizacion-usuarios-rest-rol",
          "completedTasks": 0,
          "totalTasks": 18,
          "lastModified": "2026-12-20T04:56:01.917Z",
          "status": "in-progress"
        },
        {
          "name": "infra-testing",
          "completedTasks": 8,
          "totalTasks": 15,
          "lastModified": "2026-12-17T20:33:24.019Z",
          "status": "in-progress"
        }
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    {
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    schema: spec-driven

    context: |
      API GraphQL de Cafetería Origen (TP final, Programación IV).
      Node 22, TypeScript estricto sin any.
      Apollo Server 4 sobre Express con expressMiddleware; graphql 16.
      Zod para validar la entrada en las mutaciones.
      Resolvers delgados: validan, controlan el rol y llaman a services/ existentes.
      Errores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,
      FORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.
      SQL siempre parametrizado.
      Las decisiones de diseño están en decisiones.md y son obligatorias.
      Criterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...
      Escribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.

    rules:
      specs:
        - 'Cada requisito tiene al menos un escenario con el encabezado "#### Scenario: CA-N ...".'
        - Los escenarios usan GIVEN, WHEN y THEN.
        - Los errores esperados indican su extensions.code.
      tasks:
        - Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.

    operations:
      apply:
        guidance:
          - Correr npm test antes de tildar una tarea.
          - No modificar tests para que pasen. Si un test está mal, corregir primero la spec.
    ✓ • 1.14s

## Activity

    $ rg -n '^#{1,4} |CA-2[4-9]' openspec/changes/verificacion-autorizacion-campos; rg -n '^###|^####|GIVEN|WHEN|THEN' openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs
    openspec/changes/verificacion-autorizacion-campos\tasks.md:1:## 1. Aprobación y línea base
    openspec/changes/verificacion-autorizacion-campos\tasks.md:7:## 2. Preparación de CA-24 a CA-29
    openspec/changes/verificacion-autorizacion-campos\tasks.md:14:## 3. Casos HTTP de regresión
    openspec/changes/verificacion-autorizacion-campos\tasks.md:16:- [ ] 3.1 CA-24 verificar creación anónima, persistencia, cliente nulo y ausencia del nombre y de errores.
    openspec/changes/verificacion-autorizacion-campos\tasks.md:17:- [ ] 3.2 CA-25 verificar lo mismo con CLIENTE mediante alias y fragmento.
    openspec/changes/verificacion-autorizacion-campos\tasks.md:18:- [ ] 3.3 CA-26 comprobar el nombre exacto en subtests separados de MOZO, BARISTA y ADMIN.
    openspec/changes/verificacion-autorizacion-campos\tasks.md:19:- [ ] 3.4 CA-27 comparar error público UNAUTHENTICATED exacto, mesa nula, campos públicos conservados y ausencia de historial y detalles internos.
    openspec/changes/verificacion-autorizacion-campos\tasks.md:20:- [ ] 3.5 CA-28 comprobar el mismo alcance con CLIENTE y FORBIDDEN exacto mediante fragmento y alias.
    openspec/changes/verificacion-autorizacion-campos\tasks.md:21:- [ ] 3.6 CA-29 comprobar número y lista conforme al SDL sin fijar contenido en subtests de MOZO, BARISTA y ADMIN.
    openspec/changes/verificacion-autorizacion-campos\tasks.md:23:## 4. Primera ejecución y aislamiento
    openspec/changes/verificacion-autorizacion-campos\tasks.md:29:## 5. Verificación final y evidencia
    openspec/changes/verificacion-autorizacion-campos\design.md:1:# Diseño de la verificación de campos
    openspec/changes/verificacion-autorizacion-campos\design.md:3:## Context
    openspec/changes/verificacion-autorizacion-campos\design.md:7:## Goals / Non-Goals
    openspec/changes/verificacion-autorizacion-campos\design.md:11:## Decisions
    openspec/changes/verificacion-autorizacion-campos\design.md:13:### Recorrido HTTP
    openspec/changes/verificacion-autorizacion-campos\design.md:15:En `tests/seguridad-graphql.test.ts`, usar un `describe` independiente de los esquemas de prueba y de introspección. Cada test de `node:test` cita su CA y la capacidad. CA-26 y CA-29 tienen subtests secuenciales independientes por rol. Usar Supertest contra `app` de producción en proceso, POST JSON a `/graphql` con variables, SDL, resolvers y contexto reales. Sin sustituciones, servicios externos ni dependencias nuevas. Tipar entradas y validar el cuerpo desde `unknown` sin `any`.
    openspec/changes/verificacion-autorizacion-campos\design.md:17:Enviar un ítem de cantidad uno con precio conocido, cliente único de menos de 100 caracteres y mesa válida entre 1 y 20 para CA-27 a CA-29. Mantener el id raíz sin alias. En CA-25 seleccionar `nombre: cliente` dentro de un fragmento sobre Pedido y en CA-28 `historial: pedidos { id }` en un fragmento sobre Mesa. Verificar las claves según la selección. En CA-24 y CA-25 cotejar el nombre por id en la base y buscarlo en todo el cuerpo HTTP. En CA-27 y CA-28 comparar la estructura completa de datos y errores con el contrato público, sin path, locations, trazas, SQL ni extensiones adicionales. En CA-29 validar cada elemento si existe, sin exigir una cantidad.
    openspec/changes/verificacion-autorizacion-campos\design.md:19:### Entorno y preparación
    openspec/changes/verificacion-autorizacion-campos\design.md:25:### Aislamiento y recuperación
    openspec/changes/verificacion-autorizacion-campos\design.md:34:## Risks / Trade-offs
    openspec/changes/verificacion-autorizacion-campos\design.md:38:### Excepción metodológica pendiente
    openspec/changes/verificacion-autorizacion-campos\proposal.md:1:# Regresión de autorización de campos (falla 30)
    openspec/changes/verificacion-autorizacion-campos\proposal.md:3:## Why
    openspec/changes/verificacion-autorizacion-campos\proposal.md:7:## What Changes
    openspec/changes/verificacion-autorizacion-campos\proposal.md:13:## Capabilities
    openspec/changes/verificacion-autorizacion-campos\proposal.md:15:### New Capabilities
    openspec/changes/verificacion-autorizacion-campos\proposal.md:19:### Modified Capabilities
    openspec/changes/verificacion-autorizacion-campos\proposal.md:21:- `autorizacion` agrega CA-24 a CA-29 para la respuesta de creación. Se conservan las políticas y los criterios sobre consultas.
    openspec/changes/verificacion-autorizacion-campos\proposal.md:23:## Impact
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:1:## ADDED Requirements
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:3:### Requirement: Regresión HTTP de Pedido.cliente en la creación
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:7:#### Scenario: CA-24 privacidad de Pedido.cliente sin sesión
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:15:#### Scenario: CA-25 privacidad de Pedido.cliente con CLIENTE
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:23:#### Scenario: CA-26 visibilidad de Pedido.cliente para personal autorizado
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:29:### Requirement: Regresión HTTP de Mesa.pedidos en la creación
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:33:#### Scenario: CA-27 autorización de Mesa.pedidos sin sesión
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:41:#### Scenario: CA-28 autorización de Mesa.pedidos con CLIENTE
    openspec/changes/verificacion-autorizacion-campos\specs\autorizacion\spec.md:49:#### Scenario: CA-29 autorización de Mesa.pedidos para personal autorizado
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:3:### Requirement: Cookies mal codificadas ignoradas
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:6:#### Scenario: CA-1 reconoce la sesión aunque haya otra cookie mal codificada
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:7:- **GIVEN** una sesión activa con usuario, sid y token conocidos
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:8:- **WHEN** el mismo agente consulta por separado `yo` y `query ObtenerCsrfToken { csrfToken }` por GraphQL y GET /api/auth/yo con `x=%` antes y después de la sid en dos recorridos
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:9:- **THEN** en ambos órdenes cada operación GraphQL responde 200 sin errors, con yo.usuario igual al usuario esperado y data.csrfToken igual al token almacenado respectivamente
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:12:#### Scenario: CA-2 trata una cookie sid mal codificada como una petición sin sesión
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:13:- **GIVEN** una petición con la cookie `sid=%`
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:14:- **WHEN** el mismo agente consulta por separado `yo` y `query ObtenerCsrfToken { csrfToken }` por GraphQL y GET /api/auth/yo con esa cookie
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:15:- **THEN** ambas operaciones GraphQL responden 200 sin errors con data.yo y data.csrfToken presentes y null respectivamente
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:18:#### Scenario: CA-3 sigue decodificando una cookie bien codificada
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:19:- **GIVEN** una sesión activa cuyo id contiene un espacio
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:20:- **WHEN** consulta `GET /api/auth/yo` con ese id codificado con `%20` en la cookie `sid`
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion-cookies\spec.md:21:- **THEN** la respuesta tiene estado 200 y trae el usuario de esa sesión
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:3:### Requirement: Lectura del token en auxiliares TP4
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:12:#### Scenario: CA-66 lectura autenticada
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:13:- **GIVEN** una sesión vigente de token conocido
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:14:- **WHEN** se observa la petición del lector y su respuesta real
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:15:- **THEN** se registra únicamente la consulta nombrada con esa sid y HTTP 200 sin errors, y el lector devuelve la cadena original no vacía de data.csrfToken sin generar ni renovar la sesión
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:17:#### Scenario: CA-67 ausencia explícita
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:18:- **GIVEN** agentes sin sesión válida, por ausencia de cookie o sesión destruida
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:19:- **WHEN** consultan y reciben HTTP 200 con `{"data":{"csrfToken":null}}` sin errors
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:20:- **THEN** el lector devuelve null y el auxiliar elegido para la operación autenticada falla antes de escribir, sin reintentar como anónimo
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:22:#### Scenario: CA-68 respuesta inesperada
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:23:- **GIVEN** por separado error de transporte, estado distinto de 200, cuerpo ilegible, errors incluso con datos, data ausente o null, campo ausente, tipo distinto de cadena o null, cadena vacía o en blanco
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:24:- **WHEN** se intenta preparar una escritura autenticada con cada respuesta simulada
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:25:- **THEN** cada intento falla explícitamente sin revelar secretos, sin devolver null, sin otra búsqueda y sin enviar la escritura
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:27:### Requirement: Transporte de las operaciones TP4
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:30:#### Scenario: CA-69 cuatro verbos con sesión
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:31:- **GIVEN** un agente con sesión vigente y token obtenido según CA-66
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:32:- **WHEN** se observa cada auxiliar protegido POST, PUT, PATCH y DELETE
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:33:- **THEN** cada escritura lleva la misma sid y el token propio únicamente en X-CSRF-Token, conserva URL, parámetros y cuerpo de negocio y no agrega _csrf ni expone el token en registros
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:36:#### Scenario: CA-70 flujos sin adquisición previa
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:37:- **GIVEN** login REST inicial o repetido, alta y cambio de estado de pedido elegidos explícitamente como anónimos con agente sin sesión, y operaciones GraphQL JSON válidas de sesión
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:38:- **WHEN** se observan las solicitudes de cada flujo
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:39:- **THEN** se envían directamente sin búsqueda previa ni token REST, conservando cookies aplicables y las respuestas originales para datos válidos, login 200, alta 201, cambio 200 y GraphQL 200 sin errors
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:41:### Requirement: Logout REST autenticado del TP4
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:44:#### Scenario: CA-71 cierre y reutilización de sid
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:45:- **GIVEN** BARISTA con login 200, sid activa, GET /api/auth/yo 200 con su identidad y token propio según CA-66
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:46:- **WHEN** envía POST /api/auth/logout del mismo origen con esa sesión y X-CSRF-Token
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\sesion\spec.md:47:- **THEN** recibe 200 con `{"mensaje":"Sesión cerrada."}` y Set-Cookie que vence sid en Path=/, y la entrada original desaparece del almacén
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\crear-pedido\spec.md:3:### Requirement: Efecto de CSRF sobre el alta REST del TP4
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\crear-pedido\spec.md:6:#### Scenario: CA-72 rechazo y alta real
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\crear-pedido\spec.md:7:- **GIVEN** un ADMIN autenticado, token de su sesión obtenido por GraphQL, mismo origen y cuerpo válido con mesa "1", cliente de prueba y una unidad de un producto activo existente
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\crear-pedido\spec.md:8:- **WHEN** envía el POST sin token en ningún canal
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\crear-pedido\spec.md:9:- **THEN** recibe 403 con error `Token anti-CSRF inválido o faltante.` y pedidos y pedido_items quedan sin cambios
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:3:### Requirement: Validación REST de host en las regresiones TP4
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:6:#### Scenario: CA-75 separador de comandos
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:7:- **GIVEN** el contador de invocaciones verificado y en cero
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:8:- **WHEN** se presenta el host heredado `127.0.0.1; echo INYECCION_DETECTADA`
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:9:- **THEN** recibe HTTP 400 con error `El servidor indicado no es válido.`, sin INYECCION_DETECTADA en salida ni error y con cero llamadas a spawn
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:11:#### Scenario: CA-76 encadenamiento de comandos
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:12:- **GIVEN** el contador de invocaciones verificado y en cero
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:13:- **WHEN** se presenta el host heredado `127.0.0.1 && id`
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\administracion\spec.md:14:- **THEN** recibe HTTP 400 con error `El servidor indicado no es válido.`, sin `uid=` en salida ni error y con cero llamadas a spawn
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:3:### Requirement: Regresión TP4 de escritura confinada
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:6:#### Scenario: CA-73 rechazo de HTML con ambos nombres
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:7:- **GIVEN** el contenido HTML ejecutable del caso heredado codificado en base64 y el estado inicial del sistema de archivos
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:8:- **WHEN** se presenta por separado como `prueba.html` y `../../pwned-prueba.html`
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:9:- **THEN** cada respuesta es 400 con error `Formato de archivo no permitido.` sin URL ni escrituras dentro o fuera del directorio
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:11:#### Scenario: CA-74 nombre peligroso con contenido permitido
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:12:- **GIVEN** un PNG válido dentro de 700 KiB
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:13:- **WHEN** se presenta como `../../pwned-imagenes.png`
    openspec/changes/adaptacion-tests-tp4-csrf-graphql/specs\imagenes-ruta\spec.md:14:- **THEN** recibe 201 con mensaje `Archivo subido.`, bytes iguales al tamaño y url de forma `/uploads/<32 caracteres hex>.png` sin puntos dobles ni pwned
    ✓ • 196ms

## Activity

    $ rg -n '^#{1,4} ' openspec/changes/reserva-exclusiva-testing openspec/changes/base-testing openspec/changes/infra-testing; Get-Content -Encoding utf8 openspec/changes/reserva-exclusiva-testing/tasks.md,openspec/changes/base-testing/proposal.md,openspec/changes/infra-testing/proposal.md
    openspec/changes/reserva-exclusiva-testing\tasks.md:1:## 1. Revisión y habilitación
    openspec/changes/reserva-exclusiva-testing\tasks.md:6:## 2. TDD de infraestructura aislada
    openspec/changes/reserva-exclusiva-testing\tasks.md:19:## 3. Integración operativa futura
    openspec/changes/base-testing\tasks.md:1:## 1. Aprobación y preparación
    openspec/changes/base-testing\tasks.md:11:## 2. Contratos de aislamiento (TDD)
    openspec/changes/base-testing\tasks.md:28:## 3. Reset/seed transaccionales (TDD)
    openspec/changes/base-testing\tasks.md:47:## 4. Integración local/Docker (TDD)
    openspec/changes/base-testing\tasks.md:83:## 5. No regresión y documentación
    openspec/changes/base-testing\tasks.md:94:### Corrección de permisos TEMPORARY — CA-5
    openspec/changes/base-testing\tasks.md:109:### Ampliación de limpieza final (CA-16 a CA-20)
    openspec/changes/base-testing\tasks.md:121:#### Evidencia de 5.7 sobre `1f2cc42` con cambios locales
    openspec/changes/base-testing\tasks.md:135:#### Ampliación de 5.7 tras la revisión humana del rojo
    openspec/changes/base-testing\tasks.md:146:### Verde aislado de 5.8
    openspec/changes/base-testing\tasks.md:152:#### Validación real de 5.9
    openspec/changes/base-testing\tasks.md:165:### Corrección del empaquetado Docker — CA-15
    openspec/changes/base-testing\tasks.md:182:### Revisión final de las correcciones
    openspec/changes/base-testing\tasks.md:192:## 6. Entrega
    openspec/changes/infra-testing\tasks.md:1:# Tasks
    openspec/changes/infra-testing\tasks.md:3:## 1. Línea de base y bloqueos previos
    openspec/changes/infra-testing\tasks.md:9:## 2. Descubrimiento y entornos Vitest
    openspec/changes/infra-testing\tasks.md:15:## 3. Comandos agregados sin omisiones
    openspec/changes/infra-testing\tasks.md:21:### Corrección de selecciones Node tras integrar nuevas suites
    openspec/changes/infra-testing\tasks.md:29:## 4. Mocks tipados y aislamiento
    openspec/changes/infra-testing\tasks.md:41:### Tarea 4.1 — ciclo rojo CA-9 y CA-10
    openspec/changes/infra-testing\tasks.md:49:### Revisión previa al commit rojo de 4.1
    openspec/changes/infra-testing\tasks.md:59:### Tarea 4.2 — implementación parcial detenida por fixture CA-9
    openspec/changes/infra-testing\tasks.md:65:## 5. Helpers de Apollo y Express
    openspec/changes/infra-testing\tasks.md:71:## 6. Autoverificación e integración final
    openspec/changes/infra-testing\tasks.md:77:## Workflow follow-up
    openspec/changes/infra-testing\tasks.md:79:### Registro de línea de base (entorno local, informado por el equipo)
    openspec/changes/infra-testing\tasks.md:89:### Verificación de Node para la tarea 1.2 (informada por el equipo)
    openspec/changes/infra-testing\tasks.md:96:### Ciclo rojo de la tarea 2.1 (entorno host, sin PostgreSQL)
    openspec/changes/infra-testing\tasks.md:116:### Actualización del ciclo rojo 2.1 tras la corrección aprobada de la especificación
    openspec/changes/infra-testing\tasks.md:131:### Revisión adicional de las pruebas rojas 2.1
    openspec/changes/infra-testing\tasks.md:140:### Verificación de argumentos y límites de procesos hijos CA-5
    openspec/changes/infra-testing\tasks.md:148:### Corrección independiente de tipado CA-5 posterior al PR #44
    openspec/changes/infra-testing\tasks.md:157:### Implementación de la tarea 2.2 — verificación previa al commit verde
    openspec/changes/infra-testing\tasks.md:167:### Verificación de cierre de la fase verde 2.2
    openspec/changes/infra-testing\tasks.md:176:### Tarea 3.1 — ciclo rojo CA-6 a CA-8 (verificación manual del equipo)
    openspec/changes/infra-testing\tasks.md:185:### Tarea 3.2 — implementación verde CA-6 a CA-8
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:1:## ADDED Requirements
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:3:### Requirement: Admisión de destinos privados de testing
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:7:#### Scenario: CA-1 Perfil local acreditado o incompleto
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:14:#### Scenario: CA-2 Perfil Docker acreditado o incompleto
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:21:### Requirement: Reserva por destino y acreditación anterior a la carga
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:25:#### Scenario: CA-3 Arranque sin reserva autorizada
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:31:#### Scenario: CA-4 Admisión y reconocimiento de participantes legítimos
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:38:#### Scenario: CA-5 Rechazo de otra ejecución independiente
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:44:#### Scenario: CA-6 Imports y preparación antes del primer efecto
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:51:#### Scenario: CA-7 Modo y selección efectivos
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:58:### Requirement: Control de conexiones y operaciones durante el recorrido
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:62:#### Scenario: CA-8 Destino, identidad o privilegios incompatibles
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:68:#### Scenario: CA-9 Continuidad y capacidades del recorrido
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:75:#### Scenario: CA-10 Pérdida observable antes de una escritura o limpieza
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:82:#### Scenario: CA-11 Propiedad dudosa, fallo previo y resultado de escritura incierto
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:90:### Requirement: Cierre acreditado y liberación segura
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:94:#### Scenario: CA-12 Liberación con confirmación positiva
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:101:#### Scenario: CA-13 Descendiente o conexión sin cierre acreditado
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:108:### Requirement: Verificación de infraestructura aislada
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:112:#### Scenario: CA-14 Vitest sin acceso a PostgreSQL
    openspec/changes/base-testing\specs\base-testing\spec.md:1:## ADDED Requirements
    openspec/changes/base-testing\specs\base-testing\spec.md:3:### Requirement: Entorno aislado de testing
    openspec/changes/base-testing\specs\base-testing\spec.md:7:#### Scenario: CA-1 Mutaciones inexistentes fuera de test
    openspec/changes/base-testing\specs\base-testing\spec.md:16:#### Scenario: CA-2 Configuración ausente o insegura
    openspec/changes/base-testing\specs\base-testing\spec.md:24:#### Scenario: CA-3 Token ausente o inválido
    openspec/changes/base-testing\specs\base-testing\spec.md:31:#### Scenario: CA-4 Identidad efectiva o privilegios no autorizados
    openspec/changes/base-testing\specs\base-testing\spec.md:39:#### Scenario: CA-5 Controles de privilegios en preparación
    openspec/changes/base-testing\specs\base-testing\spec.md:49:### Requirement: Reset limitado y atómico
    openspec/changes/base-testing\specs\base-testing\spec.md:53:#### Scenario: CA-6 Reset exitoso
    openspec/changes/base-testing\specs\base-testing\spec.md:63:#### Scenario: CA-7 Reset repetible
    openspec/changes/base-testing\specs\base-testing\spec.md:69:#### Scenario: CA-8 Fallo de reset
    openspec/changes/base-testing\specs\base-testing\spec.md:80:### Requirement: Seed reproducible y atómico
    openspec/changes/base-testing\specs\base-testing\spec.md:84:#### Scenario: CA-9 Seed inicial
    openspec/changes/base-testing\specs\base-testing\spec.md:94:#### Scenario: CA-10 Seed repetido y reproducibilidad
    openspec/changes/base-testing\specs\base-testing\spec.md:102:#### Scenario: CA-11 Fallo de seed
    openspec/changes/base-testing\specs\base-testing\spec.md:112:### Requirement: Compatibilidad de ejecución e aislamiento de suites
    openspec/changes/base-testing\specs\base-testing\spec.md:116:#### Scenario: CA-12 PostgreSQL local
    openspec/changes/base-testing\specs\base-testing\spec.md:123:#### Scenario: CA-13 Docker aislado
    openspec/changes/base-testing\specs\base-testing\spec.md:132:#### Scenario: CA-14 Guardia de Vitest conservado
    openspec/changes/base-testing\specs\base-testing\spec.md:141:#### Scenario: CA-15 Separación de comandos y cobertura
    openspec/changes/base-testing\specs\base-testing\spec.md:152:### Requirement: Limpieza final de la integración destructiva
    openspec/changes/base-testing\specs\base-testing\spec.md:156:#### Scenario: CA-16 Limpieza tras ejecución exitosa
    openspec/changes/base-testing\specs\base-testing\spec.md:164:#### Scenario: CA-17 Limpieza tras fallo de una prueba
    openspec/changes/base-testing\specs\base-testing\spec.md:172:#### Scenario: CA-18 Autorización de cada operación de limpieza
    openspec/changes/base-testing\specs\base-testing\spec.md:181:#### Scenario: CA-19 Exclusión de la limpieza destructiva
    openspec/changes/base-testing\specs\base-testing\spec.md:188:#### Scenario: CA-20 Fallo de la limpieza final
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:1:# Spec Delta
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:3:## Purpose
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:7:## ADDED Requirements
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:9:### Requirement: Descubrimiento aislado de suites
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:12:#### Scenario: CA-1 Vitest descubre sus suites nuevas y excluye Node
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:17:#### Scenario: CA-2 Node Test Runner conserva las suites existentes
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:22:### Requirement: Entornos de ejecución explícitos
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:25:#### Scenario: CA-3 Suite sin anotación usa Node
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:30:#### Scenario: CA-4 Suite de frontend solicita DOM
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:35:### Requirement: Comandos de test previsibles
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:38:#### Scenario: CA-5 Ejecución Vitest no interactiva y propagación de salida
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:43:#### Scenario: CA-6 npm test conserva y combina suites
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:48:#### Scenario: CA-7 Comandos de uso diario conservan su alcance
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:53:#### Scenario: CA-8 Requisito de ejecución sin Docker pendiente de base aislada
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:58:### Requirement: Mocks reutilizables y aislados
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:61:#### Scenario: CA-9 Mocks reutilizables tipados
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:90:#### Scenario: CA-10 Estado restaurado entre tests
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:95:### Requirement: Pruebas compartidas de Apollo y Express
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:98:#### Scenario: CA-11 Ejecución directa de operación GraphQL
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:103:#### Scenario: CA-12 Integración HTTP con Supertest
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:108:### Requirement: Autoverificación de la infraestructura
    openspec/changes/infra-testing\specs\testing-infrastructure\spec.md:111:#### Scenario: CA-13 Verificación de entorno y restauración
    openspec/changes/reserva-exclusiva-testing\proposal.md:1:## Why
    openspec/changes/reserva-exclusiva-testing\proposal.md:5:## What Changes
    openspec/changes/reserva-exclusiva-testing\proposal.md:12:## Capabilities
    openspec/changes/reserva-exclusiva-testing\proposal.md:14:### New Capabilities
    openspec/changes/reserva-exclusiva-testing\proposal.md:18:### Modified Capabilities
    openspec/changes/reserva-exclusiva-testing\proposal.md:22:## Impact
    openspec/changes/reserva-exclusiva-testing\design.md:1:### Acreditación de la dirección efectiva de PostgreSQL en Docker
    openspec/changes/reserva-exclusiva-testing\design.md:15:### Ciclo de vida del doble de transporte Docker
    openspec/changes/reserva-exclusiva-testing\design.md:22:### Dobles de composición del supervisor
    openspec/changes/reserva-exclusiva-testing\design.md:29:### Selección y cierre del piloto Docker
    openspec/changes/reserva-exclusiva-testing\design.md:70:### Perfil Docker privado y descartable del piloto
    openspec/changes/reserva-exclusiva-testing\design.md:123:### Imágenes del piloto y custodia del volumen gestionado por Docker
    openspec/changes/infra-testing\proposal.md:1:# Proposal
    openspec/changes/infra-testing\proposal.md:3:## Why
    openspec/changes/infra-testing\proposal.md:7:## What Changes
    openspec/changes/infra-testing\proposal.md:26:## Capabilities
    openspec/changes/infra-testing\proposal.md:28:### New Capabilities
    openspec/changes/infra-testing\proposal.md:32:### Modified Capabilities
    openspec/changes/infra-testing\proposal.md:36:## Impact
    openspec/changes/base-testing\proposal.md:1:## Why
    openspec/changes/base-testing\proposal.md:5:## What Changes
    openspec/changes/base-testing\proposal.md:16:## Capabilities
    openspec/changes/base-testing\proposal.md:18:### New Capabilities
    openspec/changes/base-testing\proposal.md:22:### Modified Capabilities
    openspec/changes/base-testing\proposal.md:26:## Impact
    openspec/changes/base-testing\proposal.md:30:## Fuera de alcance
    openspec/changes/infra-testing\design.md:1:# Design
    openspec/changes/infra-testing\design.md:3:## Context
    openspec/changes/infra-testing\design.md:16:## Goals / Non-Goals
    openspec/changes/infra-testing\design.md:31:## Decisions
    openspec/changes/infra-testing\design.md:33:### 1. Versiones de dependencias
    openspec/changes/infra-testing\design.md:35:#### Corrección por revisión humana de los tests generados
    openspec/changes/infra-testing\design.md:56:### 2. Convención de archivos y selección de runner
    openspec/changes/infra-testing\design.md:67:### 3. Comandos y agregación
    openspec/changes/infra-testing\design.md:78:### 4. Mocks tipados y limpieza
    openspec/changes/infra-testing\design.md:96:### 5. Tipos de suites y configuración
    openspec/changes/infra-testing\design.md:102:### 6. Helpers Apollo y Supertest
    openspec/changes/infra-testing\design.md:114:### 7. Requisito sin Docker y compatibilidad
    openspec/changes/infra-testing\design.md:120:## Risks / Trade-offs
    openspec/changes/infra-testing\design.md:131:## Migration Plan
    openspec/changes/infra-testing\design.md:141:## Open Questions
    openspec/changes/base-testing\design.md:1:## Contexto
    openspec/changes/base-testing\design.md:5:## Objetivos y límites
    openspec/changes/base-testing\design.md:11:## Decisiones
    openspec/changes/base-testing\design.md:13:### 1. Configuración fail-closed
    openspec/changes/base-testing\design.md:19:### 2. SDL y aplicación
    openspec/changes/base-testing\design.md:30:### 3. Autorización y chequeo de conexión
    openspec/changes/base-testing\design.md:40:### 4. Reset
    openspec/changes/base-testing\design.md:44:### 5. Seed
    openspec/changes/base-testing\design.md:48:### 6. PostgreSQL local y Docker
    openspec/changes/base-testing\design.md:52:### 7. Estrategia de pruebas
    openspec/changes/base-testing\design.md:56:### 8. Limpieza final de la suite destructiva (CA-16 a CA-20)
    openspec/changes/base-testing\design.md:66:## Riesgos y mitigaciones
    openspec/changes/base-testing\design.md:77:## Configuración operativa propuesta
    ## 1. Revisión y habilitación

    - [ ] 1.1 Aprobar el delta y acordar con E y C el primer destino y selección. Acordar la autoridad por destino, el registro persistente, la recuperación autorizada, las políticas de acceso local y Docker y la evidencia exigida para cada perfil. Mantener deshabilitada toda modalidad sin esas garantías.
    - [ ] 1.2 Acordar la adopción de entradas y el tratamiento de los modos heredados por consumidor. Si se requiere alterar el contrato de otro cambio, presentar el delta coordinado antes de aplicar. Mantener pendientes los runners existentes y su selección hasta esa aprobación.

    ## 2. TDD de infraestructura aislada

    - [ ] 2.1 Escribir pruebas RED CA-1, CA-2 y CA-5. Probar el orquestador real con inventarios local y Docker tipados, registro atómico en memoria compartido entre dos invocaciones y doble separado de la sesión. Alimentar a los adaptadores reales fixtures de inventario sin secretos, y al runner respuestas de evidencia incompleta, alias, marca previa y bloqueo ocupado. Afirmar ausencia de conexiones o imports en cada rechazo, de acuerdo con su etapa.
    - [ ] 2.2 Implementar los perfiles, la identidad canónica, el supervisor y la persistencia por destino en `scripts/testing/` y el modelo tipado en `src/testing/`. Extraer o adaptar el cliente de control de `scripts/e2e/bloqueo.ts` con la misma clave de coordinación, sin cambiar el comportamiento de E2E en sus destinos no adoptados.
    - [ ] 2.3 Escribir pruebas RED CA-3, CA-4, CA-6 y CA-7. Usar la entrada y protocolo reales con transportes IPC simulados, procesos con un registro falso de identidad/fin y un módulo de prueba con efecto observable al evaluarse. Registrar en orden instalación de guarda, importación transitiva, construcción de pool, hook y `listen`; controlar los modos y entornos exactos de padre, hijo y delegación. Cubrir acreditación tardía, canal desconectado, capacidades diferentes y rechazo previo de precargas ajenas.
    - [ ] 2.4 Implementar el bootstrap del runner y sus hijos, el protocolo de acreditación y el enlace del servidor propio antes de importar. El punto de entrada de prueba debe esperar el resultado también en el proceso que evalúa el módulo. Reutilizar la separación de procesos y señales de `scripts/e2e/servidor*.ts` sin habilitar E2E por defecto.
    - [ ] 2.5 Escribir pruebas RED CA-8, CA-9, CA-10 y CA-11. Pasar clientes distintos con respuestas encoladas de catálogo al validador real y trazar conexión, `query`, envío/commit y cierre por cliente. Probar pool directo y préstamo, peticiones y preparación/limpieza mediante límites simulados, cliente nuevo/reconectado, solicitud destructiva no autorizada, pérdida antes del siguiente envío y pérdida posterior al envío sin respuesta. Inyectar error original, identidad de recurso ambigua y errores de cierre por separado; comprobar diagnóstico saneado y ausencia de borrados dudosos.
    - [ ] 2.6 Implementar acreditación vigente y comprobación de operaciones en `src/testing/`, reutilizando `arranque.ts` y `aislamiento.ts`. Añadir el punto de conexión reservado en `src/db.ts`, la integración de `src/testing/servidor.ts` y el adaptador para clientes directos admitidos. Probar que las rutas de conexión existentes fuera del perfil conservan su comportamiento.
    - [ ] 2.7 Escribir pruebas RED CA-12 y CA-13. Probar el supervisor real con handles de proceso, grupo, listener y pool controlados por promesas, reloj falso y catálogo simulado con visibilidad completa e incompleta. Mantener la marca del doble entre dos instancias del supervisor sin compartir memoria del proceso, mediante un almacén simulado persistente entre ellas. Separar `close` del hijo, confirmación del árbol, backend pendiente, fallo al cerrar la sesión, pérdida del bloqueo y recuperación autorizada; afirmar orden de liberación y rechazo tras la pérdida del supervisor.
    - [ ] 2.8 Implementar drenaje y recuperación de marca propia con pruebas de cierre explícitas. Adaptar la supervisión local de `scripts/e2e/grupo.ps1` donde corresponda y la confirmación de contenedor/árbol desde el controlador del host Docker. Conservar errores por etapa y dejar la barrera ante incertidumbre.
    - [ ] 2.9 Escribir la prueba RED CA-14 sobre el límite de aislamiento de la infraestructura nueva. Usar dobles tipados de almacenamiento, reloj, proceso y conexión; instalar centinelas de constructor/consulta/conexión y transporte para `Pool` y `Client`. La prueba falla ante cualquier paso al adaptador operativo o intento de socket real, incluso donde el guard existente sustituye solo a `Pool`.
    - [ ] 2.10 Mantener las pruebas de la reserva en `tests/vitest/` con el orden vigente de guardas y restauración. Separar composición y adaptadores reales de los módulos que importen las suites aisladas. Limitar cualquier ajuste adicional del guard al alcance aprobado para infraestructura; conservar `vitest.config.ts` y selecciones mientras no exista aprobación independiente.

    ## 3. Integración operativa futura

    - [ ] 3.1 Tras el RED aislado y su implementación GREEN, acordar el perfil efímero Docker, sus observadores y el montaje o custodia del registro del host. Archivos candidatos: un perfil adjunto a `docker-compose.test.yml` y `docs/base-testing.md`. Conservar la preparación administrativa de `docker/testing/preparar.sql` como antecedente de aprovisionamiento y el Compose habitual fuera del perfil.
    - [ ] 3.2 Documentar los perfiles habilitados, su preflight y recuperación en `docs/base-testing.md`, `docs/playwright-e2e.md` y `docs/testing-fixtures-exclusivas.md`. Acreditar local y Docker por separado en una fase autorizada, con instancias descartables privadas y evidencia del ciclo completo. Sin evidencia, conservar el perfil correspondiente deshabilitado.
    - [ ] 3.3 Coordinar adopciones separadas con sus criterios, tests y aprobación antes de editar `tests/helpers.ts`, `tests/pedidos.test.ts`, `tests/seguridad-graphql.test.ts`, las suites CSRF afectadas o las entradas de `package.json`, `scripts/test-db.ts`, `scripts/test-aggregate.ts` y `scripts/e2e/comando.ts`. Mantener `tests/usuario-exclusivo.ts` como consumidor del acceso verificado, con su interfaz vigente. Resolver las selecciones de ejecución y su referencia aprobada en sus cambios de integración correspondientes.
    - [ ] 3.4 Solo en una futura fase autorizada, ejecutar las verificaciones aisladas y los comandos aprobados del repositorio, registrar resultados y cotejar cada CA con su test. Realizar validaciones de consumidores con sus propios cambios y pruebas, incluida la verificación de CA-10 frente al RED `c035873` y el preflight de falla 30. Confirmar `npm test` antes de cerrar la implementación conforme a `AGENTS.md`.
    ## Why

    Las pruebas de integración y E2E necesitan datos reproducibles sin poder modificar las bases de desarrollo o producción. La infraestructura actual carga datos de desarrollo al arrancar y no ofrece reset/seed aislados; este cambio concreta la decisión aprobada 56.

    ## What Changes

    - Incorporar una base y un rol PostgreSQL exclusivos para testing, preparados de forma administrativa separada.
    - Incorporar un SDL y resolvers de reset y seed solo en servidores `NODE_ENV=test`; mantenerlos fuera del esquema y del arranque de producción.
    - Exigir configuración explícita, autorización por token y comprobación en la misma conexión de identidad y privilegios efectivos antes de escribir.
    - Hacer reset y seed transaccionales, acotados a tablas autorizadas y repetibles; invalidar sesiones tras confirmar el reset.
    - Proveer procedimientos compatibles con PostgreSQL local y un compose de testing aislado que no publique el puerto de PostgreSQL.
    - Mantener Vitest bloqueado de PostgreSQL y separar explícitamente los tests de integración reales.
    - Documentar credenciales por entorno, preparación, comandos y límites de seguridad.
    - Ampliación CA-16 a CA-20 aprobada formalmente por Fabricio Maida en el PR #149 (`198f558`). La suite destructiva puede dejar datos de rollback incompatibles con las pruebas funcionales posteriores. Al terminar, incluso ante fallos, deberá ejecutar `resetear` y luego `sembrar` antes de cerrar los recursos. Solo el éxito de ambas operaciones acredita la restauración. Se conservan `inicializarBase()`, las aserciones existentes y el modo de solo lectura.

    ## Capabilities

    ### New Capabilities

    - `base-testing`: aislamiento, preparación reproducible y seguridad de la base para pruebas.

    ### Modified Capabilities

    Ninguna capacidad de producción cambia su contrato.

    ## Impact

    Configuración y bootstrap de la aplicación, SDL/resolvers/servicio de testing, scripts de pruebas, configuración Docker separada, documentación y pruebas automatizadas. No agrega dependencias ni modifica el SDL de producción ni los tipos de Codegen de producción.

    ## Fuera de alcance

    - Implementar recorridos E2E de Playwright o migrar suites existentes.
    - Cambiar reglas de negocio, rutas REST o SDL de producción.
    - Cambiar el guard/lifecycle de Vitest existente salvo lo necesario para demostrar que permanece efectivo.
    - Ejecutar reset, seed o preparación de bases durante este cambio de especificación.
    # Proposal

    ## Why

    Los cambios activos de frontend necesitan una forma compartida de probar lógica en Node y, selectivamente, con DOM, mientras las suites existentes de `node:test` deben conservar sus aserciones y ejecución. Esta infraestructura permite que el equipo agregue pruebas unitarias y de resolvers con mocks aislados sin conectar las nuevas suites a bases de desarrollo.

    ## What Changes

    - Incorporar Vitest 5.0.5 como runner para suites nuevas, Vite 6.4.6 como peer obligatorio compatible, entorno Node por defecto y jsdom 26.1.0 solo para suites que requieran DOM.
    - Definir convenciones de ubicación, nombres, descubrimiento y exclusión mutua entre Vitest y `node:test`.
    - Preservar las suites y aserciones existentes; integrar Vitest progresivamente en `npm test` sin omitir suites existentes.
    - Añadir `npm run test:vitest` en modo de ejecución única, sin watch.
    - Añadir helpers compartidos en `tests/vitest/helpers/doubles.ts` para mocks de funciones de servicios síncronas y asíncronas, contexto GraphQL y `fetch`, con tipos derivados de los contratos reales y sin llamadas externas implícitas.
    - Añadir `scripts/vitest-state-setup.ts` para restaurar mocks, timers, `fetch`, globals y `localStorage`, y comprobar que la limpieza preserve el guard de PostgreSQL en las configuraciones reales y temporales.
    - Proporcionar patrones de prueba reutilizables para `server.executeOperation` y Supertest, apoyados en las funciones existentes del servidor.
    - Incorporar pruebas mínimas de infraestructura para verificar selección de entornos y aislamiento/restauración.
    - Mantener `test:todo`, `test:seguridad` y `check:security` compatibles con sus alcances actuales.
    - Comprobar y registrar la línea de base de `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck` antes del TDD.

    La revisión humana de los tests generados por el agente detectó deficiencias en la comprobación del descubrimiento, conservación de suites Node y ejecución no interactiva. También se detectaron avisos de seguridad en las versiones inicialmente propuestas de Vitest y Vite. La auditoría registró ocho vulnerabilidades totales, cinco de producción. Por ello se corrige esta especificación antes de reanudar TDD: Vitest pasa a 5.0.5 y Vite a 6.4.6; jsdom permanece en 26.1.0 y se conserva el requisito acordado de Node. La efectividad de las versiones propuestas queda pendiente de verificar mediante una nueva auditoría después de instalarlas.

    La consigna exige que `npm test` pueda ejecutar los niveles unitario, resolvers e integración sin Docker. Esta especificación prepara la ejecución y el descubrimiento de suites; la satisfacción completa del requisito queda condicionada a una especificación posterior de base de datos de testing. No se considera cumplido aquí.

    No hay cambios de SDL ni nuevas operaciones GraphQL en esta especificación.

    ## Capabilities

    ### New Capabilities

    - `testing-infrastructure`: convenciones observables para descubrir y ejecutar suites Vitest y `node:test`, aislar doubles y preservar los comandos existentes.

    ### Modified Capabilities

    Ninguna. `openspec list --specs` no encuentra capacidades archivadas; los artefactos activos del frontend se consultaron como contexto, sin modificar sus specs.

    ## Impact

    - Configuración futura de Vitest y scripts de `package.json`; implementación fuera de esta etapa de propuesta.
    - Dependencias de desarrollo propuestas y fijadas: `vitest@5.0.5`, su peer obligatorio `vite@6.4.6` y `jsdom@26.1.0`. La actualización de Vitest y Vite responde a los avisos de seguridad detectados; la auditoría informó ocho vulnerabilidades totales y cinco de producción. La efectividad de las versiones se verificará en una nueva auditoría después de instalarlas; la justificación y compatibilidad constan en `design.md`.
    - Pruebas existentes en `tests/` con Node Test Runner, Supertest y PostgreSQL, que deben permanecer intactas.
    - Pruebas nuevas en una ubicación dedicada, separadas de las suites existentes.
    - Servidor Apollo y Express existente para pruebas mediante `executeOperation` y Supertest, sin cambio de protecciones.
    - La especificación posterior de base de datos de testing resolverá la ejecución integral sin Docker.
    ✓ • 247ms

## Activity

    $ rg -n '^import|^const|^let|^(before|after|describe|test|it)\(|^\s+(test|it)\(' tests/seguridad-graphql.test.ts tests/seguridad.test.ts tests/seguridad-sesion-cookies.test.ts tests/helpers.ts; rg -n 'test:seguridad|"test"|reserva' package.json; rg --files scripts/testing
    tests/helpers.ts:1:import { after } from 'node:test';
    tests/helpers.ts:2:import request from 'supertest';
    tests/helpers.ts:3:import bcrypt from 'bcryptjs';
    tests/helpers.ts:4:import app from '../src/app';
    tests/helpers.ts:5:import * as db from '../src/db';
    tests/helpers.ts:6:import { inicializarBase } from '../src/inicializar';
    tests/helpers.ts:7:import type { ProductoConPrecio, Rol } from '../src/tipos';
    tests/helpers.ts:19:after(async () => {
    tests/seguridad-sesion-cookies.test.ts:1:import { test, before, after, describe } from 'node:test';
    tests/seguridad-sesion-cookies.test.ts:2:import assert from 'node:assert/strict';
    tests/seguridad-sesion-cookies.test.ts:3:import crypto from 'node:crypto';
    tests/seguridad-sesion-cookies.test.ts:4:import request from 'supertest';
    tests/seguridad-sesion-cookies.test.ts:6:import app from '../src/app';
    tests/seguridad-sesion-cookies.test.ts:7:import { cerrarSesionesDe, sesiones } from '../src/middleware/sesion';
    tests/seguridad-sesion-cookies.test.ts:8:import { prepararBase, crearUsuarioDePrueba, borrarUsuarioDePrueba } from './helpers';
    tests/seguridad-sesion-cookies.test.ts:20:const USUARIO_PRUEBA = 'sec_sesion_cookies';
    tests/seguridad-sesion-cookies.test.ts:21:const CLAVE_PRUEBA = 'Clave_Segura_2024!';
    tests/seguridad-sesion-cookies.test.ts:24:const COOKIE_ROTA = 'x=%';
    tests/seguridad-sesion-cookies.test.ts:27:const SID_ROTA = 'sid=%';
    tests/seguridad-sesion-cookies.test.ts:29:const LOGIN = `
    tests/seguridad-sesion-cookies.test.ts:35:const YO = '{ yo { usuario } }';
    tests/seguridad-sesion-cookies.test.ts:37:const LOGOUT = 'mutation { logout }';
    tests/seguridad-sesion-cookies.test.ts:50:let idUsuario = 0;
    tests/seguridad-sesion-cookies.test.ts:131:describe('Seguridad · Cookies mal codificadas', () => {
    tests/seguridad-sesion-cookies.test.ts:145:  test('CA-1: reconoce la sesión aunque haya otra cookie mal codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:168:  test('CA-2: trata una cookie sid mal codificada como una petición sin sesión', async () => {
    tests/seguridad-sesion-cookies.test.ts:183:  test('CA-3: sigue decodificando una cookie bien codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:193:  test('CA-4: login por GraphQL funciona con una cookie mal codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:212:  test('CA-5: login por REST funciona con una cookie mal codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:233:  test('CA-6: login borra la sesión anterior aunque haya una cookie mal codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:262:  test('CA-7: logout sin sesión funciona con una cookie mal codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:282:  test('CA-8: logout cierra la sesión aunque haya otra cookie mal codificada', async () => {
    tests/seguridad-sesion-cookies.test.ts:317:  test('CA-9: una cookie mal codificada no saltea el control anti-CSRF del logout por REST', async () => {
    tests/seguridad-graphql.test.ts:1:import { test, describe, before, beforeEach } from 'node:test';
    tests/seguridad-graphql.test.ts:2:import assert from 'node:assert/strict';
    tests/seguridad-graphql.test.ts:3:import { fork } from 'node:child_process';
    tests/seguridad-graphql.test.ts:4:import { z } from 'zod';
    tests/seguridad-graphql.test.ts:5:import request from 'supertest';
    tests/seguridad-graphql.test.ts:6:import { GraphQLError, buildSchema, getIntrospectionQuery, parse, validate } from 'graphql';
    tests/seguridad-graphql.test.ts:8:import { enDesarrollo, erroresEnDesarrollo, verificarEntrada, conservarDestino, destinoConservado } from './entorno-seguridad';
    tests/seguridad-graphql.test.ts:11:let app: typeof import('../src/app').default;
    tests/seguridad-graphql.test.ts:12:let crearApp: typeof import('../src/app').crearApp;
    tests/seguridad-graphql.test.ts:13:let Query: typeof import('../src/graphql/resolvers/query').Query;
    tests/seguridad-graphql.test.ts:14:let formatError: typeof import('../src/graphql/seguridad').formatError;
    tests/seguridad-graphql.test.ts:16:before(conservarDestino);
    tests/seguridad-graphql.test.ts:17:let cargada = false;
    tests/seguridad-graphql.test.ts:38:const TYPE_DEFS_PRUEBA = `
    tests/seguridad-graphql.test.ts:44:let contadorMarcar = 0;
    tests/seguridad-graphql.test.ts:46:const resolversPrueba = {
    tests/seguridad-graphql.test.ts:67:const MUTACION = 'mutation { marcar }';
    tests/seguridad-graphql.test.ts:68:const MENSAJE_BAD_USER_INPUT = 'Los datos enviados no son válidos.';
    tests/seguridad-graphql.test.ts:71:const MENSAJES_FIJOS: readonly string[] = [
    tests/seguridad-graphql.test.ts:105:const LIMITE_JSON = 102_400;
    tests/seguridad-graphql.test.ts:116:describe('Seguridad · GraphQL', () => {
    tests/seguridad-graphql.test.ts:119:  test('Decisión 34: formatError convierte BAD_REQUEST en BAD_USER_INPUT', () => {
    tests/seguridad-graphql.test.ts:132:  test('CA-5: rechaza una mutación por POST text/plain con BAD_USER_INPUT y HTTP 400', async () => {
    tests/seguridad-graphql.test.ts:145:  test('CA-6: rechaza una mutación por POST form-urlencoded o multipart con BAD_USER_INPUT y HTTP 400', async () => {
    tests/seguridad-graphql.test.ts:162:  test('CA-7: rechaza una mutación por GET con BAD_USER_INPUT', async () => {
    tests/seguridad-graphql.test.ts:173:  test('CA-9: una consulta a un campo inexistente responde BAD_USER_INPUT sin nombrar el campo', async () => {
    tests/seguridad-graphql.test.ts:182:  test('CA-10: un error sin código responde INTERNAL_SERVER_ERROR sin el mensaje original', async () => {
    tests/seguridad-graphql.test.ts:191:  test('CA-11: un error FORBIDDEN mantiene el código con el mensaje fijo', async () => {
    tests/seguridad-graphql.test.ts:200:  test('CA-17: un error de validación no sugiere nombres del esquema', enDesarrollo(__filename, async () => {
    tests/seguridad-graphql.test.ts:228:  test('CA-12: ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos', enDesarrollo(__filename, async () => {
    tests/seguridad-graphql.test.ts:262:  test('CA-13: una operación con 5 alias se ejecuta', async () => {
    tests/seguridad-graphql.test.ts:270:  test('CA-14: rechaza una operación con 6 alias con BAD_USER_INPUT', async () => {
    tests/seguridad-graphql.test.ts:283:  test('CA-15: los alias dentro de fragmentos cuentan', async () => {
    tests/seguridad-graphql.test.ts:295:  test('Decisión 36: la regla de alias corta el recorrido al superar el máximo', async () => {
    tests/seguridad-graphql.test.ts:321:  test('CA-16: rechaza un POST con un array de operaciones con BAD_USER_INPUT', async () => {
    tests/seguridad-graphql.test.ts:334:  test('CA-18: acepta un cuerpo inferior al límite', async () => {
    tests/seguridad-graphql.test.ts:340:  test('CA-19: acepta exactamente 102 400 bytes', async () => {
    tests/seguridad-graphql.test.ts:346:  test('CA-20: rechaza un byte de exceso', async () => {
    tests/seguridad-graphql.test.ts:353:  test('CA-21: devuelve HTTP 413 y BAD_USER_INPUT en JSON', async () => {
    tests/seguridad-graphql.test.ts:361:  test('CA-22: devuelve solo el mensaje fijo y el código permitido', enDesarrollo(__filename, async () => {
    tests/seguridad-graphql.test.ts:372:  test('CA-23: evita ejecutar resolvers al superar el límite', async (t) => {
    tests/seguridad-graphql.test.ts:390:  test('CA-24: conserva el comportamiento de las rutas REST', async () => {
    tests/seguridad-graphql.test.ts:409:const respuestaIPC = z.strictObject({
    tests/seguridad-graphql.test.ts:474:describe('Seguridad · Introspección por entorno', () => {
    tests/seguridad-graphql.test.ts:475:  test('CA-25: rechaza introspección del esquema en producción', async () => {
    tests/seguridad-graphql.test.ts:479:  test('CA-26: rechaza introspección de tipos en producción', async () => {
    tests/seguridad-graphql.test.ts:483:  test('CA-27: permite introspección estándar en desarrollo', async () => {
    tests/seguridad-graphql.test.ts:494:  test('CA-28: permite consultas ordinarias en producción', async () => {
    tests/seguridad.test.ts:29:import { test, before, after, describe } from 'node:test';
    tests/seguridad.test.ts:30:import assert from 'node:assert/strict';
    tests/seguridad.test.ts:31:import crypto from 'node:crypto';
    tests/seguridad.test.ts:32:import request from 'supertest';
    tests/seguridad.test.ts:33:import fs from 'fs';
    tests/seguridad.test.ts:34:import path from 'path';
    tests/seguridad.test.ts:36:import * as db from '../src/db';
    tests/seguridad.test.ts:37:import { sesiones } from '../src/middleware/sesion';
    tests/seguridad.test.ts:38:import {
    tests/seguridad.test.ts:49:import type { Pedido, PedidoItem, ProductoConPrecio } from '../src/tipos';
    tests/seguridad.test.ts:72:before(async () => {
    tests/seguridad.test.ts:164:describe('Seguridad · Inyección SQL', () => {
    tests/seguridad.test.ts:169:  test('la búsqueda del catálogo NO se puede ampliar con SQL', async () => {
    tests/seguridad.test.ts:184:  test('el filtro por origen NO se puede ampliar con SQL', async () => {
    tests/seguridad.test.ts:198:  test('el filtro por mesa NO se puede ampliar con SQL', async () => {
    tests/seguridad.test.ts:212:  test('el reporte por origen NO filtra otras tablas con UNION', async () => {
    tests/seguridad.test.ts:249:  test('la aplicación NO se conecta con un superusuario de la base', async () => {
    tests/seguridad.test.ts:264:describe('Seguridad · Cross-Site Scripting', () => {
    tests/seguridad.test.ts:269:  test('el servidor NO devuelve HTML sin escapar en los errores', async () => {
    tests/seguridad.test.ts:280:  test('el login NO devuelve HTML sin escapar en el mensaje de error', async () => {
    tests/seguridad.test.ts:290:  test('el cliente NO inserta datos con innerHTML', () => {
    tests/seguridad.test.ts:314:describe('Seguridad · CSRF', () => {
    tests/seguridad.test.ts:323:  test('existe un token anti-CSRF y las peticiones sin token se rechazan', async () => {
    tests/seguridad.test.ts:362:describe('Seguridad · Validación de entrada', () => {
    tests/seguridad.test.ts:374:  test('no se aceptan cantidades negativas', async () => {
    tests/seguridad.test.ts:401:  test('no se aceptan cantidades no numéricas', async () => {
    tests/seguridad.test.ts:422:  test('no se aceptan reseñas sin límite de longitud', async () => {
    tests/seguridad.test.ts:442:  test('no se aceptan archivos ejecutables ni se escribe fuera de uploads', async () => {
    tests/seguridad.test.ts:496:describe('Seguridad · Autenticación y sesiones', () => {
    tests/seguridad.test.ts:505:  test('las contraseñas NO se guardan en texto plano', async () => {
    tests/seguridad.test.ts:522:  test('la cookie de sesión lleva HttpOnly, Secure y SameSite', async () => {
    tests/seguridad.test.ts:549:  test('el identificador de sesión es aleatorio y no predecible', async () => {
    tests/seguridad.test.ts:574:  test('el logout invalida la sesión en el servidor', async () => {
    tests/seguridad.test.ts:599:  test('un usuario sin rol admin NO puede entrar al panel', async () => {
    tests/seguridad.test.ts:618:  test('un usuario NO puede cambiar su propio rol a admin', async () => {
    tests/seguridad.test.ts:639:describe('Seguridad · Inyección de comandos', () => {
    tests/seguridad.test.ts:648:  test('el endpoint de conexión NO ejecuta el comando inyectado', async () => {
    tests/seguridad.test.ts:667:  test('el endpoint de conexión NO ejecuta un segundo comando encadenado', async () => {
    tests/seguridad.test.ts:687:describe('Seguridad · Configuración y exposición de información', () => {
    tests/seguridad.test.ts:692:  test('el endpoint de diagnóstico NO expone secretos', async () => {
    tests/seguridad.test.ts:718:  test('el diagnóstico NO expone secretos a un ADMIN', async (t) => {
    tests/seguridad.test.ts:778:  test('la API NO devuelve stack traces al cliente', async () => {
    tests/seguridad.test.ts:793:  test('el sitio envía cabeceras de seguridad', async () => {
    10:        "typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json",
    11:                    "test":  "node --import tsx scripts/test-aggregate.ts test:node",
    12:  "test:node": "node --import tsx --test --test-concurrency=1 tests/productos.test.ts tests/pedidos.test.ts tests/auth.test.ts tests/reportes.test.ts tests/autorizacion.test.ts tests/servidor-graphql.test.ts tests/sesion.test.ts tests/resenas.test.ts tests/administracion.test.ts tests/reportes-graphql.test.ts tests/catalogo-graphql.test.ts tests/administracion-usuarios.test.ts tests/consulta-pedido-detalle.test.ts tests/consulta-pedido-http.test.ts tests/consulta-pedido-mesa.test.ts tests/consulta-pedido.test.ts tests/crear-pedido.test.ts tests/gestion-pedidos-acceso.test.ts tests/gestion-pedidos-filtros.test.ts tests/gestion-pedidos-limites.test.ts tests/gestion-pedidos-mutacion.test.ts tests/gestion-pedidos-transiciones.test.ts tests/administracion-productos.test.ts tests/cola-barra-contrato.test.ts tests/cola-barra-listado.test.ts tests/limpieza-pedidos-test.test.ts tests/dataloader-pedidos-mesa.test.ts tests/dataloader-pedidos-medicion.test.ts tests/dataloader-pedidos-invalidacion.test.ts",
    13:                    "test:vitest":  "vitest run",
    14:                    "test:db":  "node --import tsx scripts/test-db.ts",
    15:                    "test:e2e": "node --import tsx scripts/e2e/comando.ts",
    16:                    "test:seguridad":  "node --import tsx --test --test-concurrency=1 tests/seguridad.test.ts tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts tests/seguridad-graphql.test.ts tests/seguridad-sesion-graphql.test.ts tests/seguridad-sesion-limite.test.ts tests/seguridad-resenas-graphql.test.ts tests/seguridad-administracion-graphql.test.ts tests/seguridad-resenas-rest.test.ts tests/seguridad-limites-consulta.test.ts tests/seguridad-sesion-cookies.test.ts tests/seguridad-reportes-graphql.test.ts tests/seguridad-reportes-rest.test.ts tests/seguridad-administracion-usuarios.test.ts tests/seguridad-administracion-productos.test.ts tests/seguridad-csrf-admin-productos.test.ts tests/seguridad-csrf-token-graphql.test.ts tests/seguridad-login-tiempo.test.ts tests/seguridad-imagenes-ruta.test.ts tests/seguridad-probar-conexion.test.ts",
    17:                    "test:node:todo":  "node --import tsx --test --test-concurrency=1 \"tests/*.test.ts\"",
    18:                    "test:todo":  "node --import tsx scripts/test-aggregate.ts test:node:todo",
    47:        "@playwright/test": "1.66.1",
    52:                            "@types/supertest":  "^6.0.2",
    54:                            "supertest":  "^7.0.0",
    57:                            "vitest":  "5.0.5"
    scripts/testing\control-piloto-docker.ts
    scripts/testing\inspeccion-docker-host.ts
    scripts/testing\entrada-piloto-docker.ts
    scripts/testing\cierre-reserva.ts
    scripts/testing\custodia-registro-piloto.ts
    scripts/testing\caso-piloto-catalogo.ts
    scripts/testing\bootstrap-reserva.ts
    scripts/testing\almacen-marcas-disco.ts
    scripts/testing\participante-pedidos.ts
    scripts/testing\inventario-docker.ts
    scripts/testing\preflight-piloto-docker.ts
    scripts/testing\transporte-postgres-sesion-control.ts
    scripts/testing\transporte-postgres-reservado.ts
    scripts/testing\transporte-comandos-docker.ts
    scripts/testing\supervisor-piloto-docker.ts
    scripts/testing\sonda-postgres-preflight.ts
    scripts/testing\sesion-control.ts
    scripts/testing\reserva-exclusiva.ts
    scripts/testing\registro-persistente.ts
    ✓ • 231ms

## Activity

    $ Get-ChildItem openspec/changes/adopcion-reserva-limpieza-pedidos,openspec/changes/adopcion-reserva-migracion-funcional-tp4,openspec/changes/fixtures-usuario-uuid-externo -Recurse -Filter *.md | ForEach-Object { $_.FullName; Get-Content -Encoding utf8 $_.FullName }
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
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
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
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
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    ## 1. Revisión y aprobación

    - [ ] 1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.
    - [ ] 1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.
    - [ ] 1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.

    ## 2. TDD aislado

    - [ ] 2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.
    - [ ] 2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.
    - [ ] 2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.

    ## 3. Implementación

    - [ ] 3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.
    - [ ] 3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.
    - [ ] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
    - [ ] 3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.

    ## 4. Verificación aislada e integración

    - [ ] 4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.
    - [ ] 4.2 Ejecutar npm run typecheck y git diff --check.
    - [ ] 4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.
    - [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.

    ## 5. Validación operativa

    - [ ] 5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.
    - [ ] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
    - [ ] 5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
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
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    ## Context

    La especificación migracion-tests-funcionales-tp4 establece siete casos
    complementarios que cubren ocho equivalencias históricas pendientes.

    Los PR #195 y #196 integraron la infraestructura de reserva exclusiva
    y la adopción operativa de CA-19 y CA-20 de pedidos.

    El piloto de catálogo y el participante de pedidos constituyen
    antecedentes, pero sus selecciones no autorizan esta suite.

    La preparación estática de los siete casos se conserva en el commit
    aba2439 de feat/migracion-tests-funcionales-tp4-impl.

    ## Goals / Non-Goals

    - Acreditar la ejecución efectiva de los siete casos originales.
    - Reutilizar los mecanismos existentes de reserva, operación y cierre.
    - Preservar las aserciones funcionales y las garantías de limpieza.
    - Mantener el aislamiento de Vitest.
    - Evitar nuevas modalidades operativas sin acreditación.

    Quedan fuera los cambios productivos, la migración de seguridad,
    Playwright, el retiro de REST y la habilitación de baterías generales.

    ## Decisions

    ### 1. Selección y acreditación

    El participante deberá estar autorizado exclusivamente para CA-1 a CA-7
    de migracion-tests-funcionales-tp4, en NODE_ENV=test.

    La acreditación deberá preceder a la carga de la suite, la aplicación,
    la construcción de pools, la preparación y la escucha HTTP.

    Se reutilizarán la barrera persistente, el canal activo, el supervisor
    y las capacidades de reserva existentes.

    No se aceptarán identificadores copiados, variables de entorno o
    conexiones exitosas como sustitutos de la acreditación efectiva.

    ### 2. Preparación del destino

    El destino deberá ser privado, descartable y autorizado según
    la decisión 56, base-testing y reserva-exclusiva-testing.

    Se verificará el catálogo de referencia de 20 productos activos,
    sus valores esperados y las mesas necesarias.

    La preparación podrá incorporar únicamente los datos autorizados
    necesarios en el destino privado, con propiedad comprobable.

    No se utilizarán reset, seed, inicializaciones globales, TRUNCATE,
    borrados masivos ni reinicios de secuencias.

    No se derivarán las expectativas funcionales de los datos observados
    ni se alterarán registros incompatibles para obtener un resultado verde.

    Se distinguirá el estado anterior a la preparación del estado de
    referencia utilizado durante cada caso.

    ### 3. Usuarios exclusivos y sesiones

    Se preservarán las garantías de tests/usuario-exclusivo.ts:
    identidad aleatoria, propiedad por ID, nombre y hash, entorno autorizado,
    destino efectivo, privilegios y comprobación de residuos.

    La incompatibilidad de la fachada reservada deberá resolverse mediante
    un adaptador o contrato revisado, sin fabricar metadatos ni eliminar
    comprobaciones del cliente efectivo.

    Cada caso utilizará usuarios y agentes independientes.

    Las sesiones propias deberán identificarse y retirarse antes de la
    baja del usuario, incluso ante errores del caso o pérdida de la
    respuesta del login.

    La propiedad no se inferirá únicamente de una cookie recibida.

    Si no puede determinarse el resultado de una escritura o la propiedad
    de una sesión, se conservará la barrera y se informará la incertidumbre.

    ### 4. Transporte HTTP

    El participante utilizará un servidor propio con escucha privada,
    dentro del recorrido acreditado.

    Los casos realizarán peticiones POST /graphql con JSON real,
    variables tipadas y cookies propias.

    Se preservarán csrfPrevention y los contratos vigentes de sesión.

    No se utilizarán endpoints REST para preparar o ejecutar los siete casos.

    Las conexiones de la aplicación deberán permanecer sujetas al
    proveedor reservado y a las capacidades de petición correspondientes.

    ### 5. Propiedad y limpieza de pedidos

    Se reutilizarán las garantías de limpieza individual integradas
    mediante el PR #196, sin trasladar su autorización específica.

    Antes de cada creación se conservará una instantánea lógica de las
    filas afectadas.

    El ID devuelto deberá registrarse antes de las restantes aserciones
    y acreditarse como perteneciente a la petición del caso.

    La limpieza utilizará SQL parametrizado y el mismo cliente acreditado
    durante la comprobación, el borrado individual y la verificación
    transaccional.

    Se retirarán únicamente los ítems y la cabecera propios.

    Se comprobará la preservación de los registros anteriores, incluso
    ante coincidencias de cliente o mesa y fallos de aserción.

    CA-7 comprobará también la recuperación exacta de los valores
    iniciales de facturación después de retirar el pedido propio.

    Ante ID ausente, propiedad dudosa o escritura incierta, no se
    realizarán borrados por cliente, mesa, prefijo ni marca.

    Se conservarán conjuntamente los errores del caso y de limpieza.

    ### 6. Integración al runner

    Se propone conservar la selección funcional explícita y la
    compatibilidad de la selección global de Node, sin incorporar
    los siete casos a Vitest ni a la batería de seguridad.

    La selección concreta, el modo efectivo y el mecanismo de delegación
    deberán acordarse expresamente antes de modificar los runners.

    No se incorporará el archivo al patrón tests/*.test.ts mientras
    no exista una entrada compatible y segura.

    No se cambiará process.env desde los casos ni se habilitarán
    modalidades heredadas sin acreditación.

    Cada selección autorizada deberá ejecutar exactamente una vez
    cada CA previsto, sin omisiones ni resultados exitosos ficticios.

    La aprobación de esta adopción no autoriza por sí sola las
    baterías generales ni otras suites.

    ### 7. Regresiones aisladas y evidencia

    Las regresiones deberán ejercitar los mecanismos reales de
    acreditación con puertos simulados, sin aplicación, red,
    PostgreSQL ni Docker reales.

    Se comprobarán rechazos previos a efectos, selección incorrecta,
    pérdida de garantías, propiedad, limpieza y cierre.

    No se admitirán dobles que confirmen siempre la acreditación.

    Se conservarán las regresiones existentes de reserva exclusiva
    y de limpieza de pedidos.

    Los cambios nuevos de infraestructura seguirán RED y GREEN auténticos.

    Los casos funcionales sobre comportamiento existente conservarán
    el primer resultado auténtico según el acuerdo previo del equipo.
    No se fabricarán fallos funcionales.

    ### 8. Validación operativa

    La ejecución real requiere integración revisada, perfil autorizado,
    custodia vigente, destino privado y selección exacta.

    Se acreditarán preparación, petición, persistencia, limpieza
    y cierre de todos los recursos.

    Se registrarán revisión, selección, entorno saneado, resultados
    individuales, código de salida y evidencia de cierre.

    El supervisor solo liberará la reserva tras confirmación positiva
    de cierre y ausencia de incertidumbre pendiente.

    Las reservas retenidas seguirán el procedimiento existente
    de recuperación supervisada.

    ## Risks / Trade-offs

    - Ampliación accidental de autorizaciones de otros consumidores.
    - Incompatibilidad entre fixtures y conexiones reservadas.
    - Pérdida de sesiones propias ante respuestas HTTP incompletas.
    - Preparación que altere datos anteriores o expectativas literales.
    - Descubrimiento automático antes de acreditar la suite.
    - Confusión entre verificación aislada y ejecución real.

    Ante contradicciones o falta de garantías se mantendrá el bloqueo
    y se elevará la decisión correspondiente al equipo.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    ## Why

    La migración funcional del TP4 requiere siete casos complementarios GraphQL.
    La infraestructura de reserva exclusiva integrada mediante los PR #195 y
    #196 acredita consumidores específicos, pero no habilita automáticamente
    esta nueva selección.

    La preparación de los casos identificó además una incompatibilidad entre
    la fachada de conexiones reservadas y las comprobaciones de destino
    exigidas por el auxiliar de usuarios exclusivos.

    Es necesario acreditar la integración operativa antes de ejecutar los casos.

    ## What Changes

    - Incorporar una selección reservada específica para CA-1 a CA-7 de
      migracion-tests-funcionales-tp4.
    - Reutilizar el supervisor, las guardas y los transportes reservados.
    - Acreditar la preparación del catálogo y las mesas de referencia.
    - Habilitar usuarios exclusivos y sesiones propias sin debilitar sus guardas.
    - Conectar los casos a un servidor GraphQL HTTP privado.
    - Acreditar la propiedad, persistencia y limpieza individual de los pedidos.
    - Verificar la adopción mediante regresiones aisladas y una ejecución
      operativa posteriormente autorizada.
    - Acordar la integración al runner sin habilitar selecciones incompatibles.

    ## Impact

    - Capacidad afectada: migracion-tests-funcionales-tp4.
    - Infraestructura relacionada: reserva-exclusiva-testing, base-testing,
      testing-infrastructure y adopcion-reserva-limpieza-pedidos.
    - Código afectado: participante reservado, adaptadores de testing,
      auxiliares pertinentes y suite funcional complementaria.

    No se modifica la API, el SDL, los resolvers ni el comportamiento productivo.
    No se retiran pruebas REST ni se modifica la cobertura de seguridad.
    No se autoriza reset, seed, restauración destructiva ni ejecución general.

    La incorporación a runners existentes y cualquier modificación de
    contratos compartidos requieren revisión y acuerdo explícitos.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    ## 1. Revisión y aprobación

    - [ ] 1.1 Revisar y aprobar proposal, design, spec y tasks antes de implementar la adopción.
    - [ ] 1.2 Acordar la interfaz de usuarios exclusivos, sesiones y conexiones reservadas.
    - [ ] 1.3 Acordar la selección Node, delegación, modo efectivo y compatibilidad con el runner global.
    - [ ] 1.4 Coordinar con C los contratos de sesión, CSRF, hooks y ventanas exclusivas.
    - [ ] 1.5 Integrar la especificación aprobada en dev.

    ## 2. Acreditación y preparación

    - [ ] 2.1 Registrar RED auténtico de las nuevas regresiones de acreditación y selección.
    - [ ] 2.2 Implementar el participante reservado y las guardas previas a efectos (CA-AM-1).
    - [ ] 2.3 Verificar mediante RED y GREEN la preparación acreditada del catálogo y mesas (CA-AM-2).

    ## 3. Usuarios, sesiones y HTTP

    - [ ] 3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.
    - [ ] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
    - [ ] 3.3 Acreditar propiedad y retirada de sesiones incluso ante fallos (CA-AM-4).
    - [ ] 3.4 Integrar el servidor privado y transporte GraphQL reservado (CA-AM-5).
    - [ ] 3.5 Verificar las regresiones aisladas correspondientes.

    ## 4. Pedidos y limpieza

    - [ ] 4.1 Reutilizar los mecanismos existentes de propiedad y limpieza transaccional (CA-AM-6).
    - [ ] 4.2 Verificar mediante RED y GREEN los caminos nuevos de fallo e incertidumbre (CA-AM-7).
    - [ ] 4.3 Conectar los siete casos preparados sin modificar sus aserciones funcionales.
    - [ ] 4.4 Verificar las regresiones aisladas y la preservación de las anteriores (CA-AM-8).

    ## 5. Integración y validación

    - [ ] 5.1 Revisar la implementación y comprobar typecheck y diff.
    - [ ] 5.2 Integrar la selección y delegación previamente aprobadas (CA-AM-9).
    - [ ] 5.3 Acreditar el perfil operativo, custodia, destino privado y selección exacta.
    - [ ] 5.4 Ejecutar únicamente CA-1 a CA-7 y registrar sus primeros resultados auténticos.
    - [ ] 5.5 Verificar limpieza, restauración lógica y cierre supervisado (CA-AM-10).
    - [ ] 5.6 Documentar evidencias, limitaciones y resultados en USO-DE-IA.md y documentación pertinente.
    - [ ] 5.7 Completar la revisión e integración del cambio.

    No marcar tareas sin evidencia correspondiente.
    No fabricar RED ni inferir resultados reales de verificaciones aisladas.
    Las baterías generales y el cierre de la migración funcional original
    permanecen sujetos a sus propias condiciones de autorización.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    ## ADDED Requirements

    ### Requirement: Adopción reservada de la migración funcional

    La ejecución de CA-1 a CA-7 SHALL utilizar la infraestructura de
    reserva exclusiva mediante una selección acreditada, un participante
    autorizado y capacidades vigentes para cada propósito.

    #### Scenario: CA-AM-1 Selección y acreditación previa

    - **GIVEN** una ejecución sin reserva vigente, con selección incorrecta o modo incompatible
    - **WHEN** se intenta iniciar la suite funcional
    - **THEN** se rechaza con salida de error antes de cargar la suite o aplicación, construir pools, preparar datos o iniciar el listener
    - **AND** no se amplían autorizaciones de otros consumidores

    #### Scenario: CA-AM-2 Preparación acreditada

    - **GIVEN** un destino privado admitido y capacidades autorizadas de preparación
    - **WHEN** se establece el catálogo y las mesas de referencia
    - **THEN** se comprueban los datos requeridos y la propiedad de los recursos incorporados
    - **AND** se preservan los registros anteriores
    - **AND** no se ejecutan reset, seed ni operaciones destructivas globales
    - **AND** las incompatibilidades impiden continuar

    ### Requirement: Usuarios, sesiones y peticiones reservadas

    La adopción SHALL preservar las garantías de usuarios exclusivos
    y utilizar conexiones y peticiones HTTP acreditadas durante
    todo el recorrido.

    #### Scenario: CA-AM-3 Usuarios exclusivos

    - **GIVEN** un caso que requiere un usuario exclusivo
    - **WHEN** se realiza su alta, utilización y baja
    - **THEN** se comprueban entorno, destino, identidad y privilegios del cliente efectivo
    - **AND** se conserva la propiedad por ID, nombre y hash
    - **AND** se verifica la ausencia de residuos propios sin alterar usuarios anteriores
    - **AND** no se fabrican metadatos ni se debilitan guardas

    #### Scenario: CA-AM-4 Sesiones propias

    - **GIVEN** un usuario exclusivo y agentes independientes
    - **WHEN** se realiza login, logout o finaliza el caso con error
    - **THEN** se identifican y retiran únicamente las sesiones propias antes de eliminar el usuario
    - **AND** se contempla la pérdida de la respuesta del login
    - **AND** ante propiedad o resultado incierto se mantiene la reserva sin borrar a ciegas

    #### Scenario: CA-AM-5 Peticiones GraphQL reales

    - **GIVEN** un participante acreditado y un servidor HTTP privado
    - **WHEN** se ejecutan los siete casos funcionales
    - **THEN** las operaciones utilizan POST /graphql con JSON, variables tipadas y cookies propias
    - **AND** se preservan los controles de sesión y csrfPrevention
    - **AND** las conexiones de aplicación utilizan capacidades reservadas
    - **AND** no se utiliza REST para preparar o ejecutar los casos

    ### Requirement: Propiedad y restauración lógica

    La adopción SHALL acreditar los pedidos propios y preservar
    los registros anteriores mediante limpieza individual transaccional.

    #### Scenario: CA-AM-6 Limpieza de pedidos acreditados

    - **GIVEN** una instantánea lógica previa y un pedido creado por el caso
    - **WHEN** se recibe su ID y posteriormente finaliza el caso
    - **THEN** se acredita el ID antes de las restantes aserciones
    - **AND** se retiran únicamente sus ítems y cabecera mediante SQL parametrizado
    - **AND** se conserva el mismo cliente acreditado durante la limpieza transaccional
    - **AND** se verifica la igualdad del estado lógico afectado con el previo
    - **AND** CA-7 verifica la recuperación exacta de facturación y cantidad de pedidos

    #### Scenario: CA-AM-7 Fallo o pérdida de garantías

    - **GIVEN** un fallo del caso, pérdida de acreditación, ID ausente o resultado de escritura incierto
    - **WHEN** se intenta finalizar el recorrido
    - **THEN** se bloquean las operaciones que carecen de garantías
    - **AND** no se seleccionan recursos para borrar por cliente, mesa, prefijo o marca
    - **AND** se conservan los errores originales y de limpieza
    - **AND** ante incertidumbre se mantiene la barrera persistente

    ### Requirement: Verificación e integración controladas

    La adopción SHALL verificarse mediante regresiones aisladas,
    selecciones aprobadas y evidencia operativa diferenciada.

    #### Scenario: CA-AM-8 Regresiones aisladas

    - **GIVEN** Vitest con sus guardas y puertos simulados
    - **WHEN** se verifican acreditación, preparación, sesiones, propiedad, pérdida y cierre
    - **THEN** se ejercitan los mecanismos reales de control
    - **AND** no se accede a PostgreSQL, Docker, red ni aplicación real
    - **AND** se preservan las regresiones existentes
    - **AND** no se debilitan las aserciones funcionales

    #### Scenario: CA-AM-9 Integración al runner

    - **GIVEN** una selección y delegación expresamente aprobadas
    - **WHEN** se incorpora la suite al runner correspondiente
    - **THEN** cada CA autorizado se ejecuta exactamente una vez
    - **AND** se conserva el modo efectivo requerido antes de importar la suite
    - **AND** Vitest no descubre la suite operativa
    - **AND** no se habilitan modalidades incompatibles ni se alteran selecciones ajenas sin aprobación

    #### Scenario: CA-AM-10 Validación y cierre

    - **GIVEN** una implementación revisada, un perfil autorizado y custodia vigente
    - **WHEN** se ejecutan los siete casos y finaliza el participante
    - **THEN** se registra el resultado auténtico de cada CA
    - **AND** se acredita la limpieza de los recursos propios y la preservación de los anteriores
    - **AND** se confirma el cierre de procesos, listeners, conexiones y sesión de control
    - **AND** solo se libera la reserva tras acreditar el cierre seguro
    - **AND** el resultado no autoriza automáticamente otras suites ni baterías generales
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\fixtures-usuario-uuid-externo\design.md
    ## Context

    El PR #169 incorporó el auxiliar, su suite Vitest y `docs/testing-fixtures-exclusivas.md`. `tests/usuario-exclusivo.ts` genera `fx_` seguido de 28 dígitos hexadecimales, obtiene una contraseña aleatoria propia, calcula el hash con bcrypt y entrega `{ id, username, password }` al callback tras `INSERT ... RETURNING id`. Antes del alta y de la baja valida configuración, destino del pool y del cliente y privilegios efectivos sobre el cliente que ejecuta la operación. La consulta de usos vigentes encontró llamadas de dos argumentos en la suite Vitest y en la documentación. Falla 30 y la adaptación CSRF son consumidores de integración previstos.

    `docker/initdb/01-esquema.sql` declara `usuarios.username` como `TEXT NOT NULL UNIQUE`. `docker/testing/preparar.sql` reutiliza ese DDL. La columna no declara una longitud máxima ni un patrón. El login GraphQL valida que `usuario` sea una cadena no vacía y el servicio busca el username exacto mediante un parámetro. Los guiones y los 39 caracteres del formato propuesto son compatibles con esos caminos. El máximo de 39 es una restricción del fixture.

    El diseño de `verificacion-autorizacion-campos` (“Aislamiento y recuperación”) pide una marca UUID común por caso y rol, lectura previa, `RETURNING` y limpieza comprobada. El auxiliar puede aportar la identidad persistida del usuario y su limpieza con un predicado más específico de id, username y hash. El consumidor sigue a cargo de preparar y retirar sus otros recursos y de instalar sus hooks antes de escribir. La reserva, integrada como especificación en el PR #176, acredita el recorrido y su conexión por otro mecanismo. La decisión 56 y las guardas de `base-testing` siguen aplicando.

    ## Goals / Non-Goals

    **Objetivos.** Permitir que el consumidor proporcione su marca, conservando el contrato de dos argumentos, la estructura recibida por el callback y los controles de propiedad. Detectar entradas inválidas, colisiones y limpieza incompleta con señales observables desde Vitest.

    **Fuera de alcance.** Implementación de falla 30, cambios de productos, pedidos o sesiones, migraciones GraphQL, reserva, CA-19/20, cambios de schema SQL o GraphQL, dependencias nuevas y cambios de runners o selección.

    ## Decisions

    ### Firma y representación

    Proponer `conUsuarioExclusivo(rol, caso, opciones?: Readonly<{ uuid: string }>)`. Mantiene el orden de los argumentos y el tipo `Promise<void>` del auxiliar. Si se omiten las opciones, o el tercer argumento vale `undefined`, se mantiene `fx_` más 28 dígitos hexadecimales aleatorios (31 caracteres). Si se pasa un objeto de opciones, `uuid` es obligatorio. Una opción presente pero inválida produce un error de entrada. Se valida en ejecución para cubrir también llamadas que no pasen por el contrato estático.

    Aceptar una cadena UUID v4 de 36 caracteres ASCII, en minúsculas, con bloques `8-4-4-4-12`, nibble de versión `4` y variante `8`, `9`, `a` o `b`. Es el formato de `randomUUID()` de Node que puede generar C para su escenario. Una sola representación evita que el mismo UUID en otro casing termine como otro username de texto. Se conserva la cadena exacta y se antepone `fx_`. Comprobar el resultado antes de tomar un cliente, con longitud de 39 caracteres para el camino externo y máximo de 39 para el auxiliar. Rechazar cadenas vacías, whitespace, formas compactas o con llaves, mayúsculas, versión o variante distintas y tipos incompatibles. Un valor inválido nunca activa la generación automática ni se recorta, convierte o normaliza. Los dos formatos tienen longitudes y formas distintas.

    Un tercer argumento posicional de tipo cadena sería compatible, pero expresa menos claramente la intención del dato. Un objeto como primer argumento obligaría a introducir una sobrecarga con dos formas de llamada. Admitir casing alternativo y convertirlo agrega una transformación que C tendría que replicar al correlacionar recursos. El objeto opcional y el UUID canónico completo resuelven el consumidor con una única extensión.

    ### Colisión, credenciales y propiedad

    El UUID es la marca de correlación. La contraseña y el hash bcrypt con sal se generan para la propia invocación, independientemente de la marca. La consulta previa usa el username exacto parametrizado. Una fila previa interrumpe antes del `INSERT`. Si hay una carrera entre esa consulta y el alta, `UNIQUE` puede rechazar el `INSERT` con `23505`. En ambos casos el callback queda sin invocar y el auxiliar deja intacta la fila ajena. No se usa upsert, reintento con otro nombre ni baja de recuperación ante una colisión confirmada.

    Con alta confirmada, el callback recibe el username persistido, la contraseña propia y el id retornado. La limpieza exige coincidencia única por username y hash, y coteja el id capturado. Si la escritura se intentó pero se perdió su respuesta, solo se recupera el id de una coincidencia inequívoca de username y hash propio. La recuperación no invoca el callback y conserva el error del alta. Un nombre conocido, un UUID compartido, un id discordante o una coincidencia múltiple carecen de evidencia suficiente. El `DELETE` parametrizado exige id, username y hash; la operación tiene que afectar una sola fila y una relectura debe confirmar ausencia por id y username, incluso si el callback falló. Un resultado incierto, residuo o pérdida de permisos se informa sin borrar por otros predicados.

    Conservar la semántica de `Error` del auxiliar. Un único fallo ordinario conserva su objeto. Si fallan el caso o el alta y también falla la limpieza, el `AggregateError` conserva ambos en orden causal. Los errores del driver se representan por etapa con el saneamiento existente, sin credenciales, hash, SQL ni detalles de filas. Un rechazo de validación es un error local en castellano y no pasa por `extensions.code` porque el auxiliar no es una entrada GraphQL.

    ### Capacidad y dependencias

    `testing-infrastructure` es la capacidad vigente de infraestructura y dobles reutilizables. Su contrato integrado está en `openspec/changes/infra-testing/specs/testing-infrastructure/spec.md`, y en esta rama todavía no está consolidado en `openspec/specs/`. Se agregan requisitos, desde CA-14, sin redefinir los CA-1 a CA-13. CA-71 de `sesion` y CA-72 de `crear-pedido`, citados en la suite histórica de fixtures, pertenecen a las regresiones de `adaptacion-tests-tp4-csrf-graphql`. CA-24 a CA-29 de la falla 30 siguen en `autorizacion`.

    Al adoptar `reserva-exclusiva-testing`, el runner acredita el proceso antes de importar y controla la vigencia del recorrido. La infraestructura verifica la conexión que usa el fixture. El UUID se usa solo para identificar el escenario. La adopción usa la entrada y el pool acreditados del recorrido, conserva las comprobaciones propias del auxiliar y coordina con C cualquier cambio de entrada o de cierre de los recursos del escenario.

    ### TDD aislado

    Agregar `tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts` bajo el patrón vigente. Usar el auxiliar real con un doble tipado de `src/db` instalado antes de evaluarlo, clientes distintos para alta y limpieza y un almacén de filas que modele la unicidad de username y compare id, username y hash en los argumentos parametrizados. La suite vigente simula un hash fijo y su selector solo contrasta id y username. La suite nueva debe distinguir hashes por invocación y hacer que el doble rechace una consulta de propiedad o baja que omita el hash. Mantener la suite existente y sus aserciones.

    Usar eventos registrados para comprobar ausencia de adquisición, SQL o callback con entradas inválidas; introducir la fila rival entre lectura e inserción para la carrera y simular el alta confirmada sin respuesta. Modelar el caso de múltiples candidatos con una respuesta incoherente del doble. Inyectar comprobaciones de entorno/privilegios autorizadas y revocadas, residuos y errores independientes. Comprobar la liberación de cada cliente adquirido, el orden de los errores y el saneamiento con datos sintéticos. Preservar el orden de setup de Vitest, con centinelas en ambos caminos de `pg` (`Pool` y `Client`) y sin credenciales ni sockets reales.

    ## Risks / Trade-offs

    - Reutilizar deliberadamente el mismo UUID mientras existe el usuario producirá un fallo de colisión. El consumidor genera un UUID por caso y rol y conserva el username devuelto.
    - Si el escenario cambia el username o el hash, la limpieza conservadora puede dejar un residuo. El consumidor debe preservar ambos atributos durante el callback y retirar primero sus recursos dependientes.
    - Los dobles permiten probar orden, identidad y efectos del auxiliar. La habilitación de recorridos reales exige su revisión de entorno y reserva por separado.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\fixtures-usuario-uuid-externo\proposal.md
    ## Why

    El diseño aprobado de `verificacion-autorizacion-campos` pide un UUID por caso y rol que identifique cliente, producto y usuario. `conUsuarioExclusivo(rol, caso)`, integrado en el PR #169, genera internamente el sufijo del username. El integrante C necesita pasarle el UUID que ya usa el escenario de falla 30 y conservar la comprobación de propiedad del fixture.

    ## What Changes

    - Agregar un tercer argumento opcional `{ uuid }`. Validar el UUID externo y el username resultante antes de acceder a la base. Conservar la llamada de dos argumentos y su generación aleatoria.
    - Usar `fx_` seguido del UUID v4 canónico completo en minúsculas. Conservar la comprobación de colisiones, la contraseña independiente, las guardas de conexión y los criterios de recuperación y limpieza.

    - Definir pruebas aisladas de Vitest. La adopción en falla 30 y el uso desde una ejecución reservada corresponden a sus respectivos cambios.

    ## Capabilities

    ### New Capabilities

    Ninguna.

    ### Modified Capabilities

    - `testing-infrastructure` — Agregar requisitos del fixture reutilizable de usuarios, con criterios desde CA-14. El contrato previo de esta capacidad está integrado en `infra-testing`, con CA-1 a CA-13. Los criterios de sesión, creación de pedidos y autorización conservan su numeración y sus expectativas.

    ## Impact

    La implementación futura se concentra en `tests/usuario-exclusivo.ts`, una suite nueva de Vitest y la documentación de fixtures. La aprobación de este delta cubre la interfaz y el ciclo de vida del usuario de prueba. La falla 30 conserva los recursos y escenarios a cargo de C y requiere acreditación según `reserva-exclusiva-testing` antes de su ejecución real.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\fixtures-usuario-uuid-externo\tasks.md
    ## 1. Revisión SDD

    - [x] 1.1 Revisar y aprobar el delta de `testing-infrastructure`, la opción `{ uuid }`, el formato v4 canónico y la coordinación con C y `reserva-exclusiva-testing` antes de TDD.

    ## 2. TDD aislado del auxiliar

    - [x] 2.1 Escribir pruebas CA-14 a CA-16 en `tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts`. Usar generación controlada, dobles de bcrypt y un pool sin red; comprobar identidad persistida y devuelta, longitud, entradas inválidas, ausencia de acceso a DB ante rechazo y compatibilidad de dos argumentos.
    - [x] 2.2 Escribir pruebas CA-17 a CA-19. Usar filas con hashes diferenciados y comprobar el predicado de propiedad y de baja por parámetros. Inyectar colisión previa, carrera con `23505`, respuesta perdida, candidato con hash o id ajeno y respuesta ambigua. Verificar que no se modifica la fila rival.
    - [x] 2.3 Escribir pruebas CA-20 a CA-22. Trazar validaciones en cada cliente, escrituras y `release`. Inyectar rechazo de entorno, destino, identidad o privilegios, baja sin confirmación, residuos y fallos simultáneos. Comprobar errores ordinarios y del driver, su orden y el saneamiento. Usar centinelas de `Pool` y `Client`, sin credenciales ni PostgreSQL real.
    - [x] 2.4 En la fase RED autorizada, ejecutar solo las suites Vitest del auxiliar con la configuración existente. Registrar el fallo contractual del argumento nuevo y la evidencia de cualquier criterio de conservación que ya pase. No atribuir el rojo a fallos de tipado, carga o entorno.
    - [x] 2.5 Implementar la opción y su validación previa en `tests/usuario-exclusivo.ts`. Reutilizar el flujo existente para las guardas, alta, colisión, hash, recuperación, limpieza y errores. Conservar consumidores y aserciones previos.
    - [x] 2.6 En la fase GREEN autorizada, verificar las suites aisladas nuevas y previas y el tipado estricto. Mantener runner y selecciones. Registrar la evidencia sin datos sensibles. El cierre posterior de la implementación queda sujeto a las verificaciones de `AGENTS.md` en un entorno autorizado.

    ## 3. Documentación y entrega futura

    - [x] 3.1 Tras verificar la implementación, documentar el tercer argumento y sus ejemplos en `docs/testing-fixtures-exclusivas.md`. Incluir formato, colisiones, responsabilidad del callback y el alcance del UUID.
    - [ ] 3.2 Coordinar con C la adopción en CA-24 a CA-29 de falla 30. Acreditar la ejecución mediante el cambio de reserva y mantener la futura adaptación de ese consumidor en su propio alcance.
    D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\fixtures-usuario-uuid-externo\specs\testing-infrastructure\spec.md
    ## ADDED Requirements

    ### Requirement: Identidad opcional en la fixture exclusiva de usuario

    `conUsuarioExclusivo` SHALL admitir `conUsuarioExclusivo(rol, caso, { uuid })` y distinguir ausencia de opciones de opciones inválidas. MUST validar la marca y la longitud del username antes de adquirir una conexión. El callback conserva el contrato `{ id, username, password }`.

    #### Scenario: CA-14 Llamada sin UUID retrocompatible

    - **GIVEN** la llamada de dos argumentos o el tercer argumento `undefined`
    - **WHEN** el auxiliar crea dos fixtures superpuestas con generación aleatoria controlada
    - **THEN** usa usernames distintos de 31 caracteres, con `fx_` y 28 dígitos hexadecimales en minúsculas
    - **AND** cada callback recibe la identidad y la contraseña de su propia invocación y cada cierre retira únicamente su fila.

    #### Scenario: CA-15 UUID externo válido y username exacto

    - **GIVEN** un objeto con un UUID v4 de 36 caracteres ASCII en minúsculas, bloques `8-4-4-4-12`, versión `4` y variante `8`, `9`, `a` o `b`
    - **WHEN** el auxiliar recibe `{ uuid }`
    - **THEN** usa como parámetro y devuelve al callback el username exacto `fx_` seguido del UUID completo, de 39 caracteres
    - **AND** crea el usuario con el rol solicitado, genera su contraseña independientemente de la marca, guarda el hash bcrypt y entrega el id retornado por el alta.

    #### Scenario: CA-16 Entrada inválida o longitud incompatible

    - **GIVEN** opciones presentes sin UUID válido, incluido objeto vacío, valor nulo, no cadena, longitud incorrecta, espacios, mayúsculas, llaves, formato compacto, versión o variante incorrecta
    - **WHEN** se invoca el auxiliar con cada entrada
    - **THEN** falla con un error local de validación, en castellano, antes de adquirir un cliente, consultar, escribir o invocar el callback
    - **AND** el error no refleja la entrada y el auxiliar no cambia la marca ni elige otro nombre.

    ### Requirement: Colisión y propiedad del usuario de prueba

    El auxiliar SHALL comprobar la ausencia del username exacto antes de insertar y MUST tratar como fallo una colisión confirmada por la restricción única durante el alta. La limpieza MUST acreditar propiedad por coincidencia única de username y hash propios y cotejar cualquier id devuelto por el alta. La baja MUST usar id, username y hash parametrizados.

    #### Scenario: CA-17 Colisión en la lectura previa o durante el alta

    - **GIVEN** por separado una fila preexistente con el username derivado del UUID y una fila rival que ocupa ese username entre la lectura previa y el `INSERT`, con rechazo de unicidad `23505`
    - **WHEN** se intenta crear el fixture con el mismo UUID
    - **THEN** el primer recorrido no intenta el alta y el segundo informa el rechazo del alta
    - **AND** ninguno modifica ni elimina la fila ajena, invoca el callback, reintenta el alta con otro nombre ni inicia una baja de recuperación.

    #### Scenario: CA-18 UUID conocido con propiedad insuficiente

    - **GIVEN** una limpieza con un candidato que coincide solo por username, con hash distinto, con id distinto del retornado o con identificación contradictoria
    - **WHEN** el auxiliar comprueba la propiedad del supuesto usuario
    - **THEN** no despacha un `DELETE`, mantiene las filas observadas e informa la falta de confirmación de propiedad.

    #### Scenario: CA-19 Recuperación de alta sin respuesta

    - **GIVEN** un `INSERT` intentado que pierde la respuesta sin confirmar una colisión
    - **WHEN** el auxiliar busca el usuario con el username y el hash de esa invocación
    - **THEN** si hay una coincidencia inequívoca con id válido, limpia por id, username y hash y confirma ausencia por id y username
    - **AND** si no hay coincidencia acreditada o hay múltiples candidatos, conserva las filas e informa que no pudo limpiar con certeza
    - **AND** en ambos caminos conserva el error del alta, con su saneamiento habitual cuando proviene del driver, y no invoca el callback.

    ### Requirement: Verificación de conexiones y cierre del fixture

    El auxiliar SHALL verificar entorno y destino del pool y de cada conexión antes de escribir y MUST verificar identidad y privilegios efectivos en cada cliente que ejecuta el alta o la baja. MUST liberar los clientes adquiridos y comprobar el efecto de la limpieza, preservando los fallos del caso y de cada etapa.

    #### Scenario: CA-20 Guardas antes del alta y de la baja

    - **GIVEN** un UUID válido y un entorno o destino incompatible, identidad o permisos incompatibles, o una revocación ocurrida después del alta
    - **WHEN** se intenta la operación afectada
    - **THEN** esa operación no escribe y se reporta el fallo; en particular la limpieza revalida el destino y los privilegios antes de borrar
    - **AND** se libera cada cliente adquirido, incluso si falla la guarda.

    #### Scenario: CA-21 Limpieza verificada tras éxito o fallo del callback

    - **GIVEN** una alta confirmada con UUID externo, con otras filas preexistentes y con el callback ya concluido con éxito o con un error ordinario
    - **WHEN** el auxiliar elimina el usuario cuya propiedad está confirmada
    - **THEN** exige una única fila afectada y comprueba que ya no exista por id ni por username, preservando las filas ajenas
    - **AND** comunica un fallo de limpieza si la baja no afecta exactamente una fila o si la relectura encuentra un residuo
    - **AND** si solo falló el callback, propaga ese mismo error después de limpiar.

    #### Scenario: CA-22 Conservación y saneamiento de errores del recorrido y el cierre

    - **GIVEN** un fallo previo del alta o del callback y otro fallo de recuperación, baja o verificación de residuos
    - **WHEN** el auxiliar termina el cierre
    - **THEN** el `AggregateError` conserva primero el fallo inicial y luego el de limpieza, sin perder la identidad del error ordinario del callback
    - **AND** los errores de PostgreSQL se informan por etapa sin revelar contraseña, hash, detalles de filas ni SQL.
    ✓ • 317ms

## Activity

    $ rg -n 'catalogo|pedidos|participante|selecci|acredit|cierre|import\(|escucha' scripts/testing/entrada-piloto-docker.ts scripts/testing/supervisor-piloto-docker.ts scripts/testing/control-piloto-docker.ts scripts/testing/cierre-reserva.ts
    scripts/testing/cierre-reserva.ts:79:    readonly cierreSesion: ConfirmacionCierre;
    scripts/testing/cierre-reserva.ts:81:    readonly catalogo: CatalogoCierre;
    scripts/testing/cierre-reserva.ts:132:function catalogoSinActividad(catalogo: CatalogoCierre): boolean {
    scripts/testing/cierre-reserva.ts:133:  return catalogo?.visibilidad === 'completa' && catalogo.actividad === 'ninguna' &&
    scripts/testing/cierre-reserva.ts:134:    Array.isArray(catalogo.activos) && catalogo.activos.length === 0;
    scripts/testing/cierre-reserva.ts:142:      return evidencia.ceseRecursos === 'confirmado' && evidencia.cierreSesion === 'confirmado' &&
    scripts/testing/cierre-reserva.ts:143:        evidencia.residuos === 'resueltos' && catalogoSinActividad(evidencia.catalogo);
    scripts/testing/cierre-reserva.ts:226:          if (!catalogoSinActividad(await paso(() => puertos.inspeccionarCatalogo(marca)))) return retenida;
    scripts/testing/control-piloto-docker.ts:9:import { acreditarParticipante, type IdentidadProceso, type SolicitudParticipante } from './bootstrap-reserva';
    scripts/testing/control-piloto-docker.ts:11:  capacidadesSeleccionPiloto, coincideSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker,
    scripts/testing/control-piloto-docker.ts:105:      return await autorizar('acreditar') ? { aceptada: true as const, participante: solicitud } : { aceptada: false as const };
    scripts/testing/control-piloto-docker.ts:108:  const instalacion: Parameters<typeof import('./caso-piloto-catalogo').ejecutarParticipanteCatalogoPostgres>[4] = {
    scripts/testing/control-piloto-docker.ts:110:      ejecucion: solicitud.ejecucion, participante: String(process.pid),
    scripts/testing/control-piloto-docker.ts:113:    acreditarParticipante: () => autorizar('vigencia'),
    scripts/testing/control-piloto-docker.ts:124:  if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
    scripts/testing/control-piloto-docker.ts:125:    const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
    scripts/testing/control-piloto-docker.ts:127:      () => autorizar('escuchar'));
    scripts/testing/control-piloto-docker.ts:129:  } else if (coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
    scripts/testing/control-piloto-docker.ts:130:    const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
    scripts/testing/control-piloto-docker.ts:137:// servicio no escucha en la red y no acepta comandos SQL ni credenciales por RPC.
    scripts/testing/control-piloto-docker.ts:158:  let catalogoVacio = false;
    scripts/testing/control-piloto-docker.ts:180:          const catalogo = await sonda.leerCatalogo();
    scripts/testing/control-piloto-docker.ts:181:          if (!observada || catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
    scripts/testing/control-piloto-docker.ts:182:          resultado = { observada, catalogo };
    scripts/testing/control-piloto-docker.ts:217:        const pedidos = coincideSeleccionPiloto(seleccionPedidosDocker, mensaje.plan.seleccion, mensaje.plan.capacidades);
    scripts/testing/control-piloto-docker.ts:218:        if (!pedidos && !coincideSeleccionPiloto(seleccionPilotoDocker, mensaje.plan.seleccion, mensaje.plan.capacidades)) throw fallo();
    scripts/testing/control-piloto-docker.ts:219:        const seleccion = pedidos ? seleccionPedidosDocker : seleccionPilotoDocker;
    scripts/testing/control-piloto-docker.ts:222:        const proceso = fork(__filename, ['--participante'], {
    scripts/testing/control-piloto-docker.ts:237:              exitoso: ejecutando && !trabajoBloqueado && (!pedidos || trabajoCompletado) &&
    scripts/testing/control-piloto-docker.ts:242:          // No hay pipes de stdio del participante. Si cerramos IPC desde el padre,
    scripts/testing/control-piloto-docker.ts:266:          proceso: identidad, seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
    scripts/testing/control-piloto-docker.ts:282:                if (proposito === 'acreditar' && !registrado) {
    scripts/testing/control-piloto-docker.ts:283:                  autorizado = acreditarParticipante({
    scripts/testing/control-piloto-docker.ts:290:                  autorizado = trabajoCompletado = pedidos && registrado;
    scripts/testing/control-piloto-docker.ts:293:                    (pedidos && proposito === 'escuchar'));
    scripts/testing/control-piloto-docker.ts:318:          ...(solicitudHijo?.seleccion[0] === seleccionPedidosDocker.archivo && { completado: trabajoCompletado }),
    scripts/testing/control-piloto-docker.ts:348:                const cierre = stat.lastIndexOf(')');
    scripts/testing/control-piloto-docker.ts:349:                const campos = stat.slice(cierre + 2).split(' ');
    scripts/testing/control-piloto-docker.ts:352:                  cierre >= pid.length + 2,
    scripts/testing/control-piloto-docker.ts:353:                  stat[cierre + 1] === ' ',
    scripts/testing/control-piloto-docker.ts:380:      case 'catalogo':
    scripts/testing/control-piloto-docker.ts:382:        catalogoVacio = await sesion.sinOtrosBackends?.() === true;
    scripts/testing/control-piloto-docker.ts:383:        return { vacio: catalogoVacio };
    scripts/testing/control-piloto-docker.ts:385:        if (!sesion || (hijo && (!drenajeConfirmado || !catalogoVacio))) throw fallo();
    scripts/testing/control-piloto-docker.ts:417:  const participante = process.argv[2] === '--participante';
    scripts/testing/control-piloto-docker.ts:418:  void (participante ? ejecutarHijoPiloto() : servirControlPiloto(process.stdin, process.stdout, process.env)).catch(() => {
    scripts/testing/control-piloto-docker.ts:422:    if (participante && process.connected) process.disconnect();
    scripts/testing/supervisor-piloto-docker.ts:2:import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
    scripts/testing/supervisor-piloto-docker.ts:10:export const seleccionPilotoDocker = Object.freeze({
    scripts/testing/supervisor-piloto-docker.ts:11:  archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
    scripts/testing/supervisor-piloto-docker.ts:15:export const opcionPedidosDocker = '--pedidos-ca19-ca20';
    scripts/testing/supervisor-piloto-docker.ts:16:export const seleccionPedidosDocker = Object.freeze({
    scripts/testing/supervisor-piloto-docker.ts:17:  archivo: 'tests/pedidos.test.ts',
    scripts/testing/supervisor-piloto-docker.ts:18:  caso: 'CA-19 y CA-20 de pedidos',
    scripts/testing/supervisor-piloto-docker.ts:20:type SeleccionPiloto = typeof seleccionPilotoDocker | typeof seleccionPedidosDocker;
    scripts/testing/supervisor-piloto-docker.ts:22:const capacidadesPedidos = Object.freeze(['leer', 'preparar', 'escuchar'] as const);
    scripts/testing/supervisor-piloto-docker.ts:25:  if (opcion === undefined) return seleccionPilotoDocker;
    scripts/testing/supervisor-piloto-docker.ts:26:  if (opcion === opcionPedidosDocker) return seleccionPedidosDocker;
    scripts/testing/supervisor-piloto-docker.ts:27:  throw new Error('La selección del piloto no está autorizada.');
    scripts/testing/supervisor-piloto-docker.ts:30:export function capacidadesSeleccionPiloto(seleccion: SeleccionPiloto) {
    scripts/testing/supervisor-piloto-docker.ts:31:  return seleccion === seleccionPedidosDocker ? capacidadesPedidos : capacidadesCatalogo;
    scripts/testing/supervisor-piloto-docker.ts:35:  seleccion: SeleccionPiloto, archivos: unknown, capacidades: unknown,
    scripts/testing/supervisor-piloto-docker.ts:37:  const esperadas = capacidadesSeleccionPiloto(seleccion);
    scripts/testing/supervisor-piloto-docker.ts:38:  return Array.isArray(archivos) && archivos.length === 1 && archivos[0] === seleccion.archivo &&
    scripts/testing/supervisor-piloto-docker.ts:57:  readonly catalogoVacio: boolean;
    scripts/testing/supervisor-piloto-docker.ts:86:  participante(contexto: ReservaPilotoDocker & { readonly solicitud: PlanParticipantePiloto }): {
    scripts/testing/supervisor-piloto-docker.ts:97:  readonly cierre: SupervisorCierreReserva;
    scripts/testing/supervisor-piloto-docker.ts:111:  readonly cierre?: ResultadoCierre;
    scripts/testing/supervisor-piloto-docker.ts:112:  readonly etapa?: 'perfil' | 'registro' | 'control' | 'bloqueo' | 'bootstrap' | 'cierre';
    scripts/testing/supervisor-piloto-docker.ts:122:  const seleccionAprobada = resolverSeleccionPiloto(opcion);
    scripts/testing/supervisor-piloto-docker.ts:123:  const rutaSuite = seleccionAprobada.archivo;
    scripts/testing/supervisor-piloto-docker.ts:128:    !coincideSeleccionPiloto(seleccionAprobada, plan.seleccion, plan.capacidades)) {
    scripts/testing/supervisor-piloto-docker.ts:175:    preflight.catalogoVacio !== true ||
    scripts/testing/supervisor-piloto-docker.ts:203:      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
    scripts/testing/supervisor-piloto-docker.ts:207:      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
    scripts/testing/supervisor-piloto-docker.ts:219:    seleccion: Object.freeze([...plan.seleccion]),
    scripts/testing/supervisor-piloto-docker.ts:222:  let configurado: Awaited<ReturnType<PuertosSupervisorPilotoDocker['participante']>>;
    scripts/testing/supervisor-piloto-docker.ts:225:    if (sesion.perdida.aborted) throw new Error('La reserva se perdió antes de lanzar el participante.');
    scripts/testing/supervisor-piloto-docker.ts:226:    configurado = await puertos.participante(Object.freeze({ marca, sesion, solicitud: asignacion }));
    scripts/testing/supervisor-piloto-docker.ts:229:      throw new Error('No se pudo identificar el participante lanzado.');
    scripts/testing/supervisor-piloto-docker.ts:232:    try { await sesion.cerrar(); } catch { /* La marca persiste sin evidencia de cierre. */ }
    scripts/testing/supervisor-piloto-docker.ts:245:      async instalarGuarda(participante) {
    scripts/testing/supervisor-piloto-docker.ts:248:        await configurado.efectos.instalarGuarda(participante);
    scripts/testing/supervisor-piloto-docker.ts:251:      async cargarSuite(seleccion) {
    scripts/testing/supervisor-piloto-docker.ts:254:        if (seleccion.length !== 1 || seleccion[0] !== rutaSuite) {
    scripts/testing/supervisor-piloto-docker.ts:255:          throw new Error('La selección del piloto no está autorizada.');
    scripts/testing/supervisor-piloto-docker.ts:258:          await configurado.efectos.cargarSuite(seleccion);
    scripts/testing/supervisor-piloto-docker.ts:275:  let cierre: ResultadoCierre = { estado: 'retenida' };
    scripts/testing/supervisor-piloto-docker.ts:281:      return { admitida: false, bootstrap, cierre, etapa: 'cierre' };
    scripts/testing/supervisor-piloto-docker.ts:289:        const catalogo = await recursos.inspeccionarCatalogo(marcaInspeccionada);
    scripts/testing/supervisor-piloto-docker.ts:290:        if (!huboFalloSuite) return catalogo;
    scripts/testing/supervisor-piloto-docker.ts:291:        return { ...catalogo, actividad: 'inesperada' };
    scripts/testing/supervisor-piloto-docker.ts:307:    cierre = await puertos.cierre.drenar(recorrido, plazoCierreMs, drenaje);
    scripts/testing/supervisor-piloto-docker.ts:309:      cierre = { estado: 'retenida' };
    scripts/testing/supervisor-piloto-docker.ts:312:    cierre = { estado: 'retenida' };
    scripts/testing/supervisor-piloto-docker.ts:316:  if (bootstrap.codigoSalida !== 0) return { admitida: false, bootstrap, cierre, etapa: 'bootstrap' };
    scripts/testing/supervisor-piloto-docker.ts:318:    admitida: cierre.estado === 'liberada', bootstrap, cierre,
    scripts/testing/supervisor-piloto-docker.ts:319:    ...(cierre.estado === 'retenida' ? { etapa: 'cierre' as const } : {})
    scripts/testing/entrada-piloto-docker.ts:7:import { crearSupervisorCierre } from './cierre-reserva';
    scripts/testing/entrada-piloto-docker.ts:17:import type { MarcaPersistente } from './cierre-reserva';
    scripts/testing/entrada-piloto-docker.ts:20:  ejecutarPilotoDocker, seleccionPilotoDocker, seleccionPedidosDocker, resolverSeleccionPiloto, opcionPedidosDocker,
    scripts/testing/entrada-piloto-docker.ts:25:export { seleccionPilotoDocker };
    scripts/testing/entrada-piloto-docker.ts:27:type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
    scripts/testing/entrada-piloto-docker.ts:43:  let cierre: Promise<void> | undefined;
    scripts/testing/entrada-piloto-docker.ts:45:  let participante: IdentidadProceso | undefined;
    scripts/testing/entrada-piloto-docker.ts:105:    cierre ??= (async () => {
    scripts/testing/entrada-piloto-docker.ts:117:    return cierre;
    scripts/testing/entrada-piloto-docker.ts:122:    // El adjunto local puede seguir vivo. Desvincularlo no confirma el cierre
    scripts/testing/entrada-piloto-docker.ts:143:    async participante({ solicitud, sesion, marca }) {
    scripts/testing/entrada-piloto-docker.ts:145:      if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
    scripts/testing/entrada-piloto-docker.ts:148:      } else if (!coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
    scripts/testing/entrada-piloto-docker.ts:156:      participante = procesoAsignado;
    scripts/testing/entrada-piloto-docker.ts:167:                ? { aceptada: true, participante: presentada } : { aceptada: false };
    scripts/testing/entrada-piloto-docker.ts:171:          async cargarSuite(seleccion) {
    scripts/testing/entrada-piloto-docker.ts:172:            if (seleccion.length !== 1 || seleccion[0] !== solicitud.seleccion[0] ||
    scripts/testing/entrada-piloto-docker.ts:180:                  ? 'Falló la selección CA-19 y CA-20 en el participante.'
    scripts/testing/entrada-piloto-docker.ts:181:                  : 'Falló el caso CA-1 de catálogo en el participante.');
    scripts/testing/entrada-piloto-docker.ts:191:      if (!participante || participante.pid !== solicitud.proceso.pid || participante.inicio !== solicitud.proceso.inicio) throw fallo();
    scripts/testing/entrada-piloto-docker.ts:192:      return { marca, hijo: participante, descendientes: [], backends: [] };
    scripts/testing/entrada-piloto-docker.ts:224:          return (await pedir('catalogo')).vacio === true
    scripts/testing/entrada-piloto-docker.ts:237:      const { observada, catalogo } = resultado;
    scripts/testing/entrada-piloto-docker.ts:240:        observada.soloLectura !== true || !objeto(catalogo) ||
    scripts/testing/entrada-piloto-docker.ts:241:        catalogo.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
    scripts/testing/entrada-piloto-docker.ts:245:        async leerCatalogo() { return { esquemaVerificado: true, catalogoVacio: true }; },
    scripts/testing/entrada-piloto-docker.ts:246:        // Una respuesta positiva de la sonda solo se emite tras confirmar su cierre.
    scripts/testing/entrada-piloto-docker.ts:258:      let cierreSesion: Promise<void> | undefined;
    scripts/testing/entrada-piloto-docker.ts:289:          cierreSesion ??= (async () => {
    scripts/testing/entrada-piloto-docker.ts:294:          return cierreSesion;
    scripts/testing/entrada-piloto-docker.ts:307:    seleccion: ReturnType<typeof resolverSeleccionPiloto>,
    scripts/testing/entrada-piloto-docker.ts:322:  const seleccion = resolverSeleccionPiloto(opcion);
    scripts/testing/entrada-piloto-docker.ts:324:  const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
    scripts/testing/entrada-piloto-docker.ts:328:      throw new Error('Falta acreditar la autoridad Docker del piloto.');
    scripts/testing/entrada-piloto-docker.ts:338:    await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
    scripts/testing/entrada-piloto-docker.ts:339:      throw new Error('No se pudo acreditar el aprovisionamiento del proyecto piloto.');
    scripts/testing/entrada-piloto-docker.ts:345:    !coincideSeleccionPiloto(seleccion, solicitud.solicitud.seleccion, solicitud.solicitud.capacidades)) {
    scripts/testing/entrada-piloto-docker.ts:371:      cierre: crearSupervisorCierre(registro),
    scripts/testing/entrada-piloto-docker.ts:373:      participante: canal.participante,
    scripts/testing/entrada-piloto-docker.ts:383:    throw new Error('El cierre del contenedor de control no pudo confirmarse.');
    scripts/testing/entrada-piloto-docker.ts:385:  if (resultado.admitida && resultado.bootstrap?.codigoSalida === 0 && resultado.cierre?.estado === 'liberada') {
    scripts/testing/entrada-piloto-docker.ts:387:    if (await creado.descartarPropio(resultado.cierre).catch(() => 'incierto') !== 'confirmado') {
    scripts/testing/entrada-piloto-docker.ts:395:  const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
    scripts/testing/entrada-piloto-docker.ts:420:      (opcion === opcionPedidosDocker && aprobado.seleccion !== 'CA-19,CA-20') ||
    scripts/testing/entrada-piloto-docker.ts:421:      (opcion === undefined && aprobado.seleccion !== undefined) ||
    scripts/testing/entrada-piloto-docker.ts:440:    async conectarProyecto(proyecto, { recursos }, seleccion) {
    scripts/testing/entrada-piloto-docker.ts:452:            seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
    scripts/testing/entrada-piloto-docker.ts:490:    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20]');
    ✓ • 166ms

## Activity

    $ Get-Content -Encoding utf8 openspec/changes/verificacion-autorizacion-campos/design.md,openspec/changes/adopcion-reserva-limpieza-pedidos/design.md,openspec/changes/adopcion-reserva-migracion-funcional-tp4/design.md; Get-Content -Encoding utf8 openspec/changes/adaptacion-tests-tp4-csrf-graphql/tasks.md
    # Diseño de la verificación de campos

    ## Context

    En `d497732`, los resolvers registrados aplican `tieneRol` a `Pedido.cliente` y `requerirRol` a `Mesa.pedidos`. La mutación devuelve el cliente y, con mesa, un objeto con número e historial provisional. El SDL admite `cliente: String` y `mesa: Mesa`. Como `pedidos` es `[Pedido!]!`, su error anula la mesa y conserva el pedido. La escritura puede haberse confirmado antes de resolver el campo.

    ## Goals / Non-Goals

    Cubrir la falla 30 en la batería HTTP sin redefinir `autorizacion-rol` ni repetir los casos funcionales de `crear-pedido`. Se mantienen los escenarios de consulta, incluido CA-19. El integrante A conserva `consulta-pedido`, `gestion-pedidos`, `cola-barra` y `dataloader-pedidos`. No se necesita esperar por esas lecturas ni fijar el resultado provisional de la lista.

    ## Decisions

    ### Recorrido HTTP

    En `tests/seguridad-graphql.test.ts`, usar un `describe` independiente de los esquemas de prueba y de introspección. Cada test de `node:test` cita su CA y la capacidad. CA-26 y CA-29 tienen subtests secuenciales independientes por rol. Usar Supertest contra `app` de producción en proceso, POST JSON a `/graphql` con variables, SDL, resolvers y contexto reales. Sin sustituciones, servicios externos ni dependencias nuevas. Tipar entradas y validar el cuerpo desde `unknown` sin `any`.

    Enviar un ítem de cantidad uno con precio conocido, cliente único de menos de 100 caracteres y mesa válida entre 1 y 20 para CA-27 a CA-29. Mantener el id raíz sin alias. En CA-25 seleccionar `nombre: cliente` dentro de un fragmento sobre Pedido y en CA-28 `historial: pedidos { id }` en un fragmento sobre Mesa. Verificar las claves según la selección. En CA-24 y CA-25 cotejar el nombre por id en la base y buscarlo en todo el cuerpo HTTP. En CA-27 y CA-28 comparar la estructura completa de datos y errores con el contrato público, sin path, locations, trazas, SQL ni extensiones adicionales. En CA-29 validar cada elemento si existe, sin exigir una cantidad.

    ### Entorno y preparación

    Aplicar la decisión 56. Antes de implementar, confirmar que el proceso de los comandos previstos puede usar PostgreSQL local exclusivo de testing con configuración explícita, rol dedicado y privilegios aislados. Verificar destino, identidad efectiva y permisos del pool de la app contra la configuración aprobada antes de escribir. Solo el bloque nuevo prepara sus datos en un entorno de test verificado. Si no se puede demostrar aislamiento, detenerse y pedir decisión al grupo. El nombre del servicio Docker por sí solo no acredita el destino.

    `base-testing` prevé un entorno separado. No depender de sus futuras mutaciones, ejecutar reset o seed global ni alterar Vitest. Exigir esquema de pruebas listo. Evitar `prepararBase()` en este bloque porque inicializa datos comunes. Aprovechar el pool y su cierre de raíz en `helpers.ts`. El alta de `crearUsuarioDePrueba` actualiza en conflicto y `limpiarDatosDePrueba` borra por prefijo. Ninguna garantiza propiedad exclusiva.

    ### Aislamiento y recuperación

    1. Por caso y rol generar un UUID para nombre de cliente, producto y usuario. Registrar antes de toda escritura un `t.after` con acceso al registro mutable de recursos. Comprobar ausencia previa de las marcas y ejecutar sin escritores concurrentes. Usar SQL parametrizado en todas las operaciones.
    2. Insertar producto activo propio con precio válido siguiendo CA-1 de creación y, si corresponde, usuario propio con rol persistido y contraseña aleatoria procesada según el proyecto. Usar altas sin actualización en conflicto y registrar ids de `RETURNING` inmediatamente. Ante colisión detener el caso sin apropiarse de filas ajenas.
    3. Como en administración y reportes, registrar una sesión vigente en el almacén real `sesiones` con identidad leída de la fila propia, sid y token aleatorios exclusivos. Anotar el sid antes de insertarlo, enviar su cookie y verificar la identidad y el rol por `yo` antes de crear. El visitante usa una petición sin cookie. No compartir agentes entre casos.
    4. Tras el POST recoger el id positivo de `data.crearPedido.id` antes de cualquier aserción, incluso con errores. En el cierre buscar siempre candidatos por el producto exclusivo mediante `pedido_items`, aunque falte la respuesta o el id. Contrastar los ids con los registrados y el nombre único. Un nombre mal persistido no impide identificar un pedido por el producto exclusivo en ejecución aislada. Nunca confiar solo en un id recibido, nombre o mesa. Ante propiedad dudosa conservar la fila, informar y detener.
    5. Siguiendo `limpieza-pedidos-test`, borrar solo ids propios confirmados, con verificación del vínculo al producto. Los ítems se eliminan por la FK en cascada. Luego retirar el producto, cerrar sesiones propias y eliminar el usuario por id y marca. Garantizar con cierres independientes que un error no omita los demás intentos y reportar fallos de limpieza. Completar antes del cierre del pool, incluso si falla una aserción. Una transacción del test no revierte escrituras HTTP de otras conexiones.
    6. Comparar antes y después del bloque los ids preexistentes de pedidos, ítems, productos y usuarios y la presencia de sesiones ajenas. Verificar ausencia de marcas, ids y sesiones propios. Repetir en serie. No borrar residuos previos ni reiniciar secuencias.

    ## Risks / Trade-offs

    El cierre cubre fallos de aserción y respuestas parciales. Una caída del proceso o de PostgreSQL puede impedirlo. Registrar identificadores sintéticos para conciliación individual sin publicar cookies ni secretos.

    ### Excepción metodológica pendiente

    Se espera verde inicial por los controles existentes. Requiere aprobación grupal específica junto con la spec antes de TDD. El precedente de introspección no la concede. No fabricar un rojo, desactivar protecciones ni modificar tests para hacer pasar una implementación incorrecta. Si todo pasa, corresponde un commit `test: verificacion-autorizacion-campos (regresión)` tras la spec, sin `feat` vacío. Distinguir problemas de entorno y preparación de incumplimientos reales. Ante incumplimiento registrar evidencia y detenerse antes de tocar producción. Si el criterio es incorrecto, corregir primero la spec en un commit propio y obtener aprobación.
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
    ## Context

    La especificación migracion-tests-funcionales-tp4 establece siete casos
    complementarios que cubren ocho equivalencias históricas pendientes.

    Los PR #195 y #196 integraron la infraestructura de reserva exclusiva
    y la adopción operativa de CA-19 y CA-20 de pedidos.

    El piloto de catálogo y el participante de pedidos constituyen
    antecedentes, pero sus selecciones no autorizan esta suite.

    La preparación estática de los siete casos se conserva en el commit
    aba2439 de feat/migracion-tests-funcionales-tp4-impl.

    ## Goals / Non-Goals

    - Acreditar la ejecución efectiva de los siete casos originales.
    - Reutilizar los mecanismos existentes de reserva, operación y cierre.
    - Preservar las aserciones funcionales y las garantías de limpieza.
    - Mantener el aislamiento de Vitest.
    - Evitar nuevas modalidades operativas sin acreditación.

    Quedan fuera los cambios productivos, la migración de seguridad,
    Playwright, el retiro de REST y la habilitación de baterías generales.

    ## Decisions

    ### 1. Selección y acreditación

    El participante deberá estar autorizado exclusivamente para CA-1 a CA-7
    de migracion-tests-funcionales-tp4, en NODE_ENV=test.

    La acreditación deberá preceder a la carga de la suite, la aplicación,
    la construcción de pools, la preparación y la escucha HTTP.

    Se reutilizarán la barrera persistente, el canal activo, el supervisor
    y las capacidades de reserva existentes.

    No se aceptarán identificadores copiados, variables de entorno o
    conexiones exitosas como sustitutos de la acreditación efectiva.

    ### 2. Preparación del destino

    El destino deberá ser privado, descartable y autorizado según
    la decisión 56, base-testing y reserva-exclusiva-testing.

    Se verificará el catálogo de referencia de 20 productos activos,
    sus valores esperados y las mesas necesarias.

    La preparación podrá incorporar únicamente los datos autorizados
    necesarios en el destino privado, con propiedad comprobable.

    No se utilizarán reset, seed, inicializaciones globales, TRUNCATE,
    borrados masivos ni reinicios de secuencias.

    No se derivarán las expectativas funcionales de los datos observados
    ni se alterarán registros incompatibles para obtener un resultado verde.

    Se distinguirá el estado anterior a la preparación del estado de
    referencia utilizado durante cada caso.

    ### 3. Usuarios exclusivos y sesiones

    Se preservarán las garantías de tests/usuario-exclusivo.ts:
    identidad aleatoria, propiedad por ID, nombre y hash, entorno autorizado,
    destino efectivo, privilegios y comprobación de residuos.

    La incompatibilidad de la fachada reservada deberá resolverse mediante
    un adaptador o contrato revisado, sin fabricar metadatos ni eliminar
    comprobaciones del cliente efectivo.

    Cada caso utilizará usuarios y agentes independientes.

    Las sesiones propias deberán identificarse y retirarse antes de la
    baja del usuario, incluso ante errores del caso o pérdida de la
    respuesta del login.

    La propiedad no se inferirá únicamente de una cookie recibida.

    Si no puede determinarse el resultado de una escritura o la propiedad
    de una sesión, se conservará la barrera y se informará la incertidumbre.

    ### 4. Transporte HTTP

    El participante utilizará un servidor propio con escucha privada,
    dentro del recorrido acreditado.

    Los casos realizarán peticiones POST /graphql con JSON real,
    variables tipadas y cookies propias.

    Se preservarán csrfPrevention y los contratos vigentes de sesión.

    No se utilizarán endpoints REST para preparar o ejecutar los siete casos.

    Las conexiones de la aplicación deberán permanecer sujetas al
    proveedor reservado y a las capacidades de petición correspondientes.

    ### 5. Propiedad y limpieza de pedidos

    Se reutilizarán las garantías de limpieza individual integradas
    mediante el PR #196, sin trasladar su autorización específica.

    Antes de cada creación se conservará una instantánea lógica de las
    filas afectadas.

    El ID devuelto deberá registrarse antes de las restantes aserciones
    y acreditarse como perteneciente a la petición del caso.

    La limpieza utilizará SQL parametrizado y el mismo cliente acreditado
    durante la comprobación, el borrado individual y la verificación
    transaccional.

    Se retirarán únicamente los ítems y la cabecera propios.

    Se comprobará la preservación de los registros anteriores, incluso
    ante coincidencias de cliente o mesa y fallos de aserción.

    CA-7 comprobará también la recuperación exacta de los valores
    iniciales de facturación después de retirar el pedido propio.

    Ante ID ausente, propiedad dudosa o escritura incierta, no se
    realizarán borrados por cliente, mesa, prefijo ni marca.

    Se conservarán conjuntamente los errores del caso y de limpieza.

    ### 6. Integración al runner

    Se propone conservar la selección funcional explícita y la
    compatibilidad de la selección global de Node, sin incorporar
    los siete casos a Vitest ni a la batería de seguridad.

    La selección concreta, el modo efectivo y el mecanismo de delegación
    deberán acordarse expresamente antes de modificar los runners.

    No se incorporará el archivo al patrón tests/*.test.ts mientras
    no exista una entrada compatible y segura.

    No se cambiará process.env desde los casos ni se habilitarán
    modalidades heredadas sin acreditación.

    Cada selección autorizada deberá ejecutar exactamente una vez
    cada CA previsto, sin omisiones ni resultados exitosos ficticios.

    La aprobación de esta adopción no autoriza por sí sola las
    baterías generales ni otras suites.

    ### 7. Regresiones aisladas y evidencia

    Las regresiones deberán ejercitar los mecanismos reales de
    acreditación con puertos simulados, sin aplicación, red,
    PostgreSQL ni Docker reales.

    Se comprobarán rechazos previos a efectos, selección incorrecta,
    pérdida de garantías, propiedad, limpieza y cierre.

    No se admitirán dobles que confirmen siempre la acreditación.

    Se conservarán las regresiones existentes de reserva exclusiva
    y de limpieza de pedidos.

    Los cambios nuevos de infraestructura seguirán RED y GREEN auténticos.

    Los casos funcionales sobre comportamiento existente conservarán
    el primer resultado auténtico según el acuerdo previo del equipo.
    No se fabricarán fallos funcionales.

    ### 8. Validación operativa

    La ejecución real requiere integración revisada, perfil autorizado,
    custodia vigente, destino privado y selección exacta.

    Se acreditarán preparación, petición, persistencia, limpieza
    y cierre de todos los recursos.

    Se registrarán revisión, selección, entorno saneado, resultados
    individuales, código de salida y evidencia de cierre.

    El supervisor solo liberará la reserva tras confirmación positiva
    de cierre y ausencia de incertidumbre pendiente.

    Las reservas retenidas seguirán el procedimiento existente
    de recuperación supervisada.

    ## Risks / Trade-offs

    - Ampliación accidental de autorizaciones de otros consumidores.
    - Incompatibilidad entre fixtures y conexiones reservadas.
    - Pérdida de sesiones propias ante respuestas HTTP incompletas.
    - Preparación que altere datos anteriores o expectativas literales.
    - Descubrimiento automático antes de acreditar la suite.
    - Confusión entre verificación aislada y ejecución real.

    Ante contradicciones o falta de garantías se mantendrá el bloqueo
    y se elevará la decisión correspondiente al equipo.
    ## 1. Condiciones previas

    - [ ] 1.1 C presenta el commit spec independiente en PR hacia dev. Obtener revisión de B, aprobación e integración y solicitar aprobación grupal específica y documentada del posible verde inicial y de su secuencia de commits. Detenerse sin la autorización correspondiente.
    - [ ] 1.2 Antes de iniciar cualquier implementación o ejecución dependiente, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56 y que realizó las verificaciones del diseño, incluidos SQL de imagen, limpieza e identidad y privilegios efectivos antes de toda ejecución, incluso rojo.
    - [ ] 1.3 Confirmar con B y C que migracion-csrf-token-graphql entregó Query.csrfToken según sesion CA-24 a CA-29 con tipos y loaders preservados y GET temporal vigente. Revalidar rutas y numeración.
    - [ ] 1.4 Antes de cada ejecución acreditar con E el aislamiento correspondiente, incluidos grafo de importaciones, guard, entorno y restauración de Vitest. Verificar exclusividad de recursos y compatibilidad de los hooks de limpieza.

    ## 2. Preparación de pruebas por C

    Preparar un test por criterio con CA-N en el nombre. Integrar las comprobaciones de transporte con dobles cuando corresponda en los casos previstos, usando la infraestructura existente y aprobada.

    - [ ] 2.1 En tests/seguridad.test.ts agregar pruebas nuevas sesion CA-66, CA-67, CA-68, CA-69 y CA-70 para tests/helpers.ts con observación de transporte y casos reales.
    - [ ] 2.2 En tests/seguridad-sesion-cookies.test.ts adaptar sesion-cookies CA-1 y CA-2 por decisión 17. Conservar CA-3 y verificar CA-4 a CA-9.
    - [ ] 2.3 En tests/seguridad.test.ts reforzar logout de línea 574 según sesion CA-71 y alta de línea 323 según crear-pedido CA-72, con verificación de efectos y limpieza.
    - [ ] 2.4 En tests/seguridad.test.ts reforzar línea 442 según imagenes-ruta CA-73 y agregar CA-74. Contrastar tests/seguridad-imagenes-ruta.test.ts CA-1 a CA-12.
    - [ ] 2.5 En tests/seguridad.test.ts reforzar líneas 648 y 667 según administracion CA-75 y CA-76 con doble calibrado. Preservar tests/seguridad-probar-conexion.test.ts y tests/seguridad-administracion-graphql.test.ts.
    - [ ] 2.6 Preparar limpieza por caso antes de crear recursos, registrar ids antes de aserciones, recuperar altas sin id solo con propiedad inequívoca y hacer fallar el caso ante residuos o errores según el diseño. Verificar estado lógico sin reiniciar secuencias ni usar limpieza global.

    ## 3. Ejecución, clasificación y commit de pruebas

    - [ ] 3.1 Ejecutar selectivamente los tests CA-N autorizados. Clasificar CA-66 a CA-70 nuevos, CA-1/2 adaptados por PR y CA-71 a CA-76 de regresión según resultados reales. Registrar rojo contractual, verde inicial o ejecución inválida y su evidencia. No fabricar fallos ni debilitar controles.
    - [ ] 3.2 Confirmar aprobación específica para cada excepción aplicable. Separar el commit test (rojo) de los verdes iniciales según la secuencia aprobada, sin exigir fallos en todos los CA ni commits vacíos.

    ## 4. Implementación posterior de auxiliares

    - [ ] 4.1 Tras el commit de pruebas implementar en tests/helpers.ts y consumidores el lector común CA-66 a CA-70. Sustituir el lector local y los GET de cookies. Exigir sesión y token antes de escribir, separar anónimos explícitos y preservar negativos deliberados y aserciones aprobadas.
    - [ ] 4.2 Verificar verde selectivo de CA-1 a CA-3 y CA-66 a CA-76, regresiones indirectas, tipado y limpieza. Commit feat separado y refactor solo si corresponde.

    ## 5. Coordinación y cierre

    - [ ] 5.1 C coordina con D y B la reconciliación de contratos de frontend y verifica evidencia de sesion CA-30 y CA-31 del change de migración.
    - [ ] 5.2 Repetir inventario de rutas, HTML, auxiliares, fixtures, scripts, documentación y clientes. Entregar a B y D evidencia de cero consumidores pendientes antes de habilitar el retiro.
    - [ ] 5.3 Verificar que el change de migración ejecutó su propio CA-32 después de las precondiciones y que CA-24 a CA-31 siguen verdes. No implementar aquí el retiro.
    - [ ] 5.4 Con E en entorno autorizado confirmar npm test, npm run test:seguridad y npm run check:security en verde con ✔, sin residuos. Registrar evidencia integral compartida y revisar validación, permisos y errores.
    - [ ] 5.5 Documentar resultados, validar estrictamente, comprobar consolidación de imagenes-ruta y secuencia de archivo con sesion, marcar solo con evidencia y archivar conforme a OpenSpec.
    ✓ • 192ms

## Activity

    $ git show feat/infra-reserva-compartida-impl:tests/usuario-exclusivo.ts; git diff HEAD...feat/infra-reserva-compartida-impl -- src/testing/proveedor-conexiones-reservadas.ts
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
    import { sesiones } from '../src/middleware/sesion';
    import { validarEntornoTesting } from '../src/testing/arranque';
    import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
    import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
    import type { Rol } from '../src/tipos';

    type Identidad = { id: number; username: string };
    type UsuarioExclusivo = Readonly<Identidad & { password: string }>;

    async function conConexionVerificada(operacion: (cliente: PoolClient) => Promise<void>) {
      const { host, database, usuario } = validarEntornoTesting(process.env);
      const port = Number(process.env.DB_PORT);
      function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' | 'database' | 'user'>) {
        if (destino.host !== host || destino.port !== port ||
            destino.database !== database || destino.user !== usuario) {
          throw new Error('Destino de pruebas no autorizado.');
        }
      }

      comprobarDestino(pool.options);
      const cliente = await pool.connect();
      let descartar = true;
      try {
        comprobarDestino(cliente);
        await verificarPrivilegiosTesting(cliente, database, usuario);
        await operacion(cliente);
        descartar = false;
      } finally {
        cliente.release(descartar);
      }
    }

    // Los errores de PostgreSQL pueden incluir la fila completa en detail.
    function errorDeFixture(error: unknown, etapa: string, reservado: boolean): unknown {
      const esErrorDelDriver = (causa: unknown) => causa instanceof Error && ('code' in causa || 'detail' in causa);
      return esErrorDelDriver(error) || (reservado && error instanceof Error && esErrorDelDriver(error.cause))
        ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
        : error;
    }

    /** El caso retira sus dependencias antes de devolver el control. Con reserva, la fixture retira las sesiones propias. */
    export async function conUsuarioExclusivo(
      rol: Rol,
      caso: (usuario: UsuarioExclusivo) => Promise<void>,
      opciones?: Readonly<{ uuid: string }>
    ): Promise<void> {
      let username: string;

      if (opciones === undefined) {
        username = 'fx_' + randomBytes(14).toString('hex');
      } else {
        const formatoUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

        if (
          typeof opciones !== 'object' ||
          opciones === null ||
          Array.isArray(opciones) ||
          typeof opciones.uuid !== 'string' ||
          opciones.uuid.length !== 36 ||
          !formatoUuid.test(opciones.uuid)
        ) {
          throw new Error('UUID externo de prueba inválido.');
        }

        username = 'fx_' + opciones.uuid;
      }

      if (username.length > 39) {
        throw new Error('Longitud de la marca de prueba inválida.');
      }
      const password = randomBytes(24).toString('base64url');
      const hash = await bcrypt.hash(password, 12);
      const reserva = obtenerAccesoFixtureUsuario(pool);
      const errores: unknown[] = [];
      let id: number | undefined;
      let altaIntentada = false;
      let altaSinIdentidad = false;
      let motivoLimpieza: 'limpieza-pendiente' | 'propiedad-dudosa' = 'limpieza-pendiente';

      async function ejecutarFase(
        finalidad: 'preparacion' | 'limpieza', operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
      ) {
        if (!reserva) return conConexionVerificada(operar);
        const { host, database, usuario } = validarEntornoTesting(process.env);
        await reserva.conConsultas(finalidad, { host, database, usuario, port: Number(process.env.DB_PORT) }, operar);
      }

      function retener(motivo: 'escritura-incierta' | typeof motivoLimpieza) {
        try {
          reserva?.retener(motivo);
        } catch {
          errores.push(new Error('No se pudo confirmar la retención de la reserva de pruebas.'));
        }
      }

      async function crear(cliente: ConexionFixtureUsuario) {
        const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
        if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');

        altaIntentada = true;
        const alta = await cliente.query<{ id: number }>(
          `INSERT INTO usuarios (username, password, rol, nombre)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [username, hash, rol, 'Usuario de prueba']
        );
        if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0]?.id)) {
          altaSinIdentidad = true;
          throw new Error('Alta sin identificador inequívoco.');
        }
        id = alta.rows[0].id;
      }

      function retirarSesionesPropias(propia: Identidad) {
        const propias: string[] = [];
        // Revisar el almacén completo antes de tocar una sesión.
        for (const [sid, { usuario }] of sesiones) {
          const coincideId = usuario.id === propia.id;
          const coincideUsername = usuario.username === propia.username;
          if (coincideId !== coincideUsername) {
            motivoLimpieza = 'propiedad-dudosa';
            throw new Error('No se pudo confirmar la propiedad de una sesión del usuario de prueba.');
          }
          if (coincideId && coincideUsername) propias.push(sid);
        }

        for (const sid of propias) {
          if (!sesiones.delete(sid)) {
            throw new Error('No se confirmó la retirada de una sesión del usuario de prueba.');
          }
        }
        for (const { usuario } of sesiones.values()) {
          if (usuario.id === propia.id || usuario.username === propia.username) {
            throw new Error('Quedaron sesiones del usuario de prueba después de la limpieza.');
          }
        }
      }

      async function limpiar(cliente: ConexionFixtureUsuario) {
        // En la recuperación histórica el hash con sal propia distingue el alta de una inserción concurrente.
        const { rows } = await cliente.query<Identidad>(
          'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
          [username, hash]
        );
        const propia = rows[0];
        if (rows.length !== 1 || !propia || !Number.isSafeInteger(propia.id) ||
            propia.username !== username || (id !== undefined && propia.id !== id)) {
          motivoLimpieza = 'propiedad-dudosa';
          throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
        }
        if (reserva) retirarSesionesPropias(propia);
        const baja = await cliente.query(
          'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3',
          [propia.id, username, hash]
        );
        const residuos = await cliente.query(
          'SELECT id FROM usuarios WHERE id = $1 OR username = $2', [propia.id, username]
        );
        if (baja.rowCount !== 1 || residuos.rows.length) {
          throw new Error('No se confirmó la eliminación del usuario de prueba.');
        }
      }

      try {
        try {
          await ejecutarFase('preparacion', crear);
        } catch (error) {
          // Una violación de unicidad confirma que el INSERT no creó una fila.
          if (!reserva && error instanceof Error && 'code' in error && error.code === '23505') {
            altaIntentada = false;
          }
          errores.push(errorDeFixture(error, 'alta', reserva !== undefined));
          if (altaSinIdentidad) retener('escritura-incierta');
        }
        if (id !== undefined && !errores.length) await caso({ id, username, password });
      } catch (error) {
        errores.push(error);
      } finally {
        if (reserva ? id !== undefined : altaIntentada) {
          try {
            await ejecutarFase('limpieza', limpiar);
          } catch (error) {
            errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
            retener(motivoLimpieza);
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
    }
    diff --git a/src/testing/proveedor-conexiones-reservadas.ts b/src/testing/proveedor-conexiones-reservadas.ts
    index 0cd272d..80b8e00 100644
    --- a/src/testing/proveedor-conexiones-reservadas.ts
    +++ b/src/testing/proveedor-conexiones-reservadas.ts
    @@ -39,20 +39,47 @@ export interface InstalacionProveedorReservado {
       adquirir(): Promise<ClienteProveedorReservado>;
     }

    -let proveedor: Pool | undefined;
    +type PropositoFixtureUsuario = 'preparacion' | 'limpieza';
    +type DestinoFixtureUsuario = { host: string; port: number; database: string; usuario: string };
    +type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
    +
    +export interface ConexionFixtureUsuario {
    +  query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]): Promise<QueryResult<Fila>>;
    +}
    +
    +interface AccesoFixtureUsuario {
    +  conConsultas(
    +    proposito: PropositoFixtureUsuario,
    +    entorno: DestinoFixtureUsuario,
    +    operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    +  ): Promise<void>;
    +  retener(motivo: MotivoRetencion): void;
    +}
    +
    +let proveedor: { pool: Pool; fixtureUsuario: AccesoFixtureUsuario } | undefined;
     let rutaFijada = false;

     export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
       if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
    -  proveedor = crearPoolReservado(instalacion);
    +  proveedor = construirProveedorReservado(instalacion);
     }

     export function fijarProveedorReservado(): Pool | undefined {
       rutaFijada = true;
    -  return proveedor;
    +  return proveedor?.pool;
    +}
    +
    +export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    +  if (!proveedor) return undefined;
    +  if (!rutaFijada || pool !== proveedor.pool) throw new Error('El pool no corresponde a la reserva de pruebas fijada.');
    +  return proveedor.fixtureUsuario;
     }

     export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    +  return construirProveedorReservado(instalacion).pool;
    +}
    +
    +function construirProveedorReservado(instalacion: InstalacionProveedorReservado) {
       const { puertos, proposito } = instalacion;
       const contexto: ContextoOperaciones = Object.freeze({
         ...instalacion.contexto,
    @@ -65,6 +92,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
       const perdida = AbortSignal.any([sesion.perdida, revocacion.signal]);
       const prestamos = new Set<{ cerrar(): Promise<void> }>();
       let cerrado = false;
    +  let barreraRetenida = false;

       function revocar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
         if (revocacion.signal.aborted) return;
    @@ -72,13 +100,18 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
         sesion.invalidar(motivo);
       }

    +  function retenerBarrera(motivo: MotivoRetencion): void {
    +    puertos.retenerBarrera(motivo);
    +    barreraRetenida = true;
    +  }
    +
       const guarda = crearGuardaOperaciones(contexto, {
         sesion: {
           perdida,
           comprobar: solicitud => sesion.comprobar(solicitud),
           invalidar: revocar,
         },
    -    retenerBarrera: motivo => puertos.retenerBarrera(motivo),
    +    retenerBarrera,
         diagnosticar: codigo => puertos.diagnosticar(codigo),
       });

    @@ -86,7 +119,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
         if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
       }

    -  async function acreditar(): Promise<void> {
    +  async function acreditar(...propositos: PropositoOperacion[]): Promise<void> {
         exigirVigencia();
         let acreditado: boolean;
         try {
    @@ -99,11 +132,14 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
           throw new Error('No se pudo acreditar el participante de pruebas.');
         }
         exigirVigencia();
    -    if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
    +    if (propositos.some(operacion => !contexto.capacidades.includes(operacion))) {
    +      throw new Error('La operación no está autorizada en esta reserva.');
    +    }
       }

    -  async function adquirir(via: FuenteConexionReservada['via']) {
    -    await acreditar();
    +  async function adquirir(via: FuenteConexionReservada['via'], propositoFixture?: PropositoFixtureUsuario) {
    +    const finalidad = propositoFixture ?? proposito;
    +    await acreditar(finalidad);
         exigirVigencia();
         let efectivo: ClienteProveedorReservado;
         try {
    @@ -128,7 +164,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
           if (requiereReversion) {
             try {
               revocar('actividad');
    -          puertos.retenerBarrera('escritura-incierta');
    +          retenerBarrera('escritura-incierta');
             }
             finally { efectivo.liberar(true); }
             return;
    @@ -141,7 +177,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
             liberarUnaVez(false);
           } catch {
             try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
    -        try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    +        try { retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
             throw new Error('No se pudo devolver la conexión reservada.');
           }
         }
    @@ -164,6 +200,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
           query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
           async enviar(operacion) {
             if (!envio) throw new Error('No hay una operación reservada activa.');
    +        if (propositoFixture) exigirVigencia();
             return envio(operacion);
           },
           async devolver(descartar) {
    @@ -181,7 +218,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
             if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
             activa = true;
             try {
    -          if (via !== 'pool-directo') await acreditar();
    +          if (via !== 'pool-directo') await acreditar(finalidad);
               exigirVigencia();
               let resultado: QueryResult<Fila> | undefined;
               let causa: unknown;
    @@ -194,7 +231,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
                   throw error;
                 }
               };
    -          const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
    +          const estado = await guarda.ejecutar({ proposito: finalidad, sql, parametros: valores }, {
                 via,
                 async adquirir() { return adaptado; },
               });
    @@ -227,14 +264,45 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
         return Object.freeze({ query, release: solicitarLiberacion });
       }

    +  async function consultaDirecta<Fila extends QueryResultRow>(
    +    sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
    +  ): Promise<QueryResult<Fila>> {
    +    const valores = [...parametros];
    +    const prestado = await adquirir('pool-directo', propositoFixture);
    +    return prestado.query<Fila>(sql, valores);
    +  }
    +
    +  const fixtureUsuario: AccesoFixtureUsuario = {
    +    async conConsultas(finalidad, entorno, operar) {
    +      await acreditar('preparacion', 'limpieza');
    +      if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
    +          entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
    +        throw new Error('Destino de pruebas no autorizado.');
    +      }
    +      let faseActiva = true;
    +      try {
    +        await operar({
    +          async query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]) {
    +            if (!faseActiva) throw new Error('La fase de consultas del usuario de prueba ya finalizó.');
    +            return consultaDirecta<Fila>(sql, parametros, finalidad);
    +          },
    +        });
    +      } finally {
    +        faseActiva = false;
    +      }
    +      exigirVigencia();
    +    },
    +    retener(motivo) {
    +      if (!barreraRetenida) retenerBarrera(motivo);
    +    },
    +  };
    +
       const fachada = Object.assign(new EventEmitter(), {
         async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
           if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
             throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
           }
    -      const valores = [...parametros];
    -      const prestado = await adquirir('pool-directo');
    -      return prestado.query<Fila>(sql, valores);
    +      return consultaDirecta<Fila>(sql, parametros);
         },
         async connect() {
           if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
    @@ -248,5 +316,5 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):

       // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
       // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
    -  return fachada as unknown as Pool;
    +  return { pool: fachada as unknown as Pool, fixtureUsuario };
     }
    ✓ • 207ms

## Activity

    $ Get-Content -Encoding utf8 scripts/testing/bootstrap-reserva.ts,scripts/testing/participante-pedidos.ts,tests/adopcion-reserva-pedidos.ts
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

    function configuracionReservadaValida(entrada: EntradaRunner, politica: PoliticaEntrada): boolean {
      const { entorno, heredado, seleccion, precargas } = entrada;
      const aprobado = politica.entornoReservado;
      if (entorno.NODE_ENV !== 'test' || !identificadorExplicito(entorno.DB_NAME) ||
          !listaExplicita(seleccion) || seleccion.length === 0 || !listaExplicita(politica.seleccionReservada) ||
          !mismaSeleccion(politica.seleccionReservada, seleccion) || !listaExplicita(precargas) ||
          !listaExplicita(politica.precargasPermitidas) ||
          !precargas.every(precarga => politica.precargasPermitidas.includes(precarga))) return false;

      const clavesAprobadas = Object.keys(aprobado);
      if (Object.keys(entorno).length !== clavesAprobadas.length || !clavesAprobadas.every(clave =>
        Object.hasOwn(entorno, clave) && typeof aprobado[clave] === 'string' && entorno[clave] === aprobado[clave] &&
        !configuracionDeCarga.test(clave))) return false;

      return Object.entries(heredado).every(([clave, valor]) => {
        if (valor === undefined) return true;
        if (configuracionDeCarga.test(clave)) return false;
        const claveAprobada = clavesAprobadas.find(nombre => nombre.toUpperCase() === clave.toUpperCase());
        if (claveAprobada !== undefined) return claveAprobada === clave && valor === aprobado[claveAprobada];
        return !configuracionDeDestino.test(clave);
      });
    }

    export async function ejecutarEntrada(
      entrada: EntradaRunner,
      politica: PoliticaEntrada,
      lanzar: (configuracion: Lanzamiento) => Promise<SalidaBootstrap>,
    ): Promise<SalidaBootstrap> {
      try {
        const { recorrido, entorno, seleccion, precargas } = entrada;
        switch (recorrido) {
          case 'reservado':
            if (!configuracionReservadaValida(entrada, politica)) return { codigoSalida: 1 };
            break;
          case 'historico':
          case 'aislado':
            break;
          default:
            return { codigoSalida: 1 };
        }
        return await lanzar({ recorrido, entorno: { ...entorno }, seleccion: [...seleccion], precargas: [...precargas] });
      } catch {
        return { codigoSalida: 1 };
      }
    }
    import { resolve } from 'node:path';
    import { run } from 'node:test';
    import { finished } from 'node:stream/promises';
    import { Server } from 'node:http';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import { arrancarPedidosReservados, obtenerReservaPedidos } from '../../tests/adopcion-reserva-pedidos';
    import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';
    import { coincideSeleccionPiloto, seleccionPedidosDocker } from './supervisor-piloto-docker';
    import { conTransportePostgresReservado } from './transporte-postgres-reservado';

    const archivo = resolve(__dirname, '../../tests/pedidos.test.ts');
    const esperados = [
      { nombre: 'CA-19: REST acepta 100 unidades y calcula el total', nivel: 1 },
      { nombre: 'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', nivel: 1 },
      { nombre: 'sin mesa', nivel: 2 },
      { nombre: 'sin cliente', nivel: 2 },
    ] as const;

    export async function ejecutarCasosPedidos(signal: AbortSignal): Promise<void> {
      const errores: unknown[] = [];
      const pendientes = new Set(esperados);
      let gruposOmitidos = 0;
      let gruposEjecutados = 0;
      // La suite histórica se registra omitida en el mismo proceso que instaló la guarda.
      const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
      eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
      eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
        if (details.type === 'suite' && name === 'Pedidos' && nesting === 0 && !todo) {
          if (skip) gruposOmitidos++;
          else gruposEjecutados++;
          return;
        }
        const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
        if (details.type === 'suite' || !esperado || skip || todo || !pendientes.delete(esperado)) {
          errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
        }
      });
      const fin = finished(eventos, { cleanup: true });
      eventos.resume();
      // Con isolation: 'none', Node cierra el stream en beforeExit. El IPC
      // sigue operativo, pero su listener no debe impedir llegar a beforeExit.
      // Cada autorización pendiente conserva su propio temporizador referenciado.
      const canal = process.channel;
      canal?.unref();
      try {
        await fin;
      } finally {
        if (process.connected) canal?.ref();
      }
      signal.throwIfAborted();
      if (pendientes.size || gruposOmitidos !== 1 || gruposEjecutados !== 1) {
        errores.push(new Error('La selección reservada de pedidos quedó incompleta.'));
      }
      if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
    }

    const muffin = ['Muffin de chocolate', 'pasteleria', true, 2500] as const;
    const insertarMuffin = `INSERT INTO public.productos (nombre, tipo, activo, precio_base)
      SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM public.productos)
      RETURNING id`;
    const borrarMuffin = `DELETE FROM public.productos
      WHERE id = $1 AND nombre = $2 AND tipo = $3 AND activo = $4 AND precio_base = $5
      RETURNING id`;

    async function ejecutarHttpReservado(signal: AbortSignal): Promise<void> {
      const escuchar = Server.prototype.listen;
      const escucharEnLoopback: (this: Server, puerto: number, host: string) => Server = escuchar;
      const abiertos = new Set<Server>();
      const errores: unknown[] = [];
      let iniciados = 0;
      // Supertest 7.3.2 pide loopback y un puerto efímero. En este proceso solo se
      // permite ese bind y se exige evidencia de cierre de cada servidor abierto.
      Server.prototype.listen = function (this: Server, ...argumentos: unknown[]) {
        signal.throwIfAborted();
        if (argumentos.length !== 2 || argumentos[0] !== 0 || argumentos[1] !== '127.0.0.1') {
          throw new Error('El listener HTTP de pedidos requiere loopback privado.');
        }
        abiertos.add(this);
        this.once('close', () => abiertos.delete(this));
        this.once('error', error => { errores.push(error); });
        this.once('listening', () => {
          const direccion = this.address();
          if (!direccion || typeof direccion === 'string' || direccion.address !== '127.0.0.1' || direccion.port <= 0) {
            errores.push(new Error('No se acreditó la dirección del listener de pedidos.'));
            this.close();
          }
          iniciados++;
        });
        return escucharEnLoopback.call(this, 0, '127.0.0.1');
      };
      try {
        await ejecutarCasosPedidos(signal);
        if (!iniciados || abiertos.size) errores.push(new Error('No se confirmó el ciclo de escucha HTTP de pedidos.'));
      } catch (error) {
        errores.push(error);
      } finally {
        Server.prototype.listen = escuchar;
        await Promise.all([...abiertos].map(servidor => new Promise<void>(resolver => {
          servidor.close(error => { if (error) errores.push(error); resolver(); });
          servidor.closeAllConnections();
        })));
      }
      if (errores.length) throw new AggregateError(errores, 'Falló la escucha privada o el cierre de pedidos.');
    }

    export async function ejecutarParticipantePedidos(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
      autorizarEscucha: () => Promise<boolean>,
    ): Promise<void> {
      if (!coincideSeleccionPiloto(seleccionPedidosDocker, entrada.solicitud.seleccion, entrada.solicitud.capacidades)) {
        throw new Error('Selección operativa de pedidos no autorizada.');
      }
      const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
      const salida = await arrancarPedidosReservados(entrada, canal, instalacion, async () => {
        const reserva = obtenerReservaPedidos();
        const { preparacion } = reserva;
        if (!preparacion) throw new Error('Falta la conexión de preparación autorizada.');
        const errores: unknown[] = [];
        let id: number | undefined;
        let poolPeticion: Awaited<typeof import('../../src/db')>['pool'] | undefined;
        try {
          const alta = await preparacion.query<{ id: number }>(insertarMuffin, [...muffin]);
          if (alta.rowCount !== 1 || alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id) || alta.rows[0].id <= 0) {
            throw new Error('No se acreditó la preparación individual del Muffin de chocolate.');
          }
          id = alta.rows[0].id;
          await reserva.verificar();
          if (!await autorizarEscucha()) throw new Error('No se autorizó la escucha privada de pedidos.');
          signal.throwIfAborted();
          poolPeticion = (await import('../../src/db')).pool;
          await ejecutarHttpReservado(signal);
        } catch (error) {
          errores.push(error);
        }
        try {
          if (id !== undefined) {
            await reserva.verificar();
            const baja = await reserva.limpieza.query<{ id: number }>(borrarMuffin, [id, ...muffin]);
            if (baja.rowCount !== 1 || baja.rows.length !== 1 || baja.rows[0].id !== id) {
              throw new Error('No se confirmó el retiro del producto propio de pedidos.');
            }
            await reserva.verificar();
          }
        } catch (error) {
          errores.push(error);
        }
        try { await poolPeticion?.end(); } catch (error) { errores.push(error); }
        if (errores.length) throw new AggregateError(errores, 'Falló la ejecución reservada o la limpieza de pedidos.');
      });
      if (salida.codigoSalida !== 0) throw new Error('No se acreditó el participante de pedidos.');
    }

    export async function ejecutarParticipantePedidosPostgres(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      inventario: Readonly<InventarioDocker>,
      password: string,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir' | 'contexto'> & {
        contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
      },
      autorizarEscucha: () => Promise<boolean>,
    ): Promise<void> {
      await conTransportePostgresReservado(inventario, password, {
        ...instalacion,
        contexto: { ...instalacion.contexto, capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'] },
      }, acreditada => ejecutarParticipantePedidos(entrada, canal, acreditada, autorizarEscucha));
    }
    import { arrancarParticipante, type EntradaParticipante, type CanalParticipante } from '../scripts/testing/bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../src/testing/proveedor-conexiones-reservadas';

    type Adopcion = {
      verificar(): Promise<void>;
      preparacion?: ReturnType<typeof crearPoolReservado>;
      persistencia: ReturnType<typeof crearPoolReservado>;
      limpieza: ReturnType<typeof crearPoolReservado>;
      retener(motivo: 'escritura-incierta' | 'propiedad-dudosa'): void;
    };

    let actual: Adopcion | undefined;

    export function seleccionReservadaPedidos(): boolean {
      return actual !== undefined;
    }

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
      const [lectura, preparacion, escucha] = esperado.capacidades;
      const operativo = esperado.capacidades.length === 3 && lectura === 'leer' &&
        preparacion === 'preparar' && escucha === 'escuchar';
      const propositos = ['peticion', 'persistencia', 'limpieza'] as const;
      if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
          (!operativo && (esperado.capacidades.length !== 1 || lectura !== 'leer')) ||
          contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
          contexto.destino.instancia !== esperado.destino.instancia || contexto.destino.base !== esperado.destino.base ||
          contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
          contexto.capacidades.length !== (operativo ? 4 : 3) ||
          (operativo && !contexto.capacidades.includes('preparacion')) ||
          !propositos.every(p => contexto.capacidades.includes(p))) {
        return { codigoSalida: 1 } as const;
      }
      const perdida = AbortSignal.any([canal.desconexion, puertos.sesion.perdida]);
      async function verificar() {
        if (perdida.aborted || !await instalacion.acreditarParticipante(contexto) || perdida.aborted) {
          throw new Error('Se perdió la reserva exclusiva de pedidos.');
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
            preparacion: operativo ? crearPoolReservado({ ...base, proposito: 'preparacion' }) : undefined,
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
        for (const pool of [recorrido.preparacion, recorrido.persistencia, recorrido.limpieza]) {
          try { await pool?.end(); }
          catch (error) {
            errores.push(error);
            try { recorrido.retener('escritura-incierta'); }
            catch (retencion) { errores.push(retencion); }
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'Falló el recorrido reservado de pedidos o su cierre.');
      return salida;
    }
    ✓ • 248ms

## Activity

    $ rg -n 'csrfToken|sesiones|fijarProveedorReservado|mkdir|uploadsDir|inicializar|listen' src/app.ts src/db.ts src/config.ts src/graphql/contexto.ts src/middleware/sesion.ts src/routes/auth.routes.ts; rg -n 'propiedad|cierre|incierta|capacidad' openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md; rg -n 'pendiente|selecci|docker|CA-' openspec/changes/adopcion-reserva-migracion-funcional-tp4/design.md
    src/graphql/contexto.ts:15:  csrfToken: string | null;
    src/graphql/contexto.ts:31:    csrfToken: sesion?.csrfToken ?? null,
    src/routes/auth.routes.ts:86:    csrfToken: sesion.csrfToken,
    src/routes/auth.routes.ts:87:    token: sesion.csrfToken,
    src/config.ts:37:  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'),
    src/middleware/sesion.ts:2: * Gestión de sesiones.
    src/middleware/sesion.ts:5: * FALLA — Gestión de sesiones insegura (Autenticación insegura)
    src/middleware/sesion.ts:13: * 3. Las sesiones NO expiran nunca.
    src/middleware/sesion.ts:31:export const sesiones = new Map<string, Sesion>();
    src/middleware/sesion.ts:72:  const csrfToken = crypto.randomBytes(32).toString("hex");
    src/middleware/sesion.ts:74:  sesiones.set(id, {
    src/middleware/sesion.ts:76:    csrfToken,
    src/middleware/sesion.ts:99:  const sesion = sesiones.get(id);
    src/middleware/sesion.ts:104:    sesiones.delete(id);
    src/middleware/sesion.ts:115:  if (id) sesiones.delete(id);
    src/middleware/sesion.ts:118:/** Cierra todas las sesiones de un usuario, por ejemplo al cambiarle el rol (dec. 44). */
    src/middleware/sesion.ts:120:  for (const [sid, sesion] of sesiones) {
    src/middleware/sesion.ts:121:    if (sesion.usuario.id === usuarioId) sesiones.delete(sid);
    src/db.ts:3:import { fijarProveedorReservado } from './testing/proveedor-conexiones-reservadas';
    src/db.ts:5:export const pool = fijarProveedorReservado() ?? new Pool({
    src/app.ts:101:  app.use('/uploads', express.static(config.uploadsDir));
    35:- **THEN** recibe una acreditación para su destino, modo y capacidades y puede cargar su ruta autorizada en ese orden
    36:- **AND** otro proceso, canal o capacidad queda denegado sin efecto, aun si conoce el identificador de ejecución.
    68:#### Scenario: CA-9 Continuidad y capacidades del recorrido
    79:- **THEN** la infraestructura invalida las acreditaciones afectadas y bloquea ese despacho y las limpiezas que necesiten la reserva, incluidas las originadas por una petición o un hook de cierre
    84:- **GIVEN** un error del caso y un recurso cuya propiedad no está acreditada, o una escritura ya enviada cuyo resultado no se pudo conocer tras perder garantías
    92:El runner SHALL supervisar la ejecución desde la primera admisión hasta el cierre de todos sus recursos. MUST bloquear nuevas admisiones si falla la comprobación de cierre, propiedad de la marca o recuperación segura.
    96:- **GIVEN** un recorrido finalizado con propiedad y resultado determinados y con servidor, procesos hijos, pools o clientes registrados
    97:- **WHEN** el supervisor drena el recorrido y recibe evidencia de cierre de los procesos y sus descendientes, listeners y conexiones, incluidos los backends identificados
    98:- **THEN** bloquea nuevo trabajo, libera su bloqueo, confirma el cierre de la sesión de control y retira su marca persistente en ese orden
    101:#### Scenario: CA-13 Descendiente o conexión sin cierre acreditado
    103:- **GIVEN** un intento de cierre cuyo hijo directo terminó, pero un descendiente, listener, pool, backend o sesión de control sigue pendiente o sin evidencia concluyente
    104:- **WHEN** vence el plazo de cierre, cae el supervisor o el bloqueo de sesión se pierde y se intenta una nueva invocación
    106:- **AND** solo la recuperación autorizada con evidencia de cierre y resolución de residuos o descarte del destino puede levantar la retención. El cierre del hijo, una instantánea vacía o el vencimiento de un plazo no la levantan por sí solos.
    115:- **WHEN** se evalúan admisión, importación, operación, pérdida y cierre con dobles
    4:complementarios que cubren ocho equivalencias históricas pendientes.
    7:y la adopción operativa de CA-19 y CA-20 de pedidos.
    10:antecedentes, pero sus selecciones no autorizan esta suite.
    30:El participante deberá estar autorizado exclusivamente para CA-1 a CA-7
    72:Cada caso utilizará usuarios y agentes independientes.
    118:CA-7 comprobará también la recuperación exacta de los valores
    128:Se propone conservar la selección funcional explícita y la
    129:compatibilidad de la selección global de Node, sin incorporar
    132:La selección concreta, el modo efectivo y el mecanismo de delegación
    141:Cada selección autorizada deberá ejecutar exactamente una vez
    153:Se comprobarán rechazos previos a efectos, selección incorrecta,
    170:custodia vigente, destino privado y selección exacta.
    175:Se registrarán revisión, selección, entorno saneado, resultados
    179:de cierre y ausencia de incertidumbre pendiente.
    ✓ • 130ms

## Activity

    $ $OutputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new(); $s=Get-Content -Encoding utf8 tests/seguridad.test.ts; $s[28..104]; $s[437..495]; $s[639..685]; $s=Get-Content -Encoding utf8 tests/seguridad-sesion-cookies.test.ts; $s[48..143]; Get-Content -Encoding utf8 tests/entorno-seguridad.ts
    import { test, before, after, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import crypto from 'node:crypto';
    import request from 'supertest';
    import fs from 'fs';
    import path from 'path';

    import * as db from '../src/db';
    import { sesiones } from '../src/middleware/sesion';
    import {
      app,
      agente,
      prepararBase,
      login,
      productoPorNombre,
      crearUsuarioDePrueba,
      cookieCruda,
      MARCA_PRUEBA,
      limpiarDatosDePrueba,
    } from './helpers';
    import type { Pedido, PedidoItem, ProductoConPrecio } from '../src/tipos';

    /** Cuerpo JSON de una petición. */
    type Cuerpo = Record<string, unknown>;

    /** Cualquier cliente HTTP que sepa hacer un GET (agente o `conSesion`). */
    interface ClienteGet {
      get(url: string): PromiseLike<request.Response>;
    }

    interface InfoCsrf {
      token: string;
      cookies: string;
    }

    /**
     * Limpia los datos que dejaron corridas anteriores de la batería.
     *
     * Importa: sobre la versión vulnerable, la batería crea pedidos con total
     * negativo y con total `NaN` (el `NaN` envenena cualquier `SUM` de la base y
     * hace fallar los tests funcionales de facturación). La batería tiene que
     * dejar la base como la encontró.
     */
    before(async () => {
      await limpiarDatosDePrueba();
    });

    /* ------------------------------- utilidades ------------------------------ */

    /**
     * Construye una cabecera Cookie con todas las cookies de una respuesta.
     * Sirve para el patrón double-submit del token anti-CSRF: la cookie `csrf`
     * tiene que viajar junto con el token.
     */
    function cookiesDe(res: request.Response): string {
      const setCookie = (res.headers['set-cookie'] as unknown as string[] | undefined) || [];
      return setCookie.map((c) => c.split(';')[0]).join('; ');
    }

    /** Une dos cabeceras Cookie sin repetir cookies. */
    function unirCookies(a?: string, b?: string): string {
      const partes = `${a || ''}; ${b || ''}`.split(';').map((s) => s.trim()).filter(Boolean);
      const vistas = new Set<string>();
      const unicas: string[] = [];
      for (const p of partes) {
        const nombre = p.split('=')[0];
        if (vistas.has(nombre)) continue;
        vistas.add(nombre);
        unicas.push(p);
      }
      return unicas.join('; ');
    }

    /**
     * Busca el token anti-CSRF en las rutas habituales o en un input hidden.
     * Devuelve { token, cookies } o null.
     */
          );
        }
      });

      test('no se aceptan archivos ejecutables ni se escribe fuera de uploads', async () => {
        await crearUsuarioDePrueba('sec_upload', 'Sec_Clave_2024!', 'admin');
        const { cookies } = await autenticar('sec_upload', 'Sec_Clave_2024!');
        const info = await obtenerTokenCsrf(conSesion(cookies));
        const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));
        const token = info ? info.token : '';

        const contenido = Buffer.from('<script>alert(1)</script>').toString('base64');

        const res = await http
          .post('/api/admin/imagenes', { nombre: 'prueba.html', contenidoBase64: contenido })
          .set('X-CSRF-Token', token);

        if (res.status === 200) {
          assert.ok(
            !/\.html?($|\?)/i.test(res.body.url || ''),
            `Se aceptó un archivo .html y se sirvió como ${res.body.url}: se puede ejecutar HTML desde el propio origen.`
          );
          assert.ok(
            !/\.\./.test(res.body.url || ''),
            `La URL de la subida contiene rutas relativas: ${res.body.url}`
          );
        } else {
          assert.ok(
            res.status >= 400 && res.status < 500,
            `La API respondió ${res.status} en vez de rechazar el archivo.`
          );
        }

        // Path traversal: el nombre del cliente no puede escribir fuera de uploads.
        const nombreMalicioso = '../../pwned-prueba.html';
        await http
          .post('/api/admin/imagenes', {
            nombre: nombreMalicioso,
            contenidoBase64: contenido,
          })
          .set('X-CSRF-Token', token);

        const posibles = [
          path.join(__dirname, '..', '..', 'pwned-prueba.html'),
          path.join(__dirname, '..', '..', '..', 'pwned-prueba.html'),
          path.join(path.sep, 'pwned-prueba.html'),
        ];
        for (const destino of posibles) {
          assert.ok(
            !fs.existsSync(destino),
            `La subida con path traversal escribió fuera de la carpeta uploads: ${destino}`
          );
        }
      });
    });

    /* ====================== 5. AUTENTICACIÓN Y SESIONES ====================== */

    describe('Seguridad · Autenticación y sesiones', () => {
      before(async () => {
        await prepararBase();
      });

      after(async () => {
        await limpiarDatosDePrueba();
      });

      test('el endpoint de conexión NO ejecuta el comando inyectado', async () => {
        await crearUsuarioDePrueba('sec_cmd', 'Sec_Clave_2024!', 'admin');
        const { cookies } = await autenticar('sec_cmd', 'Sec_Clave_2024!');
        const info = await obtenerTokenCsrf(conSesion(cookies));
        const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));

        const marcador = 'INYECCION_DETECTADA';
        const res = await http
          .post('/api/admin/probar-conexion', { host: `127.0.0.1; echo ${marcador}` })
          .set('X-CSRF-Token', info ? info.token : '');

        const salida = `${res.body.salida || ''}\n${res.body.error || ''}`;
        assert.ok(
          !salida.includes(marcador),
          `El comando inyectado se ejecutó y devolvió "${marcador}". Usá spawn() con argumentos separados y shell:false, ` +
            'y validá el host contra una lista blanca.'
        );
      });

      test('el endpoint de conexión NO ejecuta un segundo comando encadenado', async () => {
        await crearUsuarioDePrueba('sec_cmd2', 'Sec_Clave_2024!', 'admin');
        const { cookies } = await autenticar('sec_cmd2', 'Sec_Clave_2024!');
        const info = await obtenerTokenCsrf(conSesion(cookies));
        const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));

        const res = await http
          .post('/api/admin/probar-conexion', { host: '127.0.0.1 && id' })
          .set('X-CSRF-Token', info ? info.token : '');

        const salida = `${res.body.salida || ''}\n${res.body.error || ''}`;
        assert.ok(
          !salida.includes('uid='),
          `El comando "id" se ejecutó dentro del servidor: ${salida}`
        );
      });
    });

    /* =================== 7. CONFIGURACIÓN Y EXPOSICIÓN =================== */

    /** Id del usuario de prueba. Lo completa el `before`. */
    let idUsuario = 0;

    /** Abre una sesión del usuario de prueba. La cookie lleva el id codificado. */
    function abrirSesion(sid: string = crypto.randomUUID()): SesionPrueba {
      const token = crypto.randomUUID();
      sesiones.set(sid, {
        usuario: {
          id: idUsuario,
          username: USUARIO_PRUEBA,
          rol: 'barista',
          nombre: 'Usuario de prueba',
        },
        csrfToken: token,
        creadaEn: Date.now(),
        expiraEn: Date.now() + 60_000,
      });
      return { sid, cookie: `sid=${encodeURIComponent(sid)}`, token };
    }

    /** Las dos cabeceras Cookie posibles con la cookie rota y la de la sesión. */
    function ordenes(cookie: string): { orden: string; cabecera: string }[] {
      return [
        { orden: 'x=% antes de sid', cabecera: `${COOKIE_ROTA}; ${cookie}` },
        { orden: 'x=% después de sid', cabecera: `${cookie}; ${COOKIE_ROTA}` },
      ];
    }

    async function graphql(
      cookie: string,
      query: string,
      variables?: Record<string, string>
    ): Promise<request.Response> {
      return request(app).post('/graphql').set('Cookie', cookie).send({ query, variables });
    }

    async function obtener(ruta: string, cookie: string): Promise<request.Response> {
      return request(app).get(ruta).set('Cookie', cookie);
    }

    async function loginGraphQL(cookie: string): Promise<request.Response> {
      return graphql(cookie, LOGIN, { usuario: USUARIO_PRUEBA, contrasena: CLAVE_PRUEBA });
    }

    async function loginRest(cookie: string): Promise<request.Response> {
      return request(app)
        .post('/api/auth/login')
        .set('Cookie', cookie)
        .send({ username: USUARIO_PRUEBA, password: CLAVE_PRUEBA });
    }

    /** Envía el logout por REST. Sin `token`, no manda la cabecera anti-CSRF. */
    async function logoutRest(cookie: string, token?: string): Promise<request.Response> {
      const peticion = request(app).post('/api/auth/logout').set('Cookie', cookie);
      if (token !== undefined) peticion.set('x-csrf-token', token);
      return peticion;
    }

    /** Estado, errores y datos de una respuesta de GraphQL. */
    function resumen(res: request.Response): { estado: number; errores: unknown; data: unknown } {
      return { estado: res.status, errores: res.body.errors ?? null, data: res.body.data ?? null };
    }

    /** Set-Cookie completo de la cookie sid, o '' si la respuesta no la setea. */
    function setCookieSid(res: request.Response): string {
      const cabeceras = res.headers['set-cookie'] as unknown as string[] | undefined;
      return cabeceras?.find((c) => c.startsWith('sid=')) ?? '';
    }

    /** La parte `sid=valor`, para mandarla en la cabecera Cookie. */
    function cookieSid(res: request.Response): string {
      return setCookieSid(res).split(';')[0];
    }

    /** Indica si la respuesta vence la cookie sid: Max-Age=0 o Expires en el pasado. */
    function venceSid(res: request.Response): boolean {
      const setCookie = setCookieSid(res);
      if (/;\s*Max-Age=0\s*(;|$)/i.test(setCookie)) return true;
      const expira = /;\s*Expires=([^;]+)/i.exec(setCookie);
      return expira !== null && Date.parse(expira[1]) < Date.now();
    }

    describe('Seguridad · Cookies mal codificadas', () => {
      before(async () => {
        await prepararBase();
        const creado = await crearUsuarioDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
        assert.equal(creado.res.status, 200, 'el usuario de prueba tiene que poder iniciar sesión');
        assert.ok(creado.id !== null, 'el usuario de prueba tiene que existir');
        idUsuario = creado.id;
      });

      after(async () => {
        cerrarSesionesDe(idUsuario);
        await borrarUsuarioDePrueba(USUARIO_PRUEBA);
      });

    import assert from 'node:assert/strict';
    import { lookup } from 'node:dns/promises';
    import { isIPv4 } from 'node:net';
    import { join, resolve } from 'node:path';
    import type { TestContext } from 'node:test';
    import { Worker } from 'node:worker_threads';
    import { validarEntornoTesting } from '../src/testing/arranque';

    const servidor = join(__dirname, 'seguridad-graphql.test.ts');
    const limites = join(__dirname, 'seguridad-limites-consulta.test.ts');
    export const erroresEnDesarrollo: readonly string[] = [
      'CA-17: un error de validación no sugiere nombres del esquema',
      'CA-12: ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos',
      'CA-22: devuelve solo el mensaje fijo y el código permitido',
    ];
    const introspeccion = [
      'CA-12: la consulta estándar de introspección pasa los dos límites',
      'CA-13: agregar introspección no evita los límites',
    ];

    export function seleccionar(archivo: string, titulo: unknown) {
      const casos = archivo === servidor ? erroresEnDesarrollo : archivo === limites ? introspeccion : [];
      assert(typeof titulo === 'string' && casos.includes(titulo), 'Selección de seguridad inválida');
      const suite = archivo === servidor ? 'Seguridad · GraphQL' : 'Seguridad · Límites de consulta';
      return { archivo, suite, titulo };
    }

    export function verificarEntrada(archivo: string, env = process.env) {
      assert(env.NODE_ENV === 'test' || env.NODE_ENV === 'development', 'Entorno inesperado');
      if (env.ESCENARIO_GRAPHQL !== undefined) {
        seleccionar(archivo, env.ESCENARIO_GRAPHQL);
        assert(env.NODE_ENV === 'development' && env.NODE_TEST_CONTEXT === 'child-v8' &&
          resolve(process.argv[1]) === archivo, 'Delegación inválida');
      }
    }

    const clavesServidor = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'SESSION_SECRET'];
    let destino: NodeJS.ProcessEnv | undefined;

    // CA-5, la red exclusiva y los privilegios los acredita E antes de la entrada
    // directa. Esta comparación detecta cambios dentro de esa misma ejecución.
    export function comprobarDireccion(env: NodeJS.ProcessEnv, direcciones: string[]) {
      const [ip] = direcciones;
      assert(direcciones.length === 1 && isIPv4(ip), 'Destino ambiguo');
      if (env.DB_HOST === 'db-test') {
        assert(!/^(0|127)\./.test(ip), 'Dirección Docker inválida');
      } else {
        assert(ip === '127.0.0.1', 'Dirección local inválida');
      }
      if (env.ESCENARIO_GRAPHQL !== undefined) {
        assert(env.DIRECCION_DELEGADA === ip, 'Cambió el destino delegado');
      }
      return ip;
    }

    export async function verificarDestino(env: NodeJS.ProcessEnv) {
      if (env.NODE_ENV === 'test') validarEntornoTesting(env);
      const { DB_HOST, DB_PORT } = env;
      assert(env.DB_NAME === 'origen_test' && env.DB_USER === 'origen_test_app', 'Base o rol incorrectos');
      if (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test' ||
          Object.keys(env).some(k => /^(PG|NODE_PG|DATABASE_URL|NODE_PATH|DOTENV_CONFIG|TSX_TSCONFIG_PATH)/i.test(k)) ||
          env.NODE_OPTIONS || process.execArgv.some((a, i, args) =>
            /^(--require|-r|--env-file|--(experimental-)?loader|--import=)/.test(a) ||
            (a === '--import' && args[i + 1] !== 'tsx')) ||
          Object.keys(require.cache).some(k => /[\\/](src[\\/](app|config|db)\.ts$|pg(-pool)?[\\/])/.test(k))) {
        throw new Error('Configuración de seguridad no acreditada');
      }
      if (DB_HOST === '127.0.0.1') {
        assert(DB_PORT && /^[1-9]\d{0,4}$/.test(DB_PORT) &&
          Number(DB_PORT) <= 65535, 'Puerto local sin acreditar');
      } else {
        assert(DB_HOST === 'db-test' && DB_PORT === '5432', 'Destino Docker sin acreditar');
      }
      assert(env.DB_PASSWORD?.trim() && env.SESSION_SECRET?.trim(), 'Faltan secretos de testing');
      const ips = DB_HOST === '127.0.0.1' ? [DB_HOST] :
        (await lookup(DB_HOST, { all: true })).map(d => d.address);
      return comprobarDireccion(env, ips);
    }

    export async function conservarDestino() {
      const entrada = Object.fromEntries(clavesServidor.map(k => [k, process.env[k]]));
      const modo = process.env.NODE_ENV;
      const ip = await verificarDestino(process.env);
      assert(modo === process.env.NODE_ENV && clavesServidor.every(k => entrada[k] === process.env[k]),
        'Cambió el destino de testing');
      destino = { ...entrada, NODE_ENV: modo, DIRECCION_DELEGADA: ip };
    }

    export function destinoConservado() {
      assert(destino && destino.NODE_ENV === process.env.NODE_ENV &&
        clavesServidor.every(k => destino?.[k] === process.env[k]), 'Destino de testing no conservado');
      return destino.DIRECCION_DELEGADA;
    }

    function entornoHijo(archivo: string, titulo: string) {
      const env: NodeJS.ProcessEnv = { NODE_ENV: 'development', ESCENARIO_GRAPHQL: titulo, TSX_DISABLE_CACHE: '1' };
      const claves = ['SystemRoot', 'TEMP', 'TMP', 'USERNAME', 'USERPROFILE'];
      if (archivo === servidor) {
        env.DIRECCION_DELEGADA = destinoConservado();
        claves.push(...clavesServidor);
      }
      for (const clave of claves) {
        if (process.env[clave] !== undefined) env[clave] = process.env[clave];
      }
      return env;
    }

    async function delegar(archivo: string, titulo: string, signal: AbortSignal) {
      const pedido = seleccionar(archivo, titulo);
      assert(process.env.NODE_ENV === 'test' && process.env.ESCENARIO_GRAPHQL === undefined,
        'No se permite volver a delegar');
      signal.throwIfAborted();
      const worker = new Worker(require.resolve('./ejecutar-desarrollo.cjs'), {
        env: entornoHijo(archivo, titulo), execArgv: [], workerData: pedido,
      });
      await esperarResultado(worker, titulo, signal);
    }

    export async function esperarResultado(worker: Worker, titulo: string, signal: AbortSignal, plazo = 30000) {
      const cancelar = AbortSignal.any([signal, AbortSignal.timeout(plazo)]);
      let limite: NodeJS.Timeout | undefined;
      let detener: () => void;
      const recibidos: { titulo: string; fallo: string | null }[] = [];
      let fallo = false;
      const salida = new Promise<number>((fin, rechazar) => {
        worker.on('message', resultado => recibidos.push(resultado));
        worker.once('error', () => { fallo = true; });
        worker.once('exit', fin);
        detener = () => {
          worker.postMessage('cancelar');
          limite = setTimeout(() => {
            void worker.terminate();
            rechazar(new Error('No se pudo confirmar el cierre del proceso delegado'));
          }, 3000);
        };
        cancelar.addEventListener('abort', detener, { once: true });
        if (cancelar.aborted) detener();
      });
      try {
        const codigo = await salida;
        assert(!fallo && codigo === 0 && recibidos.length === 1 && recibidos[0]?.titulo === titulo,
          'Resultado de desarrollo ausente o inválido');
        cancelar.throwIfAborted();
        if (recibidos[0].fallo !== null) throw new Error('Falló el escenario por ' + recibidos[0].fallo);
      } finally {
        clearTimeout(limite);
        cancelar.removeEventListener('abort', detener!);
      }
    }

    export function enDesarrollo(archivo: string, cuerpo: () => Promise<void>) {
      return async (t: TestContext) => {
        const { suite } = seleccionar(archivo, t.name);
        assert.equal(t.fullName, suite + ' > ' + t.name);
        const modo = process.env.NODE_ENV;
        try {
          if (modo === 'test') {
            await delegar(archivo, t.name, t.signal);
            t.diagnostic('Delegación verificada en development para ' + t.name);
          } else {
            assert.equal(modo, 'development');
            const seleccionado = process.env.ESCENARIO_GRAPHQL;
            assert(seleccionado === undefined || seleccionado === t.name);
            await cuerpo();
            t.diagnostic('development ' + t.name);
          }
        } finally {
          assert.equal(process.env.NODE_ENV, modo);
        }
      };
    }
    ✓ • 183ms

## Activity

    $ Get-Content -Encoding utf8 openspec/changes/verificacion-autorizacion-campos/design.md,openspec/changes/adaptacion-tests-tp4-csrf-graphql/tasks.md; Get-Content -Encoding utf8 tests/vitest/fixtures/approved-node-selections.json | Select-String 'seguridad|pedidos'
    # Diseño de la verificación de campos

    ## Context

    En `d497732`, los resolvers registrados aplican `tieneRol` a `Pedido.cliente` y `requerirRol` a `Mesa.pedidos`. La mutación devuelve el cliente y, con mesa, un objeto con número e historial provisional. El SDL admite `cliente: String` y `mesa: Mesa`. Como `pedidos` es `[Pedido!]!`, su error anula la mesa y conserva el pedido. La escritura puede haberse confirmado antes de resolver el campo.

    ## Goals / Non-Goals

    Cubrir la falla 30 en la batería HTTP sin redefinir `autorizacion-rol` ni repetir los casos funcionales de `crear-pedido`. Se mantienen los escenarios de consulta, incluido CA-19. El integrante A conserva `consulta-pedido`, `gestion-pedidos`, `cola-barra` y `dataloader-pedidos`. No se necesita esperar por esas lecturas ni fijar el resultado provisional de la lista.

    ## Decisions

    ### Recorrido HTTP

    En `tests/seguridad-graphql.test.ts`, usar un `describe` independiente de los esquemas de prueba y de introspección. Cada test de `node:test` cita su CA y la capacidad. CA-26 y CA-29 tienen subtests secuenciales independientes por rol. Usar Supertest contra `app` de producción en proceso, POST JSON a `/graphql` con variables, SDL, resolvers y contexto reales. Sin sustituciones, servicios externos ni dependencias nuevas. Tipar entradas y validar el cuerpo desde `unknown` sin `any`.

    Enviar un ítem de cantidad uno con precio conocido, cliente único de menos de 100 caracteres y mesa válida entre 1 y 20 para CA-27 a CA-29. Mantener el id raíz sin alias. En CA-25 seleccionar `nombre: cliente` dentro de un fragmento sobre Pedido y en CA-28 `historial: pedidos { id }` en un fragmento sobre Mesa. Verificar las claves según la selección. En CA-24 y CA-25 cotejar el nombre por id en la base y buscarlo en todo el cuerpo HTTP. En CA-27 y CA-28 comparar la estructura completa de datos y errores con el contrato público, sin path, locations, trazas, SQL ni extensiones adicionales. En CA-29 validar cada elemento si existe, sin exigir una cantidad.

    ### Entorno y preparación

    Aplicar la decisión 56. Antes de implementar, confirmar que el proceso de los comandos previstos puede usar PostgreSQL local exclusivo de testing con configuración explícita, rol dedicado y privilegios aislados. Verificar destino, identidad efectiva y permisos del pool de la app contra la configuración aprobada antes de escribir. Solo el bloque nuevo prepara sus datos en un entorno de test verificado. Si no se puede demostrar aislamiento, detenerse y pedir decisión al grupo. El nombre del servicio Docker por sí solo no acredita el destino.

    `base-testing` prevé un entorno separado. No depender de sus futuras mutaciones, ejecutar reset o seed global ni alterar Vitest. Exigir esquema de pruebas listo. Evitar `prepararBase()` en este bloque porque inicializa datos comunes. Aprovechar el pool y su cierre de raíz en `helpers.ts`. El alta de `crearUsuarioDePrueba` actualiza en conflicto y `limpiarDatosDePrueba` borra por prefijo. Ninguna garantiza propiedad exclusiva.

    ### Aislamiento y recuperación

    1. Por caso y rol generar un UUID para nombre de cliente, producto y usuario. Registrar antes de toda escritura un `t.after` con acceso al registro mutable de recursos. Comprobar ausencia previa de las marcas y ejecutar sin escritores concurrentes. Usar SQL parametrizado en todas las operaciones.
    2. Insertar producto activo propio con precio válido siguiendo CA-1 de creación y, si corresponde, usuario propio con rol persistido y contraseña aleatoria procesada según el proyecto. Usar altas sin actualización en conflicto y registrar ids de `RETURNING` inmediatamente. Ante colisión detener el caso sin apropiarse de filas ajenas.
    3. Como en administración y reportes, registrar una sesión vigente en el almacén real `sesiones` con identidad leída de la fila propia, sid y token aleatorios exclusivos. Anotar el sid antes de insertarlo, enviar su cookie y verificar la identidad y el rol por `yo` antes de crear. El visitante usa una petición sin cookie. No compartir agentes entre casos.
    4. Tras el POST recoger el id positivo de `data.crearPedido.id` antes de cualquier aserción, incluso con errores. En el cierre buscar siempre candidatos por el producto exclusivo mediante `pedido_items`, aunque falte la respuesta o el id. Contrastar los ids con los registrados y el nombre único. Un nombre mal persistido no impide identificar un pedido por el producto exclusivo en ejecución aislada. Nunca confiar solo en un id recibido, nombre o mesa. Ante propiedad dudosa conservar la fila, informar y detener.
    5. Siguiendo `limpieza-pedidos-test`, borrar solo ids propios confirmados, con verificación del vínculo al producto. Los ítems se eliminan por la FK en cascada. Luego retirar el producto, cerrar sesiones propias y eliminar el usuario por id y marca. Garantizar con cierres independientes que un error no omita los demás intentos y reportar fallos de limpieza. Completar antes del cierre del pool, incluso si falla una aserción. Una transacción del test no revierte escrituras HTTP de otras conexiones.
    6. Comparar antes y después del bloque los ids preexistentes de pedidos, ítems, productos y usuarios y la presencia de sesiones ajenas. Verificar ausencia de marcas, ids y sesiones propios. Repetir en serie. No borrar residuos previos ni reiniciar secuencias.

    ## Risks / Trade-offs

    El cierre cubre fallos de aserción y respuestas parciales. Una caída del proceso o de PostgreSQL puede impedirlo. Registrar identificadores sintéticos para conciliación individual sin publicar cookies ni secretos.

    ### Excepción metodológica pendiente

    Se espera verde inicial por los controles existentes. Requiere aprobación grupal específica junto con la spec antes de TDD. El precedente de introspección no la concede. No fabricar un rojo, desactivar protecciones ni modificar tests para hacer pasar una implementación incorrecta. Si todo pasa, corresponde un commit `test: verificacion-autorizacion-campos (regresión)` tras la spec, sin `feat` vacío. Distinguir problemas de entorno y preparación de incumplimientos reales. Ante incumplimiento registrar evidencia y detenerse antes de tocar producción. Si el criterio es incorrecto, corregir primero la spec en un commit propio y obtener aprobación.
    ## 1. Condiciones previas

    - [ ] 1.1 C presenta el commit spec independiente en PR hacia dev. Obtener revisión de B, aprobación e integración y solicitar aprobación grupal específica y documentada del posible verde inicial y de su secuencia de commits. Detenerse sin la autorización correspondiente.
    - [ ] 1.2 Antes de iniciar cualquier implementación o ejecución dependiente, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56 y que realizó las verificaciones del diseño, incluidos SQL de imagen, limpieza e identidad y privilegios efectivos antes de toda ejecución, incluso rojo.
    - [ ] 1.3 Confirmar con B y C que migracion-csrf-token-graphql entregó Query.csrfToken según sesion CA-24 a CA-29 con tipos y loaders preservados y GET temporal vigente. Revalidar rutas y numeración.
    - [ ] 1.4 Antes de cada ejecución acreditar con E el aislamiento correspondiente, incluidos grafo de importaciones, guard, entorno y restauración de Vitest. Verificar exclusividad de recursos y compatibilidad de los hooks de limpieza.

    ## 2. Preparación de pruebas por C

    Preparar un test por criterio con CA-N en el nombre. Integrar las comprobaciones de transporte con dobles cuando corresponda en los casos previstos, usando la infraestructura existente y aprobada.

    - [ ] 2.1 En tests/seguridad.test.ts agregar pruebas nuevas sesion CA-66, CA-67, CA-68, CA-69 y CA-70 para tests/helpers.ts con observación de transporte y casos reales.
    - [ ] 2.2 En tests/seguridad-sesion-cookies.test.ts adaptar sesion-cookies CA-1 y CA-2 por decisión 17. Conservar CA-3 y verificar CA-4 a CA-9.
    - [ ] 2.3 En tests/seguridad.test.ts reforzar logout de línea 574 según sesion CA-71 y alta de línea 323 según crear-pedido CA-72, con verificación de efectos y limpieza.
    - [ ] 2.4 En tests/seguridad.test.ts reforzar línea 442 según imagenes-ruta CA-73 y agregar CA-74. Contrastar tests/seguridad-imagenes-ruta.test.ts CA-1 a CA-12.
    - [ ] 2.5 En tests/seguridad.test.ts reforzar líneas 648 y 667 según administracion CA-75 y CA-76 con doble calibrado. Preservar tests/seguridad-probar-conexion.test.ts y tests/seguridad-administracion-graphql.test.ts.
    - [ ] 2.6 Preparar limpieza por caso antes de crear recursos, registrar ids antes de aserciones, recuperar altas sin id solo con propiedad inequívoca y hacer fallar el caso ante residuos o errores según el diseño. Verificar estado lógico sin reiniciar secuencias ni usar limpieza global.

    ## 3. Ejecución, clasificación y commit de pruebas

    - [ ] 3.1 Ejecutar selectivamente los tests CA-N autorizados. Clasificar CA-66 a CA-70 nuevos, CA-1/2 adaptados por PR y CA-71 a CA-76 de regresión según resultados reales. Registrar rojo contractual, verde inicial o ejecución inválida y su evidencia. No fabricar fallos ni debilitar controles.
    - [ ] 3.2 Confirmar aprobación específica para cada excepción aplicable. Separar el commit test (rojo) de los verdes iniciales según la secuencia aprobada, sin exigir fallos en todos los CA ni commits vacíos.

    ## 4. Implementación posterior de auxiliares

    - [ ] 4.1 Tras el commit de pruebas implementar en tests/helpers.ts y consumidores el lector común CA-66 a CA-70. Sustituir el lector local y los GET de cookies. Exigir sesión y token antes de escribir, separar anónimos explícitos y preservar negativos deliberados y aserciones aprobadas.
    - [ ] 4.2 Verificar verde selectivo de CA-1 a CA-3 y CA-66 a CA-76, regresiones indirectas, tipado y limpieza. Commit feat separado y refactor solo si corresponde.

    ## 5. Coordinación y cierre

    - [ ] 5.1 C coordina con D y B la reconciliación de contratos de frontend y verifica evidencia de sesion CA-30 y CA-31 del change de migración.
    - [ ] 5.2 Repetir inventario de rutas, HTML, auxiliares, fixtures, scripts, documentación y clientes. Entregar a B y D evidencia de cero consumidores pendientes antes de habilitar el retiro.
    - [ ] 5.3 Verificar que el change de migración ejecutó su propio CA-32 después de las precondiciones y que CA-24 a CA-31 siguen verdes. No implementar aquí el retiro.
    - [ ] 5.4 Con E en entorno autorizado confirmar npm test, npm run test:seguridad y npm run check:security en verde con ✔, sin residuos. Registrar evidencia integral compartida y revisar validación, permisos y errores.
    - [ ] 5.5 Documentar resultados, validar estrictamente, comprobar consolidación de imagenes-ruta y secuencia de archivo con sesion, marcar solo con evidencia y archivar conforme a OpenSpec.

        "tests/dataloader-pedidos-invalidacion.test.ts",
        "tests/dataloader-pedidos-medicion.test.ts",
        "tests/dataloader-pedidos-mesa.test.ts",
        "tests/gestion-pedidos-acceso.test.ts",
        "tests/gestion-pedidos-filtros.test.ts",
        "tests/gestion-pedidos-limites.test.ts",
        "tests/gestion-pedidos-mutacion.test.ts",
        "tests/gestion-pedidos-transiciones.test.ts",
        "tests/limpieza-pedidos-test.test.ts",
        "tests/pedidos.test.ts",
        "tests/seguridad-administracion-graphql.test.ts",
        "tests/seguridad-administracion-productos.test.ts",
        "tests/seguridad-administracion-usuarios.test.ts",
        "tests/seguridad-csrf-admin-productos.test.ts",
        "tests/seguridad-csrf-token-graphql.test.ts",
        "tests/seguridad-fuerza-bruta.test.ts",
        "tests/seguridad-graphql.test.ts",
        "tests/seguridad-imagenes-ruta.test.ts",
        "tests/seguridad-limites-consulta.test.ts",
        "tests/seguridad-login-tiempo.test.ts",
        "tests/seguridad-login.test.ts",
        "tests/seguridad-probar-conexion.test.ts",
        "tests/seguridad-reportes-graphql.test.ts",
        "tests/seguridad-reportes-rest.test.ts",
        "tests/seguridad-resenas-graphql.test.ts",
        "tests/seguridad-resenas-rest.test.ts",
        "tests/seguridad-sesion-cookies.test.ts",
        "tests/seguridad-sesion-graphql.test.ts",
        "tests/seguridad-sesion-limite.test.ts",
        "tests/seguridad.test.ts"
        "tests/catalogo-seguridad.test.ts",
        "tests/dataloader-pedidos-invalidacion.test.ts",
        "tests/dataloader-pedidos-medicion.test.ts",
        "tests/dataloader-pedidos-mesa.test.ts",
        "tests/gestion-pedidos-acceso.test.ts",
        "tests/gestion-pedidos-filtros.test.ts",
        "tests/gestion-pedidos-limites.test.ts",
        "tests/gestion-pedidos-mutacion.test.ts",
        "tests/gestion-pedidos-transiciones.test.ts",
        "tests/limpieza-pedidos-test.test.ts",
        "tests/pedidos.test.ts",
        "tests/seguridad-administracion-graphql.test.ts",
        "tests/seguridad-administracion-productos.test.ts",
        "tests/seguridad-administracion-usuarios.test.ts",
        "tests/seguridad-csrf-admin-productos.test.ts",
        "tests/seguridad-csrf-token-graphql.test.ts",
        "tests/seguridad-fuerza-bruta.test.ts",
        "tests/seguridad-graphql.test.ts",
        "tests/seguridad-imagenes-ruta.test.ts",
        "tests/seguridad-limites-consulta.test.ts",
        "tests/seguridad-login-tiempo.test.ts",
        "tests/seguridad-login.test.ts",
        "tests/seguridad-probar-conexion.test.ts",
        "tests/seguridad-reportes-graphql.test.ts",
        "tests/seguridad-reportes-rest.test.ts",
        "tests/seguridad-resenas-graphql.test.ts",
        "tests/seguridad-resenas-rest.test.ts",
        "tests/seguridad-sesion-cookies.test.ts",
        "tests/seguridad-sesion-graphql.test.ts",
        "tests/seguridad-sesion-limite.test.ts",
        "tests/seguridad.test.ts",


    ✓ • 223ms

## Activity

    $ rg -n -A 4 '\b(before|after|beforeEach|afterEach)\(' tests/seguridad.test.ts tests/seguridad-graphql.test.ts tests/seguridad-sesion-cookies.test.ts tests/helpers.ts; rg -n 'function limpiarDatos|DELETE|function prepararBase' tests/helpers.ts
    tests/helpers.ts:19:after(async () => {
    tests/helpers.ts-20-  await db.pool.end();
    tests/helpers.ts-21-});
    tests/helpers.ts-22-
    tests/helpers.ts-23-/**
    --
    tests/seguridad-sesion-cookies.test.ts:132:  before(async () => {
    tests/seguridad-sesion-cookies.test.ts-133-    await prepararBase();
    tests/seguridad-sesion-cookies.test.ts-134-    const creado = await crearUsuarioDePrueba(USUARIO_PRUEBA, CLAVE_PRUEBA, 'barista');
    tests/seguridad-sesion-cookies.test.ts-135-    assert.equal(creado.res.status, 200, 'el usuario de prueba tiene que poder iniciar sesión');
    tests/seguridad-sesion-cookies.test.ts-136-    assert.ok(creado.id !== null, 'el usuario de prueba tiene que existir');
    --
    tests/seguridad-sesion-cookies.test.ts:140:  after(async () => {
    tests/seguridad-sesion-cookies.test.ts-141-    cerrarSesionesDe(idUsuario);
    tests/seguridad-sesion-cookies.test.ts-142-    await borrarUsuarioDePrueba(USUARIO_PRUEBA);
    tests/seguridad-sesion-cookies.test.ts-143-  });
    tests/seguridad-sesion-cookies.test.ts-144-
    --
    tests/seguridad-graphql.test.ts:16:before(conservarDestino);
    tests/seguridad-graphql.test.ts-17-let cargada = false;
    tests/seguridad-graphql.test.ts:18:beforeEach(t => {
    tests/seguridad-graphql.test.ts-19-  if (cargada || (process.env.NODE_ENV === 'test' && erroresEnDesarrollo.includes(t.name))) return;
    tests/seguridad-graphql.test.ts-20-  destinoConservado();
    tests/seguridad-graphql.test.ts-21-  ({ default: app, crearApp } = require('../src/app') as typeof import('../src/app'));
    tests/seguridad-graphql.test.ts-22-  ({ Query } = require('../src/graphql/resolvers/query') as typeof import('../src/graphql/resolvers/query'));
    --
    tests/seguridad.test.ts:72:before(async () => {
    tests/seguridad.test.ts-73-  await limpiarDatosDePrueba();
    tests/seguridad.test.ts-74-});
    tests/seguridad.test.ts-75-
    tests/seguridad.test.ts-76-/* ------------------------------- utilidades ------------------------------ */
    --
    tests/seguridad.test.ts:165:  before(async () => {
    tests/seguridad.test.ts-166-    await prepararBase();
    tests/seguridad.test.ts-167-  });
    tests/seguridad.test.ts-168-
    tests/seguridad.test.ts-169-  test('la búsqueda del catálogo NO se puede ampliar con SQL', async () => {
    --
    tests/seguridad.test.ts:265:  before(async () => {
    tests/seguridad.test.ts-266-    await prepararBase();
    tests/seguridad.test.ts-267-  });
    tests/seguridad.test.ts-268-
    tests/seguridad.test.ts-269-  test('el servidor NO devuelve HTML sin escapar en los errores', async () => {
    --
    tests/seguridad.test.ts:315:  before(async () => {
    tests/seguridad.test.ts-316-    await prepararBase();
    tests/seguridad.test.ts-317-  });
    tests/seguridad.test.ts-318-
    tests/seguridad.test.ts:319:  after(async () => {
    tests/seguridad.test.ts-320-    await limpiarDatosDePrueba();
    tests/seguridad.test.ts-321-  });
    tests/seguridad.test.ts-322-
    tests/seguridad.test.ts-323-  test('existe un token anti-CSRF y las peticiones sin token se rechazan', async () => {
    --
    tests/seguridad.test.ts:363:  before(async () => {
    tests/seguridad.test.ts-364-    await prepararBase();
    tests/seguridad.test.ts-365-  });
    tests/seguridad.test.ts-366-
    tests/seguridad.test.ts:367:  after(async () => {
    tests/seguridad.test.ts-368-    // Los pedidos y la reseña que crean estos tests se borran: sobre la
    tests/seguridad.test.ts-369-    // versión vulnerable quedan con total negativo o `NaN` y romperían la
    tests/seguridad.test.ts-370-    // facturación de los tests funcionales.
    tests/seguridad.test.ts-371-    await limpiarDatosDePrueba();
    --
    tests/seguridad.test.ts:497:  before(async () => {
    tests/seguridad.test.ts-498-    await prepararBase();
    tests/seguridad.test.ts-499-  });
    tests/seguridad.test.ts-500-
    tests/seguridad.test.ts:501:  after(async () => {
    tests/seguridad.test.ts-502-    await limpiarDatosDePrueba();
    tests/seguridad.test.ts-503-  });
    tests/seguridad.test.ts-504-
    tests/seguridad.test.ts-505-  test('las contraseñas NO se guardan en texto plano', async () => {
    --
    tests/seguridad.test.ts:640:  before(async () => {
    tests/seguridad.test.ts-641-    await prepararBase();
    tests/seguridad.test.ts-642-  });
    tests/seguridad.test.ts-643-
    tests/seguridad.test.ts:644:  after(async () => {
    tests/seguridad.test.ts-645-    await limpiarDatosDePrueba();
    tests/seguridad.test.ts-646-  });
    tests/seguridad.test.ts-647-
    tests/seguridad.test.ts-648-  test('el endpoint de conexión NO ejecuta el comando inyectado', async () => {
    --
    tests/seguridad.test.ts:688:  before(async () => {
    tests/seguridad.test.ts-689-    await prepararBase();
    tests/seguridad.test.ts-690-  });
    tests/seguridad.test.ts-691-
    tests/seguridad.test.ts-692-  test('el endpoint de diagnóstico NO expone secretos', async () => {
    --
    tests/seguridad.test.ts:719:    t.after(() => limpiarDatosDePrueba());
    tests/seguridad.test.ts-720-    const { res: resLogin } = await crearUsuarioDePrueba(
    tests/seguridad.test.ts-721-      'sec_diagnostico',
    tests/seguridad.test.ts-722-      'Sec_Clave_2024!',
    tests/seguridad.test.ts-723-      'admin'
    37:export async function prepararBase(): Promise<void> {
    93:/** DELETE con token anti-CSRF si existe. */
    161:  await db.query('DELETE FROM usuarios WHERE username = $1', [username]);
    190:export async function limpiarDatosDePrueba(): Promise<void> {
    191:  await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
    192:  await db.query('DELETE FROM comentarios WHERE autor = $1', [MARCA_PRUEBA]);
    193:  await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_%'");
    ✓ • 111ms

## Activity

    $ Get-Content -Encoding utf8 openspec/changes/reserva-exclusiva-testing/proposal.md,openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md; rg -n 'modalidad|Linux|Desktop|certific|acredit|operativ' openspec/changes/reserva-exclusiva-testing/design.md openspec/changes/adopcion-reserva-limpieza-pedidos/design.md; git rev-parse --short HEAD
    ## Why

    CA-10 de `correccion-limpieza-pedidos-test` exige detener el arranque o la limpieza si no se puede acreditar el aislamiento. El RED `c035873` está pendiente de GREEN. La falla 30 de `verificacion-autorizacion-campos` y las regresiones persistentes de `adaptacion-tests-tp4-csrf-graphql` tienen la misma precondición. Los validadores de `base-testing` identifican la conexión y sus permisos. Playwright ya coordina un recorrido propio. Falta una acreditación reutilizable, anterior a la carga de la aplicación y vigente hasta el cierre confirmado.

    ## What Changes

    - Definir una entrada explícita de integración que supervisa una ejecución sobre un destino privado previamente aprovisionado y autorizado. Acreditar pertenencia, destino, capacidades y vigencia en cada proceso con acceso a aplicación o base.
    - Reutilizar el bloqueo de sesión y la vigilancia de Playwright como coordinación complementaria. Exigir un registro operativo persistente por destino, supervisión de procesos y una frontera de acceso verificable para cada modalidad.
    - Mantener protegidas la preparación, las operaciones HTTP y SQL, la verificación de estado persistido, la limpieza propia y el cierre. Retener el destino ante un cierre incierto e informar las incidencias sin secretos.
    - Incorporar criterios verificables con Vitest aislado. Las pruebas reales de cada consumidor y sus selecciones quedan sujetas a sus cambios y aprobaciones.

    ## Capabilities

    ### New Capabilities

    - `reserva-exclusiva-testing` — Admisión, acreditación y cierre de recorridos que necesitan exclusividad sobre una base de testing.

    ### Modified Capabilities

    Ninguna. La capacidad depende de `base-testing` para el destino, el rol, los privilegios y la definición de reset/seed. `testing-infrastructure` sigue definiendo los runners y el aislamiento de Vitest. La reserva es un contrato de ejecución transversal, con un ciclo de vida y consumidores propios. En esta rama, sus antecedentes están integrados como cambios OpenSpec sin consolidar en `openspec/specs/`.

    ## Impact

    En una futura implementación, E mantiene el runner, el bootstrap, la acreditación y los adaptadores de entorno y conexión. Los consumidores mantienen su prueba y su limpieza por propiedad. Se requieren decisiones del equipo sobre la habilitación por destino, el perfil Docker, el acceso restringido local, las suites y modos de entrada aprobados y la transición de los recorridos existentes. Las integraciones de CA-19/20 de pedidos, falla 30, CSRF y fixtures se coordinan por separado. El UUID externo para `conUsuarioExclusivo` queda fuera del cambio.
    ## ADDED Requirements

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
    openspec/changes/reserva-exclusiva-testing/design.md:7:PostgreSQL con la dirección acreditada por el inventario Docker, además
    openspec/changes/reserva-exclusiva-testing/design.md:10:La ausencia de una dirección IP acreditada impide construir el cliente.
    openspec/changes/reserva-exclusiva-testing/design.md:52:El piloto puede usar Docker Desktop con el contexto WSL autorizado. La
    openspec/changes/reserva-exclusiva-testing/design.md:53:autoridad debe acreditar quién tiene acceso al daemon y a las credenciales
    openspec/changes/reserva-exclusiva-testing/design.md:55:La identidad del daemon o una etiqueta Compose por sí solas no acreditan
    openspec/changes/reserva-exclusiva-testing/design.md:63:Si la suite falla y el resultado de su trabajo no está acreditado, la
    openspec/changes/reserva-exclusiva-testing/design.md:91:Luego se abre la sesión dedicada de control y se acredita al participante.
    openspec/changes/reserva-exclusiva-testing/design.md:92:El arranque del contenedor no acredita por sí solo disponibilidad ni esquema.
    openspec/changes/reserva-exclusiva-testing/design.md:96:un sistema de archivos local del host Linux, bajo una cuenta dedicada, en una
    openspec/changes/reserva-exclusiva-testing/design.md:102:la reserva, mediante el bootstrap acreditado y sin heredar acceso al daemon,
    openspec/changes/reserva-exclusiva-testing/design.md:111:una comprobación de disponibilidad o un catálogo vacío por sí solos no acreditan
    openspec/changes/reserva-exclusiva-testing/design.md:118:propio tras acreditar el cierre. Ante incertidumbre se retiene la marca y el
    openspec/changes/reserva-exclusiva-testing/design.md:121:separado y sigue siendo necesaria para cualquier ejecución operativa.
    openspec/changes/reserva-exclusiva-testing/design.md:143:La custodia contrasta el inventario acreditado con observaciones del mismo
    openspec/changes/reserva-exclusiva-testing/design.md:153:o nombre observado no acredita por sí solo esa procedencia.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:3:CA-10 exige interrumpir las escrituras afectadas cuando no se acreditan exclusividad, identidad efectiva o privilegios autorizados.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:9:- Completar la acreditación efectiva de CA-19 y CA-20.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:18:El consumidor deberá obtener la acreditación desde el proveedor reservado asociado al participante y destino autorizados.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:26:La acreditación deberá mantenerse vigente antes de la preparación, petición y limpieza.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:40:No se habilitarán modalidades heredadas que carezcan de acreditación.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:46:Las nuevas regresiones deberán ejercitar el mecanismo real de acreditación mediante puertos simulados, sin conexiones, sockets ni aplicación real.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:50:No se sustituirá la acreditación por una función que siempre confirme éxito.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:52:### 5. Validación operativa
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:56:La validación operativa requiere integrar las correcciones, acreditar el perfil autorizado y verificar el ciclo completo de reserva y cierre.
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md:66:- Confusión entre evidencia aislada y validación operativa.
    9206c1f
    ✓ • 199ms

## Activity

    $ Get-Content -Encoding utf8 openspec/changes/base-testing/design.md -TotalCount 105; Get-Content -Encoding utf8 openspec/changes/infra-testing/specs/testing-infrastructure/spec.md -TotalCount 150; Get-Content -Encoding utf8 openspec/changes/adopcion-reserva-migracion-funcional-tp4/design.md | Select-Object -Skip 125
    ## Contexto

    El proyecto usa PostgreSQL 16, `pg.Pool` singleton en `src/db.ts`, configuración con defaults en `src/config.ts`, `inicializarBase()` en el arranque de `src/server.ts`, Apollo montado desde `src/app.ts`, y un SDL de producción leído de `src/graphql/schema.graphql`. La decisión 56 requiere base/rol dedicados, operaciones solo en `NODE_ENV=test`, comprobación explícita de conexión, compatibilidad local/Docker y preservación del aislamiento Vitest. `scripts/vitest-pg-guard.ts` ya intercepta `pg.Pool` en Vitest y el agregador elimina `DB_*` del entorno de Vitest.

    ## Objetivos y límites

    **Objetivos:** evitar escrituras accidentales fuera de una base de pruebas autorizada; poder restablecer y cargar datos reproducibles; mantener producción y Vitest aislados; habilitar configuración local y Docker.

    **No objetivos:** implementar Playwright, cambiar reglas de negocio, migrar tests funcionales, ampliar privilegios de la base habitual o alterar el contrato GraphQL de producción.

    ## Decisiones

    ### 1. Configuración fail-closed

    Testing requiere `NODE_ENV=test` y variables explícitas para host, puerto, base, usuario, contraseña de conexión, token y credenciales de los usuarios sembrados. No se aceptarán defaults de desarrollo ni valores vacíos. La base/rol esperados se validarán contra valores de allowlist de testing; en cualquier error el servidor real no arranca sus escrituras ni inicializa datos. El arranque de testing no llamará `inicializarBase()`.

    El proceso de pruebas de integración tendrá un comando separado (`test:db`) y su configuración no se heredará en Vitest. No se cambia `npm test` para resetear/sembrar. Unit tests de configuración/resolvers usarán dobles, sin abrir conexiones.

    ### 2. SDL y aplicación

    Las definiciones `resetear` y `sembrar` vivirán en un SDL complementario de testing y se combinarán con el SDL normal solo en el factory/configuración explícita del servidor de test. El archivo de producción, Codegen de producción y `crearApp()` por defecto no cargarán esa extensión. El resolver delega a un servicio de testing; no incluye lógica SQL. Las operaciones no son invocables desde los servidores de desarrollo/producción.

    ```graphql
    extend type Mutation {
      resetear: Boolean!
      sembrar: Boolean!
    }
    ```

    ### 3. Autorización y chequeo de conexión

    Cada operación exige `X-Test-Token`, comparado en tiempo constante si el entorno permite esa primitiva, con un secreto configurado y exclusivo de testing. El control ocurre antes de adquirir conexión. Después, la misma conexión obtiene `current_database()`, `current_user` y atributos/membresías de rol pertinentes; compara contra valores autorizados y niega rol superuser, `CREATEDB`, `CREATEROLE`, herencia de privilegios peligrosos y grants fuera de la base/tablas/secuencias esperadas. La comprobación se repite por operación, dentro de la transacción antes de SQL destructivo, evitando confiar solo en el entorno configurado o en una comprobación hecha por otra conexión.

    La instalación administrativa inicial de base/rol es un procedimiento documentado separado: nunca se ejecuta desde la app, no conecta como superusuario durante el uso normal, y no incluye credenciales literales versionadas.

    - La identidad y los privilegios del rol se comprueban al arrancar el servidor de testing, antes de escuchar peticiones.
    - Se vuelven a comprobar dentro de cada transacción.
    - El procedimiento administrativo verifica el aislamiento respecto de otras bases. No debemos pretender comprobar todos los permisos de objetos de otras bases mediante una única conexión a origen_test.

    ### 4. Reset

    Reset usa un cliente dedicado de `pool.connect()`, `BEGIN`, verificación de identidad/permisos y `TRUNCATE` con tabla fija explícita, `RESTART IDENTITY`, sin `CASCADE`; confirma o revierte y siempre libera la conexión. La lista es `pedido_items`, `pedidos`, `comentarios`, `productos`, `usuarios`, validada contra el esquema y relaciones antes de implementación. Fallar ante una FK/tabla inesperada es seguro. La invalidación de sesiones en memoria ocurre únicamente después de `COMMIT`; no es posible hacerla atómica con PostgreSQL, por lo que se define este orden para que un fallo SQL no cierre sesiones.

    ### 5. Seed

    Seed usa la misma estrategia transaccional/conexión/verificación. Catálogo reutiliza `CATALOGO`; cuentas de test tienen identidades, roles y nombres constantes, y secretos de contraseña provistos por variables de entorno sin defaults. Contraseñas se hashean con bcrypt. Seed actualiza o inserta de modo idempotente, con política explícita para restricciones y registros existentes, y no incluye usuarios iniciales de desarrollo. La reproducibilidad se juzga por estado lógico; bcrypt produce salts distintos.

    ### 6. PostgreSQL local y Docker

    El procedimiento local crea base y rol dedicados por acción administrativa externa, con grants mínimos y contraseña de entorno. El compose separado define recursos con nombres/proyecto propios, volumen y red aislados, variables secretas requeridas y app-test conectada solo a db-test. No publica puerto de PostgreSQL. Si la app de testing publica HTTP para una herramienta, el binding es loopback. El compose habitual y su volumen permanecen intactos.

    ### 7. Estrategia de pruebas

    Cada CA recibe al menos un test cuyo nombre cita el identificador CA (regla SDD/TDD). Tests unitarios de decisiones/errores usan doubles; tests de integración PostgreSQL se ubican fuera de los patrones generales, bajo un comando explícito que exige configuración de test y comprueba antes de escribir. Probar identidad incorrecta puede usar un servidor/doble o una instancia efímera dedicada, nunca la base local del usuario por defecto. Vitest conserva `scripts/vitest-pg-guard.ts`, la limpieza de variables del agregador, configuraciones y setup actuales.

    ### 8. Limpieza final de la suite destructiva (CA-16 a CA-20)

    CA-11 compara las filas posteriores al rollback con un estado preparado que incluye productos inactivos, roles alterados y los datos artificiales de `poblar()`. La inicialización funcional inserta los registros faltantes con `ON CONFLICT DO NOTHING` y conserva esos productos y comentarios. Se mantienen intactas las aserciones de atomicidad, rollback y sesiones de CA-8 y CA-11, así como `inicializarBase()`.

    `test:db` conserva la validación de configuración y el paso previo de CA-5. Solo la suite destructiva habilitada con `TEST_BASE_TESTING_RESET_SEED=1` se encarga de la limpieza. Una vez disponibles Apollo y el pool, y antes de preparar datos, se debe garantizar la ejecución de la limpieza al finalizar la suite, incluso ante un fallo de prueba. Se espera a que terminen las comprobaciones y se retiren los interceptores de fallos antes de iniciar la limpieza.

    La suite reutiliza las mutaciones GraphQL con el token y las comprobaciones de identidad y privilegios de cada operación. Espera una respuesta sin errores con valor `true` de `resetear` antes de invocar `sembrar`. Exige la misma confirmación del seed. Son transacciones independientes. Si el reset confirma y el seed falla, la base puede quedar vacía y se informa como no restaurada. El seed aislado conservaría los registros ajenos.

    El resultado de las pruebas y el de la limpieza se registran por separado. Si falla cualquiera, la ejecución falla. Tras el intento de limpieza se garantiza el intento de cierre de ambos recursos, incluso si uno de los cierres falla. La regresión aislada usará dobles sin PostgreSQL para observar el orden y los errores. La comprobación de filas reales requiere una ejecución exclusiva y autorizada en la base descartable.

    ## Riesgos y mitigaciones

    - **Configuración que apunta a base equivocada:** defaults prohibidos, identidad comprobada por conexión, rol dedicado sin grants externos y fallo sin escritura.
    - **Privilegios indirectos:** verificar atributos y membresías heredadas además de `rolsuper`; probar rol no privilegiado en setup real.
    - **TRUNCATE parcial o alcance ampliado:** una transacción, tablas constantes, sin `CASCADE`, fail closed ante esquema inesperado.
    - **Seed que oculta datos divergentes:** especificar upsert determinista y probar estado lógico en ejecuciones repetidas.
    - **Reset durante E2E concurrente:** documentar serialización/lock de operación compartida; evitar ejecuciones simultáneas sobre una misma base.
    - **Mutación alcanzable fuera de testing:** comprobar SDL de cada `NODE_ENV` y ejecución rechazada antes del resolver.
    - **Vitest conectado por entorno heredado:** mantener el guard y verificar con `DB_*` presentes en el padre.
    - **Docker cruza recursos habituales:** nombres, red, volumen, usuario, base y configuración separados; nunca publicar el puerto db-test.

    ## Configuración operativa propuesta

    - Base PostgreSQL: origen_test.
    - Rol PostgreSQL: origen_test_app.
    - Host local autorizado: 127.0.0.1.
    - Host del entorno Docker: db-test.
    - DB_PORT obligatorio y explícito.
    - Si no puede garantizarse el aislamiento local,
      se utilizará una instancia PostgreSQL separada.
    - Usuarios de seed: testing_cliente y testing_barista.
    - Contraseñas de seed configuradas mediante
      TEST_CLIENT_PASSWORD y TEST_BARISTA_PASSWORD.
    - Las contraseñas se almacenarán con bcrypt.
    - TEST_RESET_TOKEN contendrá 32 bytes aleatorios
      representados mediante 64 caracteres hexadecimales.
    - SESSION_SECRET será obligatorio e independiente
      del token de testing.
    - El token se comprobará mediante comparación
      en tiempo constante.
    - Los recorridos E2E compartirán la base únicamente
      de forma secuencial, sin ejecuciones concurrentes.
    - El seed actualizará las identidades predefinidas
      y no eliminará registros ajenos a esas identidades.

    Estas decisiones operativas deberán aprobarse junto
    con la especificación antes de implementar.
    # Spec Delta

    ## Purpose

    Proporcionar convenciones compartidas para ejecutar y aislar tests Vitest junto a las suites existentes de Node Test Runner, incluyendo pruebas de frontend, resolvers y servidor.

    ## ADDED Requirements

    ### Requirement: Descubrimiento aislado de suites
    Las suites Vitest y Node Test Runner SHALL descubrir únicamente los archivos asignados a su runner. Ningún runner MUST ejecutar accidentalmente una suite escrita para el otro.

    #### Scenario: CA-1 Vitest descubre sus suites nuevas y excluye Node
    - **GIVEN** fixtures Vitest y Node Test Runner aislados, identificables por marcadores observables, fuera de las rutas de suites reales; las suites reales Node, incluidas las que dependen de PostgreSQL, no forman parte del fixture
    - **WHEN** una comprobación funcional usa una configuración y directorio temporal de fixtures para invocar una sola vez el descubridor Vitest
    - **THEN** se verifica que se ejecuta el fixture Vitest seleccionado y se excluye el fixture Node; la comprobación no vuelve a invocar el comando bajo prueba, no descubre ni importa suites reales Node y no conecta con PostgreSQL

    #### Scenario: CA-2 Node Test Runner conserva las suites existentes
    - **GIVEN** las selecciones Node Test Runner para el proceso funcional `test:node`, `test:seguridad` y la selección raíz completa de `test:node:todo`, junto con la referencia versionada `tests/vitest/fixtures/approved-node-selections.json`, independiente de `package.json`
    - **WHEN** se comparan exactamente las selecciones explícitas y el inventario real `tests/*.test.ts` con la referencia, y se ejecutan fixtures aislados generados desde ella
    - **THEN** los marcadores confirman que cada selección ejecuta exactamente sus fixtures Node y excluye Vitest, subdirectorios y suites ajenas; la validación posterior conserva la ejecución de todas las suites Node reales. La referencia enumera las selecciones funcional, seguridad y totalidad de suites Node raíz. Los PR que incorporan, reemplazan o eliminan suites Node actualizan la referencia y los scripts correspondientes; las eliminaciones se justifican en el PR, especialmente durante la migración REST a GraphQL. Estas actualizaciones ordinarias del inventario no requieren rediseñar la especificación

    ### Requirement: Entornos de ejecución explícitos
    Las suites Vitest SHALL usar Node por defecto y MUST poder seleccionar un entorno DOM únicamente en las suites que lo requieren.

    #### Scenario: CA-3 Suite sin anotación usa Node
    - **GIVEN** una suite Vitest sin configuración de entorno individual
    - **WHEN** la suite consulta sus capacidades de ejecución
    - **THEN** dispone del entorno Node y no recibe un DOM global

    #### Scenario: CA-4 Suite de frontend solicita DOM
    - **GIVEN** una suite frontend marcada para entorno DOM
    - **WHEN** Vitest ejecuta esa suite
    - **THEN** dispone de `window`, `document` y `localStorage`, mientras las demás suites mantienen el entorno Node

    ### Requirement: Comandos de test previsibles
    El comando `test:vitest` SHALL ejecutar Vitest una vez y finalizar con código de salida distinto de cero ante fallos. `npm test` SHALL integrar progresivamente las suites Vitest y Node existentes sin omitir suites previamente seleccionadas.

    #### Scenario: CA-5 Ejecución Vitest no interactiva y propagación de salida
    - **GIVEN** fixtures aislados de Vitest que permiten observar la ejecución y controlar resultados de éxito y fallo
    - **WHEN** se invoca `npm run test:vitest` desde un proceso sin interacción, sin entrada de terminal
    - **THEN** comprobaciones funcionales verifican que el proceso finaliza sin quedar en watch, ejecuta una sola corrida y propaga los códigos de salida de éxito y de fallo de Vitest al proceso invocador; los tests nuevos también superan una comprobación estática de TypeScript en modo estricto

    #### Scenario: CA-6 npm test conserva y combina suites
    - **GIVEN** la selección actual de suites de `npm test` y las suites Vitest incorporadas
    - **WHEN** se ejecuta `npm test`
    - **THEN** se ejecutan todas las suites previamente seleccionadas y las suites Vitest acordadas, y un fallo de cualquiera hace fallar el comando

    #### Scenario: CA-7 Comandos de uso diario conservan su alcance
    - **GIVEN** los scripts existentes `test:todo`, `test:seguridad` y `check:security`
    - **WHEN** se ejecuta cada script luego de incorporar la configuración Vitest
    - **THEN** `test:todo` abarca las suites existentes y nuevas, `test:seguridad` conserva la batería de seguridad y `check:security` mantiene su resultado y alcance previos

    #### Scenario: CA-8 Requisito de ejecución sin Docker pendiente de base aislada
    - **GIVEN** Vitest y Node Test Runner ejecutados por separado, y la futura base de datos de testing aún no especificada
    - **WHEN** `npm test` prepara ambos procesos
    - **THEN** Vitest corre con `NODE_ENV=test`, Node Test Runner conserva el entorno heredado del proceso padre, no comparten estado de proceso, el entorno de Vitest no contiene variables `DB_*` y un guard tipado impide consultas reales mediante `pg`; la ejecución integral sin Docker queda explícitamente pendiente de la spec de base de testing

    ### Requirement: Mocks reutilizables y aislados
    La infraestructura SHALL permitir doubles tipados para servicios, contexto GraphQL, transporte y estado frontend, sin introducir `any` en los helpers ni relajar los tipos existentes.

    #### Scenario: CA-9 Mocks reutilizables tipados

    La API de doubles compartidos SHALL exportarse desde `tests/vitest/helpers/doubles.ts`:

    ```ts
    export function crearMockFuncion<F extends (...args: never[]) => unknown>(): Mock<F>;

    export interface ContextoMockOptions {
      usuario?: Contexto['usuario'];
      configurarReq?: (req: Contexto['req']) => void;
      configurarRes?: (res: Contexto['res']) => void;
    }

    export function crearContextoMock(opciones?: ContextoMockOptions): Contexto;
    export function crearMockFetch(): Mock<typeof fetch>;
    ```

    `crearMockFuncion` SHALL fallar explícitamente si se invoca antes de configurarse y SHALL permitir configurar respuestas, rechazos e implementaciones mediante la API tipada de Vitest. La firma se derivará del servicio mediante `typeof servicio.funcion`; cubre funciones síncronas y asíncronas y no invoca servicios reales. `crearMockFetch` SHALL rechazar si se invoca sin configuración y nunca llamar al `fetch` real. Toda implementación proporcionada por una prueba SHALL evitar red y PostgreSQL.

    `crearContextoMock` SHALL crear un `Contexto` independiente en cada invocación. Por defecto `usuario` será `null`. `req` y `res` se obtendrán al invocar una aplicación Express aislada con instancias inicializadas de Node HTTP y un middleware tipado que capture ambos objetos. No se iniciará un servidor escuchando ni se conectará un socket. Las opciones permitirán configurar `usuario`, request y response mediante callbacks tipados. Los campos de request/sesión y el comportamiento de response que necesite cada caso se configurarán explícitamente. El helper no simulará un transporte HTTP activo.

    Los contratos de `scripts/vitest-pg-guard.ts` y `scripts/vitest-state-setup.ts` SHALL estar incluidos en el proyecto TypeScript estricto de Vitest. El setup de restauración SHALL cargarse después del guard mediante `setupFiles` con `sequence.setupFiles: 'list'`.

    - **GIVEN** un test unitario de resolver o frontend que reemplaza un servicio, contexto GraphQL o `fetch`
    - **WHEN** el test crea su doble con `crearMockFuncion`, `crearContextoMock` o `crearMockFetch` de los helpers compartidos, derivando mediante `typeof` el contrato real del servicio cuando corresponda
    - **THEN** cada doble conserva los parámetros y retornos del contrato real, las llamadas incompatibles producen un diagnóstico de TypeScript y las respuestas y errores configurados conservan esos tipos, sin usar `any`

    - El helper de contexto y los fixtures que invoquen directamente una aplicación Express mediante `IncomingMessage` y `ServerResponse` deben inicializar `req.url = '/'` y `req.method = 'GET'` antes de invocar la aplicación, para permitir la ejecución del middleware sin utilizar transporte HTTP real.

    #### Scenario: CA-10 Estado restaurado entre tests
    - **GIVEN** un test que modifica mocks, temporizadores, `fetch`, propiedades globales o `localStorage`
    - **WHEN** el test termina, incluso con una aserción fallida
    - **THEN** se restauran implementaciones, temporizadores y valores previos, y el siguiente test empieza sin estado mutable residual

    ### Requirement: Pruebas compartidas de Apollo y Express
    La infraestructura SHALL ofrecer patrones reutilizables para probar operaciones mediante `server.executeOperation` y peticiones HTTP mediante Supertest, usando las fábricas existentes sin alterar la configuración de seguridad del servidor.

    #### Scenario: CA-11 Ejecución directa de operación GraphQL
    - **GIVEN** un servidor Apollo creado con el SDL y resolvers de prueba
    - **WHEN** un test ejecuta una operación con contexto explícito mediante `executeOperation`
    - **THEN** puede verificar datos y errores GraphQL sin iniciar una conexión a la base de desarrollo

    #### Scenario: CA-12 Integración HTTP con Supertest
    - **GIVEN** una app de prueba creada con `crearApp` y SDL/resolvers de prueba
    - **WHEN** Supertest envía una operación a `/graphql`
    - **THEN** se verifican transporte, middleware y contexto de la app existente sin cambiar Apollo ni sus protecciones, y el ApolloServer asociado queda detenido en teardown mediante un handle de ciclo de vida aprobado

    ### Requirement: Autoverificación de la infraestructura
    La configuración SHALL incluir pruebas mínimas que comprueben selección de entornos y aislamiento de estado compartido.

    #### Scenario: CA-13 Verificación de entorno y restauración
    - **GIVEN** la configuración Vitest y los helpers de aislamiento
    - **WHEN** se ejecutan sus pruebas de infraestructura
    - **THEN** se verifica un caso Node, un caso DOM selectivo y la restauración de mocks, temporizadores y estado global entre casos
    ### 6. Integración al runner

    Se propone conservar la selección funcional explícita y la
    compatibilidad de la selección global de Node, sin incorporar
    los siete casos a Vitest ni a la batería de seguridad.

    La selección concreta, el modo efectivo y el mecanismo de delegación
    deberán acordarse expresamente antes de modificar los runners.

    No se incorporará el archivo al patrón tests/*.test.ts mientras
    no exista una entrada compatible y segura.

    No se cambiará process.env desde los casos ni se habilitarán
    modalidades heredadas sin acreditación.

    Cada selección autorizada deberá ejecutar exactamente una vez
    cada CA previsto, sin omisiones ni resultados exitosos ficticios.

    La aprobación de esta adopción no autoriza por sí sola las
    baterías generales ni otras suites.

    ### 7. Regresiones aisladas y evidencia

    Las regresiones deberán ejercitar los mecanismos reales de
    acreditación con puertos simulados, sin aplicación, red,
    PostgreSQL ni Docker reales.

    Se comprobarán rechazos previos a efectos, selección incorrecta,
    pérdida de garantías, propiedad, limpieza y cierre.

    No se admitirán dobles que confirmen siempre la acreditación.

    Se conservarán las regresiones existentes de reserva exclusiva
    y de limpieza de pedidos.

    Los cambios nuevos de infraestructura seguirán RED y GREEN auténticos.

    Los casos funcionales sobre comportamiento existente conservarán
    el primer resultado auténtico según el acuerdo previo del equipo.
    No se fabricarán fallos funcionales.

    ### 8. Validación operativa

    La ejecución real requiere integración revisada, perfil autorizado,
    custodia vigente, destino privado y selección exacta.

    Se acreditarán preparación, petición, persistencia, limpieza
    y cierre de todos los recursos.

    Se registrarán revisión, selección, entorno saneado, resultados
    individuales, código de salida y evidencia de cierre.

    El supervisor solo liberará la reserva tras confirmación positiva
    de cierre y ausencia de incertidumbre pendiente.

    Las reservas retenidas seguirán el procedimiento existente
    de recuperación supervisada.

    ## Risks / Trade-offs

    - Ampliación accidental de autorizaciones de otros consumidores.
    - Incompatibilidad entre fixtures y conexiones reservadas.
    - Pérdida de sesiones propias ante respuestas HTTP incompletas.
    - Preparación que altere datos anteriores o expectativas literales.
    - Descubrimiento automático antes de acreditar la suite.
    - Confusión entre verificación aislada y ejecución real.

    Ante contradicciones o falta de garantías se mantendrá el bloqueo
    y se elevará la decisión correspondiente al equipo.
    ✓ • 202ms

## Assistant

La rama actual solo despacha catálogo y pedidos. Encontré además hooks heredados que inicializan datos o borran por prefijo, por lo que filtrar por nombre no alcanza. El diseño va a exigir que cada selección se acredite antes de la carga y registre únicamente sus casos y hooks autorizados.

## Activity

    $ openspec new change adopcion-reserva-seguridad; openspec status --change adopcion-reserva-seguridad --json; openspec instructions proposal --change adopcion-reserva-seguridad --json
    - Creating change 'adopcion-reserva-seguridad' with schema 'spec-driven'...
    Created change 'adopcion-reserva-seguridad' at openspec\changes\adopcion-reserva-seguridad/
    Schema: spec-driven
    Next: openspec status --change adopcion-reserva-seguridad
    {
      "changeName": "adopcion-reserva-seguridad",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md",
          "existingOutputPaths": []
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\**\\*.md",
          "existingOutputPaths": []
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md",
          "existingOutputPaths": []
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "existingOutputPaths": []
        }
      },
      "isPlanningComplete": false,
      "isComplete": false,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "Run openspec instructions proposal --change \"adopcion-reserva-seguridad\" --json before writing that artifact."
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
          "status": "ready",
          "requires": []
        },
        {
          "id": "specs",
          "outputPath": "specs/**/*.md",
          "status": "blocked",
          "requires": [
            "proposal"
          ],
          "missingDeps": [
            "proposal"
          ]
        },
        {
          "id": "design",
          "outputPath": "design.md",
          "status": "blocked",
          "requires": [
            "proposal"
          ],
          "missingDeps": [
            "proposal"
          ]
        },
        {
          "id": "tasks",
          "outputPath": "tasks.md",
          "status": "blocked",
          "requires": [
            "specs",
            "design"
          ],
          "missingDeps": [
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
      "changeName": "adopcion-reserva-seguridad",
      "artifactId": "proposal",
      "schemaName": "spec-driven",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "outputPath": "proposal.md",
      "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md",
      "existingOutputPaths": [],
      "description": "Initial proposal document outlining the change",
      "instruction": "Create the proposal document that establishes WHY this change is needed.\n\nSections:\n- **Why**: 1-2 sentences on the problem or opportunity. What problem does this solve? Why now?\n- **What Changes**: Bullet list of changes. Be specific about new capabilities, modifications, or removals. Mark breaking changes with **BREAKING**.\n- **Capabilities**: Identify which specs will be created or modified:\n  - **New Capabilities**: List capabilities being introduced. Each becomes a new `specs/<capability-path>/spec.md`. Name each capability for a durable system behavior (for example, `user-auth`), not the work in this change (for example, `add-login-endpoint`). Choose a cohesive boundary that can own related requirements as the system evolves; avoid broad catch-all capabilities. Use kebab-case for path segments you introduce (e.g., `user-auth` or `identity/user-auth`) and follow the project's existing spec organization.\n  - **Modified Capabilities**: List existing capabilities whose REQUIREMENTS are changing. Only include if spec-level behavior changes (not just implementation details). Each needs a delta spec file. Use the exact existing path under `openspec/specs/`. Leave empty if no requirement changes.\n- **Impact**: Affected code, APIs, dependencies, or systems.\n\nIMPORTANT: The Capabilities section is critical. It creates the contract between\nproposal and specs phases. Research existing specs before filling this in:\nrun `openspec list --specs` for the project's capability inventory, then\n`openspec show \"<spec-id>\" --type spec --json --no-scenarios` for any that\nlook related - that returns a capability's purpose and requirement texts\nwithout pulling whole spec files into context. Append `--store \"<id>\"` to\nboth commands only for a registered standalone store, and keep `--type\nspec`: a change and a spec sharing a name is otherwise an ambiguous-item\nerror. `openspec list` without `--specs` lists in-flight changes, not\nspecs - it never shows what the project already covers. Reuse an existing\ncapability's exact path instead of introducing a near-duplicate name.\nThe filtered read is only an overview. Before deciding what is already\ncovered or what should change, read each relevant spec in full, including\nscenarios, with `openspec show \"<spec-id>\" --type spec` (same `--store` rule).\nEach capability listed here will need a corresponding spec file.\n\nEvery change must either declare at least one capability (new or\nmodified) or explicitly opt out of specs: `openspec validate` rejects a\nchange with zero deltas unless the change's `.openspec.yaml` sets\n`skip_specs: true`. Use `skip_specs: true` only when no spec-level\nbehavior changes (pure refactor, tooling, docs) - specs describe\nbehavior, so if behavior does not change, no spec should change either.\nDo not invent a requirement just to satisfy validation.\n\nKeep it concise (1-2 pages). Focus on the \"why\" not the \"how\" -\nimplementation details belong in design.md.\n\nThis is the foundation - specs, design, and tasks all build on this.\n",
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.",
      "template": "# Proposal\n\n## Why\n\n<!-- Explain the motivation for this change. What problem does this solve? Why now? -->\n\n## What Changes\n\n<!-- Describe what will change. Be specific about new capabilities, modifications, or removals. -->\n\n## Capabilities\n\n### New Capabilities\n<!-- Capabilities being introduced. Name each capability for a cohesive system\n     behavior that can own related requirements as the system evolves. Do not name\n     implementation tasks or proposal sections. Avoid broad catch-all names. Use\n     kebab-case for path segments you introduce (e.g., user-auth or identity/user-auth)\n     that follow the project's existing spec organization. Each creates\n     specs/<capability-path>/spec.md. -->\n- `<capability-path>`: <brief description of what this capability covers>\n\n### Modified Capabilities\n<!-- Existing capabilities whose REQUIREMENTS are changing (not just implementation).\n     Only list here if spec-level behavior changes. Each needs a delta spec file.\n     Use the exact existing path under openspec/specs/. Leave empty if no requirement\n     changes. A change with no capabilities at all (pure refactor, tooling, docs)\n     must set `skip_specs: true` in its .openspec.yaml - openspec validate rejects\n     a zero-delta change without that marker. Do not invent a requirement just to\n     satisfy validation. -->\n- `<existing-capability-path>`: <what requirement is changing>\n\n## Impact\n\n<!-- Affected code, APIs, dependencies, systems -->\n",
      "dependencies": [],
      "unlocks": [
        "specs",
        "design"
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    ✓ • 1.82s

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\proposal.md
    # Adopción de la reserva para pruebas de seguridad

    ## Por qué

    Los consumidores de C necesitan ejecutar casos HTTP de seguridad con recursos propios y cierre verificable. La entrada reservada actual admite catálogo y pedidos, mientras que las suites históricas de seguridad cargan hooks y dependencias adicionales.

    ## Qué cambia

    - Incorporar admisiones explícitas e independientes para falla 30, CSRF TP4 y CSRF de cookies. Acreditar el participante y su selección antes de cargar el grafo de la suite.
    - Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
    - Definir verificación aislada de infraestructura y condiciones de acreditación operativa por selección. La entrega a C incluye el contrato de preparación, persistencia, limpieza y evidencia.

    ## Capacidades

    ### Capacidades nuevas

    Ninguna.

    ### Capacidades modificadas

    - `reserva-exclusiva-testing` incorpora la admisión, el ciclo de vida y la verificación de las selecciones de seguridad. El contrato previo está en el change homónimo. Los contratos de los consumidores y de la fixture se referencian desde el diseño.

    ## Impacto

    E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. `feat/infra-reserva-compartida-impl` aporta la fixture y el acceso reservado pendientes de revisión e integración. Su disponibilidad es una precondición para la acreditación real.

    El alcance se limita a infraestructura de testing y su documentación. Quedan fuera producción, SDL, dependencias, frontend, retiro del GET CSRF, Playwright, adaptación de los casos de C y habilitación de runners generales. Catálogo, pedidos, migración funcional, falla 30 y los recorridos CSRF conservan autorizaciones independientes.

## Activity

    $ rg -n 'crearApp|servidor|default|stop|listen' src/app.ts; rg -n 'uploads|HTTP|custodia|operat' openspec/changes/adopcion-reserva-limpieza-pedidos/design.md; rg -n 'Sesion|sesion' src/graphql/contexto.ts src/graphql/resolvers/mutation.ts src/middleware/auth.ts src/middleware/csrf.ts src/routes/auth.routes.ts; git rev-parse --short HEAD
    20:import { crearServidor } from './graphql/servidor';
    21:import type { ResolversGraphQL } from './graphql/servidor';
    53:export function crearApp(opciones: OpcionesGraphQL = {}): Express {
    55:  const servidor = crearServidor({ typeDefs, resolvers: opciones.resolvers ?? resolvers });
    73:          defaultSrc: ["'self'"],
    94:    expressMiddleware(servidor, { context: crearContexto })
    127:export default crearApp();
    52:### 5. Validación operativa
    56:La validación operativa requiere integrar las correcciones, acreditar el perfil autorizado y verificar el ciclo completo de reserva y cierre.
    66:- Confusión entre evidencia aislada y validación operativa.
    src/middleware/csrf.ts:3:import { obtenerSesion } from './sesion';
    src/middleware/csrf.ts:51:  const sesion = obtenerSesion(req);
    src/middleware/csrf.ts:52:  if (sesion) {
    src/middleware/csrf.ts:58:    if (!tokenRecibido || !compararToken(tokenRecibido, sesion.csrfToken)) {
    src/graphql/resolvers/mutation.ts:11:import * as sesion from '../../services/sesion.service';
    src/graphql/resolvers/mutation.ts:13:import type { Comentario, Usuario, UsuarioSesion, UsuarioSinClave } from '../../tipos';
    src/graphql/resolvers/mutation.ts:18:import { normalizarRol, requerirRol, requerirSesion } from '../seguridad';
    src/graphql/resolvers/mutation.ts:215:   * Inicia sesión (design de `sesion`, sección 2). El intento se cuenta antes de validar:
    src/graphql/resolvers/mutation.ts:217:   * válidas. `iniciarSesion` lo descuenta, con la misma clave, si el login es exitoso.
    src/graphql/resolvers/mutation.ts:221:  login: async (_padre: unknown, args: unknown, ctx: Contexto): Promise<UsuarioSesion> => {
    src/graphql/resolvers/mutation.ts:222:    const bloqueado = await sesion.registrarIntento(claveIntentos(ctx.req));
    src/graphql/resolvers/mutation.ts:231:    const usuario = await sesion.iniciarSesion(ctx.req, ctx.res, credenciales);
    src/graphql/resolvers/mutation.ts:242:    sesion.cerrarSesion(ctx.req, ctx.res);
    src/graphql/resolvers/mutation.ts:249:   * cierra todas las sesiones del usuario, incluida la de esta petición: la respuesta llega
    src/graphql/resolvers/mutation.ts:257:    const usuario = requerirSesion(ctx);
    src/graphql/resolvers/mutation.ts:277:    const usuario = requerirSesion(ctx);
    src/graphql/resolvers/mutation.ts:301:   * nadie puede cambiarse el propio (dec. 26). El service cierra las sesiones del usuario
    src/graphql/resolvers/mutation.ts:327:   * El service aplica las reglas y cierra las sesiones del usuario después de guardar.
    src/routes/auth.routes.ts:4:import { crearSesion, destruirSesion, obtenerSesion } from '../middleware/sesion';
    src/routes/auth.routes.ts:37:    crearSesion(req, res, {
    src/routes/auth.routes.ts:65:  destruirSesion(req);
    src/routes/auth.routes.ts:72:  const sesion = obtenerSesion(req);
    src/routes/auth.routes.ts:73:  if (!sesion) {
    src/routes/auth.routes.ts:76:  res.json({ usuario: sesion.usuario });
    src/routes/auth.routes.ts:79:// Ruta para leer el Token csrf de la sesion activa
    src/routes/auth.routes.ts:81:  const sesion = obtenerSesion(req);
    src/routes/auth.routes.ts:82:  if (!sesion) {
    src/routes/auth.routes.ts:86:    csrfToken: sesion.csrfToken,
    src/routes/auth.routes.ts:87:    token: sesion.csrfToken,
    src/middleware/auth.ts:3:import { obtenerSesion } from './sesion';
    src/middleware/auth.ts:16:export function requiereSesion(req: Request, res: Response, next: NextFunction) {
    src/middleware/auth.ts:17:  const sesion = obtenerSesion(req);
    src/middleware/auth.ts:18:  if (!sesion) {
    src/middleware/auth.ts:21:  req.usuario = sesion.usuario;
    src/middleware/auth.ts:22:  req.sesion = sesion;
    src/graphql/contexto.ts:3:import { obtenerSesion } from '../middleware/sesion';
    src/graphql/contexto.ts:4:import type { UsuarioSesion } from '../tipos';
    src/graphql/contexto.ts:14:  usuario: UsuarioSesion | null;
    src/graphql/contexto.ts:28:  const sesion = obtenerSesion(req);
    src/graphql/contexto.ts:30:    usuario: sesion?.usuario ?? null,
    src/graphql/contexto.ts:31:    csrfToken: sesion?.csrfToken ?? null,
    9206c1f
    ✓ • 82ms

## Activity

    $ openspec status --change adopcion-reserva-seguridad --json; openspec instructions design --change adopcion-reserva-seguridad --json; openspec instructions specs --change adopcion-reserva-seguridad --json; Get-Content -Encoding utf8 openspec/changes/adopcion-reserva-seguridad/proposal.md
    {
      "changeName": "adopcion-reserva-seguridad",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\**\\*.md",
          "existingOutputPaths": []
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md",
          "existingOutputPaths": []
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "existingOutputPaths": []
        }
      },
      "isPlanningComplete": false,
      "isComplete": false,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "Run openspec instructions specs --change \"adopcion-reserva-seguridad\" --json before writing that artifact."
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
          "status": "ready",
          "requires": [
            "proposal"
          ]
        },
        {
          "id": "design",
          "outputPath": "design.md",
          "status": "ready",
          "requires": [
            "proposal"
          ]
        },
        {
          "id": "tasks",
          "outputPath": "tasks.md",
          "status": "blocked",
          "requires": [
            "specs",
            "design"
          ],
          "missingDeps": [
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
      "changeName": "adopcion-reserva-seguridad",
      "artifactId": "design",
      "schemaName": "spec-driven",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "outputPath": "design.md",
      "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md",
      "existingOutputPaths": [],
      "description": "Technical design document with implementation details",
      "instruction": "Create the design document that explains HOW to implement the change.\n\nWhen to include design.md (create only if any apply):\n- Cross-cutting change (multiple services/modules) or new architectural pattern\n- New external dependency or significant data model changes\n- Security, performance, or migration complexity\n- Ambiguity that benefits from technical decisions before coding\n\nSections:\n- **Context**: Only the current state and constraints needed to explain the approach. Reference the proposal for motivation instead of restating it (e.g., \"See proposal.md - Why\").\n- **Goals / Non-Goals**: What this design achieves and explicitly excludes. Don't restate the proposal's scope - add only design-level boundaries.\n- **Decisions**: Key technical choices with rationale (why X over Y?). Include alternatives considered for each decision.\n- **Risks / Trade-offs**: Known limitations, things that could go wrong. Format: [Risk] → Mitigation\n- **Migration Plan**: Steps to deploy, rollback strategy (if applicable)\n- **Open Questions**: Unknowns that can safely be answered later without\n  changing the specs, the approach, or the task breakdown. Omit if none.\n\nOpen questions are for genuinely deferrable unknowns, not decisions you\nskipped. If a question would change the specs, the chosen approach, or\nthe task breakdown, resolve it now - ask the user instead of guessing.\n\nFocus on architecture and approach, not line-by-line implementation.\nThe proposal covers why and what; design covers how. Reference the\nproposal for motivation and, once written, the specs for requirements -\nif a section would only restate them, point to them instead.\n\nGood design docs explain the \"why\" behind technical decisions.\n",
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.",
      "template": "# Design\n\n## Context\n\n<!-- Current state and constraints that shape the approach. See proposal.md for motivation - don't restate it -->\n\n## Goals / Non-Goals\n\n**Goals:**\n<!-- What this design aims to achieve -->\n\n**Non-Goals:**\n<!-- What is explicitly out of scope -->\n\n## Decisions\n\n<!-- Key design decisions with rationale and alternatives considered -->\n\n## Risks / Trade-offs\n\n<!-- Known risks and trade-offs -->\n",
      "dependencies": [
        {
          "id": "proposal",
          "done": true,
          "path": "proposal.md",
          "description": "Initial proposal document outlining the change"
        }
      ],
      "unlocks": [
        "tasks"
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    {
      "changeName": "adopcion-reserva-seguridad",
      "artifactId": "specs",
      "schemaName": "spec-driven",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "outputPath": "specs/**/*.md",
      "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\**\\*.md",
      "existingOutputPaths": [],
      "description": "Detailed specifications for the change",
      "instruction": "Create specification files that define WHAT the system should do.\n\nA spec is a behavior contract, not an implementation plan.\n\nGood spec content:\n- Observable behavior users or downstream systems rely on\n- Inputs, outputs, and error conditions\n- External constraints (security, privacy, reliability, compatibility)\n- Scenarios that can be tested or explicitly validated\n\nAvoid in specs:\n- Internal class/function names\n- Library or framework choices\n- Step-by-step implementation details\n- Detailed execution plans (those belong in design.md or tasks.md)\n\nQuick test: if the implementation can change without changing externally\nvisible behavior, it likely does not belong in the spec.\n\nCreate one spec file per capability listed in the proposal's Capabilities section.\n`<capability-path>` is the spec directory relative to `specs/` (for example,\n`user-auth` or `identity/user-auth`). Preserve the full path:\n- New capabilities: use the exact path from the proposal at `specs/<capability-path>/spec.md`. Any path segment newly introduced in the proposal must be kebab-case. Follow the project's existing organization; do not add a new domain level when the project uses a flat layout.\n- Modified capabilities: use the exact existing path from `openspec/specs/<capability-path>/` when creating the delta at `specs/<capability-path>/spec.md`. Run `openspec list --specs` to confirm that path before writing the delta, appending `--store \"<id>\"` only for a registered standalone store - a mistyped or invented path targets a capability that does not exist rather than the one you meant. Do not move or rename the capability.\n\nWrite the spec files one at a time, so the user sees progress and an\ninterrupted run keeps the files it already wrote:\n- Before writing anything, compare the capabilities the proposal lists\n  with the `specs/<capability-path>/spec.md` files that already exist,\n  and start with the first capability that has no file. Do not rewrite\n  an existing file unless the user asks you to.\n- Before each file, say in one line which capability you are writing.\n- Write each file as soon as you have drafted it. Do not plan every file\n  before writing the first.\n- Stop when every capability the proposal lists has its file.\n\nThere must be at least one spec file unless the change's `.openspec.yaml`\nsets `skip_specs: true` (no spec-level behavior change) - `openspec validate`\nrejects a zero-delta change without that marker. If the proposal lists no\ncapabilities and `skip_specs` is not set, revisit the proposal first.\n\nDelta operations (use ## headers):\n- **ADDED Requirements**: New capabilities\n- **MODIFIED Requirements**: Changed behavior - MUST include full updated content\n- **REMOVED Requirements**: Deprecated features - MUST include **Reason** and **Migration**\n- **RENAMED Requirements**: Name changes only - use FROM:/TO: format\n\nFormat requirements:\n- Each requirement: `### Requirement: <name>` followed by description\n- Use SHALL/MUST for normative requirements (avoid should/may)\n- Each scenario: `#### Scenario: <name>` with WHEN/THEN format\n- **CRITICAL**: Scenarios MUST use exactly 4 hashtags (`####`). Using 3 hashtags or bullets will fail silently.\n- Every requirement MUST have at least one scenario.\n- Every scenario MUST have a WHEN/GIVEN step (its trigger) and a THEN step (its outcome). A scenario with only AND lines or plain prose still counts as a scenario, but `openspec validate` flags it as a warning: normal validation still passes, but `openspec validate --strict` fails on it.\n- Keep each requirement's description (the text between `### Requirement:` and its first scenario) to 500 characters or fewer. `openspec validate` flags longer descriptions in ADDED requirements and in the main spec. This is a warning: normal validation still passes, but `openspec validate --strict` fails on it. When writing a new requirement, state one behavior per requirement: move examples and edge cases into scenarios, and split a requirement that covers several behaviors into separate `### Requirement:` blocks, each with its own scenarios. Under MODIFIED, keep the existing requirement block whole; never split, trim or rewrite existing text just to meet the length. Split an existing long requirement only when the user asks for it, in a change made for that purpose: under MODIFIED, keep its header and every scenario and cut its description down to one behavior without changing its meaning, then add each behavior you removed as its own ADDED requirement with its own scenarios.\n\nNew capabilities only: the delta spec's first section is `## Purpose` -\none or two sentences (50+ characters, or `openspec validate --strict`\nreports it as too brief) describing what the capability is for. Archive\ncopies it into the main spec it creates; without it the new main spec is\nleft with a `TBD ... Update Purpose after archive` placeholder to fill in\nby hand. Do NOT add `## Purpose` to a delta for an existing capability -\nthat spec already has one and the delta's is ignored. To change an\nexisting capability's Purpose - including a leftover `TBD` placeholder -\nedit `<planningHome.root>/openspec/specs/<capability-path>/spec.md`\ndirectly. `planningHome.root` comes from the `openspec instructions ...\n--json` response. Always use it rather than a repo-relative path: it\nresolves to the store whenever the change lives in one - whether that\ncame from `--store`, a project `store:` pointer, or a global default\nstore - and to the current repository otherwise. Do not try to work out\nwhich case applies; the field already has.\n\nMODIFIED requirements workflow:\n1. Locate the existing requirement in `<planningHome.root>/openspec/specs/<capability-path>/spec.md` (the same store-aware root as above)\n2. Copy the ENTIRE requirement block (from `### Requirement:` through all scenarios)\n3. Paste under `## MODIFIED Requirements` and edit to reflect new behavior\n4. Ensure header text matches exactly (whitespace-insensitive)\n\nCommon pitfall: Using MODIFIED with partial content loses detail at archive time.\nIf adding new concerns without changing existing behavior, use ADDED instead.\n\nExample (a new capability, so its first section is `## Purpose`):\n```\n# Spec Delta\n\n## Purpose\n\nLets users take their data out of the product in a portable format.\n\n## ADDED Requirements\n\n### Requirement: User can export data\nThe system SHALL allow users to export their data in CSV format.\n\n#### Scenario: Successful export\n- **WHEN** user clicks \"Export\" button\n- **THEN** system downloads a CSV file with all user data\n\n## REMOVED Requirements\n\n### Requirement: Legacy export\n**Reason**: Replaced by new export system\n**Migration**: Use new export endpoint at /api/v2/export\n```\n\nSpecs should be testable - each scenario is a potential test case.\n",
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.",
      "rules": [
        "Cada requisito tiene al menos un escenario con el encabezado \"#### Scenario: CA-N ...\".",
        "Los escenarios usan GIVEN, WHEN y THEN.",
        "Los errores esperados indican su extensions.code."
      ],
      "template": "# Spec Delta\n\n## Purpose\n<!-- New capabilities only: one or two sentences (50+ characters) on what this capability is for. Delete this section for an existing capability. -->\n\n## ADDED Requirements\n\n### Requirement: <!-- requirement name -->\n<!-- requirement text -->\n\n#### Scenario: <!-- scenario name -->\n- **WHEN** <!-- condition -->\n- **THEN** <!-- expected outcome -->\n",
      "dependencies": [
        {
          "id": "proposal",
          "done": true,
          "path": "proposal.md",
          "description": "Initial proposal document outlining the change"
        }
      ],
      "unlocks": [
        "tasks"
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    # Adopción de la reserva para pruebas de seguridad

    ## Por qué

    Los consumidores de C necesitan ejecutar casos HTTP de seguridad con recursos propios y cierre verificable. La entrada reservada actual admite catálogo y pedidos, mientras que las suites históricas de seguridad cargan hooks y dependencias adicionales.

    ## Qué cambia

    - Incorporar admisiones explícitas e independientes para falla 30, CSRF TP4 y CSRF de cookies. Acreditar el participante y su selección antes de cargar el grafo de la suite.
    - Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
    - Definir verificación aislada de infraestructura y condiciones de acreditación operativa por selección. La entrega a C incluye el contrato de preparación, persistencia, limpieza y evidencia.

    ## Capacidades

    ### Capacidades nuevas

    Ninguna.

    ### Capacidades modificadas

    - `reserva-exclusiva-testing` incorpora la admisión, el ciclo de vida y la verificación de las selecciones de seguridad. El contrato previo está en el change homónimo. Los contratos de los consumidores y de la fixture se referencian desde el diseño.

    ## Impacto

    E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. `feat/infra-reserva-compartida-impl` aporta la fixture y el acceso reservado pendientes de revisión e integración. Su disponibilidad es una precondición para la acreditación real.

    El alcance se limita a infraestructura de testing y su documentación. Quedan fuera producción, SDL, dependencias, frontend, retiro del GET CSRF, Playwright, adaptación de los casos de C y habilitación de runners generales. Catálogo, pedidos, migración funcional, falla 30 y los recorridos CSRF conservan autorizaciones independientes.
    ✓ • 1.39s

## Assistant

Voy a agregar un único delta a `reserva-exclusiva-testing`. Los criterios nuevos cubrirán admisión, selección y cierre. Los contratos HTTP y las aserciones siguen definidos en los changes de C.

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md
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
    - **WHEN** se realiza una ejecución operativa posterior acordada con C
    - **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    - **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\design.md
    # Diseño de la adopción reservada de seguridad

    ## Contexto

    La revisión estática de `9206c1f` distingue los siguientes contratos y puntos de integración.

    | Fuente | Aplicación en este change |
    | --- | --- |
    | `reserva-exclusiva-testing` | Marca persistente por destino, bloqueo PostgreSQL, canal de acreditación, guardas, pérdida y cierre supervisado. El delta agrega CA-15 a CA-26 a esa misma capacidad. |
    | `base-testing` y decisión 56 | Base exclusiva con esquema preparado, rol dedicado de privilegios mínimos, configuración explícita y destino privado. Se verifica base, usuario efectivo y de sesión y privilegios en el cliente usado. |
    | `infra-testing` | Runners separados, selección explícita, guard de pg antes del setup de estado y restauración de dobles. |
    | `adopcion-reserva-limpieza-pedidos` | Precedente de selección cerrada, inventario de eventos de Node, preparación propia, escucha privada y cierre. Su permiso CA-19/20 y su preparación del catálogo son específicos de pedidos. |
    | `adopcion-reserva-migracion-funcional-tp4` | Adopción aparte para los CA de migración, con recursos y selección propios y acuerdo independiente sobre runners. |
    | `fixtures-usuario-uuid-externo` | Firma compatible, UUID v4 canónico, alta sin apropiación, identificación y baja verificadas, errores agregados. |
    | `verificacion-autorizacion-campos` | Contrato de falla 30 para la creación de pedidos, con propiedad de recursos por caso y rol. |
    | `adaptacion-tests-tp4-csrf-graphql` y `migracion-csrf-token-graphql` | Contrato de C para adaptar consumidores, con `Query.csrfToken` y GET transitorio de la decisión 17. En el árbol actual están el campo GraphQL, su lectura en el contexto y el GET transitorio. Su presencia en código requiere ratificar revisión y evidencia antes de habilitar los consumidores. |

    La rama `feat/infra-reserva-compartida-impl` se inspeccionó por referencia Git. Allí `obtenerAccesoFixtureUsuario` vincula la fixture con el pool reservado fijado por `src/db.ts` y acota las consultas a preparación y limpieza. La fixture revisa el mapa real `sesiones` por coincidencia conjunta de id y username, detecta discordancias y retira las entradas propias antes de eliminar la fila. Con reserva, el alta incierta sigue la política del proveedor y de retención. La recuperación histórica por hash tiene su propio flujo. Esa rama sigue pendiente de integración y su fixture no confirma el fin del trabajo HTTP.

    ## Objetivo y límites

    E entrega una entrada reservada, el límite HTTP, la coordinación con la fixture, las señales de pérdida y cierre, los puertos de acceso e instrucciones de acreditación. C registra los casos y subcasos, usa las interfaces, implementa sus auxiliares y agentes, y prepara, comprueba y limpia los recursos específicos. El protocolo de limpieza de C debe dejar tiempo al drenaje y aportar evidencia de propiedad. El cambio queda en el perímetro de testing.

    ## Decisiones

    ### Admisión y arranque

    En el árbol actual, `scripts/testing/entrada-piloto-docker.ts` valida constancia y selección y compone el supervisor. `supervisor-piloto-docker.ts` distingue catálogo por defecto y pedidos por su opción explícita. La comparación vigente comprueba una ruta y sus capacidades. `control-piloto-docker.ts` acredita al hijo por IPC y solo despacha esos participantes. Ninguno admite todavía seguridad. `bootstrap-reserva.ts` espera acreditación, instala guarda y después autoriza carga. El participante de pedidos instala el proveedor, distingue preparación, petición, persistencia y limpieza, usa `node:test` en el proceso acreditado y controla la escucha y el cierre. Esos mecanismos son el precedente para la adopción.

    La entrada de seguridad exige una selección explícita vinculada a la constancia y a la revisión. Su inventario declarativo se puede validar sin evaluar un módulo de la suite, hooks o dependencias con efectos. Vincular selección, archivo, bloque, casos padre, subcasos, capacidades, modo y recursos requeridos a la asignación del supervisor y a la solicitud del participante. Validar coincidencia exacta en la entrada, el despacho y el bootstrap. Acreditar canal, ejecución, instancia/base y proceso por PID e inicio. Revalidar vigencia entre pasos asíncronos. Denegar variables heredadas, precargas y modos incompatibles conforme a la guarda existente. Una marca, una variable o conocer el nombre de un archivo son insuficientes para acreditar el participante.

    Secuencia del participante: acreditar → instalar guardas y proveedor antes de fijar `src/db.ts` → comprobar precondiciones de recursos y permiso de escucha privada → cargar por la ruta acreditada → ejecutar y observar el inventario exacto → drenar y limpiar → entregar evidencia al supervisor. El plano de control conserva sus propias sondas previas y su sesión de bloqueo según el protocolo vigente. La carga de la suite excluye registros de hooks históricos por la ruta reservada, incluso si Node omitiría sus casos. Un filtro de nombres o el análisis de eventos posterior sirven para comprobar ejecución, pero llegan tarde para impedir imports y hooks. Verificar antes de cargar que el punto de entrada registrado para la revisión contiene solo el grafo y el registro autorizados. Al terminar, comprobar cantidad, jerarquía, identidad y resultado por caso y subcaso.

    El perfil concreto debe estar acreditado por la modalidad existente, hoy con un precedente operativo Docker Desktop/WSL bajo custodia. Mantener inventario de daemon, proyecto, contenedor, volumen, red y miembros autorizados, PostgreSQL sin puerto publicado y sin app externa activa. El bootstrap admite solo `NODE_ENV=test` con configuración explícita. No inferir de localhost, `db-test`, una constancia previa o una aprobación para pedidos que este destino o consumidor ya están habilitados. La entrada histórica de seguridad, la delegación de introspección y los scripts generales conservan su alcance vigente.

    ### Falla 30

    Selección calificada por change `verificacion-autorizacion-campos`, capacidad `autorizacion` y archivo `tests/seguridad-graphql.test.ts`. Los casos nuevos aún no están registrados. Los identificadores siguientes expresan criterios y roles, con los títulos exactos de Node a fijar con C cuando existan.

    | CA | Unidad de evidencia | PostgreSQL y sesión |
    | --- | --- | --- |
    | CA-24 | Un caso de privacidad de cliente anónimo | Producto y pedido propios, sin sesión. |
    | CA-25 | Un caso de privacidad de cliente con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
    | CA-26 | Padre y subtests secuenciales independientes MOZO, BARISTA y ADMIN | Producto, pedido, usuario y sesión independientes por rol. |
    | CA-27 | Un caso anónimo de autorización de pedidos de mesa | Producto y pedido propios, sin sesión. |
    | CA-28 | Un caso de autorización de pedidos de mesa con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
    | CA-29 | Padre y subtests secuenciales independientes MOZO, BARISTA y ADMIN | Producto, pedido, usuario y sesión independientes por rol. |

    Actualmente el archivo contiene otros CA-24 a CA-28 sobre servidor REST e introspección. El `before(conservarDestino)` raíz verifica configuración y caché y puede ser incompatible con una carga ya inicializada por un auxiliar. El `beforeEach` raíz carga app y resolvers por la ruta histórica. La delegación en `entorno-seguridad.ts` puede lanzar workers en desarrollo y el bloque de introspección usa un hijo. La selección reservada registra su bloque independiente y evita esos hooks y delegaciones, con las validaciones de destino provistas por la reserva. La delegación histórica puede conservar sus guardas y su modo en su ruta propia. Evitar importar `helpers.ts` solo para obtener un cierre del pool. Su `after` global puede adelantarse a la limpieza y su grafo alcanza app, db e inicializador. El participante supervisa el cierre del pool tras los cierres por caso.

    C conserva el UUID por caso y rol, el registro de recursos antes de escribir, los ids y las comprobaciones de vínculo y propiedad de `verificacion-autorizacion-campos`. La sesión sintética donde corresponda se registra en el mapa real. El candidato a pedido después de una respuesta incompleta se comprueba conforme a ese change, aun cuando la mutación haya devuelto un error de campo.

    ### CSRF TP4 y cookies

    Dar autorizaciones explícitas separadas a los recorridos de `tests/seguridad.test.ts` y de `tests/seguridad-sesion-cookies.test.ts`. Al acordar cada selección, fijar su conjunto exacto de criterios y subcasos, con recursos compatibles. Esta tabla usa los criterios del change de adaptación y distingue las comprobaciones que podrían aislarse del estado actual de importación. La selección requiere títulos exactos cuando C los registre. Los índices son referencias a casos heredados, no títulos futuros.

    | Capacidad y criterio de la adaptación | Archivo y referencia actual | Recurso para un recorrido real y posibilidad de aislar |
    | --- | --- | --- |
    | `sesion` CA-66 y CA-67 | `seguridad.test.ts`, cobertura nueva del lector | Las observaciones de transporte y cancelación admiten dobles. La comprobación HTTP de lectura puede usar el mapa real con sesión sintética o sin sesión y no necesita SQL propio. El grafo y los hooks actuales impiden declarar ese archivo aislado. |
    | `sesion` CA-68 y CA-69 | `seguridad.test.ts`, cobertura nueva de respuestas y verbos | Dobles aislados para errores y observación de peticiones. Una escritura real de un auxiliar depende del recurso de su ruta y se acredita por su recorrido. |
    | `sesion` CA-70 | `seguridad.test.ts`, cobertura nueva de envío directo | La ausencia de consulta previa admite doble. Las comprobaciones de respuesta con login válido o alta/cambio real de pedido requieren PostgreSQL. El transporte GraphQL JSON conserva sus controles y el requisito SQL de la operación concreta. |
    | `sesion` CA-71 | `seguridad.test.ts`, logout heredado | PostgreSQL para fixture y login REST real. Logout REST y observación del mapa real. |
    | `crear-pedido` CA-72 | `seguridad.test.ts`, alta REST con y sin token | PostgreSQL para login, producto activo, persistencia y limpieza por propiedad. El producto de la selección de pedidos no se presume disponible. |
    | `imagenes-ruta` CA-73 y CA-74 | `seguridad.test.ts`, rechazo heredado y caso de confinamiento nuevo | PostgreSQL para fixture y login. Árbol de archivos propio, ruta canónica y confinamiento comprobado. El rechazo de formato y el alta permitida se acreditan por separado. |
    | `administracion` CA-75 y CA-76 | `seguridad.test.ts`, validaciones heredadas de conexión | PostgreSQL para fixture y login. Proceso aislado, con el límite de lanzamiento de procesos observado y sin delegar a procesos reales, conforme al contrato de C. Se conservan ruta y validadores reales. |
    | `sesion-cookies` CA-1 y CA-2 | `seguridad-sesion-cookies.test.ts`, dos casos existentes | CA-1 usa una sesión sintética en el almacén real y CA-2 no necesita sesión válida. El bloque actual prepara base y crea usuario con login, por lo que hoy arrastra PostgreSQL aun para CA-2. Separar esos hooks es requisito para acreditar una ejecución sin SQL. CA-3 mantiene su contrato y CA-4 a CA-9 conservan su cobertura histórica. |

    `seguridad.test.ts` importa db y helpers a nivel de módulo. Su `before` raíz llama a `limpiarDatosDePrueba`. Los grupos de CSRF, validación, autenticación y conexión tienen `before` con `prepararBase` y `after` con limpieza global. `helpers.ts` importa app, db e `inicializarBase`, registra el `after` que termina el pool y contiene altas con actualización en conflicto y bajas colectivas. `seguridad-sesion-cookies.test.ts` importa app, sesiones y helpers estáticamente, y comparte un `before` con usuario fijo y un `after` que lo borra y cierra sesiones por id. En estas dos suites, aislar registro y dependencias de los recorridos de C y dejar fuera los hooks históricos del recorrido reservado. Importar app puede alcanzar db aun si las solicitudes previstas no consultan SQL. Para dobles revisar también `tests/vitest/helpers/doubles.ts`, cuyos loaders llegan a servicios que importan db. La viabilidad aislada de una comprobación no habilita una modalidad operativa adicional.

    Para los casos autenticados, C conserva un único agente Supertest y la misma sesión efectiva desde el login hasta la operación. Usar POST JSON a GraphQL para la consulta nombrada del token propio y conservar el transporte REST previsto para la escritura, con el token en `X-CSRF-Token` y mismo origen según la decisión 17 y el contrato de adaptación. Los flujos anónimos y negativos deliberados conservan su semántica. Preservar `Secure`, `HttpOnly`, `SameSite`, origen, sesión, rol, validación CSRF y `csrfPrevention` de Apollo. El transporte privado existente permite loopback con puerto efímero y puede acreditar su cierre. El doble de procesos de C observa el límite de efectos del sistema operativo, con aislamiento, calibración y restauración a cargo de C. Los controles HTTP siguen siendo reales. Las selecciones de archivos requieren fijar el árbol propio antes de cargar configuración, comprobar confinamiento y acreditar limpieza y preservación de artefactos ajenos. E entrega los límites de recursos y ciclo de vida, y C prepara las verificaciones específicas.

    ### Sesiones, drenaje y cierre

    Mantener `conUsuarioExclusivo(rol, caso, opciones?: Readonly<{ uuid: string }>): Promise<void>` y `{ id, username, password }` en el callback. El UUID externo canónico se conserva íntegro en `fx_<uuid>` y correlaciona recursos. La propiedad exige evidencia adicional de id, username y hash de la creación para la baja del usuario. Las operaciones del fixture pasan por el acceso del proveedor asociado al pool fijado. Preparación, petición, persistencia y limpieza conservan sus propósitos y sus guardas por conexión y despacho. No se permite el fallback al pool histórico en una selección reservada.

    La aplicación real y la fixture comparten proceso y la misma instancia de `src/middleware/sesion.ts`. REST y el contexto GraphQL leen ese módulo. El participante debe poder acreditar la identidad del mapa y observar que una sesión creada por el servidor se retira desde ese mismo mapa, incluso si se pierde la respuesta de login. La coincidencia por id y username permite retirar esas sesiones sin depender de la recepción de la cookie. Identidades discordantes impiden bajas inseguras. Conservar entradas ajenas y revalidar el proveedor y la propiedad antes de la baja parametrizada y de la comprobación posterior de ausencia.

    El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de verificar o limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket nor la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

    Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.

    ### TDD aislado y acreditación posterior

    Ejercitar los mecanismos reales con puertos simulados de canal, instalación y carga, conexiones, HTTP, recursos y cierre. Registrar una traza trazable por CA. Inyectar aceptación, rechazo, pérdidas entre pasos, respuestas perdidas con handler todavía activo, duplicados y cierres incompletos. Usar fixtures sin credenciales y detectores de `Pool`, `Client`, red y lanzamiento de procesos, sin usar la app ni las suites reales para el RED/GREEN de E. Mantener `NODE_ENV=test`, ausencia de `DB_*`, guard de pg antes del setup de estado y restauración. Clasificar por separado los criterios de conservación ya verdes y los fallos auténticos de mecanismos nuevos.

    Tras aprobación e integración, E acredita las interfaces con la evidencia del destino autorizado y del ciclo de vida aplicable antes de que C avance con trabajo dependiente. Para ejecutar los casos reales hacen falta además su registro exacto revisado, guardas y hooks compatibles, una ventana coordinada, custodia vigente y conformidad del equipo para esa selección. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. Los runners generales tienen su propio acuerdo de integración.

    ## Decisiones pendientes y dependencias operativas

    - Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan por revisar e integrar `feat/infra-reserva-compartida-impl` y por acreditar sus interfaces junto con el drenaje. La conformidad tampoco sustituye la aprobación grupal de las excepciones de verde inicial de los changes de C.
    - `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
    - Los inventarios exactos de Node y las ventanas se cierran con C sobre la revisión integrada. La selección afectada queda denegada mientras falte evidencia de registro exclusivo, hooks seguros o recursos compatibles. Confirmar que CA-72 dispone del producto activo exigido con una provisión individual autorizada o una fila existente cuya preservación sea verificable. Si la ruta REST deja de estar disponible, el recorrido queda bloqueado hasta la coordinación que exige la adaptación. No se adopta un sustituto automáticamente.

    ## Riesgos y mitigaciones

    - La coincidencia parcial por número admite casos homónimos. Usar la identidad completa de la selección y comprobar su inventario.
    - Una respuesta perdida o un socket cerrado puede ocultar actividad pendiente. Mantener cerradas la admisión y las bajas hasta recibir evidencia del servidor.
    - El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso supervisoramente asignado y con el grafo revisado.

## Activity

    $ openspec status --change adopcion-reserva-seguridad --json; openspec instructions tasks --change adopcion-reserva-seguridad --json; Get-Content -Encoding utf8 openspec/changes/adopcion-reserva-seguridad/design.md,openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md
    {
      "changeName": "adopcion-reserva-seguridad",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\**\\*.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\reserva-exclusiva-testing\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "existingOutputPaths": []
        }
      },
      "isPlanningComplete": false,
      "isComplete": false,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "Run openspec instructions tasks --change \"adopcion-reserva-seguridad\" --json before writing that artifact."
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
          "status": "ready",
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
      "changeName": "adopcion-reserva-seguridad",
      "artifactId": "tasks",
      "schemaName": "spec-driven",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "outputPath": "tasks.md",
      "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
      "existingOutputPaths": [],
      "description": "Implementation checklist with trackable tasks",
      "instruction": "Create the task list that breaks down the implementation work.\n\nBefore writing tasks, check design.md for Open Questions. If any of them\nwould change what gets built, resolve them with the user first - do not\nbake an unstated assumption into the task list.\n\n**IMPORTANT: Follow the template below for tracked tasks.** The apply phase parses\ncheckbox format to track progress. A box holding only `x` counts as done,\nupper or lower case and with any spacing, so `- [ x]` is done too. Every\nother marker, including `- [~]`, `- [-]` and an empty `- []`, reads as\nunfinished. A line with no checkbox is not tracked at all.\n\nGuidelines:\n- Group related tracked tasks under ## numbered headings\n- Each tracked task MUST be a checkbox: `- [ ] X.Y Task description`\n- Tasks should be small enough to complete in one session\n- Order tasks by dependency (what must be done first?)\n- Track implementation and verification work that can be completed before\n  archive. If the requested workflow includes archive or work that requires\n  this change to be archived, preserve those steps as plain bullets in an\n  optional `## Workflow follow-up` section at the end of tasks.md. These\n  bullets are reference information outside tracked task progress.\n- Each task MUST state how to verify completion (a test, command,\n  observable behavior, or delivered artifact). Put the verification in\n  that task's checkbox description. Use a separate verification task only\n  when it checks broader integration or system behavior that spans\n  multiple implementation tasks.\n- Each task group MUST land the tests and documentation its own work\n  calls for. Do NOT collect testing or documentation into a final group -\n  when a late group first exercises work from an early one, the failures\n  cascade back through every group in between and force rework. A group\n  whose work calls for neither, such as scaffolding or dependency setup,\n  carries neither. A final group is for integration checks only, not for\n  the tests and docs an earlier group owed.\n\nExample:\n```\n# Tasks\n\n## 1. Setup\n\n- [ ] 1.1 Create new module structure and verify expected files are present\n- [ ] 1.2 Add dependencies to package.json and verify package installation succeeds\n\n## 2. Core Implementation\n\n- [ ] 2.1 Implement data export function and verify the export test passes\n- [ ] 2.2 Add CSV formatting utilities and verify unit tests cover quoting and delimiters\n- [ ] 2.3 Document the export API in docs/export.md and verify the documented command runs as written\n```\n\nWhen applicable, append workflow follow-up as plain bullets, for example:\n```\n## Workflow follow-up\n\n- Archive the change after the project's review requirements are satisfied.\n- Verify the archived result.\n```\n\nReference specs for what needs to be built, design for how to build it.\n",
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.",
      "rules": [
        "Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N."
      ],
      "template": "# Tasks\n\n## 1. <!-- Task Group Name -->\n\n- [ ] 1.1 <!-- Task description -->\n- [ ] 1.2 <!-- Task description -->\n\n## 2. <!-- Task Group Name -->\n\n- [ ] 2.1 <!-- Task description -->\n- [ ] 2.2 <!-- Task description -->\n",
      "dependencies": [
        {
          "id": "specs",
          "done": true,
          "path": "specs/**/*.md",
          "description": "Detailed specifications for the change"
        },
        {
          "id": "design",
          "done": true,
          "path": "design.md",
          "description": "Technical design document with implementation details"
        }
      ],
      "unlocks": [],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    # Diseño de la adopción reservada de seguridad

    ## Contexto

    La revisión estática de `9206c1f` distingue los siguientes contratos y puntos de integración.

    | Fuente | Aplicación en este change |
    | --- | --- |
    | `reserva-exclusiva-testing` | Marca persistente por destino, bloqueo PostgreSQL, canal de acreditación, guardas, pérdida y cierre supervisado. El delta agrega CA-15 a CA-26 a esa misma capacidad. |
    | `base-testing` y decisión 56 | Base exclusiva con esquema preparado, rol dedicado de privilegios mínimos, configuración explícita y destino privado. Se verifica base, usuario efectivo y de sesión y privilegios en el cliente usado. |
    | `infra-testing` | Runners separados, selección explícita, guard de pg antes del setup de estado y restauración de dobles. |
    | `adopcion-reserva-limpieza-pedidos` | Precedente de selección cerrada, inventario de eventos de Node, preparación propia, escucha privada y cierre. Su permiso CA-19/20 y su preparación del catálogo son específicos de pedidos. |
    | `adopcion-reserva-migracion-funcional-tp4` | Adopción aparte para los CA de migración, con recursos y selección propios y acuerdo independiente sobre runners. |
    | `fixtures-usuario-uuid-externo` | Firma compatible, UUID v4 canónico, alta sin apropiación, identificación y baja verificadas, errores agregados. |
    | `verificacion-autorizacion-campos` | Contrato de falla 30 para la creación de pedidos, con propiedad de recursos por caso y rol. |
    | `adaptacion-tests-tp4-csrf-graphql` y `migracion-csrf-token-graphql` | Contrato de C para adaptar consumidores, con `Query.csrfToken` y GET transitorio de la decisión 17. En el árbol actual están el campo GraphQL, su lectura en el contexto y el GET transitorio. Su presencia en código requiere ratificar revisión y evidencia antes de habilitar los consumidores. |

    La rama `feat/infra-reserva-compartida-impl` se inspeccionó por referencia Git. Allí `obtenerAccesoFixtureUsuario` vincula la fixture con el pool reservado fijado por `src/db.ts` y acota las consultas a preparación y limpieza. La fixture revisa el mapa real `sesiones` por coincidencia conjunta de id y username, detecta discordancias y retira las entradas propias antes de eliminar la fila. Con reserva, el alta incierta sigue la política del proveedor y de retención. La recuperación histórica por hash tiene su propio flujo. Esa rama sigue pendiente de integración y su fixture no confirma el fin del trabajo HTTP.

    ## Objetivo y límites

    E entrega una entrada reservada, el límite HTTP, la coordinación con la fixture, las señales de pérdida y cierre, los puertos de acceso e instrucciones de acreditación. C registra los casos y subcasos, usa las interfaces, implementa sus auxiliares y agentes, y prepara, comprueba y limpia los recursos específicos. El protocolo de limpieza de C debe dejar tiempo al drenaje y aportar evidencia de propiedad. El cambio queda en el perímetro de testing.

    ## Decisiones

    ### Admisión y arranque

    En el árbol actual, `scripts/testing/entrada-piloto-docker.ts` valida constancia y selección y compone el supervisor. `supervisor-piloto-docker.ts` distingue catálogo por defecto y pedidos por su opción explícita. La comparación vigente comprueba una ruta y sus capacidades. `control-piloto-docker.ts` acredita al hijo por IPC y solo despacha esos participantes. Ninguno admite todavía seguridad. `bootstrap-reserva.ts` espera acreditación, instala guarda y después autoriza carga. El participante de pedidos instala el proveedor, distingue preparación, petición, persistencia y limpieza, usa `node:test` en el proceso acreditado y controla la escucha y el cierre. Esos mecanismos son el precedente para la adopción.

    La entrada de seguridad exige una selección explícita vinculada a la constancia y a la revisión. Su inventario declarativo se puede validar sin evaluar un módulo de la suite, hooks o dependencias con efectos. Vincular selección, archivo, bloque, casos padre, subcasos, capacidades, modo y recursos requeridos a la asignación del supervisor y a la solicitud del participante. Validar coincidencia exacta en la entrada, el despacho y el bootstrap. Acreditar canal, ejecución, instancia/base y proceso por PID e inicio. Revalidar vigencia entre pasos asíncronos. Denegar variables heredadas, precargas y modos incompatibles conforme a la guarda existente. Una marca, una variable o conocer el nombre de un archivo son insuficientes para acreditar el participante.

    Secuencia del participante: acreditar → instalar guardas y proveedor antes de fijar `src/db.ts` → comprobar precondiciones de recursos y permiso de escucha privada → cargar por la ruta acreditada → ejecutar y observar el inventario exacto → drenar y limpiar → entregar evidencia al supervisor. El plano de control conserva sus propias sondas previas y su sesión de bloqueo según el protocolo vigente. La carga de la suite excluye registros de hooks históricos por la ruta reservada, incluso si Node omitiría sus casos. Un filtro de nombres o el análisis de eventos posterior sirven para comprobar ejecución, pero llegan tarde para impedir imports y hooks. Verificar antes de cargar que el punto de entrada registrado para la revisión contiene solo el grafo y el registro autorizados. Al terminar, comprobar cantidad, jerarquía, identidad y resultado por caso y subcaso.

    El perfil concreto debe estar acreditado por la modalidad existente, hoy con un precedente operativo Docker Desktop/WSL bajo custodia. Mantener inventario de daemon, proyecto, contenedor, volumen, red y miembros autorizados, PostgreSQL sin puerto publicado y sin app externa activa. El bootstrap admite solo `NODE_ENV=test` con configuración explícita. No inferir de localhost, `db-test`, una constancia previa o una aprobación para pedidos que este destino o consumidor ya están habilitados. La entrada histórica de seguridad, la delegación de introspección y los scripts generales conservan su alcance vigente.

    ### Falla 30

    Selección calificada por change `verificacion-autorizacion-campos`, capacidad `autorizacion` y archivo `tests/seguridad-graphql.test.ts`. Los casos nuevos aún no están registrados. Los identificadores siguientes expresan criterios y roles, con los títulos exactos de Node a fijar con C cuando existan.

    | CA | Unidad de evidencia | PostgreSQL y sesión |
    | --- | --- | --- |
    | CA-24 | Un caso de privacidad de cliente anónimo | Producto y pedido propios, sin sesión. |
    | CA-25 | Un caso de privacidad de cliente con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
    | CA-26 | Padre y subtests secuenciales independientes MOZO, BARISTA y ADMIN | Producto, pedido, usuario y sesión independientes por rol. |
    | CA-27 | Un caso anónimo de autorización de pedidos de mesa | Producto y pedido propios, sin sesión. |
    | CA-28 | Un caso de autorización de pedidos de mesa con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
    | CA-29 | Padre y subtests secuenciales independientes MOZO, BARISTA y ADMIN | Producto, pedido, usuario y sesión independientes por rol. |

    Actualmente el archivo contiene otros CA-24 a CA-28 sobre servidor REST e introspección. El `before(conservarDestino)` raíz verifica configuración y caché y puede ser incompatible con una carga ya inicializada por un auxiliar. El `beforeEach` raíz carga app y resolvers por la ruta histórica. La delegación en `entorno-seguridad.ts` puede lanzar workers en desarrollo y el bloque de introspección usa un hijo. La selección reservada registra su bloque independiente y evita esos hooks y delegaciones, con las validaciones de destino provistas por la reserva. La delegación histórica puede conservar sus guardas y su modo en su ruta propia. Evitar importar `helpers.ts` solo para obtener un cierre del pool. Su `after` global puede adelantarse a la limpieza y su grafo alcanza app, db e inicializador. El participante supervisa el cierre del pool tras los cierres por caso.

    C conserva el UUID por caso y rol, el registro de recursos antes de escribir, los ids y las comprobaciones de vínculo y propiedad de `verificacion-autorizacion-campos`. La sesión sintética donde corresponda se registra en el mapa real. El candidato a pedido después de una respuesta incompleta se comprueba conforme a ese change, aun cuando la mutación haya devuelto un error de campo.

    ### CSRF TP4 y cookies

    Dar autorizaciones explícitas separadas a los recorridos de `tests/seguridad.test.ts` y de `tests/seguridad-sesion-cookies.test.ts`. Al acordar cada selección, fijar su conjunto exacto de criterios y subcasos, con recursos compatibles. Esta tabla usa los criterios del change de adaptación y distingue las comprobaciones que podrían aislarse del estado actual de importación. La selección requiere títulos exactos cuando C los registre. Los índices son referencias a casos heredados, no títulos futuros.

    | Capacidad y criterio de la adaptación | Archivo y referencia actual | Recurso para un recorrido real y posibilidad de aislar |
    | --- | --- | --- |
    | `sesion` CA-66 y CA-67 | `seguridad.test.ts`, cobertura nueva del lector | Las observaciones de transporte y cancelación admiten dobles. La comprobación HTTP de lectura puede usar el mapa real con sesión sintética o sin sesión y no necesita SQL propio. El grafo y los hooks actuales impiden declarar ese archivo aislado. |
    | `sesion` CA-68 y CA-69 | `seguridad.test.ts`, cobertura nueva de respuestas y verbos | Dobles aislados para errores y observación de peticiones. Una escritura real de un auxiliar depende del recurso de su ruta y se acredita por su recorrido. |
    | `sesion` CA-70 | `seguridad.test.ts`, cobertura nueva de envío directo | La ausencia de consulta previa admite doble. Las comprobaciones de respuesta con login válido o alta/cambio real de pedido requieren PostgreSQL. El transporte GraphQL JSON conserva sus controles y el requisito SQL de la operación concreta. |
    | `sesion` CA-71 | `seguridad.test.ts`, logout heredado | PostgreSQL para fixture y login REST real. Logout REST y observación del mapa real. |
    | `crear-pedido` CA-72 | `seguridad.test.ts`, alta REST con y sin token | PostgreSQL para login, producto activo, persistencia y limpieza por propiedad. El producto de la selección de pedidos no se presume disponible. |
    | `imagenes-ruta` CA-73 y CA-74 | `seguridad.test.ts`, rechazo heredado y caso de confinamiento nuevo | PostgreSQL para fixture y login. Árbol de archivos propio, ruta canónica y confinamiento comprobado. El rechazo de formato y el alta permitida se acreditan por separado. |
    | `administracion` CA-75 y CA-76 | `seguridad.test.ts`, validaciones heredadas de conexión | PostgreSQL para fixture y login. Proceso aislado, con el límite de lanzamiento de procesos observado y sin delegar a procesos reales, conforme al contrato de C. Se conservan ruta y validadores reales. |
    | `sesion-cookies` CA-1 y CA-2 | `seguridad-sesion-cookies.test.ts`, dos casos existentes | CA-1 usa una sesión sintética en el almacén real y CA-2 no necesita sesión válida. El bloque actual prepara base y crea usuario con login, por lo que hoy arrastra PostgreSQL aun para CA-2. Separar esos hooks es requisito para acreditar una ejecución sin SQL. CA-3 mantiene su contrato y CA-4 a CA-9 conservan su cobertura histórica. |

    `seguridad.test.ts` importa db y helpers a nivel de módulo. Su `before` raíz llama a `limpiarDatosDePrueba`. Los grupos de CSRF, validación, autenticación y conexión tienen `before` con `prepararBase` y `after` con limpieza global. `helpers.ts` importa app, db e `inicializarBase`, registra el `after` que termina el pool y contiene altas con actualización en conflicto y bajas colectivas. `seguridad-sesion-cookies.test.ts` importa app, sesiones y helpers estáticamente, y comparte un `before` con usuario fijo y un `after` que lo borra y cierra sesiones por id. En estas dos suites, aislar registro y dependencias de los recorridos de C y dejar fuera los hooks históricos del recorrido reservado. Importar app puede alcanzar db aun si las solicitudes previstas no consultan SQL. Para dobles revisar también `tests/vitest/helpers/doubles.ts`, cuyos loaders llegan a servicios que importan db. La viabilidad aislada de una comprobación no habilita una modalidad operativa adicional.

    Para los casos autenticados, C conserva un único agente Supertest y la misma sesión efectiva desde el login hasta la operación. Usar POST JSON a GraphQL para la consulta nombrada del token propio y conservar el transporte REST previsto para la escritura, con el token en `X-CSRF-Token` y mismo origen según la decisión 17 y el contrato de adaptación. Los flujos anónimos y negativos deliberados conservan su semántica. Preservar `Secure`, `HttpOnly`, `SameSite`, origen, sesión, rol, validación CSRF y `csrfPrevention` de Apollo. El transporte privado existente permite loopback con puerto efímero y puede acreditar su cierre. El doble de procesos de C observa el límite de efectos del sistema operativo, con aislamiento, calibración y restauración a cargo de C. Los controles HTTP siguen siendo reales. Las selecciones de archivos requieren fijar el árbol propio antes de cargar configuración, comprobar confinamiento y acreditar limpieza y preservación de artefactos ajenos. E entrega los límites de recursos y ciclo de vida, y C prepara las verificaciones específicas.

    ### Sesiones, drenaje y cierre

    Mantener `conUsuarioExclusivo(rol, caso, opciones?: Readonly<{ uuid: string }>): Promise<void>` y `{ id, username, password }` en el callback. El UUID externo canónico se conserva íntegro en `fx_<uuid>` y correlaciona recursos. La propiedad exige evidencia adicional de id, username y hash de la creación para la baja del usuario. Las operaciones del fixture pasan por el acceso del proveedor asociado al pool fijado. Preparación, petición, persistencia y limpieza conservan sus propósitos y sus guardas por conexión y despacho. No se permite el fallback al pool histórico en una selección reservada.

    La aplicación real y la fixture comparten proceso y la misma instancia de `src/middleware/sesion.ts`. REST y el contexto GraphQL leen ese módulo. El participante debe poder acreditar la identidad del mapa y observar que una sesión creada por el servidor se retira desde ese mismo mapa, incluso si se pierde la respuesta de login. La coincidencia por id y username permite retirar esas sesiones sin depender de la recepción de la cookie. Identidades discordantes impiden bajas inseguras. Conservar entradas ajenas y revalidar el proveedor y la propiedad antes de la baja parametrizada y de la comprobación posterior de ausencia.

    El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de verificar o limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket nor la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

    Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.

    ### TDD aislado y acreditación posterior

    Ejercitar los mecanismos reales con puertos simulados de canal, instalación y carga, conexiones, HTTP, recursos y cierre. Registrar una traza trazable por CA. Inyectar aceptación, rechazo, pérdidas entre pasos, respuestas perdidas con handler todavía activo, duplicados y cierres incompletos. Usar fixtures sin credenciales y detectores de `Pool`, `Client`, red y lanzamiento de procesos, sin usar la app ni las suites reales para el RED/GREEN de E. Mantener `NODE_ENV=test`, ausencia de `DB_*`, guard de pg antes del setup de estado y restauración. Clasificar por separado los criterios de conservación ya verdes y los fallos auténticos de mecanismos nuevos.

    Tras aprobación e integración, E acredita las interfaces con la evidencia del destino autorizado y del ciclo de vida aplicable antes de que C avance con trabajo dependiente. Para ejecutar los casos reales hacen falta además su registro exacto revisado, guardas y hooks compatibles, una ventana coordinada, custodia vigente y conformidad del equipo para esa selección. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. Los runners generales tienen su propio acuerdo de integración.

    ## Decisiones pendientes y dependencias operativas

    - Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan por revisar e integrar `feat/infra-reserva-compartida-impl` y por acreditar sus interfaces junto con el drenaje. La conformidad tampoco sustituye la aprobación grupal de las excepciones de verde inicial de los changes de C.
    - `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
    - Los inventarios exactos de Node y las ventanas se cierran con C sobre la revisión integrada. La selección afectada queda denegada mientras falte evidencia de registro exclusivo, hooks seguros o recursos compatibles. Confirmar que CA-72 dispone del producto activo exigido con una provisión individual autorizada o una fila existente cuya preservación sea verificable. Si la ruta REST deja de estar disponible, el recorrido queda bloqueado hasta la coordinación que exige la adaptación. No se adopta un sustituto automáticamente.

    ## Riesgos y mitigaciones

    - La coincidencia parcial por número admite casos homónimos. Usar la identidad completa de la selección y comprobar su inventario.
    - Una respuesta perdida o un socket cerrado puede ocultar actividad pendiente. Mantener cerradas la admisión y las bajas hasta recibir evidencia del servidor.
    - El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso supervisoramente asignado y con el grafo revisado.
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
    - **WHEN** se realiza una ejecución operativa posterior acordada con C
    - **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    - **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.
    ✓ • 942ms

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\design.md
    @@ -77,3 +77,3 @@

    -El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de verificar o limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket nor la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.
    +El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket ni la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

    @@ -97,2 +97,2 @@
     - Una respuesta perdida o un socket cerrado puede ocultar actividad pendiente. Mantener cerradas la admisión y las bajas hasta recibir evidencia del servidor.
    -- El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso supervisoramente asignado y con el grafo revisado.
    +- El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso asignado por el supervisor y con el grafo revisado.
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\tasks.md
    # Tareas

    ## 1. Aprobación SDD

    - [ ] 1.1 Obtener aprobación del change y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar la aprobación antes del TDD.
    - [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.

    ## 2. TDD aislado de admisión y selección

    - [ ] 2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.
    - [ ] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.

    ## 3. TDD aislado de peticiones, fixtures y cierre

    - [ ] 3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.
    - [ ] 3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.

    ## 4. Revisión e integración

    - [ ] 4.1 Revisar e integrar la dependencia `feat/infra-reserva-compartida-impl` por su flujo propio. Verificar en la revisión integrada la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    - [ ] 4.2 Revisar e integrar las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales.

    ## 5. Acreditación operativa de infraestructura

    - [ ] 5.1 Aplicar CA-26 a la preparación de cada ventana autorizada. Registrar revisión, perfil existente y destino privado, esquema disponible, decisión 56, custodia, acreditación efectiva y capacidades. Revisar con C las precondiciones de GraphQL, REST, archivos y procesos, y bloquear solo los recorridos cuya evidencia falte.
    - [ ] 5.2 Acreditar las interfaces de E y su cierre en la revisión integrada, con evidencia de continuidad del destino, pool y almacén de sesiones. Registrar las verificaciones reales autorizadas y las pruebas aisladas por separado. Exigir el cierre positivo del supervisor y documentar cualquier retención.

    ## 6. Entrega de interfaces a C y validación por selección

    - [ ] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
    - [ ] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
    - [ ] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.

## Assistant

El borrador deja pendiente confirmar qué perfil ya acreditable satisface el requisito de PostgreSQL local de falla 30. Esa decisión bloquea su corrida operativa, mientras que la selección y sus pruebas aisladas ya quedaron definidas. Ahora verifico el change y los espacios en blanco.

## Activity

    $ git diff --check; $resultado = $LASTEXITCODE; $archivos = git ls-files --others --exclude-standard -- openspec/changes/adopcion-reserva-seguridad; foreach ($archivo in $archivos) { git diff --no-index --check -- /dev/null $archivo; if ($LASTEXITCODE -ne 0) { $resultado = $LASTEXITCODE } }; exit $resultado
    warning: in the working copy of 'openspec/changes/adopcion-reserva-seguridad/.openspec.yaml', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'openspec/changes/adopcion-reserva-seguridad/design.md', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'openspec/changes/adopcion-reserva-seguridad/proposal.md', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'openspec/changes/adopcion-reserva-seguridad/tasks.md', LF will be replaced by CRLF the next time Git touches it
    ✗ (1) • 275ms

## Activity

    $ openspec validate adopcion-reserva-seguridad --strict
    Change 'adopcion-reserva-seguridad' is valid
    ✓ • 653ms

## Activity

    $ git status --short --untracked-files=all; git diff --name-only; openspec status --change adopcion-reserva-seguridad
    ?? .agents/skills/.openspec-target
    ?? .agents/skills/openspec-apply-change/SKILL.md
    ?? .agents/skills/openspec-archive-change/SKILL.md
    ?? .agents/skills/openspec-explore/SKILL.md
    ?? .agents/skills/openspec-propose/SKILL.md
    ?? .agents/skills/openspec-sync-specs/SKILL.md
    ?? .agents/skills/openspec-update-change/SKILL.md
    ?? .agents/skills/openspec/SKILL.md
    ?? .agents/skills/openspec/references/answers.md
    ?? .agents/skills/openspec/references/project-config.md
    ?? .agents/skills/openspec/references/where-things-stand.md
    ?? .vscode/settings.json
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
    ?? openspec/changes/adopcion-reserva-seguridad/.openspec.yaml
    ?? openspec/changes/adopcion-reserva-seguridad/design.md
    ?? openspec/changes/adopcion-reserva-seguridad/proposal.md
    ?? openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md
    ?? openspec/changes/adopcion-reserva-seguridad/tasks.md
    - Loading change status...
    Change: adopcion-reserva-seguridad
    Schema: spec-driven
    Change root: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad
    Progress: 4/4 artifacts complete

    [x] proposal
    [x] specs
    [x] design
    [x] tasks

    All planning artifacts complete!
    Next: openspec instructions apply --change "adopcion-reserva-seguridad" --json
    ✓ • 766ms

## Activity

    $ git diff --check; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; $archivos = git ls-files --others --exclude-standard -- openspec/changes/adopcion-reserva-seguridad; foreach ($archivo in $archivos) { $diagnostico = git -c core.autocrlf=false diff --no-index --check -- /dev/null $archivo 2>&1; $codigo = $LASTEXITCODE; if ($diagnostico -or $codigo -gt 1) { $diagnostico; exit 2 } }; Write-Output ('git diff --check limpio. Comprobación sin índice limpia en ' + $archivos.Count + ' archivos nuevos.'); exit 0
    git diff --check limpio. Comprobación sin índice limpia en 5 archivos nuevos.
    ✓ • 211ms

## Assistant

Preparé `adopcion-reserva-seguridad` como propuesta SDD, lista para revisión. Todas las tareas quedaron sin marcar.

**Archivos creados**

- [proposal.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/proposal.md>) define el alcance y las responsabilidades de E y C.
- [design.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/design.md>) documenta la revisión estática, los hooks e imports que impiden una selección segura y qué recorridos requieren PostgreSQL o admiten dobles aislados.
- [spec.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md>) agrega los **CA-15 a CA-26** al contrato de reserva. Cubren admisión previa a efectos, selecciones independientes, sesiones propias, drenaje HTTP, pérdida de acreditación, limpieza, cierre supervisado y evidencia operativa.
- [tasks.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/tasks.md>) distingue aprobación, TDD aislado, integración, acreditación operativa y entrega a C.
- [.openspec.yaml](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/.openspec.yaml>) contiene los metadatos generados por OpenSpec.

La selección de falla 30 identifica los **CA-24 a CA-29 de `verificacion-autorizacion-campos`**, con evidencia individual para MOZO, BARISTA y ADMIN en CA-26 y CA-29. CSRF TP4 y cookies tienen admisiones independientes. Los títulos exactos se fijarán con C cuando existan en la revisión integrada.

**Pendientes operativos.** Revisar e integrar `feat/infra-reserva-compartida-impl`, confirmar qué perfil existente satisface el requisito de PostgreSQL local de falla 30 y acreditar el origen autorizado del producto activo para CA-72. Cada corrida queda sujeta a su inventario exacto, custodia vigente y ventana coordinada. Las excepciones de verde inicial de C requieren aprobación grupal específica.

**Validación.** Pasaron `openspec validate adopcion-reserva-seguridad --strict` y `git diff --check`, incluida la comprobación de espacios en los cinco archivos nuevos.

No modifiqué código ni changes existentes, no trasladé commits y no ejecuté la aplicación, PostgreSQL, Docker ni baterías de pruebas. Tampoco hice commits, push ni abrí un PR.

## User

La revisión humana del change adopcion-reserva-seguridad fue favorable, con tres ajustes puntuales antes de presentar el PR de especificación.

1. Corregir el formato de CA-17 en spec.md. Actualmente aparecen concatenadas las condiciones «sin superponer roles- **AND** conserva evidencia individual». Separarlas correctamente en dos líneas.

2. Revisar la tarea 4.1 y las referencias correspondientes a la integración de feat/infra-reserva-compartida-impl. El acuerdo de trabajo de E es no presentar un PR de implementación parcial antes de completar la infraestructura necesaria para C. Permitir que, después de aprobar e integrar esta especificación, las adaptaciones se desarrollen sobre la rama de infraestructura compartida y se presenten conjuntamente a revisión e integración. No exigir un PR independiente prematuro de esa dependencia. Conservar la exigencia de revisar todos sus mecanismos antes de la acreditación operativa.

3. Explicitar que la acreditación operativa de las interfaces de E debe poder realizarse mediante un recorrido controlado, específico y autorizado, sin depender de la implementación previa de los casos de C. No habilitar nuevas modalidades ni ampliar autorizaciones existentes. Evitar la dependencia circular entre la acreditación de E y el inicio de las tareas dependientes de C. Mantener separada la validación posterior de los consumidores reales.

No resolver unilateralmente el perfil PostgreSQL de falla 30 ni la provisión del producto de CA-72. Conservarlos como decisiones operativas pendientes.

No ampliar el alcance, agregar funcionalidades, modificar código, dependencias ni otros changes.

Mantener todas las tareas sin marcar.

Ejecutar únicamente openspec validate adopcion-reserva-seguridad --strict y las comprobaciones estáticas de diferencias y espacios.

No crear commits, hacer push, abrir PR ni ejecutar aplicación, PostgreSQL, Docker o baterías de pruebas.

Informar exclusivamente los ajustes realizados, los fragmentos modificados y los resultados de validación.

## Assistant

Voy a usar `openspec-update-change` para aplicar los tres ajustes y verificar únicamente los archivos del change.

## Activity

    $ git status --short -- openspec/changes/adopcion-reserva-seguridad; rg -n 'CA-17|superponer|integraci[oó]n|integrar|acreditaci[oó]n|perfil operativo|CA-72|rama' openspec/changes/adopcion-reserva-seguridad
    ?? openspec/changes/adopcion-reserva-seguridad/
    openspec/changes/adopcion-reserva-seguridad\proposal.md:11:- Definir verificación aislada de infraestructura y condiciones de acreditación operativa por selección. La entrega a C incluye el contrato de preparación, persistencia, limpieza y evidencia.
    openspec/changes/adopcion-reserva-seguridad\proposal.md:25:E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. `feat/infra-reserva-compartida-impl` aporta la fixture y el acceso reservado pendientes de revisión e integración. Su disponibilidad es una precondición para la acreditación real.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:6:- [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:11:- [ ] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:18:## 4. Revisión e integración
    openspec/changes/adopcion-reserva-seguridad\tasks.md:20:- [ ] 4.1 Revisar e integrar la dependencia `feat/infra-reserva-compartida-impl` por su flujo propio. Verificar en la revisión integrada la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:21:- [ ] 4.2 Revisar e integrar las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:25:- [ ] 5.1 Aplicar CA-26 a la preparación de cada ventana autorizada. Registrar revisión, perfil existente y destino privado, esquema disponible, decisión 56, custodia, acreditación efectiva y capacidades. Revisar con C las precondiciones de GraphQL, REST, archivos y procesos, y bloquear solo los recorridos cuya evidencia falte.
    openspec/changes/adopcion-reserva-seguridad\design.md:5:La revisión estática de `9206c1f` distingue los siguientes contratos y puntos de integración.
    openspec/changes/adopcion-reserva-seguridad\design.md:9:| `reserva-exclusiva-testing` | Marca persistente por destino, bloqueo PostgreSQL, canal de acreditación, guardas, pérdida y cierre supervisado. El delta agrega CA-15 a CA-26 a esa misma capacidad. |
    openspec/changes/adopcion-reserva-seguridad\design.md:18:La rama `feat/infra-reserva-compartida-impl` se inspeccionó por referencia Git. Allí `obtenerAccesoFixtureUsuario` vincula la fixture con el pool reservado fijado por `src/db.ts` y acota las consultas a preparación y limpieza. La fixture revisa el mapa real `sesiones` por coincidencia conjunta de id y username, detecta discordancias y retira las entradas propias antes de eliminar la fila. Con reserva, el alta incierta sigue la política del proveedor y de retención. La recuperación histórica por hash tiene su propio flujo. Esa rama sigue pendiente de integración y su fixture no confirma el fin del trabajo HTTP.
    openspec/changes/adopcion-reserva-seguridad\design.md:22:E entrega una entrada reservada, el límite HTTP, la coordinación con la fixture, las señales de pérdida y cierre, los puertos de acceso e instrucciones de acreditación. C registra los casos y subcasos, usa las interfaces, implementa sus auxiliares y agentes, y prepara, comprueba y limpia los recursos específicos. El protocolo de limpieza de C debe dejar tiempo al drenaje y aportar evidencia de propiedad. El cambio queda en el perímetro de testing.
    openspec/changes/adopcion-reserva-seguridad\design.md:28:En el árbol actual, `scripts/testing/entrada-piloto-docker.ts` valida constancia y selección y compone el supervisor. `supervisor-piloto-docker.ts` distingue catálogo por defecto y pedidos por su opción explícita. La comparación vigente comprueba una ruta y sus capacidades. `control-piloto-docker.ts` acredita al hijo por IPC y solo despacha esos participantes. Ninguno admite todavía seguridad. `bootstrap-reserva.ts` espera acreditación, instala guarda y después autoriza carga. El participante de pedidos instala el proveedor, distingue preparación, petición, persistencia y limpieza, usa `node:test` en el proceso acreditado y controla la escucha y el cierre. Esos mecanismos son el precedente para la adopción.
    openspec/changes/adopcion-reserva-seguridad\design.md:63:| `crear-pedido` CA-72 | `seguridad.test.ts`, alta REST con y sin token | PostgreSQL para login, producto activo, persistencia y limpieza por propiedad. El producto de la selección de pedidos no se presume disponible. |
    openspec/changes/adopcion-reserva-seguridad\design.md:82:### TDD aislado y acreditación posterior
    openspec/changes/adopcion-reserva-seguridad\design.md:86:Tras aprobación e integración, E acredita las interfaces con la evidencia del destino autorizado y del ciclo de vida aplicable antes de que C avance con trabajo dependiente. Para ejecutar los casos reales hacen falta además su registro exacto revisado, guardas y hooks compatibles, una ventana coordinada, custodia vigente y conformidad del equipo para esa selección. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. Los runners generales tienen su propio acuerdo de integración.
    openspec/changes/adopcion-reserva-seguridad\design.md:90:- Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan por revisar e integrar `feat/infra-reserva-compartida-impl` y por acreditar sus interfaces junto con el drenaje. La conformidad tampoco sustituye la aprobación grupal de las excepciones de verde inicial de los changes de C.
    openspec/changes/adopcion-reserva-seguridad\design.md:92:- Los inventarios exactos de Node y las ventanas se cierran con C sobre la revisión integrada. La selección afectada queda denegada mientras falte evidencia de registro exclusivo, hooks seguros o recursos compatibles. Confirmar que CA-72 dispone del producto activo exigido con una provisión individual autorizada o una fila existente cuya preservación sea verificable. Si la ruta REST deja de estar disponible, el recorrido queda bloqueado hasta la coordinación que exige la adaptación. No se adopta un sustituto automáticamente.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:10:- **WHEN** se presenta por el canal asignado con la acreditación pendiente y luego aceptada
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:11:- **THEN** se observa, en orden, acreditación, instalación de la guarda y carga del grafo autorizado
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:17:- **GIVEN** una selección ausente, desconocida, parcial, duplicada, ampliada o incompatible con archivo, capacidad, revisión, modalidad o perfil, o una acreditación ajena, denegada, perdida o ausente
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:23:#### Scenario: CA-17 Selección y evidencia de falla 30 por rol
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:27:- **THEN** registra una ejecución individual de CA-24, CA-25, CA-27 y CA-28, y de cada uno de los subtests MOZO, BARISTA y ADMIN de CA-26 y CA-29, con sus respectivos casos padre y sin superponer roles
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:45:- **WHEN** se confirma que terminó el trabajo HTTP asociado y se cierra la fixture con acreditación vigente
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:59:- **WHEN** se intenta iniciar una petición, despachar SQL o ejecutar una limpieza que dependa de esa acreditación
    ✓ • 202ms

## Activity

    $ Get-Content -Encoding utf8 .agents/skills/openspec-update-change/SKILL.md; Get-Content -Encoding utf8 AGENTS.md; rg -n '^\| (17|56) ' decisiones.md
    ---
    name: openspec-update-change
    description: Update an OpenSpec change by revising its existing planning artifacts and keeping them coherent with one another. Use when the user wants to revise a change's plan, fold new decisions into it, or reconcile its artifacts after an edit. Also use when the user says "openspec update change" or "opsx update". If the user means the openspec update CLI command, which refreshes generated files, run that command instead. Never edits code.
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
    ---

    Revise a change's existing planning artifacts and keep them coherent. Never edit code.

    **Store selection:** If the user names a store (a store is a standalone OpenSpec repo registered on this machine) or the work lives in one, run `openspec store list --json` to discover registered store ids, then pass `--store <id>` on the commands that read or write specs and changes (`new change`, `status`, `instructions`, `lifecycle actions`, `list`, `show`, `validate`, `archive`, `doctor`, `context`, `schemas`, `view`). Once selected, treat `--store <id>` as sticky for the rest of the workflow. Every unscoped example of those commands below is shorthand: before running it, append the flag. For example, run `openspec status --change "<name>" --json --store "<id>"`, not the unscoped form shown below. Other commands do not take the flag. Hints printed by commands already carry the flag; keep it on follow-ups. Without a store, commands act on the nearest local `openspec/` root.

    **Project check:** These steps expect a project that already uses OpenSpec. Before the first step that writes anything (`new change`, `archive`, `sync specs`, or authoring an artifact file), confirm the project has a root: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop before writing and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop before writing and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Input**: Optionally specify a change name. If omitted, check if it can be inferred from conversation context. If vague or ambiguous you MUST prompt for available changes.

    Revise existing artifacts. If an artifact is missing, identify it and show the next ready artifact from `openspec status --change "<name>" --json`.

    **Steps**

    1. **Select the change**

       If a name is provided, use it. Otherwise:
       - Infer from conversation context if the user mentioned a change
       - Auto-select if only one active change exists
       - If ambiguous, run `openspec list --json` to get available changes sorted by most recently modified, and ask the user to select one

       When prompting, present the top 3-4 most recently modified changes as options, showing:
       - Change name
       - Status (e.g., "0/5 tasks", "complete", "no tasks")
       - How recently it was modified (from `lastModified` field)

       Mark the most recently modified change as "(Recommended)" since it's likely what the user wants to update.

       Always announce: "Using change: <name>" and how to override (e.g., `openspec-update-change <other>`).

    2. **Get the change's artifacts**
       ```bash
       openspec status --change "<name>" --json
       ```
       Parse the JSON to understand current state. The response includes:
       - `schemaName`: The workflow schema being used (e.g., "spec-driven")
       - `artifacts`: Array of artifacts with their status ("done", "skipped", "ready", "blocked")
       - `isPlanningComplete`: Boolean indicating if all planning artifacts are complete. Older CLI versions expose the same value as `isComplete`.
       - `planningHome`, `changeRoot`, `artifactPaths`, and `actionContext`: path and scope context. Use these instead of assuming repo-local paths.

       The artifact ids and paths come from the active schema - do NOT assume them, and do NOT branch on hardcoded artifact names. Custom schemas must work unchanged.

       The files to edit are `artifactPaths.<id>.existingOutputPaths` - the concrete files that exist on disk, already glob-expanded for glob artifacts (e.g. `specs/**/*.md`), plus any confirmed concrete path allowed under a partly populated glob artifact (step 4). Do NOT write to `resolvedOutputPath`: for a glob artifact it is still the glob pattern, not a real file.

    3. **Understand the request**
       - If the user asked for a specific revision ("the design now uses X"), that is the starting edit.
       - If they only said "update" / "make this coherent", treat it as a coherence review: read the existing artifacts and check them against each other for contradictions, gaps, and duplication.

    4. **Read and reconcile**
       - Read the artifact(s) the request touches and the change's other existing artifacts.
       - Draft the requested edit in the conversation, not in files. Work out exactly what it changes; step 5 owns every write. Then check every other existing artifact against the drafted edit - in ANY direction: an edit to a later artifact may require revising an earlier one, not only the other way around. Build order is a useful reading order, not a constraint on which artifacts may be revised.
       - Note everything that is now inconsistent, missing, or contradictory.
       - Propose revisions to files that already exist (`existingOutputPaths`). If an artifact has no existing output files and status `ready` or `blocked`, note it and show how to create the next ready artifact with `openspec instructions "<artifact-id>" --change "<name>" --json`. Leave `skipped` artifacts untouched; do not treat them as missing or defer them to the continue workflow.
       - A glob artifact (e.g. `specs/**/*.md`) is marked `done` after at least one file matches, and the continue workflow only handles `ready` artifacts. When reconciliation identifies a missing file for a glob artifact whose `existingOutputPaths` is non-empty:
         1. Run `openspec instructions "<artifact-id>" --change "<name>" --json` and use its `instruction` and `template`. Treat `context` and `rules` as constraints; do not copy them into the file. If instructions report `skipped: true`, do not create the file. Read current dependency files from disk; if a required non-skipped dependency is missing, stop and ask the user to restore it first.
         2. Choose a concrete path inside `changeRoot` that matches `artifactPaths.<id>.outputPath` and does not already exist. Verify it remains inside `changeRoot` after resolving any symlinked parent directories. The glob `resolvedOutputPath` is not a valid target.
         3. Include the new file in step 5's proposed revisions and create it only after the user confirms.
         4. After confirmation, immediately before creation, refresh status and instructions. Verify the artifact is still in scope, not skipped, and partially populated; repeat the concrete-path checks above.
         5. Use a create operation that fails if the target already exists. If `instruction` delegates creation to another skill or command, invoke it only if it can honor the confirmed path and these guardrails; otherwise stop. If any check fails or the confirmed draft is no longer valid, stop and reconcile with the user rather than replacing existing content or choosing a different path.
       - If the change is already coherent, say so and propose no revisions.

    5. **Confirm and apply, one artifact at a time**
       - This step performs every artifact write in this workflow; no earlier step edits an artifact.
       - Show each proposed revision and why - including the requested edit drafted in step 4. Write only after the user confirms.
       - If the user rejects a revision, do not write it - leave that artifact unchanged.
       - When a substantial rewrite is needed, get that artifact's rules and template first:
         ```bash
         openspec instructions "<artifact-id>" --change "<name>" --json
         ```

    6. **Point to the next step (guidance only - NEVER act on it)**
       - Artifacts with empty `existingOutputPaths` and status `ready` or `blocked` -> give the CLI command for the next ready artifact.
       - Change already implemented (tasks checked off / already applied) -> the code may no longer match the revised plan; tell the user which implementation tasks need revisiting.
       - Everything done and implemented -> Review the completed work, then ask to archive this change.

    **Output**

    After each invocation, show:
    - Which artifacts were revised (and which proposed revisions were rejected)
    - Any file created under a glob artifact that was already partially populated
    - Missing artifacts deferred to a separate step (ready or blocked, excluding skipped artifacts)
    - Where the change stands and the recommended next skill

    **Guardrails**
    - Planning artifacts only - NEVER edit implementation code. If the revised plan implies code changes, stop after revising the plan and identify any code changes it calls for.
    - Use the artifact ids and paths reported by `openspec status`; never branch on hardcoded artifact names.
    - Edit only the concrete files in `existingOutputPaths`, plus any confirmed concrete path allowed under a partly populated glob artifact (step 4); never write to a glob `resolvedOutputPath`.
    - Do not advance the build frontier: if an artifact has empty `existingOutputPaths` and status `ready` or `blocked`, create missing artifacts in a separate step. Leave `skipped` artifacts untouched. The only new-file scope is a confirmed concrete path under a glob artifact whose `existingOutputPaths` is non-empty.
    - Confirm every edit with the user before writing.
    - If the request changes the change's *intent* rather than refining it, ask for a distinct unused name and recommend `openspec new change "<new-change-name>"`.
    # AGENTS.md

    ## Proyecto
    API GraphQL de Cafetería Origen (TP final de Programación IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.

    ## Antes de empezar
    - Leer `decisiones.md`. Las decisiones ahí son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmación.
    - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.

    ## Stack
    - Node 22, TypeScript con `"strict": true`.
    - Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
    - Zod para validar la entrada dentro de los resolvers de mutación.
    - DataLoader para evitar N+1. Los loaders se crean por request.
    - GraphQL Code Generator: los tipos salen del esquema.

    ## Comandos
    - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    - `docker compose exec app npm run test:seguridad`: batería de seguridad.
    - `docker compose exec app npm run check:security`: checklist. Tiene que terminar en ✔.

    ## Flujo obligatorio (SDD → TDD)
    1. La especificación está en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
    2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
    3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.

    ## Reglas de código
    - Sin `any`, tampoco en los resolvers.
    - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lógica de negocio no va en los resolvers.
    - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
    - SQL siempre parametrizado. Nunca concatenar valores del usuario.
    - El control de rol va en cada resolver sensible, no solo en la query raíz ni en el front.
    - Nunca mostrar stack traces ni SQL al cliente.

    ## Reglas para el agente
    - Nunca modificar un test para que pase. Si un test está mal, corregir primero la spec, en un commit propio.
    - No agregar dependencias fuera del stack sin preguntar.
    - No escribir contraseñas, claves ni URLs de base de datos en el código. Usar variables de entorno.
    - Correr `npm test` antes de dar una tarea por terminada.
    - Si una tarea toca validación, permisos o errores, indicarlo en el resumen para revisión.

    ## Alcance
    - No agregar funcionalidades fuera de la consigna y de `decisiones.md`.
    21:| 17 | Obtención del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesión identificada por la petición o `null` cuando no existe una sesión válida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva únicamente durante la transición y se retira al completar la migración de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesión, rol y validación CSRF según corresponda. La subida mediante `POST /api/admin/imagenes` exige sesión ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protección `csrfPrevention` de Apollo. | Cumplir la migración de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protección de la subida de imágenes. |
    60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    ✓ • 216ms

## Activity

    $ $change = 'openspec/changes/adopcion-reserva-seguridad'; $antes = Join-Path ([IO.Path]::GetTempPath()) ('adopcion-reserva-seguridad-' + [guid]::NewGuid()); Copy-Item -LiteralPath $change -Destination $antes -Recurse; Write-Output $antes; Get-Content -Encoding utf8 "$change/tasks.md"; Get-Content -Encoding utf8 "$change/specs/reserva-exclusiva-testing/spec.md" | Select-Object -Skip 20 -First 12; Get-Content -Encoding utf8 "$change/specs/reserva-exclusiva-testing/spec.md" | Select-Object -Last 20
    C:\Users\Ailu\AppData\Local\Temp\adopcion-reserva-seguridad-14cb8ca0-a1a3-4984-bd74-875b103f16f1
    # Tareas

    ## 1. Aprobación SDD

    - [ ] 1.1 Obtener aprobación del change y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar la aprobación antes del TDD.
    - [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.

    ## 2. TDD aislado de admisión y selección

    - [ ] 2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.
    - [ ] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.

    ## 3. TDD aislado de peticiones, fixtures y cierre

    - [ ] 3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.
    - [ ] 3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.

    ## 4. Revisión e integración

    - [ ] 4.1 Revisar e integrar la dependencia `feat/infra-reserva-compartida-impl` por su flujo propio. Verificar en la revisión integrada la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    - [ ] 4.2 Revisar e integrar las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales.

    ## 5. Acreditación operativa de infraestructura

    - [ ] 5.1 Aplicar CA-26 a la preparación de cada ventana autorizada. Registrar revisión, perfil existente y destino privado, esquema disponible, decisión 56, custodia, acreditación efectiva y capacidades. Revisar con C las precondiciones de GraphQL, REST, archivos y procesos, y bloquear solo los recorridos cuya evidencia falte.
    - [ ] 5.2 Acreditar las interfaces de E y su cierre en la revisión integrada, con evidencia de continuidad del destino, pool y almacén de sesiones. Registrar las verificaciones reales autorizadas y las pruebas aisladas por separado. Exigir el cierre positivo del supervisor y documentar cualquier retención.

    ## 6. Entrega de interfaces a C y validación por selección

    - [ ] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
    - [ ] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
    - [ ] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.
    - **AND** ninguna habilita `npm test`, `test:seguridad` ni descubrimiento global.

    #### Scenario: CA-17 Selección y evidencia de falla 30 por rol

    - **GIVEN** la selección de `verificacion-autorizacion-campos` para `tests/seguridad-graphql.test.ts`
    - **WHEN** el participante carga y ejecuta su bloque acreditado
    - **THEN** registra una ejecución individual de CA-24, CA-25, CA-27 y CA-28, y de cada uno de los subtests MOZO, BARISTA y ADMIN de CA-26 y CA-29, con sus respectivos casos padre y sin superponer roles
    - **AND** conserva evidencia individual de cada resultado y falla ante ausencias, duplicados, omisiones, pendientes o actividad ajena, incluidos CA homónimos e introspección de la misma suite.

    #### Scenario: CA-18 Selecciones independientes de CSRF

    - **GIVEN** los inventarios exactos de recorridos de `adaptacion-tests-tp4-csrf-graphql` en `tests/seguridad.test.ts` y `tests/seguridad-sesion-cookies.test.ts`, revisados con sus hooks, importaciones y requisitos de recursos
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
    - **WHEN** se realiza una ejecución operativa posterior acordada con C
    - **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    - **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.
    ✓ • 118ms

## Activity

    file changes: Completed · 4 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\design.md
    @@ -85,3 +85,7 @@

    -Tras aprobación e integración, E acredita las interfaces con la evidencia del destino autorizado y del ciclo de vida aplicable antes de que C avance con trabajo dependiente. Para ejecutar los casos reales hacen falta además su registro exacto revisado, guardas y hooks compatibles, una ventana coordinada, custodia vigente y conformidad del equipo para esa selección. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. Los runners generales tienen su propio acuerdo de integración.
    +Una vez aprobada e integrada la especificación, las adaptaciones de E pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Presentar la infraestructura completa requerida por C a revisión e integración conjunta. Revisar todos los mecanismos de la rama compartida y de la adopción, incluida su evidencia aislada, antes de la acreditación operativa.
    +
    +Tras integrar esa revisión, E acredita sus interfaces mediante un recorrido controlado, específico y autorizado que pueda ejecutarse sin que estén implementados los casos de C. Usar un perfil existente acreditado, un destino privado autorizado, custodia vigente y una selección exacta aprobada para ese recorrido. Verificar continuidad de reserva, proveedor y almacén de sesiones, transporte, drenaje, limpieza propia y cierre positivo. Registrar revisión, alcance, resultado y evidencia saneada. Esta acreditación precede al trabajo dependiente de C y tiene alcance limitado a las interfaces evaluadas.
    +
    +La validación posterior de los consumidores reales exige su propia selección exacta y revisada, guardas y hooks compatibles, ventana coordinada, custodia vigente y conformidad del equipo. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. El recorrido de E y las validaciones de C usan las modalidades existentes dentro de sus respectivas autorizaciones. Los runners generales tienen su propio acuerdo de integración.

    @@ -89,3 +93,3 @@

    -- Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan por revisar e integrar `feat/infra-reserva-compartida-impl` y por acreditar sus interfaces junto con el drenaje. La conformidad tampoco sustituye la aprobación grupal de las excepciones de verde inicial de los changes de C.
    +- Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan pendientes la revisión e integración conjunta de la infraestructura completa de E y la acreditación de sus interfaces. Las excepciones de verde inicial de los changes de C requieren aprobación grupal específica.
     - `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\proposal.md
    @@ -10,3 +10,3 @@
     - Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
    -- Definir verificación aislada de infraestructura y condiciones de acreditación operativa por selección. La entrega a C incluye el contrato de preparación, persistencia, limpieza y evidencia.
    +- Definir la verificación aislada y la acreditación operativa de las interfaces de E mediante un recorrido controlado, específico y autorizado que pueda ejecutarse antes de que C implemente sus casos. La entrega incluye el contrato de preparación, persistencia, limpieza y evidencia. Los consumidores reales se validan después, por selección.

    @@ -24,3 +24,3 @@

    -E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. `feat/infra-reserva-compartida-impl` aporta la fixture y el acceso reservado pendientes de revisión e integración. Su disponibilidad es una precondición para la acreditación real.
    +E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. Una vez aprobada e integrada esta especificación, E puede desarrollar las adaptaciones sobre `feat/infra-reserva-compartida-impl` y presentar la infraestructura completa para C a revisión e integración conjunta. La revisión de todos sus mecanismos y la integración preceden a la acreditación operativa.

    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md
    @@ -103,4 +103,6 @@
     - **GIVEN** una revisión integrada y aprobada, custodia vigente, destino privado autorizado, ventana coordinada y selección exacta aprobada
    -- **WHEN** se realiza una ejecución operativa posterior acordada con C
    +- **WHEN** E acredita sus interfaces mediante un recorrido controlado, específico y autorizado en una modalidad existente, o se realiza la validación posterior de una selección de consumidores reales de C
     - **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    +- **AND** la acreditación de E puede completarse antes de que C implemente sus casos, habilita la entrega de las interfaces y tiene alcance limitado a los mecanismos evaluados
    +- **AND** la validación posterior de consumidores requiere su propia autorización y evidencia por selección
     - **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\openspec\changes\adopcion-reserva-seguridad\tasks.md
    @@ -4,3 +4,3 @@

    -- [ ] 1.1 Obtener aprobación del change y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar la aprobación antes del TDD.
    +- [ ] 1.1 Obtener aprobación e integración de la especificación y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar aprobación e integración antes del TDD.
     - [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.
    @@ -19,4 +19,4 @@

    -- [ ] 4.1 Revisar e integrar la dependencia `feat/infra-reserva-compartida-impl` por su flujo propio. Verificar en la revisión integrada la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    -- [ ] 4.2 Revisar e integrar las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales.
    +- [ ] 4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    +- [ ] 4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.

    @@ -24,4 +24,4 @@

    -- [ ] 5.1 Aplicar CA-26 a la preparación de cada ventana autorizada. Registrar revisión, perfil existente y destino privado, esquema disponible, decisión 56, custodia, acreditación efectiva y capacidades. Revisar con C las precondiciones de GraphQL, REST, archivos y procesos, y bloquear solo los recorridos cuya evidencia falte.
    -- [ ] 5.2 Acreditar las interfaces de E y su cierre en la revisión integrada, con evidencia de continuidad del destino, pool y almacén de sesiones. Registrar las verificaciones reales autorizadas y las pruebas aisladas por separado. Exigir el cierre positivo del supervisor y documentar cualquier retención.
    +- [ ] 5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.
    +- [ ] 5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.

    @@ -30,3 +30,3 @@
     - [ ] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
    -- [ ] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
    +- [ ] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar sus precondiciones de GraphQL, REST, archivos y procesos y los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
     - [ ] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.

## Activity

    $ git diff --check
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        $change = 'openspec/changes/adopcion-reserva-seguridad'
        $antes = 'C:\Users\Ailu\AppData\Local\Temp\adopcion-reserva-seguridad-14cb8ca0-a1a3-4984-bd74-875b103f16f1'
        $archivos = git ls-files --others --exclude-standard -- $change
        foreach ($archivo in $archivos) {
          $diagnostico = git -c core.autocrlf=false diff --no-index --check -- /dev/null $archivo 2>&1
          $codigo = $LASTEXITCODE
          if ($diagnostico -or $codigo -gt 1) { $diagnostico; exit 2 }
        }
        git -c core.autocrlf=false diff --no-index --stat -- $antes $change
        if ($LASTEXITCODE -gt 1) { exit $LASTEXITCODE }
        $checks = Select-String -Path "$change/tasks.md" -Pattern '^- \[\s*[xX]\s*\]'
        if ($checks) { $checks; exit 3 }
        rg -n 'sin superponer roles|conserva evidencia individual|^- \[ \] (4\.[12]|5\.[12]|6\.3)|^#### Scenario: CA-26|^\- .*perfil|origen del producto' $change
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        Write-Output 'Comprobaciones de espacios limpias. Todas las tareas siguen abiertas.'
        exit 0
     .../changes/adopcion-reserva-seguridad/design.md             |  8 ++++++--
     .../changes/adopcion-reserva-seguridad/proposal.md           |  4 ++--
     .../specs/reserva-exclusiva-testing/spec.md                  |  4 +++-
     .../changes/adopcion-reserva-seguridad/tasks.md              | 12 ++++++------
     4 files changed, 17 insertions(+), 11 deletions(-)
    openspec/changes/adopcion-reserva-seguridad\tasks.md:6:- [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:20:- [ ] 4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:21:- [ ] 4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:25:- [ ] 5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:26:- [ ] 5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:32:- [ ] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:17:- **GIVEN** una selección ausente, desconocida, parcial, duplicada, ampliada o incompatible con archivo, capacidad, revisión, modalidad o perfil, o una acreditación ajena, denegada, perdida o ausente
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:27:- **THEN** registra una ejecución individual de CA-24, CA-25, CA-27 y CA-28, y de cada uno de los subtests MOZO, BARISTA y ADMIN de CA-26 y CA-29, con sus respectivos casos padre y sin superponer roles
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:28:- **AND** conserva evidencia individual de cada resultado y falla ante ausencias, duplicados, omisiones, pendientes o actividad ajena, incluidos CA homónimos e introspección de la misma suite.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:101:#### Scenario: CA-26 Acreditación operativa por ejecución
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:105:- **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    openspec/changes/adopcion-reserva-seguridad\design.md:95:- `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
    Comprobaciones de espacios limpias. Todas las tareas siguen abiertas.
    ✓ • 308ms

## Activity

    $ openspec validate adopcion-reserva-seguridad --strict
    Change 'adopcion-reserva-seguridad' is valid
    ✓ • 557ms

## Assistant

- **CA-17.** Confirmé que `sin superponer roles` cierra el `THEN` y que `**AND** conserva evidencia individual` empieza en la línea siguiente. El archivo ya tenía el salto correcto. [spec.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md:23>)
- **Integración conjunta.** Una vez aprobada e integrada la especificación, E puede desarrollar las adaptaciones sobre `feat/infra-reserva-compartida-impl` y presentar la infraestructura completa en una sola revisión. Las tareas 4.1 y 4.2 exigen revisar todos los mecanismos antes de la acreditación operativa. [proposal.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/proposal.md:25>) · [tasks.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/tasks.md:18>)
- **Acreditación de E.** CA-26, el diseño y las tareas 5.1 y 5.2 definen un recorrido controlado, específico y autorizado en una modalidad existente, que puede completarse antes de que C implemente sus casos. La validación posterior de los consumidores conserva su propia autorización y evidencia por selección. El perfil PostgreSQL de falla 30 y la provisión del producto de CA-72 siguen pendientes. [spec.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md:101>) · [design.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/design.md:82>) · [tasks.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/adopcion-reserva-seguridad/tasks.md:23>)

**Validación.** Pasaron `openspec validate adopcion-reserva-seguridad --strict` y las comprobaciones de diferencias y espacios. Todas las tareas siguen sin marcar.
