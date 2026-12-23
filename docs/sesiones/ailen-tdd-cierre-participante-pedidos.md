# Codex conversation

## User

Trabajá exclusivamente sobre la corrección del fallo operativo del piloto reservado de CA-19 y CA-20, dentro del alcance de las specs aprobadas. HEAD actual: 4141821.

La recuperación del entorno fallido ya fue autorizada y completada mediante el supervisor. El proyecto privado fue descartado, la marca persistente liberada, los recursos ajenos permanecieron intactos y el repositorio está limpio.

**Evidencia del fallo real:**

- Docker Desktop con WSL2, Node 22.
- La acreditación inicial, reserva, identidad y preparación del participante avanzaron correctamente.
- El controlador confirmó el inicio del participante.
- Las consultas posteriores devolvieron repetidamente terminado:false, exitoso:false, mientras la reserva seguía vigente.
- docker top mostró únicamente el controlador Node y esbuild, sin el proceso participante.
- El host informó que no pudo confirmar el recorrido, pero permaneció bloqueado durante más de 15 minutos.
- Fue necesario detener el controlador. ExitCode 137, OOMKilled false.
- No se acreditó el resultado real de CA-19 ni CA-20.

**Archivos relevantes:**

- scripts/testing/control-piloto-docker.ts
- scripts/testing/entrada-piloto-docker.ts
- scripts/testing/participante-pedidos.ts
- tests/vitest/reserva-canal-control-piloto.vitest.test.ts
- tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts
- tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
- tests/vitest/fixtures/pedidos-runner.ts

**Objetivo:**

1. Investigar la causa del fallo de observación del participante y del bloqueo posterior del host.
2. Reproducirlo mediante una regresión aislada auténtica. Priorizar una reproducción con Node, fork, tsx, IPC y node:test, sin PostgreSQL, Docker, aplicación ni conexiones de red.
3. Revisar la interacción entre los eventos exit, close, disconnect y error, las promesas de finalización del hijo y los plazos de cierre del canal. Son hipótesis, no causas confirmadas.
4. Registrar el RED real en un commit independiente antes de implementar.
5. Implementar la corrección mínima necesaria y registrar el GREEN en otro commit.
6. Garantizar que los recorridos fallidos no dejen al host esperando indefinidamente, sin confundir un timeout o una terminación forzada con un cierre exitoso.
7. Mantener todas las garantías de identidad, aislamiento, reserva exclusiva, cierre supervisado y retención de la marca ante incertidumbre.

No reemplazar simplemente close por exit sin acreditar las garantías correspondientes. No simular artificialmente una confirmación exitosa.

Preservar el piloto de catálogo ya validado, las selecciones autorizadas, los casos REST originales y todas sus aserciones.

**Restricciones:**

- No ejecutar Docker ni PostgreSQL reales.
- No ejecutar reset, seed ni suites generales.
- No modificar aplicación, schema, helpers compartidos, runners generales ni tareas de otros integrantes.
- No implementar la falla 30.
- No agregar dependencias.
- No modificar specs aprobadas.
- No hacer push ni abrir PR.
- No declarar aprobados los casos reales.
- No imprimir credenciales ni archivos .env.
- No ejecutar verificaciones redundantes.

Ejecutar únicamente las regresiones pertinentes, typecheck y git diff --check. Mantener envFile:false en las pruebas aisladas cuando corresponda y retirar cualquier configuración temporal.

Agregar Co-Authored-By en los commits según las convenciones del repositorio.

Si no podés reproducir el fallo auténticamente, informalo y no fabriques un RED ni una causa confirmada.

Al finalizar, informar causa comprobada, cambios realizados, resultados RED/GREEN, commits, verificaciones, limitaciones y comando exacto para la posterior validación real autorizada.

Priorizá una solución mínima. Tenemos poco tiempo hasta la entrega y una cuota de Codex muy limitada.

## Assistant

Voy a leer las decisiones y las specs aprobadas, y seguir el ciclo del participante y del canal del host para buscar una reproducción local sin Docker ni PostgreSQL.

## Activity

    $ git status --short; git log -6 --format='%h %s%n%b'; Get-Content decisiones.md; rg -n 'CA-19|CA-20' openspec; Get-Content package.json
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
    4141821 docs: registrar evidencias TDD del perfil reservado de pedidos
    
    624ad21 feat: habilitar piloto reservado de CA-19 y CA-20 (verde)
    GREEN: 142 regresiones aisladas, selección real con Node 22, typecheck y diff check. Validación operativa WSL 2 pendiente.
    
    da48820 test: cubrir selección operativa de pedidos (rojo)
    RED aislado: 2 fallos de selección operativa y 4 escenarios verdes.
    
    9d0a605 docs: registrar evidencias TDD de adopcion reservada de pedidos
    
    a0a733a feat: conectar transporte y participante reservado de pedidos (verde)
    GREEN aislado: 139 pruebas pertinentes, typecheck y diff --check. Se mantiene el perfil operativo exclusivo del CA-1 de catálogo.
    
    37e450c test: cubrir transporte y selección reservada de pedidos (rojo)
    RED aislado: ErrorResponse con ReadyForQuery E no permite ROLLBACK y el grupo histórico ejecuta prepararBase. Los dos escenarios sin evidencia suficiente pasan inicialmente.
    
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
    openspec\specs\servidor-graphql\spec.md:142:#### Scenario: CA-19 acepta exactamente 102 400 bytes
    openspec\specs\servidor-graphql\spec.md:147:#### Scenario: CA-20 rechaza un byte de exceso
    openspec\specs\sesion\spec.md:150:#### Scenario: CA-19 un logout por GraphQL cierra la sesión para el REST
    openspec\specs\sesion\spec.md:158:#### Scenario: CA-20 yo sin sesión devuelve null
    openspec\specs\resenas\spec.md:128:#### Scenario: CA-19 rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT
    openspec\specs\resenas\spec.md:137:#### Scenario: CA-20 eliminarResena con rol ADMIN borra la reseña
    openspec\specs\administracion-usuarios\spec.md:134:#### Scenario: CA-19 actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT
    openspec\specs\administracion-usuarios\spec.md:143:#### Scenario: CA-20 actualizarUsuario cierra las sesiones del usuario afectado
    openspec\specs\administracion-productos\spec.md:140:#### Scenario: CA-19 eliminarProducto rechaza un producto inexistente con NOT_FOUND
    openspec\specs\administracion-productos\spec.md:145:#### Scenario: CA-20 rechaza un id mal formado con BAD_USER_INPUT
    openspec\specs\administracion\spec.md:137:#### Scenario: CA-19 el período incluye los dos días completos en hora de Argentina
    openspec\specs\administracion\spec.md:144:#### Scenario: CA-20 reportePorOrigen acepta un solo extremo
    openspec\specs\autorizacion\spec.md:147:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    openspec\specs\autorizacion\spec.md:157:#### Scenario: CA-20 rechaza facturacion sin sesión con UNAUTHENTICATED
    openspec\specs\crear-pedido\spec.md:133:#### Scenario: CA-19 límite previo de REST
    openspec\specs\crear-pedido\spec.md:139:#### Scenario: CA-20 obligatoriedad previa de REST
    openspec\specs\catalogo-productos\spec.md:135:#### Scenario: CA-19 producto inactivo
    openspec\specs\catalogo-productos\spec.md:151:#### Scenario: CA-20 parámetros del listado
    openspec\changes\frontend-sesion\tasks.md:36:- [x] 5.1 Rojo — CA-19, CA-20, CA-21, CA-22. Simular logout confirmado, expiración, resultados inválidos y fallos de red o internos en ambas mutaciones. Verificar retirada de datos privados y recuperación mediante yo.
    openspec\changes\frontend-sesion\tasks.md:38:  - En f817b4e pasaron 180 pruebas y falló la regresión de CA-20. El filtro de origen persistía tras el cierre y quedaba visible para el siguiente administrador.
    openspec\changes\frontend-sesion\tasks.md:39:- [x] 5.2 Verde — CA-19, CA-20, CA-21, CA-22. Integrar CerrarSesion y distinguir expiración de salida explícita. Permitir verificar incertidumbre sin reenvío y limpiar el borrador solo cuando corresponda.
    openspec\changes\frontend-sesion\tasks.md:40:  - CA-19 verifica una única mutación CerrarSesion mediante el cliente GraphQL, sin REST ni manipulación de cookies. CA-20 exige `logout: true` para confirmar el cierre. CA-22 protege el panel ante resultados inciertos y permite consultar `yo` sin anunciar éxito ni reenviar la mutación. Esta cobertura sustituye las dos pruebas transitorias de token CSRF y rechazo HTTP 403 del logout REST.
    openspec\changes\frontend-sesion\tasks.md:41:  - CA-20 limpia `#reporte-variedad` al retirar los datos privados. La regresión confirma que el siguiente administrador recibe el campo vacío. CA-21 cubre la expiración por UNAUTHENTICATED o `yo` nulo. En jsdom se verificaron la conservación del carrito y el pedido público, la recuperación del texto y la puntuación para la misma cuenta y la limpieza del borrador al confirmar la salida.
    openspec\changes\migracion-tests-funcionales-tp4\tasks.md:8:- [ ] 1.4 Verificar la resolución independiente e integrada de la incidencia REST de pedidos CA-19 y CA-20 antes de cualquier ejecución afectada, directa o indirecta, incluida npm test. Mantener ambas regresiones y sus aserciones. No cerrar esta tarea por ausencia de colisiones.
    openspec\changes\frontend-sesion\specs\frontend-sesion\spec.md:134:#### Scenario: CA-19 Solicitud de cierre
    openspec\changes\frontend-sesion\specs\frontend-sesion\spec.md:140:#### Scenario: CA-20 Cierre confirmado
    openspec\changes\frontend-sesion\specs\frontend-sesion\spec.md:156:- **THEN** la sesión queda no verificada. Se retiran datos privados visibles y se bloquean controles privados. Se avisa y se ofrece ConsultarSesion sin afirmar éxito o cierre ni repetir la mutación. Si yo confirma ausencia tras una salida explícita incierta se aplica la limpieza de CA-20.
    openspec\changes\migracion-tests-funcionales-tp4\proposal.md:23:Incidencia preexistente abierta en la limpieza REST de CA-19 y CA-20 de pedidos. Su resolución en un cambio independiente es condición previa para ejecutar las suites afectadas, incluido el agregado funcional. El análisis de alcance y las referencias están en design.md. Se preservan ambos casos y el contrato aprobado.
    openspec\specs\limites-consulta\spec.md:143:CA-11 y CA-16 a CA-20 MUST detectar desvíos del documento real o aprobado y enviar solo query y variables por POST /graphql con protecciones reales. Cada caso MUST verificar HTTP 200 sin
    ... command output truncated for persistence ...
    ades de Muffin de chocolate y un pedido anterior con igual cliente y mesa e ítems propios
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:16:#### Scenario: CA-5 Fallo funcional posterior al alta de CA-19
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:22:#### Scenario: CA-6 Rechazos correctos de CA-20 sin borrados
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:29:#### Scenario: CA-7 Alta inesperada acreditada en CA-20
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:31:- **GIVEN** cualquiera de las dos omisiones de CA-20
    openspec\changes\correccion-limpieza-pedidos-test\proposal.md:5:En `tests/pedidos.test.ts`, CA-19 borra por cliente y CA-20 por cliente o mesa incluso tras un rechazo correcto. Una coincidencia puede eliminar pedidos anteriores y sus ítems, lo que infringe la regla de propiedad y bloquea ejecuciones de `migracion-tests-funcionales-tp4` (tarea 1.4).
    openspec\changes\correccion-limpieza-pedidos-test\proposal.md:25:E propone limitar la futura corrección a los dos casos y su verificación aislada. Se mantienen los datos y aserciones de `crear-pedido` CA-19 y CA-20 hasta el retiro aprobado de REST. Se revisarán validación de ID y errores de prueba. Permanecen intactos permisos, auxiliares compartidos, producción, esquema, decisiones, dependencias y selecciones de ejecución.
    openspec\changes\correccion-limpieza-pedidos-test\design.md:5:El alcance de edición del cambio original dejó intactos dos cierres locales. Su requisito de propiedad rige para todo el archivo. En `tests/pedidos.test.ts` el cierre de CA-19 selecciona por cliente y el de cada omisión de CA-20 por cliente o mesa, incluso con HTTP 400. Parametrizar las marcas aleatorias evita interpolación, pero no prueba propiedad. La clave foránea de `docker/initdb/01-esquema.sql` propaga el borrado a los ítems. No hay evidencia de pérdida efectiva.
    openspec\changes\correccion-limpieza-pedidos-test\design.md:17:Al recibir la respuesta registrar como candidato solo un ID numérico entero positivo dentro del rango de INTEGER, sin coerción y antes de cualquier aserción. Nunca incorporarlo al borrado colectivo. Capturar el estado posterior antes de limpiar. Mantener en CA-20 la comparación de ambos conteos por subcaso y la igualdad exacta del cuerpo. Recoger por separado errores de estado, cuerpo y persistencia para que uno no impida observar los demás. Un rechazo correcto sin cambios termina sin borrar. Un error de transporte o una respuesta anómala sin evidencia suficiente deja el caso fallido y sin borrado.
    openspec\changes\base-testing\proposal.md:14:- Ampliación CA-16 a CA-20 aprobada formalmente por Fabricio Maida en el PR #149 (`198f558`). La suite destructiva puede dejar datos de rollback incompatibles con las pruebas funcionales posteriores. Al terminar, incluso ante fallos, deberá ejecutar `resetear` y luego `sembrar` antes de cerrar los recursos. Solo el éxito de ambas operaciones acredita la restauración. Se conservan `inicializarBase()`, las aserciones existentes y el modo de solo lectura.
    openspec\changes\archive\2026-12-18-administracion-usuarios\tasks.md:30:- [x] 1.13 Test (rojo): `CA-19: actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
    openspec\changes\archive\2026-12-18-administracion-usuarios\tasks.md:45:- [x] 1.25 Test (rojo): `CA-20: actualizarUsuario cierra las sesiones del usuario afectado`. Con un caso por cada campo. Verificar que falle. Rojo verificado: `actualizarUsuario` responde `INTERNAL_SERVER_ERROR` en el caso de `usuario`.
    openspec\changes\archive\2026-12-18-administracion-usuarios\tasks.md:94:| CA-19 | 1.13 | 2.1, 2.3 y 2.4 |
    openspec\changes\archive\2026-12-18-administracion-usuarios\tasks.md:95:| CA-20 | 1.25 | 2.3 y 2.4 |
    openspec\changes\migracion-tests-funcionales-tp4\design.md:21:| A5 auth.test.ts | yo anónimo 401 | sesion CA-20 | Existente. yo null sin error, dec. 6. |
    openspec\changes\migracion-tests-funcionales-tp4\design.md:36:| D5 pedidos.test.ts | cambio 200 a preparando | gestion-pedidos-transiciones CA-20 | Existente. PENDIENTE a EN_PREPARACION con BARISTA y ADMIN, respuesta y persistencia. |
    openspec\changes\migracion-tests-funcionales-tp4\design.md:61:- pedidos CA-19 acepta 100 unidades y comprueba total, CA-20 exige mesa y cliente y ausencia de escrituras incompletas. consulta-pedido-http CA-18 conserva GET detalle, 400 y 404. gestion-pedidos-limites CA-27 conserva GET sin límite implícito y PATCH. limpieza-pedidos-test CA-1 a CA-3 vigila ambas suites y un pedido previo coincidente.
    openspec\changes\migracion-tests-funcionales-tp4\design.md:63:- sesion CA-21 usa login REST para CLIENTE. seguridad-sesion-graphql CA-3 variante REST y CA-17 a CA-19 comprueban regeneración e interoperabilidad. Mantener seguridad-sesion-limite CA-7 y CA-8, seguridad-sesion-cookies CA-1 a CA-9, seguridad-login-tiempo CA-3 y seguridad-graphql CA-24.
    openspec\changes\migracion-tests-funcionales-tp4\design.md:68:Referencias relativas a openspec/changes/limpieza-pedidos-test/ en 63fd2da. La obligación por ID alcanza también a CA-19 y CA-20. La distinción relevante es entre lo que se planeó editar y la regla que debe cumplir la suite completa.
    openspec\changes\migracion-tests-funcionales-tp4\design.md:72:- tests/pedidos.test.ts:102-119 registra en CA-19 un borrado por cliente (105-107) pese a esperar una creación 201. CA-20 (121-151) registra en cada subcaso un borrado por cliente o mesa (138-142), aun cuando espera 400 y conteos intactos (144-148), sin ID acreditado. Las marcas aleatorias reducen la probabilidad de coincidencia. Ni la aleatoriedad ni parametrizar el SQL acredita propiedad. Se confirma el incumplimiento del selector por inspección, sin afirmar que se hayan perdido datos.
    openspec\changes\migracion-tests-funcionales-tp4\design.md:99:- Antes de cargar app, inicializar o escribir, acreditar entorno privado local o Docker de base-testing (dec. 56, CA-1 a CA-5 y CA-12 a CA-20), host permitido, puerto, origen_test y origen_test_app dedicados, configuración completa, aislamiento de red, volumen y rol sin acceso a desarrollo o producción. Comprobar current_database(), current_user y permisos efectivos en la conexión escritora, también en preparación y limpieza. Si falta garantía, abortar. No registrar secretos.
    openspec\changes\frontend-barra\specs\frontend-barra\spec.md:133:#### Scenario: CA-19 Marcar como listo
    openspec\changes\frontend-barra\specs\frontend-barra\spec.md:139:#### Scenario: CA-20 Confirmación exacta
    openspec\changes\base-testing\design.md:56:### 8. Limpieza final de la suite destructiva (CA-16 a CA-20)
    openspec\changes\archive\2026-12-17-autorizacion-rol\specs\autorizacion\spec.md:148:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    openspec\changes\archive\2026-12-17-autorizacion-rol\specs\autorizacion\spec.md:158:#### Scenario: CA-20 rechaza facturacion sin sesión con UNAUTHENTICATED
    openspec\changes\archive\2026-12-18-administracion-usuarios\specs\administracion-usuarios\spec.md:135:#### Scenario: CA-19 actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT
    openspec\changes\archive\2026-12-18-administracion-usuarios\specs\administracion-usuarios\spec.md:144:#### Scenario: CA-20 actualizarUsuario cierra las sesiones del usuario afectado
    openspec\changes\archive\2026-12-17-catalogo-productos\tasks.md:12:- [x] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
    openspec\changes\archive\2026-12-17-catalogo-productos\tasks.md:22:- [x] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comparar lista y detalle, verificar null sin errores para productos ausentes o inactivos y observar la parametrización del ID. Para CA-22, comprobar que los identificadores que, tras su conversión numérica, no sean enteros entre 1 y 2147483647 inclusive devuelvan null sin errores ni consultas SQL. Conservar los casos existentes e incluir los valores fuera del rango de PostgreSQL. Confirmar con npm test los fallos por comportamiento pendiente y conservar como regresión los casos que ya pasen.
    openspec\changes\archive\2026-12-17-catalogo-productos\specs\catalogo-productos\spec.md:135:#### Scenario: CA-19 producto inactivo
    openspec\changes\archive\2026-12-17-catalogo-productos\specs\catalogo-productos\spec.md:151:#### Scenario: CA-20 parámetros del listado
    openspec\changes\archive\2026-12-18-administracion-usuarios\design.md:115:- `tests/administracion-usuarios.test.ts` (`npm test`): CA-4, CA-5, CA-7 a CA-11, CA-13 y CA-20. Son 9.
    openspec\changes\archive\2026-12-18-administracion-usuarios\design.md:116:- `tests/seguridad-administracion-usuarios.test.ts` (`test:seguridad`): CA-1 a CA-3, CA-6, CA-12 y CA-14 a CA-23, salvo CA-20. Son 14.
    openspec\changes\archive\2026-12-20-compatibilidad-entorno-seguridad-graphql\design.md:5:Los deltas son aditivos. Se conservan todos los requisitos y escenarios consolidados de ambas capacidades. Se contrastaron los archivos de `archive/2026-12-17-servidor-graphql`, `2026-12-18-limite-body-graphql`, `2026-12-18-introspeccion-produccion` y `2026-12-17-limites-consulta` con los consolidados. En servidor están ocupados CA-1 a CA-28. En límites están consolidados CA-1 a CA-15 y `compatibilidad-seguridad-frontend` modifica CA-10/11 y ocupa CA-16 a CA-20. Los números son locales a cada capacidad.
    openspec\changes\archive\2026-12-18-administracion-productos\tasks.md:29:- [x] 1.14 Test (rojo): `CA-19: eliminarProducto rechaza un producto inexistente con NOT_FOUND`. Verificar que falle.
    openspec\changes\archive\2026-12-18-administracion-productos\tasks.md:30:- [x] 1.15 Test (rojo): `CA-20: rechaza un id mal formado con BAD_USER_INPUT`. Verificar que falle.
    openspec\changes\archive\2026-12-18-administracion-productos\tasks.md:94:| CA-19 | 1.14 | 2.5 |
    openspec\changes\archive\2026-12-18-administracion-productos\tasks.md:95:| CA-20 | 1.15 | 2.5 |
    openspec\changes\archive\2026-12-17-sesion\tasks.md:50:  - En rojo: CA-21, porque `yo` devuelve `null`. Pasan desde el principio: CA-20, CA-22 y CA-23.
    openspec\changes\archive\2026-12-17-sesion\tasks.md:51:  - `CA-20: yo sin sesión devuelve null`
    openspec\changes\archive\2026-12-17-sesion\tasks.md:56:  CA-21 tiene que fallar, porque no hay resolver de `yo`. **CA-20, CA-22 y CA-23 pasan desde el principio**: sin resolver, `yo` ya es `null`. Lo que importa es que sigan pasando después de 3.4. Anotarlo en el PR.
    openspec\changes\archive\2026-12-17-sesion\tasks.md:86:  - En rojo: CA-17, CA-18 y CA-19. CA-17 falla en el login previo; CA-18, porque `yo` devuelve `null`; CA-19, porque `logout` no tiene resolver.
    openspec\changes\archive\2026-12-17-sesion\tasks.md:89:  - `CA-19: un logout por GraphQL cierra la sesión para el REST`: después, `GET /api/auth/yo` responde 401.
    openspec\changes\archive\2026-12-17-sesion\tasks.md:157:- Anotar en el PR los tests que pasan desde el principio: CA-15, CA-16, CA-20, CA-22 y CA-23. CA-11 no es uno de ellos: su archivo no carga hasta 3.1 y el test queda en rojo hasta 3.4, porque sus `login` sueltos necesitan el resolver.
    openspec\changes\archive\2026-12-17-sesion\tasks.md:183:| CA-19 | `seguridad-sesion-graphql.test.ts` | 2.9 | 3.4 |
    openspec\changes\archive\2026-12-17-sesion\tasks.md:184:| CA-20 | `sesion.test.ts` | 2.4 (pasa desde el principio) | 3.4 |
    openspec\changes\archive\2026-12-18-administracion-productos\specs\administracion-productos\spec.md:141:#### Scenario: CA-19 eliminarProducto rechaza un producto inexistente con NOT_FOUND
    openspec\changes\archive\2026-12-18-administracion-productos\specs\administracion-productos\spec.md:146:#### Scenario: CA-20 rechaza un id mal formado con BAD_USER_INPUT
    openspec\changes\archive\2026-12-17-administracion\tasks.md:41:- [x] 1.12 Test (rojo): `CA-19: el período incluye los dos días completos en hora de Argentina`. Cuatro pedidos en los bordes, con `-03:00` explícito y cantidades distintas, para saber cuáles suman. Verificar que falle.
    openspec\changes\archive\2026-12-17-administracion\tasks.md:42:- [x] 1.13 Test (rojo): `CA-20: reportePorOrigen acepta un solo extremo`. Tres días con cantidades distintas, acotados a los productos de prueba. Repite cada caso con `null` en el otro extremo. Verificar que falle.
    openspec\changes\archive\2026-12-17-administracion\tasks.md:133:| CA-19 | `administracion.test.ts` | 1.12 | 2.4 |
    openspec\changes\archive\2026-12-17-administracion\tasks.md:134:| CA-20 | `administracion.test.ts` | 1.13 | 2.4 |
    openspec\changes\archive\2026-12-18-administracion-productos\design.md:115:- `tests/seguridad-administracion-productos.test.ts` (`test:seguridad`): CA-1, CA-2, CA-5 a CA-7, CA-9 a CA-11, CA-13 a CA-15, CA-19, CA-20, CA-23 y CA-24. Son 15.
    openspec\changes\archive\2026-12-17-administracion\specs\administracion\spec.md:138:#### Scenario: CA-19 el período incluye los dos días completos en hora de Argentina
    openspec\changes\archive\2026-12-17-administracion\specs\administracion\spec.md:145:#### Scenario: CA-20 reportePorOrigen acepta un solo extremo
    openspec\changes\archive\2026-12-17-sesion\specs\sesion\spec.md:151:#### Scenario: CA-19 un logout por GraphQL cierra la sesión para el REST
    openspec\changes\archive\2026-12-17-sesion\specs\sesion\spec.md:159:#### Scenario: CA-20 yo sin sesión devuelve null
    openspec\changes\archive\2026-12-17-administracion\design.md:95:| `desde`, `hasta` | `z.iso.date()`, más un `refine` que exige `0001-01-01` o posterior, `.nullish()` | CA-19 a CA-21 |
    openspec\changes\archive\2026-12-17-administracion\design.md:134:- `tests/administracion.test.ts` (`npm test`): CA-3, CA-5, CA-8, CA-11, CA-12, CA-14 a CA-17, CA-19, CA-20 y CA-22. Son 12.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:46:- [x] 1.14 Test (rojo): `CA-20: eliminarResena con rol ADMIN borra la reseña`. Devuelve `true` y la fila ya no está en la base. Verificar que falle.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:47:  - En rojo: CA-20. `eliminarResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:69:- [x] 1.24 Test (rojo): `CA-19: rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT`. Casos: 0, 6, -1, 4.5 y `"5"`. La cantidad de filas no cambia. Verificar que falle por 0, 6 y -1. Los casos 4.5 y `"5"` ya responden `BAD_USER_INPUT`, porque los rechaza GraphQL.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:70:  - En rojo: CA-19, en el primer caso (puntaje 0). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`. Comprobado aparte: 6 y -1 responden lo mismo, y 4.5 y `"5"` ya responden `BAD_USER_INPUT`.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:88:- [x] 2.3 `crearResena` en `mutation.ts` (design, secciones 2 y 4). Verificar que pasen CA-6 a CA-9 y CA-11 a CA-19, y que CA-10 siga en verde.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:89:  - Hecho: pasan CA-6 a CA-9 y CA-11 a CA-19, y CA-10 sigue en verde.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:90:- [x] 2.4 `eliminarResena` en `mutation.ts` (design, secciones 3 y 4). Verificar que pasen CA-20 a CA-24.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:91:  - Hecho: pasan CA-20 a CA-24.
    openspec\changes\archive\2026-12-16-resenas\tasks.md:147:| CA-19 | `seguridad-resenas-graphql.test.ts` | 1.24 | 2.3 |
    openspec\changes\archive\2026-12-16-resenas\tasks.md:148:| CA-20 | `resenas.test.ts` | 1.14 | 2.4 |
    openspec\changes\archive\2026-12-17-sesion\proposal.md:47:  - `tests/sesion.test.ts`, en `npm test`: CA-1, CA-2, CA-7 (código `BAD_USER_INPUT` y mensaje), CA-12 a CA-14 y CA-20 a CA-23.
    openspec\changes\archive\2026-12-17-sesion\proposal.md:48:  - `tests/seguridad-sesion-graphql.test.ts`, en `test:seguridad`: CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
    openspec\changes\archive\2026-12-16-resenas\specs\resenas\spec.md:129:#### Scenario: CA-19 rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT
    openspec\changes\archive\2026-12-16-resenas\specs\resenas\spec.md:138:#### Scenario: CA-20 eliminarResena con rol ADMIN borra la reseña
    openspec\changes\archive\2026-12-18-crear-pedido\tasks.md:11:- [x] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
    openspec\changes\archive\2026-12-18-crear-pedido\tasks.md:16:- [x] 2.2 Implementar (verde) CA-1. Conectar la mutación tipada con Zod y el servicio para un ítem, guardar opcionales ausentes como NULL y mapear abierto a PENDIENTE. Verificar ID, fecha, estado y ausencia de errores. Repetir CA-19 y CA-20.
    openspec\changes\archive\2026-12-16-resenas\design.md:61:| `puntaje` | `z.number().int().min(1).max(5)` | CA-18 y CA-19 |
    openspec\changes\archive\2026-12-16-resenas\design.md:90:- `tests/resenas.test.ts` (`npm test`): CA-1 a CA-4, CA-6, CA-8, CA-9, CA-11, CA-14, CA-15, CA-18, CA-20, CA-23 y CA-25.
    openspec\changes\archive\2026-12-16-resenas\design.md:91:- `tests/seguridad-resenas-graphql.test.ts` (`test:seguridad`): CA-5, CA-7, CA-10, CA-12, CA-13, CA-16, CA-17, CA-19, CA-21, CA-22 y CA-24.
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md:17:- [ ] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md:30:- [ ] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:5:La ejecución de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantías vigentes durante las operaciones afectadas.
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:10:- **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md:45:- **WHEN** se integra la adopción de CA-19 y CA-20
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md:3:La corrección de limpieza individual de CA-19 y CA-20 requiere acreditar efectivamente las garantías de exclusividad exigidas por CA-10.
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md:9:- Vincular CA-19 y CA-20 con el proveedor reservado y el participante autorizado.
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md:9:- Completar la acreditación efectiva de CA-19 y CA-20.
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:8:- [x] 1.2 `CA-19: acepta exactamente 102 400 bytes` — comprobar la frontera inclusiva.
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:9:- [x] 1.3 `CA-20: rechaza un byte de exceso` — comprobar ausencia de data y un solo error.
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:17:- [x] 2.1 Ejecutar `docker compose exec app npm run test:seguridad`. Se esperan fallos en CA-20 a CA-22 por el formato anterior. CA-23 también podría fallar porque exige `BAD_USER_INPUT` además de comprobar que el resolver no se ejecuta. El límite de tamaño ya existe, por lo que algunos tests nuevos pueden pasar desde el inicio. No fabricar fallos artificiales.
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:26:| `docker compose exec app npm run test:seguridad` | 1 | 137 de 141 pasan. Solo fallan CA-20 a CA-23 de este cambio |
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:32:- CA-18 y CA-19 pasan con 102 399 y 102 400 bytes respectivamente, HTTP 200 y `{"data":{"yo":null}}`.
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:33:- CA-20 falla porque falta el arreglo `errors`. Se cuentan cero errores en lugar de uno.
    openspec\changes\archive\2026-12-18-limite-body-graphql\tasks.md:61:CA-18 y CA-19 aceptan 102 399 y 102 400 bytes. CA-20 a CA-22 confirman que 102 401 bytes reciben HTTP 413 en `application/json` con el cuerpo exacto `{"errors":[{"message":"Los datos enviados no son válidos.","extensions":{"code":"BAD_USER_INPUT"}}]}`. En CA-23 el contador de `Query.yo` permanece en uno tras el rechazo. CA-24 conserva ambos 404 REST y la respuesta de salud.
    openspec\changes\archive\2026-12-18-crear-pedido\specs\crear-pedido\spec.md:133:#### Scenario: CA-19 límite previo de REST
    openspec\changes\archive\2026-12-18-crear-pedido\specs\crear-pedido\spec.md:139:#### Scenario: CA-20 obligatoriedad previa de REST
    openspec\changes\archive\2026-12-18-limite-body-graphql\specs\servidor-graphql\spec.md:18:#### Scenario: CA-19 acepta exactamente 102 400 bytes
    openspec\changes\archive\2026-12-18-limite-body-graphql\specs\servidor-graphql\spec.md:23:#### Scenario: CA-20 rechaza un byte de exceso
    openspec\changes\archive\2026-12-17-sesion\design.md:40:- `src/graphql/resolvers/query.ts`: `yo: (_padre, _args, ctx) => ctx.usuario`. No lanza errores. El `null` de CA-20, CA-22 y CA-23 sale de `crearContexto` (dec. 6).
    openspec\changes\archive\2026-12-17-sesion\design.md:113:- `tests/sesion.test.ts` (`npm test`): CA-1, CA-2, CA-7 (código y mensaje), CA-12 a CA-14 y CA-20 a CA-23.
    openspec\changes\archive\2026-12-17-sesion\design.md:114:- `tests/seguridad-sesion-graphql.test.ts` (`test:seguridad`): CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:11:- [x] 2.1 RED para CA-1, CA-2, CA-3 y CA-4. Incluir las pruebas en npm test. Con un doble del listado y una mesa de prueba aislada comprobar ambas rutas, roles, alias, fragmentos, listas vacías y propagación de null. Citar autorizacion-rol CA-1 a CA-5 y CA-17 a CA-19.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:23:- [x] 4.1 RED para CA-15, CA-16, CA-17 y CA-19. Citar autorizacion-rol CA-14 y CA-15. Verificar denegación antes del servicio, identificadores inválidos y errores de coerción sin alteraciones persistidas.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:24:- [x] 4.2 GREEN para CA-15, CA-16, CA-17 y CA-19. Proteger el resolver con requerirRol, validar con Zod y traducir argumentos. Verificar los rechazos con el servicio aislado antes de habilitar escrituras.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:28:- [x] 5.1 RED para CA-18, CA-20, CA-21, CA-22 y CA-23. Citar autorizacion-rol CA-16. Comprobar ausencia, cuatro cambios permitidos, 21 pares rechazados y estado de origen desconocido. Comparar filas antes y después. Para CA-20 pedir en cada paso todos los campos del escenario y contrastar la respuesta con el pedido original tras cambiar el precio y desactivar un producto. Verificar los unitarios en la base y los subtotales en la respuesta.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:31:- [x] 5.4 GREEN para CA-18, CA-20, CA-21, CA-22, CA-23 y CA-24. Implementar en el servicio una transacción con bloqueo de fila, validación del estado vigente, actualización parametrizada y liberación segura. Validar el origen con el reconocimiento común de estados y rechazar los desconocidos sin escribir. Conectar la mutación y resolver CA-20 con la fila actualizada y el adaptador compartido. Verificar cada respuesta completa, la matriz de transiciones y la competencia entre preparación y cancelación.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:38:- [x] 6.1 RED para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Al disponer del resolver de Mesa.pedidos y del listado, repetir la integración sin dobles con dos mesas (consulta-pedido CA-17, tarea 4.3). Para CA-9 comparar contenido y orden descendente con iguales filtros y límite efectivo. Al disponer del adaptador, contrastar estados, errores de lectura y detalle histórico entre consulta pública, listados y mutación.
    openspec\changes\archive\2026-12-19-gestion-pedidos\tasks.md:39:- [x] 6.2 GREEN para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Verificar la conexión única de Mesa.pedidos al servicio compartido (consulta-pedido tarea 4.4), el aislamiento por mesa, la conservación de los argumentos `estado` y `limit`, el orden descendente fijo por mesa y el uso del mismo adaptador en las tres operaciones. Confirmar los rechazos de consulta-pedido CA-15 y CA-16.
    openspec\changes\archive\2026-12-18-crear-pedido\design.md:73:### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
    openspec\changes\archive\2026-12-19-gestion-pedidos\design.md:45:Después de la validación de GraphQL, ejecutar requerirRol en cada resolver antes de leer o escribir pedidos. Query.pedidos y Mesa.pedidos admiten BARISTA, MOZO y ADMIN. Mutation.cambiarEstadoPedido admite BARISTA y ADMIN. Conservar el control propio de Pedido.cliente mediante tieneRol. Verificar autorizacion-rol CA-1 a CA-5 y CA-14 a CA-19, también con alias y fragmentos.
    openspec\changes\archive\2026-12-19-gestion-pedidos\design.md:67:Para CA-20, construir la respuesta con el estado de la fila devuelta por RETURNING y resolver los campos solicitados con el adaptador compartido. Conservar fecha, mesa y cliente autorizado. Reutilizar la lectura por lote de ítems y productos, incluidos inactivos, sin consultas individuales por pedido o línea. Calcular cada subtotal con cantidad y precio unitario guardado y devolver el total persistido. El SDL no expone el precio unitario en ItemPedido. Comprobarlo en la base y mediante el subtotal. Ver [consulta-pedido CA-3 y CA-9 a CA-11](../../specs/consulta-pedido/spec.md) y su tarea 3.4.
    openspec\changes\archive\2026-12-19-gestion-pedidos\specs\gestion-pedidos\spec.md:135:#### Scenario: CA-19 Validación de GraphQL
    openspec\changes\archive\2026-12-19-gestion-pedidos\specs\gestion-pedidos\spec.md:145:#### Scenario: CA-20 Preparación y entrega
    openspec\changes\archive\2026-12-19-consulta-pedido\tasks.md:23:- [x] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y un doble del listado compartido. Comprobar códigos, propagación hasta mesa y ausencia de llamadas sin permiso. Verificar la delegación para los tres roles autorizados con dos mesas.
    openspec\changes\archive\2026-12-19-consulta-pedido\design.md:57:Aplicar `tieneRol` en Pedido.cliente y `requerirRol` en Mesa.pedidos antes de listar. Ambos admiten BARISTA, MOZO y ADMIN. Sin permiso, cliente vale null sin error. La lista no anulable propaga el error hasta mesa y conserva los campos hermanos del pedido. Cubrir alias y fragmentos con los mismos controles. Referencias de autorizacion-rol para la consulta • CA-6 a CA-9 y CA-17 a CA-19.
    openspec\changes\adaptacion-tests-tp4-csrf-graphql\design.md:58:- CA-72 usar pedidos.routes.ts y contrastar por SQL parametrizado ids y filas antes, entre pasos y después. Registrar ids propios antes de las aserciones y limpiar ítems y altas en finally. Conservar crear-pedido CA-19/20 y gestion-pedidos CA-27. Si desaparece la ruta, detener esa adaptación y acordar con B un delta para comparar ausencia y presencia de token sobre el mismo PNG en POST /api/admin/imagenes con 403 sin archivo y 201 con bytes verificados. csrf-admin-productos CA-4 usa cuerpo inválido y no acredita alta.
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
    ✓ • 2.15s

## Activity

    $ rg -n 'fork|spawn|close|exit|disconnect|error|plazo|timeout|kill|terminad|exitos' scripts/testing/{control-piloto-docker,entrada-piloto-docker,participante-pedidos}.ts
    En l�nea: 2 Car�cter: 121
    + ... kill|terminad|exitos' scripts/testing/{control-piloto-docker,entrada- ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument
    
    ✗ (1) • 179ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/participante-pedidos.ts; Get-Content -Encoding UTF8 tests/vitest/fixtures/pedidos-runner.ts; rg -n 'piloto|reserva|testing' decisiones.md | ForEach-Object { $_ }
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
      await fin;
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
    Server.prototype.listen = () => { throw new Error('La regresión de Node no permite sockets.'); };
    Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };
    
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
          return { status: 400, body: { error: 'La mesa no es válida.' } };
        }
        if (!datos.cliente) {
          casos.push('sin cliente');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'El nombre del cliente no es válido.' } };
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
      console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
    }).catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
    21:| 17 | Obtención del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesión identificada por la petición o `null` cuando no existe una sesión válida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva únicamente durante la transición y se retira al completar la migración de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesión, rol y validación CSRF según corresponda. La subida mediante `POST /api/admin/imagenes` exige sesión ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protección `csrfPrevention` de Apollo. | Cumplir la migración de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protección de la subida de imágenes. |
    60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    ✓ • 265ms

## Activity

    $ Get-Content -Encoding UTF8 'D:/Programas/Programas/Programacion VI/trabajo-practico-4/.agents/skills/openspec-apply-change/SKILL.md'; Get-ChildItem openspec/changes -Name | Select-String 'piloto|reserva|limpieza'; git log -100 --format='%b' | Select-String 'Co-authored' | Select-Object -Unique; node -v; Get-Command node -All | Select-Object -ExpandProperty Source; Test-Path node_modules/tsx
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
    
    adopcion-reserva-limpieza-pedidos
    correccion-limpieza-pedidos-test
    limpieza-pedidos-test
    reserva-exclusiva-testing
    Co-authored-by: Codex <codex@openai.com>
    Co-authored-by: Codex <noreply@openai.com>
    v22.23.3
    C:\nvm4w\nodejs\node.exe
    True
    
    
    ✓ • 375ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/control-piloto-docker.ts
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
            salidaHijo = new Promise(resolve => {
              proceso.on('error', () => { trabajoBloqueado = true; });
              proceso.once('close', (codigo, senal) => {
                finHijo = { codigo, senal };
                resolve(finHijo);
              });
            });
            const desconexion = new AbortController();
            proceso.once('disconnect', () => desconexion.abort());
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
            return { terminado: !!finHijo, exitoso: ejecutando && finHijo?.codigo === 0 && finHijo.senal === null };
          case 'drenar': {
            trabajoBloqueado = true;
            if (!hijo || !solicitudHijo || !salidaHijo) throw fallo();
            if (hijo.connected) hijo.disconnect();
            const fin = await salidaHijo;
            drenajeConfirmado = false;
            if (ejecutando && fin.codigo === 0 && fin.senal === null) {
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
    ✓ • 215ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/entrada-piloto-docker.ts
    import { randomUUID } from 'node:crypto';
    import { lstat, open, realpath, stat } from 'node:fs/promises';
    import { constants } from 'node:fs';
    import { isAbsolute, resolve } from 'node:path';
    import { release } from 'node:os';
    import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
    import { crearSupervisorCierre } from './cierre-reserva';
    import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
    import { formatosInspeccionDocker, inspeccionarDockerHost, type PuertosInspeccionDockerHost } from './inspeccion-docker-host';
    import { crearPreflightPilotoDocker, type PuertosPreflightPilotoDocker } from './preflight-piloto-docker';
    import { crearRegistroPersistente } from './registro-persistente';
    import { crearProyectoComposePiloto, crearTransporteComandosDocker, formatoEndpointContexto } from './transporte-comandos-docker';
    import { escribirPiloto, mensajesPiloto, objeto } from './control-piloto-docker';
    import type { ChildProcessWithoutNullStreams } from 'node:child_process';
    import type { SesionControlVerificable } from './sesion-control';
    import type { IdentidadProceso } from './bootstrap-reserva';
    import type { MarcaPersistente } from './cierre-reserva';
    import { setTimeout as esperar } from 'node:timers/promises';
    import {
      ejecutarPilotoDocker, seleccionPilotoDocker, seleccionPedidosDocker, resolverSeleccionPiloto, opcionPedidosDocker,
      capacidadesSeleccionPiloto, coincideSeleccionPiloto,
      type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
    } from './supervisor-piloto-docker';
    
    export { seleccionPilotoDocker };
    
    type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
      Pick<PuertosPreflightPilotoDocker, 'abrirSonda'>;
    
    export async function conectarCanalControlPiloto(proceso: Pick<ChildProcessWithoutNullStreams, 'stdin' | 'stdout' | 'stderr'> & {
      once(evento: 'error', listener: (error: Error) => void): void;
      once(evento: 'close', listener: (codigo: number | null, senal: NodeJS.Signals | null) => void): void;
    }, confirmarCierre?: () => Promise<boolean>, comprobarAutoridad?: () => Promise<void>,
    comprobarMarca?: (marca: MarcaPersistente) => Promise<boolean>): Promise<
      ControlPiloto & { cerrarCanal(): Promise<void>; resolverDbTest(): Promise<readonly string[]> }
    > {
      const perder = new AbortController();
      const fallo = () => new Error('El canal del control piloto no pudo confirmarse.');
      let turno = Promise.resolve();
      let id = 0;
      let finalizando = false;
      let cierre: Promise<void> | undefined;
      let responder: ((valor: unknown) => void) | undefined;
      let participante: IdentidadProceso | undefined;
      let marcaPedidos: MarcaPersistente | undefined;
      const terminado = new Promise<boolean>(resolver => {
        proceso.once('error', () => { perder.abort(); resolver(false); });
        proceso.once('close', (codigo, senal) => {
          if (!finalizando || codigo !== 0 || senal !== null) perder.abort();
          resolver(codigo === 0 && senal === null);
        });
      });
      proceso.stdin.on('error', () => perder.abort());
      proceso.stderr.resume();
      void (async () => {
        for await (const respuesta of mensajesPiloto(proceso.stdout)) {
          if (!responder) throw fallo();
          const resolver = responder;
          responder = undefined;
          resolver(respuesta);
        }
        if (!finalizando) perder.abort();
      })().catch(() => perder.abort());
    
      function pedir(tipo: string, datos: object = {}) {
        const promesa = turno.then(async () => {
          if (perder.signal.aborted || finalizando) throw fallo();
          if (tipo !== 'cerrar' && tipo !== 'salir') {
            try {
              await comprobarAutoridad?.();
              if (marcaPedidos && await comprobarMarca?.(marcaPedidos) !== true) throw fallo();
            } catch { perder.abort(); proceso.stdin.destroy(); throw fallo(); }
          }
          if (tipo === 'salir') finalizando = true;
          const correlacion = ++id;
          const espera = new Promise<unknown>(resolver => { responder = resolver; });
          const vencimiento = AbortSignal.timeout(15_000);
          const interrupcion = AbortSignal.any([perder.signal, vencimiento]);
          const interrumpir = () => responder?.(undefined);
          interrupcion.addEventListener('abort', interrumpir, { once: true });
          try {
            if (interrupcion.aborted) throw fallo();
            const recibida = await Promise.race([
              escribirPiloto(proceso.stdin, { ...datos, id: correlacion, tipo }).then(() => espera),
              espera,
            ]);
            if (interrupcion.aborted || !objeto(recibida) || recibida.id !== correlacion ||
              recibida.ok !== true || !objeto(recibida.resultado)) throw fallo();
            return recibida.resultado;
          } catch {
            perder.abort();
            proceso.stdin.destroy();
            throw fallo();
          } finally {
            responder = undefined;
            interrupcion.removeEventListener('abort', interrumpir);
          }
        });
        turno = promesa.then(() => undefined, () => undefined);
        return promesa;
      }
    
      function cerrarCanal() {
        cierre ??= (async () => {
          if (!perder.signal.aborted) {
            try { if ((await pedir('salir')).fin !== true) perder.abort(); }
            catch { perder.abort(); }
          }
          proceso.stdin.end();
          const plazo = AbortSignal.timeout(10_000);
          const confirmacion = await Promise.race([terminado, new Promise<boolean>(resolve => {
            plazo.addEventListener('abort', () => resolve(false), { once: true });
          })]);
          if (!confirmacion || perder.signal.aborted) { perder.abort(); throw fallo(); }
        })();
        return cierre;
      }
    
      if ((await pedir('inicio')).listo !== true) { proceso.stdin.destroy(); throw fallo(); }
      return {
        cerrarCanal,
        async resolverDbTest() {
          const { ips } = await pedir('resolver');
          if (!Array.isArray(ips) || !ips.every((ip): ip is string => typeof ip === 'string')) throw fallo();
          return ips;
        },
        async participante({ solicitud, sesion, marca }) {
          if (comprobarMarca && !await comprobarMarca(marca)) throw fallo();
          if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
            if (!comprobarMarca || !comprobarAutoridad) throw fallo();
            marcaPedidos = marca;
          } else if (!coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
            throw fallo();
          }
          const respuesta = await pedir('lanzar', { plan: solicitud, marca });
          const identidad = respuesta.proceso;
          if (!objeto(identidad) || typeof identidad.pid !== 'number' || !Number.isSafeInteger(identidad.pid) ||
              identidad.pid <= 0 || typeof identidad.inicio !== 'string' || !/^\d+$/.test(identidad.inicio)) throw fallo();
          const procesoAsignado = Object.freeze({ pid: identidad.pid, inicio: identidad.inicio });
          participante = procesoAsignado;
          return {
            proceso: procesoAsignado,
            entorno: { NODE_ENV: 'test', DB_NAME: solicitud.destino.base },
            efectos: {
              canal: {
                desconexion: perder.signal,
                async solicitar(presentada) {
                  await sesion.verificarBloqueo();
                  return presentada.ejecucion === solicitud.ejecucion &&
                    presentada.proceso.pid === procesoAsignado.pid && presentada.proceso.inicio === procesoAsignado.inicio
                    ? { aceptada: true, participante: presentada } : { aceptada: false };
                },
              },
              async instalarGuarda() { await sesion.verificarBloqueo(); },
              async cargarSuite(seleccion) {
                if (seleccion.length !== 1 || seleccion[0] !== solicitud.seleccion[0] ||
                    (await pedir('ejecutar')).iniciado !== true) throw fallo();
                const plazo = AbortSignal.any([perder.signal, AbortSignal.timeout(60_000)]);
                while (!plazo.aborted) {
                  const estado = await pedir('estado');
                  if (estado.terminado === true) {
                    if (estado.exitoso === true) return;
                    throw new Error(marcaPedidos
                      ? 'Falló la selección CA-19 y CA-20 en el participante.'
                      : 'Falló el caso CA-1 de catálogo en el participante.');
                  }
                  await esperar(200, undefined, { signal: plazo });
                }
                throw fallo();
              },
            },
          };
        },
        recorrido({ marca, solicitud }) {
          if (!participante || participante.pid !== solicitud.proceso.pid || participante.inicio !== solicitud.proceso.inicio) throw fallo();
          return { marca, hijo: participante, descendientes: [], backends: [] };
        },
        drenaje({ solicitud, sesion }) {
          let evidencia: Promise<boolean> | undefined;
          function confirmar() {
            evidencia ??= pedir('drenar').then(resultado =>
              resultado.confirmado === true && objeto(resultado.proceso) &&
              resultado.proceso.pid === solicitud.proceso.pid && resultado.proceso.inicio === solicitud.proceso.inicio);
            return evidencia;
          }
          const cerrar = async () => await confirmar() ? 'confirmado' as const : 'incierto' as const;
          return {
            supervisorPerdido: perder.signal,
            reloj: {
              programar(plazo, vencer) {
                const reloj = setTimeout(vencer, plazo);
                return () => clearTimeout(reloj);
              },
            },
            bloquearTrabajo: cerrar,
            cerrarListeners: cerrar,
            cerrarPools: cerrar,
            cerrarConexiones: cerrar,
            async cerrarHijo() { return await confirmar() ? solicitud.proceso : undefined; },
            async cerrarArbol() {
              const confirmado = await confirmar();
              return {
                raiz: solicitud.proceso, cobertura: confirmado ? 'completa' : 'incompleta',
                cerrados: confirmado ? [solicitud.proceso] : [], pendientes: confirmado ? [] : [solicitud.proceso],
              };
            },
            async inspeccionarCatalogo() {
              return (await pedir('catalogo')).vacio === true
                ? { visibilidad: 'completa', actividad: 'ninguna', activos: [] }
                : { visibilidad: 'parcial', actividad: 'inesperada', activos: [] };
            },
            sesion: {
              bloqueoPerdido: sesion.perdida,
              async liberarBloqueo() { await sesion.liberarBloqueo(); return 'confirmado'; },
              async cerrar() { await sesion.cerrar(); return 'confirmado'; },
            },
          };
        },
        async abrirSonda({ inventario }) {
          const resultado = await pedir('sonda', { inventario });
          const { observada, catalogo } = resultado;
          if (!objeto(observada) || typeof observada.direccion !== 'string' ||
            typeof observada.puerto !== 'number' || typeof observada.base !== 'string' ||
            observada.soloLectura !== true || !objeto(catalogo) ||
            catalogo.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
          const evidencia = { direccion: observada.direccion, puerto: observada.puerto, base: observada.base, soloLectura: true };
          return {
            async observarSesion() { return evidencia; },
            async leerCatalogo() { return { esquemaVerificado: true, catalogoVacio: true }; },
            // Una respuesta positiva de la sonda solo se emite tras confirmar su cierre.
            async cerrar() { return 'confirmado'; },
          };
        },
        async conectarControl(_perfil, inventario): Promise<SesionControlVerificable> {
          const apertura = await pedir('abrir', { inventario });
          const backend = apertura.backend;
          if (apertura.valido !== true || !objeto(backend) || typeof backend.pid !== 'number' ||
            !Number.isSafeInteger(backend.pid) || backend.pid <= 0 || typeof backend.inicio !== 'string') throw fallo();
          const identidad = { pid: backend.pid, inicio: backend.inicio };
          let vigilancia: ReturnType<typeof setInterval> | undefined;
          let comprobando = false;
          let cierreSesion: Promise<void> | undefined;
          const detener = () => { clearInterval(vigilancia); vigilancia = undefined; };
          perder.signal.addEventListener('abort', detener, { once: true });
          async function verificarBloqueo() {
            if ((await pedir('vigilar')).vigente !== true) { perder.abort(); throw fallo(); }
          }
          return {
            perdida: perder.signal,
            identidadBackend: () => perder.signal.aborted ? undefined : identidad,
            async validarDestino(destino) {
              return !perder.signal.aborted && destino.instancia === inventario.destino?.instancia &&
                destino.base === inventario.destino.base;
            },
            async intentarBloqueo(clave) {
              if (clave[0] !== 0x454245 || clave[1] !== 1 || vigilancia) return false;
              if ((await pedir('bloquear')).propio !== true) return false;
              vigilancia = setInterval(() => {
                if (comprobando) return;
                comprobando = true;
                void verificarBloqueo().catch(() => perder.abort()).finally(() => { comprobando = false; });
              }, 1000);
              vigilancia.unref();
              return true;
            },
            verificarBloqueo,
            async liberarBloqueo() {
              detener();
              if ((await pedir('liberar')).liberado !== true) throw fallo();
            },
            cerrar() {
              detener();
              cierreSesion ??= (async () => {
                if ((await pedir('cerrar')).cerrado !== true) throw fallo();
                await cerrarCanal();
                if (confirmarCierre && await confirmarCierre() !== true) throw fallo();
              })();
              return cierreSesion;
            },
          };
        },
      };
    }
    
    export interface PuertosEntradaPilotoDocker {
      autorizarDaemon(contexto: string, daemonId: string): Promise<boolean>;
      // El host liga el canal y sus observaciones a los recursos que acaba de crear.
      conectarProyecto(
        proyecto: string,
        creado: Pick<Awaited<ReturnType<typeof crearProyectoComposePiloto>>, 'recursos' | 'passwordTesting'>,
        seleccion: ReturnType<typeof resolverSeleccionPiloto>,
      ): Promise<{
        readonly solicitud: SolicitudPilotoDocker;
        readonly inspeccion: PuertosInspeccionDockerHost;
      }>;
    }
    
    export async function ejecutarEntradaPilotoDocker(
      rutas: {
        readonly checkout: string; readonly directorioProyecto: string; readonly directorioRegistro: string;
        readonly contexto: string; readonly daemonId: string;
      },
      puertos: PuertosEntradaPilotoDocker,
      opcion?: string,
    ): Promise<ResultadoPilotoDocker> {
      const seleccion = resolverSeleccionPiloto(opcion);
      const { checkout, directorioProyecto, directorioRegistro } = rutas;
      const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
      if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado.');
      async function exigirAutoridad() {
        if (await puertos.autorizarDaemon(rutas.contexto, rutas.daemonId).catch(() => false) !== true) {
          throw new Error('Falta acreditar la autoridad Docker del piloto.');
        }
      }
      await exigirAutoridad();
    
      const proyecto = `piloto-${randomUUID()}`;
      const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(directorioRegistro), randomUUID);
      const creado = await crearProyectoComposePiloto({ proyecto, checkout, contexto: rutas.contexto, daemonId: rutas.daemonId });
      const { control: idControl, contenedor, red, volumen } = creado.recursos;
      const { solicitud, inspeccion } =
        await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
          throw new Error('No se pudo acreditar el aprovisionamiento del proyecto piloto.');
        });
      if (solicitud.perfil.proyecto !== proyecto || solicitud.perfil.daemon !== rutas.daemonId ||
        solicitud.perfil.contenedor !== contenedor || solicitud.perfil.red !== red || solicitud.perfil.volumen !== volumen ||
        solicitud.perfil.miembros.length !== 2 || !solicitud.perfil.miembros.includes(solicitud.perfil.contenedor) ||
        idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
        !coincideSeleccionPiloto(seleccion, solicitud.solicitud.seleccion, solicitud.solicitud.capacidades)) {
        throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
      }
    
      await exigirAutoridad();
      const canal = await conectarCanalControlPiloto(
        await creado.iniciarControl(), creado.confirmarControlCerrado, exigirAutoridad,
        async marca => {
          const actual = await registro.leer(marca.destino);
          return actual?.ejecucion === marca.ejecucion && actual.revision === marca.revision &&
            actual.destino.instancia === marca.destino.instancia && actual.destino.base === marca.destino.base;
        },
      );
      let resultado: ResultadoPilotoDocker;
      try {
        resultado = await ejecutarPilotoDocker(solicitud, {
          inspeccionar: perfil => inspeccionarDockerHost(perfil, idControl, {
            ...inspeccion, resolverDbTest: canal.resolverDbTest,
          }),
          preflight: (perfil, ejecucion, inventario) => crearPreflightPilotoDocker(directorioRegistro, {
            observarCustodia: crearCustodiaRegistroHostLinux({
              directorio: directorioRegistro, checkout, directorioProyecto, inventario,
            }, inspeccion.docker),
            abrirSonda: canal.abrirSonda,
          })(perfil, ejecucion, inventario),
          registro,
          cierre: crearSupervisorCierre(registro),
          conectarControl: canal.conectarControl,
          participante: canal.participante,
          recorrido: canal.recorrido,
          drenaje: canal.drenaje,
        }, opcion);
      } catch (error: unknown) {
        await canal.cerrarCanal().catch(() => undefined);
        throw error;
      }
      await canal.cerrarCanal();
      if (await creado.confirmarControlCerrado() !== true) {
        throw new Error('El cierre del contenedor de control no pudo confirmarse.');
      }
      if (resultado.admitida && resultado.bootstrap?.codigoSalida === 0 && resultado.cierre?.estado === 'liberada') {
        await exigirAutoridad();
        if (await creado.descartarPropio(resultado.cierre).catch(() => 'incierto') !== 'confirmado') {
          throw new Error('El descarte del proyecto piloto no pudo confirmarse.');
        }
      }
      return resultado;
    }
    
    async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string, opcion?: string): Promise<ResultadoPilotoDocker> {
      const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
      if (process.platform !== 'linux' || !/microsoft.*wsl2/i.test(release()) ||
        process.getuid?.() === 0 || !isAbsolute(autoridad) || !isAbsolute(directorioRegistro)) throw fallo();
      const checkout = await realpath(process.cwd());
      const directorioProyecto = resolve(checkout, 'docker/testing');
      if (resolve(autoridad).startsWith(checkout + '/') || resolve(autoridad) === checkout) throw fallo();
      async function leerAutoridad() {
        if (await realpath(autoridad) !== autoridad) throw fallo();
        const archivo = await open(autoridad, constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          const estado = await archivo.stat();
          if (!estado.isFile() || estado.uid !== process.getuid?.() ||
              (estado.mode & 0o777) !== 0o600 || estado.size <= 0 || estado.size > 8192) throw fallo();
          return await archivo.readFile('utf8');
        } finally { await archivo.close(); }
      }
    
      const documento = await leerAutoridad();
      const aprobado: unknown = JSON.parse(documento);
      if (!objeto(aprobado) || typeof aprobado.contexto !== 'string' || typeof aprobado.daemonId !== 'string' ||
          typeof aprobado.endpoint !== 'string' || !aprobado.endpoint.startsWith('unix:///') ||
          typeof aprobado.vigenteHasta !== 'string' || !Number.isSafeInteger(aprobado.uidSocket) ||
          !Number.isSafeInteger(aprobado.gidSocket) ||
          typeof aprobado.referencia !== 'string' || !aprobado.referencia.trim() ||
          aprobado.alcance !== 'custodia-daemon-y-credenciales' ||
          (opcion === opcionPedidosDocker && aprobado.seleccion !== 'CA-19,CA-20') ||
          (opcion === undefined && aprobado.seleccion !== undefined) ||
          !Array.isArray(aprobado.custodios) || aprobado.custodios.length === 0 ||
          !aprobado.custodios.every(nombre => typeof nombre === 'string' && nombre.trim().length > 0)) throw fallo();
      const { contexto, daemonId, endpoint, vigenteHasta, uidSocket, gidSocket } = aprobado;
      const dockerAutoridad = crearTransporteComandosDocker({ contexto, daemonId });
      async function autorizarDaemon(contextoActual: string, daemonActual: string) {
        if (contexto !== contextoActual || daemonId !== daemonActual || !(Date.parse(vigenteHasta) > Date.now()) ||
            await leerAutoridad() !== documento) return false;
        const contextoEfectivo = await dockerAutoridad.ejecutar(['context', 'inspect', contexto, '--format', formatoEndpointContexto]);
        if (JSON.parse(contextoEfectivo.stdout) !== endpoint) return false;
        const socket = await stat(endpoint.slice('unix://'.length));
        if (!socket.isSocket() || socket.uid !== uidSocket || socket.gid !== gidSocket ||
            (socket.mode & 0o007) !== 0) return false;
        const daemon = await dockerAutoridad.ejecutar(['info', '--format', '{{json .ID}}']);
        return JSON.parse(daemon.stdout) === daemonId;
      }
    
      return ejecutarEntradaPilotoDocker({ checkout, directorioProyecto, directorioRegistro, contexto, daemonId }, {
        autorizarDaemon,
        async conectarProyecto(proyecto, { recursos }, seleccion) {
          const { contenedor, control, red, volumen } = recursos;
          const destino = { instancia: JSON.stringify([daemonId, volumen]), base: 'origen_test' };
          const ruta = { host: 'db-test', puerto: 5432 };
          const miembros = [contenedor, control];
          const docker = crearTransporteComandosDocker({ contexto, daemonId, recursos: { ...recursos, ruta } });
          return {
            solicitud: {
              ejecucion: proyecto, ruta, plazoCierreMs: 30_000,
              perfil: { tipo: 'docker', destino, ruta, proyecto, daemon: daemonId, contenedor, red, volumen, miembros, observadores: [] },
              solicitud: {
                ejecucion: proyecto, destino, modo: 'test',
                seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
              },
            },
            inspeccion: {
              docker,
              async observarFrontera(recursosObservados) {
                if (recursosObservados.daemon !== daemonId || recursosObservados.proyecto !== proyecto ||
                  recursosObservados.contenedor !== contenedor || recursosObservados.control !== control ||
                  recursosObservados.red !== red || recursosObservados.volumen !== volumen ||
                  !await autorizarDaemon(contexto, daemonId)) throw fallo();
                const sinAdiciones = (valor: unknown) => valor === null || (Array.isArray(valor) && valor.length === 0);
                for (const id of miembros) {
                  const respuesta = await docker.ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.frontera, id]);
                  const datos: unknown = JSON.parse(respuesta.stdout);
                  if (!objeto(datos) || datos.Id !== id || datos.Privileged !== false || datos.PidMode !== '' ||
                    datos.IpcMode !== 'private' || !sinAdiciones(datos.CapAdd) || !sinAdiciones(datos.Devices) ||
                    !sinAdiciones(datos.SecurityOpt)) throw fallo();
                }
                const observarCustodia = crearCustodiaRegistroHostLinux({
                  directorio: directorioRegistro, checkout, directorioProyecto,
                  inventario: { daemon: daemonId, proyecto, contenedor, volumen, miembros },
                }, docker);
                if ((await observarCustodia(directorioRegistro))?.expuestoAContenedores !== false) throw fallo();
                // El arranque del control espera que termine la inicialización.
                // El preflight comprueba el DDL y el catálogo con el rol dedicado.
                return { destino, observadores: [], frontera: {
                  esquemaPreparado: true, accesoRestringidoVigente: true, appPreexistenteActiva: false,
                } };
              },
            },
          };
        },
      }, opcion);
    }
    
    if (require.main === module) {
      const [autoridad, registro, opcion, ...sobrantes] = process.argv.slice(2);
      if (!autoridad || !registro || sobrantes.length || (opcion !== undefined && opcion !== opcionPedidosDocker)) {
        console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20]');
        process.exitCode = 1;
      } else {
        void ejecutarDesdeWsl(autoridad, registro, opcion).then(resultado => {
          if (resultado.admitida) console.log(resolverSeleccionPiloto(opcion).caso);
          else {
            console.error('El piloto no pudo completar la reserva. Revisar la etapa:', resultado.etapa ?? 'desconocida');
            process.exitCode = 1;
          }
        }).catch(() => {
          console.error('El piloto no pudo confirmar el recorrido. Revisar la custodia y las reservas persistentes.');
          process.exitCode = 1;
        });
      }
    }
    ✓ • 223ms

## Activity

    $ git show HEAD --format= --name-only; rg -n 'terminaci|cierre|piloto' openspec/changes/reserva-exclusiva-testing/specs openspec/changes/adopcion-reserva-limpieza-pedidos/specs; git log --all --format='%h %b' --grep='piloto' -25; Get-Command openspec -ErrorAction SilentlyContinue
    USO-DE-IA.md
    docs/sesiones/ailen-tdd-perfil-docker-pedidos.md
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:79:- **THEN** la infraestructura invalida las acreditaciones afectadas y bloquea ese despacho y las limpiezas que necesiten la reserva, incluidas las originadas por una petición o un hook de cierre
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:92:El runner SHALL supervisar la ejecución desde la primera admisión hasta el cierre de todos sus recursos. MUST bloquear nuevas admisiones si falla la comprobación de cierre, propiedad de la marca o recuperación segura.
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:97:- **WHEN** el supervisor drena el recorrido y recibe evidencia de cierre de los procesos y sus descendientes, listeners y conexiones, incluidos los backends identificados
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:98:- **THEN** bloquea nuevo trabajo, libera su bloqueo, confirma el cierre de la sesión de control y retira su marca persistente en ese orden
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:101:#### Scenario: CA-13 Descendiente o conexión sin cierre acreditado
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:103:- **GIVEN** un intento de cierre cuyo hijo directo terminó, pero un descendiente, listener, pool, backend o sesión de control sigue pendiente o sin evidencia concluyente
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:104:- **WHEN** vence el plazo de cierre, cae el supervisor o el bloqueo de sesión se pierde y se intenta una nueva invocación
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:106:- **AND** solo la recuperación autorizada con evidencia de cierre y resolución de residuos o descarte del destino puede levantar la retención. El cierre del hijo, una instantánea vacía o el vencimiento de un plazo no la levantan por sí solos.
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:115:- **WHEN** se evalúan admisión, importación, operación, pérdida y cierre con dobles
    624ad21 GREEN: 142 regresiones aisladas, selección real con Node 22, typecheck y diff check. Validación operativa WSL 2 pendiente.
    
    36936d4
    3d73a5a
    543eabc
    5b90737
    6d07956
    77f5a26
    c49a53b
    3444415
    6be55ac
    db9c366
    154331d
    8a8869c
    3c29cbb
    46734b4
    4fc3a81
    d44cb3f
    7327945
    cbc8b2a
    cb0f267
    b09daa3
    3208d73
    27b0bc5
    
    CommandType     Name                                               Version    Source
    -----------     ----                                               -------    ------
    ExternalScript  openspec.ps1                                                  C:\nvm4w\nodejs\openspec.ps1
    
    
    ✓ • 751ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/entrada-piloto-docker.ts -TotalCount 181; rg -n 'iniciarControl|confirmarControlCerrado|spawn\(' scripts/testing; Get-Content -Encoding UTF8 docs/sesiones/ailen-tdd-perfil-docker-pedidos.md | Select-String 'node --|Co-auth'; git log -400 --format='%h %s %b' --author='Ail' | Select-String 'Co-authored' | Select-Object -First 4
    import { randomUUID } from 'node:crypto';
    import { lstat, open, realpath, stat } from 'node:fs/promises';
    import { constants } from 'node:fs';
    import { isAbsolute, resolve } from 'node:path';
    import { release } from 'node:os';
    import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
    import { crearSupervisorCierre } from './cierre-reserva';
    import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
    import { formatosInspeccionDocker, inspeccionarDockerHost, type PuertosInspeccionDockerHost } from './inspeccion-docker-host';
    import { crearPreflightPilotoDocker, type PuertosPreflightPilotoDocker } from './preflight-piloto-docker';
    import { crearRegistroPersistente } from './registro-persistente';
    import { crearProyectoComposePiloto, crearTransporteComandosDocker, formatoEndpointContexto } from './transporte-comandos-docker';
    import { escribirPiloto, mensajesPiloto, objeto } from './control-piloto-docker';
    import type { ChildProcessWithoutNullStreams } from 'node:child_process';
    import type { SesionControlVerificable } from './sesion-control';
    import type { IdentidadProceso } from './bootstrap-reserva';
    import type { MarcaPersistente } from './cierre-reserva';
    import { setTimeout as esperar } from 'node:timers/promises';
    import {
      ejecutarPilotoDocker, seleccionPilotoDocker, seleccionPedidosDocker, resolverSeleccionPiloto, opcionPedidosDocker,
      capacidadesSeleccionPiloto, coincideSeleccionPiloto,
      type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
    } from './supervisor-piloto-docker';
    
    export { seleccionPilotoDocker };
    
    type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
      Pick<PuertosPreflightPilotoDocker, 'abrirSonda'>;
    
    export async function conectarCanalControlPiloto(proceso: Pick<ChildProcessWithoutNullStreams, 'stdin' | 'stdout' | 'stderr'> & {
      once(evento: 'error', listener: (error: Error) => void): void;
      once(evento: 'close', listener: (codigo: number | null, senal: NodeJS.Signals | null) => void): void;
    }, confirmarCierre?: () => Promise<boolean>, comprobarAutoridad?: () => Promise<void>,
    comprobarMarca?: (marca: MarcaPersistente) => Promise<boolean>): Promise<
      ControlPiloto & { cerrarCanal(): Promise<void>; resolverDbTest(): Promise<readonly string[]> }
    > {
      const perder = new AbortController();
      const fallo = () => new Error('El canal del control piloto no pudo confirmarse.');
      let turno = Promise.resolve();
      let id = 0;
      let finalizando = false;
      let cierre: Promise<void> | undefined;
      let responder: ((valor: unknown) => void) | undefined;
      let participante: IdentidadProceso | undefined;
      let marcaPedidos: MarcaPersistente | undefined;
      const terminado = new Promise<boolean>(resolver => {
        proceso.once('error', () => { perder.abort(); resolver(false); });
        proceso.once('close', (codigo, senal) => {
          if (!finalizando || codigo !== 0 || senal !== null) perder.abort();
          resolver(codigo === 0 && senal === null);
        });
      });
      proceso.stdin.on('error', () => perder.abort());
      proceso.stderr.resume();
      void (async () => {
        for await (const respuesta of mensajesPiloto(proceso.stdout)) {
          if (!responder) throw fallo();
          const resolver = responder;
          responder = undefined;
          resolver(respuesta);
        }
        if (!finalizando) perder.abort();
      })().catch(() => perder.abort());
    
      function pedir(tipo: string, datos: object = {}) {
        const promesa = turno.then(async () => {
          if (perder.signal.aborted || finalizando) throw fallo();
          if (tipo !== 'cerrar' && tipo !== 'salir') {
            try {
              await comprobarAutoridad?.();
              if (marcaPedidos && await comprobarMarca?.(marcaPedidos) !== true) throw fallo();
            } catch { perder.abort(); proceso.stdin.destroy(); throw fallo(); }
          }
          if (tipo === 'salir') finalizando = true;
          const correlacion = ++id;
          const espera = new Promise<unknown>(resolver => { responder = resolver; });
          const vencimiento = AbortSignal.timeout(15_000);
          const interrupcion = AbortSignal.any([perder.signal, vencimiento]);
          const interrumpir = () => responder?.(undefined);
          interrupcion.addEventListener('abort', interrumpir, { once: true });
          try {
            if (interrupcion.aborted) throw fallo();
            const recibida = await Promise.race([
              escribirPiloto(proceso.stdin, { ...datos, id: correlacion, tipo }).then(() => espera),
              espera,
            ]);
            if (interrupcion.aborted || !objeto(recibida) || recibida.id !== correlacion ||
              recibida.ok !== true || !objeto(recibida.resultado)) throw fallo();
            return recibida.resultado;
          } catch {
            perder.abort();
            proceso.stdin.destroy();
            throw fallo();
          } finally {
            responder = undefined;
            interrupcion.removeEventListener('abort', interrumpir);
          }
        });
        turno = promesa.then(() => undefined, () => undefined);
        return promesa;
      }
    
      function cerrarCanal() {
        cierre ??= (async () => {
          if (!perder.signal.aborted) {
            try { if ((await pedir('salir')).fin !== true) perder.abort(); }
            catch { perder.abort(); }
          }
          proceso.stdin.end();
          const plazo = AbortSignal.timeout(10_000);
          const confirmacion = await Promise.race([terminado, new Promise<boolean>(resolve => {
            plazo.addEventListener('abort', () => resolve(false), { once: true });
          })]);
          if (!confirmacion || perder.signal.aborted) { perder.abort(); throw fallo(); }
        })();
        return cierre;
      }
    
      if ((await pedir('inicio')).listo !== true) { proceso.stdin.destroy(); throw fallo(); }
      return {
        cerrarCanal,
        async resolverDbTest() {
          const { ips } = await pedir('resolver');
          if (!Array.isArray(ips) || !ips.every((ip): ip is string => typeof ip === 'string')) throw fallo();
          return ips;
        },
        async participante({ solicitud, sesion, marca }) {
          if (comprobarMarca && !await comprobarMarca(marca)) throw fallo();
          if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
            if (!comprobarMarca || !comprobarAutoridad) throw fallo();
            marcaPedidos = marca;
          } else if (!coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
            throw fallo();
          }
          const respuesta = await pedir('lanzar', { plan: solicitud, marca });
          const identidad = respuesta.proceso;
          if (!objeto(identidad) || typeof identidad.pid !== 'number' || !Number.isSafeInteger(identidad.pid) ||
              identidad.pid <= 0 || typeof identidad.inicio !== 'string' || !/^\d+$/.test(identidad.inicio)) throw fallo();
          const procesoAsignado = Object.freeze({ pid: identidad.pid, inicio: identidad.inicio });
          participante = procesoAsignado;
          return {
            proceso: procesoAsignado,
            entorno: { NODE_ENV: 'test', DB_NAME: solicitud.destino.base },
            efectos: {
              canal: {
                desconexion: perder.signal,
                async solicitar(presentada) {
                  await sesion.verificarBloqueo();
                  return presentada.ejecucion === solicitud.ejecucion &&
                    presentada.proceso.pid === procesoAsignado.pid && presentada.proceso.inicio === procesoAsignado.inicio
                    ? { aceptada: true, participante: presentada } : { aceptada: false };
                },
              },
              async instalarGuarda() { await sesion.verificarBloqueo(); },
              async cargarSuite(seleccion) {
                if (seleccion.length !== 1 || seleccion[0] !== solicitud.seleccion[0] ||
                    (await pedir('ejecutar')).iniciado !== true) throw fallo();
                const plazo = AbortSignal.any([perder.signal, AbortSignal.timeout(60_000)]);
                while (!plazo.aborted) {
                  const estado = await pedir('estado');
                  if (estado.terminado === true) {
                    if (estado.exitoso === true) return;
                    throw new Error(marcaPedidos
                      ? 'Falló la selección CA-19 y CA-20 en el participante.'
                      : 'Falló el caso CA-1 de catálogo en el participante.');
                  }
                  await esperar(200, undefined, { signal: plazo });
                }
                throw fallo();
              },
            },
          };
        },
        recorrido({ marca, solicitud }) {
          if (!participante || participante.pid !== solicitud.proceso.pid || participante.inicio !== solicitud.proceso.inicio) throw fallo();
          return { marca, hijo: participante, descendientes: [], backends: [] };
        },
        drenaje({ solicitud, sesion }) {
          let evidencia: Promise<boolean> | undefined;
          function confirmar() {
            evidencia ??= pedir('drenar').then(resultado =>
    scripts/testing\transporte-comandos-docker.ts:177:        const proceso = spawn('docker', ['--context', configuracion.contexto, ...argumentos], {
    scripts/testing\transporte-comandos-docker.ts:233:      const proceso = spawn('docker', ['--context', contexto, ...args], {
    scripts/testing\transporte-comandos-docker.ts:287:    async iniciarControl() {
    scripts/testing\transporte-comandos-docker.ts:308:      return spawn('docker', ['--context', contexto, 'start', '--attach', '--interactive', control], {
    scripts/testing\transporte-comandos-docker.ts:312:    async confirmarControlCerrado(): Promise<boolean> {
    scripts/testing\entrada-piloto-docker.ts:335:    await creado.iniciarControl(), creado.confirmarControlCerrado, exigirAutoridad,
    scripts/testing\entrada-piloto-docker.ts:366:  if (await creado.confirmarControlCerrado() !== true) {
    
        scripts/testing/entrada-piloto-docker.ts:456:    console.error('Uso: node --import tsx
    scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
        docs/base-testing.md:182:node --import tsx scripts/testing/entrada-piloto-docker.ts
    "$HOME/.config/origen/piloto-autoridad.json" "$HOME/.local/state/origen/piloto-reservas"
            console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta>
    <registro-absoluto>');
        node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad.json"
    "$HOME/.local/state/origen/piloto-reservas"
            console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta>
    <registro-absoluto>');
        -    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta>
    <registro-absoluto>');
        +    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta>
    <registro-absoluto> [--pedidos-ca19-ca20]');
        -    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta>
    <registro-absoluto>');
        +    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta>
    <registro-absoluto> [--pedidos-ca19-ca20]');
        +node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad-pedidos.json"
    "$HOME/.local/state/origen/piloto-reservas" --pedidos-ca19-ca20
    node --import tsx scripts/testing/entrada-piloto-docker.ts \
    6625a61 feat: implementar adopcion aislada de reserva para limpieza de pedidos Co-authored-by: Codex <codex@openai.com>
    e7cd32a test: agregar regresiones RED de reversion bajo reserva exclusiva Co-authored-by: Codex <codex@openai.com>
    3fb0095 test: cubrir UUID externo en fixtures exclusivas (RED) Co-authored-by: Codex <codex@openai.com>
    c89d899 spec: ampliar fixtures exclusivas con UUID externo Co-authored-by: Codex <codex@openai.com>
    
    
    ✗ (1) • 373ms

## Activity

    $ node -e "const n=process.binding('natives'); for(const k of ['internal/child_process','internal/test_runner/runner','internal/test_runner/harness']) { const lines=n[k].split('\n'); for(let i=0;i<lines.length;i++) if(/maybeClose|removeAllListeners|process\.exit|disconnect|_closesNeeded/.test(lines[i])) console.log(k,i+1,lines[i]); }"; rg -n 'envFile|pedidos-runner|conectarCanal|spawn|close' tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    internal/child_process 257   this._closesNeeded = 1;
    internal/child_process 304     maybeClose(this);
    internal/child_process 432       this._closesNeeded++;
    internal/child_process 454         this._closesNeeded++;
    internal/child_process 456           maybeClose(this);
    internal/child_process 640       target.disconnect();
    internal/child_process 644       maybeClose(target);
    internal/child_process 684       // Process a pending disconnect (if any).
    internal/child_process 686         target._disconnect();
    internal/child_process 700     // the other side has disconnected) because this call to send() is not
    internal/child_process 890   // Connected will be set to false immediately when a disconnect() is
    internal/child_process 893   // - disconnect() never requested: channel is not null and connected
    internal/child_process 895   // - disconnect() requested, messages in the queue: channel is not null
    internal/child_process 897   // - disconnect() requested, channel actually disconnected: channel is
    internal/child_process 901   target.disconnect = function() {
    internal/child_process 910     // If there are no queued messages, disconnect immediately. Otherwise,
    internal/child_process 911     // postpone the disconnect so that it happens internally after the
    internal/child_process 914       this._disconnect();
    internal/child_process 917   target._disconnect = function() {
    internal/child_process 920     // This marks the fact that the channel is actually disconnected.
    internal/child_process 933       target.emit('disconnect');
    internal/child_process 1097 function maybeClose(subprocess) {
    internal/child_process 1100   if (subprocess._closesGot === subprocess._closesNeeded) {
    internal/child_process 1101     subprocess.emit('close', subprocess.exitCode, subprocess.signalCode);
    internal/test_runner/runner 123     process.exit(kGenericUserError);
    internal/test_runner/harness 135       process.exitCode = kGenericUserError;
    internal/test_runner/harness 158     process.exitCode = kGenericUserError;
    internal/test_runner/harness 174     process.exitCode = kGenericUserError;
    internal/test_runner/harness 182     process.exitCode = kGenericUserError;
    internal/test_runner/harness 236     process.exit();
    internal/test_runner/harness 266         process.exitCode = kGenericUserError;
    tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts:49:  proceso.stdin.once('end', () => { proceso.stdout.end(); proceso.emit('close', 0, null); });
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts:5:import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts:43:    proceso.emit('close', 0, null);
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts:46:    proceso.emit('close', 1, null);
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts:68:  const canal = await conectarCanalControlPiloto(c.proceso);
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts:108:        hijo.emit('close', 0, null);
    tests/vitest/reserva-canal-control-piloto.vitest.test.ts:153:  const canal = await conectarCanalControlPiloto(c.proceso);
    ✓ • 105ms

## Activity

    $ node -e "const n=process.binding('natives'); const s=n['internal/child_process'].split('\n'); for(const [a,b] of [[620,650],[915,950]]) console.log(s.slice(a-1,b).join('\n')); const t=n['internal/test_runner/harness'].split('\n'); console.log(t.slice(202,242).join('\n'));"; Get-Content -Encoding UTF8 tests/vitest/reserva-canal-control-piloto.vitest.test.ts; Get-Content -Encoding UTF8 tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts -TotalCount 130; rg -n 'pedidos-runner|envFile' tests/vitest vitest.config.ts
          if (recvHandle)
            pendingHandle = recvHandle;
    
          for (const message of parseChannelMessages(channel, pool)) {
            // There will be at most one NODE_HANDLE message in every chunk we
            // read because SCM_RIGHTS messages don't get coalesced. Make sure
            // that we deliver the handle with the right message however.
            if (isInternal(message)) {
              if (message.cmd === 'NODE_HANDLE') {
                handleMessage(message, pendingHandle, true);
                pendingHandle = null;
              } else {
                handleMessage(message, undefined, true);
              }
            } else {
              handleMessage(message, undefined, false);
            }
          }
        } else {
          this.buffering = false;
          target.disconnect();
          channel.onread = nop;
          channel.close();
          target.channel = null;
          maybeClose(target);
        }
      };
    
      // Object where socket lists will live
      channel.sockets = { got: {}, send: {} };
    
      };
    
      target._disconnect = function() {
        assert(this.channel);
    
        // This marks the fact that the channel is actually disconnected.
        this.channel = null;
        this[kChannelHandle] = null;
    
        if (this._pendingMessage)
          closePendingHandle(this);
    
        let fired = false;
        function finish() {
          if (fired) return;
          fired = true;
    
          channel.close();
          target.emit('disconnect');
        }
    
        // If a message is being read, then wait for it to complete.
        if (channel.buffering) {
          this.once('message', finish);
          this.once('internalMessage', finish);
    
          return;
        }
    
        process.nextTick(finish);
      };
    
      function emit(event, message, handle) {
        if ('internalMessage' === event || target.listenerCount('message')) {
          target.emit(event, message, handle);
          return;
        destroy(asyncId) {
          testResources.delete(asyncId);
        },
      });
    
      hook.enable();
    
      const exceptionHandler =
        createProcessEventHandler('uncaughtException', root);
      const rejectionHandler =
        createProcessEventHandler('unhandledRejection', root);
      const coverage = configureCoverage(root, globalOptions);
      const exitHandler = async () => {
        if (root.subtests.length === 0 && (root.hooks.before.length > 0 || root.hooks.after.length > 0)) {
          // Run global before/after hooks in case there are no tests
          await root.run();
        }
        root.postRun(new ERR_TEST_FAILURE(
          'Promise resolution is still pending but the event loop has already resolved',
          kCancelledByParent));
    
        hook.disable();
        process.removeListener('uncaughtException', exceptionHandler);
        process.removeListener('unhandledRejection', rejectionHandler);
        process.removeListener('beforeExit', exitHandler);
        if (globalOptions.isTestRunner) {
          process.removeListener('SIGINT', terminationHandler);
          process.removeListener('SIGTERM', terminationHandler);
        }
      };
    
      const terminationHandler = () => {
        exitHandler();
        process.exit();
      };
    
      process.on('uncaughtException', exceptionHandler);
      process.on('unhandledRejection', rejectionHandler);
      process.on('beforeExit', exitHandler);
      // TODO(MoLow): Make it configurable to hook when isTestRunner === false.
    import { EventEmitter } from 'node:events';
    import { PassThrough } from 'node:stream';
    import { beforeEach, expect, it, vi } from 'vitest';
    import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
    import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
    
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
    
    it('CA-8/CA-12: comunica evidencia de sonda cerrada y opera una sola sesión y bloqueo por el canal', async () => {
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
      await control.verificarBloqueo();
      await control.liberarBloqueo();
      await control.cerrar();
      expect(dobles.sesion).toHaveBeenCalledOnce();
      expect(sesion.cerrar).toHaveBeenCalledOnce();
      expect(sesion.intentarBloqueo).toHaveBeenCalledExactlyOnceWith([0x454245, 1]);
    });
    
    it('CA-8/CA-11: rechaza una orden ajena al protocolo antes de abrir conexiones', async () => {
      const c = preparar();
      c.proceso.stdin.write('{"id":1,"tipo":"inicio"}\n{"id":2,"tipo":"query"}\n');
      await expect(c.servidor).rejects.toThrow(/canal del control/);
      expect(dobles.sonda).not.toHaveBeenCalled();
      expect(dobles.sesion).not.toHaveBeenCalled();
    });
    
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
    import { beforeEach, expect, it, vi } from 'vitest';
    import { EventEmitter } from 'node:events';
    import { PassThrough } from 'node:stream';
    import { ejecutarEntradaPilotoDocker, seleccionPilotoDocker, type PuertosEntradaPilotoDocker } from '../../scripts/testing/entrada-piloto-docker';
    import type { PuertosSupervisorPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
    
    const dobles = vi.hoisted(() => ({
      lstat: vi.fn(),
      almacen: vi.fn(),
      registro: vi.fn(),
      cierre: vi.fn(),
      custodia: vi.fn(),
      preflight: vi.fn(),
      inspeccion: vi.fn(),
      supervisor: vi.fn(),
      crearProyecto: vi.fn(),
    }));
    vi.mock('node:fs/promises', () => ({ lstat: dobles.lstat }));
    vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
    vi.mock('../../scripts/testing/registro-persistente', () => ({ crearRegistroPersistente: dobles.registro }));
    vi.mock('../../scripts/testing/cierre-reserva', () => ({ crearSupervisorCierre: dobles.cierre }));
    vi.mock('../../scripts/testing/custodia-registro-piloto', () => ({ crearCustodiaRegistroHostLinux: dobles.custodia }));
    vi.mock('../../scripts/testing/preflight-piloto-docker', () => ({ crearPreflightPilotoDocker: dobles.preflight }));
    vi.mock('../../scripts/testing/inspeccion-docker-host', () => ({ inspeccionarDockerHost: dobles.inspeccion }));
    vi.mock('../../scripts/testing/supervisor-piloto-docker', async importar => ({
      ...await importar<typeof import('../../scripts/testing/supervisor-piloto-docker')>(),
      ejecutarPilotoDocker: dobles.supervisor,
    }));
    vi.mock('../../scripts/testing/transporte-comandos-docker', () => ({ crearProyectoComposePiloto: dobles.crearProyecto }));
    
    const rutas = {
      checkout: '/home/piloto/repo', directorioProyecto: '/tmp/piloto', directorioRegistro: '/var/lib/piloto/marcas',
      contexto: 'piloto-local', daemonId: 'daemon',
    };
    const destino = { instancia: 'instancia-piloto', base: 'origen_test' };
    const ruta = { host: 'db-test', puerto: 5432 };
    
    function preparar() {
      const descartarPropio = vi.fn(async () => 'confirmado' as const);
      const inspeccion = { docker: { ejecutar: vi.fn() }, observarFrontera: vi.fn() };
      const control = { abrirSonda: vi.fn(), conectarControl: vi.fn(), participante: vi.fn(), recorrido: vi.fn(), drenaje: vi.fn() };
      const proceso = Object.assign(new EventEmitter(), {
        stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
      });
      proceso.stdin.on('data', datos => {
        const { id, tipo } = JSON.parse(String(datos));
        proceso.stdout.write(JSON.stringify({ id, ok: true, resultado: tipo === 'salir' ? { fin: true } : { listo: true } }) + '\n');
      });
      proceso.stdin.once('end', () => { proceso.stdout.end(); proceso.emit('close', 0, null); });
      const creado = {
        recursos: { contenedor: 'db', control: 'control', red: 'red', volumen: 'datos' },
        passwordTesting: 'valor-ficticio-de-prueba', descartarPropio,
        iniciarControl: vi.fn(async () => proceso),
        confirmarControlCerrado: vi.fn(async () => true),
      };
      dobles.crearProyecto.mockResolvedValue(creado);
      const conectarProyecto = vi.fn<PuertosEntradaPilotoDocker['conectarProyecto']>(async proyecto => ({
        solicitud: {
          ejecucion: proyecto, ruta, plazoCierreMs: 5000,
          perfil: {
            tipo: 'docker', destino, ruta, proyecto, daemon: 'daemon', contenedor: 'db', red: 'red',
            volumen: 'datos', miembros: ['db', 'control'], observadores: [],
          },
          solicitud: {
            ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccionPilotoDocker.archivo],
            capacidades: ['leer'],
          },
        },
        inspeccion, control,
      }));
      return { autorizarDaemon: vi.fn(async () => true), conectarProyecto, creado, descartarPropio, inspeccion, control };
    }
    
    beforeEach(() => {
      vi.resetAllMocks();
      dobles.lstat.mockResolvedValue({ isFile: () => true });
    });
    
    it('CA-2/CA-7: si falta el caso de A no aprovisiona ni abre el registro', async () => {
      const c = preparar();
      dobles.lstat.mockRejectedValueOnce(new Error('No existe'));
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/caso de integración/);
      expect(dobles.crearProyecto).not.toHaveBeenCalled();
      expect(c.conectarProyecto).not.toHaveBeenCalled();
      expect(dobles.almacen).not.toHaveBeenCalled();
    });
    
    it('CA-2/CA-8/CA-12: compone custodia, preflight y cierre propios antes del descarte', async () => {
      const c = preparar();
      const registro = { leer: vi.fn() };
      dobles.registro.mockReturnValue(registro);
      dobles.supervisor.mockImplementation(async (solicitud, puertos: PuertosSupervisorPilotoDocker) => {
        const inventario = { proyecto: solicitud.perfil.proyecto };
        dobles.inspeccion.mockResolvedValueOnce(inventario);
        expect(await puertos.inspeccionar(solicitud.perfil)).toBe(inventario);
        const preflight = vi.fn(async () => undefined);
        dobles.preflight.mockReturnValueOnce(preflight);
        await puertos.preflight(solicitud.perfil, solicitud.ejecucion, inventario);
        expect(preflight).toHaveBeenCalledWith(solicitud.perfil, solicitud.ejecucion, inventario);
        expect(puertos.registro).toBe(registro);
        expect(typeof puertos.conectarControl).toBe('function');
        expect(c.creado.iniciarControl).toHaveBeenCalledOnce();
        expect(c.descartarPropio).not.toHaveBeenCalled();
        return { admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } };
      });
    
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toMatchObject({ admitida: true });
      expect(c.conectarProyecto).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^piloto-/), {
        recursos: c.creado.recursos, passwordTesting: c.creado.passwordTesting,
      }, seleccionPilotoDocker);
      expect(dobles.cierre).toHaveBeenCalledWith(registro);
      expect(dobles.custodia).toHaveBeenCalledWith(expect.objectContaining({ directorio: rutas.directorioRegistro }), c.inspeccion.docker);
      expect(c.descartarPropio).toHaveBeenCalledOnce();
    });
    
    it('CA-2: si falta acreditar la autoridad no crea ni arranca el proyecto', async () => {
      const c = preparar();
      c.autorizarDaemon.mockResolvedValueOnce(false);
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/autoridad Docker/);
      expect(dobles.crearProyecto).not.toHaveBeenCalled();
      expect(c.creado.iniciarControl).not.toHaveBeenCalled();
    });
    
    it('CA-11/CA-13: conserva el proyecto si el supervisor no confirma la liberación', async () => {
      const c = preparar();
      const resultado = { admitida: false, cierre: { estado: 'retenida' } };
      dobles.supervisor.mockResolvedValueOnce(resultado);
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toEqual(resultado);
      expect(c.descartarPropio).not.toHaveBeenCalled();
    });
    tests/vitest\reserva-pedidos-node.vitest.test.ts:21:    require('./tests/vitest/fixtures/pedidos-runner.ts');
    ✓ • 208ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/reserva-pedidos-node.vitest.test.ts; Get-Content -Encoding UTF8 scripts/testing/transporte-comandos-docker.ts | Select-Object -Skip 275 -First 58; rg -n 'catch|drenaje|cierre' scripts/testing/supervisor-piloto-docker.ts; node -e "const n=process.binding('natives'); for(const k of Object.keys(n).filter(k=>k.startsWith('internal/test_runner'))) { const a=n[k].split('\n'); for(let i=0;i<a.length;i++) if(/process\.(disconnect|channel|send)|\.unref\(/.test(a[i])) console.log(k,i+1,a[i]); }"; git config --get core.hooksPath; git status --porcelain --untracked-files=no
    import { execFile } from 'node:child_process';
    import { promisify } from 'node:util';
    import { expect, it } from 'vitest';
    
    it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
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
      expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
    });
      function coincide(observado: Awaited<ReturnType<typeof listar>>) {
        return observado.redes === red && observado.volumenes === volumen &&
          observado.contenedores.length === 2 && observado.contenedores.includes(contenedor) &&
          observado.contenedores.includes(control);
      }
      if (![contenedor, control, red].every(id => /^[a-f0-9]{64}$/.test(id)) ||
        contenedor === control || !coincide(observados)) throw fallo();
    
      return {
        recursos: Object.freeze({ contenedor, control, red, volumen }),
        passwordTesting: entornoCompose.PILOTO_DB_PASSWORD,
        async iniciarControl() {
          await comprobarDaemon();
          if (!coincide(await listar())) throw fallo();
          await ejecutar(['start', contenedor], 60_000);
          const plazo = Date.now() + 70_000;
          for (;;) {
            // El entrypoint oficial solo ejecuta postgres como PID 1 después
            // de terminar la inicialización y apagar el servidor temporal.
            const procesoFinal = await ejecutar(['exec', contenedor, 'cat', '/proc/1/comm']);
            if (procesoFinal === 'postgres') {
              const sockets = await ejecutar(['exec', contenedor, 'cat', '/proc/net/tcp', '/proc/net/tcp6']);
              if (sockets.split(/\r?\n/).some(linea => {
                const [, local, , estado] = linea.trim().split(/\s+/);
                return local?.endsWith(':1538') && estado === '0A';
              })) break;
            }
            if (Date.now() >= plazo) throw fallo();
            await esperar(1000);
          }
          await comprobarDaemon();
          if (!coincide(await listar())) throw fallo();
          return spawn('docker', ['--context', contexto, 'start', '--attach', '--interactive', control], {
            cwd: checkout, shell: false, windowsHide: true, env: entorno, stdio: 'pipe',
          });
        },
        async confirmarControlCerrado(): Promise<boolean> {
          await comprobarDaemon();
          if (await ejecutar(['wait', control]) !== '0') return false;
          const observado: unknown = JSON.parse(await ejecutar([
            'container', 'inspect', '--format', formatosInspeccionDocker.contenedor, control,
          ]));
          return typeof observado === 'object' && observado !== null &&
            'Id' in observado && observado.Id === control && 'Proyecto' in observado && observado.Proyecto === proyecto &&
            'Running' in observado && observado.Running === false;
        },
        async descartarPropio(cierre: ResultadoCierre): Promise<'confirmado' | 'incierto'> {
          if (cierre.estado !== 'liberada') return 'incierto';
          try {
            await comprobarDaemon();
            if (!coincide(await listar())) return 'incierto';
            await ejecutar([...compose, 'down', '--volumes'], 60_000);
            await comprobarDaemon();
            return await proyectoAusente() ? 'confirmado' : 'incierto';
          } catch { return 'incierto'; }
        },
      };
    }
    2:import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
    96:  drenaje(contexto: ContextoPilotoDocker): PuertosDrenaje;
    97:  readonly cierre: SupervisorCierreReserva;
    111:  readonly cierre?: ResultadoCierre;
    112:  readonly etapa?: 'perfil' | 'registro' | 'control' | 'bloqueo' | 'bootstrap' | 'cierre';
    135:  } catch {
    146:  } catch {
    195:  } catch {
    203:      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
    207:      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
    212:  } catch {
    231:  } catch (error: unknown) {
    232:    try { await sesion.cerrar(); } catch { /* La marca persiste sin evidencia de cierre. */ }
    259:        } catch (error: unknown) {
    269:  } catch (error: unknown) {
    275:  let cierre: ResultadoCierre = { estado: 'retenida' };
    281:      return { admitida: false, bootstrap, cierre, etapa: 'cierre' };
    283:    const recursos = puertos.drenaje(contexto);
    285:    const drenaje: PuertosDrenaje = {
    307:    cierre = await puertos.cierre.drenar(recorrido, plazoCierreMs, drenaje);
    309:      cierre = { estado: 'retenida' };
    311:  } catch {
    312:    cierre = { estado: 'retenida' };
    316:  if (bootstrap.codigoSalida !== 0) return { admitida: false, bootstrap, cierre, etapa: 'bootstrap' };
    318:    admitida: cierre.estado === 'liberada', bootstrap, cierre,
    319:    ...(cierre.estado === 'retenida' ? { etapa: 'cierre' as const } : {})
    internal/test_runner/test 136     timer.unref();
    ✓ • 381ms

## Activity

    $ @'
        const {fork} = require('node:child_process');
        for (const modo of ['hijo', 'padre', 'fixture']) {
          const script = modo === 'fixture' ? "process.once('message', () => require('./tests/vitest/fixtures/pedidos-runner.ts')); process.on('beforeExit',()=>{if(process.connected)process.disconnect()})" :
            "const {run}=require('node:test'); process.once('message',()=>{const t=run({files:[], isolation:'none'});t.resume();t.on('end',()=>{process.send('fin'); if(process.argv[1]==='hijo')process.disconnect();});});";
          const p=fork('-e', [script, modo], {execArgv:['--import','tsx'],stdio:['ignore','ignore','ignore','ipc']});
          p.on('error',e=>console.log(modo,'error',e.code));
          for (const e of ['exit','close','disconnect','message']) p.on(e,(...a)=>{console.log(modo,e,...a);if(modo==='padre' && e==='message')p.disconnect()});
          p.send('inicio');
          setTimeout(()=>{console.log(modo,p._closesGot,p._closesNeeded); if(p.connected)p.disconnect();if(p.exitCode===null)p.kill();},3000);
        }
        '@ | node
    fixture disconnect
    padre disconnect
    hijo disconnect
    padre exit 1 null
    padre close 1 null
    fixture exit 1 null
    fixture close 1 null
    hijo exit 1 null
    hijo close 1 null
    hijo 2 2
    padre 2 2
    fixture 2 2
    ✓ • 3.27s

## Activity

    $ git log -8 --format='%h %an <%ae> %b'; rg -n 'Co-authored-by' AGENTS.md USO-DE-IA.md; Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-limpieza-pedidos/specs/limpieza-pedidos-test/spec.md; Get-Content -Encoding UTF8 vitest.config.ts
    4141821 Ailén Villalba <ailuv0324@gmail.com>
    624ad21 Ailén Villalba <ailuv0324@gmail.com> GREEN: 142 regresiones aisladas, selección real con Node 22, typecheck y diff check. Validación operativa WSL 2 pendiente.
    
    da48820 Ailén Villalba <ailuv0324@gmail.com> RED aislado: 2 fallos de selección operativa y 4 escenarios verdes.
    
    9d0a605 Ailén Villalba <ailuv0324@gmail.com>
    a0a733a Ailén Villalba <ailuv0324@gmail.com> GREEN aislado: 139 pruebas pertinentes, typecheck y diff --check. Se mantiene el perfil operativo exclusivo del CA-1 de catálogo.
    
    37e450c Ailén Villalba <ailuv0324@gmail.com> RED aislado: ErrorResponse con ReadyForQuery E no permite ROLLBACK y el grupo histórico ejecuta prepararBase. Los dos escenarios sin evidencia suficiente pasan inicialmente.
    
    526955a Ailén Villalba <ailuv0324@gmail.com>
    a85884e Ailén Villalba <ailuv0324@gmail.com> # Conflicts:
    #    USO-DE-IA.md
    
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
    ✓ • 345ms

## Activity

    $ @'
        const {fork} = require('node:child_process');
        for (const modo of ['hijo', 'padre']) {
         const p=fork('-e', ["process.once('message',()=>{process.send('fin'); if(process.argv[1]==='hijo')process.disconnect();})", modo], {execArgv:['--import','tsx'],stdio:['ignore','ignore','inherit','ipc']});
         p.on('error',e=>console.log(modo,e));
         for(const e of ['exit','close','disconnect','message']) p.on(e,(...a)=>{console.log(modo,e,...a);if(modo==='padre'&&e==='message')p.disconnect()});
         p.send('inicio');
        }
        '@ | node
        Get-ChildItem node_modules/tsx -Name; Get-ChildItem node_modules/@esbuild -Name
        wsl --list --quiet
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
    padre disconnect
    hijo disconnect
    padre exit 1 null
    padre close 1 null
    hijo exit 1 null
    hijo close 1 null
    dist
    LICENSE
    package.json
    README.md
    win32-x64
    cceso denegado. 
    C�digo de error: Wsl/E_ACCESSDENIED
    Si este error fue inesperado, considere la posibilidad de buscar problemas existentes o presentar un nuevo problema en https://github.com/microsoft/WSL/issues.
    
    ✗ (1) • 556ms

## Activity

    $ @'
        const {fork} = require('node:child_process');
        for (const modo of ['hijo', 'padre', 'ambos']) {
         const p=fork('-e', ["process.once('message',()=>{process.on('message',()=>{});process.send('fin'); if(process.argv[1]!=='padre')process.disconnect();});", modo], {execArgv:[],stdio:['ignore','ignore','inherit','ipc']});
         p.on('error',e=>console.log(modo,e.code));
         for(const e of ['exit','close','disconnect','message']) p.on(e,(...a)=>{console.log(modo,e,...a);if(modo!=='hijo'&&e==='message'&&p.connected)p.disconnect()});
         p.send('inicio');
         setTimeout(()=>{console.log(modo,p._closesGot,p._closesNeeded);if(p.exitCode===null)p.kill()},1500);
        }
        '@ | node
        node -p "require('node:os').userInfo().uid"
        node --import tsx -e "console.log('tsx listo')"
    hijo message fin undefined
    hijo disconnect
    hijo exit 0 null
    hijo close 0 null
    padre message fin undefined
    padre disconnect
    padre exit 0 null
    ambos message fin undefined
    ambos disconnect
    ambos exit 0 null
    hijo 2 2
    padre 1 2
    ambos 1 2
    node:os:306
        throw new ERR_SYSTEM_ERROR(ctx);
        ^
    
    SystemError [ERR_SYSTEM_ERROR]: A system error occurred: uv_os_get_passwd returned ENOMEM (not enough memory)
        at Object.userInfo (node:os:306:11)
        at [eval]:1:20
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
    ✗ (1) • 1.84s

## Activity

    $ node --import tsx -e "console.log(process.version)"; wsl --list --quiet
    v22.23.3
    ✓ • 296ms

## Reasoning

**Checking test environment**

## Activity

    $ @'
        const {fork} = require('node:child_process');
        for (const modo of ['fixture', 'padre', 'hijo']) {
         const script = "process.once('message',()=>{process.on('message',()=>{}); const s=require('node:test').run({files:[],isolation:'none'});s.resume();s.on('end',()=>process.send('listo',()=>{if(process.argv[1]==='hijo')process.disconnect()}));});";
         const f = "process.once('message',()=>{require('./tests/vitest/fixtures/pedidos-runner.ts');process.on('message',()=>{});const log=console.log; console.log=(...a)=>{log(...a);process.send('listo',()=>process.disconnect())};});";
         const p=fork('-e',[modo==='fixture'?f:script,modo],{execArgv:['--import','tsx'],stdio:['ignore','inherit','inherit','ipc']});
         p.on('error',e=>console.log(modo,e.code));
         for(const e of ['exit','close','disconnect','message'])p.on(e,(...a)=>{console.log(modo,e,...a);if(modo==='padre'&&e==='message')p.disconnect()});
         p.send('inicio');
         setTimeout(()=>{console.log(modo,p._closesGot,p._closesNeeded); if(p.connected)p.disconnect(); if(p.exitCode===null)p.kill()},2500);
        }
        '@ | node
    fixture 0 2
    fixture disconnect
    padre 0 2
    padre disconnect
    padre exit null SIGTERM
    hijo 0 2
    hijo disconnect
    fixture exit null SIGTERM
    hijo exit null SIGTERM
    ✓ • 2.64s

## Activity

    $ rg -l 'process.send|process.disconnect' node_modules/tsx/dist; Get-Content -Encoding UTF8 tsconfig.vitest.json; Get-Content -Encoding UTF8 scripts/testing/supervisor-piloto-docker.ts | Select-Object -Skip 245 -First 79; git log -30 --format='%h %b' | Select-String 'Co-authored'
    node_modules/tsx/dist\cli.mjs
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
            if (sesion.perdida.aborted) throw new Error('La reserva se perdió antes de instalar la guarda.');
            await sesion.verificarBloqueo();
            await configurado.efectos.instalarGuarda(participante);
            if (sesion.perdida.aborted) throw new Error('La reserva se perdió durante la instalación de la guarda.');
          },
          async cargarSuite(seleccion) {
            if (sesion.perdida.aborted) throw new Error('La reserva se perdió antes de cargar la suite.');
            await sesion.verificarBloqueo();
            if (seleccion.length !== 1 || seleccion[0] !== rutaSuite) {
              throw new Error('La selección del piloto no está autorizada.');
            }
            try {
              await configurado.efectos.cargarSuite(seleccion);
            } catch (error: unknown) {
              falloSuite = error;
              huboFalloSuite = true;
              throw error;
            }
            if (sesion.perdida.aborted) throw new Error('La reserva se perdió durante la ejecución de la suite.');
          },
        };
        const entrada = { entorno: configurado.entorno, solicitud: contexto.solicitud };
        bootstrap = await arrancarParticipante(entrada, efectos);
      } catch (error: unknown) {
        falloSuite = error;
        huboFalloSuite = true;
        bootstrap = { codigoSalida: 1 };
      }
    
      let cierre: ResultadoCierre = { estado: 'retenida' };
      try {
        const recorrido = puertos.recorrido(contexto);
        if (recorrido.hijo.pid !== proceso.pid || recorrido.hijo.inicio !== proceso.inicio ||
          recorrido.marca.ejecucion !== marca.ejecucion || recorrido.marca.revision !== marca.revision ||
          recorrido.marca.destino.instancia !== marca.destino.instancia || recorrido.marca.destino.base !== marca.destino.base) {
          return { admitida: false, bootstrap, cierre, etapa: 'cierre' };
        }
        const recursos = puertos.drenaje(contexto);
        const senalCierre = AbortSignal.any([recursos.supervisorPerdido, sesion.perdida]);
        const drenaje: PuertosDrenaje = {
          ...recursos,
          supervisorPerdido: senalCierre,
          async inspeccionarCatalogo(marcaInspeccionada) {
            const catalogo = await recursos.inspeccionarCatalogo(marcaInspeccionada);
            if (!huboFalloSuite) return catalogo;
            return { ...catalogo, actividad: 'inesperada' };
          },
          sesion: {
            bloqueoPerdido: AbortSignal.any([recursos.sesion.bloqueoPerdido, sesion.perdida]),
            async liberarBloqueo(cancelacion) {
              if (cancelacion?.aborted || sesion.perdida.aborted) return 'incierto';
              await sesion.liberarBloqueo();
              return 'confirmado';
            },
            async cerrar(cancelacion) {
              if (cancelacion?.aborted || sesion.perdida.aborted) return 'incierto';
              await sesion.cerrar();
              return 'confirmado';
            },
          },
        };
        cierre = await puertos.cierre.drenar(recorrido, plazoCierreMs, drenaje);
        if (huboFalloSuite) {
          cierre = { estado: 'retenida' };
        }
      } catch {
        cierre = { estado: 'retenida' };
      }
    
      if (huboFalloSuite) throw falloSuite;
      if (bootstrap.codigoSalida !== 0) return { admitida: false, bootstrap, cierre, etapa: 'bootstrap' };
      return {
        admitida: cierre.estado === 'liberada', bootstrap, cierre,
        ...(cierre.estado === 'retenida' ? { etapa: 'cierre' as const } : {})
      };
    }
    
    6625a61 Co-authored-by: Codex <codex@openai.com>
    e7cd32a Co-authored-by: Codex <codex@openai.com>
    
    
    ✓ • 348ms

## Assistant

Ya reproduje una pérdida de `close` en Node 22 cuando el padre desconecta el IPC: el hijo emite `exit` y desaparece, pero la promesa actual sigue pendiente. Estoy comprobando qué relación tiene ese camino con el piloto y si el proceso adjunto explica la espera del host tras el timeout.

## Activity

    $ @'
        const {fork}=require('node:child_process');
        const p=fork('-e',["console.error('START');process.on('message',m=>{console.error('MSG',m);process.disconnect()});"],{execArgv:['--import','tsx'],stdio:['ignore','inherit','inherit','ipc']});
        for(const e of ['spawn','disconnect','exit','close','error'])p.on(e,(...a)=>console.log(e,...a));
        p.send('inicio',e=>console.log('send',e));
        setTimeout(()=>{if(p.exitCode===null)p.kill()},7000);
        '@ | node
    spawn
    send null
    START
    MSG inicio
    disconnect
    exit 0 null
    close 0 null
    ✓ • 7.10s

## Reasoning

**Designing IPC closure test**

**Evaluating IPC success criteria**

## Reasoning

**Adding child close fallback**

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    @@ -1,2 +1,4 @@
     import { EventEmitter } from 'node:events';
    +import { fork, spawn } from 'node:child_process';
    +import { once } from 'node:events';
     import { PassThrough } from 'node:stream';
    @@ -5,2 +7,3 @@
     import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';
    +import { capacidadesSeleccionPiloto, seleccionPedidosDocker } from '../../scripts/testing/supervisor-piloto-docker';
     
    @@ -89,2 +92,76 @@
     
    +it('CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC', async () => {
    +  const { fork: forkReal } = await vi.importActual<typeof import('node:child_process')>('node:child_process');
    +  const hijo = forkReal('-e', [`
    +    const assert = require('node:assert/strict');
    +    process.once('message', async ({ tipo }) => {
    +      assert.equal(tipo, 'ejecutar');
    +      process.on('message', () => {});
    +      await require('node:test').test('recorrido aislado', () => assert.ok(process.connected));
    +      // Una petición inválida hace que el controlador retire el canal.
    +      process.send({ id: 1, proposito: null });
    +    });
    +  `], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    +  const salida = once(hijo, 'exit');
    +  dobles.fork.mockReturnValue(hijo);
    +  dobles.proc.mockResolvedValue(`${hijo.pid} (node) S ${'0 '.repeat(18)}9876 0`);
    +  const inventarioPiloto = { ...inventario, proyecto: 'pedidos' };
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
    +  const c = preparar();
    +  const canal = await conectarCanalControlPiloto(c.proceso, undefined, async () => {}, async () => true);
    +  try {
    +    await canal.abrirSonda({
    +      inventario: inventarioPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true,
    +    });
    +    const sesion = await canal.conectarControl(perfil, inventarioPiloto);
    +    const marca = { destino, ejecucion: 'pedidos', revision: 'revision' };
    +    const solicitud = { ejecucion: marca.ejecucion, destino, modo: 'test' as const,
    +      capacidades: capacidadesSeleccionPiloto(seleccionPedidosDocker), seleccion: [seleccionPedidosDocker.archivo] };
    +    const asignado = await canal.participante({ marca, sesion, solicitud });
    +    const resultado = asignado.efectos.cargarSuite(solicitud.seleccion).catch((error: unknown) => error);
    +    expect(await salida).toEqual([0, null]);
    +    const reloj = AbortSignal.timeout(1000);
    +    const observado = await Promise.race([resultado, once(reloj, 'abort').then(() => 'sigue pendiente')]);
    +    expect(observado).toEqual(expect.objectContaining({ message: expect.stringContaining('Falló la selección') }));
    +    const drenaje = canal.drenaje({ marca, sesion, solicitud: { ...solicitud, proceso: asignado.proceso } });
    +    await expect(drenaje.bloquearTrabajo()).resolves.toBe('incierto');
    +    expect(dobles.detenerEsbuild).not.toHaveBeenCalled();
    +  } finally {
    +    if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGKILL');
    +    await canal.cerrarCanal();
    +  }
    +}, 12_000);
    +
    +it('CA-13: el vencimiento del cierre desvincula al host de un adjunto que sigue vivo', async () => {
    +  const proceso = spawn(process.execPath, ['-e', `
    +    const lineas = require('node:readline').createInterface({ input: process.stdin });
    +    lineas.on('line', linea => {
    +      const { id, tipo } = JSON.parse(linea);
    +      const resultado = tipo === 'inicio' ? { listo: true } : { fin: true };
    +      process.stdout.write(JSON.stringify({ id, ok: true, resultado }) + '\\n');
    +    });
    +    setInterval(() => {}, 1000);
    +  `], { stdio: 'pipe' });
    +  const unref = vi.spyOn(proceso, 'unref');
    +  try {
    +    const canal = await conectarCanalControlPiloto(proceso);
    +    await expect(canal.cerrarCanal()).rejects.toThrow(/canal del control/);
    +    expect(unref).toHaveBeenCalledOnce();
    +    expect(proceso.stdout.destroyed && proceso.stderr.destroyed).toBe(true);
    +  } finally {
    +    proceso.kill('SIGKILL');
    +  }
    +}, 15_000);
    +
     it.each([

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    @@ -1,4 +1,3 @@
    -import { EventEmitter } from 'node:events';
    -import { fork, spawn } from 'node:child_process';
    -import { once } from 'node:events';
    +import { spawn } from 'node:child_process';
    +import { EventEmitter, once } from 'node:events';
     import { PassThrough } from 'node:stream';
    @@ -109,3 +108,3 @@
       dobles.sonda.mockResolvedValue({
    -    observarSesion: async () => ({}),
    +    observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
         leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),

## Activity

    $ "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command '$pilotoConfig = Join-Path (Get-Location) '"'vitest.piloto-temporal.mts'if (Test-Path -LiteralPath "'$pilotoConfig) { throw '"'Ya existe la configuración temporal' }try {  Set-Content -LiteralPath "'$pilotoConfig -Encoding UTF8 -Value '"'export default { test: { envFile: false, include: [\"tests/vitest/**/*.vitest.test.ts\"] }, envFile: false }'  node node_modules/vitest/vitest.mjs run --config "'$pilotoConfig tests/vitest/reserva-canal-control-piloto.vitest.test.ts -t '"'observa la salida real|vence.*cierre|vencimiento del cierre'  "'$pilotoExit = $LASTEXITCODE} finally {  Remove-Item -LiteralPath $pilotoConfig}exit $pilotoExit'
    Declined

## User

Conservá la configuración existente de Vitest, incluyendo los setupFiles, mediante mergeConfig y envFile:false. Ejecutá las mismas regresiones RED focalizadas y eliminá la configuración temporal al finalizar.

## Assistant

Voy a volver a correr las dos regresiones RED con `mergeConfig`, los `setupFiles` del proyecto y `envFile: false`. La configuración temporal se elimina al terminar.

## Activity

    $ Get-Content -Encoding UTF8 scripts/vitest-state-setup.ts -TotalCount 110; Get-Content -Encoding UTF8 scripts/vitest-pg-guard.ts -TotalCount 75; git status --short --untracked-files=no; Get-ChildItem -Name 'vitest.piloto*'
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
     M tests/vitest/reserva-canal-control-piloto.vitest.test.ts
    vitest.piloto-red-temporal.mts
    ✓ • 175ms

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) 'vitest.piloto-red-temporal.mts'
        if (Test-Path -LiteralPath $pilotoConfig) { throw 'Ya existe la configuración temporal' }
        try {
          Set-Content -LiteralPath $pilotoConfig -Encoding UTF8 -Value @'
        import { mergeConfig } from 'vitest/config';
        import base from './vitest.config';
        export default mergeConfig(base, { envFile: false });
        '@
          node node_modules/vitest/vitest.mjs run --config $pilotoConfig tests/vitest/reserva-canal-control-piloto.vitest.test.ts -t 'observa la salida real|vencimiento del cierre'
          $pilotoExit = $LASTEXITCODE
        } finally {
          Remove-Item -LiteralPath $pilotoConfig
        }
        exit $pilotoExit
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts (11 tests | 2 failed | 9 skipped) 11239ms
       × CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC 1174ms
       × CA-13: el vencimiento del cierre desvincula al host de un adjunto que sigue vivo 10064ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-19/CA-20, CA-13: observa la salida real aunque el controlador haya desconectado IPC
    AssertionError: expected 'sigue pendiente' to deeply equal ObjectContaining{…}
    
    - Expected:
    ObjectContaining {
      "message": StringContaining "Falló la selección",
    }
    
    + Received:
    "sigue pendiente"
    
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:135:23
        133|     const reloj = AbortSignal.timeout(1000);
        134|     const observado = await Promise.race([resultado, once(reloj, 'abor…
        135|     expect(observado).toEqual(expect.objectContaining({ message: expec…
           |                       ^
        136|     const drenaje = canal.drenaje({ marca, sesion, solicitud: { ...sol…
        137|     await expect(drenaje.bloquearTrabajo()).resolves.toBe('incierto');
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯
    
     FAIL  tests/vitest/reserva-canal-control-piloto.vitest.test.ts > CA-13: el vencimiento del cierre desvincula al host de un adjunto que sigue vivo
    AssertionError: expected "unref" to be called once, but got 0 times
     ❯ tests/vitest/reserva-canal-control-piloto.vitest.test.ts:159:19
        157|     const canal = await conectarCanalControlPiloto(proceso);
        158|     await expect(canal.cerrarCanal()).rejects.toThrow(/canal del contr…
        159|     expect(unref).toHaveBeenCalledOnce();
           |                   ^
        160|     expect(proceso.stdout.destroyed && proceso.stderr.destroyed).toBe(…
        161|   } finally {
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯
    
    
     Test Files  1 failed (1)
          Tests  2 failed | 9 skipped (11)
       Start at  22:33:21
       Duration  12.31s (tests 93%, transform 4%, import 2%)
    
    ✗ (1) • 13.93s

## Activity

    $ git diff --check
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git add -- tests/vitest/reserva-canal-control-piloto.vitest.test.ts
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git commit -m 'test: reproducir el bloqueo del piloto reservado de pedidos (rojo)' -m 'RED en Node 22: el participante sale y el estado sigue pendiente tras desconectar IPC. Al vencer el cierre del adjunto, el host conserva el proceso y los pipes referenciados.' -m 'Co-authored-by: Codex <codex@openai.com>'
    fatal: Unable to create 'D:/Programas/Programas/Programacion VI/trabajo-practico-4/.git/index.lock': Permission denied
    ✗ (128) • 82ms

## Activity

    $ git add -- tests/vitest/reserva-canal-control-piloto.vitest.test.ts
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        git commit -m 'test: reproducir el bloqueo del piloto reservado de pedidos (rojo)' -m 'RED en Node 22: el participante sale y el estado sigue pendiente tras desconectar IPC. Al vencer el cierre del adjunto, el host conserva el proceso y los pipes referenciados.' -m 'Co-authored-by: Codex <codex@openai.com>'
    [feat/correccion-limpieza-pedidos-test-impl 59da0ef] test: reproducir el bloqueo del piloto reservado de pedidos (rojo)
     1 file changed, 77 insertions(+), 1 deletion(-)
    ✓ • 298ms

## Reasoning

**Waiting on gated edits**

## Assistant

Las dos regresiones fallaron por el motivo esperado. El hijo salió con código 0 tras desconectarse el IPC, pero el controlador siguió informando que estaba pendiente. El host rechazó el cierre a los diez segundos y dejó referenciados el adjunto y sus pipes. Estoy registrando el RED antes de modificar la implementación.

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\control-piloto-docker.ts
    @@ -149,3 +149,3 @@
       let hijo: ChildProcess | undefined;
    -  let salidaHijo: Promise<{ codigo: number | null; senal: NodeJS.Signals | null }> | undefined;
    +  let salidaHijo: Promise<{ exitoso: boolean }> | undefined;
       let finHijo: Awaited<typeof salidaHijo>;
    @@ -228,11 +228,26 @@
             hijo = proceso;
    +        const desconexion = new AbortController();
             salidaHijo = new Promise(resolve => {
    -          proceso.on('error', () => { trabajoBloqueado = true; });
    -          proceso.once('close', (codigo, senal) => {
    -            finHijo = { codigo, senal };
    +          let salida: { codigo: number | null; senal: NodeJS.Signals | null } | undefined;
    +          const registrarFin = (codigo: number | null, senal: NodeJS.Signals | null) => {
    +            if (finHijo) return;
    +            finHijo = { exitoso: ejecutando && !trabajoBloqueado && codigo === 0 && senal === null };
                 resolve(finHijo);
    +          };
    +          // No hay pipes de stdio del participante. Si cerramos IPC desde el padre,
    +          // Node puede omitir close aunque ya haya emitido disconnect y exit.
    +          proceso.on('error', () => {
    +            trabajoBloqueado = true;
    +            if (!proceso.pid) registrarFin(null, null);
               });
    +          proceso.once('exit', (codigo, senal) => {
    +            salida = { codigo, senal };
    +            if (desconexion.signal.aborted) registrarFin(codigo, senal);
    +          });
    +          proceso.once('disconnect', () => {
    +            desconexion.abort();
    +            if (salida) registrarFin(salida.codigo, salida.senal);
    +          });
    +          proceso.once('close', registrarFin);
             });
    -        const desconexion = new AbortController();
    -        proceso.once('disconnect', () => desconexion.abort());
             control.perdida.addEventListener('abort', () => {
    @@ -294,4 +309,5 @@
           case 'estado':
    -        return { terminado: !!finHijo, exitoso: ejecutando && finHijo?.codigo === 0 && finHijo.senal === null };
    +        return { terminado: !!finHijo, exitoso: !trabajoBloqueado && finHijo?.exitoso === true };
           case 'drenar': {
    +        const exitoObservado = !trabajoBloqueado && finHijo?.exitoso === true;
             trabajoBloqueado = true;
    @@ -299,5 +315,12 @@
             if (hijo.connected) hijo.disconnect();
    -        const fin = await salidaHijo;
             drenajeConfirmado = false;
    -        if (ejecutando && fin.codigo === 0 && fin.senal === null) {
    +        const reloj = new AbortController();
    +        try {
    +          // El RPC del host vence a los 15 segundos. Un hijo que no sale deja
    +          // el drenaje incierto y permite al controlador atender la salida.
    +          await Promise.race([salidaHijo, esperar(5000, undefined, { signal: reloj.signal, ref: false })]);
    +        } finally {
    +          reloj.abort();
    +        }
    +        if (exitoObservado && !sesion?.perdida.aborted) {
               // tsx puede dejar vivo el servicio esbuild del propio control.

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\entrada-piloto-docker.ts
    @@ -32,2 +32,3 @@
       once(evento: 'close', listener: (codigo: number | null, senal: NodeJS.Signals | null) => void): void;
    +  unref?(): void;
     }, confirmarCierre?: () => Promise<boolean>, comprobarAutoridad?: () => Promise<void>,
    @@ -113,3 +114,3 @@
           })]);
    -      if (!confirmacion || perder.signal.aborted) { perder.abort(); throw fallo(); }
    +      if (!confirmacion || perder.signal.aborted) { abandonarCanal(); throw fallo(); }
         })();
    @@ -118,3 +119,18 @@
     
    -  if ((await pedir('inicio')).listo !== true) { proceso.stdin.destroy(); throw fallo(); }
    +  function abandonarCanal() {
    +    perder.abort();
    +    // El adjunto local puede seguir vivo. Desvincularlo no confirma el cierre
    +    // remoto ni habilita la liberación de la marca.
    +    proceso.stdin.destroy();
    +    proceso.stdout.destroy();
    +    proceso.stderr.destroy();
    +    proceso.unref?.();
    +  }
    +
    +  try {
    +    if ((await pedir('inicio')).listo !== true) throw fallo();
    +  } catch {
    +    abandonarCanal();
    +    throw fallo();
    +  }
       return {

## Activity

    $ rg --files tests/vitest | rg 'reserva-(canal-control|entrada-piloto|preparacion-pedidos|pedidos-node|supervisor-piloto|cierre)'
    tests/vitest\reserva-supervisor-piloto-docker.vitest.test.ts
    tests/vitest\reserva-preparacion-pedidos.vitest.test.ts
    tests/vitest\reserva-pedidos-node.vitest.test.ts
    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts
    tests/vitest\reserva-cierre.vitest.test.ts
    tests/vitest\reserva-canal-control-piloto.vitest.test.ts
    ✓ • 78ms

## Activity

    $ git diff --check HEAD~1; git status --short --untracked-files=no
     M scripts/testing/control-piloto-docker.ts
     M scripts/testing/entrada-piloto-docker.ts
    ✓ • 118ms

## Activity

    $ npm run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 13.22s

## Activity

    $ $pilotoConfig = Join-Path (Get-Location) 'vitest.piloto-green-temporal.mts'
        if (Test-Path -LiteralPath $pilotoConfig) { throw 'Ya existe la configuración temporal' }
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
    
    ✓ • 14.84s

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
    ✓ • 347ms

## Assistant

Reproduje los dos fallos en Node 22. Cuando el controlador desconecta el IPC, el participante puede emitir `exit` sin emitir `close`. El controlador esperaba solo `close` y seguía informando `terminado: false` después de que el hijo había salido. Por separado, el host rechazaba el cierre al vencer el plazo, pero el adjunto local y sus pipes mantenían vivo el proceso.

El controlador ahora acepta `close` o la combinación de `exit` y `disconnect` como evidencia de terminación. Si el controlador interrumpió el trabajo, incluso una salida con código 0 se registra como fallida. El drenaje tiene un plazo propio y, si vence el cierre del canal, el host se desvincula del adjunto local. La marca se conserva mientras el cierre supervisado siga incierto. Se preservaron el piloto de catálogo, las selecciones autorizadas y los casos REST con sus aserciones.

| Etapa | Commit | Resultado |
|---|---|---|
| RED | `59da0ef` | Las dos regresiones focalizadas fallaron por los motivos observados. |
| GREEN | `3767912` | Pasaron las 66 pruebas pertinentes, `npm run typecheck` y `git diff --check`. |

La configuración temporal de Vitest se eliminó. La regresión provocó la desconexión con una petición IPC inválida. El disparador original en WSL2 sigue sin confirmarse y la acreditación real de CA-19 y CA-20 queda pendiente.

Para la validación autorizada, desde la raíz del repositorio en WSL2:

```bash
node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad-pedidos.json" "$HOME/.local/state/origen/piloto-reservas" --pedidos-ca19-ca20
```
