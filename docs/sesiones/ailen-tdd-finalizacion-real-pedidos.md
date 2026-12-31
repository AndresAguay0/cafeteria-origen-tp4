# Codex conversation

## User

Último intento de corrección del piloto reservado CA-19 y CA-20. HEAD 3767912. Tiempo y créditos muy limitados.

El nuevo piloto real en WSL2 volvió a fallar. La corrección anterior resolvió el bloqueo del host, pero no la finalización del participante.

Evidencia real:

- Controlador iniciado a las 01:45:09 UTC.
- Consultas repetidas de estado devolvieron terminado:false, exitoso:false, mientras vigente:true.
- Mensaje 133: confirmado:false, proceso pid 30, inicio 2847750.
- Mensaje 135: fin:true.
- Controlador finalizado naturalmente a las 01:46:21 UTC, ExitCode 0.
- No quedaron procesos del host bloqueados.
- PostgreSQL quedó sin conexiones de clientes.
- La marca persistente se conservó correctamente.

No repetir la corrección anterior ni asumir que el problema sigue siendo el evento close.

Investigar prioritariamente el recorrido real de ejecutarParticipantePedidos y ejecutarCasosPedidos: finalización del stream de node:test, hooks, cierre de listeners HTTP, agentes Supertest, pools, IPC y recursos que mantienen vivo al participante.

Reutilizar los fixtures existentes y reproducir el comportamiento real del participante mediante pruebas aisladas con Node 22, sin Docker, PostgreSQL, aplicación real ni red.

Revisar también si el protocolo permite distinguir una ejecución de casos completada de un proceso que todavía conserva recursos activos. No declarar cierre exitoso sin acreditar ambos.

Si identificás una causa reproducible, registrar RED auténtico en un commit y aplicar la corrección mínima GREEN en otro. Si no encontrás la causa, informarlo inmediatamente y no fabricar una regresión.

Preservar las garantías de aislamiento, identidad, reserva exclusiva, cierre supervisado y retención ante incertidumbre. Preservar el piloto de catálogo, las selecciones autorizadas y las aserciones originales.

No aumentar timeouts como sustituto de una corrección. No forzar process.exit para ocultar recursos pendientes.

No modificar aplicación, helpers compartidos, schema, specs, runners generales ni tareas de otros integrantes. No implementar falla 30. No ejecutar Docker, PostgreSQL, reset, seed ni suites generales.

Ejecutar únicamente las regresiones pertinentes, typecheck y diff check. Conservar los setupFiles de Vitest y envFile:false. Eliminar configuraciones temporales. Incluir Co-Authored-By.

No hacer push ni abrir PR.

Informar causa comprobada, commits RED/GREEN, resultados y limitaciones. Priorizar una solución mínima y rápida.

## Assistant

Voy a revisar las decisiones del repo y seguir el recorrido del participante de pedidos. Buscaré reproducir el fallo con los fixtures y Node 22, sin levantar servicios.

## Activity

    $ rg -n 'ejecutarParticipantePedidos|ejecutarCasosPedidos|confirmado:' -g '!package-lock.json'; Get-Command node | Select-Object Source; node --version
    
    v22.23.3
    Source
    ------
    C:\nvm4w\nodejs\node.exe
    
    
    ✓ • 181ms

## Activity

    $ git status --short; git log -6 --oneline; Get-Content decisiones.md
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
    ?? docs/sesiones/ailen-tdd-cierre-participante-pedidos.md
    ?? docs/sesiones/ailen-tdd-infra-testing-ca9-ca10.md
    ?? docs/sesiones/ailen-tdd-infra-testing.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-verde.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-integracion-verde-chat.md
    ?? docs/sesiones/ailen-tdd-seguridad-base-testing.md
    ?? docs/sesiones/ailen-tdd-testing-fixtures-exclusivas-chat.md
    3767912 feat: acotar el cierre del piloto reservado de pedidos (verde)
    59da0ef test: reproducir el bloqueo del piloto reservado de pedidos (rojo)
    4141821 docs: registrar evidencias TDD del perfil reservado de pedidos
    624ad21 feat: habilitar piloto reservado de CA-19 y CA-20 (verde)
    da48820 test: cubrir selección operativa de pedidos (rojo)
    9d0a605 docs: registrar evidencias TDD de adopcion reservada de pedidos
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
    ✓ • 282ms

## Activity

    $ git grep -n -E 'ejecutarParticipantePedidos|ejecutarCasosPedidos'; git show --stat HEAD; git ls-files '*fixture*' '*reserv*' '*vitest*'
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:5677:    export function ejecutarParticipantePedidos(
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:513:    export function ejecutarParticipantePedidos(
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:1103:        export function ejecutarParticipantePedidos(
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6503:    +    const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6504:    +    await ejecutarParticipantePedidosPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion,
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6584:    $ rg -n 'ejecutarParticipantePedidos' --glob '!docs/**'; Get-Content scripts/testing/caso-piloto-catalogo.ts | Select-Object -Skip 79 -First 10; Get-Content scripts/testing/transporte-postgres-reservado.ts | Select-Object -Skip 55 -First 20
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6637:    -export function ejecutarParticipantePedidos(
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6638:    +export async function ejecutarCasosPedidos(signal: AbortSignal): Promise<void> {
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6701:    +    await ejecutarCasosPedidos(signal);
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6715:    +export async function ejecutarParticipantePedidos(
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6784:    +export async function ejecutarParticipantePedidosPostgres(
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6797:    +  }, acreditada => ejecutarParticipantePedidos(entrada, canal, acreditada, autorizarEscucha));
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6910:    import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:6994:    void ejecutarCasosPedidos(new AbortController().signal).then(() => {
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:7318:        at ejecutarCasosPedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:83:15)
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:7338:            at ejecutarCasosPedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:80:22)
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:7343:     ❯ ejecutarCasosPedidos scripts/testing/participante-pedidos.ts:83:15
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:7345:     ❯ ejecutarCasosPedidos scripts/testing/participante-pedidos.ts:80:22
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:7874:     import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:8115:    import { ejecutarParticipantePedidos } from '../../scripts/testing/participante-pedidos';
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:8166:      await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha))
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md:8183:      await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha)).rejects.toThrow();
    scripts/testing/control-piloto-docker.ts:125:    const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
    scripts/testing/control-piloto-docker.ts:126:    await ejecutarParticipantePedidosPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion,
    scripts/testing/participante-pedidos.ts:20:export async function ejecutarCasosPedidos(signal: AbortSignal): Promise<void> {
    scripts/testing/participante-pedidos.ts:84:    await ejecutarCasosPedidos(signal);
    scripts/testing/participante-pedidos.ts:98:export async function ejecutarParticipantePedidos(
    scripts/testing/participante-pedidos.ts:147:export async function ejecutarParticipantePedidosPostgres(
    scripts/testing/participante-pedidos.ts:160:  }, acreditada => ejecutarParticipantePedidos(entrada, canal, acreditada, autorizarEscucha));
    tests/vitest/fixtures/pedidos-runner.ts:4:import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';
    tests/vitest/fixtures/pedidos-runner.ts:89:void ejecutarCasosPedidos(new AbortController().signal).then(() => {
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:3:import { ejecutarParticipantePedidos } from '../../scripts/testing/participante-pedidos';
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:54:  await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha))
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:71:  await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha)).rejects.toThrow();
    commit 3767912c028bba127ab8ed8385690484f74dbc1b
    Author: Ailén Villalba <ailuv0324@gmail.com>
    Date:   Tue Dec 22 22:36:37 2026 -0300
    
        feat: acotar el cierre del piloto reservado de pedidos (verde)
    
        GREEN: 66 regresiones aisladas con Node 22, typecheck y git diff --check. Un cierre incierto desvincula el host del adjunto local y conserva la marca.
    
        Co-authored-by: Codex <codex@openai.com>
    
     scripts/testing/control-piloto-docker.ts | 41 +++++++++++++++++++++++++-------
     scripts/testing/entrada-piloto-docker.ts | 20 ++++++++++++++--
     2 files changed, 50 insertions(+), 11 deletions(-)
    docker-compose.reserva-piloto.yml
    docs/sesiones/ailen-spec-fixtures-usuario-uuid-externo-abreviada.md
    docs/sesiones/ailen-spec-reserva-exclusiva-testing-abreviada.md
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md
    docs/sesiones/ailen-tdd-testing-fixtures-exclusivas-abreviada.md
    docs/testing-fixtures-exclusivas.md
    openspec/changes/adopcion-reserva-limpieza-pedidos/design.md
    openspec/changes/adopcion-reserva-limpieza-pedidos/proposal.md
    openspec/changes/adopcion-reserva-limpieza-pedidos/specs/limpieza-pedidos-test/spec.md
    openspec/changes/adopcion-reserva-limpieza-pedidos/tasks.md
    openspec/changes/fixtures-usuario-uuid-externo/design.md
    openspec/changes/fixtures-usuario-uuid-externo/proposal.md
    openspec/changes/fixtures-usuario-uuid-externo/specs/testing-infrastructure/spec.md
    openspec/changes/fixtures-usuario-uuid-externo/tasks.md
    openspec/changes/reserva-exclusiva-testing/design.md
    openspec/changes/reserva-exclusiva-testing/proposal.md
    openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md
    openspec/changes/reserva-exclusiva-testing/tasks.md
    scripts/e2e/reserva.ts
    scripts/testing/bootstrap-reserva.ts
    scripts/testing/cierre-reserva.ts
    scripts/testing/reserva-exclusiva.ts
    scripts/testing/transporte-postgres-reservado.ts
    scripts/vitest-pg-guard.ts
    scripts/vitest-state-setup.ts
    src/testing/operaciones-reserva.ts
    src/testing/proveedor-conexiones-reservadas.ts
    src/testing/reserva-exclusiva.ts
    tests/adopcion-reserva-pedidos.ts
    tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests/vitest/base-testing-compose.vitest.test.ts
    tests/vitest/base-testing-empaquetado.vitest.test.ts
    tests/vitest/base-testing-entornos.vitest.test.ts
    tests/vitest/base-testing-isolation.vitest.test.ts
    tests/vitest/base-testing-limpieza.vitest.test.ts
    tests/vitest/base-testing-privileges.vitest.test.ts
    tests/vitest/base-testing-reset-seed.vitest.test.ts
    tests/vitest/ca-1-discovery.vitest.test.ts
    tests/vitest/ca-10-state-restoration.vitest.test.ts
    tests/vitest/ca-2-node-runner.vitest.test.ts
    tests/vitest/ca-3-node-environment.vitest.test.ts
    tests/vitest/ca-4-dom-environment.dom.vitest.test.ts
    tests/vitest/ca-5-single-run.vitest.test.ts
    tests/vitest/ca-6-8-runner-aggregation.vitest.test.ts
    tests/vitest/ca-9-typed-mocks.vitest.test.ts
    tests/vitest/catalogo-variedades.vitest.test.ts
    tests/vitest/cliente-graphql-comunicacion.vitest.test.ts
    tests/vitest/cliente-graphql-errores.vitest.test.ts
    tests/vitest/cliente-graphql-imagenes.vitest.test.ts
    tests/vitest/cliente-graphql.vitest.test.ts
    tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts
    tests/vitest/dataloader-pedidos-invalidacion.vitest.test.ts
    tests/vitest/dataloader-pedidos.vitest.test.ts
    tests/vitest/documentos-pedidos-frontend.vitest.test.ts
    tests/vitest/fixtures/approved-node-selections.json
    tests/vitest/fixtures/base-testing-npm.mjs
    tests/vitest/fixtures/codegen/invalid.fixture
    tests/vitest/fixtures/codegen/valid.fixture
    tests/vitest/fixtures/pedidos-runner.ts
    tests/vitest/fixtures/reserva-bootstrap/app.ts
    tests/vitest/fixtures/reserva-bootstrap/efectos.ts
    tests/vitest/fixtures/reserva-bootstrap/suite.ts
    tests/vitest/frontend-admin-acceso.dom.vitest.test.ts
    tests/vitest/frontend-admin-concurrencia.dom.vitest.test.ts
    tests/vitest/frontend-admin-cuenta.dom.vitest.test.ts
    tests/vitest/frontend-admin-herramientas.dom.vitest.test.ts
    tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts
    tests/vitest/frontend-admin-pedidos.dom.vitest.test.ts
    tests/vitest/frontend-admin-productos.dom.vitest.test.ts
    tests/vitest/frontend-admin-recuperacion.dom.vitest.test.ts
    tests/vitest/frontend-admin-reportes.dom.vitest.test.ts
    tests/vitest/frontend-admin-resenas.dom.vitest.test.ts
    tests/vitest/frontend-admin-usuarios.dom.vitest.test.ts
    tests/vitest/frontend-barra-consulta.dom.vitest.test.ts
    tests/vitest/frontend-barra-inicializacion.dom.vitest.test.ts
    tests/vitest/frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts
    tests/vitest/frontend-carrito-pedidos-persistencia.dom.vitest.test.ts
    tests/vitest/frontend-carrito-pedidos-regresiones-adicionales.dom.vitest.test.ts
    tests/vitest/frontend-carrito-pedidos-regresiones.dom.vitest.test.ts
    tests/vitest/frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts
    tests/vitest/frontend-carrito-pedidos-validacion.dom.vitest.test.ts
    tests/vitest/frontend-catalogo-consulta.dom.vitest.test.ts
    tests/vitest/frontend-catalogo-interacciones.dom.vitest.test.ts
    tests/vitest/frontend-catalogo-presentacion.dom.vitest.test.ts
    tests/vitest/frontend-catalogo-recuperacion.dom.vitest.test.ts
    tests/vitest/frontend-resenas-consulta.dom.vitest.test.ts
    tests/vitest/frontend-resenas-formulario.dom.vitest.test.ts
    tests/vitest/frontend-sesion-borrador-reintento.dom.vitest.test.ts
    tests/vitest/frontend-sesion-borrador-reverificacion.dom.vitest.test.ts
    tests/vitest/frontend-sesion-cierre.dom.vitest.test.ts
    tests/vitest/frontend-sesion-concurrencia.dom.vitest.test.ts
    tests/vitest/frontend-sesion-inicio.dom.vitest.test.ts
    tests/vitest/frontend-sesion-regresiones.dom.vitest.test.ts
    tests/vitest/frontend-sesion-reporte-variedad.dom.vitest.test.ts
    tests/vitest/frontend-sesion-roles.dom.vitest.test.ts
    tests/vitest/frontend-sesion.dom.vitest.test.ts
    tests/vitest/graphql-codegen.vitest.test.ts
    tests/vitest/helpers/doubles.ts
    tests/vitest/reserva-aislamiento.vitest.test.ts
    tests/vitest/reserva-almacen-disco.vitest.test.ts
    tests/vitest/reserva-aprovisionamiento-piloto.vitest.test.ts
    tests/vitest/reserva-bootstrap.vitest.test.ts
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts
    tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts
    tests/vitest/reserva-cierre.vitest.test.ts
    tests/vitest/reserva-custodia-host-linux.vitest.test.ts
    tests/vitest/reserva-custodia-registro-piloto.vitest.test.ts
    tests/vitest/reserva-custodia-volumen-docker.vitest.test.ts
    tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts
    tests/vitest/reserva-exclusiva-testing.vitest.test.ts
    tests/vitest/reserva-guardas.vitest.test.ts
    tests/vitest/reserva-imagenes-piloto-docker.vitest.test.ts
    tests/vitest/reserva-inspeccion-docker-host.vitest.test.ts
    tests/vitest/reserva-inventario-docker.vitest.test.ts
    tests/vitest/reserva-operaciones.vitest.test.ts
    tests/vitest/reserva-pedidos-node.vitest.test.ts
    tests/vitest/reserva-perfil-piloto-docker.vitest.test.ts
    tests/vitest/reserva-pg-guard.vitest.test.ts
    tests/vitest/reserva-preflight-piloto-docker.vitest.test.ts
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    tests/vitest/reserva-proveedor-db.vitest.test.ts
    tests/vitest/reserva-registro-persistente.vitest.test.ts
    tests/vitest/reserva-sesion-control.vitest.test.ts
    tests/vitest/reserva-sonda-pg-concreta.vitest.test.ts
    tests/vitest/reserva-sonda-postgres-preflight.vitest.test.ts
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts
    tests/vitest/reserva-transporte-comandos-docker.vitest.test.ts
    tests/vitest/reserva-transporte-docker-autorizacion.vitest.test.ts
    tests/vitest/reserva-transporte-docker-montajes.vitest.test.ts
    tests/vitest/reserva-transporte-postgres.vitest.test.ts
    tests/vitest/transporte-documentos-frontend.vitest.test.ts
    tests/vitest/transporte-postgres-sesion-control.vitest.test.ts
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts
    tests/vitest/usuario-exclusivo.vitest.test.ts
    tsconfig.vitest.json
    vitest.config.ts
    ✓ • 1.25s

## Activity

    $ rg -n 'before|after|supertest|\.close|\.listen|pool|CA-19|CA-20' tests/adopcion-reserva-pedidos.ts tests/pedidos* tests/helpers scripts/testing/caso-piloto-catalogo.ts scripts/testing/transporte-postgres-reservado.ts
    rg: tests/pedidos*: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    rg: tests/helpers: El sistema no puede encontrar el archivo especificado. (os error 2)
    scripts/testing/caso-piloto-catalogo.ts:107:        const { pool } = await import('../../src/db');
    scripts/testing/caso-piloto-catalogo.ts:108:        cierres.push(() => pool.end());
    tests/adopcion-reserva-pedidos.ts:89:    for (const pool of [recorrido.preparacion, recorrido.persistencia, recorrido.limpieza]) {
    tests/adopcion-reserva-pedidos.ts:90:      try { await pool?.end(); }
    ✗ (1) • 177ms

## Activity

    $ Get-Content scripts/testing/participante-pedidos.ts, tests/vitest/fixtures/pedidos-runner.ts, tests/vitest/reserva-pedidos-node.vitest.test.ts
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
      // La suite histÃ³rica se registra omitida en el mismo proceso que instalÃ³ la guarda.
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
          errores.push(new Error('Se observÃ³ un caso no autorizado o incompleto en la selecciÃ³n de pedidos.'));
        }
      });
      const fin = finished(eventos, { cleanup: true });
      eventos.resume();
      await fin;
      signal.throwIfAborted();
      if (pendientes.size || gruposOmitidos !== 1 || gruposEjecutados !== 1) {
        errores.push(new Error('La selecciÃ³n reservada de pedidos quedÃ³ incompleta.'));
      }
      if (errores.length) throw new AggregateError(errores, 'FallÃ³ la selecciÃ³n reservada de pedidos.');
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
      // Supertest 7.3.2 pide loopback y un puerto efÃ­mero. En este proceso solo se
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
            errores.push(new Error('No se acreditÃ³ la direcciÃ³n del listener de pedidos.'));
            this.close();
          }
          iniciados++;
        });
        return escucharEnLoopback.call(this, 0, '127.0.0.1');
      };
      try {
        await ejecutarCasosPedidos(signal);
        if (!iniciados || abiertos.size) errores.push(new Error('No se confirmÃ³ el ciclo de escucha HTTP de pedidos.'));
      } catch (error) {
        errores.push(error);
      } finally {
        Server.prototype.listen = escuchar;
        await Promise.all([...abiertos].map(servidor => new Promise<void>(resolver => {
          servidor.close(error => { if (error) errores.push(error); resolver(); });
          servidor.closeAllConnections();
        })));
      }
      if (errores.length) throw new AggregateError(errores, 'FallÃ³ la escucha privada o el cierre de pedidos.');
    }
    
    export async function ejecutarParticipantePedidos(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
      autorizarEscucha: () => Promise<boolean>,
    ): Promise<void> {
      if (!coincideSeleccionPiloto(seleccionPedidosDocker, entrada.solicitud.seleccion, entrada.solicitud.capacidades)) {
        throw new Error('SelecciÃ³n operativa de pedidos no autorizada.');
      }
      const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
      const salida = await arrancarPedidosReservados(entrada, canal, instalacion, async () => {
        const reserva = obtenerReservaPedidos();
        const { preparacion } = reserva;
        if (!preparacion) throw new Error('Falta la conexiÃ³n de preparaciÃ³n autorizada.');
        const errores: unknown[] = [];
        let id: number | undefined;
        let poolPeticion: Awaited<typeof import('../../src/db')>['pool'] | undefined;
        try {
          const alta = await preparacion.query<{ id: number }>(insertarMuffin, [...muffin]);
          if (alta.rowCount !== 1 || alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id) || alta.rows[0].id <= 0) {
            throw new Error('No se acreditÃ³ la preparaciÃ³n individual del Muffin de chocolate.');
          }
          id = alta.rows[0].id;
          await reserva.verificar();
          if (!await autorizarEscucha()) throw new Error('No se autorizÃ³ la escucha privada de pedidos.');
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
              throw new Error('No se confirmÃ³ el retiro del producto propio de pedidos.');
            }
            await reserva.verificar();
          }
        } catch (error) {
          errores.push(error);
        }
        try { await poolPeticion?.end(); } catch (error) { errores.push(error); }
        if (errores.length) throw new AggregateError(errores, 'FallÃ³ la ejecuciÃ³n reservada o la limpieza de pedidos.');
      });
      if (salida.codigoSalida !== 0) throw new Error('No se acreditÃ³ el participante de pedidos.');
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
    import assert from 'node:assert/strict';
    import { Module } from 'node:module';
    import { Server, Socket } from 'node:net';
    import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';
    
    const native = require('node:test') as typeof import('node:test');
    const historicos: string[] = [];
    const registrarAfter = native.after;
    Object.defineProperty(native, 'after', {
      value(hook: () => unknown) {
        registrarAfter(() => {
          historicos.push('after');
          return hook();
        });
      },
    });
    Server.prototype.listen = () => { throw new Error('La regresiÃ³n de Node no permite sockets.'); };
    Socket.prototype.connect = () => { throw new Error('La regresiÃ³n de Node no permite conectarse.'); };
    
    function sustituir(ruta: string, exports: object) {
      const archivo = require.resolve(ruta + '.ts');
      const modulo = new Module(archivo);
      modulo.exports = exports;
      modulo.loaded = true;
      require.cache[archivo] = modulo;
    }
    
    const casos: string[] = [];
    const pedidos = [{ id: 1 }];
    const items = [{ id: 1, pedido_id: 1 }];
    async function query(sql: string, parametros: unknown[] = []) {
      if (sql.startsWith('SELECT id, precio_base')) return { rows: [{ id: 42, precio: '2500.00' }] };
      if (sql === 'SELECT * FROM pedidos ORDER BY id') return { rows: [...pedidos] };
      if (sql === 'SELECT * FROM pedido_items ORDER BY id') return { rows: [...items] };
      if (sql.startsWith('SELECT (SELECT count(*)')) {
        return { rows: [{ pedidos: String(pedidos.length), items: String(items.length) }] };
      }
      if (sql.endsWith('FOR UPDATE')) return { rows: pedidos.filter(p => p.id === parametros[0]) };
      if (sql === 'DELETE FROM pedidos WHERE id = $1') {
        assert.deepEqual(parametros, [2]);
        pedidos.pop();
        items.pop();
        return { rowCount: 1 };
      }
      assert.ok(['BEGIN', 'COMMIT'].includes(sql), sql);
      return {};
    }
    
    sustituir('../../../src/db', {
      query() { historicos.push('db.query'); assert.fail(); },
    });
    sustituir('../../adopcion-reserva-pedidos', {
      seleccionReservadaPedidos: () => true,
      obtenerReservaPedidos: () => ({
        async verificar() {},
        persistencia: { query },
        limpieza: { async connect() { return { query, release() {} }; } },
        retener(motivo: string) { assert.fail(motivo); },
      }),
    });
    sustituir('../../helpers', {
      prepararBase() { historicos.push('prepararBase'); assert.fail(); },
      productoPorNombre() { historicos.push('productoPorNombre'); assert.fail(); },
      agente: () => ({}),
      async postConToken(_agente: object, ruta: string, datos: {
        mesa?: string; cliente?: string; items: { productoId: number; cantidad: number }[];
      }) {
        assert.equal(ruta, '/api/pedidos');
        if (!datos.mesa) {
          casos.push('sin mesa');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'La mesa no es vÃ¡lida.' } };
        }
        if (!datos.cliente) {
          casos.push('sin cliente');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'El nombre del cliente no es vÃ¡lido.' } };
        }
        casos.push('CA-19');
        assert.match(datos.cliente, /^CA19-[a-f0-9]{20}$/);
        assert.equal(datos.mesa, '3');
        assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 100 }]);
        pedidos.push({ id: 2 });
        items.push({ id: 2, pedido_id: 2 });
        return { status: 201, body: { id: 2, items: [{ cantidad: 100 }], total: 250000 } };
      },
    });
    
    void ejecutarCasosPedidos(new AbortController().signal).then(() => {
      assert.deepEqual(casos, ['CA-19', 'sin mesa', 'sin cliente']);
      assert.deepEqual(historicos, []);
      assert.deepEqual(pedidos, [{ id: 1 }]);
      assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
      console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histÃ³rico omitido');
    }).catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
    import { execFile } from 'node:child_process';
    import { promisify } from 'node:util';
    import { expect, it } from 'vitest';
    
    it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco histÃ³ricos y sus hooks', async () => {
      const { stdout } = await promisify(execFile)(process.execPath, ['--eval', `
        const { registerHooks } = require('node:module');
        const { readFileSync } = require('node:fs');
        const ts = require('typescript');
        require.extensions['.ts'] = (modulo, archivo) => {
          const { outputText } = ts.transpileModule(readFileSync(archivo, 'utf8'), {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
          });
          modulo._compile(outputText, archivo);
        };
        registerHooks({
          load(url, context, next) {
            return url.endsWith('.ts') ? { format: 'commonjs', shortCircuit: true } : next(url, context);
          },
        });
        require('./tests/vitest/fixtures/pedidos-runner.ts');
      `], { timeout: 10_000 });
      expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histÃ³rico omitido');
    });
    ✓ • 239ms

## Activity

    $ Get-Content scripts/testing/control-piloto-docker.ts; rg -n 'CA-19|CA-20' openspec/changes/adopcion-reserva-limpieza-pedidos; Get-Content vitest.config.ts; Get-Content package.json | Select-String 'typecheck|tsx|vitest'
    import type { Readable, Writable } from 'node:stream';
    import { platform } from 'node:process';
    import { fork, type ChildProcess } from 'node:child_process';
    import { readFile, readdir } from 'node:fs/promises';
    import { lookup } from 'node:dns/promises';
    import { setTimeout as esperar } from 'node:timers/promises';
    import { stop as detenerEsbuild } from 'esbuild';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import { acreditarParticipante, type IdentidadProceso, type SolicitudParticipante } from './bootstrap-reserva';
    import {
      capacidadesSeleccionPiloto, coincideSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker,
    } from './supervisor-piloto-docker';
    import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
    import { abrirSondaPostgresPreflight, crearPuertosPgSondaPreflight } from './sonda-postgres-preflight';
    import { crearPuertosPostgresSesionControl } from './transporte-postgres-sesion-control';
    
    const maxMensaje = 32 * 1024;
    const clave = [0x454245, 1] as const;
    
    function fallo(): Error {
      return new Error('El canal del control piloto no pudo confirmarse.');
    }
    
    export function objeto(valor: unknown): valor is Record<string, unknown> {
      return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
    }
    
    export async function* mensajesPiloto(entrada: Readable): AsyncGenerator<unknown> {
      entrada.setEncoding('utf8');
      let pendiente = '';
      for await (const fragmento of entrada) {
        if (typeof fragmento !== 'string') throw fallo();
        const lineas = fragmento.split('\n');
        for (let i = 0; i < lineas.length; i++) {
          pendiente += lineas[i];
          if (Buffer.byteLength(pendiente) > maxMensaje) throw fallo();
          if (i === lineas.length - 1) break;
          yield JSON.parse(pendiente) as unknown;
          pendiente = '';
        }
      }
      if (pendiente !== '') throw fallo();
    }
    
    export function escribirPiloto(salida: Writable, mensaje: object): Promise<void> {
      const texto = JSON.stringify(mensaje);
      if (Buffer.byteLength(texto) > maxMensaje) return Promise.reject(fallo());
      return new Promise((resolve, reject) => salida.write(texto + '\n', error => error ? reject(fallo()) : resolve()));
    }
    
    async function identidadLinux(pid: number): Promise<IdentidadProceso> {
      const stat = await readFile(`/proc/${pid}/stat`, 'utf8');
      const campos = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      if (!stat.startsWith(`${pid} (`) || !/^\d+$/.test(campos[19]) || campos[0] === 'Z') throw fallo();
      return { pid, inicio: campos[19] };
    }
    
    const propositos = ['preparacion', 'peticion', 'persistencia', 'limpieza'];
    
    async function ejecutarHijoPiloto() {
      if (!process.send) throw fallo();
      const perdido = new AbortController();
      const enviar = (mensaje: object) => process.send?.(mensaje, error => { if (error) perdido.abort(); });
      process.once('disconnect', () => perdido.abort());
      const configuracion = await new Promise<unknown>((resolve, reject) => {
        process.once('message', resolve);
        perdido.signal.addEventListener('abort', () => reject(fallo()), { once: true });
      });
      if (!objeto(configuracion) || configuracion.tipo !== 'ejecutar' || !objeto(configuracion.solicitud) ||
          !objeto(configuracion.inventario)) throw fallo();
      const solicitud = configuracion.solicitud as unknown as SolicitudParticipante;
      const inventario: InventarioDocker = configuracion.inventario;
      const identidad = await identidadLinux(process.pid);
      const ruta = inventario.ruta;
      if (solicitud.proceso.pid !== identidad.pid || solicitud.proceso.inicio !== identidad.inicio ||
          !ruta || !process.env.DB_PASSWORD) throw fallo();
    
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
      const entrada = { solicitud, entorno: process.env };
      const canal = {
        desconexion: perdido.signal,
        async solicitar() {
          return await autorizar('acreditar') ? { aceptada: true as const, participante: solicitud } : { aceptada: false as const };
        },
      };
      const instalacion: Parameters<typeof import('./caso-piloto-catalogo').ejecutarParticipanteCatalogoPostgres>[4] = {
        contexto: {
          ejecucion: solicitud.ejecucion, participante: String(process.pid),
          destino: solicitud.destino, ruta, usuario: 'origen_test_app',
        },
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
      };
      if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
        const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
        await ejecutarParticipantePedidosPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion,
          () => autorizar('escuchar'));
      } else if (coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
        const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
        await ejecutarParticipanteCatalogoPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion);
      } else throw fallo();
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
      let salidaHijo: Promise<{ exitoso: boolean }> | undefined;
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
            let resultado;
            try {
              const observada = await sonda.observarSesion();
              const catalogo = await sonda.leerCatalogo();
              if (!observada || catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
              resultado = { observada, catalogo };
            } finally {
              if (await sonda.cerrar() !== 'confirmado') throw fallo();
            }
            sondeado = JSON.stringify(inventario);
            return resultado;
          }
          case 'abrir': {
            if (!inventario?.destino || !inventario.ruta || !sondeado ||
              sesion || JSON.stringify(inventario) !== sondeado ||
              inventario.ruta.host !== entorno.DB_HOST || inventario.destino.base !== entorno.DB_NAME) throw fallo();
            sesion = await conectarSesionControl({
              destino: inventario.destino, ruta: inventario.ruta, usuario: 'origen_test_app', password,
            }, crearPuertosPostgresSesionControl(inventario));
            inventarioAcreditado = inventario;
            return { valido: await sesion.validarDestino(inventario.destino), backend: sesion.identidadBackend() };
          }
          case 'bloquear':
            if (!sesion) throw fallo();
            return { propio: await sesion.intentarBloqueo(clave) };
          case 'vigilar':
            if (!sesion) throw fallo();
            await sesion.verificarBloqueo();
            return { vigente: !sesion.perdida.aborted };
          case 'lanzar': {
            if (!sesion || hijo || !inventarioAcreditado?.destino || !objeto(mensaje.plan) ||
                !objeto(mensaje.marca) || !objeto(mensaje.marca.destino) ||
                mensaje.marca.ejecucion !== mensaje.plan.ejecucion ||
                typeof mensaje.marca.revision !== 'string' || !mensaje.marca.revision.trim() ||
                mensaje.marca.destino.instancia !== inventarioAcreditado.destino.instancia ||
                mensaje.marca.destino.base !== inventarioAcreditado.destino.base ||
                !objeto(mensaje.plan.destino) || typeof mensaje.plan.ejecucion !== 'string' ||
                mensaje.plan.ejecucion !== inventarioAcreditado.proyecto || mensaje.plan.modo !== 'test' ||
                mensaje.plan.destino.instancia !== inventarioAcreditado.destino.instancia ||
                mensaje.plan.destino.base !== inventarioAcreditado.destino.base) throw fallo();
            const pedidos = coincideSeleccionPiloto(seleccionPedidosDocker, mensaje.plan.seleccion, mensaje.plan.capacidades);
            if (!pedidos && !coincideSeleccionPiloto(seleccionPilotoDocker, mensaje.plan.seleccion, mensaje.plan.capacidades)) throw fallo();
            const seleccion = pedidos ? seleccionPedidosDocker : seleccionPilotoDocker;
            await sesion.verificarBloqueo();
            const control = sesion;
            const proceso = fork(__filename, ['--participante'], {
              execArgv: ['--import', 'tsx'],
              env: {
                NODE_ENV: 'test', DB_HOST: entorno.DB_HOST, DB_PORT: entorno.DB_PORT,
                DB_NAME: entorno.DB_NAME, DB_USER: entorno.DB_USER, DB_PASSWORD: password,
              },
              stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
            });
            hijo = proceso;
            const desconexion = new AbortController();
            salidaHijo = new Promise(resolve => {
              let salida: { codigo: number | null; senal: NodeJS.Signals | null } | undefined;
              const registrarFin = (codigo: number | null, senal: NodeJS.Signals | null) => {
                if (finHijo) return;
                finHijo = { exitoso: ejecutando && !trabajoBloqueado && codigo === 0 && senal === null };
                resolve(finHijo);
              };
              // No hay pipes de stdio del participante. Si cerramos IPC desde el padre,
              // Node puede omitir close aunque ya haya emitido disconnect y exit.
              proceso.on('error', () => {
                trabajoBloqueado = true;
                if (!proceso.pid) registrarFin(null, null);
              });
              proceso.once('exit', (codigo, senal) => {
                salida = { codigo, senal };
                if (desconexion.signal.aborted) registrarFin(codigo, senal);
              });
              proceso.once('disconnect', () => {
                desconexion.abort();
                if (salida) registrarFin(salida.codigo, salida.senal);
              });
              proceso.once('close', registrarFin);
            });
            control.perdida.addEventListener('abort', () => {
              trabajoBloqueado = true;
              if (proceso.connected) proceso.disconnect();
            }, { once: true });
            if (!proceso.pid || !proceso.connected) throw fallo();
            const identidad = await identidadLinux(proceso.pid);
            const solicitud: SolicitudParticipante = {
              ejecucion: mensaje.plan.ejecucion, destino: inventarioAcreditado.destino, modo: 'test',
              proceso: identidad, seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
            };
            solicitudHijo = solicitud;
            const canal = { etiqueta: String(proceso.pid), desconexion: desconexion.signal };
            let registrado = false;
            let ultimo = 0;
            let turno = Promise.resolve();
            proceso.on('message', (peticion: unknown) => {
              turno = turno.then(async () => {
                if (!objeto(peticion) || peticion.id !== ++ultimo || typeof peticion.proposito !== 'string') throw fallo();
                const proposito = peticion.proposito;
                let autorizado = false;
                if (!trabajoBloqueado && ejecutando && proceso.connected) {
                  const actual = await identidadLinux(identidad.pid);
                  await control.verificarBloqueo();
                  if (actual.inicio === identidad.inicio && !trabajoBloqueado && !control.perdida.aborted) {
                    if (proposito === 'acreditar' && !registrado) {
                      autorizado = acreditarParticipante({
                        marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
                      }, canal, solicitud, {
                        estado: () => 'activo',
                        registrar() { registrado = true; },
                      }).aceptada;
                    } else {
                      autorizado = registrado && (proposito === 'vigencia' || propositos.includes(proposito) ||
                        (pedidos && proposito === 'escuchar'));
                    }
                  }
                }
                if (proceso.connected) proceso.send({ id: peticion.id, autorizado }, error => {
                  if (error) trabajoBloqueado = true;
                });
              }).catch(() => {
                trabajoBloqueado = true;
                if (proceso.connected) proceso.disconnect();
              });
            });
            return { proceso: identidad };
          }
          case 'ejecutar':
            if (!sesion || !hijo?.connected || !solicitudHijo || ejecutando || trabajoBloqueado) throw fallo();
            await sesion.verificarBloqueo();
            ejecutando = true;
            await new Promise<void>((resolve, reject) => hijo?.send(
              { tipo: 'ejecutar', solicitud: solicitudHijo, inventario: inventarioAcreditado },
              error => error ? reject(fallo()) : resolve(),
            ));
            return { iniciado: true };
          case 'estado':
            return { terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true };
          case 'drenar': {
            const exitoObservado = !trabajoBloqueado && finHijo?.exitoso === true;
            trabajoBloqueado = true;
            if (!hijo || !solicitudHijo || !salidaHijo) throw fallo();
            if (hijo.connected) hijo.disconnect();
            drenajeConfirmado = false;
            const reloj = new AbortController();
            try {
              // El RPC del host vence a los 15 segundos. Un hijo que no sale deja
              // el drenaje incierto y permite al controlador atender la salida.
              await Promise.race([salidaHijo, esperar(5000, undefined, { signal: reloj.signal, ref: false })]);
            } finally {
              reloj.abort();
            }
            if (exitoObservado && !sesion?.perdida.aborted) {
              // tsx puede dejar vivo el servicio esbuild del propio control.
              // Su API pide la parada, pero la salida se comprueba en /proc.
              await detenerEsbuild();
              const limite = performance.now() + 500;
              for (;;) {
                const procesos = (await readdir('/proc')).filter(
                  nombre => /^[0-9]+$/.test(nombre) && nombre !== String(process.pid),
                );
                let otros = false;
                for (const pid of procesos) {
                  try {
                    const stat = await readFile('/proc/' + pid + '/stat', 'utf8');
                    const cierre = stat.lastIndexOf(')');
                    const campos = stat.slice(cierre + 2).split(' ');
                    const identidadValida = [
                      stat.startsWith(pid + ' ('),
                      cierre >= pid.length + 2,
                      stat[cierre + 1] === ' ',
                      /^[0-9]+$/.test(campos[19]),
                    ].every(Boolean);
                    // Solo un zombie identificado se considera terminado.
                    if (!identidadValida) {
                      otros = true;
                      break;
                    }
                    if (campos[0] !== 'Z') {
                      otros = true;
                      break;
                    }
                  } catch {
                    otros = true;
                    break;
                  }
                }
                if (!otros) {
                  drenajeConfirmado = true;
                  break;
                }
                if (performance.now() >= limite) break;
                await esperar(25);
              }
            }
            return { confirmado: drenajeConfirmado, proceso: solicitudHijo.proceso };
          }
          case 'catalogo':
            if (!sesion || !drenajeConfirmado) throw fallo();
            catalogoVacio = await sesion.sinOtrosBackends?.() === true;
            return { vacio: catalogoVacio };
          case 'liberar':
            if (!sesion || (hijo && (!drenajeConfirmado || !catalogoVacio))) throw fallo();
            await sesion.liberarBloqueo();
            return { liberado: true };
          case 'cerrar':
            if (!sesion) throw fallo();
            await sesion.cerrar();
            sesion = undefined;
            cerrado = true;
            return { cerrado: true };
          default: throw fallo();
        }
      }
      try {
        for await (const mensaje of mensajesPiloto(entrada)) {
          if (!objeto(mensaje) || mensaje.id !== siguiente++) throw fallo();
          try {
            const resultado = await atender(mensaje);
            await escribirPiloto(salida, { id: mensaje.id, ok: true, resultado });
            if (mensaje.tipo === 'salir') break;
          } catch {
            await escribirPiloto(salida, { id: mensaje.id, ok: false });
            throw fallo();
          }
        }
      } finally {
        if (hijo?.connected) hijo.disconnect();
        if (hijo && !finHijo && hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGTERM');
        if (sesion) await sesion.cerrar().catch(() => { throw fallo(); });
      }
    }
    
    if (require.main === module) {
      const participante = process.argv[2] === '--participante';
      void (participante ? ejecutarHijoPiloto() : servirControlPiloto(process.stdin, process.stdout, process.env)).catch(() => {
        process.stderr.write('No se pudo mantener el control piloto.\n');
        process.exitCode = 1;
      }).finally(() => {
        if (participante && process.connected) process.disconnect();
        process.stdin.destroy();
      });
    }
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:17:- [ ] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:30:- [ ] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
    openspec/changes/adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:5:La ejecución de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantías vigentes durante las operaciones afectadas.
    openspec/changes/adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:10:- **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
    openspec/changes/adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:45:- **WHEN** se integra la adopción de CA-19 y CA-20
    openspec/changes/adopcion-reserva-limpieza-pedidos\proposal.md:3:La corrección de limpieza individual de CA-19 y CA-20 requiere acreditar efectivamente las garantías de exclusividad exigidas por CA-10.
    openspec/changes/adopcion-reserva-limpieza-pedidos\proposal.md:9:- Vincular CA-19 y CA-20 con el proveedor reservado y el participante autorizado.
    openspec/changes/adopcion-reserva-limpieza-pedidos\design.md:9:- Completar la acreditación efectiva de CA-19 y CA-20.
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
    
                        "start":  "node --import tsx src/server.ts",
                        "dev":  "node --import tsx --watch src/server.ts",
            "typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json",
                        "test":  "node --import tsx scripts/test-aggregate.ts test:node",
      "test:node": "node --import tsx --test --test-concurrency=1 tests/productos.test.ts tests/pedidos.test.ts
    tests/auth.test.ts tests/reportes.test.ts tests/autorizacion.test.ts tests/servidor-graphql.test.ts
    tests/sesion.test.ts tests/resenas.test.ts tests/administracion.test.ts tests/reportes-graphql.test.ts
    tests/catalogo-graphql.test.ts tests/administracion-usuarios.test.ts tests/consulta-pedido-detalle.test.ts
    tests/consulta-pedido-http.test.ts tests/consulta-pedido-mesa.test.ts tests/consulta-pedido.test.ts
    tests/crear-pedido.test.ts tests/gestion-pedidos-acceso.test.ts tests/gestion-pedidos-filtros.test.ts
    tests/gestion-pedidos-limites.test.ts tests/gestion-pedidos-mutacion.test.ts
    tests/gestion-pedidos-transiciones.test.ts tests/administracion-productos.test.ts tests/cola-barra-contrato.test.ts
    tests/cola-barra-listado.test.ts tests/limpieza-pedidos-test.test.ts tests/dataloader-pedidos-mesa.test.ts
    tests/dataloader-pedidos-medicion.test.ts tests/dataloader-pedidos-invalidacion.test.ts",
                        "test:vitest":  "vitest run",
                        "test:db":  "node --import tsx scripts/test-db.ts",
                        "test:e2e": "node --import tsx scripts/e2e/comando.ts",
                        "test:seguridad":  "node --import tsx --test --test-concurrency=1 tests/seguridad.test.ts
    tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts tests/seguridad-graphql.test.ts
    tests/seguridad-sesion-graphql.test.ts tests/seguridad-sesion-limite.test.ts tests/seguridad-resenas-graphql.test.ts
    tests/seguridad-administracion-graphql.test.ts tests/seguridad-resenas-rest.test.ts
    tests/seguridad-limites-consulta.test.ts tests/seguridad-sesion-cookies.test.ts
    tests/seguridad-reportes-graphql.test.ts tests/seguridad-reportes-rest.test.ts
    tests/seguridad-administracion-usuarios.test.ts tests/seguridad-administracion-productos.test.ts
    tests/seguridad-csrf-admin-productos.test.ts tests/seguridad-csrf-token-graphql.test.ts
    tests/seguridad-login-tiempo.test.ts tests/seguridad-imagenes-ruta.test.ts tests/seguridad-probar-conexion.test.ts",
                        "test:node:todo":  "node --import tsx --test --test-concurrency=1 \"tests/*.test.ts\"",
                        "test:todo":  "node --import tsx scripts/test-aggregate.ts test:node:todo",
                        "check:security":  "node --import tsx scripts/check-security.ts"
                             "tsx":  "^4.19.2",
                                "vitest":  "5.0.5"
    
    
    ✓ • 379ms

## Activity

    $ Get-Content tests/pedidos.test.ts; Get-Content tests/vitest/reserva-preparacion-pedidos.vitest.test.ts; Get-Content docker-compose.reserva-piloto.yml; Get-Content docs/sesiones/ailen-tdd-cierre-participante-pedidos.md -Tail 85
    import { test, before, after, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { randomBytes } from 'node:crypto';
    import * as db from '../src/db';
    import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
    import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';
    
    describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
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
        const etiopia = await productoPorNombre('Espresso Taza grande EtiopÃ­a'); // $11140
    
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
          throw new Error('CambiÃ³ la evidencia de propiedad antes de la limpieza.');
        }
        await exigirExclusividad();
        const borrado = await cliente.query('DELETE FROM pedidos WHERE id = $1', [id]);
        if (borrado.rowCount !== 1 || !mismoEstado(await leerEstadoPedidos(cliente), antes)) {
          throw new Error('El borrado no restituyÃ³ el estado previo de pedidos e Ã­tems.');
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
      propagarErrores(errores, 'FallÃ³ la limpieza o la reversiÃ³n del pedido.');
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
          errores.push(new Error('Limpieza sin confirmar bajo las garantÃ­as de aislamiento. Puede quedar un residuo.', { cause }));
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
          throw new Error('No se pudo verificar la preparaciÃ³n previa con identidad y privilegios autorizados.', { cause });
        });
        await exigirExclusividad();
        const producto = rows[0];
        if (rows.length !== 1 || !Number.isSafeInteger(producto.id) || producto.id <= 0 ||
          Number(producto.precio) !== 2500) {
          throw new Error('La preparaciÃ³n previa del Muffin de chocolate no estÃ¡ acreditada.');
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
          { omitido: 'mesa', error: 'La mesa no es vÃ¡lida.' },
          { omitido: 'cliente', error: 'El nombre del cliente no es vÃ¡lido.' },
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
    import { expect, it, vi } from 'vitest';
    import { acreditarParticipante, type SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
    import { ejecutarParticipantePedidos } from '../../scripts/testing/participante-pedidos';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    
    const puertosPrueba = vi.hoisted(() => ({ crear: vi.fn(), instalar: vi.fn() }));
    vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({
      crearPoolReservado: puertosPrueba.crear,
      instalarProveedorReservado: puertosPrueba.instalar,
    }));
    
    function preparar() {
      const control = new AbortController();
      const solicitud = {
        ejecucion: 'pedidos-reservados', modo: 'test', proceso: { pid: 19, inicio: '20' },
        destino: { instancia: 'piloto', base: 'origen_test' },
        seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'],
      } as const satisfies SolicitudParticipante;
      const entrada = { solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } };
      const canal = {
        etiqueta: 'canal-propio',
        desconexion: control.signal,
        async solicitar(presentada: SolicitudParticipante) {
          return acreditarParticipante({
            marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
          }, canal, presentada, { estado: () => 'activo', registrar() {} });
        },
      };
      const instalacion: Omit<InstalacionProveedorReservado, 'proposito'> = {
        contexto: {
          ejecucion: solicitud.ejecucion, participante: '19', destino: solicitud.destino,
          ruta: { host: 'db-test', puerto: 5432 }, usuario: 'origen_test_app',
          capacidades: ['peticion', 'preparacion', 'persistencia', 'limpieza'],
        },
        acreditarParticipante: async () => !control.signal.aborted,
        puertos: {
          sesion: { perdida: control.signal, invalidar: () => control.abort(), comprobar: async () => 'vigente' },
          diagnosticar() {}, retenerBarrera() { control.abort(); },
        },
        async adquirir() { throw new Error('La regresiÃ³n no abre conexiones.'); },
      };
      const alta = vi.fn(async () => ({ rowCount: 1, rows: [{ id: 42 }] }));
      const baja = vi.fn(async () => ({ rowCount: 1, rows: [{ id: 42 }] }));
      const end = vi.fn(async () => undefined);
      puertosPrueba.crear.mockImplementation(({ proposito }) => ({
        query: proposito === 'preparacion' ? alta : baja, end,
      }));
      return { entrada, canal, instalacion, control, alta, baja, end };
    }
    
    it('CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar', async () => {
      const f = preparar();
      const autorizarEscucha = vi.fn(async () => false);
      await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha))
        .rejects.toThrow(/ejecuciÃ³n reservada/);
      expect(f.alta).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^INSERT INTO public\.productos/),
        ['Muffin de chocolate', 'pasteleria', true, 2500]);
      expect(f.alta).toHaveBeenCalledBefore(autorizarEscucha);
      expect(f.baja).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('WHERE id = $1 AND nombre = $2'),
        [42, 'Muffin de chocolate', 'pasteleria', true, 2500]);
      expect(f.end).toHaveBeenCalledTimes(3);
    });
    
    it('CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado', async () => {
      const f = preparar();
      f.alta.mockImplementationOnce(async () => {
        f.control.abort();
        return { rowCount: 1, rows: [{ id: 42 }] };
      });
      const autorizarEscucha = vi.fn();
      await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha)).rejects.toThrow();
      expect(autorizarEscucha).not.toHaveBeenCalled();
      expect(f.baja).not.toHaveBeenCalled();
      expect(f.end).toHaveBeenCalledTimes(3);
    });
    services:
      db-test:
        build:
          context: .
          dockerfile: docker/testing/piloto-postgres.Dockerfile
        entrypoint:
          - /bin/sh
          - -ec
          - |
            if [ "$${POSTGRES_PASSWORD}" = "$${DB_PASSWORD}" ]; then
              echo "El administrador y la aplicaciÃ³n requieren claves distintas." >&2
              exit 1
            fi
            exec docker-entrypoint.sh postgres
        environment:
          POSTGRES_DB: origen_test
          POSTGRES_USER: origen_test_admin
          POSTGRES_PASSWORD: "${PILOTO_DB_ADMIN_PASSWORD:?Falta la clave administrativa exclusiva del piloto}"
          POSTGRES_INITDB_ARGS: "--auth-host=scram-sha-256 --auth-local=scram-sha-256"
          DB_PASSWORD: "${PILOTO_DB_PASSWORD:?Falta la clave exclusiva del rol de testing}"
        volumes:
          - datos_piloto:/var/lib/postgresql/data
        networks: [red_piloto]
    
      control-piloto:
        build:
          context: .
          dockerfile: docker/testing/piloto-control.Dockerfile
        working_dir: /piloto
        command: [node, --import, tsx, scripts/testing/control-piloto-docker.ts]
        stdin_open: true
        environment:
          NODE_ENV: test
          DB_HOST: db-test
          DB_PORT: "5432"
          DB_NAME: origen_test
          DB_USER: origen_test_app
          DB_PASSWORD: "${PILOTO_DB_PASSWORD:?Falta la clave exclusiva del rol de testing}"
        depends_on:
          db-test:
            condition: service_started
        networks: [red_piloto]
    
    networks:
      red_piloto:
        driver: bridge
        internal: true
    
    volumes:
      datos_piloto:
        driver: local
        tests/vitest\reserva-preparacion-pedidos.vitest.test.ts
        tests/vitest\reserva-pedidos-node.vitest.test.ts
        tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts
        tests/vitest\reserva-cierre.vitest.test.ts
        tests/vitest\reserva-canal-control-piloto.vitest.test.ts
        âœ“ â€¢ 78ms
    
    ## Activity
    
        $ git diff --check HEAD~1; git status --short --untracked-files=no
         M scripts/testing/control-piloto-docker.ts
         M scripts/testing/entrada-piloto-docker.ts
        âœ“ â€¢ 118ms
    
    ## Activity
    
        $ npm run typecheck
        npm notice run cafeteria-origen@1.0.0 typecheck
        npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
        âœ“ â€¢ 13.22s
    
    ## Activity
    
        $ $pilotoConfig = Join-Path (Get-Location) 'vitest.piloto-green-temporal.mts'
            if (Test-Path -LiteralPath $pilotoConfig) { throw 'Ya existe la configuraciÃ³n temporal' }
            try {
              Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
            import { mergeConfig } from 'vitest/config';
            import base from './vitest.config';
            export default mergeConfig(base, { envFile: false });
            '@
              node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts
              $pilotoExit = $LASTEXITCODE
            } finally {
              Remove-Item -LiteralPath $pilotoConfig
            }
            exit $pilotoExit
    
         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
         Test Files  6 passed (6)
              Tests  66 passed (66)
           Start at  22:36:00
           Duration  13.88s (tests 77%, import 15%, transform 6%, setup 1%)
    
        âœ“ â€¢ 14.84s
    
    ## Assistant
    
    Pasaron las 66 pruebas pertinentes y el typecheck. El controlador ya reconoce la salida tras `exit` y `disconnect`. Si vence el cierre, el host desvincula el adjunto local y el cierre sigue siendo incierto.
    
    ## Activity
    
        $ git add -- scripts/testing/control-piloto-docker.ts scripts/testing/entrada-piloto-docker.ts
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            git commit -m 'feat: acotar el cierre del piloto reservado de pedidos (verde)' -m 'GREEN: 66 regresiones aisladas con Node 22, typecheck y git diff --check. Un cierre incierto desvincula el host del adjunto local y conserva la marca.' -m 'Co-authored-by: Codex <codex@openai.com>'
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            git log -2 --format='%h %s'
            git status --short --untracked-files=no
            Get-ChildItem -Name 'vitest.piloto*'
        [feat/correccion-limpieza-pedidos-test-impl 3767912] feat: acotar el cierre del piloto reservado de pedidos (verde)
         2 files changed, 50 insertions(+), 11 deletions(-)
        3767912 feat: acotar el cierre del piloto reservado de pedidos (verde)
        59da0ef test: reproducir el bloqueo del piloto reservado de pedidos (rojo)
        âœ“ â€¢ 347ms
    
    ## Assistant
    
    Reproduje los dos fallos en Node 22. Cuando el controlador desconecta el IPC, el participante puede emitir `exit` sin emitir `close`. El controlador esperaba solo `close` y seguÃ­a informando `terminado: false` despuÃ©s de que el hijo habÃ­a salido. Por separado, el host rechazaba el cierre al vencer el plazo, pero el adjunto local y sus pipes mantenÃ­an vivo el proceso.
    
    El controlador ahora acepta `close` o la combinaciÃ³n de `exit` y `disconnect` como evidencia de terminaciÃ³n. Si el controlador interrumpiÃ³ el trabajo, incluso una salida con cÃ³digo 0 se registra como fallida. El drenaje tiene un plazo propio y, si vence el cierre del canal, el host se desvincula del adjunto local. La marca se conserva mientras el cierre supervisado siga incierto. Se preservaron el piloto de catÃ¡logo, las selecciones autorizadas y los casos REST con sus aserciones.
    
    | Etapa | Commit | Resultado |
    |---|---|---|
    | RED | `59da0ef` | Las dos regresiones focalizadas fallaron por los motivos observados. |
    | GREEN | `3767912` | Pasaron las 66 pruebas pertinentes, `npm run typecheck` y `git diff --check`. |
    
    La configuraciÃ³n temporal de Vitest se eliminÃ³. La regresiÃ³n provocÃ³ la desconexiÃ³n con una peticiÃ³n IPC invÃ¡lida. El disparador original en WSL2 sigue sin confirmarse y la acreditaciÃ³n real de CA-19 y CA-20 queda pendiente.
    
    Para la validaciÃ³n autorizada, desde la raÃ­z del repositorio en WSL2:
    
    ```bash
    node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad-pedidos.json" "$HOME/.local/state/origen/piloto-reservas" --pedidos-ca19-ca20
    ```
    ✓ • 188ms

## Activity

    $ Get-Content tests/adopcion-reserva-pedidos.ts, tests/helpers.ts, scripts/testing/transporte-postgres-reservado.ts; Get-Content scripts/testing/bootstrap-reserva.ts | Select-Object -Last 120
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
      if (errores.length > 1) throw new AggregateError(errores, 'FallÃ³ el recorrido reservado de pedidos o su cierre.');
      return salida;
    }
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
    
    /** Cuerpo JSON de una peticiÃ³n. */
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
     * catÃ¡logo, los pedidos y el login. Deben quedar en verde ANTES de las
     * correcciones de seguridad y seguir en verde DESPUÃ‰S de ellas.
     *
     * Para que no se rompan al agregar un token anti-CSRF, el helper busca el
     * token si la aplicaciÃ³n ya lo expone y lo manda; si no existe, sigue
     * adelante. Lo mismo con el rate limiting: se hacen pocos intentos fallidos
     * para no chocar con el lÃ­mite.
     */
    
    /** Prepara la base de datos (crea las tablas y carga los datos iniciales). */
    export async function prepararBase(): Promise<void> {
      await inicializarBase();
    }
    
    /** Agente que conserva la cookie de sesiÃ³n entre peticiones. */
    export function agente(): Agente {
      return request.agent(app);
    }
    
    /**
     * Devuelve el token anti-CSRF si la aplicaciÃ³n lo expone.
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
          /* esa ruta no existe: la app todavÃ­a no expone el token */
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
    
    /** Inicia sesiÃ³n con un usuario de prueba. */
    export async function login(agenteHttp: Agente, username: string, password: string) {
      const token = await tokenCsrf(agenteHttp);
      const cuerpo: Cuerpo = { username, password };
      if (token) cuerpo._csrf = token;
      return agenteHttp.post('/api/auth/login').send(cuerpo);
    }
    
    /**
     * Busca un producto del catÃ¡logo por nombre y devuelve su id y su precio.
     * Se usa en los tests para no depender de los ids concretos.
     */
    export async function productoPorNombre(nombre: string): Promise<ProductoConPrecio> {
      const res = await agente().get('/api/productos');
      const productos: ProductoConPrecio[] = res.body.productos || [];
      const encontrado = productos.find((p) => p.nombre === nombre);
      if (!encontrado) throw new Error(`El producto "${nombre}" no estÃ¡ en el catÃ¡logo`);
      return encontrado;
    }
    
    /**
     * Crea un usuario de prueba con una contraseÃ±a conocida y verifica que se
     * pueda iniciar sesiÃ³n con Ã©l.
     *
     * NO depende de las contraseÃ±as de la carga inicial (que los alumnos pueden
     * cambiar) y, sobre todo, NO provoca un login fallido: el rate limiting
     * cuenta los intentos fallidos y bloquearÃ­a el resto de la suite.
     *
     * Para saber en quÃ© formato guarda la app las contraseÃ±as se mira la propia
     * tabla: si algÃºn hash de bcrypt ($2a$ / $2b$ / $2y$) estÃ¡ guardado, la app
     * hashea y se inserta el hash; si no, se inserta el texto plano.
     *
     * En el resultado, `hash` indica si la aplicaciÃ³n guarda las contraseÃ±as hasheadas.
     */
    export async function crearUsuarioDePrueba(username: string, password: string, rol: Rol = 'barista') {
      const { rows: muestra } = await db.query(
        "SELECT password FROM usuarios WHERE password LIKE '$2%' LIMIT 1"
      );
      const usaHash = muestra.length > 0;
    
      let valor = password;
      if (usaHash) {
        valor = await bcrypt.hash(password, 12);
      }
    
      await db.query(
        `INSERT INTO usuarios (username, password, rol, nombre)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
        [username, valor, rol, 'Usuario de prueba']
      );
    
      const res = await login(agente(), username, password);
      const { rows } = await db.query('SELECT id FROM usuarios WHERE username = $1', [username]);
    
      const id: number | null = rows[0] ? rows[0].id : null;
      return { res, id, hash: usaHash };
    }
    
    /** Elimina un usuario de prueba de la base. */
    export async function borrarUsuarioDePrueba(username: string): Promise<void> {
      await db.query('DELETE FROM usuarios WHERE username = $1', [username]);
    }
    
    /**
     * Devuelve la cabecera Set-Cookie cruda de una respuesta, tal cual la manda
     * el servidor (sirve para verificar las banderas de la cookie de sesiÃ³n).
     */
    export function cookieCruda(res: request.Response): string {
      const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
      if (!setCookie || !setCookie.length) return '';
      return setCookie[0];
    }
    
    /**
     * Marca con la que la baterÃ­a de seguridad identifica los datos que crea
     * (pedidos, reseÃ±as). Permite borrarlos al terminar.
     */
    export const MARCA_PRUEBA = '__seguridad__';
    
    /**
     * Borra los datos que creÃ³ la baterÃ­a de seguridad: los pedidos y las reseÃ±as
     * marcados, y los usuarios de prueba (`sec_*`).
     *
     * Esto NO es opcional: sobre la versiÃ³n vulnerable, la baterÃ­a deja pedidos con
     * total negativo y con total `NaN` (el `NaN` arruina cualquier `SUM` de la
     * base y hace fallar los tests funcionales de facturaciÃ³n). La baterÃ­a tiene
     * que dejar la base como la encontrÃ³, asÃ­ que los tests funcionales siguen
     * dando verde despuÃ©s de correr la de seguridad.
     */
    export async function limpiarDatosDePrueba(): Promise<void> {
      await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
      await db.query('DELETE FROM comentarios WHERE autor = $1', [MARCA_PRUEBA]);
      await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_%'");
    }
    import { isIP } from 'node:net';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { PoolClient, QueryResultRow } from 'pg';
    import type { RechazoSqlConfirmado } from '../../src/testing/operaciones-reserva';
    
    const esperaProtocoloMs = 5000;
    
    export async function consultarPostgresReservado<Fila extends QueryResultRow>(
      cliente: PoolClient, sql: string, parametros: readonly unknown[], perdida: AbortSignal,
    ) {
      const conexion = cliente.connection;
      let rechazoServidor: unknown;
      let interrumpida = false;
      let resolverEstado!: (abortada: boolean) => void;
      const estado = new Promise<boolean>(resolve => { resolverEstado = resolve; });
      const registrarRechazo = (error: unknown) => { rechazoServidor = error; };
      const recibirEstado = (mensaje: { status?: string }) => {
        resolverEstado(rechazoServidor !== undefined && mensaje.status === 'E');
      };
      const interrumpir = () => {
        interrumpida = true;
        resolverEstado(false);
      };
      let reloj: ReturnType<typeof setTimeout> | undefined;
    
      // pg rechaza la promesa al procesar ErrorResponse. ReadyForQuery puede
      // llegar despuÃ©s y es el que acredita el estado de esta misma conexiÃ³n.
      conexion.once('errorMessage', registrarRechazo);
      conexion.once('readyForQuery', recibirEstado);
      cliente.once('error', interrumpir);
      cliente.once('end', interrumpir);
      perdida.addEventListener('abort', interrumpir, { once: true });
      try {
        return await cliente.query<Fila>(sql, [...parametros]);
      } catch (error) {
        if (error instanceof Error && error === rechazoServidor && !perdida.aborted && !interrumpida) {
          reloj = setTimeout(interrumpir, esperaProtocoloMs);
          if (await estado && !perdida.aborted && !interrumpida && Object.isExtensible(error)) {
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
    
    // Se ejecuta dentro del participante, con inventario y canal proporcionados por
    // el supervisor. La Ãºnica fachada que ve db.ts es la del proveedor reservado.
    export async function conTransportePostgresReservado(
      inventario: Readonly<InventarioDocker>,
      password: string,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir'>,
      ejecutar: (instalacion: Omit<InstalacionProveedorReservado, 'proposito'>) => Promise<void>,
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
        throw new Error('El destino PostgreSQL del participante no estÃ¡ acreditado.');
      }
      const { Pool: PoolPg } = await import('pg');
      let transporte: InstanceType<typeof PoolPg> | undefined;
      function obtenerTransporte() {
        if (!transporte) {
          transporte = new PoolPg({
            host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
            password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
          });
          transporte.on('error', () => puertos.sesion.invalidar('actividad'));
        }
        return transporte;
      }
      const errores: unknown[] = [];
      try {
        await ejecutar({
          ...instalacion,
          async adquirir() {
            const cliente = await obtenerTransporte().connect();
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
                return consultarPostgresReservado<Fila>(cliente, sql, parametros, puertos.sesion.perdida);
              },
              liberar(descartar) { cliente.release(descartar); },
            };
          },
        });
      } catch (error: unknown) { errores.push(error); }
      try { await transporte?.end(); } catch (error: unknown) {
        errores.push(error);
        try { puertos.retenerBarrera('cierre'); } catch (retencion: unknown) { errores.push(retencion); }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'Fallaron el participante y el drenaje de PostgreSQL.');
    }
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
        // La guarda tambiÃ©n puede ceder el control mientras se instala.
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
    ✓ • 264ms

## Activity

    $ rg -n 'setInterval|setTimeout|startStandalone|\.start\(|\.listen\(|unref|pool.end' src/app.ts src/middleware src/db.ts src/graphql src/services src/testing; Get-Content src/app.ts; Get-Content src/db.ts
    src/testing\servidor.ts:51:      app.listen(config.port, host === 'db-test' ? '0.0.0.0' : '127.0.0.1');
    src/services\conexion.service.ts:43:    const temporizador = setTimeout(() => {
    import fs from 'fs';
    import path from 'path';
    import express from 'express';
    import type { ErrorRequestHandler, Express } from 'express';
    import helmet from 'helmet';
    import { expressMiddleware } from '@apollo/server/express4';
    
    import config from './config';
    import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
    import authRoutes from './routes/auth.routes';
    import productosRoutes from './routes/productos.routes';
    import pedidosRoutes from './routes/pedidos.routes';
    import reportesRoutes from './routes/reportes.routes';
    import comentariosRoutes from './routes/comentarios.routes';
    import adminRoutes from './routes/admin.routes';
    import debugRoutes from './routes/debug.routes';
    import { crearContexto } from './graphql/contexto';
    import { resolvers } from './graphql/resolvers';
    import { errorConMensajeFijo } from './graphql/seguridad';
    import { crearServidor } from './graphql/servidor';
    import type { ResolversGraphQL } from './graphql/servidor';
    
    /**
     * Esquema y resolvers de /graphql (design, secciÃ³n 2). Sin opciones se usa el
     * esquema real; los tests pasan un esquema chico propio.
     */
    export interface OpcionesGraphQL {
      typeDefs?: string;
      resolvers?: ResolversGraphQL;
    }
    
    /** Esquema real. La ruta es relativa a este archivo, no al directorio de trabajo. */
    const RUTA_ESQUEMA = path.join(__dirname, 'graphql', 'schema.graphql');
    
    // Montado en /graphql, donde la ruta relativa del endpoint es "/".
    const manejarExcesoGraphQL: ErrorRequestHandler = (err: unknown, req, res, next) => {
      if (
        req.method === 'POST' && req.path === '/' &&
        typeof err === 'object' && err !== null &&
        'type' in err && err.type === 'entity.too.large' &&
        'status' in err && err.status === 413
      ) {
        res.status(413).json({ errors: [errorConMensajeFijo('BAD_USER_INPUT')] });
        return;
      }
      next(err);
    };
    
    /**
     * Crea la app de Express con /graphql y las rutas REST (design, secciÃ³n 1).
     * Es sÃ­ncrona: Apollo arranca en segundo plano dentro de crearServidor.
     */
    export function crearApp(opciones: OpcionesGraphQL = {}): Express {
      const typeDefs = opciones.typeDefs ?? fs.readFileSync(RUTA_ESQUEMA, 'utf8');
      const servidor = crearServidor({ typeDefs, resolvers: opciones.resolvers ?? resolvers });
    
      const app = express();
    
      /**
       * FALLA â€” Ajustes de configuraciÃ³n (OWASP A05:2021)
       *
       * Faltan:
       *  - helmet (cabeceras de seguridad: CSP, X-Content-Type-Options, HSTS...)
       *  - lÃ­mite de tamaÃ±o del cuerpo mÃ¡s estricto por ruta
       *  - rate limiting global
       *  - polÃ­tica de CORS restringida al propio origen
       *  - helmet CSP ademÃ¡s sirve como capa extra frente al XSS
       */
      app.use(
        helmet({
          contentSecurityPolicy: {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
              formAction: ["'self'"],
            },
          },
        })
      );
    
      // /graphql va antes del parser global: body-parser no vuelve a leer un cuerpo
      // ya leÃ­do, asÃ­ que el lÃ­mite que vale es el del primer parser.
      app.use(
        '/graphql',
        express.json({ limit: '100kb' }),
        manejarExcesoGraphQL,
        expressMiddleware(servidor, { context: crearContexto })
      );
    
      app.use(express.json({ limit: '1mb' }));
      app.use(express.urlencoded({ extended: true }));
    
      // Archivos subidos por el panel de administraciÃ³n.
      app.use('/uploads', express.static(config.uploadsDir));
    
      // Sitio web estÃ¡tico
      app.use(express.static(path.join(__dirname, 'public')));
    
      // --- API --------------------------------------------------------------------
      app.get('/api/salud', (req, res) => {
        res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
      });
    
      app.use('/api/auth', authRoutes);
      app.use('/api/productos', productosRoutes);
      app.use('/api/pedidos', pedidosRoutes);
      app.use('/api/reportes', reportesRoutes);
      app.use('/api/comentarios', comentariosRoutes);
      app.use('/api/admin', adminRoutes);
      app.use('/api/_diagnostico', debugRoutes);
    
      app.use('/api', rutaNoEncontrada);
    
      app.use(manejadorErrores);
    
      return app;
    }
    
    /** La app real: la usan src/server.ts y los tests. */
    export default crearApp();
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
     * @param params Valores de los parÃ¡metros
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
    ✓ • 147ms

## Activity

    $ rg -n 'registerHooks|tsx.*(Node|loader|test|run\()|NODE_TEST_CONTEXT' docs/sesiones/ailen-tdd-perfil-docker-pedidos.md | Select-Object -Last 35; Get-Content docker/testing/piloto-control.Dockerfile; Get-Content node_modules/supertest/lib/agent.js; Get-Content node_modules/supertest/lib/test.js | Select-Object -First 150
    2149:    scripts/testing/entrada-piloto-docker.ts:456:    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    2152:    docs/base-testing.md:182:node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad.json" "$HOME/.local/state/origen/piloto-reservas"
    3437:        console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    3594:    node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad.json" "$HOME/.local/state/origen/piloto-reservas"
    4022:        console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    5196:    $ Get-Content tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts | Select-Object -Skip 260 -First 178; Get-Content scripts/testing/bootstrap-reserva.ts | Select-Object -Skip 132 -First 69; rg -n 'NODE_ENV|NODE_TEST_CONTEXT|typecheck|supertest' package.json; rg -n 'const|if' src/graphql/servidor.ts | Select-Object -Last 25
    5467:    $ rg -n 'async function leerEstado|interface|type Estado|function altaPropia' tests/pedidos.test.ts; Get-Content tests/pedidos.test.ts | Select-Object -Skip 121 -First 60; Get-Content tsconfig.vitest.json; rg -n 'NODE_TEST_CONTEXT|NODE_OPTIONS' scripts/testing/bootstrap-reserva.ts; rg -n 'actualiza|volumen|muffin' docs/base-testing.md
    5618:        command: [node, --import, tsx, scripts/testing/control-piloto-docker.ts]
    6284:    -    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    6287:    +    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20]');
    6414:    -    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    6417:    +    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20]');
    7009:      await promisify(execFile)(process.execPath, ['--import', 'tsx', 'tests/vitest/fixtures/pedidos-runner.ts'], {
    7026:    Error: Command failed: C:\nvm4w\nodejs\node.exe --import tsx tests/vitest/fixtures/pedidos-runner.ts
    7136:    $ node -e "const s=require('node:fs').readFileSync('node_modules/tsx/dist/client-XItNFmsq.cjs','utf8'); console.log(s.slice(0,650))"; rg -n 'const rutaSuite|plan.capacidades|configurado' scripts/testing/supervisor-piloto-docker.ts
    7165:    -  await promisify(execFile)(process.execPath, ['--import', 'tsx', 'tests/vitest/fixtures/pedidos-runner.ts'], {
    7169:    +    const { registerHooks } = require('node:module');
    7172:    +    registerHooks({
    7208:        const { registerHooks } = require('node:module');
    7211:        registerHooks({
    7294:        const { registerHooks } = require('node:module');
    7297:        registerHooks({
    7369:         registerHooks({
    7631:    +node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad-pedidos.json" "$HOME/.local/state/origen/piloto-reservas" --pedidos-ca19-ca20
    8454:node --import tsx scripts/testing/entrada-piloto-docker.ts \
    FROM node:22-alpine
    
    WORKDIR /piloto
    COPY package.json package-lock.json tsconfig.json ./
    RUN npm ci --no-audit --no-fund
    
    COPY src ./src
    COPY scripts/testing ./scripts/testing
    COPY tests/integration/catalogo-variedades.integration.test.ts ./tests/integration/catalogo-variedades.integration.test.ts
    COPY tests/adopcion-reserva-pedidos.ts tests/helpers.ts tests/pedidos.test.ts ./tests/
    
    USER node
    'use strict';
    
    /**
     * Module dependencies.
     */
    
    const { agent: Agent } = require('superagent');
    const methods = require('methods');
    const http = require('http');
    let http2;
    try {
      http2 = require('http2'); // eslint-disable-line global-require
    } catch (_) {
      // eslint-disable-line no-empty
    }
    const Test = require('./test.js');
    
    /**
     * Initialize a new `TestAgent`.
     *
     * @param {Function|Server} app
     * @param {Object} options
     * @api public
     */
    
    function TestAgent(app, options = {}) {
      if (!(this instanceof TestAgent)) return new TestAgent(app, options);
    
      const agent = new Agent(options);
      Object.assign(this, agent);
    
      this._options = options;
    
      if (typeof app === 'function') {
        if (options.http2) {
          if (!http2) {
            throw new Error(
              'supertest: this version of Node.js does not support http2'
            );
          }
          app = http2.createServer(app); // eslint-disable-line no-param-reassign
        } else {
          app = http.createServer(app); // eslint-disable-line no-param-reassign
        }
      }
      this.app = app;
    }
    
    /**
     * Inherits from `Agent.prototype`.
     */
    
    Object.setPrototypeOf(TestAgent.prototype, Agent.prototype);
    
    // Preserve the original query method before overriding HTTP methods
    const originalQuery = Agent.prototype.query;
    
    // set a host name
    TestAgent.prototype.host = function(host) {
      this._host = host;
      return this;
    };
    
    // override HTTP verb methods
    methods.forEach(function(method) {
      // Skip 'query' method to prevent overwriting superagent's query functionality
      if (method === 'query') {
        return;
      }
    
      TestAgent.prototype[method] = function(url, fn) { // eslint-disable-line no-unused-vars
        const req = new Test(this.app, method.toUpperCase(), url);
        if (this._options.http2) {
          req.http2();
        }
    
        if (this._host) {
          req.set('host', this._host);
        }
    
        req.on('response', this._saveCookies.bind(this));
        req.on('redirect', this._saveCookies.bind(this));
        req.on('redirect', this._attachCookies.bind(this, req));
        this._setDefaults(req);
        this._attachCookies(req);
    
        return req;
      };
    });
    
    // Restore the original query method
    TestAgent.prototype.query = originalQuery;
    
    TestAgent.prototype.del = TestAgent.prototype.delete;
    
    /**
     * Expose `Agent`.
     */
    
    module.exports = TestAgent;
    'use strict';
    
    /**
     * Module dependencies.
     */
    
    const { inspect } = require('util');
    const http = require('http');
    const { STATUS_CODES } = require('http');
    const { Server } = require('tls');
    const { deepStrictEqual } = require('assert');
    const { Request } = require('superagent');
    let http2;
    try {
      http2 = require('http2'); // eslint-disable-line global-require
    } catch (_) {
      // eslint-disable-line no-empty
    }
    
    /** @typedef {import('superagent').Response} Response */
    
    // Tracks only servers started by SuperTest.  WeakMap keeps the bookkeeping
    // private and lets user-owned servers remain untouched.
    const serverStates = new WeakMap();
    
    /**
     * Starts listening on `server` and tracks it as started by SuperTest.
     *
     * @param {Server} server
     * @return {Object} state
     * @api private
     */
    function startServer(server) {
      const state = {
        pending: 0,
        listening: false,
        closing: false,
        error: null,
        waiting: [],
        reopen: []
      };
    
      function settle(err) {
        server.removeListener('listening', onListening);
        server.removeListener('error', onError);
        server.removeListener('close', onClose);
        state.listening = !err;
        state.error = err;
        const waiting = state.waiting;
        state.waiting = [];
        waiting.forEach(function (callback) {
          callback(err);
        });
      }
      function onListening() {
        settle(null);
      }
      function onError(err) {
        settle(err);
      }
      function onClose() {
        settle(new Error('SuperTest server closed before listening'));
      }
    
      serverStates.set(server, state);
      server.once('listening', onListening);
      server.once('error', onError);
      server.once('close', onClose);
      // Bind to the same address the client connects to. A wildcard bind can
      // share its port with another process's 127.0.0.1 listener on macOS,
      // and the request would then reach that process instead.
      server.listen(0, '127.0.0.1');
      return state;
    }
    
    /**
     * Holds `server` open for one request and calls `fn(err, release)` once it
     * is listening. A server that is not listening is started, and one SuperTest
     * is still closing is started again after the close. `release(done)` closes
     * the server after its last hold, then calls `done`. A server its caller
     * started is left alone, and `release` is then `null`.
     *
     * @param {Server} server
     * @param {Function} fn
     * @api private
     */
    function holdServer(server, fn) {
      let state = serverStates.get(server);
    
      // The caller closed a server SuperTest started, so start it again.
      if (state && state.listening && !state.closing && !server.address()) {
        serverStates.delete(server);
        state = undefined;
      }
    
      if (state && state.closing) {
        state.reopen.push(function () {
          holdServer(server, fn);
        });
        return;
      }
    
      if (!state) {
        if (server.address()) return fn(null, null);
        state = startServer(server);
      }
    
      state.pending += 1;
      const release = function (done) {
        state.pending -= 1;
        if (state.pending > 0 || serverStates.get(server) !== state) return done();
    
        if (!state.listening || !server.address()) {
          serverStates.delete(server);
          return done();
        }
    
        state.closing = true;
        server.close(function () {
          serverStates.delete(server);
          // Restart for waiting requests first, so a callback that throws in
          // done() cannot strand them.
          state.reopen.forEach(function (reopen) {
            reopen();
          });
          done();
        });
      };
    
      if (state.listening || state.error) return fn(state.error, release);
      state.waiting.push(function (err) {
        fn(err, release);
      });
    }
    
    class Test extends Request {
      /**
       * Initialize a new `Test` with the given `app`,
       * request `method` and `path`.
       *
       * @param {Server} app
       * @param {String} method
       * @param {String} path
       * @api public
       */
      constructor (app, method, path, optHttp2) {
        super(method.toUpperCase(), path);
    
        if (typeof app === 'function') {
          if (optHttp2) {
    ✓ • 241ms

## Activity

    $ Get-Content docs/sesiones/ailen-tdd-perfil-docker-pedidos.md | Select-Object -Skip 7016 -First 153; Get-Content src/graphql/servidor.ts; rg -n 'end\(|liberar' src/testing/proveedor-conexiones-reservadas.ts
    
         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
         â¯ tests/vitest/reserva-pedidos-node.vitest.test.ts (1 test | 1 failed) 263ms
           Ã— CA-19/CA-20: Node ejecuta los casos originales y omite los cinco histÃ³ricos y sus hooks 262ms
    
        âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯ Failed Tests 1 âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯
    
         FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: Node ejecuta los casos originales y omite los cinco histÃ³ricos y sus hooks
        Error: Command failed: C:\nvm4w\nodejs\node.exe --import tsx tests/vitest/fixtures/pedidos-runner.ts
        node:os:306
            throw new ERR_SYSTEM_ERROR(ctx);
                  ^
    
        SystemError [ERR_SYSTEM_ERROR]: A system error occurred: uv_os_get_passwd returned ENOMEM (not enough memory)
            at Object.userInfo (node:os:306:11)
            at Object.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\node_modules\tsx\dist\client-XItNFmsq.cjs:1:198)
            at Module._compile (node:internal/modules/cjs/loader:1781:14)
            at Object..js (node:internal/modules/cjs/loader:1913:10)
            at Module.load (node:internal/modules/cjs/loader:1505:32)
            at Function._load (node:internal/modules/cjs/loader:1309:12)
            at wrapModuleLoad (node:internal/modules/cjs/loader:254:19)
            at Module.require (node:internal/modules/cjs/loader:1527:12)
            at require (node:internal/modules/helpers:147:16)
            at Object.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\node_modules\tsx\dist\register-B1c7OH6V.cjs:1:317) {
          code: 'ERR_SYSTEM_ERROR',
          info: {
            errno: -4057,
            code: 'ENOMEM',
            message: 'not enough memory',
            syscall: 'uv_os_get_passwd'
          },
          errno: [Getter/Setter],
          syscall: [Getter/Setter]
        }
    
        Node.js v22.23.3
    
         â¯ Object.<anonymous> node_modules/tsx/dist/client-XItNFmsq.cjs:1:198
    
        âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯[1/1]âŽ¯
    
    
         Test Files  1 failed (1)
              Tests  1 failed (1)
           Start at  21:38:00
           Duration  596ms (tests 77%, transform 10%, setup 6%, import 3%, worker 3%)
    
        âœ— (1) â€¢ 1.38s
    
    ## Activity
    
        $ npm.cmd run typecheck; git diff --check
        npm notice run cafeteria-origen@1.0.0 typecheck
        npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
        warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
        âœ“ â€¢ 10.96s
    
    ## Activity
    
        $ node -p "require('./package.json').type"; node -p "require.resolve('ts-node/register/transpile-only')"; node -e "console.log(require('node:os').userInfo().uid)"; rg -n 'Cannot|error TS' tsconfig.json
        undefined
        node:internal/modules/cjs/loader:1433
          throw err;
          ^
    
        Error: Cannot find module 'ts-node/register/transpile-only'
        Require stack:
        - D:\Programas\Programas\Programacion VI\trabajo-practico-4\[eval]
            at Function._resolveFilename (node:internal/modules/cjs/loader:1430:15)
            at Function.resolve (node:internal/modules/helpers:157:19)
            at [eval]:1:9
            at runScriptInThisContext (node:internal/vm:209:10)
            at node:internal/process/execution:446:12
            at [eval]-wrapper:6:24
            at runScriptInContext (node:internal/process/execution:444:60)
            at evalFunction (node:internal/process/execution:279:30)
            at evalTypeScript (node:internal/process/execution:291:3)
            at node:internal/main/eval_string:74:3 {
          code: 'MODULE_NOT_FOUND',
          requireStack: [
            'D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\[eval]'
          ]
        }
    
        Node.js v22.23.3
        node:os:306
            throw new ERR_SYSTEM_ERROR(ctx);
            ^
    
        SystemError [ERR_SYSTEM_ERROR]: A system error occurred: uv_os_get_passwd returned ENOMEM (not enough memory)
            at Object.userInfo (node:os:306:11)
            at [eval]:1:32
            at runScriptInThisContext (node:internal/vm:209:10)
            at node:internal/process/execution:446:12
            at [eval]-wrapper:6:24
            at runScriptInContext (node:internal/process/execution:444:60)
            at evalFunction (node:internal/process/execution:279:30)
            at evalTypeScript (node:internal/process/execution:291:3)
            at node:internal/main/eval_string:74:3 {
          code: 'ERR_SYSTEM_ERROR',
          info: {
            errno: -4057,
            code: 'ENOMEM',
            message: 'not enough memory',
            syscall: 'uv_os_get_passwd'
          },
          errno: [Getter/Setter],
          syscall: [Getter/Setter]
        }
    
        Node.js v22.23.3
        âœ— (1) â€¢ 172ms
    
    ## Activity
    
        $ node -e "const s=require('node:fs').readFileSync('node_modules/tsx/dist/client-XItNFmsq.cjs','utf8'); console.log(s.slice(0,650))"; rg -n 'const rutaSuite|plan.capacidades|configurado' scripts/testing/supervisor-piloto-docker.ts
        "use strict";var m=Object.defineProperty;var t=(e,n)=>m(e,"name",{value:n,configurable:!0});var h=require("node:net"),p=require("node:path"),a=require("node:os");const{geteuid:f}=process,P=f?f():a.userInfo().username,u=p.join(a.tmpdir(),`tsx-${P}`),v=process.platform==="win32",B=t(e=>{const n=p.join(u,`${e}.pipe`);return v?`\\\\?\\pipe\\${n}`:n},"getPipePath");let r=[];const l=t(()=>new Promise(e=>{const n=B(process.ppid),o=h.createConnection(n,()=>{e(t(g=>{const c=Buffer.from(JSON.stringify(g)),i=Buffer.alloc(4);i.writeInt32BE(c.length,0),o.write(Buffer.concat([i,c]))},"sendToParent"))});o.on("error",()=>{e()}),o.unref()}),"connectToServer")
        123:  const rutaSuite = seleccionAprobada.archivo;
        128:    !coincideSeleccionPiloto(seleccionAprobada, plan.seleccion, plan.capacidades)) {
        220:    capacidades: Object.freeze([...plan.capacidades]),
        222:  let configurado: Awaited<ReturnType<PuertosSupervisorPilotoDocker['participante']>>;
        226:    configurado = await puertos.participante(Object.freeze({ marca, sesion, solicitud: asignacion }));
        227:    proceso = Object.freeze({ ...configurado.proceso });
        242:    const canal = configurado.efectos.canal;
        248:        await configurado.efectos.instalarGuarda(participante);
        258:          await configurado.efectos.cargarSuite(seleccion);
        267:    const entrada = { entorno: configurado.entorno, solicitud: contexto.solicitud };
        âœ“ â€¢ 159ms
    
    ## Activity
    
        file changes: Completed Â· 2 changes
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
        @@ -92,2 +92,3 @@
           assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
        +  console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histÃ³rico omitido');
         }).catch(error => {
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
        @@ -2,8 +2,30 @@
         import { promisify } from 'node:util';
        -import { it } from 'vitest';
        +import { expect, it } from 'vitest';
    
         it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco histÃ³ricos y sus hooks', async () => {
        -  await promisify(execFile)(process.execPath, ['--import', 'tsx', 'tests/vitest/fixtures/pedidos-runner.ts'], {
        -    timeout: 10_000,
        -  });
        +  const { stdout } = await promisify(execFile)(process.execPath, ['--eval', `
        +    const { registerHooks } = require('node:module');
    import { ApolloServer } from '@apollo/server';
    import type { ApolloServerOptionsWithTypeDefs } from '@apollo/server';
    import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
    
    import config from '../config';
    import type { Contexto } from './contexto';
    import { MAXIMA_PROFUNDIDAD, maximaProfundidad } from './maximaProfundidad';
    import { MAXIMO_ALIAS, maximoAlias } from './maximoAlias';
    import { MAXIMO_COSTO, maximoCosto } from './maximoCosto';
    import { formatError } from './seguridad';
    
    /**
     * Servidor Apollo de la API GraphQL (change servidor-graphql, design secciÃ³n 1).
     *
     * Recibe el esquema y los resolvers por parÃ¡metro: la app real usa los de
     * src/graphql/ y los tests usan un esquema chico propio (design, secciÃ³n 2).
     */
    
    /**
     * Resolvers que acepta `ApolloServer<Contexto>`. Se derivan de las opciones de
     * Apollo para no escribir `any` ni importar `@graphql-tools/schema`, que es
     * una dependencia transitiva.
     */
    export type ResolversGraphQL = NonNullable<ApolloServerOptionsWithTypeDefs<Contexto>['resolvers']>;
    
    export interface OpcionesServidor {
      typeDefs: string;
      resolvers: ResolversGraphQL;
    }
    
    /**
     * Crea el servidor y lo arranca en segundo plano. `expressMiddleware` espera a
     * que termine el arranque antes de atender la primera peticiÃ³n. Si el arranque
     * falla, el detalle queda en el log y cada peticiÃ³n responde un error que pasa
     * por `formatError` (design, secciÃ³n 1).
     *
     * Un error en el esquema o en los resolvers lo lanza el constructor, asÃ­ que
     * se detecta al crear la app y no en la primera peticiÃ³n.
     */
    export function crearServidor({ typeDefs, resolvers }: OpcionesServidor): ApolloServer<Contexto> {
      const servidor = new ApolloServer<Contexto>({
        typeDefs,
        resolvers,
        formatError, // dec. 30, 31 y 34
        csrfPrevention: true, // default en Apollo 4; explÃ­cito (falla 8)
        allowBatchedHttpRequests: false, // default en Apollo 4; explÃ­cito (CA-16)
        includeStacktraceInErrorResponses: false, // explÃ­cito (CA-12)
        introspection: config.nodeEnv !== 'production', // dec. 38 (falla 25)
        validationRules: [
          maximoAlias(MAXIMO_ALIAS), // dec. 36 (CA-14 y CA-15)
          maximaProfundidad(MAXIMA_PROFUNDIDAD), // dec. 49 (falla 27)
        ],
        plugins: [
          ApolloServerPluginLandingPageDisabled(), // sin Sandbox (falla 25)
          maximoCosto(MAXIMO_COSTO), // dec. 49 (falla 28)
        ],
      });
    
      servidor.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests();
      return servidor;
    }
    17:  liberar(descartar: boolean): void;
    124:    function liberarUnaVez(descartar: boolean): void {
    133:        finally { efectivo.liberar(true); }
    136:      efectivo.liberar(descartar || descartarAlCerrar || perdida.aborted);
    139:    function liberarDesdeFachada(): void {
    141:        liberarUnaVez(false);
    152:      if (!activa) liberarDesdeFachada();
    170:        if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
    214:            liberarDesdeFachada();
    243:    async end() {
    ✓ • 179ms

## Activity

    $ node -e "for(const [k,v] of Object.entries(process.binding('natives'))) if(k.startsWith('internal/test_runner/') && /process\.(send|connected|disconnect)|NODE_TEST_CONTEXT|beforeExit/.test(v)) console.log(k, v.split('\n').flatMap((l,i)=>/process\.(send|connected|disconnect)|NODE_TEST_CONTEXT|beforeExit/.test(l)?[(i+1)+' '+l]:[]).join('\n'))"; Get-Content src/testing/proveedor-conexiones-reservadas.ts | Select-Object -Skip 185 -First 80; Get-Content tests/vitest/reserva-canal-control-piloto.vitest.test.ts | Select-Object -Last 150
    internal/test_runner/harness 227     process.removeListener('beforeExit', exitHandler);
    241   process.on('beforeExit', exitHandler);
    internal/test_runner/runner 368     const env = { __proto__: null, ...process.env, NODE_TEST_CONTEXT: 'child-v8' };
    710     if (process.env.NODE_TEST_CONTEXT !== undefined) {
    internal/test_runner/utils 199   const isChildProcess = process.env.NODE_TEST_CONTEXT === 'child';
    200   const isChildProcessV8 = process.env.NODE_TEST_CONTEXT === 'child-v8';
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
              if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operaciÃ³n reservada.', { cause: causa });
              if (estado.estado !== 'confirmada' || resultado === undefined) throw new Error('La operaciÃ³n reservada fue rechazada.');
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
            throw new Error('La conexiÃ³n reservada requiere SQL y parÃ¡metros mediante promesas.');
          }
          const valores = [...parametros];
          const prestado = await adquirir('pool-directo');
          return prestado.query<Fila>(sql, valores);
        },
        async connect() {
          if (arguments.length !== 0) throw new Error('La conexiÃ³n reservada requiere prÃ©stamos mediante promesas.');
          return adquirir('prestamo');
        },
        async end() {
          cerrado = true;
          await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
        },
      });
    
      // db.ts conserva el tipo histÃ³rico de pg. La fachada reservada solo ofrece los
      // mÃ©todos anteriores y el emisor local, sin exponer el cliente ni su transporte.
      return fachada as unknown as Pool;
    }
          process.send({ id: 1, proposito: null });
        });
      `], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
      const salida = once(hijo, 'exit');
      dobles.fork.mockReturnValue(hijo);
      dobles.proc.mockResolvedValue(`${hijo.pid} (node) S ${'0 '.repeat(18)}9876 0`);
      const inventarioPiloto = { ...inventario, proyecto: 'pedidos' };
      dobles.sonda.mockResolvedValue({
        observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
        leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
        cerrar: async () => 'confirmado',
      });
      dobles.sesion.mockResolvedValue({
        perdida: new AbortController().signal,
        validarDestino: async () => true,
        identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
        verificarBloqueo: async () => undefined,
        cerrar: async () => undefined,
      });
      const c = preparar();
      const canal = await conectarCanalControlPiloto(c.proceso, undefined, async () => {}, async () => true);
      try {
        await canal.abrirSonda({
          inventario: inventarioPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true,
        });
        const sesion = await canal.conectarControl(perfil, inventarioPiloto);
        const marca = { destino, ejecucion: 'pedidos', revision: 'revision' };
        const solicitud = { ejecucion: marca.ejecucion, destino, modo: 'test' as const,
          capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker), seleccion: [seleccionPedidosDocker.archivo] };
        const asignado = await canal.participante({ marca, sesion, solicitud });
        const resultado = asignado.efectos.cargarSuite(solicitud.seleccion).catch((error: unknown) => error);
        expect(await salida).toEqual([0, null]);
        const reloj = AbortSignal.timeout(1000);
        const observado = await Promise.race([resultado, once(reloj, 'abort').then(() => 'sigue pendiente')]);
        expect(observado).toEqual(expect.objectContaining({ message: expect.stringContaining('FallÃ³ la selecciÃ³n') }));
        const drenaje = canal.drenaje({ marca, sesion, solicitud: { ...solicitud, proceso: asignado.proceso } });
        await expect(drenaje.bloquearTrabajo()).resolves.toBe('incierto');
        expect(dobles.detenerEsbuild).not.toHaveBeenCalled();
      } finally {
        if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGKILL');
        await canal.cerrarCanal();
      }
    }, 12_000);
    
    it('CA-13: el vencimiento del cierre desvincula al host de un adjunto que sigue vivo', async () => {
      const proceso = spawn(process.execPath, ['-e', `
        const lineas = require('node:readline').createInterface({ input: process.stdin });
        lineas.on('line', linea => {
          const { id, tipo } = JSON.parse(linea);
          const resultado = tipo === 'inicio' ? { listo: true } : { fin: true };
          process.stdout.write(JSON.stringify({ id, ok: true, resultado }) + '\\n');
        });
        setInterval(() => {}, 1000);
      `], { stdio: 'pipe' });
      const unref = vi.spyOn(proceso, 'unref');
      try {
        const canal = await conectarCanalControlPiloto(proceso);
        await expect(canal.cerrarCanal()).rejects.toThrow(/canal del control/);
        expect(unref).toHaveBeenCalledOnce();
        expect(proceso.stdout.destroyed && proceso.stderr.destroyed).toBe(true);
      } finally {
        proceso.kill('SIGKILL');
      }
    }, 15_000);
    
    it.each([
      { escenario: 'el auxiliar se cierra', estado: 'sale', confirmado: true },
      { escenario: 'persiste un PID activo', estado: 'S', confirmado: false },
      { escenario: 'solo queda un zombie', estado: 'Z', confirmado: true },
      { escenario: 'el estado es desconocido', estado: '?', confirmado: false },
      { escenario: 'no se puede leer el estado', estado: 'error', confirmado: false },
      { escenario: 'el PID no coincide', estado: 'incompatible', confirmado: false },
      { escenario: 'queda un zombie y otro proceso activo', estado: 'mixto', confirmado: false },
    ])('CA-4/CA-13: verifica el drenaje si $escenario', async ({ confirmado, estado }) => {
      const c = preparar();
      const hijo = Object.assign(new EventEmitter(), {
        pid: 777, connected: true, exitCode: null, signalCode: null,
        send: vi.fn((mensaje: { tipo?: string; autorizado?: boolean }, callback: (error: Error | null) => void) => {
          callback(null);
          if (mensaje.tipo === 'ejecutar') queueMicrotask(() => hijo.emit('message', { id: 1, proposito: 'acreditar' }));
          if (mensaje.autorizado === true) queueMicrotask(() => {
            hijo.connected = false;
            hijo.emit('disconnect');
            hijo.emit('close', 0, null);
          });
        }),
      });
      dobles.fork.mockReturnValue(hijo);
      dobles.proc.mockImplementation(async (ruta: string) => {
        if (ruta === '/proc/777/stat') {
          return `777 (node) S ${'0 '.repeat(18)}9876 0`;
        }
        if (ruta === '/proc/888/stat') {
          if (estado === 'error') throw new Error('Lectura no confirmada');
          const pid = estado === 'incompatible' ? 999 : 888;
          const actual = estado === 'mixto' ? 'Z' :
            estado === 'sale' || estado === 'incompatible' ? 'S' : estado;
          return `${pid} (esbuild) ${actual} ${'0 '.repeat(18)}9877 0`;
        }
        if (ruta === '/proc/889/stat' && estado === 'mixto') {
          return `889 (node) S ${'0 '.repeat(18)}9878 0`;
        }
        throw new Error('PID desconocido');
      });
      dobles.procesos.mockResolvedValue([
        String(process.pid), '888', 'sys',
        ...(estado === 'mixto' ? ['889'] : []),
      ]);
      dobles.detenerEsbuild.mockImplementation(async () => {
        if (estado === 'sale') dobles.procesos
          .mockResolvedValueOnce([String(process.pid), '888', 'sys'])
          .mockResolvedValue([String(process.pid), 'sys']);
      });
      const destinoPiloto = { ...inventario, proyecto: 'ejecucion' };
      dobles.sonda.mockResolvedValue({
        observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
        leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
        cerrar: async () => 'confirmado',
      });
      let bloqueo = false;
      dobles.sesion.mockResolvedValue({
        perdida: new AbortController().signal, validarDestino: async () => true,
        identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
        async intentarBloqueo() { bloqueo = true; return true; },
        async verificarBloqueo() { if (!bloqueo) throw new Error('Sin bloqueo'); },
        async liberarBloqueo() { bloqueo = false; },
        sinOtrosBackends: async () => true, cerrar: async () => undefined,
      });
      const canal = await conectarCanalControlPiloto(c.proceso);
      try {
        await canal.abrirSonda({ inventario: destinoPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
        const sesion = await canal.conectarControl(perfil, destinoPiloto);
        expect(dobles.fork).not.toHaveBeenCalled();
        await sesion.intentarBloqueo([0x454245, 1]);
        const marca = { destino, ejecucion: 'ejecucion', revision: 'revision' };
        const plan = { ejecucion: marca.ejecucion, destino, modo: 'test', capacidades: ['leer'],
          seleccion: ['tests/integration/catalogo-variedades.integration.test.ts'] } as const;
        const asignado = await canal.participante({ marca, sesion, solicitud: plan });
        expect(asignado.proceso).toEqual({ pid: 777, inicio: '9876' });
        await asignado.efectos.cargarSuite(plan.seleccion);
        const recorrido = canal.drenaje({ marca, sesion, solicitud: { ...plan, proceso: asignado.proceso } });
        await expect(recorrido.bloquearTrabajo()).resolves.toBe(confirmado ? 'confirmado' : 'incierto');
        expect(dobles.detenerEsbuild).toHaveBeenCalledOnce();
        if (confirmado) {
          await expect(recorrido.inspeccionarCatalogo(marca)).resolves.toMatchObject({ visibilidad: 'completa', activos: [] });
          await sesion.liberarBloqueo();
          await sesion.cerrar();
        }
      } finally { await canal.cerrarCanal(); }
    });
    ✓ • 162ms

## Activity

    $ node -e "const n=process.binding('natives'); for(const [k,a,b] of [['runner',620,875],['harness',160,255]]) console.log(n['internal/test_runner/'+k].split('\n').slice(a,b).map((v,i)=>(a+i+1)+' '+v).join('\n'))"; rg -n 'setInterval|node:timers|setTimeout' src
    621         return convertStringToRegExp(value, name);
    622       }
    623       throw new ERR_INVALID_ARG_TYPE(name, ['string', 'RegExp'], value);
    624     });
    625   }
    626   if (testSkipPatterns != null) {
    627     if (!ArrayIsArray(testSkipPatterns)) {
    628       testSkipPatterns = [testSkipPatterns];
    629     }
    630
    631     testSkipPatterns = ArrayPrototypeMap(testSkipPatterns, (value, i) => {
    632       if (isRegExp(value)) {
    633         return value;
    634       }
    635       const name = `options.testSkipPatterns[${i}]`;
    636       if (typeof value === 'string') {
    637         return convertStringToRegExp(value, name);
    638       }
    639       throw new ERR_INVALID_ARG_TYPE(name, ['string', 'RegExp'], value);
    640     });
    641   }
    642   validateOneOf(isolation, 'options.isolation', ['process', 'none']);
    643   validateBoolean(coverage, 'options.coverage');
    644   if (coverageExcludeGlobs != null) {
    645     if (!ArrayIsArray(coverageExcludeGlobs)) {
    646       coverageExcludeGlobs = [coverageExcludeGlobs];
    647     }
    648     validateStringArray(coverageExcludeGlobs, 'options.coverageExcludeGlobs');
    649   }
    650   if (coverageIncludeGlobs != null) {
    651     if (!ArrayIsArray(coverageIncludeGlobs)) {
    652       coverageIncludeGlobs = [coverageIncludeGlobs];
    653     }
    654     validateStringArray(coverageIncludeGlobs, 'options.coverageIncludeGlobs');
    655   }
    656   validateInteger(lineCoverage, 'options.lineCoverage', 0, 100);
    657   validateInteger(branchCoverage, 'options.branchCoverage', 0, 100);
    658   validateInteger(functionCoverage, 'options.functionCoverage', 0, 100);
    659
    660   validateStringArray(argv, 'options.argv');
    661   validateStringArray(execArgv, 'options.execArgv');
    662
    663   const rootTestOptions = { __proto__: null, concurrency, timeout, signal };
    664   const globalOptions = {
    665     __proto__: null,
    666     // parseCommandLine() should not be used here. However, The existing run()
    667     // behavior has relied on it, so removing it must be done in a semver major.
    668     ...parseCommandLine(),
    669     setup,  // This line can be removed when parseCommandLine() is removed here.
    670     coverage,
    671     coverageExcludeGlobs,
    672     coverageIncludeGlobs,
    673     lineCoverage: lineCoverage,
    674     branchCoverage: branchCoverage,
    675     functionCoverage: functionCoverage,
    676   };
    677   const root = createTestTree(rootTestOptions, globalOptions);
    678
    679   // This const should be replaced by a run option in the future.
    680   const cwd = process.cwd();
    681
    682   let testFiles = files ?? createTestFileList(globPatterns, cwd);
    683
    684   if (shard) {
    685     testFiles = ArrayPrototypeFilter(testFiles, (_, index) => index % shard.total === shard.index - 1);
    686   }
    687
    688   let teardown;
    689   let postRun;
    690   let filesWatcher;
    691   let runFiles;
    692   const opts = {
    693     __proto__: null,
    694     root,
    695     signal,
    696     inspectPort,
    697     testNamePatterns,
    698     testSkipPatterns,
    699     hasFiles: files != null,
    700     globPatterns,
    701     only,
    702     forceExit,
    703     cwd,
    704     isolation,
    705     argv,
    706     execArgv,
    707   };
    708
    709   if (isolation === 'process') {
    710     if (process.env.NODE_TEST_CONTEXT !== undefined) {
    711       process.emitWarning('node:test run() is being called recursively within a test file. skipping running files.');
    712       root.postRun();
    713       return root.reporter;
    714     }
    715
    716     if (watch) {
    717       filesWatcher = watchFiles(testFiles, opts);
    718     } else {
    719       postRun = () => root.postRun();
    720       teardown = () => root.harness.teardown();
    721     }
    722
    723     runFiles = () => {
    724       root.harness.bootstrapPromise = null;
    725       root.harness.buildPromise = null;
    726       return SafePromiseAllSettledReturnVoid(testFiles, (path) => {
    727         const subtest = runTestFile(path, filesWatcher, opts);
    728         filesWatcher?.runningSubtests.set(path, subtest);
    729         return subtest;
    730       });
    731     };
    732   } else if (isolation === 'none') {
    733     if (watch) {
    734       filesWatcher = watchFiles(testFiles, opts);
    735       runFiles = async () => {
    736         root.harness.bootstrapPromise = null;
    737         root.harness.buildPromise = null;
    738         const subtest = runTestFile(kIsolatedProcessName, filesWatcher, opts);
    739         filesWatcher?.runningSubtests.set(kIsolatedProcessName, subtest);
    740         return subtest;
    741       };
    742     } else {
    743       runFiles = async () => {
    744         const { promise, resolve: finishBootstrap } = PromiseWithResolvers();
    745
    746         await root.runInAsyncScope(async () => {
    747           const parentURL = getCWDURL().href;
    748           const cascadedLoader = esmLoader.getOrInitializeCascadedLoader();
    749           let topLevelTestCount = 0;
    750
    751           root.harness.bootstrapPromise = promise;
    752
    753           const userImports = getOptionValue('--import');
    754           for (let i = 0; i < userImports.length; i++) {
    755             await cascadedLoader.import(userImports[i], parentURL, kEmptyObject);
    756           }
    757
    758           for (let i = 0; i < testFiles.length; ++i) {
    759             const testFile = testFiles[i];
    760             const fileURL = pathToFileURL(testFile);
    761             const parent = i === 0 ? undefined : parentURL;
    762             let threw = false;
    763             let importError;
    764
    765             root.entryFile = resolve(testFile);
    766             debug('loading test file:', fileURL.href);
    767             try {
    768               await cascadedLoader.import(fileURL, parent, { __proto__: null });
    769             } catch (err) {
    770               threw = true;
    771               importError = err;
    772             }
    773
    774             debug(
    775               'loaded "%s": top level test count before = %d and after = %d',
    776               testFile,
    777               topLevelTestCount,
    778               root.subtests.length,
    779             );
    780             if (topLevelTestCount === root.subtests.length) {
    781               // This file had no tests in it. Add the placeholder test.
    782               const subtest = root.createSubtest(Test, testFile);
    783               if (threw) {
    784                 subtest.fail(importError);
    785               }
    786               startSubtestAfterBootstrap(subtest);
    787             }
    788
    789             topLevelTestCount = root.subtests.length;
    790           }
    791         });
    792
    793         debug('beginning test execution');
    794         root.entryFile = null;
    795         finishBootstrap();
    796         root.processPendingSubtests();
    797       };
    798     }
    799   }
    800
    801   const runChain = async () => {
    802     if (typeof setup === 'function') {
    803       await setup(root.reporter);
    804     }
    805
    806     await runFiles();
    807     postRun?.();
    808     teardown?.();
    809   };
    810
    811   runChain();
    812   return root.reporter;
    813 }
    814
    815 module.exports = {
    816   FileTest, // Exported for tests only
    817   run,
    818 };
    819
    161
    162 function collectCoverage(rootTest, coverage) {
    163   if (!coverage) {
    164     return null;
    165   }
    166
    167   let summary = null;
    168
    169   try {
    170     summary = coverage.summary();
    171   } catch (err) {
    172     rootTest.diagnostic(`Warning: Could not report code coverage. ${err}`);
    173     rootTest.harness.success = false;
    174     process.exitCode = kGenericUserError;
    175   }
    176
    177   try {
    178     coverage.cleanup();
    179   } catch (err) {
    180     rootTest.diagnostic(`Warning: Could not clean up code coverage. ${err}`);
    181     rootTest.harness.success = false;
    182     process.exitCode = kGenericUserError;
    183   }
    184
    185   return summary;
    186 }
    187
    188 function setupProcessState(root, globalOptions) {
    189   const hook = createHook({
    190     __proto__: null,
    191     init(asyncId, type, triggerAsyncId, resource) {
    192       if (resource instanceof Test) {
    193         testResources.set(asyncId, resource);
    194         return;
    195       }
    196
    197       const parent = testResources.get(triggerAsyncId);
    198
    199       if (parent !== undefined) {
    200         testResources.set(asyncId, parent);
    201       }
    202     },
    203     destroy(asyncId) {
    204       testResources.delete(asyncId);
    205     },
    206   });
    207
    208   hook.enable();
    209
    210   const exceptionHandler =
    211     createProcessEventHandler('uncaughtException', root);
    212   const rejectionHandler =
    213     createProcessEventHandler('unhandledRejection', root);
    214   const coverage = configureCoverage(root, globalOptions);
    215   const exitHandler = async () => {
    216     if (root.subtests.length === 0 && (root.hooks.before.length > 0 || root.hooks.after.length > 0)) {
    217       // Run global before/after hooks in case there are no tests
    218       await root.run();
    219     }
    220     root.postRun(new ERR_TEST_FAILURE(
    221       'Promise resolution is still pending but the event loop has already resolved',
    222       kCancelledByParent));
    223
    224     hook.disable();
    225     process.removeListener('uncaughtException', exceptionHandler);
    226     process.removeListener('unhandledRejection', rejectionHandler);
    227     process.removeListener('beforeExit', exitHandler);
    228     if (globalOptions.isTestRunner) {
    229       process.removeListener('SIGINT', terminationHandler);
    230       process.removeListener('SIGTERM', terminationHandler);
    231     }
    232   };
    233
    234   const terminationHandler = () => {
    235     exitHandler();
    236     process.exit();
    237   };
    238
    239   process.on('uncaughtException', exceptionHandler);
    240   process.on('unhandledRejection', rejectionHandler);
    241   process.on('beforeExit', exitHandler);
    242   // TODO(MoLow): Make it configurable to hook when isTestRunner === false.
    243   if (globalOptions.isTestRunner) {
    244     process.on('SIGINT', terminationHandler);
    245     process.on('SIGTERM', terminationHandler);
    246   }
    247
    248   root.harness.coverage = FunctionPrototypeBind(collectCoverage, null, root, coverage);
    249   root.harness.teardown = exitHandler;
    250 }
    251
    252 function lazyBootstrapRoot() {
    253   if (!globalRoot) {
    254     // This is where the test runner is bootstrapped when node:test is used
    255     // without the --test flag or the run() API.
    src\services\conexion.service.ts:43:    const temporizador = setTimeout(() => {
    src\public\js\barra.js:128:      temporizador = setInterval(function () {
    src\public\js\app.js:125:    if (diferir) temporizadorCatalogo = setTimeout(cargarProductos, 250);
    ✓ • 94ms

## Activity

    $ node -e "const a=process.binding('natives')['internal/test_runner/test'].split('\n'); for(let i=0;i<a.length;i++) if(/postRun|runHook|root\.run|hooks\.after|harness\.teardown/.test(a[i])) console.log(a.slice(i-5,i+6).map((v,j)=>(i-4+j)+' '+v).join('\n'))"; node -p "require('tsx/package.json').version"; rg -n 'listen\(|setInterval\(' node_modules/express-rate-limit/dist/index.cjs node_modules/@apollo/server/dist/cjs/ApolloServer.js
    851         this.hooks.beforeEach,
    852         ArrayPrototypeSlice(this.parent.hooks.beforeEach),
    853       );
    854     }
    855
    856     if (this.parent.hooks.afterEach.length > 0) {
    857       ArrayPrototypePushApply(
    858         this.hooks.afterEach, ArrayPrototypeSlice(this.parent.hooks.afterEach),
    859       );
    860     }
    861   }
    853       );
    854     }
    855
    856     if (this.parent.hooks.afterEach.length > 0) {
    857       ArrayPrototypePushApply(
    858         this.hooks.afterEach, ArrayPrototypeSlice(this.parent.hooks.afterEach),
    859       );
    860     }
    861   }
    862
    863   createHook(name, fn, options) {
    954   getRunArgs() {
    955     const ctx = new TestContext(this);
    956     return { __proto__: null, ctx, args: [ctx] };
    957   }
    958
    959   async runHook(hook, args) {
    960     validateOneOf(hook, 'hook name', kHookNames);
    961     try {
    962       const hooks = this.hooks[hook];
    963       for (let i = 0; i < hooks.length; ++i) {
    964         const hook = hooks[i];
    976
    977   async filteredRun() {
    978     this.pass();
    979     this.subtests = [];
    980     this.report = noop;
    981     queueMicrotask(() => this.postRun());
    982   }
    983
    984   async run() {
    985     if (this.parent !== null) {
    986       this.parent.activeSubtests++;
    987       this.computeInheritedHooks();
    988     }
    989     this.startTime ??= hrtime();
    990
    991     if (this[kShouldAbort]()) {
    992       this.postRun();
    993       return;
    994     }
    995
    996     const hookArgs = this.getRunArgs();
    997     const { args, ctx } = hookArgs;
    999     if (this.plan === null && this.expectedAssertions) {
    1000       ctx.plan(this.expectedAssertions);
    1001     }
    1002
    1003     const after = async () => {
    1004       if (this.hooks.after.length > 0) {
    1005         await this.runHook('after', hookArgs);
    1006       }
    1007     };
    1008     const afterEach = runOnce(async () => {
    1009       if (this.parent?.hooks.afterEach.length > 0 && !this.skipped) {
    1000       ctx.plan(this.expectedAssertions);
    1001     }
    1002
    1003     const after = async () => {
    1004       if (this.hooks.after.length > 0) {
    1005         await this.runHook('after', hookArgs);
    1006       }
    1007     };
    1008     const afterEach = runOnce(async () => {
    1009       if (this.parent?.hooks.afterEach.length > 0 && !this.skipped) {
    1010         await this.parent.runHook('afterEach', hookArgs);
    1004       if (this.hooks.after.length > 0) {
    1005         await this.runHook('after', hookArgs);
    1006       }
    1007     };
    1008     const afterEach = runOnce(async () => {
    1009       if (this.parent?.hooks.afterEach.length > 0 && !this.skipped) {
    1010         await this.parent.runHook('afterEach', hookArgs);
    1011       }
    1012     }, kRunOnceOptions);
    1013
    1014     let stopPromise;
    1005         await this.runHook('after', hookArgs);
    1006       }
    1007     };
    1008     const afterEach = runOnce(async () => {
    1009       if (this.parent?.hooks.afterEach.length > 0 && !this.skipped) {
    1010         await this.parent.runHook('afterEach', hookArgs);
    1011       }
    1012     }, kRunOnceOptions);
    1013
    1014     let stopPromise;
    1015
    1014     let stopPromise;
    1015
    1016     try {
    1017       if (this.parent?.hooks.before.length > 0) {
    1018         // This hook usually runs immediately, we need to wait for it to finish
    1019         await this.parent.runHook('before', this.parent.getRunArgs());
    1020       }
    1021       if (this.parent?.hooks.beforeEach.length > 0 && !this.skipped) {
    1022         await this.parent.runHook('beforeEach', hookArgs);
    1023       }
    1024       stopPromise = stopTest(this.timeout, this.signal);
    1017       if (this.parent?.hooks.before.length > 0) {
    1018         // This hook usually runs immediately, we need to wait for it to finish
    1019         await this.parent.runHook('before', this.parent.getRunArgs());
    1020       }
    1021       if (this.parent?.hooks.beforeEach.length > 0 && !this.skipped) {
    1022         await this.parent.runHook('beforeEach', hookArgs);
    1023       }
    1024       stopPromise = stopTest(this.timeout, this.signal);
    1025       const runArgs = ArrayPrototypeSlice(args);
    1026       ArrayPrototypeUnshift(runArgs, this.fn, ctx);
    1027
    1093     if (this.parent !== null || typeof this.hookType === 'string') {
    1094       // Clean up the test. Then, try to report the results and execute any
    1095       // tests that were pending due to available concurrency.
    1096       //
    1097       // The root test is skipped here because it is a special case. Its
    1098       // postRun() method is called when the process is getting ready to exit.
    1099       // This helps catch any asynchronous activity that occurs after the tests
    1100       // have finished executing.
    1101       this.postRun();
    1102     } else if (this.config.forceExit) {
    1103       // This is the root test, and all known tests and hooks have finished
    1096       //
    1097       // The root test is skipped here because it is a special case. Its
    1098       // postRun() method is called when the process is getting ready to exit.
    1099       // This helps catch any asynchronous activity that occurs after the tests
    1100       // have finished executing.
    1101       this.postRun();
    1102     } else if (this.config.forceExit) {
    1103       // This is the root test, and all known tests and hooks have finished
    1104       // executing. If the user wants to force exit the process regardless of
    1105       // any remaining ref'ed handles, then do that now. It is theoretically
    1106       // possible that a ref'ed handle could asynchronously create more tests,
    1119             }
    1120           });
    1121         }));
    1122       }
    1123
    1124       this.harness.teardown();
    1125       await SafePromiseAllReturnVoid(promises);
    1126       process.exit();
    1127     }
    1128   }
    1129
    1125       await SafePromiseAllReturnVoid(promises);
    1126       process.exit();
    1127     }
    1128   }
    1129
    1130   postRun(pendingSubtestsError) {
    1131     // If the test was cancelled before it started, then the start and end
    1132     // times need to be corrected.
    1133     this.endTime ??= hrtime();
    1134     this.startTime ??= this.endTime;
    1135
    1140     for (let i = 0; i < this.subtests.length; i++) {
    1141       const subtest = this.subtests[i];
    1142
    1143       if (!subtest.finished) {
    1144         subtest.#cancel(pendingSubtestsError);
    1145         subtest.postRun(pendingSubtestsError);
    1146       }
    1147       if (!subtest.passed && !subtest.isTodo) {
    1148         failed++;
    1149       }
    1150     }
    1265         this.root.waitingOn > this.root.subtests.length) {
    1266       // At this point all of the tests have finished running. However, there
    1267       // might be ref'ed handles keeping the event loop alive. This gives the
    1268       // global after() hook a chance to clean them up. The user may also
    1269       // want to force the test runner to exit despite ref'ed handles.
    1270       this.root.run();
    1271     }
    1272   }
    1273
    1274   duration() {
    1275     // Duration is recorded in BigInt nanoseconds. Convert to milliseconds.
    1357     return this.#args;
    1358   }
    1359   willBeFilteredByName() {
    1360     return false;
    1361   }
    1362   postRun() {
    1363     const { error, loc, parentTest: parent } = this;
    1364
    1365     // Report failures in the root test's after() hook.
    1366     if (error && parent === parent.root && this.hookType === 'after') {
    1367       if (isTestFailureError(error)) {
    1415   async run() {
    1416     this.computeInheritedHooks();
    1417     const hookArgs = this.getRunArgs();
    1418
    1419     let stopPromise;
    1420     const after = runOnce(() => this.runHook('after', hookArgs), kRunOnceOptions);
    1421     try {
    1422       this.parent.activeSubtests++;
    1423       await this.buildSuite;
    1424       this.startTime = hrtime();
    1425
    1423       await this.buildSuite;
    1424       this.startTime = hrtime();
    1425
    1426       if (this[kShouldAbort]()) {
    1427         this.subtests = [];
    1428         this.postRun();
    1429         return;
    1430       }
    1431
    1432       if (this.parent.hooks.before.length > 0) {
    1433         await this.parent.runHook('before', this.parent.getRunArgs());
    1428         this.postRun();
    1429         return;
    1430       }
    1431
    1432       if (this.parent.hooks.before.length > 0) {
    1433         await this.parent.runHook('before', this.parent.getRunArgs());
    1434       }
    1435
    1436       await this.runHook('before', hookArgs);
    1437
    1438       stopPromise = stopTest(this.timeout, this.signal);
    1431
    1432       if (this.parent.hooks.before.length > 0) {
    1433         await this.parent.runHook('before', this.parent.getRunArgs());
    1434       }
    1435
    1436       await this.runHook('before', hookArgs);
    1437
    1438       stopPromise = stopTest(this.timeout, this.signal);
    1439       const subtests = this.skipped || this.error ? [] : this.subtests;
    1440       const promise = SafePromiseAll(subtests, (subtests) => subtests.start());
    1441
    1452       }
    1453     } finally {
    1454       stopPromise?.[SymbolDispose]();
    1455     }
    1456
    1457     this.postRun();
    1458   }
    1459 }
    1460
    1461 function getFullName(test) {
    1462   if (test === test.root) return test.name;
    4.23.15
    node_modules/express-rate-limit/dist/index.cjs:439:    this.interval = setInterval(() => {
    ✓ • 202ms

## Reasoning

**Assessing IPC channel unref**

## Activity

    $ node -e "const x=process.binding('natives')['internal/test_runner/test'].split('\n'); console.log(x.slice(1150,1188).join('\n'))"; rg -n 'estado|terminado|exitoso' scripts/testing/canal-control-piloto.ts; rg -n 'permitExitOnIdle|idleTimeoutMillis' node_modules/pg-pool/index.js; Get-Content node_modules/express-rate-limit/dist/index.cjs | Select-Object -Skip 431 -First 19; Get-Content tsconfig.vitest.json
    
        if ((this.passed || this.parent === null) && failed > 0) {
          const subtestString = `subtest${failed > 1 ? 's' : ''}`;
          const msg = `${failed} ${subtestString} failed`;
    
          this.fail(new ERR_TEST_FAILURE(msg, kSubtestsFailed));
        }
    
        this.outerSignal?.removeEventListener('abort', this.#abortHandler);
        this.mock?.reset();
    
        if (this.parent !== null) {
          if (!this.filtered) {
            const report = this.getReportDetails();
            report.details.passed = this.passed;
            this.testNumber ||= ++this.parent.outputSubtestCount;
            this.reporter.complete(this.nesting, this.loc, this.testNumber, this.name, report.details, report.directive);
            this.parent.activeSubtests--;
          }
    
          this.parent.addReadySubtest(this);
          this.parent.processReadySubtestRange(false);
          this.parent.processPendingSubtests();
        } else if (!this.reported) {
          const {
            diagnostics,
            harness,
            loc,
            nesting,
            reporter,
          } = this;
    
          this.reported = true;
          reporter.plan(nesting, loc, harness.counters.topLevel);
    
          // Call this harness.coverage() before collecting diagnostics, since failure to collect coverage is a diagnostic.
          const coverage = harness.coverage();
          harness.snapshotManager?.writeSnapshotFiles();
    rg: scripts/testing/canal-control-piloto.ts: IO error for operation on scripts/testing/canal-control-piloto.ts: El sistema no puede encontrar el archivo especificado. (os error 2)
    98:    if (typeof this.options.idleTimeoutMillis === 'undefined') {
    99:      this.options.idleTimeoutMillis = 10000
    409:    if (this.options.idleTimeoutMillis && this._isAboveMin()) {
    415:      }, this.options.idleTimeoutMillis)
       * Method that initializes the store.
       *
       * @param options {Options} - The options used to setup the middleware.
       */
      init(options) {
        this.windowMs = options.windowMs;
        if (this.interval) clearInterval(this.interval);
        this.interval = setInterval(() => {
          this.clearExpired();
        }, this.windowMs);
        if (this.interval.unref) this.interval.unref();
      }
      /**
       * Method to fetch a client's hit count and reset time.
       *
       * @param key {string} - The identifier for a client.
       *
       * @returns {ClientRateLimitInfo | undefined} - The number of hits and reset time for that client.
       *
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
    ✓ • 200ms

## Reasoning

**Preparing IPC test fixture**

## Assistant

Encontré un posible ciclo de espera en Node 22. Con `isolation: 'none'`, el stream de `node:test` se cierra en `beforeExit`, pero el listener de mensajes IPC puede mantener vivo al participante hasta que termine ese stream. Voy a comprobar si ocurre después de que pasan los casos originales.

## Activity

    $ rg -n 'terminado|exitoso' scripts/testing/entrada-piloto-docker.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts; Get-Content tests/vitest/reserva-canal-control-piloto.vitest.test.ts -TotalCount 75; Get-Content tests/pedidos.test.ts -TotalCount 27; rg -n 'function (setup|.*Root)|root\.run' $( 'node_modules/@types/node/test.d.ts' )
    scripts/testing/entrada-piloto-docker.ts:47:  const terminado = new Promise<boolean>(resolver => {
    scripts/testing/entrada-piloto-docker.ts:112:      const confirmacion = await Promise.race([terminado, new Promise<boolean>(resolve => {
    scripts/testing/entrada-piloto-docker.ts:177:              if (estado.terminado === true) {
    scripts/testing/entrada-piloto-docker.ts:178:                if (estado.exitoso === true) return;
    import { spawn } from 'node:child_process';
    import { EventEmitter, once } from 'node:events';
    import { PassThrough } from 'node:stream';
    import { beforeEach, expect, it, vi } from 'vitest';
    import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
    import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
    import { capacidadesSeleccionPiloto, seleccionPedidosDocker } from '../../scripts/testing/supervisor-piloto-docker';
    
    const dobles = vi.hoisted(() => ({
      sonda: vi.fn(), sesion: vi.fn(), fork: vi.fn(), proc: vi.fn(), procesos: vi.fn(), detenerEsbuild: vi.fn(),
    }));
    vi.mock('esbuild', () => ({ stop: dobles.detenerEsbuild }));
    vi.mock('node:child_process', async importar => ({
      ...await importar<typeof import('node:child_process')>(), fork: dobles.fork,
    }));
    vi.mock('node:fs/promises', async importar => ({
      ...await importar<typeof import('node:fs/promises')>(), readFile: dobles.proc, readdir: dobles.procesos,
    }));
    vi.mock('node:process', () => ({ platform: 'linux' }));
    vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
      abrirSondaPostgresPreflight: dobles.sonda, crearPuertosPgSondaPreflight: () => ({}),
    }));
    vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.sesion }));
    vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));
    
    const destino = { instancia: 'instancia', base: 'origen_test' };
    const ruta = { host: 'db-test', puerto: 5432 };
    const inventario = { destino, ruta, direccionPostgres: '172.28.0.2' };
    const perfil = {
      tipo: 'docker', destino, ruta, daemon: 'daemon', proyecto: 'piloto', contenedor: 'db',
      red: 'red', volumen: 'datos', miembros: ['db', 'control'], observadores: [],
    } as const;
    const entorno = {
      NODE_ENV: 'test', DB_USER: 'origen_test_app', DB_PASSWORD: 'credencial-ficticia',
      DB_NAME: 'origen_test', DB_HOST: 'db-test', DB_PORT: '5432',
    };
    
    function preparar() {
      const stdin = new PassThrough();
      const stdout = new PassThrough();
      const proceso = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough() });
      const servidor = servirControlPiloto(stdin, stdout, entorno);
      void servidor.then(() => {
        stdout.end();
        proceso.emit('close', 0, null);
      }, () => {
        stdout.end();
        proceso.emit('close', 1, null);
      });
      return { proceso, servidor };
    }
    
    beforeEach(() => { vi.resetAllMocks(); });
    
    it('CA-8/CA-12: comunica evidencia de sonda cerrada y opera una sola sesiÃ³n y bloqueo por el canal', async () => {
      const c = preparar();
      const sonda = {
        observarSesion: vi.fn(async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true })),
        leerCatalogo: vi.fn(async () => ({ esquemaVerificado: true, catalogoVacio: true })),
        cerrar: vi.fn(async () => 'confirmado'),
      };
      const sesion = {
        perdida: new AbortController().signal, validarDestino: vi.fn(async () => true),
        identidadBackend: () => ({ pid: 42, inicio: '2026-01-01T00:00:00Z' }),
        intentarBloqueo: vi.fn(async () => true), verificarBloqueo: vi.fn(async () => undefined),
        liberarBloqueo: vi.fn(async () => undefined), cerrar: vi.fn(async () => undefined),
      };
      dobles.sonda.mockResolvedValueOnce(sonda);
      dobles.sesion.mockResolvedValueOnce(sesion);
      const canal = await conectarCanalControlPiloto(c.proceso);
      const remota = await canal.abrirSonda({ inventario, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
      expect(sonda.cerrar).toHaveBeenCalledOnce();
      await expect(remota.cerrar()).resolves.toBe('confirmado');
      const control = await canal.conectarControl(perfil, inventario);
      await expect(control.intentarBloqueo([0x454245, 1])).resolves.toBe(true);
    import { test, before, after, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { randomBytes } from 'node:crypto';
    import * as db from '../src/db';
    import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
    import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';
    
    describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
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
    ✗ (1) • 69ms

## Activity

    $ Get-Content node_modules/supertest/lib/test.js | Select-Object -Skip 150 -First 110; Get-Content tsconfig.json; git status --short --untracked-files=no; Get-Content openspec/changes/adopcion-reserva-limpieza-pedidos/specs/limpieza-pedidos-test/spec.md
            app = http2.createServer(app); // eslint-disable-line no-param-reassign
          } else {
            app = http.createServer(app); // eslint-disable-line no-param-reassign
          }
        }
    
        this.redirects(0);
        this.buffer();
        this.app = app;
        this._asserts = [];
        this.url = typeof app === 'string'
          ? app + path
          : this.serverAddress(app, path);
      }
    
      /**
       * Returns a URL, extracted from a server.
       *
       * @param {Server} app
       * @param {String} path
       * @returns {String} URL address
       * @api private
       */
      serverAddress(app, path) {
        const addr = app.address();
    
        // A server its caller already started stays under the caller's control.
        if (addr && !serverStates.has(app)) return this.formatServerUrl(app, addr, path);
    
        // Otherwise SuperTest starts the server on the first write(), pipe() or
        // end() and shares it with every request made from the same app until the
        // last one settles. Listening with a host resolves asynchronously, and a
        // restarted server gets a new port, so the URL is completed once listening.
        this._server = app;
        this._serverPath = path;
        if (addr) return this.formatServerUrl(app, addr, path);
        const protocol = app instanceof Server ? 'https' : 'http';
        return protocol + '://127.0.0.1' + path;
      }
    
      /**
       * Calls `fn(err)` once the server can take this request, holding a server
       * started by SuperTest open until `_releaseServer()`.
       *
       * @param {Function} fn
       * @api private
       */
      _whenServerReady(fn) {
        const server = this._server;
        if (!server || this._serverReady === true) return fn(this._serverError);
        if (this._serverReady) return this._serverReady.push(fn);
    
        this._serverReady = [fn];
        holdServer(server, (err, release) => {
          const callbacks = this._serverReady;
          this._serverReady = true;
          this._serverError = err;
          this._serverRelease = release;
          if (!err) this.url = this.formatServerUrl(server, server.address(), this._serverPath);
          callbacks.forEach(function (callback) {
            callback(err);
          });
        });
      }
    
      /**
       * Releases the hold `_whenServerReady()` took, at most once, then calls `fn`.
       *
       * @param {Function} fn
       * @api private
       */
      _releaseServer(fn) {
        const release = this._serverRelease;
        if (!release) return fn();
        this._serverRelease = undefined;
        release(fn);
      }
    
      /**
       * Write data to the request body, holding it until the server SuperTest
       * starts is listening.
       *
       * @param {Buffer|String} data
       * @param {String} [encoding]
       * @return {Boolean}
       * @api public
       */
      write(data, encoding) {
        if (!this._server || this._serverReady === true) {
          return this._serverError ? false : super.write(data, encoding);
        }
    
        if (!this._serverWrites) {
          this._serverWrites = [];
          this._whenServerReady((err) => {
            const writes = this._serverWrites;
            this._serverWrites = undefined;
            // end() reports a server that failed to start or a failed write.
            if (err) return;
            try {
              writes.forEach((args) => {
                super.write(args[0], args[1]);
              });
            } catch (e) {
              this._serverError = e;
              this.abort();
            }
          });
        }
        this._serverWrites.push([data, encoding]);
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
    ## ADDED Requirements
    
    ### Requirement: AdopciÃ³n efectiva de la reserva exclusiva
    
    La ejecuciÃ³n de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantÃ­as vigentes durante las operaciones afectadas.
    
    #### Scenario: CA-AD-1 AcreditaciÃ³n efectiva
    
    - **GIVEN** una ejecuciÃ³n sin proveedor reservado, participante autorizado o reserva vigente
    - **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
    - **THEN** se rechaza la operaciÃ³n antes de la escritura afectada
    - **AND** se informa el motivo sin exponer secretos
    
    #### Scenario: CA-AD-2 Operaciones autorizadas
    
    - **GIVEN** un participante acreditado para el destino y propÃ³sito correspondientes
    - **WHEN** se realiza una operaciÃ³n de preparaciÃ³n, peticiÃ³n, persistencia o limpieza
    - **THEN** se utilizan las capacidades y conexiones autorizadas
    - **AND** se comprueban la identidad y los privilegios efectivos
    - **AND** la limpieza transaccional conserva el cliente acreditado
    
    #### Scenario: CA-AD-3 PÃ©rdida de garantÃ­as
    
    - **GIVEN** una ejecuciÃ³n inicialmente acreditada
    - **WHEN** se pierde la reserva, la identidad efectiva o los privilegios autorizados
    - **THEN** se bloquean las operaciones posteriores afectadas
    - **AND** se conservan los errores originales
    - **AND** ante incertidumbre sobre una escritura enviada se mantiene la barrera correspondiente
    
    ### Requirement: VerificaciÃ³n aislada de la adopciÃ³n
    
    La adopciÃ³n SHALL verificarse mediante regresiones aisladas que ejerciten el mecanismo real de acreditaciÃ³n con dependencias simuladas y preserven los criterios originales de limpieza.
    
    #### Scenario: CA-AD-4 Regresiones aisladas
    
    - **GIVEN** las regresiones existentes de CA-4 a CA-10
    - **WHEN** se verifica la adopciÃ³n mediante Vitest
    - **THEN** se utiliza el mecanismo real de acreditaciÃ³n con puertos simulados
    - **AND** no se accede a PostgreSQL, Docker, red ni aplicaciÃ³n real
    - **AND** no se modifican las aserciones funcionales originales para obtener resultados favorables
    
    #### Scenario: CA-AD-5 PreservaciÃ³n de regresiones
    
    - **GIVEN** los casos REST y selecciones previamente aprobados
    - **WHEN** se integra la adopciÃ³n de CA-19 y CA-20
    - **THEN** se conservan los datos, aserciones y subcasos originales
    - **AND** no se modifican los auxiliares compartidos ni las selecciones sin aprobaciÃ³n independiente
    
    #### Scenario: CA-AD-6 Bloqueo operativo
    
    - **GIVEN** una adopciÃ³n con evidencia aislada favorable pero sin acreditaciÃ³n operativa completa
    - **WHEN** se intenta habilitar una ejecuciÃ³n real afectada
    - **THEN** se mantiene el bloqueo
    - **AND** se exige la integraciÃ³n revisada y la acreditaciÃ³n del perfil autorizado
    ✓ • 140ms

## Activity

    $ Get-Content node_modules/supertest/lib/test.js | Select-Object -Skip 286 -First 95; Get-Content node_modules/supertest/index.js; node -e "const a=process.binding('natives')['internal/child_process'].split('\n'); for (let i=0;i<a.length;i++) if(/refCounted|unref\(|newListener/.test(a[i])) console.log(i+1,a[i])"
    
      /**
       * Builds a request URL from a listening server address.
       *
       * @param {Server} app
       * @param {Object} addr
       * @param {String} path
       * @returns {String} URL address
       * @api private
       */// eslint-disable-next-line class-methods-use-this
      formatServerUrl(app, addr, path) {
        // Map wildcard addresses of servers passed in already listening to the
        // IPv4 loopback so SuperAgent does not construct an IPv6 loopback URL;
        // explicit IPv6-only servers retain their own address family below.
        let host = addr.address;
        if (host === '::') host = '127.0.0.1';
        else if (host === '0.0.0.0') host = '127.0.0.1';
        if (host.includes(':')) host = `[${host}]`;
    
        const port = addr.port;
        const protocol = app instanceof Server ? 'https' : 'http';
        return protocol + '://' + host + ':' + port + path;
      }
    
      /**
       * Expectations:
       *
       *   .expect(200)
       *   .expect(200, fn)
       *   .expect(200, body)
       *   .expect('Some body')
       *   .expect('Some body', fn)
       *   .expect(['json array body', { key: 'val' }])
       *   .expect('Content-Type', 'application/json')
       *   .expect('Content-Type', 'application/json', fn)
       *   .expect(fn)
       *   .expect([200, 404])
       *
       * @return {Test}
       * @api public
       */
      expect(a, b, c) {
        // callback
        if (typeof a === 'function') {
          this._asserts.push(wrapAssertFn(a));
          return this;
        }
        if (typeof b === 'function') this.end(b);
        if (typeof c === 'function') this.end(c);
    
        // status
        if (typeof a === 'number') {
          this._asserts.push(wrapAssertFn(this._assertStatus.bind(this, a)));
          // body
          if (typeof b !== 'function' && arguments.length > 1) {
            this._asserts.push(wrapAssertFn(this._assertBody.bind(this, b)));
          }
          return this;
        }
    
        // multiple statuses
        if (Array.isArray(a) && a.length > 0 && a.every(val => typeof val === 'number')) {
          this._asserts.push(wrapAssertFn(this._assertStatusArray.bind(this, a)));
          return this;
        }
    
        // header field
        if (typeof b === 'string' || typeof b === 'number' || b instanceof RegExp) {
          this._asserts.push(wrapAssertFn(this._assertHeader.bind(this, { name: '' + a, value: b })));
          return this;
        }
    
        // body
        this._asserts.push(wrapAssertFn(this._assertBody.bind(this, a)));
    
        return this;
      }
    
      /**
       * Defer invoking superagent's `.end()` until
       * the server is listening.
       *
       * @param {?Function} fn
       * @api public
       */
      end(fn) {
        let complete = false;
        // superagent rejects a second end(), so only the first one releases the
        // server it is still using.
        const releases = !this._ended;
        this._ended = true;
    
        const finish = (err, res) => {
          if (complete) return;
          complete = true;
    'use strict';
    
    /**
     * Module dependencies.
     */
    const methods = require('methods');
    const http = require('http');
    let http2;
    try {
      http2 = require('http2'); // eslint-disable-line global-require
    } catch (_) {
      // eslint-disable-line no-empty
    }
    const Test = require('./lib/test.js');
    const agent = require('./lib/agent.js');
    const cookies = require('./lib/cookies');
    
    /**
     * Test against the given `app`,
     * returning a new `Test`.
     *
     * @param {Function|Server|String} app
     * @return {Test}
     * @api public
     */
    module.exports = function(app, options = {}) {
      const obj = {};
      let target = app;
    
      if (typeof app === 'function') {
        if (options.http2) {
          if (!http2) {
            throw new Error(
              'supertest: this version of Node.js does not support http2'
            );
          }
          target = http2.createServer(app);
        } else {
          target = http.createServer(app);
        }
      }
    
      methods.forEach(function(method) {
        obj[method] = function(url) {
          var test = new Test(target, method, url, options.http2);
          if (options.http2) {
            test.http2();
          }
          return test;
        };
      });
    
      // Support previous use of del
      obj.del = obj.delete;
    
      return obj;
    };
    
    /**
     * Expose `Test`
     */
    module.exports.Test = Test;
    
    /**
     * Expose the agent function
     */
    module.exports.agent = agent;
    
    /**
     * Expose cookie assertions
     */
    module.exports.cookies = cookies;
    531 ChildProcess.prototype.unref = function unref() {
    532   if (this._handle) this._handle.unref();
    550   refCounted() {
    556   unrefCounted() {
    558       this.#channel.unref();
    568   unref() {
    570     this.#channel.unref();
    718   target.on('newListener', function() {
    863           control.unrefCounted();
    867         control.refCounted();
    ✓ • 317ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -3,3 +3,4 @@
     import { Server, Socket } from 'node:net';
    -import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';
    +import { Server as ServidorHttp } from 'node:http';
    +import type { SolicitudParticipante } from '../../../scripts/testing/bootstrap-reserva';
     
    @@ -30,3 +31,15 @@
     const items = [{ id: 1, pedido_id: 1 }];
    +const cierres: string[] = [];
    +let preparado = false;
     async function query(sql: string, parametros: unknown[] = []) {
    +  if (sql.startsWith('INSERT INTO public.productos')) {
    +    assert.equal(preparado, false);
    +    preparado = true;
    +    return { rowCount: 1, rows: [{ id: 42 }] };
    +  }
    +  if (sql.startsWith('DELETE FROM public.productos')) {
    +    assert.equal(preparado, true);
    +    preparado = false;
    +    return { rowCount: 1, rows: [{ id: 42 }] };
    +  }
       if (sql.startsWith('SELECT id, precio_base')) return { rows: [{ id: 42, precio: '2500.00' }] };
    @@ -50,17 +63,6 @@
       query() { historicos.push('db.query'); assert.fail(); },
    -});
    -sustituir('../../adopcion-reserva-pedidos', {
    -  seleccionReservadaPedidos: () => true,
    -  obtenerReservaPedidos: () => ({
    -    async verificar() {},
    -    persistencia: { query },
    -    limpieza: { async connect() { return { query, release() {} }; } },
    -    retener(motivo: string) { assert.fail(motivo); },
    -  }),
    +  pool: { async end() { cierres.push('peticion'); } },
     });
    -sustituir('../../helpers', {
    -  prepararBase() { historicos.push('prepararBase'); assert.fail(); },
    -  productoPorNombre() { historicos.push('productoPorNombre'); assert.fail(); },
    -  agente: () => ({}),
    -  async postConToken(_agente: object, ruta: string, datos: {
    +
    +function responderPedido(ruta: string, datos: {
         mesa?: string; cliente?: string; items: { productoId: number; cantidad: number }[];
    @@ -85,8 +87,110 @@
         return { status: 201, body: { id: 2, items: [{ cantidad: 100 }], total: 250000 } };
    -  },
    -});
    +}
     
    -void ejecutarCasosPedidos(new AbortController().signal).then(() => {
    +async function ejecutar() {
    +  const signal = new AbortController().signal;
    +  if (!process.send) {
    +    sustituir('../../adopcion-reserva-pedidos', {
    +      seleccionReservadaPedidos: () => true,
    +      obtenerReservaPedidos: () => ({
    +        async verificar() {},
    +        persistencia: { query },
    +        limpieza: { async connect() { return { query, release() {} }; } },
    +        retener(motivo: string) { assert.fail(motivo); },
    +      }),
    +    });
    +    sustituir('../../helpers', {
    +      prepararBase() { historicos.push('prepararBase'); assert.fail(); },
    +      productoPorNombre() { historicos.push('productoPorNombre'); assert.fail(); },
    +      agente: () => ({}),
    +      postConToken: async (_agente: object, ...argumentos: Parameters<typeof responderPedido>) => responderPedido(...argumentos),
    +    });
    +    const { ejecutarCasosPedidos } = await import('../../../scripts/testing/participante-pedidos');
    +    await ejecutarCasosPedidos(signal);
    +    assert.deepEqual(historicos, []);
    +  } else {
    +    // Sustituye el bind y el transporte debajo de Supertest. Los agentes,
    +    // su ciclo de escucha y cierre, y el after de helpers son los originales.
    +    let escuchas = 0;
    +    let cerrados = 0;
    +    ServidorHttp.prototype.listen = function (this: ServidorHttp, ...argumentos: unknown[]) {
    +      assert.deepEqual(argumentos, [0, '127.0.0.1']);
    +      escuchas++;
    +      this.address = () => ({ address: '127.0.0.1', port: 12345, family: 'IPv4' });
    +      queueMicrotask(() => this.emit('listening'));
    +      return this;
    +    };
    +    ServidorHttp.prototype.close = function (this: ServidorHttp, callback?: () => void) {
    +      this.address = () => null;
    +      queueMicrotask(() => {
    +        cerrados++;
    +        this.emit('close');
    +        callback?.();
    +      });
    +      return this;
    +    };
    +    const { Test } = require('supertest') as typeof import('supertest');
    +    Object.defineProperty(Object.getPrototypeOf(Test.prototype), 'end', {
    +      value(this: { method: string; url: string; _data: Parameters<typeof responderPedido>[1] },
    +        callback: (error: null, respuesta: object) => void) {
    +        const ruta = new URL(this.url).pathname;
    +        if (this.method === 'GET') {
    +          assert.equal(ruta, '/api/csrf-token');
    +          callback(null, { status: 200, body: { token: 'csrf' } });
    +        } else {
    +          assert.equal(this.method, 'POST');
    +          callback(null, responderPedido(ruta, this._data));
    +        }
    +      },
    +    });
    +    sustituir('../../../src/app', { __esModule: true, default: () => assert.fail('No se ejecuta la app.') });
    +    sustituir('../../../src/inicializar', { inicializarBase: () => assert.fail('No se prepara la base histórica.') });
    +    sustituir('../../../src/testing/proveedor-conexiones-reservadas', {
    +      instalarProveedorReservado() {},
    +      crearPoolReservado: ({ proposito }: { proposito: string }) => ({
    +        query, async connect() { return { query, release() {} }; },
    +        async end() { cierres.push(proposito); },
    +      }),
    +    });
    +    const { ejecutarParticipantePedidos } = await import('../../../scripts/testing/participante-pedidos');
    +    const { acreditarParticipante } = await import('../../../scripts/testing/bootstrap-reserva');
    +    const solicitud = {
    +      ejecucion: 'pedidos', modo: 'test', proceso: { pid: process.pid, inicio: '20' },
    +      destino: { instancia: 'piloto', base: 'origen_test' },
    +      seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'],
    +    } as const satisfies SolicitudParticipante;
    +    // El controlador real conserva un listener de mensajes hasta que finaliza
    +    // el participante. Al terminar los casos observamos si el stream lo sigue esperando.
    +    process.on('message', () => {
    +      process.send?.({ casos, escuchas, cerrados, historicos, cierres, recursos: process.getActiveResourcesInfo() });
    +    });
    +    const canal = {
    +      etiqueta: 'canal-propio', desconexion: signal,
    +      async solicitar(presentada: SolicitudParticipante) {
    +        return acreditarParticipante({
    +          marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
    +        }, canal, presentada, { estado: () => 'activo', registrar() {} });
    +      },
    +    };
    +    await ejecutarParticipantePedidos({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } }, canal, {
    +      contexto: {
    +        ejecucion: solicitud.ejecucion, participante: String(process.pid), destino: solicitud.destino,
    +        ruta: { host: 'db-test', puerto: 5432 }, usuario: 'origen_test_app',
    +        capacidades: ['peticion', 'preparacion', 'persistencia', 'limpieza'],
    +      },
    +      acreditarParticipante: async () => true,
    +      puertos: {
    +        sesion: { perdida: signal, comprobar: async () => 'vigente', invalidar: () => assert.fail() },
    +        retenerBarrera: motivo => assert.fail(motivo), diagnosticar() {},
    +      },
    +      adquirir: async () => assert.fail('No se abre PostgreSQL.'),
    +    }, async () => true);
    +    assert.deepEqual(historicos, ['after']);
    +    assert.deepEqual(cierres, ['peticion', 'peticion', 'preparacion', 'persistencia', 'limpieza']);
    +    assert.equal(preparado, false);
    +    assert.equal(escuchas, 6);
    +    assert.equal(cerrados, escuchas);
    +    process.disconnect?.();
    +  }
       assert.deepEqual(casos, ['CA-19', 'sin mesa', 'sin cliente']);
    -  assert.deepEqual(historicos, []);
       assert.deepEqual(pedidos, [{ id: 1 }]);
    @@ -94,5 +198,8 @@
       console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
    -}).catch(error => {
    +}
    +
    +void ejecutar().catch(error => {
       console.error(error);
       process.exitCode = 1;
    +  process.disconnect?.();
     });

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -11,5 +11,6 @@
       value(hook: () => unknown) {
    -    registrarAfter(() => {
    +    registrarAfter(async () => {
           historicos.push('after');
    -      return hook();
    +      await hook();
    +      process.send?.({ casos, recursos: process.getActiveResourcesInfo() });
         });
    @@ -163,5 +164,3 @@
         // el participante. Al terminar los casos observamos si el stream lo sigue esperando.
    -    process.on('message', () => {
    -      process.send?.({ casos, escuchas, cerrados, historicos, cierres, recursos: process.getActiveResourcesInfo() });
    -    });
    +    process.on('message', () => {});
         const canal = {

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -1,2 +1,3 @@
    -import { execFile } from 'node:child_process';
    +import { execFile, spawn } from 'node:child_process';
    +import { once } from 'node:events';
     import { promisify } from 'node:util';
    @@ -4,4 +5,3 @@
     
    -it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
    -  const { stdout } = await promisify(execFile)(process.execPath, ['--eval', `
    +const fixture = `
         const { registerHooks } = require('node:module');
    @@ -21,4 +21,29 @@
         require('./tests/vitest/fixtures/pedidos-runner.ts');
    -  `], { timeout: 10_000 });
    +  `;
    +
    +it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
    +  const { stdout } = await promisify(execFile)(process.execPath, ['--eval', fixture], { timeout: 10_000 });
       expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
     });
    +
    +it('CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado', async () => {
    +  const hijo = spawn(process.execPath, ['--eval', fixture], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    +  const salida = once(hijo, 'exit');
    +  let stderr = '';
    +  let stdout = '';
    +  hijo.stderr.setEncoding('utf8').on('data', fragmento => { stderr += fragmento; });
    +  hijo.stdout.setEncoding('utf8').on('data', fragmento => { stdout += fragmento; });
    +  try {
    +    const etapa = await Promise.race([once(hijo, 'message', { signal: AbortSignal.timeout(4000) }), salida]);
    +    expect(etapa, stderr).toEqual([expect.objectContaining({ casos: ['CA-19', 'sin mesa', 'sin cliente'] })]);
    +    const [codigo, senal] = await Promise.race([
    +      salida,
    +      once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo con el IPC conectado']),
    +    ]);
    +    expect([codigo, senal], JSON.stringify(etapa)).toEqual([0, null]);
    +    expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
    +  } finally {
    +    if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill();
    +    await salida;
    +  }
    +}, 7000);

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed) 4659ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 4033ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AbortError: The operation was aborted
    Caused by: TimeoutError: The operation was aborted due to timeout
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    Serialized Error: { code: 23, INDEX_SIZE_ERR: 1, DOMSTRING_SIZE_ERR: 2, HIERARCHY_REQUEST_ERR: 3, WRONG_DOCUMENT_ERR: 4, INVALID_CHARACTER_ERR: 5, NO_DATA_ALLOWED_ERR: 6, NO_MODIFICATION_ALLOWED_ERR: 7, NOT_FOUND_ERR: 8, NOT_SUPPORTED_ERR: 9, INUSE_ATTRIBUTE_ERR: 10, INVALID_STATE_ERR: 11, SYNTAX_ERR: 12, INVALID_MODIFICATION_ERR: 13, NAMESPACE_ERR: 14, INVALID_ACCESS_ERR: 15, VALIDATION_ERR: 16, TYPE_MISMATCH_ERR: 17, SECURITY_ERR: 18, NETWORK_ERR: 19, ABORT_ERR: 20, URL_MISMATCH_ERR: 21, QUOTA_EXCEEDED_ERR: 22, TIMEOUT_ERR: 23, INVALID_NODE_TYPE_ERR: 24, DATA_CLONE_ERR: 25 }
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    
     Test Files  1 failed (1)
          Tests  1 failed | 1 passed (2)
       Start at  22:53:59
       Duration  4.93s (tests 98%, transform 1%)
    
    ✗ (1) • 5.57s

## Activity

    $ node -e "console.log(process.binding('natives')['internal/test_runner/test'].split('\n').slice(1216,1272).join('\n'))"; git diff --stat
              if (actual < threshold) {
                harness.success = false;
                process.exitCode = kGenericUserError;
                reporter.diagnostic(nesting, loc, `Error: ${NumberPrototypeToFixed(actual, 2)}% ${name} coverage does not meet threshold of ${threshold}%.`, 'error');
              }
            }
    
            reporter.coverage(nesting, loc, coverage);
          }
    
          reporter.summary(
            nesting, loc?.file, harness.success, harness.counters, duration,
          );
    
          if (harness.watching) {
            this.reported = false;
            harness.resetCounters();
            assertObj = undefined;
          } else {
            reporter.end();
          }
        }
      }
    
      isClearToSend() {
        return this.parent === null ||
          (
            this.parent.waitingOn === this.childNumber && this.parent.isClearToSend()
          );
      }
    
      finalize() {
        // By the time this function is called, the following can be relied on:
        // - The current test has completed or been cancelled.
        // - All of this test's subtests have completed or been cancelled.
        // - It is the current test's turn to report its results.
    
        // Report any subtests that have not been reported yet. Since all of the
        // subtests have finished, it's safe to pass true to
        // processReadySubtestRange(), which will finalize all remaining subtests.
        this.processReadySubtestRange(true);
    
        // Output this test's results and update the parent's waiting counter.
        this.report();
        this.parent.waitingOn++;
        this.finished = true;
    
        if (this.parent === this.root &&
            this.root.waitingOn > this.root.subtests.length) {
          // At this point all of the tests have finished running. However, there
          // might be ref'ed handles keeping the event loop alive. This gives the
          // global after() hook a chance to clean them up. The user may also
          // want to force the test runner to exit despite ref'ed handles.
          this.root.run();
        }
      }
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
     tests/vitest/fixtures/pedidos-runner.ts          | 150 +++++++++++++++++++----
     tests/vitest/reserva-pedidos-node.vitest.test.ts |  33 ++++-
     2 files changed, 157 insertions(+), 26 deletions(-)
    ✓ • 98ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -7,2 +7,10 @@
     const native = require('node:test') as typeof import('node:test');
    +const run = native.run;
    +if (process.send) Object.defineProperty(native, 'run', {
    +  value(opciones: Parameters<typeof run>[0]) {
    +    const eventos = run(opciones);
    +    eventos.on('test:fail', ({ details }) => console.error(details.error));
    +    return eventos;
    +  },
    +});
     const historicos: string[] = [];

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -36,3 +36,6 @@
       try {
    -    const etapa = await Promise.race([once(hijo, 'message', { signal: AbortSignal.timeout(4000) }), salida]);
    +    const etapa = await Promise.race([
    +      once(hijo, 'message'), salida,
    +      once(AbortSignal.timeout(4000), 'abort').then(() => ['sin evidencia de los casos']),
    +    ]);
         expect(etapa, stderr).toEqual([expect.objectContaining({ casos: ['CA-19', 'sin mesa', 'sin cliente'] })]);

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed) 1389ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 851ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
    
     Test Files  1 failed (1)
          Tests  1 failed | 1 passed (2)
       Start at  22:54:20
       Duration  1.69s (tests 95%, transform 2%, setup 1%, import 1%)
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AssertionError: expected [ …(2) ] to deeply equal [ ObjectContaining{…} ]
    
    - Expected
    + Received
    
    @@ -9,6 +9,7 @@
            "PipeWrap",
            "PipeWrap",
            "PipeWrap",
          ],
        },
    +   undefined,
      ]
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:41:27
         39|       once(AbortSignal.timeout(4000), 'abort').then(() => ['sin eviden…
         40|     ]);
         41|     expect(etapa, stderr).toEqual([expect.objectContaining({ casos: ['…
           |                           ^
         42|     const [codigo, senal] = await Promise.race([
         43|       salida,
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    ✗ (1) • 2.34s

## Activity

    $ Get-Content tests/vitest/fixtures/pedidos-runner.ts | Select-Object -First 107; git diff --check
    import assert from 'node:assert/strict';
    import { Module } from 'node:module';
    import { Server, Socket } from 'node:net';
    import { Server as ServidorHttp } from 'node:http';
    import type { SolicitudParticipante } from '../../../scripts/testing/bootstrap-reserva';
    
    const native = require('node:test') as typeof import('node:test');
    const run = native.run;
    if (process.send) Object.defineProperty(native, 'run', {
      value(opciones: Parameters<typeof run>[0]) {
        const eventos = run(opciones);
        eventos.on('test:fail', ({ details }) => console.error(details.error));
        return eventos;
      },
    });
    const historicos: string[] = [];
    const registrarAfter = native.after;
    Object.defineProperty(native, 'after', {
      value(hook: () => unknown) {
        registrarAfter(async () => {
          historicos.push('after');
          await hook();
          process.send?.({ casos, recursos: process.getActiveResourcesInfo() });
        });
      },
    });
    Server.prototype.listen = () => { throw new Error('La regresiÃ³n de Node no permite sockets.'); };
    Socket.prototype.connect = () => { throw new Error('La regresiÃ³n de Node no permite conectarse.'); };
    
    function sustituir(ruta: string, exports: object) {
      const archivo = require.resolve(ruta + '.ts');
      const modulo = new Module(archivo);
      modulo.exports = exports;
      modulo.loaded = true;
      require.cache[archivo] = modulo;
    }
    
    const casos: string[] = [];
    const pedidos = [{ id: 1 }];
    const items = [{ id: 1, pedido_id: 1 }];
    const cierres: string[] = [];
    let preparado = false;
    async function query(sql: string, parametros: unknown[] = []) {
      if (sql.startsWith('INSERT INTO public.productos')) {
        assert.equal(preparado, false);
        preparado = true;
        return { rowCount: 1, rows: [{ id: 42 }] };
      }
      if (sql.startsWith('DELETE FROM public.productos')) {
        assert.equal(preparado, true);
        preparado = false;
        return { rowCount: 1, rows: [{ id: 42 }] };
      }
      if (sql.startsWith('SELECT id, precio_base')) return { rows: [{ id: 42, precio: '2500.00' }] };
      if (sql === 'SELECT * FROM pedidos ORDER BY id') return { rows: [...pedidos] };
      if (sql === 'SELECT * FROM pedido_items ORDER BY id') return { rows: [...items] };
      if (sql.startsWith('SELECT (SELECT count(*)')) {
        return { rows: [{ pedidos: String(pedidos.length), items: String(items.length) }] };
      }
      if (sql.endsWith('FOR UPDATE')) return { rows: pedidos.filter(p => p.id === parametros[0]) };
      if (sql === 'DELETE FROM pedidos WHERE id = $1') {
        assert.deepEqual(parametros, [2]);
        pedidos.pop();
        items.pop();
        return { rowCount: 1 };
      }
      assert.ok(['BEGIN', 'COMMIT'].includes(sql), sql);
      return {};
    }
    
    sustituir('../../../src/db', {
      query() { historicos.push('db.query'); assert.fail(); },
      pool: { async end() { cierres.push('peticion'); } },
    });
    
    function responderPedido(ruta: string, datos: {
        mesa?: string; cliente?: string; items: { productoId: number; cantidad: number }[];
      }) {
        assert.equal(ruta, '/api/pedidos');
        if (!datos.mesa) {
          casos.push('sin mesa');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'La mesa no es vÃ¡lida.' } };
        }
        if (!datos.cliente) {
          casos.push('sin cliente');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'El nombre del cliente no es vÃ¡lido.' } };
        }
        casos.push('CA-19');
        assert.match(datos.cliente, /^CA19-[a-f0-9]{20}$/);
        assert.equal(datos.mesa, '3');
        assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 100 }]);
        pedidos.push({ id: 2 });
        items.push({ id: 2, pedido_id: 2 });
        return { status: 201, body: { id: 2, items: [{ cantidad: 100 }], total: 250000 } };
    }
    
    async function ejecutar() {
      const signal = new AbortController().signal;
      if (!process.send) {
        sustituir('../../adopcion-reserva-pedidos', {
          seleccionReservadaPedidos: () => true,
          obtenerReservaPedidos: () => ({
            async verificar() {},
            persistencia: { query },
            limpieza: { async connect() { return { query, release() {} }; } },
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    ✓ • 123ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -40,3 +40,5 @@
         ]);
    -    expect(etapa, stderr).toEqual([expect.objectContaining({ casos: ['CA-19', 'sin mesa', 'sin cliente'] })]);
    +    expect(etapa[0], stderr).toEqual(expect.objectContaining({
    +      casos: ['CA-19', 'sin mesa', 'sin cliente'],
    +    }));
         const [codigo, senal] = await Promise.race([

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed) 2886ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 2350ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AssertionError: [{"casos":["CA-19","sin mesa","sin cliente"],"recursos":["PipeWrap","PipeWrap","PipeWrap"]},null]: expected [ …(2) ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    -   null,
    +   "sigue vivo con el IPC conectado",
    +   undefined,
      ]
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:48:52
         46|       once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo…
         47|     ]);
         48|     expect([codigo, senal], JSON.stringify(etapa)).toEqual([0, null]);
           |                                                    ^
         49|     expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos…
         50|   } finally {
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    
     Test Files  1 failed (1)
          Tests  1 failed | 1 passed (2)
       Start at  22:54:37
       Duration  3.16s (tests 97%, transform 2%, setup 1%)
    
    ✗ (1) • 3.76s

## Assistant

La reproducción confirmó el bloqueo. Los casos originales y el `after` de los helpers terminan, pero el participante sigue vivo con el IPC referenciado. Voy a registrar el RED y limitar la corrección a la espera del stream y a la evidencia de finalización que recibe el controlador.

## Activity

    $ $ruta = 'tests/vitest/fixtures/pedidos-runner.ts'
        $utf8 = [Text.UTF8Encoding]::new($false)
        $todo = [IO.File]::ReadAllText((Join-Path (Get-Location) $ruta))
        $todo = [regex]::Replace($todo, '(?ms)(^function responderPedido\([^\r\n]*\{\r?\n)(.+?)(^\}\r?$)', { param($m) $m.Groups[1].Value + [regex]::Replace($m.Groups[2].Value, '(?m)^  ', '') + $m.Groups[3].Value })
        [IO.File]::WriteAllText((Join-Path (Get-Location) $ruta), $todo, $utf8)
        git diff --check
        git add -- tests/vitest/fixtures/pedidos-runner.ts tests/vitest/reserva-pedidos-node.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git commit -m 'test: reproducir el bloqueo IPC del participante de pedidos (rojo)' -m 'RED en Node 22: los casos originales y el hook terminan con IPC activo, pero el participante no sale. Supertest y sus cierres se ejercitan con transporte simulado sin red.' -m 'Co-Authored-By: Codex <codex@openai.com>' }
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    fatal: Unable to create 'D:/Programas/Programas/Programacion VI/trabajo-practico-4/.git/index.lock': Permission denied
    ✗ (1) • 139ms

## Activity

    $ git add -- tests/vitest/fixtures/pedidos-runner.ts tests/vitest/reserva-pedidos-node.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git commit -m 'test: reproducir el bloqueo IPC del participante de pedidos (rojo)' -m 'RED en Node 22: los casos originales y el hook terminan con IPC activo, pero el participante no sale. Supertest y sus cierres se ejercitan con transporte simulado sin red.' -m 'Co-Authored-By: Codex <codex@openai.com>' }
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    [feat/correccion-limpieza-pedidos-test-impl 88a60d0] test: reproducir el bloqueo IPC del participante de pedidos (rojo)
     2 files changed, 190 insertions(+), 46 deletions(-)
    ✓ • 317ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    @@ -40,3 +40,12 @@
       eventos.resume();
    -  await fin;
    +  // Con isolation: 'none', Node cierra el stream en beforeExit. El IPC
    +  // sigue operativo, pero su listener no debe impedir llegar a beforeExit.
    +  // Cada autorización pendiente conserva su propio temporizador referenciado.
    +  const canal = process.channel;
    +  canal?.unref();
    +  try {
    +    await fin;
    +  } finally {
    +    if (process.connected) canal?.ref();
    +  }
       signal.throwIfAborted();

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\control-piloto-docker.ts
    @@ -127,2 +127,3 @@
           () => autorizar('escuchar'));
    +    if (!await autorizar('completado')) throw fallo();
       } else if (coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
    @@ -154,2 +155,3 @@
       let trabajoBloqueado = false;
    +  let trabajoCompletado = false;
       let drenajeConfirmado = false;
    @@ -233,3 +235,6 @@
                 if (finHijo) return;
    -            finHijo = { exitoso: ejecutando && !trabajoBloqueado && codigo === 0 && senal === null };
    +            finHijo = {
    +              exitoso: ejecutando && !trabajoBloqueado && (!pedidos || trabajoCompletado) &&
    +                codigo === 0 && senal === null,
    +            };
                 resolve(finHijo);
    @@ -272,3 +277,3 @@
                 let autorizado = false;
    -            if (!trabajoBloqueado && ejecutando && proceso.connected) {
    +            if (!trabajoBloqueado && !trabajoCompletado && ejecutando && proceso.connected) {
                   const actual = await identidadLinux(identidad.pid);
    @@ -283,2 +288,4 @@
                       }).aceptada;
    +                } else if (proposito === 'completado') {
    +                  autorizado = trabajoCompletado = pedidos && registrado;
                     } else {
    @@ -309,3 +316,6 @@
           case 'estado':
    -        return { terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true };
    +        return {
    +          ...(solicitudHijo?.seleccion[0] === seleccionPedidosDocker.archivo && { completado: trabajoCompletado }),
    +          terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true,
    +        };
           case 'drenar': {

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed) 1477ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 812ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AssertionError: [{"casos":["CA-19","sin mesa","sin cliente"],"recursos":["PipeWrap","PipeWrap"]},null]: expected [ 1, null ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    +   1,
        null,
      ]
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:48:52
         46|       once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo…
         47|     ]);
         48|     expect([codigo, senal], JSON.stringify(etapa)).toEqual([0, null]);
           |                                                    ^
         49|     expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos…
         50|   } finally {
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    
     Test Files  1 failed (1)
          Tests  1 failed | 1 passed (2)
       Start at  22:56:07
       Duration  1.71s (tests 97%, setup 1%, transform 1%)
    
    ✗ (1) • 2.36s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -47,3 +47,3 @@
         ]);
    -    expect([codigo, senal], JSON.stringify(etapa)).toEqual([0, null]);
    +    expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([0, null]);
         expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed) 1295ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 745ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AssertionError: AggregateError: Falló la ejecución reservada o la limpieza de pedidos.
        at D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:196:19
        at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
        at async Object.cargarSuite (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:70:17)
        at async arrancarParticipante (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\bootstrap-reserva.ts:97:9)
        at async arrancarPedidosReservados (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:54:20)
        at async ejecutarParticipantePedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:152:20)
        at async ejecutar (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:217:9) {
      [errors]: [
        AggregateError: Falló la escucha privada o el cierre de pedidos.
            at ejecutarHttpReservado (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:145:15)
            at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
            at async D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:171:13
            at async Object.cargarSuite (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:70:17)
            at async arrancarParticipante (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\bootstrap-reserva.ts:97:9)
            at async arrancarPedidosReservados (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:54:20)
            at async ejecutarParticipantePedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:152:20)
            at async ejecutar (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:217:9) {
          [errors]: [Array]
        }
      ]
    }
    : expected [ 1, null ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    +   1,
        null,
      ]
    
     ❯ scripts/testing/participante-pedidos.ts:196:19
     ❯ Object.cargarSuite tests/adopcion-reserva-pedidos.ts:70:17
     ❯ arrancarParticipante scripts/testing/bootstrap-reserva.ts:97:9
     ❯ arrancarPedidosReservados tests/adopcion-reserva-pedidos.ts:54:20
     ❯ ejecutarParticipantePedidos scripts/testing/participante-pedidos.ts:152:20
     ❯ ejecutarHttpReservado scripts/testing/participante-pedidos.ts:145:15
     ❯ scripts/testing/participante-pedidos.ts:171:13
     ❯ Object.cargarSuite tests/adopcion-reserva-pedidos.ts:70:17
     ❯ arrancarParticipante scripts/testing/bootstrap-reserva.ts:97:9
     ❯ arrancarPedidosReservados tests/adopcion-reserva-pedidos.ts:54:20
     ❯ ejecutarParticipantePedidos scripts/testing/participante-pedidos.ts:152:20
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:48:62
         46|       once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo…
         47|     ]);
         48|     expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([…
           |                                                              ^
         49|     expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos…
         50|   } finally {
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    
     Test Files  1 failed (1)
          Tests  1 failed | 1 passed (2)
       Start at  22:56:15
       Duration  1.56s (tests 94%, transform 3%, setup 2%, import 1%, worker 1%)
    
    ✗ (1) • 2.21s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -208,3 +208,3 @@
     void ejecutar().catch(error => {
    -  console.error(error);
    +  console.error(require('node:util').inspect(error, { depth: null }));
       process.exitCode = 1;

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed) 1492ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 767ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AssertionError: AggregateError: Falló la ejecución reservada o la limpieza de pedidos.
        at D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:196:19
        at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
        at async Object.cargarSuite (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:70:17)
        at async arrancarParticipante (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\bootstrap-reserva.ts:97:9)
        at async arrancarPedidosReservados (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:54:20)
        at async ejecutarParticipantePedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:152:20)
        at async ejecutar (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:217:9) {
      [errors]: [
        AggregateError: Falló la escucha privada o el cierre de pedidos.
            at ejecutarHttpReservado (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:145:15)
            at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
            at async D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:171:13
            at async Object.cargarSuite (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:70:17)
            at async arrancarParticipante (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\bootstrap-reserva.ts:97:9)
            at async arrancarPedidosReservados (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts:54:20)
            at async ejecutarParticipantePedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:152:20)
            at async ejecutar (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:217:9) {
          [errors]: [
            Error: No se acreditó la dirección del listener de pedidos.
                at Server.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:121:30)
                at Object.onceWrapper (node:events:633:28)
                at Server.emit (node:events:531:35)
                at D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:164:39
                at node:internal/process/task_queues:149:7
                at AsyncResource.runInAsyncScope (node:async_hooks:214:14)
                at AsyncResource.runMicrotask (node:internal/process/task_queues:146:8)
                at process.processTicksAndRejections (node:internal/process/task_queues:103:5),
            Error: No se acreditó la dirección del listener de pedidos.
                at Server.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:121:30)
                at Object.onceWrapper (node:events:633:28)
                at Server.emit (node:events:531:35)
                at D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:164:39
                at node:internal/process/task_queues:149:7
                at AsyncResource.runInAsyncScope (node:async_hooks:214:14)
                at AsyncResource.runMicrotask (node:internal/process/task_queues:146:8)
                at process.processTicksAndRejections (node:internal/process/task_queues:103:5),
            Error: No se acreditó la dirección del listener de pedidos.
                at Server.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:121:30)
                at Object.onceWrapper (node:events:633:28)
                at Server.emit (node:events:531:35)
                at D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:164:39
                at node:internal/process/task_queues:149:7
                at AsyncResource.runInAsyncScope (node:async_hooks:214:14)
                at AsyncResource.runMicrotask (node:internal/process/task_queues:146:8)
                at process.processTicksAndRejections (node:internal/process/task_queues:103:5),
            Error: No se acreditó la dirección del listener de pedidos.
                at Server.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:121:30)
                at Object.onceWrapper (node:events:633:28)
                at Server.emit (node:events:531:35)
                at D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:164:39
                at node:internal/process/task_queues:149:7
                at AsyncResource.runInAsyncScope (node:async_hooks:214:14)
                at AsyncResource.runMicrotask (node:internal/process/task_queues:146:8)
                at process.processTicksAndRejections (node:internal/process/task_queues:103:5),
            Error: No se acreditó la dirección del listener de pedidos.
                at Server.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:121:30)
                at Object.onceWrapper (node:events:633:28)
                at Server.emit (node:events:531:35)
                at D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:164:39
                at node:internal/process/task_queues:149:7
                at AsyncResource.runInAsyncScope (node:async_hooks:214:14)
                at AsyncResource.runMicrotask (node:internal/process/task_queues:146:8)
                at process.processTicksAndRejections (node:internal/process/task_queues:103:5),
            Error: No se acreditó la dirección del listener de pedidos.
                at Server.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:121:30)
                at Object.onceWrapper (node:events:633:28)
                at Server.emit (node:events:531:35)
                at D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:164:39
                at node:internal/process/task_queues:149:7
                at AsyncResource.runInAsyncScope (node:async_hooks:214:14)
                at AsyncResource.runMicrotask (node:internal/process/task_queues:146:8)
                at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
          ]
        }
      ]
    }
    : expected [ 1, null ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    +   1,
        null,
      ]
    
     ❯ scripts/testing/participante-pedidos.ts:196:19
     ❯ Object.cargarSuite tests/adopcion-reserva-pedidos.ts:70:17
     ❯ arrancarParticipante scripts/testing/bootstrap-reserva.ts:97:9
     ❯ arrancarPedidosReservados tests/adopcion-reserva-pedidos.ts:54:20
     ❯ ejecutarParticipantePedidos scripts/testing/participante-pedidos.ts:152:20
     ❯ ejecutarHttpReservado scripts/testing/participante-pedidos.ts:145:15
     ❯ scripts/testing/participante-pedidos.ts:171:13
     ❯ Object.cargarSuite tests/adopcion-reserva-pedidos.ts:70:17
     ❯ arrancarParticipante scripts/testing/bootstrap-reserva.ts:97:9
     ❯ arrancarPedidosReservados tests/adopcion-reserva-pedidos.ts:54:20
     ❯ ejecutarParticipantePedidos scripts/testing/participante-pedidos.ts:152:20
     ❯ Server.<anonymous> scripts/testing/participante-pedidos.ts:121:30
     ❯ tests/vitest/fixtures/pedidos-runner.ts:164:39
     ❯ Server.<anonymous> scripts/testing/participante-pedidos.ts:121:30
     ❯ tests/vitest/fixtures/pedidos-runner.ts:164:39
     ❯ Server.<anonymous> scripts/testing/participante-pedidos.ts:121:30
     ❯ tests/vitest/fixtures/pedidos-runner.ts:164:39
     ❯ Server.<anonymous> scripts/testing/participante-pedidos.ts:121:30
     ❯ tests/vitest/fixtures/pedidos-runner.ts:164:39
     ❯ Server.<anonymous> scripts/testing/participante-pedidos.ts:121:30
     ❯ tests/vitest/fixtures/pedidos-runner.ts:164:39
     ❯ Server.<anonymous> scripts/testing/participante-pedidos.ts:121:30
     ❯ tests/vitest/fixtures/pedidos-runner.ts:164:39
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:48:62
         46|       once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo…
         47|     ]);
         48|     expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([…
           |                                                              ^
         49|     expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos…
         50|   } finally {
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    
     Test Files  1 failed (1)
          Tests  1 failed | 1 passed (2)
       Start at  22:56:23
       Duration  1.74s (tests 97%, setup 2%, transform 1%, worker 1%)
    
    ✗ (1) • 2.35s

## Reasoning

**Adjusting fake callback timing**

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -147,6 +147,7 @@
               assert.equal(ruta, '/api/csrf-token');
    -          callback(null, { status: 200, body: { token: 'csrf' } });
    +          queueMicrotask(() => callback(null, { status: 200, body: { token: 'csrf' } }));
             } else {
               assert.equal(this.method, 'POST');
    -          callback(null, responderPedido(ruta, this._data));
    +          const respuesta = responderPedido(ruta, this._data);
    +          queueMicrotask(() => callback(null, respuesta));
             }

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  1 passed (1)
          Tests  2 passed (2)
       Start at  22:56:38
       Duration  1.64s (tests 97%, setup 2%, transform 1%)
    
    ✓ • 2.25s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    @@ -4,3 +4,3 @@
     import { beforeEach, expect, it, vi } from 'vitest';
    -import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
    +import { escribirPiloto, mensajesPiloto, servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
     import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
    @@ -54,2 +54,61 @@
     
    +it.each([false, true])('CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (%s)', async completado => {
    +  const inventarioPiloto = { ...inventario, proyecto: 'pedidos' };
    +  dobles.proc.mockResolvedValue(`777 (node) S ${'0 '.repeat(18)}9876 0`);
    +  dobles.sonda.mockResolvedValue({
    +    observarSesion: async () => ({}),
    +    leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
    +    cerrar: async () => 'confirmado',
    +  });
    +  dobles.sesion.mockResolvedValue({
    +    perdida: new AbortController().signal,
    +    validarDestino: async () => true,
    +    identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
    +    verificarBloqueo: async () => undefined,
    +    cerrar: async () => undefined,
    +  });
    +  const hijo = Object.assign(new EventEmitter(), {
    +    pid: 777, connected: true, exitCode: null, signalCode: null,
    +    send: vi.fn((_mensaje: object, callback: (error: Error | null) => void) => callback(null)),
    +    disconnect() { this.connected = false; this.emit('disconnect'); },
    +    kill: vi.fn(),
    +  });
    +  dobles.fork.mockReturnValue(hijo);
    +  const { proceso, servidor } = preparar();
    +  const respuestas = mensajesPiloto(proceso.stdout);
    +  let id = 0;
    +  async function rpc(tipo: string, datos: object = {}) {
    +    await escribirPiloto(proceso.stdin, { id: ++id, tipo, ...datos });
    +    const respuesta = (await respuestas.next()).value as { ok: boolean; resultado: unknown };
    +    expect(respuesta.ok).toBe(true);
    +    return respuesta.resultado;
    +  }
    +  try {
    +    await rpc('inicio');
    +    await rpc('sonda', { inventario: inventarioPiloto });
    +    await rpc('abrir', { inventario: inventarioPiloto });
    +    await rpc('lanzar', {
    +      marca: { destino, ejecucion: 'pedidos', revision: 'revision' },
    +      plan: {
    +        destino, ejecucion: 'pedidos', modo: 'test', seleccion: [seleccionPedidosDocker.archivo],
    +        capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker),
    +      },
    +    });
    +    await rpc('ejecutar');
    +    hijo.emit('message', { id: 1, proposito: 'acreditar' });
    +    await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ id: 1, autorizado: true }, expect.any(Function)));
    +    if (completado) {
    +      hijo.emit('message', { id: 2, proposito: 'completado' });
    +      await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ id: 2, autorizado: true }, expect.any(Function)));
    +    }
    +    expect(await rpc('estado')).toEqual({ completado, terminado: false, exitoso: false });
    +    hijo.disconnect();
    +    hijo.emit('exit', 0, null);
    +    expect(await rpc('estado')).toEqual({ completado, terminado: true, exitoso: completado });
    +  } finally {
    +    proceso.stdin.end();
    +    await servidor;
    +  }
    +});
    +
     it('CA-8/CA-12: comunica evidencia de sonda cerrada y opera una sola sesión y bloqueo por el canal', async () => {

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts (13 tests | 1 failed) 13000ms
       × CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC 165ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC
    AssertionError: expected [ 1, null ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    +   1,
        null,
      ]
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:191:26
        189|     const asignado = await canal.participante({ marca, sesion, solicit…
        190|     const resultado = asignado.efectos.cargarSuite(solicitud.seleccion…
        191|     expect(await salida).toEqual([0, null]);
           |                          ^
        192|     const reloj = AbortSignal.timeout(1000);
        193|     const observado = await Promise.race([resultado, once(reloj, 'abor…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
    
    
     Test Files  1 failed | 1 passed (2)
          Tests  1 failed | 14 passed (15)
       Start at  22:57:05
       Duration  13.47s (tests 98%, transform 1%)
    
    ✗ (1) • 14.12s

## Reasoning

**Fixing beforeExit reference handling**

## Activity

    $ Get-Content tests/vitest/reserva-canal-control-piloto.vitest.test.ts | Select-Object -Skip 143 -First 55; git diff --stat; git status --short --untracked-files=no; Get-ChildItem -Name 'vitest.piloto-*'
      const c = preparar();
      c.proceso.stdin.write('{"id":1,"tipo":"inicio"}\n{"id":2,"tipo":"query"}\n');
      await expect(c.servidor).rejects.toThrow(/canal del control/);
      expect(dobles.sonda).not.toHaveBeenCalled();
      expect(dobles.sesion).not.toHaveBeenCalled();
    });
    
    it('CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC', async () => {
      const { fork: forkReal } = await vi.importActual<typeof import('node:child_process')>('node:child_process');
      const hijo = forkReal('-e', [`
        const assert = require('node:assert/strict');
        process.once('message', async ({ tipo }) => {
          assert.equal(tipo, 'ejecutar');
          process.on('message', () => {});
          await require('node:test').test('recorrido aislado', () => assert.ok(process.connected));
          // Una peticiÃ³n invÃ¡lida hace que el controlador retire el canal.
          process.send({ id: 1, proposito: null });
        });
      `], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
      const salida = once(hijo, 'exit');
      dobles.fork.mockReturnValue(hijo);
      dobles.proc.mockResolvedValue(`${hijo.pid} (node) S ${'0 '.repeat(18)}9876 0`);
      const inventarioPiloto = { ...inventario, proyecto: 'pedidos' };
      dobles.sonda.mockResolvedValue({
        observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
        leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
        cerrar: async () => 'confirmado',
      });
      dobles.sesion.mockResolvedValue({
        perdida: new AbortController().signal,
        validarDestino: async () => true,
        identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
        verificarBloqueo: async () => undefined,
        cerrar: async () => undefined,
      });
      const c = preparar();
      const canal = await conectarCanalControlPiloto(c.proceso, undefined, async () => {}, async () => true);
      try {
        await canal.abrirSonda({
          inventario: inventarioPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true,
        });
        const sesion = await canal.conectarControl(perfil, inventarioPiloto);
        const marca = { destino, ejecucion: 'pedidos', revision: 'revision' };
        const solicitud = { ejecucion: marca.ejecucion, destino, modo: 'test' as const,
          capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker), seleccion: [seleccionPedidosDocker.archivo] };
        const asignado = await canal.participante({ marca, sesion, solicitud });
        const resultado = asignado.efectos.cargarSuite(solicitud.seleccion).catch((error: unknown) => error);
        expect(await salida).toEqual([0, null]);
        const reloj = AbortSignal.timeout(1000);
        const observado = await Promise.race([resultado, once(reloj, 'abort').then(() => 'sigue pendiente')]);
        expect(observado).toEqual(expect.objectContaining({ message: expect.stringContaining('FallÃ³ la selecciÃ³n') }));
        const drenaje = canal.drenaje({ marca, sesion, solicitud: { ...solicitud, proceso: asignado.proceso } });
        await expect(drenaje.bloquearTrabajo()).resolves.toBe('incierto');
        expect(dobles.detenerEsbuild).not.toHaveBeenCalled();
      } finally {
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
     scripts/testing/control-piloto-docker.ts           | 16 ++++--
     scripts/testing/participante-pedidos.ts            | 11 +++-
     tests/vitest/fixtures/pedidos-runner.ts            |  7 +--
     .../reserva-canal-control-piloto.vitest.test.ts    | 61 +++++++++++++++++++++-
     tests/vitest/reserva-pedidos-node.vitest.test.ts   |  2 +-
     5 files changed, 88 insertions(+), 9 deletions(-)
     M scripts/testing/control-piloto-docker.ts
     M scripts/testing/participante-pedidos.ts
     M tests/vitest/fixtures/pedidos-runner.ts
     M tests/vitest/reserva-canal-control-piloto.vitest.test.ts
     M tests/vitest/reserva-pedidos-node.vitest.test.ts
    ✓ • 203ms

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts(73,49): error TS2339: Property 'emit' does not exist on type '{ pid: number; connected: boolean; exitCode: null; signalCode: null; send: Mock<(_mensaje: object, callback: (error: Error | null) => void) => void>; disconnect(): void; kill: Mock<...>; }'.
    tests/vitest/reserva-pedidos-node.vitest.test.ts(34,3): error TS18047: 'hijo.stderr' is possibly 'null'.
    tests/vitest/reserva-pedidos-node.vitest.test.ts(35,3): error TS18047: 'hijo.stdout' is possibly 'null'.
    ✗ (1) • 10.56s

## Reasoning

**Preparo el precargador temporal**

## Activity

    $ $parchePiloto = Join-Path $env:TEMP ('piloto-' + [guid]::NewGuid() + '.diff')
        git diff --output=$parchePiloto -- scripts/testing/participante-pedidos.ts scripts/testing/control-piloto-docker.ts
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git apply --reverse $parchePiloto
        if ($LASTEXITCODE -ne 0) { Remove-Item -LiteralPath $parchePiloto; exit 1 }
        try {
        $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts -t 'tras los casos|salida 0 acredita'
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        
        } finally {
          git apply $parchePiloto
          $restauradoPiloto = $LASTEXITCODE
          if ($restauradoPiloto -eq 0) { Remove-Item -LiteralPath $parchePiloto }
        }
        if ($restauradoPiloto -ne 0) { exit $restauradoPiloto }
        exit $pilotoExit
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts (13 tests | 2 failed | 11 skipped) 1140ms
       × CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (false) 75ms
       × CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (true) 1064ms
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed | 1 skipped) 2341ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado 2340ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (false)
    AssertionError: expected { terminado: false, exitoso: false } to deeply equal { completado: false, …(2) }
    
    - Expected
    + Received
    
      {
    -   "completado": false,
        "exitoso": false,
        "terminado": false,
      }
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:104:33
        102|       await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ …
        103|     }
        104|     expect(await rpc('estado')).toEqual({ completado, terminado: false…
           |                                 ^
        105|     hijo.disconnect();
        106|     hijo.emit('exit', 0, null);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (true)
    AssertionError: expected "vi.fn()" to be called with arguments: [ { id: 2, autorizado: true }, …(1) ]
    
    Received:
    
      1st vi.fn() call:
    
      [
        {
    -     "autorizado": true,
    -     "id": 2,
    +     "inventario": {
    +       "destino": {
    +         "base": "origen_test",
    +         "instancia": "instancia",
    +       },
    +       "direccionPostgres": "172.28.0.2",
    +       "proyecto": "pedidos",
    +       "ruta": {
    +         "host": "db-test",
    +         "puerto": 5432,
    +       },
    +     },
    +     "solicitud": {
    +       "capacidades": [
    +         "leer",
    +         "preparar",
    +         "escuchar",
    +       ],
    +       "destino": {
    +         "base": "origen_test",
    +         "instancia": "instancia",
            },
    -   Any<Function>,
    +       "ejecucion": "pedidos",
    +       "modo": "test",
    +       "proceso": {
    +         "inicio": "9876",
    +         "pid": 777,
    +       },
    +       "seleccion": [
    +         "tests/pedidos.test.ts",
    +       ],
    +     },
    +     "tipo": "ejecutar",
    +   },
    +   [Function anonymous],
      ]
    
      2nd vi.fn() call:
    
      [
        {
          "autorizado": true,
    -     "id": 2,
    +     "id": 1,
        },
    -   Any<Function>,
    +   [Function anonymous],
      ]
    
      3rd vi.fn() call:
    
      [
        {
    -     "autorizado": true,
    +     "autorizado": false,
          "id": 2,
        },
    -   Any<Function>,
    +   [Function anonymous],
      ]
    
    
    Number of calls: 3
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:102:48
        100|     if (completado) {
        101|       hijo.emit('message', { id: 2, proposito: 'completado' });
        102|       await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ …
           |                                                ^
        103|     }
        104|     expect(await rpc('estado')).toEqual({ completado, terminado: false…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado
    AssertionError: [{"casos":["CA-19","sin mesa","sin cliente"],"recursos":["PipeWrap","PipeWrap","PipeWrap"]},null]: expected [ …(2) ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    -   null,
    +   "sigue vivo con el IPC conectado",
    +   undefined,
      ]
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:48:62
         46|       once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo…
         47|     ]);
         48|     expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([…
           |                                                              ^
         49|     expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos…
         50|   } finally {
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯
    
    
     Test Files  2 failed (2)
          Tests  3 failed | 12 skipped (15)
       Start at  22:58:04
       Duration  2.67s (tests 96%, import 1%, transform 1%, setup 1%)
    
    ✗ (1) • 3.38s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    @@ -103,6 +103,9 @@
         }
    -    expect(await rpc('estado')).toEqual({ completado, terminado: false, exitoso: false });
    +    const antesDeSalir = await rpc('estado');
         hijo.disconnect();
         hijo.emit('exit', 0, null);
    -    expect(await rpc('estado')).toEqual({ completado, terminado: true, exitoso: completado });
    +    const despuesDeSalir = await rpc('estado');
    +    expect(despuesDeSalir).toMatchObject({ terminado: true, exitoso: completado });
    +    expect(antesDeSalir).toEqual({ completado, terminado: false, exitoso: false });
    +    expect(despuesDeSalir).toHaveProperty('completado', completado);
       } finally {

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    @@ -72,3 +72,3 @@
         send: vi.fn((_mensaje: object, callback: (error: Error | null) => void) => callback(null)),
    -    disconnect() { this.connected = false; this.emit('disconnect'); },
    +    disconnect() { hijo.connected = false; hijo.emit('disconnect'); },
         kill: vi.fn(),

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -28,9 +28,10 @@
     
    -it('CA-19/CA-20: tras los casos y el hook de cierre, el participante termina con IPC conectado', async () => {
    +it('CA-19/CA-20: tras los casos y el hook de cierre, el participante termina sin que el supervisor desconecte el IPC', async () => {
       const hijo = spawn(process.execPath, ['--eval', fixture], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
       const salida = once(hijo, 'exit');
    +  const cierre = once(hijo, 'close');
       let stderr = '';
       let stdout = '';
    -  hijo.stderr.setEncoding('utf8').on('data', fragmento => { stderr += fragmento; });
    -  hijo.stdout.setEncoding('utf8').on('data', fragmento => { stdout += fragmento; });
    +  hijo.stderr?.setEncoding('utf8').on('data', fragmento => { stderr += fragmento; });
    +  hijo.stdout?.setEncoding('utf8').on('data', fragmento => { stdout += fragmento; });
       try {
    @@ -48,2 +49,3 @@
         expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([0, null]);
    +    await cierre;
         expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
    @@ -51,3 +53,3 @@
         if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill();
    -    await salida;
    +    await cierre;
       }

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -211,3 +211,3 @@
       process.exitCode = 1;
    -  process.disconnect?.();
    +  if (process.connected) process.disconnect?.();
     });

## Activity

    $ $parchePiloto = Join-Path $env:TEMP ('piloto-' + [guid]::NewGuid() + '.diff')
        git diff --output=$parchePiloto -- scripts/testing/participante-pedidos.ts scripts/testing/control-piloto-docker.ts
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git apply --reverse $parchePiloto
        if ($LASTEXITCODE -ne 0) { Remove-Item -LiteralPath $parchePiloto; exit 1 }
        try {
        $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts -t 'tras los casos|salida 0 acredita'
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        
        } finally {
          git apply $parchePiloto
          $restauradoPiloto = $LASTEXITCODE
          if ($restauradoPiloto -eq 0) { Remove-Item -LiteralPath $parchePiloto }
        }
        if ($restauradoPiloto -ne 0) { exit $restauradoPiloto }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts (13 tests | 2 failed | 11 skipped) 1169ms
       × CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (false) 93ms
       × CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (true) 1074ms
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (2 tests | 1 failed | 1 skipped) 2354ms
       × CA-19/CA-20: tras los casos y el hook de cierre, el participante termina sin que el supervisor desconecte el IPC 2352ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (false)
    AssertionError: expected { terminado: true, exitoso: true } to match object { terminado: true, exitoso: false }
    
    - Expected
    + Received
    
      {
    -   "exitoso": false,
    +   "exitoso": true,
        "terminado": true,
      }
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:108:28
        106|     hijo.emit('exit', 0, null);
        107|     const despuesDeSalir = await rpc('estado');
        108|     expect(despuesDeSalir).toMatchObject({ terminado: true, exitoso: c…
           |                            ^
        109|     expect(antesDeSalir).toEqual({ completado, terminado: false, exito…
        110|     expect(despuesDeSalir).toHaveProperty('completado', completado);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-19/CA-20: la salida 0 acredita éxito solo con confirmación previa (true)
    AssertionError: expected "vi.fn()" to be called with arguments: [ { id: 2, autorizado: true }, …(1) ]
    
    Received:
    
      1st vi.fn() call:
    
      [
        {
    -     "autorizado": true,
    -     "id": 2,
    +     "inventario": {
    +       "destino": {
    +         "base": "origen_test",
    +         "instancia": "instancia",
    +       },
    +       "direccionPostgres": "172.28.0.2",
    +       "proyecto": "pedidos",
    +       "ruta": {
    +         "host": "db-test",
    +         "puerto": 5432,
    +       },
    +     },
    +     "solicitud": {
    +       "capacidades": [
    +         "leer",
    +         "preparar",
    +         "escuchar",
    +       ],
    +       "destino": {
    +         "base": "origen_test",
    +         "instancia": "instancia",
            },
    -   Any<Function>,
    +       "ejecucion": "pedidos",
    +       "modo": "test",
    +       "proceso": {
    +         "inicio": "9876",
    +         "pid": 777,
    +       },
    +       "seleccion": [
    +         "tests/pedidos.test.ts",
    +       ],
    +     },
    +     "tipo": "ejecutar",
    +   },
    +   [Function anonymous],
      ]
    
      2nd vi.fn() call:
    
      [
        {
          "autorizado": true,
    -     "id": 2,
    +     "id": 1,
        },
    -   Any<Function>,
    +   [Function anonymous],
      ]
    
      3rd vi.fn() call:
    
      [
        {
    -     "autorizado": true,
    +     "autorizado": false,
          "id": 2,
        },
    -   Any<Function>,
    +   [Function anonymous],
      ]
    
    
    Number of calls: 3
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:102:48
        100|     if (completado) {
        101|       hijo.emit('message', { id: 2, proposito: 'completado' });
        102|       await vi.waitFor(() => expect(hijo.send).toHaveBeenCalledWith({ …
           |                                                ^
        103|     }
        104|     const antesDeSalir = await rpc('estado');
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯
    
     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: tras los casos y el hook de cierre, el participante termina sin que el supervisor desconecte el IPC
    AssertionError: [{"casos":["CA-19","sin mesa","sin cliente"],"recursos":["PipeWrap","PipeWrap","PipeWrap"]},null]: expected [ …(2) ] to deeply equal [ +0, null ]
    
    - Expected
    + Received
    
      [
    -   0,
    -   null,
    +   "sigue vivo con el IPC conectado",
    +   undefined,
      ]
    
     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts:49:62
         47|       once(AbortSignal.timeout(1500), 'abort').then(() => ['sigue vivo…
         48|     ]);
         49|     expect([codigo, senal], stderr || JSON.stringify(etapa)).toEqual([…
           |                                                              ^
         50|     await cierre;
         51|     expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯
    
    
     Test Files  2 failed (2)
          Tests  3 failed | 12 skipped (15)
       Start at  22:58:41
       Duration  2.82s (tests 90%, transform 7%, import 2%, setup 1%)
    
    ✗ (1) • 3.52s

## Activity

    $ git add -- tests/vitest/fixtures/pedidos-runner.ts tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git commit --amend -m 'test: reproducir el bloqueo IPC del participante de pedidos (rojo)' -m 'RED sobre 3767912 con Node 22: los casos y el hook terminan con IPC activo, pero el participante no sale. Dos regresiones de protocolo también fallan: falta la confirmación de trabajo y se acepta una salida 0 sin evidencia de ejecución.' -m 'Co-Authored-By: Codex <codex@openai.com>' }
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    [feat/correccion-limpieza-pedidos-test-impl d053e18] test: reproducir el bloqueo IPC del participante de pedidos (rojo)
     Date: Tue Dec 22 22:55:43 2026 -0300
     3 files changed, 257 insertions(+), 48 deletions(-)
    ✓ • 399ms

## Activity

    $ $pilotoPreload = Join-Path $env:TEMP ('origen-piloto-os-' + [guid]::NewGuid() + '.cjs')
        $pilotoNodeOptions = $env:NODE_OPTIONS
        try {
          Set-Content -LiteralPath $pilotoPreload -Encoding UTF8 -Value @'
        const os = require('node:os');
        const original = os.userInfo;
        os.userInfo = (...args) => {
          try { return original(...args); }
          catch (error) {
            if (process.platform !== 'win32' || error.info?.syscall !== 'uv_os_get_passwd' || error.info.code !== 'ENOMEM') throw error;
            return { username: process.env.USERNAME || 'origen-piloto' };
          }
        };
        '@
          $env:NODE_OPTIONS = ("$pilotoNodeOptions --require " + '"' + $pilotoPreload + '"').Trim()
        $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        
        } finally {
          $env:NODE_OPTIONS = $pilotoNodeOptions
          Remove-Item -LiteralPath $pilotoPreload
        }
        exit $pilotoExit
    node:internal/modules/cjs/loader:1433
      throw err;
      ^
    
    Error: Cannot find module 'C:UsersAiluAppDataLocalTemporigen-piloto-os-fd11d700-c2eb-4c02-9eaa-c77a2b2e78a3.cjs'
    Require stack:
    - internal/preload
        at Function._resolveFilename (node:internal/modules/cjs/loader:1430:15)
        at defaultResolveImpl (node:internal/modules/cjs/loader:1040:19)
        at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1045:22)
        at Function._load (node:internal/modules/cjs/loader:1216:25)
        at wrapModuleLoad (node:internal/modules/cjs/loader:254:19)
        at Module.require (node:internal/modules/cjs/loader:1527:12)
        at node:internal/modules/cjs/loader:2071:12
        at loadPreloadModules (node:internal/process/pre_execution:756:5)
        at setupUserModules (node:internal/process/pre_execution:231:5)
        at prepareExecution (node:internal/process/pre_execution:159:5) {
      code: 'MODULE_NOT_FOUND',
      requireStack: [ 'internal/preload' ]
    }
    
    Node.js v22.23.3
    ✗ (1) • 152ms

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 10.57s

## Activity

    $ git diff --check 3767912; git diff --stat 3767912; git log -2 --format='%h %s%n%b'; git diff -- scripts/testing/control-piloto-docker.ts scripts/testing/participante-pedidos.ts
     scripts/testing/control-piloto-docker.ts           |  16 +-
     scripts/testing/participante-pedidos.ts            |  11 +-
     tests/vitest/fixtures/pedidos-runner.ts            | 201 ++++++++++++++++-----
     .../reserva-canal-control-piloto.vitest.test.ts    |  64 ++++++-
     tests/vitest/reserva-pedidos-node.vitest.test.ts   |  40 +++-
     5 files changed, 280 insertions(+), 52 deletions(-)
    d053e18 test: reproducir el bloqueo IPC del participante de pedidos (rojo)
    RED sobre 3767912 con Node 22: los casos y el hook terminan con IPC activo, pero el participante no sale. Dos regresiones de protocolo también fallan: falta la confirmación de trabajo y se acepta una salida 0 sin evidencia de ejecución.
    
    Co-Authored-By: Codex <codex@openai.com>
    
    3767912 feat: acotar el cierre del piloto reservado de pedidos (verde)
    GREEN: 66 regresiones aisladas con Node 22, typecheck y git diff --check. Un cierre incierto desvincula el host del adjunto local y conserva la marca.
    
    Co-authored-by: Codex <codex@openai.com>
    
    diff --git a/scripts/testing/control-piloto-docker.ts b/scripts/testing/control-piloto-docker.ts
    index 2a28671..35500cd 100644
    --- a/scripts/testing/control-piloto-docker.ts
    +++ b/scripts/testing/control-piloto-docker.ts
    @@ -125,6 +125,7 @@ async function ejecutarHijoPiloto() {
         const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
         await ejecutarParticipantePedidosPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion,
           () => autorizar('escuchar'));
    +    if (!await autorizar('completado')) throw fallo();
       } else if (coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
         const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
         await ejecutarParticipanteCatalogoPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion);
    @@ -152,6 +153,7 @@ export async function servirControlPiloto(entrada: Readable, salida: Writable, e
       let solicitudHijo: SolicitudParticipante | undefined;
       let ejecutando = false;
       let trabajoBloqueado = false;
    +  let trabajoCompletado = false;
       let drenajeConfirmado = false;
       let catalogoVacio = false;
       async function atender(mensaje: Record<string, unknown>): Promise<object> {
    @@ -231,7 +233,10 @@ export async function servirControlPiloto(entrada: Readable, salida: Writable, e
               let salida: { codigo: number | null; senal: NodeJS.Signals | null } | undefined;
               const registrarFin = (codigo: number | null, senal: NodeJS.Signals | null) => {
                 if (finHijo) return;
    -            finHijo = { exitoso: ejecutando && !trabajoBloqueado && codigo === 0 && senal === null };
    +            finHijo = {
    +              exitoso: ejecutando && !trabajoBloqueado && (!pedidos || trabajoCompletado) &&
    +                codigo === 0 && senal === null,
    +            };
                 resolve(finHijo);
               };
               // No hay pipes de stdio del participante. Si cerramos IPC desde el padre,
    @@ -270,7 +275,7 @@ export async function servirControlPiloto(entrada: Readable, salida: Writable, e
                 if (!objeto(peticion) || peticion.id !== ++ultimo || typeof peticion.proposito !== 'string') throw fallo();
                 const proposito = peticion.proposito;
                 let autorizado = false;
    -            if (!trabajoBloqueado && ejecutando && proceso.connected) {
    +            if (!trabajoBloqueado && !trabajoCompletado && ejecutando && proceso.connected) {
                   const actual = await identidadLinux(identidad.pid);
                   await control.verificarBloqueo();
                   if (actual.inicio === identidad.inicio && !trabajoBloqueado && !control.perdida.aborted) {
    @@ -281,6 +286,8 @@ export async function servirControlPiloto(entrada: Readable, salida: Writable, e
                         estado: () => 'activo',
                         registrar() { registrado = true; },
                       }).aceptada;
    +                } else if (proposito === 'completado') {
    +                  autorizado = trabajoCompletado = pedidos && registrado;
                     } else {
                       autorizado = registrado && (proposito === 'vigencia' || propositos.includes(proposito) ||
                         (pedidos && proposito === 'escuchar'));
    @@ -307,7 +314,10 @@ export async function servirControlPiloto(entrada: Readable, salida: Writable, e
             ));
             return { iniciado: true };
           case 'estado':
    -        return { terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true };
    +        return {
    +          ...(solicitudHijo?.seleccion[0] === seleccionPedidosDocker.archivo && { completado: trabajoCompletado }),
    +          terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true,
    +        };
           case 'drenar': {
             const exitoObservado = !trabajoBloqueado && finHijo?.exitoso === true;
             trabajoBloqueado = true;
    diff --git a/scripts/testing/participante-pedidos.ts b/scripts/testing/participante-pedidos.ts
    index c471bd0..b2f356a 100644
    --- a/scripts/testing/participante-pedidos.ts
    +++ b/scripts/testing/participante-pedidos.ts
    @@ -38,7 +38,16 @@ export async function ejecutarCasosPedidos(signal: AbortSignal): Promise<void> {
       });
       const fin = finished(eventos, { cleanup: true });
       eventos.resume();
    -  await fin;
    +  // Con isolation: 'none', Node cierra el stream en beforeExit. El IPC
    +  // sigue operativo, pero su listener no debe impedir llegar a beforeExit.
    +  // Cada autorización pendiente conserva su propio temporizador referenciado.
    +  const canal = process.channel;
    +  canal?.unref();
    +  try {
    +    await fin;
    +  } finally {
    +    if (process.connected) canal?.ref();
    +  }
       signal.throwIfAborted();
       if (pendientes.size || gruposOmitidos !== 1 || gruposEjecutados !== 1) {
         errores.push(new Error('La selección reservada de pedidos quedó incompleta.'));
    ✓ • 115ms

## Activity

    $ $pilotoPreload = Join-Path $env:TEMP ('origen-piloto-os-' + [guid]::NewGuid() + '.cjs')
        $pilotoNodeOptions = $env:NODE_OPTIONS
        try {
          Set-Content -LiteralPath $pilotoPreload -Encoding UTF8 -Value @'
        const os = require('node:os');
        const original = os.userInfo;
        os.userInfo = (...args) => {
          try { return original(...args); }
          catch (error) {
            if (process.platform !== 'win32' || error.info?.syscall !== 'uv_os_get_passwd' || error.info.code !== 'ENOMEM') throw error;
            return { username: process.env.USERNAME || 'origen-piloto' };
          }
        };
        '@
          $env:NODE_OPTIONS = ("$pilotoNodeOptions --require " + '"' + $pilotoPreload.Replace('\', '/') + '"').Trim()
        $pilotoConfig = Join-Path (Get-Location) ('vitest.piloto-' + [guid]::NewGuid() + '.mts')
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        
        } finally {
          $env:NODE_OPTIONS = $pilotoNodeOptions
          Remove-Item -LiteralPath $pilotoPreload
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  8 passed (8)
          Tests  77 passed (77)
       Start at  23:00:07
       Duration  14.06s (tests 88%, import 5%, transform 4%, setup 3%)
    
    ✓ • 14.80s

## Assistant

Pasaron las 77 regresiones pertinentes y el typecheck. El controlador de pedidos distingue el trabajo completado de la salida del proceso y requiere ambas evidencias para registrar éxito. El piloto real de WSL2 queda sin verificar en esta sesión.

## Activity

    $ git diff --check 3767912
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git add -- scripts/testing/participante-pedidos.ts scripts/testing/control-piloto-docker.ts
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git commit -m 'feat: completar el participante reservado de pedidos sin bloquear IPC (verde)' -m 'GREEN: 77 regresiones pertinentes con Node 22, typecheck y git diff --check. El stream termina sin que el IPC retenga el event loop. El controlador exige confirmación de trabajo y salida natural antes de considerar exitoso el participante.' -m 'Co-Authored-By: Codex <codex@openai.com>'
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git diff --check 3767912 HEAD
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git log -2 --format='%h %s%n%b'
        git status --short --untracked-files=no
        Get-ChildItem -Name 'vitest.piloto-*'
        Get-ChildItem -LiteralPath $env:TEMP -Filter 'origen-piloto-os-*.cjs' -Name
    [feat/correccion-limpieza-pedidos-test-impl 05eb5e6] feat: completar el participante reservado de pedidos sin bloquear IPC (verde)
     2 files changed, 23 insertions(+), 4 deletions(-)
    05eb5e6 feat: completar el participante reservado de pedidos sin bloquear IPC (verde)
    GREEN: 77 regresiones pertinentes con Node 22, typecheck y git diff --check. El stream termina sin que el IPC retenga el event loop. El controlador exige confirmación de trabajo y salida natural antes de considerar exitoso el participante.
    
    Co-Authored-By: Codex <codex@openai.com>
    
    d053e18 test: reproducir el bloqueo IPC del participante de pedidos (rojo)
    RED sobre 3767912 con Node 22: los casos y el hook terminan con IPC activo, pero el participante no sale. Dos regresiones de protocolo también fallan: falta la confirmación de trabajo y se acepta una salida 0 sin evidencia de ejecución.
    
    Co-Authored-By: Codex <codex@openai.com>
    
    ✓ • 481ms

## Assistant

Reproduje el bloqueo de CA-19 y CA-20 con Node 22. Los casos originales y el `after` de los helpers terminaban, pero `node:test` esperaba `beforeExit` para cerrar el stream. El listener IPC mantenía vivo al participante e impedía llegar a `beforeExit`.

La corrección mantiene el IPC operativo sin retener el event loop mientras se espera el stream. El controlador registra por separado la confirmación del trabajo, que incluye la limpieza y el cierre de pools, y la salida del proceso. Exige ambas para declarar éxito y conserva la marca si el drenaje queda incierto. El piloto de catálogo, las selecciones y las aserciones originales se preservaron.

| Etapa | Commit | Resultado |
|---|---|---|
| RED | `d053e18` | Tres regresiones fallaron sobre `3767912`: el bloqueo IPC y dos casos del protocolo de cierre. |
| GREEN | `05eb5e6` | Pasaron 77 regresiones pertinentes, `npm run typecheck` y `git diff --check`. |

Vitest conservó los `setupFiles` y usó `envFile: false`. Eliminé la configuración temporal y la adaptación local para el error de `os.userInfo()` de `tsx` en Windows. El piloto real en WSL2 queda sin verificar. No hubo push ni PR.
