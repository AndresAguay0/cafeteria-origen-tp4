# Codex conversation

## User

Trabajamos como integrante E de Cafetería Origen.

Continuamos en feat/infra-reserva-compartida-impl.

Lee AGENTS.md y la especificación aprobada
adopcion-reserva-migracion-funcional-tp4,
especialmente CA-AM-4 y la sección 3 del diseño.

El integrante C confirmó el contrato compartido
de usuarios, sesiones y conexiones.

La implementación de usuarios exclusivos reservados
ya fue completada mediante TDD, con 118 pruebas
aprobadas y revisión humana.

Ahora corresponde exclusivamente implementar las
garantías compartidas de sesiones propias.

Relevamiento humano realizado:

- src/middleware/sesion.ts exporta el Map sesiones.
- crearSesion registra la sesión antes de emitir
  la cookie.
- Cada sesión contiene la identidad del usuario.
- Existe cerrarSesionesDe(usuarioId).
- REST y GraphQL comparten el almacén.
- tests/usuario-exclusivo.ts acredita propiedad
  mediante ID, username y hash antes de la baja.
- Actualmente la fixture delega la limpieza de
  sesiones al consumidor.

Avanza exclusivamente con RED auténtico.

Reutiliza la fixture real, el proveedor reservado
real, el almacén real de sesiones y los puertos
simulados existentes.

Cubre los siguientes comportamientos:

1. Retirar todas las sesiones propias antes del
   DELETE del usuario exclusivo.

2. Retirar sesiones propias cuando el caso falla,
   preservando el error original.

3. Retirar sesiones creadas aunque no se haya
   recibido ni registrado la cookie del login.

4. Preservar sesiones de otros usuarios, incluso
   durante casos independientes.

5. No retirar sesiones ni eliminar el usuario
   cuando no pueda acreditarse su propiedad.

6. Ante identidad contradictoria de una sesión
   o limpieza incierta, impedir la baja del
   usuario y conservar la barrera.

7. Verificar ausencia de sesiones propias
   residuales antes de eliminar al usuario.

8. Conservar conjuntamente los errores del caso
   y de limpieza cuando ambos ocurran.

Agrupa los comportamientos cuando corresponda,
sin duplicar regresiones existentes.

No fabricar fallos: si algún comportamiento ya
está cubierto o pasa auténticamente, informarlo.

No modificar implementación todavía.

Preservar la firma de conUsuarioExclusivo,
el UUID externo y el recorrido histórico.

No utilizar sesiones.clear(), borrados globales,
reset, seed ni mecanismos productivos nuevos.

No modificar middleware productivo, resolvers,
schema GraphQL, runners ni consumidores de C.

No asumir que una cookie demuestra propiedad.

La acreditación del almacén efectivo y el cierre
de peticiones pendientes deberán quedar como
condiciones de la posterior integración HTTP.
No ampliar esta etapa para implementar HTTP.

Ejecutar únicamente las regresiones focalizadas
y el chequeo de tipos necesario.

Mantener envFile: false, entorno saneado,
bloqueo de red y guarda de PostgreSQL.

No ejecutar aplicación real, PostgreSQL,
Docker ni baterías generales.

No hacer commits ni marcar tareas OpenSpec.

Informar:
- Archivos modificados.
- Correspondencia con CA-AM-4.
- Comandos y códigos de salida.
- Resultados auténticos de cada regresión.
- Propuesta mínima de GREEN.
- Limitaciones o dependencias pendientes.

Detenerse antes de GREEN para revisión humana.

## Assistant

Voy a usar la skill `openspec` para revisar CA-AM-4 y el diseño. Después voy a contrastarlos con las regresiones existentes y ejecutar solo las pruebas focalizadas y el chequeo de tipos.

## Activity

    $ git status --short --branch; Get-Content AGENTS.md; Get-Content decisiones.md
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 6]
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
    ✓ • 201ms

## Activity

    $ Get-Content .agents/skills/openspec/SKILL.md; rg --files --hidden -g '!node_modules' -g '!.git' | rg 'adopcion-reserva|usuario-exclusivo|reserva|package.json|sesion.ts|tsconfig'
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
    tsconfig.vitest.json
    tsconfig.json
    tests\vitest\usuario-exclusivo.vitest.test.ts
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts
    tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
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
    tests\adopcion-reserva-pedidos.ts
    tests\vitest\fixtures\reserva-bootstrap\suite.ts
    tests\vitest\fixtures\reserva-bootstrap\efectos.ts
    tests\vitest\fixtures\reserva-bootstrap\app.ts
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests\usuario-exclusivo.ts
    src\testing\reserva-exclusiva.ts
    src\testing\proveedor-conexiones-reservadas.ts
    src\testing\operaciones-reserva.ts
    docker-compose.reserva-piloto.yml
    openspec\changes\reserva-exclusiva-testing\tasks.md
    docs\sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md
    docs\sesiones\ailen-tdd-usuarios-exclusivos-reservados.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    src\middleware\sesion.ts
    package.json
    scripts\testing\transporte-postgres-reservado.ts
    scripts\testing\reserva-exclusiva.ts
    scripts\testing\cierre-reserva.ts
    scripts\testing\bootstrap-reserva.ts
    scripts\e2e\reserva.ts
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    ✓ • 253ms

## Activity

    $ Get-Content -Encoding UTF8 tests/usuario-exclusivo.ts; Get-Content -Encoding UTF8 src/middleware/sesion.ts
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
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

    /** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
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
    /**
     * Gestión de sesiones.
     *
     * -----------------------------------------------------------------------------
     * FALLA — Gestión de sesiones insegura (Autenticación insegura)
     * -----------------------------------------------------------------------------
     * 1. El identificador de sesión es un contador incremental (`sesion_1`,
     *    `sesion_2`, ...): es PREDECIBLE y adivinable. Un atacante puede recorrer
     *    los valores y usurpar la sesión de otro usuario (fijación de sesión).
     * 2. La cookie se emite SIN `httpOnly` (JavaScript puede leerla), SIN `secure`
     *    (viaja en texto plano por HTTP) y SIN `sameSite` (el navegador la manda
     *    también en peticiones desde otros sitios → facilita CSRF).
     * 3. Las sesiones NO expiran nunca.
     * 4. Al iniciar sesión no se regenera el identificador.
     * 5. El cierre de sesión sólo borra la cookie del cliente: la sesión sigue
     *    viva en el servidor.
     *
     * Corrección: usar crypto.randomUUID() (o crypto.randomBytes -> hex) para el
     * id, con expiración por inactividad y absoluta, cookie con
     * { httpOnly: true, secure: true, sameSite: 'lax' }, regeneración del id tras
     * el login y borrado de la sesión en el servidor al hacer logout.
     * -----------------------------------------------------------------------------
     */

    import type { Request, Response } from 'express';

    import type { Sesion, UsuarioSesion } from '../tipos';

    import crypto from "crypto";

    export const sesiones = new Map<string, Sesion>();
    const DURACION_SESION_MS = 30 * 60 * 1000;

    /**
     * Lee las cookies de la petición (parser mínimo, sin dependencias).
     *
     * Una cookie mal codificada (por ejemplo `x=%`) se ignora y las demás se leen igual: puede
     * ser ajena a la app y no tiene que afectar la sesión (dec. 47).
     */
    export function leerCookies(req: Request): Record<string, string> {
      const cookies: Record<string, string> = {};
      const header = req.headers.cookie;
      if (!header) return cookies;
      for (const parte of header.split(';')) {
        const separador = parte.indexOf('=');
        if (separador < 0) continue;
        const nombre = parte.slice(0, separador).trim();
        const valor = parte.slice(separador + 1).trim();
        if (!nombre) continue;
        try {
          cookies[nombre] = decodeURIComponent(valor);
        } catch (err) {
          // Solo se ignora el error de decodificación. Cualquier otro sigue su curso.
          if (!(err instanceof URIError)) throw err;
        }
      }
      return cookies;
    }

    /** Crea una sesión nueva para el usuario y setea la cookie. */
    /** Crea una sesión nueva para el usuario y setea la cookie. */
    export function crearSesion(
      req: Request,
      res: Response,
      usuario: UsuarioSesion
    ): string {
      // Si la petición trae una sesión anterior, se borra: su cookie deja de servir (dec. 32).
      destruirSesion(req);

      // Genera un identificador aleatorio criptográficamente seguro.
      const id = crypto.randomBytes(32).toString('hex');
      const csrfToken = crypto.randomBytes(32).toString("hex");

      sesiones.set(id, {
        usuario,
        csrfToken,
        creadaEn: Date.now(),
        expiraEn: Date.now() + DURACION_SESION_MS,
      });

      // Conserva las opciones de seguridad existentes.
      res.cookie('sid', id, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      });

      return id;
    }

    /** Devuelve la sesión de la petición, si existe. */
    export function obtenerSesion(req: Request): Sesion | null {
      const cookies = leerCookies(req);
      const id = cookies.sid;

      if (!id) return null;

      const sesion = sesiones.get(id);

      if (!sesion) return null;

      if (sesion.expiraEn !== null && Date.now() >= sesion.expiraEn) {
        sesiones.delete(id);
        return null;
      }

      return sesion;
    }

    /** Cierra la sesión en el servidor (debería llamarse en el logout). */
    export function destruirSesion(req: Request): void {
      const cookies = leerCookies(req);
      const id = cookies.sid;
      if (id) sesiones.delete(id);
    }

    /** Cierra todas las sesiones de un usuario, por ejemplo al cambiarle el rol (dec. 44). */
    export function cerrarSesionesDe(usuarioId: number): void {
      for (const [sid, sesion] of sesiones) {
        if (sesion.usuario.id === usuarioId) sesiones.delete(sid);
      }
    }
    ✓ • 460ms

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-migracion-funcional-tp4/design.md; Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-migracion-funcional-tp4/specs/migracion-tests-funcionales-tp4/spec.md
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
    ✓ • 469ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/usuario-exclusivo-reserva.vitest.test.ts; Get-Content -Encoding UTF8 docs/sesiones/ailen-tdd-usuarios-exclusivos-reservados.md; Get-ChildItem -Name *vitest*
    import { randomBytes } from 'node:crypto';
    import { Socket } from 'node:net';
    import { isDeepStrictEqual } from 'node:util';
    import bcrypt from 'bcryptjs';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';

    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const username = `fx_${uuid}`;
    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const usuario = 'origen_test_app';
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: usuario, session_username: usuario, superuser: false,
      createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };

    let bloquearRed: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      vi.resetModules();
      for (const nombre of Object.keys(process.env)) {
        if (/^(DB_|PG|TEST_|SESSION_|NODE_ENV$)/i.test(nombre)) vi.stubEnv(nombre, undefined);
      }
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('DB_HOST', ruta.host);
      vi.stubEnv('DB_PORT', String(ruta.puerto));
      vi.stubEnv('DB_NAME', destino.base);
      vi.stubEnv('DB_USER', usuario);
      for (const nombre of ['DB_PASSWORD', 'SESSION_SECRET', 'TEST_RESET_TOKEN', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) {
        vi.stubEnv(nombre, randomBytes(32).toString('hex'));
      }
      bloquearRed = vi.spyOn(Socket.prototype, 'connect').mockImplementation(() => {
        throw new Error('Acceso real de red bloqueado.');
      });
    });

    afterEach(() => {
      try {
        expect(bloquearRed).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    type Fila = { id: number; username: string; password: string; rol: string };
    type Envio = { cliente: number; proposito?: PropositoOperacion; sql: string; parametros: readonly unknown[] };

    async function preparar(opciones: {
      otraAcreditacion?: boolean;
      otroDestino?: boolean;
      capacidades?: readonly PropositoOperacion[];
      errorAlta?: Error;
      errorBaja?: Error;
    } = {}) {
      const contexto: ContextoOperaciones = {
        ejecucion: 'ejecucion-simulada', participante: 'participante-simulado', destino, ruta, usuario,
        capacidades: opciones.capacidades ?? ['peticion', 'preparacion', 'limpieza'],
      };
      const acreditado = opciones.otraAcreditacion ? { ...contexto, ejecucion: 'otra-ejecucion' } : contexto;
      const anterior: Fila = { id: 3, username: 'usuario-anterior', password: 'hash-anterior', rol: 'cliente' };
      const filas = new Map([[anterior.id, anterior]]);
      const envios: Envio[] = [];
      const perdida = new AbortController();
      const retenerBarrera = vi.fn();
      const identificar = vi.fn(async () => ({
        destino: opciones.otroDestino ? { ...destino, instancia: 'otra-instancia' } : destino, ruta,
      }));
      const acreditarParticipante = vi.fn(async (solicitado: ContextoOperaciones) =>
        !perdida.signal.aborted && isDeepStrictEqual(solicitado, acreditado));
      const autorizaciones = new Map<number, PropositoOperacion>();
      const registrados = new WeakMap<ConexionReservada, number>();
      const liberaciones: number[] = [];
      let clienteDeCatalogo: number | undefined;
      let serial = 0;

      const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
      instalarProveedorReservado({
        contexto, proposito: 'peticion', acreditarParticipante,
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar({ contexto: solicitado, cliente, proposito }) {
              const efectivo = clienteDeCatalogo;
              clienteDeCatalogo = undefined;
              if (efectivo === undefined || !await acreditarParticipante(solicitado)) return 'no-registrado';
              if (registrados.has(cliente) && registrados.get(cliente) !== efectivo) return 'no-registrado';
              registrados.set(cliente, efectivo);
              if (!acreditado.capacidades.includes(proposito)) return 'denegado';
              autorizaciones.set(efectivo, proposito);
              return 'vigente';
            },
            invalidar: motivo => perdida.abort(motivo),
          },
          retenerBarrera,
          diagnosticar() {},
        },
        async adquirir(): Promise<ClienteProveedorReservado> {
          const cliente = ++serial;
          return {
            identificar,
            async consultarCatalogo() {
              clienteDeCatalogo = cliente;
              return { rows: [catalogo] };
            },
            async query<R extends QueryResultRow>(texto: string, parametros: readonly unknown[]): Promise<QueryResult<R>> {
              const sql = texto.trim().replace(/\s+/g, ' ').toLowerCase();
              const proposito = autorizaciones.get(cliente);
              autorizaciones.delete(cliente);
              envios.push({ cliente, proposito, sql, parametros });
              if (perdida.signal.aborted || proposito === undefined) throw new Error('Envío sin autorización del cliente efectivo.');

              const comando = sql.split(' ', 1)[0];
              let rows: Fila[];
              if (comando === 'insert' && sql.startsWith('insert into usuarios ')) {
                const [nombre, hash, rol] = parametros;
                if (typeof nombre !== 'string' || typeof hash !== 'string' || typeof rol !== 'string') {
                  throw new Error('Faltan los parámetros del alta.');
                }
                const fila = { id: 7, username: nombre, password: hash, rol };
                filas.set(fila.id, fila);
                if (opciones.errorAlta) throw opciones.errorAlta;
                rows = [fila];
              } else if (/^(select .+ from|delete from) usuarios where /.test(sql)) {
                const condiciones = [...sql.matchAll(/\b(id|username|password)\s*=\s*\$(\d+)/g)];
                if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada.');
                rows = [...filas.values()].filter(fila => {
                  const coincidencias = condiciones.map(([, campo, indice]) =>
                    fila[campo as 'id' | 'username' | 'password'] === parametros[Number(indice) - 1]);
                  return sql.includes(' or ') ? coincidencias.some(Boolean) : coincidencias.every(Boolean);
                });
                if (comando === 'delete') {
                  if (opciones.errorBaja) throw opciones.errorBaja;
                  for (const fila of rows) filas.delete(fila.id);
                }
              } else {
                throw new Error(`Operación fuera del puerto simulado: ${comando}.`);
              }
              // Las filas simuladas contienen los campos que necesita la fixture.
              return { rows: rows as unknown as R[], rowCount: rows.length, command: comando, oid: 0, fields: [] };
            },
            liberar() { liberaciones.push(cliente); },
          };
        },
      });

      const { conUsuarioExclusivo } = await import('../usuario-exclusivo');
      return {
        conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
        adquisiciones: () => serial,
        escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
        perdida: perdida.signal,
        perder: () => perdida.abort('canal'),
      };
    }

    it.each([
      ['normal', undefined],
      ['por error', new Error('Falló el callback de la fase simulada.')],
    ] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
      const reserva = await preparar();
      const { pool } = await import('../../src/db');
      const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
      const acceso = obtenerAccesoFixtureUsuario(pool);
      if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');

      const sql = 'SELECT id FROM usuarios WHERE username = $1';
      const parametros = [reserva.anterior.username];
      const operar = vi.fn(async (cliente: ConexionFixtureUsuario) => {
        const resultado = await cliente.query<{ id: number }>(sql, parametros);
        expect(resultado.rows.map(fila => fila.id)).toEqual([reserva.anterior.id]);
        if (errorOriginal) throw errorOriginal;
      });
      const fase = acceso.conConsultas('preparacion', {
        host: ruta.host, port: ruta.puerto, database: destino.base, usuario,
      }, operar);
      if (errorOriginal) await expect(fase).rejects.toBe(errorOriginal);
      else await expect(fase).resolves.toBeUndefined();

      expect(reserva.perdida.aborted).toBe(false);
      expect(reserva.adquisiciones()).toBe(1);
      expect(reserva.envios).toHaveLength(1);
      expect(reserva.envios[0].proposito).toBe('preparacion');

      const [[conservado]] = operar.mock.calls;
      const [reutilizacion] = await Promise.allSettled([conservado.query(sql, parametros)]);

      expect.soft(reutilizacion.status, 'La consulta fuera de fase debe rechazarse').toBe('rejected');
      expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fase').toBe(1);
      expect(reserva.envios, 'Despachos después de la fase').toHaveLength(1);
    });

    it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async (identidad: { id: number; username: string; password: string }) => {
        expect(identidad).toMatchObject({ id: 7, username });
        const efectiva = reserva.filas.get(identidad.id);
        expect(efectiva).toMatchObject({ id: identidad.id, username, rol: 'barista' });
        expect(await bcrypt.compare(identidad.password, efectiva?.password ?? '')).toBe(true);
      });

      await reserva.conUsuarioExclusivo('barista', caso, { uuid });

      expect(caso).toHaveBeenCalledTimes(1);
      const [alta, baja] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(2);
      expect(alta).toMatchObject({ proposito: 'preparacion', sql: expect.stringMatching(/returning\s+id/) });
      expect(baja).toMatchObject({ proposito: 'limpieza', parametros: [7, username, alta.parametros[1]] });
      expect(baja.sql).toMatch(/where id\s*=\s*\$1 and username\s*=\s*\$2 and password\s*=\s*\$3$/);
      const indiceAlta = reserva.envios.indexOf(alta);
      const indiceBaja = reserva.envios.indexOf(baja);
      const lectura = expect.stringMatching(/^select /);
      expect(reserva.envios.slice(0, indiceAlta)).toContainEqual(expect.objectContaining({
        proposito: 'preparacion', sql: lectura, parametros: [username],
      }));
      expect(reserva.envios.slice(indiceAlta + 1, indiceBaja)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: lectura, parametros: [username, alta.parametros[1]],
      }));
      expect(reserva.envios.slice(indiceBaja + 1)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: lectura, parametros: [7, username],
      }));
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      expect(reserva.retenerBarrera).not.toHaveBeenCalled();
      for (const cliente of new Set(reserva.envios.map(envio => envio.cliente))) {
        expect(reserva.liberaciones.filter(liberado => liberado === cliente)).toHaveLength(1);
      }
    });

    it.each([
      ['con acreditación ajena', { otraAcreditacion: true }],
      ['con destino efectivo incompatible', { otroDestino: true }],
      ['sin capacidad de preparación', { capacidades: ['peticion', 'limpieza'] as const }],
      ['sin capacidad de limpieza', { capacidades: ['peticion', 'preparacion'] as const }],
    ] as const)('CA-AM-3: rechaza antes de escribir %s', async (_, opciones) => {
      const reserva = await preparar(opciones);
      const caso = vi.fn(async () => {});
      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);

      expect(caso).not.toHaveBeenCalled();
      expect(reserva.escrituras()).toEqual([]);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticipante).toHaveBeenCalled();
      else if ('otroDestino' in opciones) expect(reserva.identificar).toHaveBeenCalled();
      else expect(fallo).toHaveProperty('message', expect.stringMatching(/capacidad|autorizaci[oó]n|autorizad[ao]/i));
      expect(fallo).toBeInstanceOf(Error);
    });

    it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async () => { reserva.perder(); });

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
    });

    it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
      const reserva = await preparar();
      const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
      const caso = vi.fn(async () => { reserva.filas.set(ajena.id, ajena); });

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena]);
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    });

    it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
      const reserva = await preparar({ errorAlta: new Error('Se perdió la respuesta del alta.') });
      const caso = vi.fn(async () => {});

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).not.toHaveBeenCalled();
      const [alta] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(1);
      expect(alta.proposito).toBe('preparacion');
      expect(reserva.envios.at(-1)).toBe(alta);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });

    it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
      const errorCaso = new Error('Falló el caso simulado.');
      const errorBaja = new Error('Se perdió la respuesta de la baja.');
      const reserva = await preparar({ errorBaja });

      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', async () => { throw errorCaso; }, { uuid })
        .catch(error => error);

      expect(fallo).toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors).toHaveLength(2);
        expect(fallo.errors[0]).toBe(errorCaso);
        const limpieza: unknown = fallo.errors[1];
        expect(limpieza instanceof Error && limpieza.cause !== undefined ? limpieza.cause : limpieza).toBe(errorBaja);
      }
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion', 'limpieza']);
      expect(reserva.envios.at(-1)).toBe(reserva.escrituras().at(-1));
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });
    # Codex conversation

    ## User

    Trabajamos como integrante E de Cafetería Origen.

    Rama actual: feat/infra-reserva-compartida-impl.

    Objetivo prioritario: implementar la compatibilidad de
    conUsuarioExclusivo con las conexiones reservadas, para
    reutilizar posteriormente el contrato en los consumidores
    de migración funcional TP4 y seguridad del integrante C.

    ALCANCE APROBADO

    Revisa AGENTS.md y las especificaciones vigentes:
    - adopcion-reserva-migracion-funcional-tp4.
    - fixtures-usuario-uuid-externo.
    - reserva-exclusiva-testing.
    - base-testing.

    La adopción funcional fue aprobada mediante PR #197.

    Fabricio confirmó expresamente el acuerdo técnico de las
    tareas 1.2 y 1.4 respecto de sus consumidores:

    - Mantener conUsuarioExclusivo(rol, caso, opciones?).
    - Preservar el soporte de { uuid }.
    - Mantener propiedad, aislamiento y limpieza.
    - Utilizar la acreditación efectiva del proveedor reservado.
    - No fabricar metadatos ni eliminar guardas históricas.
    - Alta mediante propósito autorizado de preparación.
    - Baja mediante propósito autorizado de limpieza.
    - Retener la barrera cuando exista incertidumbre.
    - C adaptará sus propios hooks, agentes y CSRF.

    Esta conformidad no amplía las selecciones autorizadas
    ni permite ejecutar suites reales de seguridad.

    PRIMERA ETAPA: EXCLUSIVAMENTE USUARIOS

    Limita esta sesión RED a la parte de usuarios exclusivos
    de las tareas 3.1 y 3.2 y del criterio CA-AM-3.

    Revisa:
    - tests/usuario-exclusivo.ts.
    - src/db.ts.
    - src/testing/operaciones-reserva.ts.
    - src/testing/proveedor-conexiones-reservadas.ts.
    - tests/vitest/usuario-exclusivo.vitest.test.ts.
    - tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts.
    - Regresiones pertinentes del proveedor y las guardas.

    Identifica el mecanismo mínimo para reutilizar las
    conexiones efectivamente acreditadas sin depender de
    pool.options ni de atributos de cliente inexistentes
    en la fachada reservada.

    Preserva el comportamiento histórico y su interfaz.

    No introduzcas un fallback histórico cuando exista una
    reserva inválida, revocada o incompatible.

    REGRESIONES RED

    Agrega únicamente las regresiones necesarias para cubrir:

    1. Compatibilidad del auxiliar real con el proveedor
       reservado real, utilizando puertos de E/S simulados.

    2. Conservación del UUID externo exacto y de la propiedad
       por ID, username y hash.

    3. Uso de conexiones y propósitos acreditados durante
       preparación y limpieza.

    4. Rechazo previo a escrituras ante acreditación inválida,
       destino incompatible o capacidad insuficiente.

    5. Pérdida de vigencia entre alta y limpieza, impidiendo
       escrituras posteriores no autorizadas.

    6. Propiedad dudosa o escritura incierta, preservando
       las filas afectadas y reteniendo la barrera cuando
       corresponda.

    7. Conservación del error original y del error de limpieza.

    Reutiliza las pruebas existentes para evitar duplicaciones.
    Si alguna garantía ya está suficientemente acreditada
    por el mecanismo real existente, no dupliques su cobertura.

    No traslades automáticamente la recuperación histórica
    de altas sin respuesta al modo reservado cuando ello
    contradiga las garantías de la reserva.

    No utilices dobles que confirmen siempre la acreditación.
    Simula únicamente los puertos externos necesarios.

    Obtén RED auténtico por comportamiento observado, no por
    imports inexistentes, errores de compilación, aserciones
    artificiales ni fallos deliberadamente introducidos.

    Si necesitas modificar un contrato no contemplado en
    la especificación aprobada, detén esa parte y explica
    la decisión pendiente.

    RESTRICCIONES

    - No implementar GREEN todavía.
    - No modificar las suites de Fabricio.
    - No implementar sesiones ni transporte HTTP todavía.
    - No ampliar admisión de selecciones.
    - No modificar runners, package.json ni descubrimiento.
    - No modificar SDL, resolvers ni comportamiento productivo.
    - No repetir la implementación de CA-19 y CA-20.
    - No recuperar ni modificar el stash de migración funcional.
    - No ejecutar PostgreSQL, Docker, red ni aplicación real.
    - No ejecutar baterías generales.
    - No utilizar reset, seed ni inicializaciones globales.
    - No imprimir .env, credenciales ni secretos.
    - No hacer commits ni marcar tareas OpenSpec.

    VALIDACIÓN

    Comprueba previamente que las regresiones focalizadas
    pueden ejecutarse sin efectos externos.

    Ejecuta únicamente las regresiones nuevas y las
    regresiones históricas directamente afectadas.

    Mantén el aislamiento de variables de entorno,
    envFile: false y los mecanismos de bloqueo de red.

    Informa:
    - Archivos creados o modificados.
    - Mecanismos existentes reutilizados.
    - Correspondencia con los criterios aprobados.
    - Comandos ejecutados y códigos de salida.
    - Cantidad exacta de pruebas aprobadas y fallidas.
    - Motivo auténtico de cada grupo de fallos RED.
    - Propuesta mínima de GREEN.
    - Decisiones o dependencias todavía pendientes.

    Detente después de obtener y documentar RED para
    permitir la revisión humana antes del commit.

    ## Assistant

    Voy a usar las habilidades `openspec` y `openspec-apply-change` para revisar el alcance aprobado y limitar los cambios a las regresiones RED de usuarios exclusivos. Antes de ejecutar pruebas, voy a verificar el aislamiento del entorno.

    ## Activity

        $ Get-Content -LiteralPath '.agents/skills/openspec/SKILL.md','.agents/skills/openspec-apply-change/SKILL.md'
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
             - Otherwise, follow the CLI instruction to create or repair the schema-configured tracking file from existi
    ... command output truncated for persistence ...
    or && limpieza.cause !== undefined ? limpieza.cause : limpieza).toBe(errorBaja);
          }
          expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion', 'limpieza']);
          expect(reserva.envios.at(-1)).toBe(reserva.escrituras().at(-1));
          expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
          expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
        });
        ✓ • 187ms

    ## Reasoning

    **Implement parameterized test harness**

    ## Activity

        file changes: Completed · 1 changes
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
        @@ -8,3 +8,3 @@
         import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
        -import type { ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
        +import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';

        @@ -153,3 +153,5 @@
             conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
        +    adquisiciones: () => serial,
             escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
        +    perdida: perdida.signal,
             perder: () => perdida.abort('canal'),
        @@ -158,2 +160,38 @@

        +it.each([
        +  ['normal', undefined],
        +  ['por error', new Error('Falló el callback de la fase simulada.')],
        +] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
        +  const reserva = await preparar();
        +  const { pool } = await import('../../src/db');
        +  const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
        +  const acceso = obtenerAccesoFixtureUsuario(pool);
        +  if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');
        +
        +  const sql = 'SELECT id FROM usuarios WHERE username = $1';
        +  const parametros = [reserva.anterior.username];
        +  const operar = vi.fn(async (cliente: ConexionFixtureUsuario) => {
        +    const resultado = await cliente.query<{ id: number }>(sql, parametros);
        +    expect(resultado.rows.map(fila => fila.id)).toEqual([reserva.anterior.id]);
        +    if (errorOriginal) throw errorOriginal;
        +  });
        +  const fase = acceso.conConsultas('preparacion', {
        +    host: ruta.host, port: ruta.puerto, database: destino.base, usuario,
        +  }, operar);
        +  if (errorOriginal) await expect(fase).rejects.toBe(errorOriginal);
        +  else await expect(fase).resolves.toBeUndefined();
        +
        +  expect(reserva.perdida.aborted).toBe(false);
        +  expect(reserva.adquisiciones()).toBe(1);
        +  expect(reserva.envios).toHaveLength(1);
        +  expect(reserva.envios[0].proposito).toBe('preparacion');
        +
        +  const [[conservado]] = operar.mock.calls;
        +  const [reutilizacion] = await Promise.allSettled([conservado.query(sql, parametros)]);
        +
        +  expect.soft(reutilizacion.status, 'La consulta fuera de fase debe rechazarse').toBe('rejected');
        +  expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fase').toBe(1);
        +  expect(reserva.envios, 'Despachos después de la fase').toHaveLength(1);
        +});
        +
         it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {

    ## Activity

        $ git diff --check -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            $codigo = $LASTEXITCODE
            git diff --stat -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            rg -n 'rechaza el acceso a la fase' tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            exit $codigo
        warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
         .../usuario-exclusivo-reserva.vitest.test.ts       | 40 +++++++++++++++++++++-
         1 file changed, 39 insertions(+), 1 deletion(-)
        164:] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
        ✓ • 111ms

    ## Activity

        $ @'

            for (const key of Object.keys(process.env)) {
              if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
            }
            process.env.NODE_ENV = 'test';
            const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
            const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
            await import(preload);
            const { startVitest } = await import('vitest/node');
            await startVitest('test', process.argv.slice(2), {
              run: true, watch: false, testNamePattern: 'CA-AM-3: rechaza el acceso a la fase después de la salida', pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
            }, { envFile: false, server: { ws: false, hmr: false } });

            '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            exit $LASTEXITCODE

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


         Test Files  1 skipped (1)
              Tests  11 skipped (11)
           Start at  01:57:19
           Duration  337ms (transform 45%, setup 35%, import 16%, worker 4%)

        ✓ • 1.00s

    ## Activity

        $ @'

            for (const key of Object.keys(process.env)) {
              if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
            }
            process.env.NODE_ENV = 'test';
            const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
            const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
            await import(preload);
            const { startVitest } = await import('vitest/node');
            await startVitest('test', process.argv.slice(2), {
              run: true, watch: false, testNamePattern: 'CA-AM-3: rechaza el acceso a la fase', pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
            }, { envFile: false, server: { ws: false, hmr: false } });

            '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            exit $LASTEXITCODE

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

         ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts (11 tests | 2 failed | 9 skipped) 222ms
           × CA-AM-3: rechaza el acceso a la fase después de la salida normal 216ms
           × CA-AM-3: rechaza el acceso a la fase después de la salida por error 5ms

        ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

         FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
         FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
        AssertionError: La consulta fuera de fase debe rechazarse: expected 'fulfilled' to be 'rejected' // Object.is equality

        Expected: "rejected"
        Received: "fulfilled"

         ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:192:82
            190|   const [reutilizacion] = await Promise.allSettled([conservado.query(s…
            191|
            192|   expect.soft(reutilizacion.status, 'La consulta fuera de fase debe re…
               |                                                                                  ^
            193|   expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fa…
            194|   expect(reserva.envios, 'Despachos después de la fase').toHaveLength(…

        ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯

         FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
         FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
        AssertionError: Adquisiciones después de la fase: expected 2 to be 1 // Object.is equality

        - Expected
        + Received

        - 1
        + 2

         ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:193:76
            191|
            192|   expect.soft(reutilizacion.status, 'La consulta fuera de fase debe re…
            193|   expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fa…
               |                                                                            ^
            194|   expect(reserva.envios, 'Despachos después de la fase').toHaveLength(…
            195| });

        ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯

         FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
         FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
        AssertionError: Despachos después de la fase: expected [ { cliente: 1, …(3) }, …(1) ] to have a length of 1 but got 2

        - Expected
        + Received

        - 1
        + 2

         ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:194:58
            192|   expect.soft(reutilizacion.status, 'La consulta fuera de fase debe re…
            193|   expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fa…
            194|   expect(reserva.envios, 'Despachos después de la fase').toHaveLength(…
               |                                                          ^
            195| });
            196|

        ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯


         Test Files  1 failed (1)
              Tests  2 failed | 9 skipped (11)
           Start at  01:57:31
           Duration  500ms (tests 79%, setup 7%, import 6%, transform 5%, worker 3%)

        ✗ (1) • 1.09s

    ## Assistant

    **RED confirmado.** Agregué dos regresiones en [usuario-exclusivo-reserva.vitest.test.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:161>), una para la salida normal y otra para la salida por error de `conConsultas()`.

    En ambos casos, la consulta dentro de la fase fue válida y la reserva seguía vigente. El caso de error también conservó el error original del callback por identidad. El RED aparece al reutilizar el acceso fuera de la fase. La consulta se completa y los contadores de adquisición y despacho pasan de **1 a 2**.

    | Comando | Salida | Resultado |
    |---|---:|---|
    | `node --input-type=module` con `startVitest` y filtro inicial | `0` | El filtro no coincidió. 11 omitidas |
    | Mismo comando con filtro `CA-AM-3: rechaza el acceso a la fase` | `1` | **0 aprobadas, 2 fallidas, 9 omitidas** |
    | `git diff --check -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts` | `0` | Sin errores de espacios |

    La ejecución mantuvo `envFile: false`, entorno saneado, bloqueo de red y guarda de PostgreSQL. El único cambio de esta etapa está en el archivo de regresiones. Queda pendiente la revisión humana antes de GREEN.

    ## User

    La revisión humana de las dos regresiones
    focalizadas es favorable.

    La integrante E registró por separado el GREEN
    original y el RED focalizado.

    Verifica ambos commits antes de modificar código.

    Avanza exclusivamente a GREEN de la vigencia del
    acceso ConexionFixtureUsuario.

    Implementa la corrección mínima acordada:

    - Indicador de fase activa independiente por cada
      invocación de conConsultas().
    - Invalidación mediante finally al finalizar el
      callback, tanto normalmente como por error.
    - Rechazo de consultas posteriores a la fase antes
      de adquirir conexiones o despachar SQL.
    - Preservación del error original del callback.

    Mantener las verificaciones existentes de vigencia,
    acreditación, propósito y cliente efectivo.

    No modificar las regresiones.
    No modificar el contrato público de la fixture.
    No introducir nuevas abstracciones innecesarias.
    No ampliar el alcance a sesiones, HTTP ni CSRF.

    Ejecutar primero las dos regresiones focalizadas.

    Si pasan, ejecutar la selección conjunta de las
    116 pruebas anteriores y las dos nuevas.

    Resultado esperado: 118 aprobadas, 0 fallidas.

    Mantener envFile: false, entorno saneado, bloqueo
    de red y guarda de PostgreSQL.

    Ejecutar los chequeos de tipos correspondientes
    y git diff --check.

    No ejecutar PostgreSQL, Docker, aplicación real
    ni baterías generales.

    No hacer commits ni marcar tareas OpenSpec.

    Informar archivos modificados, solución aplicada,
    comandos, códigos de salida, resultados exactos
    y limitaciones.

    Detenerse para revisión humana.

    ## Assistant

    Voy a verificar los dos commits y aplicar el cierre del acceso por fase. Primero ejecutaré las dos regresiones focalizadas y, si pasan, correré la selección conjunta de 118 pruebas con el mismo aislamiento.

    ## Activity

        $ Get-Content -Encoding utf8 AGENTS.md | Select-Object -First 31
            rg -n '\| 56 |CA-AM-3' decisiones.md openspec/changes/adopcion-reserva-migracion-funcional-tp4 -g '*.md'
            rg -n -C 7 'const fixtureUsuario|async conConsultas|rechaza el acceso a la fase|function exigirVigencia' src/testing/proveedor-conexiones-reservadas.ts tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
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
        decisiones.md:60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
        openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:18:- [ ] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
        openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md:31:#### Scenario: CA-AM-3 Usuarios exclusivos
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-157-    perder: () => perdida.abort('canal'),
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-158-  };
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-159-}
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-160-
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-161-it.each([
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-162-  ['normal', undefined],
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-163-  ['por error', new Error('Falló el callback de la fase simulada.')],
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:164:] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-165-  const reserva = await preparar();
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-166-  const { pool } = await import('../../src/db');
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-167-  const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-168-  const acceso = obtenerAccesoFixtureUsuario(pool);
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-169-  if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-170-
        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-171-  const sql = 'SELECT id FROM usuarios WHERE username = $1';
        --
        src/testing/proveedor-conexiones-reservadas.ts-111-      comprobar: solicitud => sesion.comprobar(solicitud),
        src/testing/proveedor-conexiones-reservadas.ts-112-      invalidar: revocar,
        src/testing/proveedor-conexiones-reservadas.ts-113-    },
        src/testing/proveedor-conexiones-reservadas.ts-114-    retenerBarrera,
        src/testing/proveedor-conexiones-reservadas.ts-115-    diagnosticar: codigo => puertos.diagnosticar(codigo),
        src/testing/proveedor-conexiones-reservadas.ts-116-  });
        src/testing/proveedor-conexiones-reservadas.ts-117-
        src/testing/proveedor-conexiones-reservadas.ts:118:  function exigirVigencia(): void {
        src/testing/proveedor-conexiones-reservadas.ts-119-    if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
        src/testing/proveedor-conexiones-reservadas.ts-120-  }
        src/testing/proveedor-conexiones-reservadas.ts-121-
        src/testing/proveedor-conexiones-reservadas.ts-122-  async function acreditar(...propositos: PropositoOperacion[]): Promise<void> {
        src/testing/proveedor-conexiones-reservadas.ts-123-    exigirVigencia();
        src/testing/proveedor-conexiones-reservadas.ts-124-    let acreditado: boolean;
        src/testing/proveedor-conexiones-reservadas.ts-125-    try {
        --
        src/testing/proveedor-conexiones-reservadas.ts-268-    sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
        src/testing/proveedor-conexiones-reservadas.ts-269-  ): Promise<QueryResult<Fila>> {
        src/testing/proveedor-conexiones-reservadas.ts-270-    const valores = [...parametros];
        src/testing/proveedor-conexiones-reservadas.ts-271-    const prestado = await adquirir('pool-directo', propositoFixture);
        src/testing/proveedor-conexiones-reservadas.ts-272-    return prestado.query<Fila>(sql, valores);
        src/testing/proveedor-conexiones-reservadas.ts-273-  }
        src/testing/proveedor-conexiones-reservadas.ts-274-
        src/testing/proveedor-conexiones-reservadas.ts:275:  const fixtureUsuario: AccesoFixtureUsuario = {
        src/testing/proveedor-conexiones-reservadas.ts:276:    async conConsultas(finalidad, entorno, operar) {
        src/testing/proveedor-conexiones-reservadas.ts-277-      await acreditar('preparacion', 'limpieza');
        src/testing/proveedor-conexiones-reservadas.ts-278-      if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
        src/testing/proveedor-conexiones-reservadas.ts-279-          entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
        src/testing/proveedor-conexiones-reservadas.ts-280-        throw new Error('Destino de pruebas no autorizado.');
        src/testing/proveedor-conexiones-reservadas.ts-281-      }
        src/testing/proveedor-conexiones-reservadas.ts-282-      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
        src/testing/proveedor-conexiones-reservadas.ts-283-      exigirVigencia();
        ✓ • 162ms

    ## Activity

        $ git status --short --branch
            git log -5 --format='%h %s'
            git log -3 --format='%H %s' -- src/testing/proveedor-conexiones-reservadas.ts tests/usuario-exclusivo.ts tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            git show --format='%h %s' --name-only HEAD
            git show --format='%h %s' --name-only HEAD~1
        ## feat/infra-reserva-compartida-impl...origin/dev [ahead 3]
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
        f189e68 test: impedir reutilizacion de consultas fuera de fase (rojo)
        8fc8e61 feat: adaptar usuarios exclusivos al proveedor reservado (verde)
        9c313a4 test: compatibilidad reservada de usuarios exclusivos (rojo)
        de9a042 Merge pull request #201 from AndresAguay0/docs/validacion-aislada-d-23-12
        8bcdc48 docs: registrar validación aislada del frontend del 23/12/2026
        f189e6801094f4441f61fa417f1bde1a7c25632b test: impedir reutilizacion de consultas fuera de fase (rojo)
        8fc8e61857a5759a5e26a84cc8251131251cda9c feat: adaptar usuarios exclusivos al proveedor reservado (verde)
        9c313a40b7f54c36b373a412ec537da1c71d1d64 test: compatibilidad reservada de usuarios exclusivos (rojo)
        f189e68 test: impedir reutilizacion de consultas fuera de fase (rojo)

        tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        8fc8e61 feat: adaptar usuarios exclusivos al proveedor reservado (verde)

        src/testing/proveedor-conexiones-reservadas.ts
        tests/usuario-exclusivo.ts
        ✓ • 205ms

    ## Activity

        file changes: Completed · 1 changes
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\src\testing\proveedor-conexiones-reservadas.ts
        @@ -281,3 +281,13 @@
               }
        -      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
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
               exigirVigencia();

    ## Activity

        $ @'

            for (const key of Object.keys(process.env)) {
              if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
            }
            process.env.NODE_ENV = 'test';
            const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
            const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
            await import(preload);
            const { startVitest } = await import('vitest/node');
            await startVitest('test', process.argv.slice(2), {
              run: true, watch: false, testNamePattern: 'CA-AM-3: rechaza el acceso a la fase', pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
            }, { envFile: false, server: { ws: false, hmr: false } });

            '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
            exit $LASTEXITCODE

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


         Test Files  1 passed (1)
              Tests  2 passed | 9 skipped (11)
           Start at  01:59:32
           Duration  494ms (tests 83%, setup 6%, import 5%, transform 4%, worker 2%)

        ✓ • 1.13s

    ## Activity

        $ git diff --check
            $espacios = $LASTEXITCODE
            Write-Output "git diff --check: $espacios"
            git diff --name-only
            git diff -- src/testing/proveedor-conexiones-reservadas.ts
            git rev-parse --short HEAD
            exit $espacios
        git diff --check: 0
        src/testing/proveedor-conexiones-reservadas.ts
        diff --git a/src/testing/proveedor-conexiones-reservadas.ts b/src/testing/proveedor-conexiones-reservadas.ts
        index 15c659a..80b8e00 100644
        --- a/src/testing/proveedor-conexiones-reservadas.ts
        +++ b/src/testing/proveedor-conexiones-reservadas.ts
        @@ -279,7 +279,17 @@ function construirProveedorReservado(instalacion: InstalacionProveedorReservado)
                   entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
                 throw new Error('Destino de pruebas no autorizado.');
               }
        -      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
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
               exigirVigencia();
             },
             retener(motivo) {
        f189e68
        ✓ • 285ms

    ## Activity

        $ @'

            for (const key of Object.keys(process.env)) {
              if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
            }
            process.env.NODE_ENV = 'test';
            const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
            const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
            await import(preload);
            const { startVitest } = await import('vitest/node');
            await startVitest('test', process.argv.slice(2), {
              run: true, watch: false, pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
            }, { envFile: false, server: { ws: false, hmr: false } });

            '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts tests/vitest/usuario-exclusivo.vitest.test.ts tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
            exit $LASTEXITCODE

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


         Test Files  9 passed (9)
              Tests  118 passed (118)
           Start at  01:59:44
           Duration  6.37s (tests 79%, import 15%, setup 4%, worker 2%, transform 1%)

            Isolate  9 workers spawned · ~175ms startup each (spawn + environment, per file)
                     at least ~1.40s faster with isolate: false — reuses workers across files instead of one per file

        ✓ • 7.20s

    ## Activity

        $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
            $principal = $LASTEXITCODE
            Write-Output "tsconfig.json: $principal"
            node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
            $focalizado = $LASTEXITCODE
            Write-Output "tsconfig.vitest.json: $focalizado"
            exit ($principal -bor $focalizado)
        tsconfig.json: 0
        tsconfig.vitest.json: 0
        ✓ • 11.42s

    ## Assistant

    **GREEN confirmado.** Las dos regresiones focalizadas pasaron primero. La selección conjunta terminó con **118 aprobadas y 0 fallidas**. Antes de editar, verifiqué los commits `8fc8e61` del GREEN original y `f189e68` del RED focalizado.

    El único archivo modificado fue [proveedor-conexiones-reservadas.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/src/testing/proveedor-conexiones-reservadas.ts:276>). Cada invocación de `conConsultas()` tiene un indicador propio que se desactiva en `finally`, tanto al completar el callback como al fallar. Una consulta posterior se rechaza antes de adquirir un cliente o despachar SQL. El error original del callback se propaga por identidad y las consultas dentro de la fase conservan las guardas existentes.

    | Comando | Salida | Resultado |
    |---|---:|---|
    | `startVitest` con filtro de vigencia de fase | `0` | 2 aprobadas, 0 fallidas, 9 omitidas |
    | `startVitest` sobre los 9 archivos de la selección conjunta | `0` | 118 aprobadas, 0 fallidas |
    | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | `0` | Tipos correctos |
    | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json` | `0` | Tipos correctos |
    | `git diff --check` | `0` | Diff limpio |

    La validación fue aislada, con `envFile: false`, entorno saneado, bloqueo de red y guarda de PostgreSQL. El cambio cubre consultas iniciadas después del cierre de la fase. Las operaciones ya iniciadas siguen bajo las guardas existentes. `HEAD` sigue en `f189e68` y el cambio queda listo para revisión humana.
    tsconfig.vitest.json
    vitest.config.ts
    ✓ • 1.79s

## Activity

    $ openspec list --json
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
    ✓ • 2.43s

## Activity

    $ Get-Content -Encoding UTF8 vitest.config.ts, tsconfig.vitest.json; rg -n 'perder|retener|Barrera' src/testing/proveedor-conexiones-reservadas.ts; rg -n 'sesiones|cerrarSesionesDe|AggregateError' tests/vitest/usuario-exclusivo* tests/usuario-exclusivo.ts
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
    44:type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
    56:  retener(motivo: MotivoRetencion): void;
    103:  function retenerBarrera(motivo: MotivoRetencion): void {
    104:    puertos.retenerBarrera(motivo);
    114:    retenerBarrera,
    167:          retenerBarrera('escritura-incierta');
    180:        try { retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    295:    retener(motivo) {
    296:      if (!barreraRetenida) retenerBarrera(motivo);
    rg: tests/vitest/usuario-exclusivo*: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    tests/usuario-exclusivo.ts:44:/** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
    tests/usuario-exclusivo.ts:166:  if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
    ✗ (1) • 263ms

## Activity

    $ Get-Content -Encoding UTF8 tests/usuario-exclusivo.ts, src/middleware/sesion.ts
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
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

    /** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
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
    /**
     * Gestión de sesiones.
     *
     * -----------------------------------------------------------------------------
     * FALLA — Gestión de sesiones insegura (Autenticación insegura)
     * -----------------------------------------------------------------------------
     * 1. El identificador de sesión es un contador incremental (`sesion_1`,
     *    `sesion_2`, ...): es PREDECIBLE y adivinable. Un atacante puede recorrer
     *    los valores y usurpar la sesión de otro usuario (fijación de sesión).
     * 2. La cookie se emite SIN `httpOnly` (JavaScript puede leerla), SIN `secure`
     *    (viaja en texto plano por HTTP) y SIN `sameSite` (el navegador la manda
     *    también en peticiones desde otros sitios → facilita CSRF).
     * 3. Las sesiones NO expiran nunca.
     * 4. Al iniciar sesión no se regenera el identificador.
     * 5. El cierre de sesión sólo borra la cookie del cliente: la sesión sigue
     *    viva en el servidor.
     *
     * Corrección: usar crypto.randomUUID() (o crypto.randomBytes -> hex) para el
     * id, con expiración por inactividad y absoluta, cookie con
     * { httpOnly: true, secure: true, sameSite: 'lax' }, regeneración del id tras
     * el login y borrado de la sesión en el servidor al hacer logout.
     * -----------------------------------------------------------------------------
     */

    import type { Request, Response } from 'express';

    import type { Sesion, UsuarioSesion } from '../tipos';

    import crypto from "crypto";

    export const sesiones = new Map<string, Sesion>();
    const DURACION_SESION_MS = 30 * 60 * 1000;

    /**
     * Lee las cookies de la petición (parser mínimo, sin dependencias).
     *
     * Una cookie mal codificada (por ejemplo `x=%`) se ignora y las demás se leen igual: puede
     * ser ajena a la app y no tiene que afectar la sesión (dec. 47).
     */
    export function leerCookies(req: Request): Record<string, string> {
      const cookies: Record<string, string> = {};
      const header = req.headers.cookie;
      if (!header) return cookies;
      for (const parte of header.split(';')) {
        const separador = parte.indexOf('=');
        if (separador < 0) continue;
        const nombre = parte.slice(0, separador).trim();
        const valor = parte.slice(separador + 1).trim();
        if (!nombre) continue;
        try {
          cookies[nombre] = decodeURIComponent(valor);
        } catch (err) {
          // Solo se ignora el error de decodificación. Cualquier otro sigue su curso.
          if (!(err instanceof URIError)) throw err;
        }
      }
      return cookies;
    }

    /** Crea una sesión nueva para el usuario y setea la cookie. */
    /** Crea una sesión nueva para el usuario y setea la cookie. */
    export function crearSesion(
      req: Request,
      res: Response,
      usuario: UsuarioSesion
    ): string {
      // Si la petición trae una sesión anterior, se borra: su cookie deja de servir (dec. 32).
      destruirSesion(req);

      // Genera un identificador aleatorio criptográficamente seguro.
      const id = crypto.randomBytes(32).toString('hex');
      const csrfToken = crypto.randomBytes(32).toString("hex");

      sesiones.set(id, {
        usuario,
        csrfToken,
        creadaEn: Date.now(),
        expiraEn: Date.now() + DURACION_SESION_MS,
      });

      // Conserva las opciones de seguridad existentes.
      res.cookie('sid', id, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      });

      return id;
    }

    /** Devuelve la sesión de la petición, si existe. */
    export function obtenerSesion(req: Request): Sesion | null {
      const cookies = leerCookies(req);
      const id = cookies.sid;

      if (!id) return null;

      const sesion = sesiones.get(id);

      if (!sesion) return null;

      if (sesion.expiraEn !== null && Date.now() >= sesion.expiraEn) {
        sesiones.delete(id);
        return null;
      }

      return sesion;
    }

    /** Cierra la sesión en el servidor (debería llamarse en el logout). */
    export function destruirSesion(req: Request): void {
      const cookies = leerCookies(req);
      const id = cookies.sid;
      if (id) sesiones.delete(id);
    }

    /** Cierra todas las sesiones de un usuario, por ejemplo al cambiarle el rol (dec. 44). */
    export function cerrarSesionesDe(usuarioId: number): void {
      for (const [sid, sesion] of sesiones) {
        if (sesion.usuario.id === usuarioId) sesiones.delete(sid);
      }
    }
    ✓ • 284ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    import { randomBytes } from 'node:crypto';
    import { Socket } from 'node:net';
    import { isDeepStrictEqual } from 'node:util';
    import bcrypt from 'bcryptjs';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';

    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const username = `fx_${uuid}`;
    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const usuario = 'origen_test_app';
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: usuario, session_username: usuario, superuser: false,
      createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };

    let bloquearRed: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      vi.resetModules();
      for (const nombre of Object.keys(process.env)) {
        if (/^(DB_|PG|TEST_|SESSION_|NODE_ENV$)/i.test(nombre)) vi.stubEnv(nombre, undefined);
      }
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('DB_HOST', ruta.host);
      vi.stubEnv('DB_PORT', String(ruta.puerto));
      vi.stubEnv('DB_NAME', destino.base);
      vi.stubEnv('DB_USER', usuario);
      for (const nombre of ['DB_PASSWORD', 'SESSION_SECRET', 'TEST_RESET_TOKEN', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) {
        vi.stubEnv(nombre, randomBytes(32).toString('hex'));
      }
      bloquearRed = vi.spyOn(Socket.prototype, 'connect').mockImplementation(() => {
        throw new Error('Acceso real de red bloqueado.');
      });
    });

    afterEach(() => {
      try {
        expect(bloquearRed).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    type Fila = { id: number; username: string; password: string; rol: string };
    type Envio = { cliente: number; proposito?: PropositoOperacion; sql: string; parametros: readonly unknown[] };

    async function preparar(opciones: {
      otraAcreditacion?: boolean;
      otroDestino?: boolean;
      capacidades?: readonly PropositoOperacion[];
      errorAlta?: Error;
      errorBaja?: Error;
    } = {}) {
      const contexto: ContextoOperaciones = {
        ejecucion: 'ejecucion-simulada', participante: 'participante-simulado', destino, ruta, usuario,
        capacidades: opciones.capacidades ?? ['peticion', 'preparacion', 'limpieza'],
      };
      const acreditado = opciones.otraAcreditacion ? { ...contexto, ejecucion: 'otra-ejecucion' } : contexto;
      const anterior: Fila = { id: 3, username: 'usuario-anterior', password: 'hash-anterior', rol: 'cliente' };
      const filas = new Map([[anterior.id, anterior]]);
      const envios: Envio[] = [];
      const perdida = new AbortController();
      const retenerBarrera = vi.fn();
      const identificar = vi.fn(async () => ({
        destino: opciones.otroDestino ? { ...destino, instancia: 'otra-instancia' } : destino, ruta,
      }));
      const acreditarParticipante = vi.fn(async (solicitado: ContextoOperaciones) =>
        !perdida.signal.aborted && isDeepStrictEqual(solicitado, acreditado));
      const autorizaciones = new Map<number, PropositoOperacion>();
      const registrados = new WeakMap<ConexionReservada, number>();
      const liberaciones: number[] = [];
      let clienteDeCatalogo: number | undefined;
      let serial = 0;

      const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
      instalarProveedorReservado({
        contexto, proposito: 'peticion', acreditarParticipante,
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar({ contexto: solicitado, cliente, proposito }) {
              const efectivo = clienteDeCatalogo;
              clienteDeCatalogo = undefined;
              if (efectivo === undefined || !await acreditarParticipante(solicitado)) return 'no-registrado';
              if (registrados.has(cliente) && registrados.get(cliente) !== efectivo) return 'no-registrado';
              registrados.set(cliente, efectivo);
              if (!acreditado.capacidades.includes(proposito)) return 'denegado';
              autorizaciones.set(efectivo, proposito);
              return 'vigente';
            },
            invalidar: motivo => perdida.abort(motivo),
          },
          retenerBarrera,
          diagnosticar() {},
        },
        async adquirir(): Promise<ClienteProveedorReservado> {
          const cliente = ++serial;
          return {
            identificar,
            async consultarCatalogo() {
              clienteDeCatalogo = cliente;
              return { rows: [catalogo] };
            },
            async query<R extends QueryResultRow>(texto: string, parametros: readonly unknown[]): Promise<QueryResult<R>> {
              const sql = texto.trim().replace(/\s+/g, ' ').toLowerCase();
              const proposito = autorizaciones.get(cliente);
              autorizaciones.delete(cliente);
              envios.push({ cliente, proposito, sql, parametros });
              if (perdida.signal.aborted || proposito === undefined) throw new Error('Envío sin autorización del cliente efectivo.');

              const comando = sql.split(' ', 1)[0];
              let rows: Fila[];
              if (comando === 'insert' && sql.startsWith('insert into usuarios ')) {
                const [nombre, hash, rol] = parametros;
                if (typeof nombre !== 'string' || typeof hash !== 'string' || typeof rol !== 'string') {
                  throw new Error('Faltan los parámetros del alta.');
                }
                const fila = { id: 7, username: nombre, password: hash, rol };
                filas.set(fila.id, fila);
                if (opciones.errorAlta) throw opciones.errorAlta;
                rows = [fila];
              } else if (/^(select .+ from|delete from) usuarios where /.test(sql)) {
                const condiciones = [...sql.matchAll(/\b(id|username|password)\s*=\s*\$(\d+)/g)];
                if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada.');
                rows = [...filas.values()].filter(fila => {
                  const coincidencias = condiciones.map(([, campo, indice]) =>
                    fila[campo as 'id' | 'username' | 'password'] === parametros[Number(indice) - 1]);
                  return sql.includes(' or ') ? coincidencias.some(Boolean) : coincidencias.every(Boolean);
                });
                if (comando === 'delete') {
                  if (opciones.errorBaja) throw opciones.errorBaja;
                  for (const fila of rows) filas.delete(fila.id);
                }
              } else {
                throw new Error(`Operación fuera del puerto simulado: ${comando}.`);
              }
              // Las filas simuladas contienen los campos que necesita la fixture.
              return { rows: rows as unknown as R[], rowCount: rows.length, command: comando, oid: 0, fields: [] };
            },
            liberar() { liberaciones.push(cliente); },
          };
        },
      });

      const { conUsuarioExclusivo } = await import('../usuario-exclusivo');
      return {
        conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
        adquisiciones: () => serial,
        escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
        perdida: perdida.signal,
        perder: () => perdida.abort('canal'),
      };
    }

    it.each([
      ['normal', undefined],
      ['por error', new Error('Falló el callback de la fase simulada.')],
    ] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
      const reserva = await preparar();
      const { pool } = await import('../../src/db');
      const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
      const acceso = obtenerAccesoFixtureUsuario(pool);
      if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');

      const sql = 'SELECT id FROM usuarios WHERE username = $1';
      const parametros = [reserva.anterior.username];
      const operar = vi.fn(async (cliente: ConexionFixtureUsuario) => {
        const resultado = await cliente.query<{ id: number }>(sql, parametros);
        expect(resultado.rows.map(fila => fila.id)).toEqual([reserva.anterior.id]);
        if (errorOriginal) throw errorOriginal;
      });
      const fase = acceso.conConsultas('preparacion', {
        host: ruta.host, port: ruta.puerto, database: destino.base, usuario,
      }, operar);
      if (errorOriginal) await expect(fase).rejects.toBe(errorOriginal);
      else await expect(fase).resolves.toBeUndefined();

      expect(reserva.perdida.aborted).toBe(false);
      expect(reserva.adquisiciones()).toBe(1);
      expect(reserva.envios).toHaveLength(1);
      expect(reserva.envios[0].proposito).toBe('preparacion');

      const [[conservado]] = operar.mock.calls;
      const [reutilizacion] = await Promise.allSettled([conservado.query(sql, parametros)]);

      expect.soft(reutilizacion.status, 'La consulta fuera de fase debe rechazarse').toBe('rejected');
      expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fase').toBe(1);
      expect(reserva.envios, 'Despachos después de la fase').toHaveLength(1);
    });

    it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async (identidad: { id: number; username: string; password: string }) => {
        expect(identidad).toMatchObject({ id: 7, username });
        const efectiva = reserva.filas.get(identidad.id);
        expect(efectiva).toMatchObject({ id: identidad.id, username, rol: 'barista' });
        expect(await bcrypt.compare(identidad.password, efectiva?.password ?? '')).toBe(true);
      });

      await reserva.conUsuarioExclusivo('barista', caso, { uuid });

      expect(caso).toHaveBeenCalledTimes(1);
      const [alta, baja] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(2);
      expect(alta).toMatchObject({ proposito: 'preparacion', sql: expect.stringMatching(/returning\s+id/) });
      expect(baja).toMatchObject({ proposito: 'limpieza', parametros: [7, username, alta.parametros[1]] });
      expect(baja.sql).toMatch(/where id\s*=\s*\$1 and username\s*=\s*\$2 and password\s*=\s*\$3$/);
      const indiceAlta = reserva.envios.indexOf(alta);
      const indiceBaja = reserva.envios.indexOf(baja);
      const lectura = expect.stringMatching(/^select /);
      expect(reserva.envios.slice(0, indiceAlta)).toContainEqual(expect.objectContaining({
        proposito: 'preparacion', sql: lectura, parametros: [username],
      }));
      expect(reserva.envios.slice(indiceAlta + 1, indiceBaja)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: lectura, parametros: [username, alta.parametros[1]],
      }));
      expect(reserva.envios.slice(indiceBaja + 1)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: lectura, parametros: [7, username],
      }));
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      expect(reserva.retenerBarrera).not.toHaveBeenCalled();
      for (const cliente of new Set(reserva.envios.map(envio => envio.cliente))) {
        expect(reserva.liberaciones.filter(liberado => liberado === cliente)).toHaveLength(1);
      }
    });

    it.each([
      ['con acreditación ajena', { otraAcreditacion: true }],
      ['con destino efectivo incompatible', { otroDestino: true }],
      ['sin capacidad de preparación', { capacidades: ['peticion', 'limpieza'] as const }],
      ['sin capacidad de limpieza', { capacidades: ['peticion', 'preparacion'] as const }],
    ] as const)('CA-AM-3: rechaza antes de escribir %s', async (_, opciones) => {
      const reserva = await preparar(opciones);
      const caso = vi.fn(async () => {});
      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);

      expect(caso).not.toHaveBeenCalled();
      expect(reserva.escrituras()).toEqual([]);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticipante).toHaveBeenCalled();
      else if ('otroDestino' in opciones) expect(reserva.identificar).toHaveBeenCalled();
      else expect(fallo).toHaveProperty('message', expect.stringMatching(/capacidad|autorizaci[oó]n|autorizad[ao]/i));
      expect(fallo).toBeInstanceOf(Error);
    });

    it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async () => { reserva.perder(); });

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
    });

    it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
      const reserva = await preparar();
      const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
      const caso = vi.fn(async () => { reserva.filas.set(ajena.id, ajena); });

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena]);
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    });

    it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
      const reserva = await preparar({ errorAlta: new Error('Se perdió la respuesta del alta.') });
      const caso = vi.fn(async () => {});

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).not.toHaveBeenCalled();
      const [alta] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(1);
      expect(alta.proposito).toBe('preparacion');
      expect(reserva.envios.at(-1)).toBe(alta);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });

    it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
      const errorCaso = new Error('Falló el caso simulado.');
      const errorBaja = new Error('Se perdió la respuesta de la baja.');
      const reserva = await preparar({ errorBaja });

      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', async () => { throw errorCaso; }, { uuid })
        .catch(error => error);

      expect(fallo).toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors).toHaveLength(2);
        expect(fallo.errors[0]).toBe(errorCaso);
        const limpieza: unknown = fallo.errors[1];
        expect(limpieza instanceof Error && limpieza.cause !== undefined ? limpieza.cause : limpieza).toBe(errorBaja);
      }
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion', 'limpieza']);
      expect(reserva.envios.at(-1)).toBe(reserva.escrituras().at(-1));
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });
    ✓ • 391ms

## Reasoning

**Designing session-dimension tests**

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-migracion-funcional-tp4/proposal.md, openspec/changes/adopcion-reserva-migracion-funcional-tp4/tasks.md; node --version; rg -n 'dotenv' src/config.ts src/db.ts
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
    v22.23.3
    ✗ (1) • 235ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/vitest-state-setup.ts, scripts/vitest-pg-guard.ts; rg -n -A 20 'interface UsuarioSesion|interface Sesion|type UsuarioSesion' src/tipos.ts; rg -n 'crearSesion\(' tests/vitest | Select-Object -First 25
    import { afterEach, beforeEach, vi } from 'vitest';

    type PropertySnapshot = PropertyDescriptor | undefined;
    type StorageEntry = readonly [key: string, value: string];

    interface TestStateSnapshot {
      fetch: PropertySnapshot;
      consultar: PropertySnapshot;
      localStorage: Storage | undefined;
      localStorageEntries: StorageEntry[] | undefined;
    }

    let snapshot: TestStateSnapshot | undefined;

    beforeEach(() => {
      let storage: Storage | undefined;
      let storageEntries: StorageEntry[] | undefined;

      if (typeof window !== 'undefined') {
        storage = window.localStorage;
        storageEntries = [];
        for (let index = 0; index < storage.length; index += 1) {
          const key = storage.key(index);
          if (key !== null) storageEntries.push([key, storage.getItem(key) ?? '']);
        }
      }

      snapshot = {
        fetch: Object.getOwnPropertyDescriptor(globalThis, 'fetch'),
        consultar: Object.getOwnPropertyDescriptor(globalThis, 'consultar'),
        localStorage: storage,
        localStorageEntries: storageEntries,
      };
    });

    afterEach(() => {
      const errors: Error[] = [];
      const attempt = (operation: string, action: () => void): void => {
        try {
          action();
        } catch (error) {
          errors.push(
            new Error(`Falló la restauración de ${operation}.`, {
              cause: error,
            })
          );
        }
      };

      attempt('vi.restoreAllMocks', () => vi.restoreAllMocks());
      attempt('vi.resetAllMocks', () => vi.resetAllMocks());
      attempt('vi.unstubAllGlobals', () => vi.unstubAllGlobals());

      const currentSnapshot = snapshot;
      attempt('descriptor de fetch', () => {
        restoreDescriptor('fetch', currentSnapshot?.fetch);
      });
      attempt('descriptor de globalThis.consultar', () => {
        restoreDescriptor('consultar', currentSnapshot?.consultar);
      });

      if (currentSnapshot?.localStorage && currentSnapshot.localStorageEntries) {
        const storage = currentSnapshot.localStorage;
        let currentKeys: string[] = [];
        attempt('enumeración de localStorage', () => {
          currentKeys = Array.from(
            { length: storage.length },
            (_, index) => storage.key(index)
          ).filter((key): key is string => key !== null);
        });

        for (const key of currentKeys) {
          attempt(`borrado de localStorage[${key}]`, () => {
            storage.removeItem(key);
          });
        }
        for (const [key, value] of currentSnapshot.localStorageEntries) {
          attempt(`restauración de localStorage[${key}]`, () => {
            storage.setItem(key, value);
          });
        }
      }

      let fakeTimers = false;
      attempt('comprobación de timers falsos', () => {
        fakeTimers = vi.isFakeTimers();
      });
      if (fakeTimers) {
        attempt('vi.clearAllTimers', () => vi.clearAllTimers());
        attempt('vi.useRealTimers', () => vi.useRealTimers());
      }

      snapshot = undefined;
      if (errors.length > 0) {
        throw new AggregateError(errors, 'No se pudo restaurar completamente el estado del test.');
      }
    });

    function restoreDescriptor(property: 'fetch' | 'consultar', descriptor: PropertySnapshot): void {
      if (descriptor === undefined) {
        if (!Reflect.deleteProperty(globalThis, property)) {
          throw new Error(`No se pudo eliminar globalThis.${property}.`);
        }
        return;
      }
      Object.defineProperty(globalThis, property, descriptor);
    }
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
    60:export type UsuarioSesion = Pick<Usuario, 'id' | 'username' | 'rol' | 'nombre'>;
    61-
    62:export interface Sesion {
    63-  usuario: UsuarioSesion;
    64-  csrfToken: string;
    65-  creadaEn: number;
    66-  expiraEn: number | null;
    67-}
    68-
    69-/** Fila de la tabla `pedidos`. */
    70-export interface Pedido {
    71-  id: number;
    72-  mesa: string | null;
    73-  cliente: string | null;
    74-  estado: string;
    75-  total: Numerico;
    76-  creado_en: Date;
    77-}
    78-
    79-/** Fila de `pedido_items` con el nombre del producto. */
    80-export interface PedidoItem {
    81-  id: number;
    82-  pedido_id: number;
    tests/vitest\base-testing-reset-seed.vitest.test.ts:81:  for (const id of [1, 2]) crearSesion(req, res, { id, username: 'u' + id, rol: 'cliente', nombre: null });
    tests/vitest\dataloader-pedidos.vitest.test.ts:87:  const sid = crearSesion(req, res, usuario);
    ✓ • 776ms

## Reasoning

**Preparing session-delete tests**

## Assistant

La fixture ya bloquea la baja si cambia el hash y conserva juntos los errores del caso y de una baja SQL incierta. Voy a ampliar la primera regresión para comprobar que también preserva la sesión y a cubrir por separado el fallo en la limpieza del almacén.

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -4,2 +4,3 @@
     import bcrypt from 'bcryptjs';
    +import type { Request, Response } from 'express';
     import type { QueryResult, QueryResultRow } from 'pg';
    @@ -9,2 +10,3 @@
     import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    +import type { UsuarioSesion } from '../../src/tipos';

    @@ -52,2 +54,12 @@

    +function iniciarSesion(
    +  crearSesion: typeof import('../../src/middleware/sesion').crearSesion,
    +  identidad: Pick<UsuarioSesion, 'id' | 'username'>,
    +  emitirCookie = vi.fn(),
    +) {
    +  return crearSesion({ headers: {} } as Request, { cookie: emitirCookie } as Response, {
    +    ...identidad, rol: 'barista', nombre: null,
    +  });
    +}
    +
     async function preparar(opciones: {
    @@ -59,2 +71,3 @@
     } = {}) {
    +  const { crearSesion, sesiones } = await import('../../src/middleware/sesion');
       const contexto: ContextoOperaciones = {
    @@ -67,2 +80,3 @@
       const envios: Envio[] = [];
    +  const sesionesAlEnviarBaja = new Map<unknown, ReadonlyMap<string, unknown>>();
       const perdida = new AbortController();
    @@ -79,2 +93,3 @@
       let serial = 0;
    +  let siguienteIdUsuario = 7;

    @@ -123,3 +138,3 @@
                 }
    -            const fila = { id: 7, username: nombre, password: hash, rol };
    +            const fila = { id: siguienteIdUsuario++, username: nombre, password: hash, rol };
                 filas.set(fila.id, fila);
    @@ -136,2 +151,3 @@
                 if (comando === 'delete') {
    +              sesionesAlEnviarBaja.set(parametros[0], new Map(sesiones));
                   if (opciones.errorBaja) throw opciones.errorBaja;
    @@ -153,2 +169,3 @@
         conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
    +    sesiones, sesionesAlEnviarBaja, abrirSesion: iniciarSesion.bind(undefined, crearSesion),
         adquisiciones: () => serial,
    @@ -263,6 +280,11 @@

    -it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
    +it('CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera', async () => {
       const reserva = await preparar();
       const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
    -  const caso = vi.fn(async () => { reserva.filas.set(ajena.id, ajena); });
    +  const caso = vi.fn(async (identidad: Pick<UsuarioSesion, 'id' | 'username'>) => {
    +    const sid = reserva.abrirSesion(identidad);
    +    const sesion = reserva.sesiones.get(sid);
    +    reserva.filas.set(ajena.id, ajena);
    +    return { sid, sesion };
    +  });

    @@ -271,2 +293,5 @@
       expect(caso).toHaveBeenCalledTimes(1);
    +  const { sid, sesion } = await caso.mock.results[0].value;
    +  expect(sesion).toBeDefined();
    +  expect(reserva.sesiones.get(sid)).toBe(sesion);
       expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -10,3 +10,3 @@
     import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    -import type { UsuarioSesion } from '../../src/tipos';
    +import type { Sesion, UsuarioSesion } from '../../src/tipos';

    @@ -53,2 +53,3 @@
     type Envio = { cliente: number; proposito?: PropositoOperacion; sql: string; parametros: readonly unknown[] };
    +type IdentidadSesion = Pick<UsuarioSesion, 'id' | 'username'>;

    @@ -56,4 +57,4 @@
       crearSesion: typeof import('../../src/middleware/sesion').crearSesion,
    -  identidad: Pick<UsuarioSesion, 'id' | 'username'>,
    -  emitirCookie = vi.fn(),
    +  identidad: IdentidadSesion,
    +  emitirCookie: Response['cookie'] = vi.fn(),
     ) {
    @@ -80,3 +81,3 @@
       const envios: Envio[] = [];
    -  const sesionesAlEnviarBaja = new Map<unknown, ReadonlyMap<string, unknown>>();
    +  const sesionesAlEnviarBaja: { id: unknown; sesiones: ReadonlyMap<string, Sesion> }[] = [];
       const perdida = new AbortController();
    @@ -151,3 +152,3 @@
                 if (comando === 'delete') {
    -              sesionesAlEnviarBaja.set(parametros[0], new Map(sesiones));
    +              sesionesAlEnviarBaja.push({ id: parametros[0], sesiones: new Map(sesiones) });
                   if (opciones.errorBaja) throw opciones.errorBaja;
    @@ -283,3 +284,3 @@
       const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
    -  const caso = vi.fn(async (identidad: Pick<UsuarioSesion, 'id' | 'username'>) => {
    +  const caso = vi.fn(async (identidad: IdentidadSesion) => {
         const sid = reserva.abrirSesion(identidad);
    @@ -316,2 +317,108 @@

    +it('CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos', async () => {
    +  const reserva = await preparar();
    +  reserva.abrirSesion(reserva.anterior);
    +  const anteriores = new Map(reserva.sesiones);
    +  const interior = vi.fn(async (identidad: IdentidadSesion) => {
    +    reserva.abrirSesion(identidad);
    +    reserva.abrirSesion(identidad);
    +  });
    +  const exterior = vi.fn(async (identidad: IdentidadSesion) => {
    +    reserva.abrirSesion(identidad);
    +    reserva.abrirSesion(identidad);
    +    const antesDelInterior = new Map(reserva.sesiones);
    +
    +    await reserva.conUsuarioExclusivo('barista', interior);
    +
    +    expect.soft(reserva.sesionesAlEnviarBaja[0], 'Al enviar el DELETE del caso interior').toEqual({
    +      id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
    +    });
    +    expect.soft(reserva.sesiones, 'Después del caso interior').toEqual(antesDelInterior);
    +  });
    +
    +  await reserva.conUsuarioExclusivo('barista', exterior, { uuid });
    +
    +  expect.soft(reserva.sesionesAlEnviarBaja[1], 'Al enviar el DELETE del caso exterior').toEqual({
    +    id: exterior.mock.calls[0][0].id, sesiones: anteriores,
    +  });
    +  expect.soft(reserva.sesiones, 'Después de ambos casos').toEqual(anteriores);
    +  expect(reserva.sesionesAlEnviarBaja).toHaveLength(2);
    +  expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
    +  expect(reserva.retenerBarrera).not.toHaveBeenCalled();
    +});
    +
    +it('CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie', async () => {
    +  const reserva = await preparar();
    +  const errorOriginal = new Error('Se perdió la respuesta del login simulado.');
    +  const emitirCookie = vi.fn(() => {
    +    throw errorOriginal;
    +  });
    +  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    +    reserva.abrirSesion(identidad);
    +    reserva.abrirSesion(identidad, emitirCookie);
    +  });
    +
    +  await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toBe(errorOriginal);
    +
    +  expect(emitirCookie).toHaveBeenCalledTimes(1);
    +  expect.soft(reserva.sesionesAlEnviarBaja, 'Sesiones al enviar el DELETE').toEqual([
    +    { id: caso.mock.calls[0][0].id, sesiones: new Map() },
    +  ]);
    +  expect.soft(reserva.sesiones.size, 'Sesiones después de propagar el error').toBe(0);
    +  expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
    +  expect(reserva.retenerBarrera).not.toHaveBeenCalled();
    +});
    +
    +it.each([
    +  ['ID propio y username ajeno', (propia: IdentidadSesion, ajena: IdentidadSesion) =>
    +    ({ id: propia.id, username: ajena.username })],
    +  ['username propio e ID ajeno', (propia: IdentidadSesion, ajena: IdentidadSesion) =>
    +    ({ id: ajena.id, username: propia.username })],
    +] as const)('CA-AM-4: conserva la barrera ante una sesión con %s', async (_, contradecir) => {
    +  const reserva = await preparar();
    +  const abrirSesion = vi.fn(reserva.abrirSesion);
    +  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    +    abrirSesion(contradecir(identidad, reserva.anterior));
    +  });
    +
    +  await expect.soft(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toBeInstanceOf(Error);
    +
    +  const [identidad] = caso.mock.calls[0];
    +  expect.soft(reserva.sesiones.get(abrirSesion.mock.results[0].value)?.usuario).toMatchObject(
    +    contradecir(identidad, reserva.anterior),
    +  );
    +  expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqual([]);
    +  expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject(identidad);
    +  expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    +});
    +
    +it('CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza', async () => {
    +  const reserva = await preparar();
    +  const errorOriginal = new Error('Falló el caso simulado.');
    +  const abrirSesion = vi.fn(reserva.abrirSesion);
    +  const borrar = reserva.sesiones.delete.bind(reserva.sesiones);
    +  const caso = vi.fn(async (identidad: IdentidadSesion) => {
    +    const sid = abrirSesion(identidad);
    +    // Simula una retirada que informa éxito pero deja la sesión en el Map real.
    +    vi.spyOn(reserva.sesiones, 'delete').mockImplementation(clave => clave === sid || borrar(clave));
    +    throw errorOriginal;
    +  });
    +
    +  const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);
    +
    +  expect.soft(fallo, 'Errores del caso y de limpieza').toBeInstanceOf(AggregateError);
    +  if (fallo instanceof AggregateError) {
    +    expect(fallo.errors).toEqual([errorOriginal, expect.any(Error)]);
    +    expect(fallo.errors[0]).toBe(errorOriginal);
    +    expect(fallo.errors[1]).not.toBe(errorOriginal);
    +  }
    +  const [identidad] = caso.mock.calls[0];
    +  const sid = abrirSesion.mock.results[0].value;
    +  expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión propia').toHaveBeenCalledWith(sid);
    +  expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject(identidad);
    +  expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una sesión residual').toEqual([]);
    +  expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject(identidad);
    +  expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
    +});
    +
     it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -57,3 +57,3 @@
       crearSesion: typeof import('../../src/middleware/sesion').crearSesion,
    -  identidad: IdentidadSesion,
    +  { id, username }: IdentidadSesion,
       emitirCookie: Response['cookie'] = vi.fn(),
    @@ -61,3 +61,3 @@
       return crearSesion({ headers: {} } as Request, { cookie: emitirCookie } as Response, {
    -    ...identidad, rol: 'barista', nombre: null,
    +    id, username, rol: 'barista', nombre: null,
       });
    @@ -353,2 +353,3 @@
       const emitirCookie = vi.fn(() => {
    +    expect(reserva.sesiones.size).toBe(2);
         throw errorOriginal;
    @@ -390,3 +391,5 @@
       expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqual([]);
    -  expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject(identidad);
    +  expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject({
    +    id: identidad.id, username: identidad.username,
    +  });
       expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    @@ -414,8 +417,8 @@
       }
    -  const [identidad] = caso.mock.calls[0];
    +  const [{ id, username }] = caso.mock.calls[0];
       const sid = abrirSesion.mock.results[0].value;
       expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión propia').toHaveBeenCalledWith(sid);
    -  expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject(identidad);
    +  expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, username });
       expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una sesión residual').toEqual([]);
    -  expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject(identidad);
    +  expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toMatchObject({ id, username });
       expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');

## Activity

    $ git diff --check; git diff --stat; git branch --show-current
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
     .../usuario-exclusivo-reserva.vitest.test.ts       | 141 ++++++++++++++++++++-
     1 file changed, 138 insertions(+), 3 deletions(-)
    feat/infra-reserva-compartida-impl
    ✓ • 225ms

## Activity

    $ @'
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$|NODE_ENV$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, testNamePattern: 'CA-AM-4|conserva el error del caso y el de una baja incierta',
          pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts (16 tests | 5 failed | 9 skipped) 2532ms
       × CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos 566ms
       × CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie 308ms
       × CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno 293ms
       × CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno 294ms
       × CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza 265ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 5 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Al enviar el DELETE del caso interior: expected { id: 8, sesiones: Map{ …(5) } } to deeply equal { id: 8, sesiones: Map{ …(3) } }

    - Expected
    + Received

    @@ -32,7 +32,29 @@
              "nombre": null,
              "rol": "barista",
              "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
            },
          },
    +     "e659cc90d0c641d10933cdaa685c5922b046160e5975010474921eb9c062d20a" => {
    +       "creadaEn": 1798002455302,
    +       "csrfToken": "ac32be56b799f528519ca64c49555b6c7873a3baeeffaca65d8f88c8129e8f38",
    +       "expiraEn": 1798004255302,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_3fe84f92e22816490aad8e981fa8",
    +       },
    +     },
    +     "d149a6b84c2c0120ab57a0dda16f6b23f1777e24f6671b63906e25660adade06" => {
    +       "creadaEn": 1798002455302,
    +       "csrfToken": "838b9ba2ede3829ddb81ce3d7b0906df0433a9c581f33e374a5a3c54e17c958a",
    +       "expiraEn": 1798004255302,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_3fe84f92e22816490aad8e981fa8",
    +       },
    +     },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:333:91
        331|     await reserva.conUsuarioExclusivo('barista', interior);
        332|
        333|     expect.soft(reserva.sesionesAlEnviarBaja[0], 'Al enviar el DELETE …
           |                                                                                           ^
        334|       id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
        335|     });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Después del caso interior: expected Map{ …(5) } to deeply equal Map{ …(3) }

    - Expected
    + Received

    @@ -30,6 +30,28 @@
            "nombre": null,
            "rol": "barista",
            "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
          },
        },
    +   "d149a6b84c2c0120ab57a0dda16f6b23f1777e24f6671b63906e25660adade06" => {
    +     "creadaEn": 1798002455302,
    +     "csrfToken": "838b9ba2ede3829ddb81ce3d7b0906df0433a9c581f33e374a5a3c54e17c958a",
    +     "expiraEn": 1798004255302,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_3fe84f92e22816490aad8e981fa8",
    +     },
    +   },
    +   "e659cc90d0c641d10933cdaa685c5922b046160e5975010474921eb9c062d20a" => {
    +     "creadaEn": 1798002455302,
    +     "csrfToken": "ac32be56b799f528519ca64c49555b6c7873a3baeeffaca65d8f88c8129e8f38",
    +     "expiraEn": 1798004255302,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_3fe84f92e22816490aad8e981fa8",
    +     },
    +   },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:336:64
        334|       id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
        335|     });
        336|     expect.soft(reserva.sesiones, 'Después del caso interior').toEqual…
           |                                                                ^
        337|   });
        338|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Al enviar el DELETE del caso exterior: expected { id: 7, sesiones: Map{ …(5) } } to deeply equal { id: 7, sesiones: Map{ …(1) } }

    - Expected
    + Received

    @@ -10,7 +10,51 @@
              "nombre": null,
              "rol": "barista",
              "username": "usuario-anterior",
            },
          },
    +     "5a273140729dec990b405bad864a339d81f83c18c7ca2c5351013666932aa796" => {
    +       "creadaEn": 1798002455037,
    +       "csrfToken": "f2ec2bdd9c9ad48d075b8753c362163941037cd2446eb8b2aad8f564163202c8",
    +       "expiraEn": 1798004255037,
    +       "usuario": {
    +         "id": 7,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +       },
    +     },
    +     "0daac29eee83ef3d667b0551946e12262c5adf9c283aa41f34b156a34969fa52" => {
    +       "creadaEn": 1798002455037,
    +       "csrfToken": "6a0ccf8facadc94c8ca61090c233750f55c79cf08db615dca8f657b248123694",
    +       "expiraEn": 1798004255037,
    +       "usuario": {
    +         "id": 7,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +       },
    +     },
    +     "e659cc90d0c641d10933cdaa685c5922b046160e5975010474921eb9c062d20a" => {
    +       "creadaEn": 1798002455302,
    +       "csrfToken": "ac32be56b799f528519ca64c49555b6c7873a3baeeffaca65d8f88c8129e8f38",
    +       "expiraEn": 1798004255302,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_3fe84f92e22816490aad8e981fa8",
    +       },
    +     },
    +     "d149a6b84c2c0120ab57a0dda16f6b23f1777e24f6671b63906e25660adade06" => {
    +       "creadaEn": 1798002455302,
    +       "csrfToken": "838b9ba2ede3829ddb81ce3d7b0906df0433a9c581f33e374a5a3c54e17c958a",
    +       "expiraEn": 1798004255302,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_3fe84f92e22816490aad8e981fa8",
    +       },
    +     },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:341:89
        339|   await reserva.conUsuarioExclusivo('barista', exterior, { uuid });
        340|
        341|   expect.soft(reserva.sesionesAlEnviarBaja[1], 'Al enviar el DELETE de…
           |                                                                                         ^
        342|     id: exterior.mock.calls[0][0].id, sesiones: anteriores,
        343|   });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Después de ambos casos: expected Map{ …(5) } to deeply equal Map{ …(1) }

    - Expected
    + Received

      Map {
    +   "0daac29eee83ef3d667b0551946e12262c5adf9c283aa41f34b156a34969fa52" => {
    +     "creadaEn": 1798002455037,
    +     "csrfToken": "6a0ccf8facadc94c8ca61090c233750f55c79cf08db615dca8f657b248123694",
    +     "expiraEn": 1798004255037,
    +     "usuario": {
    +       "id": 7,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +     },
    +   },
        "578fc7ee68b1769d58f1f8f228c89eee7f102c35cbc0de005f9ece432f32f127" => {
          "creadaEn": 1798002454774,
          "csrfToken": "976b30aa2b6ff5dce995a7f013752ea07088ba037b41e0b8c11f8eefcd8154ff",
          "expiraEn": 1798004254774,
          "usuario": {
            "id": 3,
            "nombre": null,
            "rol": "barista",
            "username": "usuario-anterior",
    +     },
    +   },
    +   "5a273140729dec990b405bad864a339d81f83c18c7ca2c5351013666932aa796" => {
    +     "creadaEn": 1798002455037,
    +     "csrfToken": "f2ec2bdd9c9ad48d075b8753c362163941037cd2446eb8b2aad8f564163202c8",
    +     "expiraEn": 1798004255037,
    +     "usuario": {
    +       "id": 7,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +     },
    +   },
    +   "d149a6b84c2c0120ab57a0dda16f6b23f1777e24f6671b63906e25660adade06" => {
    +     "creadaEn": 1798002455302,
    +     "csrfToken": "838b9ba2ede3829ddb81ce3d7b0906df0433a9c581f33e374a5a3c54e17c958a",
    +     "expiraEn": 1798004255302,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_3fe84f92e22816490aad8e981fa8",
    +     },
    +   },
    +   "e659cc90d0c641d10933cdaa685c5922b046160e5975010474921eb9c062d20a" => {
    +     "creadaEn": 1798002455302,
    +     "csrfToken": "ac32be56b799f528519ca64c49555b6c7873a3baeeffaca65d8f88c8129e8f38",
    +     "expiraEn": 1798004255302,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_3fe84f92e22816490aad8e981fa8",
          },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:344:59
        342|     id: exterior.mock.calls[0][0].id, sesiones: anteriores,
        343|   });
        344|   expect.soft(reserva.sesiones, 'Después de ambos casos').toEqual(ante…
           |                                                           ^
        345|   expect(reserva.sesionesAlEnviarBaja).toHaveLength(2);
        346|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie
    AssertionError: Sesiones al enviar el DELETE: expected [ { id: 7, sesiones: Map{ …(2) } } ] to deeply equal [ { id: 7, sesiones: Map{} } ]

    - Expected
    + Received

      [
        {
          "id": 7,
    -     "sesiones": Map {},
    +     "sesiones": Map {
    +       "bf9e12c40b898ea682b3e812c4c1d6d141a2442348275159c576cd6b86945b11" => {
    +         "creadaEn": 1798002455641,
    +         "csrfToken": "be13a1b08e26f777a46014338c98381f8a7fd48d0b6ada4abbaad24a4dddafbc",
    +         "expiraEn": 1798004255641,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +       "6e73fe2d957ed9cd34a27622136a9c023a55e0314462dedac58af249168ac8ff" => {
    +         "creadaEn": 1798002455641,
    +         "csrfToken": "7eb834e7da26a1e8356b74476b1a790724630d2b745287631a4194171d25d641",
    +         "expiraEn": 1798004255641,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +     },
        },
      ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:365:77
        363|
        364|   expect(emitirCookie).toHaveBeenCalledTimes(1);
        365|   expect.soft(reserva.sesionesAlEnviarBaja, 'Sesiones al enviar el DEL…
           |                                                                             ^
        366|     { id: caso.mock.calls[0][0].id, sesiones: new Map() },
        367|   ]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie
    AssertionError: Sesiones después de propagar el error: expected 2 to be +0 // Object.is equality

    - Expected
    + Received

    - 0
    + 2

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:368:79
        366|     { id: caso.mock.calls[0][0].id, sesiones: new Map() },
        367|   ]);
        368|   expect.soft(reserva.sesiones.size, 'Sesiones después de propagar el …
           |                                                                               ^
        369|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
        370|   expect(reserva.retenerBarrera).not.toHaveBeenCalled();

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: promise resolved "undefined" instead of rejecting

    - Expected:
    Error {
      "message": "rejected promise",
    }

    + Received:
    undefined

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:385:75
        383|   });
        384|
        385|   await expect.soft(reserva.conUsuarioExclusivo('barista', caso, { uui…
           |                                                                           ^
        386|
        387|   const [identidad] = caso.mock.calls[0];

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
    AssertionError: Envíos de DELETE: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   {
    +     "id": 7,
    +     "sesiones": Map {
    +       "ebdf7dc02a49a78f6b708e90e65eb3bc61eeaab8583e128397a4fb1303e46b03" => {
    +         "creadaEn": 1798002455935,
    +         "csrfToken": "3ed3036fa7e35431810421145ba89447e852b67bee4c6e116ec137f1c032ea01",
    +         "expiraEn": 1798004255935,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "usuario-anterior",
    +         },
    +       },
    +     },
    +   },
    + ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:391:65
        389|     contradecir(identidad, reserva.anterior),
        390|   );
        391|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqua…
           |                                                                 ^
        392|   expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclu…
        393|     id: identidad.id, username: identidad.username,

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }

    - Expected:
    {
      "id": 7,
      "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    }

    + Received:
    undefined

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:392:78
        390|   );
        391|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqua…
        392|   expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclu…
           |                                                                              ^
        393|     id: identidad.id, username: identidad.username,
        394|   });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: expected "vi.fn()" to be called with arguments: [ 'propiedad-dudosa' ]

    Number of calls: 0

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:395:34
        393|     id: identidad.id, username: identidad.username,
        394|   });
        395|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudos…
           |                                  ^
        396| });
        397|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: Envíos de DELETE: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   {
    +     "id": 7,
    +     "sesiones": Map {
    +       "39c25a5ee9f13e4dff30236a2c804a502b3d28092065fa2711bf8731cb221d31" => {
    +         "creadaEn": 1798002456230,
    +         "csrfToken": "c255c7cf0414554b8a2f7563bcf80b3784c41cd3260644d1d49e2378895d5f70",
    +         "expiraEn": 1798004256230,
    +         "usuario": {
    +           "id": 3,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +     },
    +   },
    + ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:391:65
        389|     contradecir(identidad, reserva.anterior),
        390|   );
        391|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqua…
           |                                                                 ^
        392|   expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclu…
        393|     id: identidad.id, username: identidad.username,

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Errores del caso y de limpieza: expected Error: Falló el caso simulado. to be an instance of AggregateError
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:412:56
        410|   const fallo: unknown = await reserva.conUsuarioExclusivo('barista', …
        411|
        412|   expect.soft(fallo, 'Errores del caso y de limpieza').toBeInstanceOf(…
           |                                                        ^
        413|   if (fallo instanceof AggregateError) {
        414|     expect(fallo.errors).toEqual([errorOriginal, expect.any(Error)]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[12/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Intento de retirar la sesión propia: expected "delete" to be called with arguments: [ Array(1) ]

    Number of calls: 0

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:420:79
        418|   const [{ id, username }] = caso.mock.calls[0];
        419|   const sid = abrirSesion.mock.results[0].value;
        420|   expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión p…
           |                                                                               ^
        421|   expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, …
        422|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[13/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Envíos de DELETE con una sesión residual: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   {
    +     "id": 7,
    +     "sesiones": Map {
    +       "deb62b1d4873a5ebfb7dc45b73ae7fa01dd801cb4a9165de4af8b475875126a9" => {
    +         "creadaEn": 1798002456495,
    +         "csrfToken": "65be0822a1c8d5a75ec155f0fa466687a86c1c011bf4b1ec88fa1a410a0713da",
    +         "expiraEn": 1798004256495,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +     },
    +   },
    + ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:422:89
        420|   expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión p…
        421|   expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, …
        422|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …
           |                                                                                         ^
        423|   expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toM…
        424|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendie…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[14/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }

    - Expected:
    {
      "id": 7,
      "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    }

    + Received:
    undefined

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:423:68
        421|   expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, …
        422|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …
        423|   expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toM…
           |                                                                    ^
        424|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendie…
        425| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: expected "vi.fn()" to be called with arguments: [ 'limpieza-pendiente' ]

    Number of calls: 0

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:424:34
        422|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …
        423|   expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toM…
        424|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendie…
           |                                  ^
        425| });
        426|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[16/19]⎯


     Test Files  1 failed (1)
          Tests  5 failed | 2 passed | 9 skipped (16)
       Start at  02:07:33
       Duration  2.87s (tests 94%, transform 4%, import 1%, setup 1%)

    ✗ (1) • 3.88s

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts(292,55): error TS2345: Argument of type 'Mock<(identidad: IdentidadSesion) => Promise<{ sid: string; sesion: Sesion | undefined; }>>' is not assignable to parameter of type '(usuario: Readonly<Identidad & { password: string; }>) => Promise<void>'.
      Type 'Promise<{ sid: string; sesion: Sesion | undefined; }>' is not assignable to type 'Promise<void>'.
        Type '{ sid: string; sesion: Sesion | undefined; }' is not assignable to type 'void'.
    ✗ (1) • 6.28s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -284,7 +284,6 @@
       const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
    +  const abrirSesion = vi.fn(reserva.abrirSesion);
       const caso = vi.fn(async (identidad: IdentidadSesion) => {
    -    const sid = reserva.abrirSesion(identidad);
    -    const sesion = reserva.sesiones.get(sid);
    +    abrirSesion(identidad);
         reserva.filas.set(ajena.id, ajena);
    -    return { sid, sesion };
       });
    @@ -294,5 +293,4 @@
       expect(caso).toHaveBeenCalledTimes(1);
    -  const { sid, sesion } = await caso.mock.results[0].value;
    -  expect(sesion).toBeDefined();
    -  expect(reserva.sesiones.get(sid)).toBe(sesion);
    +  const sid = abrirSesion.mock.results[0].value;
    +  expect(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id: ajena.id, username });
       expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -152,3 +152,3 @@
                 if (comando === 'delete') {
    -              sesionesAlEnviarBaja.push({ id: parametros[0], sesiones: new Map(sesiones) });
    +              sesionesAlEnviarBaja.push({ id: parametros[0], sesiones: structuredClone(sesiones) });
                   if (opciones.errorBaja) throw opciones.errorBaja;
    @@ -318,3 +318,3 @@
       reserva.abrirSesion(reserva.anterior);
    -  const anteriores = new Map(reserva.sesiones);
    +  const anteriores = structuredClone(reserva.sesiones);
       const interior = vi.fn(async (identidad: IdentidadSesion) => {
    @@ -326,3 +326,3 @@
         reserva.abrirSesion(identidad);
    -    const antesDelInterior = new Map(reserva.sesiones);
    +    const antesDelInterior = structuredClone(reserva.sesiones);


## Activity

    $ git diff --check; exit $LASTEXITCODE
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    ✓ • 121ms

## Activity

    $ Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$|NODE_ENV$)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
        @'
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, reporters: ['verbose'],
          testNamePattern: 'CA-AM-4|conserva el error del caso y el de una baja incierta',
          pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con acreditación ajena
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con destino efectivo incompatible
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir sin capacidad de preparación
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir sin capacidad de limpieza
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera 516ms
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico
     × tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos 581ms
       → Al enviar el DELETE del caso interior: expected { id: 8, sesiones: Map{ …(5) } } to deeply equal { id: 8, sesiones: Map{ …(3) } }
       → Después del caso interior: expected Map{ …(5) } to deeply equal Map{ …(3) }
       → Al enviar el DELETE del caso exterior: expected { id: 7, sesiones: Map{ …(5) } } to deeply equal { id: 7, sesiones: Map{ …(1) } }
       → Después de ambos casos: expected Map{ …(5) } to deeply equal Map{ …(1) }
     × tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie 337ms
       → Sesiones al enviar el DELETE: expected [ { id: 7, sesiones: Map{ …(2) } } ] to deeply equal [ { id: 7, sesiones: Map{} } ]
       → Sesiones después de propagar el error: expected 2 to be +0 // Object.is equality
     × tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno 360ms
       → promise resolved "undefined" instead of rejecting
       → Envíos de DELETE: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []
       → Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }
       → expected "vi.fn()" to be called with arguments: [ 'propiedad-dudosa' ]

    Number of calls: 0

     × tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno 293ms
       → promise resolved "undefined" instead of rejecting
       → Envíos de DELETE: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []
       → Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }
       → expected "vi.fn()" to be called with arguments: [ 'propiedad-dudosa' ]

    Number of calls: 0

     × tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza 272ms
       → Errores del caso y de limpieza: expected Error: Falló el caso simulado. to be an instance of AggregateError
       → Intento de retirar la sesión propia: expected "delete" to be called with arguments: [ Array(1) ]

    Number of calls: 0

       → Envíos de DELETE con una sesión residual: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []
       → Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }
       → expected "vi.fn()" to be called with arguments: [ 'limpieza-pendiente' ]

    Number of calls: 0

     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva el error del caso y el de una baja incierta 263ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 5 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Al enviar el DELETE del caso interior: expected { id: 8, sesiones: Map{ …(5) } } to deeply equal { id: 8, sesiones: Map{ …(3) } }

    - Expected
    + Received

    @@ -32,7 +32,29 @@
              "nombre": null,
              "rol": "barista",
              "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
            },
          },
    +     "82688dea0a0a44d6f144dcdac973eeee66e3303d77bad97553c208c063142f4d" => {
    +       "creadaEn": 1798002489193,
    +       "csrfToken": "5ab865ae7b0fc56dc6723464c73789aa814d0faec220f04c9a86dbba34de1c22",
    +       "expiraEn": 1798004289193,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_74c7fe2d36baf005074c5318f287",
    +       },
    +     },
    +     "37b0ce205d36d88eb9f759bab986c198e90c6ad2898c0fbe7ea9d500598950e4" => {
    +       "creadaEn": 1798002489193,
    +       "csrfToken": "ec8bdf3531698f682d3341dd1fa02c3a8649dcd5f6a825216882dbba30b0c636",
    +       "expiraEn": 1798004289193,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_74c7fe2d36baf005074c5318f287",
    +       },
    +     },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:331:91
        329|     await reserva.conUsuarioExclusivo('barista', interior);
        330|
        331|     expect.soft(reserva.sesionesAlEnviarBaja[0], 'Al enviar el DELETE …
           |                                                                                           ^
        332|       id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
        333|     });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Después del caso interior: expected Map{ …(5) } to deeply equal Map{ …(3) }

    - Expected
    + Received

    @@ -8,10 +8,21 @@
            "nombre": null,
            "rol": "barista",
            "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
          },
        },
    +   "37b0ce205d36d88eb9f759bab986c198e90c6ad2898c0fbe7ea9d500598950e4" => {
    +     "creadaEn": 1798002489193,
    +     "csrfToken": "ec8bdf3531698f682d3341dd1fa02c3a8649dcd5f6a825216882dbba30b0c636",
    +     "expiraEn": 1798004289193,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_74c7fe2d36baf005074c5318f287",
    +     },
    +   },
        "4387c79aec5b7557948e6f2248e3a6b5f26f3059e39cdcd56c169d5cc03b6d95" => {
          "creadaEn": 1798002488640,
          "csrfToken": "e30f9db26ed54a138a69a518c9221b725be576d52180270729575140666f5026",
          "expiraEn": 1798004288640,
          "usuario": {
    @@ -28,8 +39,19 @@
          "usuario": {
            "id": 7,
            "nombre": null,
            "rol": "barista",
            "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +     },
    +   },
    +   "82688dea0a0a44d6f144dcdac973eeee66e3303d77bad97553c208c063142f4d" => {
    +     "creadaEn": 1798002489193,
    +     "csrfToken": "5ab865ae7b0fc56dc6723464c73789aa814d0faec220f04c9a86dbba34de1c22",
    +     "expiraEn": 1798004289193,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_74c7fe2d36baf005074c5318f287",
          },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:334:64
        332|       id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
        333|     });
        334|     expect.soft(reserva.sesiones, 'Después del caso interior').toEqual…
           |                                                                ^
        335|   });
        336|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Al enviar el DELETE del caso exterior: expected { id: 7, sesiones: Map{ …(5) } } to deeply equal { id: 7, sesiones: Map{ …(1) } }

    - Expected
    + Received

    @@ -10,7 +10,51 @@
              "nombre": null,
              "rol": "barista",
              "username": "usuario-anterior",
            },
          },
    +     "6dc015601a5415df37f5593f58b107a1f98dab0e70c19ba79740c2c6bd2c11a0" => {
    +       "creadaEn": 1798002488928,
    +       "csrfToken": "6a9feb17a3c80f5b3d9770bb41f93f38c77d3fc02240cf059c2694504540e6a1",
    +       "expiraEn": 1798004288928,
    +       "usuario": {
    +         "id": 7,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +       },
    +     },
    +     "017ef218c4fa7428a30ca79d07f760900a3f44e33c6f80b747c3b5728c2a1b24" => {
    +       "creadaEn": 1798002488928,
    +       "csrfToken": "1132e21abf9c55f29bdb7383efa4d1fc9d22eef9f4779134b787dca4aa7ec53e",
    +       "expiraEn": 1798004288928,
    +       "usuario": {
    +         "id": 7,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +       },
    +     },
    +     "82688dea0a0a44d6f144dcdac973eeee66e3303d77bad97553c208c063142f4d" => {
    +       "creadaEn": 1798002489193,
    +       "csrfToken": "5ab865ae7b0fc56dc6723464c73789aa814d0faec220f04c9a86dbba34de1c22",
    +       "expiraEn": 1798004289193,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_74c7fe2d36baf005074c5318f287",
    +       },
    +     },
    +     "37b0ce205d36d88eb9f759bab986c198e90c6ad2898c0fbe7ea9d500598950e4" => {
    +       "creadaEn": 1798002489193,
    +       "csrfToken": "ec8bdf3531698f682d3341dd1fa02c3a8649dcd5f6a825216882dbba30b0c636",
    +       "expiraEn": 1798004289193,
    +       "usuario": {
    +         "id": 8,
    +         "nombre": null,
    +         "rol": "barista",
    +         "username": "fx_74c7fe2d36baf005074c5318f287",
    +       },
    +     },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:339:89
        337|   await reserva.conUsuarioExclusivo('barista', exterior, { uuid });
        338|
        339|   expect.soft(reserva.sesionesAlEnviarBaja[1], 'Al enviar el DELETE de…
           |                                                                                         ^
        340|     id: exterior.mock.calls[0][0].id, sesiones: anteriores,
        341|   });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos
    AssertionError: Después de ambos casos: expected Map{ …(5) } to deeply equal Map{ …(1) }

    - Expected
    + Received

      Map {
    +   "017ef218c4fa7428a30ca79d07f760900a3f44e33c6f80b747c3b5728c2a1b24" => {
    +     "creadaEn": 1798002488928,
    +     "csrfToken": "1132e21abf9c55f29bdb7383efa4d1fc9d22eef9f4779134b787dca4aa7ec53e",
    +     "expiraEn": 1798004288928,
    +     "usuario": {
    +       "id": 7,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +     },
    +   },
    +   "37b0ce205d36d88eb9f759bab986c198e90c6ad2898c0fbe7ea9d500598950e4" => {
    +     "creadaEn": 1798002489193,
    +     "csrfToken": "ec8bdf3531698f682d3341dd1fa02c3a8649dcd5f6a825216882dbba30b0c636",
    +     "expiraEn": 1798004289193,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_74c7fe2d36baf005074c5318f287",
    +     },
    +   },
        "4387c79aec5b7557948e6f2248e3a6b5f26f3059e39cdcd56c169d5cc03b6d95" => {
          "creadaEn": 1798002488640,
          "csrfToken": "e30f9db26ed54a138a69a518c9221b725be576d52180270729575140666f5026",
          "expiraEn": 1798004288640,
          "usuario": {
            "id": 3,
            "nombre": null,
            "rol": "barista",
            "username": "usuario-anterior",
    +     },
    +   },
    +   "6dc015601a5415df37f5593f58b107a1f98dab0e70c19ba79740c2c6bd2c11a0" => {
    +     "creadaEn": 1798002488928,
    +     "csrfToken": "6a9feb17a3c80f5b3d9770bb41f93f38c77d3fc02240cf059c2694504540e6a1",
    +     "expiraEn": 1798004288928,
    +     "usuario": {
    +       "id": 7,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +     },
    +   },
    +   "82688dea0a0a44d6f144dcdac973eeee66e3303d77bad97553c208c063142f4d" => {
    +     "creadaEn": 1798002489193,
    +     "csrfToken": "5ab865ae7b0fc56dc6723464c73789aa814d0faec220f04c9a86dbba34de1c22",
    +     "expiraEn": 1798004289193,
    +     "usuario": {
    +       "id": 8,
    +       "nombre": null,
    +       "rol": "barista",
    +       "username": "fx_74c7fe2d36baf005074c5318f287",
          },
        },
      }

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:342:59
        340|     id: exterior.mock.calls[0][0].id, sesiones: anteriores,
        341|   });
        342|   expect.soft(reserva.sesiones, 'Después de ambos casos').toEqual(ante…
           |                                                           ^
        343|   expect(reserva.sesionesAlEnviarBaja).toHaveLength(2);
        344|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie
    AssertionError: Sesiones al enviar el DELETE: expected [ { id: 7, sesiones: Map{ …(2) } } ] to deeply equal [ { id: 7, sesiones: Map{} } ]

    - Expected
    + Received

      [
        {
          "id": 7,
    -     "sesiones": Map {},
    +     "sesiones": Map {
    +       "2e282accba29cac1ee40c0d13a4d1e53f72ca826c54fd7e083e97a581768a70a" => {
    +         "creadaEn": 1798002489551,
    +         "csrfToken": "3a75eb2b4878a60c0aeaf0cef488a629e06df7ffb9a21d7853342c5611e8e82b",
    +         "expiraEn": 1798004289551,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +       "7f69921475a22b0402bceadb9d66b47d34cd12c50713c940f4763e388f213027" => {
    +         "creadaEn": 1798002489551,
    +         "csrfToken": "67c150acee2755b4793f24020ed58de93b73925ae7beeb8f46eacb48d55c9ead",
    +         "expiraEn": 1798004289551,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +     },
        },
      ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:363:77
        361|
        362|   expect(emitirCookie).toHaveBeenCalledTimes(1);
        363|   expect.soft(reserva.sesionesAlEnviarBaja, 'Sesiones al enviar el DEL…
           |                                                                             ^
        364|     { id: caso.mock.calls[0][0].id, sesiones: new Map() },
        365|   ]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie
    AssertionError: Sesiones después de propagar el error: expected 2 to be +0 // Object.is equality

    - Expected
    + Received

    - 0
    + 2

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:366:79
        364|     { id: caso.mock.calls[0][0].id, sesiones: new Map() },
        365|   ]);
        366|   expect.soft(reserva.sesiones.size, 'Sesiones después de propagar el …
           |                                                                               ^
        367|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
        368|   expect(reserva.retenerBarrera).not.toHaveBeenCalled();

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: promise resolved "undefined" instead of rejecting

    - Expected:
    Error {
      "message": "rejected promise",
    }

    + Received:
    undefined

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:383:75
        381|   });
        382|
        383|   await expect.soft(reserva.conUsuarioExclusivo('barista', caso, { uui…
           |                                                                           ^
        384|
        385|   const [identidad] = caso.mock.calls[0];

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
    AssertionError: Envíos de DELETE: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   {
    +     "id": 7,
    +     "sesiones": Map {
    +       "f24ac713c4a2f05a019050c2f16e22232e43bc0af59e958348af65f1004225d0" => {
    +         "creadaEn": 1798002489910,
    +         "csrfToken": "e506a18d610059ad5ba015ffb8e88519d39d0c171046b9501ba4c060c16b5bed",
    +         "expiraEn": 1798004289910,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "usuario-anterior",
    +         },
    +       },
    +     },
    +   },
    + ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:389:65
        387|     contradecir(identidad, reserva.anterior),
        388|   );
        389|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqua…
           |                                                                 ^
        390|   expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclu…
        391|     id: identidad.id, username: identidad.username,

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }

    - Expected:
    {
      "id": 7,
      "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    }

    + Received:
    undefined

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:390:78
        388|   );
        389|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqua…
        390|   expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclu…
           |                                                                              ^
        391|     id: identidad.id, username: identidad.username,
        392|   });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: expected "vi.fn()" to be called with arguments: [ 'propiedad-dudosa' ]

    Number of calls: 0

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:393:34
        391|     id: identidad.id, username: identidad.username,
        392|   });
        393|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudos…
           |                                  ^
        394| });
        395|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno
    AssertionError: Envíos de DELETE: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   {
    +     "id": 7,
    +     "sesiones": Map {
    +       "5d0a9cd8837ac1898b9b40b624a0ff9ebe94a7d296a53b91c731659b1cbb3b6d" => {
    +         "creadaEn": 1798002490206,
    +         "csrfToken": "0da6e0db164f0b718a738bc9e20ecf699378da3e56a9edd9702df8847ff330fc",
    +         "expiraEn": 1798004290206,
    +         "usuario": {
    +           "id": 3,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +     },
    +   },
    + ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:389:65
        387|     contradecir(identidad, reserva.anterior),
        388|   );
        389|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqua…
           |                                                                 ^
        390|   expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclu…
        391|     id: identidad.id, username: identidad.username,

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Errores del caso y de limpieza: expected Error: Falló el caso simulado. to be an instance of AggregateError
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:410:56
        408|   const fallo: unknown = await reserva.conUsuarioExclusivo('barista', …
        409|
        410|   expect.soft(fallo, 'Errores del caso y de limpieza').toBeInstanceOf(…
           |                                                        ^
        411|   if (fallo instanceof AggregateError) {
        412|     expect(fallo.errors).toEqual([errorOriginal, expect.any(Error)]);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[12/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Intento de retirar la sesión propia: expected "delete" to be called with arguments: [ Array(1) ]

    Number of calls: 0

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:418:79
        416|   const [{ id, username }] = caso.mock.calls[0];
        417|   const sid = abrirSesion.mock.results[0].value;
        418|   expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión p…
           |                                                                               ^
        419|   expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, …
        420|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[13/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Envíos de DELETE con una sesión residual: expected [ { id: 7, sesiones: Map{ …(1) } } ] to deeply equal []

    - Expected
    + Received

    - []
    + [
    +   {
    +     "id": 7,
    +     "sesiones": Map {
    +       "290178ea4e27ba49f0f2b2ddf7d97721e783e1b0ca7b2af5a853d3ef08cf7536" => {
    +         "creadaEn": 1798002490476,
    +         "csrfToken": "a68ad1466aba500b4c54d5da7faf10b4447057595a65ea3969791ace9b63def5",
    +         "expiraEn": 1798004290476,
    +         "usuario": {
    +           "id": 7,
    +           "nombre": null,
    +           "rol": "barista",
    +           "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    +         },
    +       },
    +     },
    +   },
    + ]

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:420:89
        418|   expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión p…
        419|   expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, …
        420|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …
           |                                                                                         ^
        421|   expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toM…
        422|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendie…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[14/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: Fila del usuario exclusivo: expected undefined to match object { id: 7, …(1) }

    - Expected:
    {
      "id": 7,
      "username": "fx_7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91",
    }

    + Received:
    undefined

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:421:68
        419|   expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, …
        420|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …
        421|   expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toM…
           |                                                                    ^
        422|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendie…
        423| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/19]⎯

     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza
    AssertionError: expected "vi.fn()" to be called with arguments: [ 'limpieza-pendiente' ]

    Number of calls: 0

     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:422:34
        420|   expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una …
        421|   expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toM…
        422|   expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendie…
           |                                  ^
        423| });
        424|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[16/19]⎯


     Test Files  1 failed (1)
          Tests  5 failed | 2 passed | 9 skipped (16)
       Start at  02:08:07
       Duration  2.97s (tests 95%, transform 3%, import 1%, setup 1%)

    ✗ (1) • 3.84s

## Assistant

El primer pase mostró sesiones residuales al enviar el `DELETE` y bajas despachadas pese a identidades contradictorias. El chequeo de tipos detectó que el callback de una prueba devolvía un valor. Ya corregí el callback para respetar la firma de la fixture y estoy repitiendo la selección focalizada.

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
    ✓ • 6.35s

## Activity

    $ git diff --numstat; git diff --cached --name-only
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    136    3    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    ✓ • 96ms

## Activity

    $ git status --short --untracked-files=no; git log -1 --format='%h %s'; rg -n 'CA-AM-4|conserva el error del caso y el de una baja incierta' tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
     M tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    ffac2a3 docs: normalizar espacios de la sesion de usuarios exclusivos
    282:it('CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera', async () => {
    316:it('CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos', async () => {
    348:it('CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie', async () => {
    376:] as const)('CA-AM-4: conserva la barrera ante una sesión con %s', async (_, contradecir) => {
    396:it('CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza', async () => {
    425:it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
    ✓ • 122ms

## Assistant

**RED auténtico confirmado.** La selección focalizada dio **5 fallidas, 2 aprobadas y 9 omitidas**. El único archivo modificado fue [tests/vitest/usuario-exclusivo-reserva.vitest.test.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:282>). La implementación, la firma de `conUsuarioExclusivo`, el UUID externo y el recorrido histórico quedaron intactos. El trabajo queda en RED para revisión humana, sin commits ni cambios en las tareas de OpenSpec.

### Resultados de CA-AM-4

Las pruebas reutilizan la fixture, el proveedor reservado y el almacén de sesiones reales. El puerto SQL simulado captura el estado del almacén al recibir cada `DELETE`.

| Regresión | Resultado auténtico |
|---|---|
| Retirada antes de la baja, con dos casos independientes y una sesión previa | **RED.** Las sesiones ajenas permanecieron, pero el `DELETE` interior llegó con 5 sesiones en vez de 3 y el exterior con 5 en vez de 1. |
| Fallo del caso con pérdida de la respuesta del login | **RED.** Se propagó el error original por identidad. Las dos sesiones seguían presentes al enviar el `DELETE` y al terminar el caso, incluida la creada sin recibir ni registrar la cookie. |
| Hash distinto en la fila del usuario | **Pasa.** La regresión de propiedad existente, ampliada con una sesión, confirmó que se conservan la fila y la sesión, se omite el `DELETE` y se solicita retener la barrera. |
| Sesión con ID propio y `username` ajeno | **RED.** La sesión quedó intacta, pero se eliminó el usuario y no se solicitó retener la barrera. |
| Sesión con `username` propio e ID ajeno | **RED.** La sesión quedó intacta, pero se eliminó el usuario y no se solicitó retener la barrera. |
| Sesión residual y fallo del caso | **RED.** El puerto del almacén simulaba una retirada que informa éxito y deja la sesión. La fixture no intentó retirarla, envió el `DELETE`, no solicitó retener la barrera y devolvió solo el error del caso. |
| Fallo del caso y baja SQL incierta | **Pasa.** La regresión existente de CA-AM-3 ya confirma que ambos errores se conservan en un `AggregateError`. |

### Comandos y salidas

| Comando | Salida |
|---|---:|
| `openspec list --json` | `0` |
| `node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts`, con `startVitest` y filtro `CA-AM-4\|conserva el error del caso y el de una baja incierta` | `1`, con el RED indicado |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json` | `0` en la versión final |
| `git diff --check` | `0` |

El primer chequeo de tipos salió con `1` porque un callback de prueba devolvía un valor. Se corrigió el callback para respetar `Promise<void>` y se repitió la selección, con los mismos resultados. La ejecución final usó `envFile: false`, entorno saneado, bloqueo de conexiones y escucha, y la guarda de PostgreSQL de Vitest. No se ejecutaron la aplicación, PostgreSQL, Docker ni baterías generales.

### GREEN mínimo propuesto

En el recorrido reservado de la fixture, acreditar primero la fila por ID, `username` y hash. Revisar las sesiones antes de efectuar bajas: cualquier coincidencia parcial de identidad debe bloquear la operación y solicitar la retención de la barrera. Si las identidades son coherentes, retirar solo las sesiones acreditadas y verificar en el almacén que no queden coincidencias antes del `DELETE`. Ante residuos o incertidumbre, conservar la fila y la barrera y reutilizar la agregación de errores existente.

La integración HTTP queda pendiente de acreditar que el almacén inspeccionado es el que usan las peticiones y de confirmar que las peticiones pendientes finalizaron antes de limpiar. Estas regresiones verifican la solicitud de retención al puerto simulado. La persistencia efectiva de la barrera y el cierre HTTP quedan fuera de esta ejecución.

## User

El RED de CA-AM-4 fue revisado por la integrante E
y registrado en el commit caff6ec.

Se autoriza avanzar exclusivamente con el GREEN
mínimo de sesiones propias reservadas.

Implementar las garantías verificadas por las
regresiones aprobadas:

1. Acreditar primero la propiedad del usuario
   mediante ID, username y hash, utilizando
   las comprobaciones existentes.

2. En el recorrido reservado, inspeccionar
   el almacén real de sesiones antes de efectuar
   cualquier eliminación de sesiones.

3. Identificar las sesiones propias mediante
   coincidencia de ID y username.

4. Si existe una coincidencia parcial o identidad
   contradictoria, no eliminar sesiones ni
   el usuario y retener la barrera con el motivo
   propiedad-dudosa.

5. Retirar exclusivamente las sesiones propias,
   independientemente de que se haya recibido
   o registrado la cookie del login.

6. Verificar la ausencia de sesiones residuales
   antes de enviar el DELETE del usuario.

7. Ante residuos o limpieza incierta, impedir
   la baja y retener la barrera con el motivo
   limpieza-pendiente.

8. Preservar el error original del caso y la
   agregación existente de errores de limpieza.

Preservar:
- Firma de conUsuarioExclusivo.
- Soporte de UUID externo.
- Recorrido histórico sin proveedor reservado.
- Acreditación y vigencia de la reserva.
- Garantías de propiedad y limpieza SQL.
- Restricción de consultas a la fase autorizada.
- Sesiones ajenas.

Reutilizar el almacén y los mecanismos existentes.

No modificar las regresiones aprobadas para
obtener un resultado verde.

No utilizar sesiones.clear(), reset, seed,
borrados globales ni nuevos mecanismos productivos.

No modificar middleware productivo, resolvers,
schema GraphQL, runners ni consumidores de C.

La acreditación del almacén efectivo utilizado
por el servidor y la finalización de peticiones
HTTP pendientes corresponden a la etapa posterior.
No ampliar el alcance para resolverlas ahora.

Validación:

1. Ejecutar las regresiones focalizadas CA-AM-4.
2. Si pasan, ejecutar las nueve suites aisladas
   utilizadas en el TDD anterior de usuarios
   exclusivos reservados, incluyendo las nuevas
   regresiones.
3. Ejecutar los chequeos de tipos de ambos
   tsconfig utilizados anteriormente.
4. Ejecutar git diff --check.

Mantener envFile: false, entorno saneado,
bloqueo de red y guarda de PostgreSQL.

No ejecutar aplicación real, PostgreSQL,
Docker ni baterías generales.

No hacer commits, push ni marcar tareas OpenSpec.

Informar:
- Archivos modificados.
- Implementación adoptada y justificación.
- Resultados de las regresiones focalizadas.
- Resultados de las nueve suites aisladas.
- Comandos y códigos de salida.
- Limitaciones y dependencias pendientes.

Detenerse para revisión humana antes del commit
GREEN.

## Assistant

Voy a verificar el RED en `caff6ec` y aplicar el GREEN en la limpieza reservada de la fixture. Primero correré CA-AM-4 y, si pasa, ejecutaré las nueve suites aisladas.

## Activity

    $ rg -n -A 16 '### 3\. Usuarios exclusivos|Scenario: CA-AM-4' openspec/changes/adopcion-reserva-migracion-funcional-tp4 -g '*.md'; rg -n -A 6 'cerrarSesionesDe\(' src/middleware/sesion.ts; rg -n 'dotenv' src/db.ts src/config.ts
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md:40:#### Scenario: CA-AM-4 Sesiones propias
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-41-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-42-- **GIVEN** un usuario exclusivo y agentes independientes
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-43-- **WHEN** se realiza login, logout o finaliza el caso con error
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-44-- **THEN** se identifican y retiran únicamente las sesiones propias antes de eliminar el usuario
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-45-- **AND** se contempla la pérdida de la respuesta del login
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-46-- **AND** ante propiedad o resultado incierto se mantiene la reserva sin borrar a ciegas
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-47-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-48-#### Scenario: CA-AM-5 Peticiones GraphQL reales
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-49-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-50-- **GIVEN** un participante acreditado y un servidor HTTP privado
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-51-- **WHEN** se ejecutan los siete casos funcionales
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-52-- **THEN** las operaciones utilizan POST /graphql con JSON, variables tipadas y cookies propias
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-53-- **AND** se preservan los controles de sesión y csrfPrevention
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-54-- **AND** las conexiones de aplicación utilizan capacidades reservadas
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-55-- **AND** no se utiliza REST para preparar o ejecutar los casos
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md-56-
    --
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md:62:### 3. Usuarios exclusivos y sesiones
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-63-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-64-Se preservarán las garantías de tests/usuario-exclusivo.ts:
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-65-identidad aleatoria, propiedad por ID, nombre y hash, entorno autorizado,
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-66-destino efectivo, privilegios y comprobación de residuos.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-67-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-68-La incompatibilidad de la fachada reservada deberá resolverse mediante
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-69-un adaptador o contrato revisado, sin fabricar metadatos ni eliminar
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-70-comprobaciones del cliente efectivo.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-71-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-72-Cada caso utilizará usuarios y agentes independientes.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-73-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-74-Las sesiones propias deberán identificarse y retirarse antes de la
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-75-baja del usuario, incluso ante errores del caso o pérdida de la
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-76-respuesta del login.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-77-
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md-78-La propiedad no se inferirá únicamente de una cookie recibida.
    119:export function cerrarSesionesDe(usuarioId: number): void {
    120-  for (const [sid, sesion] of sesiones) {
    121-    if (sesion.usuario.id === usuarioId) sesiones.delete(sid);
    122-  }
    123-}
    ✗ (1) • 142ms

## Activity

    $ Get-Content -Encoding UTF8 tests/usuario-exclusivo.ts; Get-Content -Encoding UTF8 .agents/skills/openspec-apply-change/SKILL.md
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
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

    /** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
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
         - If `missingArtifacts` is non-empty: show the missing artifacts and the recovery step from the CLI’s `instruction` field. Keep the selected store on any follow-up command.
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
       - Mark the task complete at its returned `sourcePath` and `line`: `- [ ]` → `- [x]`
       - Rerun the apply instructions and confirm that task is now done and progress changed
       - Continue to next task

       Ignore `lifecycle` and `lifecycleError` on these reruns. Lifecycle actions come only from the Step 3 read.

       **Pause if:**
       - Task is unclear → ask for clarification
       - Implementation reveals a design issue → suggest updating artifacts
       - A task needs work beyond what the spec and tasks describe, or you are tempted to drop, narrow, defer, or accept exceptions to specified behavior to make it fit → surface the added scope and ask; do not absorb it silently
       - Error or blocker encountered → report and wait for guidance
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
    ✓ Task complete

    Working on task 4/7: <task description>
    [...implementation happening...]
    ✓ Task complete
    ```

    **Output On Completion**

    ```
    ## Implementation Complete

    **Change:** <change-name>
    **Schema:** <schema-name>
    **Progress:** 7/7 tasks complete ✓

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
    ✓ • 171ms

## Activity

    $ git status --short --branch --untracked-files=no; git show --oneline --stat caff6ec; git merge-base --is-ancestor caff6ec HEAD; exit $LASTEXITCODE
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 7]
    caff6ec test: limpieza de sesiones propias reservadas (rojo)
     .../usuario-exclusivo-reserva.vitest.test.ts       | 139 ++++++++++++++++++++-
     1 file changed, 136 insertions(+), 3 deletions(-)
    ✓ • 218ms

## Assistant

Voy a usar `openspec-apply-change` para verificar el contexto de `adopcion-reserva-migracion-funcional-tp4`. La edición se limita a CA-AM-4.

## Activity

    $ openspec status --change "adopcion-reserva-migracion-funcional-tp4" --json
    {
      "changeName": "adopcion-reserva-migracion-funcional-tp4",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\proposal.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\specs\\**\\*.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\specs\\migracion-tests-funcionales-tp4\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\design.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"adopcion-reserva-migracion-funcional-tp4\" --json to inspect implementation progress."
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
    ✓ • 555ms

## Activity

    $ openspec instructions apply --change "adopcion-reserva-migracion-funcional-tp4" --json
    {
      "changeName": "adopcion-reserva-migracion-funcional-tp4",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4",
      "schemaName": "spec-driven",
      "contextFiles": {
        "proposal": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\proposal.md"
        ],
        "specs": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\specs\\migracion-tests-funcionales-tp4\\spec.md"
        ],
        "design": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\design.md"
        ],
        "tasks": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md"
        ]
      },
      "progress": {
        "total": 24,
        "complete": 0,
        "remaining": 24
      },
      "tasks": [
        {
          "id": "1",
          "description": "1.1 Revisar y aprobar proposal, design, spec y tasks antes de implementar la adopción.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 3
        },
        {
          "id": "2",
          "description": "1.2 Acordar la interfaz de usuarios exclusivos, sesiones y conexiones reservadas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 4
        },
        {
          "id": "3",
          "description": "1.3 Acordar la selección Node, delegación, modo efectivo y compatibilidad con el runner global.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 5
        },
        {
          "id": "4",
          "description": "1.4 Coordinar con C los contratos de sesión, CSRF, hooks y ventanas exclusivas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 6
        },
        {
          "id": "5",
          "description": "1.5 Integrar la especificación aprobada en dev.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 7
        },
        {
          "id": "6",
          "description": "2.1 Registrar RED auténtico de las nuevas regresiones de acreditación y selección.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 11
        },
        {
          "id": "7",
          "description": "2.2 Implementar el participante reservado y las guardas previas a efectos (CA-AM-1).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 12
        },
        {
          "id": "8",
          "description": "2.3 Verificar mediante RED y GREEN la preparación acreditada del catálogo y mesas (CA-AM-2).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 13
        },
        {
          "id": "9",
          "description": "3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 17
        },
        {
          "id": "10",
          "description": "3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 18
        },
        {
          "id": "11",
          "description": "3.3 Acreditar propiedad y retirada de sesiones incluso ante fallos (CA-AM-4).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 19
        },
        {
          "id": "12",
          "description": "3.4 Integrar el servidor privado y transporte GraphQL reservado (CA-AM-5).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 20
        },
        {
          "id": "13",
          "description": "3.5 Verificar las regresiones aisladas correspondientes.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 21
        },
        {
          "id": "14",
          "description": "4.1 Reutilizar los mecanismos existentes de propiedad y limpieza transaccional (CA-AM-6).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 25
        },
        {
          "id": "15",
          "description": "4.2 Verificar mediante RED y GREEN los caminos nuevos de fallo e incertidumbre (CA-AM-7).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 26
        },
        {
          "id": "16",
          "description": "4.3 Conectar los siete casos preparados sin modificar sus aserciones funcionales.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 27
        },
        {
          "id": "17",
          "description": "4.4 Verificar las regresiones aisladas y la preservación de las anteriores (CA-AM-8).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 28
        },
        {
          "id": "18",
          "description": "5.1 Revisar la implementación y comprobar typecheck y diff.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 32
        },
        {
          "id": "19",
          "description": "5.2 Integrar la selección y delegación previamente aprobadas (CA-AM-9).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 33
        },
        {
          "id": "20",
          "description": "5.3 Acreditar el perfil operativo, custodia, destino privado y selección exacta.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 34
        },
        {
          "id": "21",
          "description": "5.4 Ejecutar únicamente CA-1 a CA-7 y registrar sus primeros resultados auténticos.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 35
        },
        {
          "id": "22",
          "description": "5.5 Verificar limpieza, restauración lógica y cierre supervisado (CA-AM-10).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 36
        },
        {
          "id": "23",
          "description": "5.6 Documentar evidencias, limitaciones y resultados en USO-DE-IA.md y documentación pertinente.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 37
        },
        {
          "id": "24",
          "description": "5.7 Completar la revisión e integración del cambio.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 38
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
    ✓ • 504ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\usuario-exclusivo.ts
    @@ -4,2 +4,3 @@
     import { pool } from '../src/db';
    +import { sesiones } from '../src/middleware/sesion';
     import { validarEntornoTesting } from '../src/testing/arranque';
    @@ -43,3 +44,3 @@

    -/** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
    +/** Con reserva, la fixture retira las sesiones propias. Las demás dependencias quedan a cargo del caso. */
     export async function conUsuarioExclusivo(
    @@ -116,2 +117,27 @@

    +  function retirarSesionesPropias(propia: Identidad) {
    +    const propias: string[] = [];
    +    // Revisar el almacén completo antes de tocar una sesión.
    +    for (const [sid, { usuario }] of sesiones) {
    +      const coincideId = usuario.id === propia.id;
    +      const coincideUsername = usuario.username === propia.username;
    +      if (coincideId !== coincideUsername) {
    +        motivoLimpieza = 'propiedad-dudosa';
    +        throw new Error('No se pudo confirmar la propiedad de una sesión del usuario de prueba.');
    +      }
    +      if (coincideId && coincideUsername) propias.push(sid);
    +    }
    +
    +    for (const sid of propias) {
    +      if (!sesiones.delete(sid)) {
    +        throw new Error('No se confirmó la retirada de una sesión del usuario de prueba.');
    +      }
    +    }
    +    for (const { usuario } of sesiones.values()) {
    +      if (usuario.id === propia.id || usuario.username === propia.username) {
    +        throw new Error('Quedaron sesiones del usuario de prueba después de la limpieza.');
    +      }
    +    }
    +  }
    +
       async function limpiar(cliente: ConexionFixtureUsuario) {
    @@ -128,2 +154,3 @@
         }
    +    if (reserva) retirarSesionesPropias(propia);
         const baja = await cliente.query(

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\usuario-exclusivo.ts
    @@ -44,3 +44,3 @@

    -/** Con reserva, la fixture retira las sesiones propias. Las demás dependencias quedan a cargo del caso. */
    +/** El caso retira sus dependencias antes de devolver el control. Con reserva, la fixture retira las sesiones propias. */
     export async function conUsuarioExclusivo(

## Activity

    $ Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$|NODE_ENV$)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
        @'
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        const [filtro, ...archivos] = process.argv.slice(2);
        await startVitest('test', archivos, {
          run: true, watch: false, reporters: [filtro ? 'verbose' : 'default'],
          testNamePattern: filtro || undefined,
          pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        '@ | node --input-type=module - 'CA-AM-4' tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con acreditación ajena
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con destino efectivo incompatible
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir sin capacidad de preparación
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir sin capacidad de limpieza
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera 514ms
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos 488ms
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie 243ms
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con ID propio y username ajeno 300ms
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: conserva la barrera ante una sesión con username propio e ID ajeno 242ms
     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza 248ms
     ↓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva el error del caso y el de una baja incierta

     Test Files  1 passed (1)
          Tests  6 passed | 10 skipped (16)
       Start at  02:12:26
       Duration  2.26s (tests 97%, setup 1%, import 1%, transform 1%)

    ✓ • 2.87s

## Assistant

Pasaron las seis regresiones focalizadas de CA-AM-4. La fixture ahora revisa todo el almacén antes de retirar sesiones y comprueba que no queden residuos antes del `DELETE`. Sigo con las nueve suites aisladas y los dos chequeos de tipos.

## Activity

    $ git diff --check; exit $LASTEXITCODE
    ✓ • 310ms

## Activity

    $ git status --short --branch --untracked-files=no; git diff --stat caff6ec; git diff --exit-code caff6ec -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts; exit $LASTEXITCODE
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 7]
     M tests/usuario-exclusivo.ts
     tests/usuario-exclusivo.ts | 29 ++++++++++++++++++++++++++++-
     1 file changed, 28 insertions(+), 1 deletion(-)
    ✓ • 428ms

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json; exit $LASTEXITCODE
    ✓ • 7.03s

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json; exit $LASTEXITCODE
    ✓ • 8.01s

## Activity

    $ Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$|NODE_ENV$)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
        @'
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        const [filtro, ...archivos] = process.argv.slice(2);
        await startVitest('test', archivos, {
          run: true, watch: false, reporters: [filtro === 'todas' ? 'default' : 'verbose'],
          testNamePattern: filtro === 'todas' ? undefined : filtro,
          pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        '@ | node --input-type=module - todas tests/vitest/usuario-exclusivo-reserva.vitest.test.ts tests/vitest/usuario-exclusivo.vitest.test.ts tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
        exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ✓ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts (16 tests) 5400ms
       ✓ CA-AM-3: rechaza el acceso a la fase después de la salida normal 315ms
       ✓ CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas 651ms
       ✓ CA-AM-3: rechaza antes de escribir con acreditación ajena 330ms
       ✓ CA-AM-3: rechaza antes de escribir con destino efectivo incompatible 336ms
       ✓ CA-AM-3: rechaza antes de escribir sin capacidad de preparación 329ms
       ✓ CA-AM-3: rechaza antes de escribir sin capacidad de limpieza 340ms
       ✓ CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera 374ms
       ✓ CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera 308ms
       ✓ CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico 321ms
       ✓ CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos 602ms
       ✓ CA-AM-3: conserva el error del caso y el de una baja incierta 304ms
     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts (11 tests) 217ms
     ✓ tests/vitest/reserva-transporte-postgres.vitest.test.ts (3 tests) 248ms
     ✓ tests/vitest/reserva-pg-guard.vitest.test.ts (5 tests) 65ms
     ✓ tests/vitest/reserva-guardas.vitest.test.ts (2 tests) 45ms
     ✓ tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts (37 tests) 36ms
     ✓ tests/vitest/reserva-operaciones.vitest.test.ts (31 tests) 23ms
     ✓ tests/vitest/usuario-exclusivo.vitest.test.ts (13 tests) 20ms
     ✓ tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts (5 tests) 12ms

     Test Files  9 passed (9)
          Tests  123 passed (123)
       Start at  02:12:41
       Duration  8.67s (tests 85%, import 9%, transform 3%, setup 2%, worker 1%)

        Isolate  9 workers spawned · ~163ms startup each (spawn + environment, per file)
                 at least ~1.30s faster with isolate: false — reuses workers across files instead of one per file

    ✓ • 9.91s

## Assistant

**GREEN confirmado para CA-AM-4.** Pasaron las 6 regresiones focalizadas y las 123 pruebas de las nueve suites aisladas. El único archivo modificado fue [tests/usuario-exclusivo.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/usuario-exclusivo.ts:123>). Las regresiones aprobadas siguen idénticas a las del commit `caff6ec`.

La fixture acredita primero la fila por ID, `username` y hash. En el recorrido reservado, inspecciona todo el almacén real antes de retirar sesiones. Borra por clave únicamente las sesiones donde coinciden ID y `username`, con independencia de la cookie, y verifica que no queden residuos antes del `DELETE`. Una coincidencia parcial bloquea ambas eliminaciones y retiene la barrera con `propiedad-dudosa`. Un fallo de retirada o un residuo bloquea la baja con `limpieza-pendiente`. Se conservan el error original, la agregación existente, el recorrido histórico, el UUID externo y las guardas de la fase SQL.

| Comando | Salida | Resultado |
|---|---:|---|
| `node --input-type=module -` con `startVitest`, filtro `CA-AM-4` y `usuario-exclusivo-reserva.vitest.test.ts` | `0` | 6 aprobadas, 10 omitidas |
| `node --input-type=module -` con `startVitest` sobre las nueve suites del TDD anterior | `0` | 9 suites aprobadas, 123 pruebas aprobadas |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | `0` | Tipos correctos |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json` | `0` | Tipos correctos |
| `git diff --check` | `0` | Sin errores de espacios |
| `git diff --exit-code caff6ec -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts` | `0` | Regresiones intactas |

La validación usó `envFile: false`, entorno saneado, bloqueo de red y la guarda de PostgreSQL. Las ejecuciones se limitaron a las selecciones aisladas solicitadas.

Queda pendiente para la integración HTTP acreditar que el servidor usa este mismo almacén y confirmar que las peticiones pendientes han finalizado antes de limpiar. El cambio queda listo para revisión humana, sin commit, push ni marcado de tareas OpenSpec.
