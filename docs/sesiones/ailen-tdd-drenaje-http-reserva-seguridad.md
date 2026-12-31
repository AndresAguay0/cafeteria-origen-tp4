# Codex conversation

## User

Continuar la implementación de adopcion-reserva-seguridad sobre la rama feat/infra-reserva-compartida-impl, conforme a la especificación aprobada e integrada mediante PR #203.

Las tareas 2.1 y 2.2 están completadas. El GREEN de admisión reservada está registrado en el commit 41ffd01. La admisión fue validada exclusivamente mediante puertos simulados y el despacho operativo de seguridad permanece cerrado.

Iniciar la tarea 3.1, limitando este ciclo RED a CA-19, CA-20 y las comprobaciones correspondientes de CA-25.

**1. Revisión previa**

Leer la especificación, el diseño, las tareas y los mecanismos existentes de:

- Proveedor de conexiones reservadas.
- Fixture conUsuarioExclusivo y UUID externo.
- Almacén real de sesiones y retirada de sesiones propias.
- Bootstrap de admisión reservada.
- Participante de pedidos y escucha HTTP privada.
- Supervisor, vigencia y retención.

Reutilizar las garantías existentes. No duplicar mecanismos ya implementados ni repetir innecesariamente sus pruebas.

**2. RED de CA-19: identidad del almacén de sesiones**

Comprobar mediante mecanismos existentes y puertos simulados:

- Identidad efectiva entre el almacén utilizado por el participante HTTP y el utilizado por la fixture para retirar sesiones propias.
- Rechazo de un almacén discordante antes de realizar operaciones dependientes.
- Login con respuesta perdida, conservando la posibilidad de identificar y retirar las sesiones propias.
- Retirada de sesiones propias antes de eliminar el usuario.
- Preservación de sesiones ajenas.

Conservar la firma de conUsuarioExclusivo y el UUID externo.

Distinguir las garantías ya implementadas de los incumplimientos nuevos. No fabricar fallos sobre mecanismos que ya funcionan.

**3. RED de CA-20: drenaje HTTP por caso**

Comprobar mediante puertos simulados:

- Una petición cuyo cliente termina o pierde la respuesta mientras el trabajo del servidor continúa.
- Cierre de admisión de nuevas peticiones antes de iniciar la limpieza dependiente.
- Espera del trabajo HTTP y del trabajo asociado realmente pendiente.
- Precedencia del drenaje sobre cualquier baja dependiente, incluida la retirada de sesiones y del usuario exclusivo.
- Imposibilidad de considerar el cierre del socket, la finalización del cliente o el cierre forzado como evidencia suficiente de drenaje.
- Si el drenaje no puede acreditarse, impedir la limpieza dependiente y conservar la condición de retención correspondiente.

Utilizar promesas controladas y trazas de orden. Evitar esperas temporales arbitrarias.

**4. Evidencia RED**

Escribir únicamente las pruebas necesarias para demostrar los incumplimientos contractuales nuevos.

Los fallos deben producirse por ausencia de las garantías correspondientes, no por errores de compilación, fixtures incompletos o bloqueos de admisión anteriores.

Si hacen falta declaraciones mínimas para obtener un RED compilable, mantenerlas sin implementar el comportamiento GREEN.

Conservar intactas las pruebas RED/GREEN anteriores.

**5. Validación aislada**

Ejecutar únicamente las nuevas pruebas focalizadas y las regresiones directamente afectadas.

Mantener NODE_ENV=test, entorno saneado sin DB_*, envFile: false, guarda PostgreSQL anterior al setup de estado y centinelas de efectos externos.

Ejecutar ambos proyectos TypeScript y git diff --check.

Informar:

- Archivos modificados.
- Garantías existentes reutilizadas.
- Incumplimientos nuevos detectados.
- Pruebas aprobadas, fallidas y omitidas.
- Causa contractual de cada RED.
- Trazas de efectos y códigos de salida.
- Limitaciones pendientes.
- Propuesta mínima para el GREEN posterior.

**Restricciones**

No implementar todavía el GREEN ni ampliar el alcance a CA-21 a CA-24 o CA-26, salvo las condiciones de retención estrictamente necesarias para comprobar CA-20.

No modificar consumidores de C, producción, SDL, dependencias, frontend, Playwright ni runners generales.

No recuperar el stash ni marcar tareas OpenSpec.

No imprimir credenciales.

No ejecutar Docker, PostgreSQL real, aplicación real, sockets reales, procesos operativos ni baterías generales.

Retirar configuraciones temporales. No realizar commits, push ni PR.

Detenerse después de informar los resultados RED para permitir la revisión humana.

## Assistant

Voy a usar la skill `openspec-apply-change` para revisar la especificación aprobada y preparar el RED focalizado de la tarea 3.1 con puertos simulados.

## Activity

    $ Get-Content decisiones.md; Get-Content .agents/skills/openspec-apply-change/SKILL.md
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
    ✓ • 118ms

## Activity

    $ git status --short --branch; git log -5 --oneline; rg --files openspec/changes/adopcion-reserva-seguridad; rg --files | rg 'vitest|tsconfig|reserva|exclusivo'
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 21]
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
    1fbd08a docs: registrar TDD de admision reservada de seguridad
    41ffd01 test: GREEN de admision reservada de seguridad
    d662406 test: RED de escucha privada y resultados individuales de seguridad
    f07d4eb test: GREEN parcial de acreditacion estructurada de seguridad
    b4fcf85 test: RED contra acreditacion exclusivamente booleana de seguridad
    openspec/changes/adopcion-reserva-seguridad\tasks.md
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md
    openspec/changes/adopcion-reserva-seguridad\proposal.md
    openspec/changes/adopcion-reserva-seguridad\design.md
    vitest.config.ts
    tsconfig.vitest.json
    tsconfig.json
    tests\vitest\usuario-exclusivo.vitest.test.ts
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts
    tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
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
    tests\vitest\helpers\doubles.ts
    tests\vitest\graphql-codegen.vitest.test.ts
    tests\vitest\frontend-sesion.dom.vitest.test.ts
    tests\vitest\frontend-sesion-roles.dom.vitest.test.ts
    tests\vitest\frontend-sesion-reporte-variedad.dom.vitest.test.ts
    tests\vitest\frontend-sesion-regresiones.dom.vitest.test.ts
    tests\vitest\frontend-sesion-inicio.dom.vitest.test.ts
    tests\vitest\frontend-sesion-concurrencia.dom.vitest.test.ts
    tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts
    tests\vitest\frontend-sesion-borrador-reverificacion.dom.vitest.test.ts
    tests\vitest\frontend-sesion-borrador-reintento.dom.vitest.test.ts
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts
    tests\vitest\frontend-resenas-consulta.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-recuperacion.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-presentacion.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-interacciones.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-consulta.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-validacion.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones-adicionales.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-persistencia.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts
    tests\vitest\frontend-barra-inicializacion.dom.vitest.test.ts
    tests\vitest\frontend-barra-consulta.dom.vitest.test.ts
    tests\vitest\frontend-admin-usuarios.dom.vitest.test.ts
    tests\vitest\frontend-admin-resenas.dom.vitest.test.ts
    tests\vitest\frontend-admin-reportes.dom.vitest.test.ts
    tests\vitest\frontend-admin-recuperacion.dom.vitest.test.ts
    tests\vitest\frontend-admin-productos.dom.vitest.test.ts
    tests\vitest\frontend-admin-pedidos.dom.vitest.test.ts
    tests\vitest\frontend-admin-imagenes.dom.vitest.test.ts
    tests\vitest\frontend-admin-herramientas.dom.vitest.test.ts
    tests\vitest\frontend-admin-cuenta.dom.vitest.test.ts
    tests\vitest\frontend-admin-concurrencia.dom.vitest.test.ts
    tests\vitest\frontend-admin-acceso.dom.vitest.test.ts
    tests\vitest\fixtures\reserva-bootstrap\suite.ts
    tests\vitest\fixtures\reserva-bootstrap\efectos.ts
    tests\vitest\fixtures\reserva-bootstrap\app.ts
    tests\vitest\fixtures\pedidos-runner.ts
    tests\vitest\fixtures\codegen\valid.fixture
    tests\vitest\fixtures\codegen\invalid.fixture
    tests\vitest\fixtures\base-testing-npm.mjs
    tests\vitest\fixtures\approved-node-selections.json
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts
    tests\vitest\dataloader-pedidos.vitest.test.ts
    tests\vitest\dataloader-pedidos-invalidacion.vitest.test.ts
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
    tests\vitest\cliente-graphql.vitest.test.ts
    tests\vitest\cliente-graphql-imagenes.vitest.test.ts
    tests\vitest\cliente-graphql-errores.vitest.test.ts
    tests\vitest\cliente-graphql-comunicacion.vitest.test.ts
    tests\vitest\cliente-graphql-admin.vitest.test.ts
    tests\vitest\catalogo-variedades.vitest.test.ts
    tests\vitest\ca-9-typed-mocks.vitest.test.ts
    tests\vitest\ca-6-8-runner-aggregation.vitest.test.ts
    tests\vitest\ca-5-single-run.vitest.test.ts
    tests\vitest\ca-4-dom-environment.dom.vitest.test.ts
    tests\vitest\ca-3-node-environment.vitest.test.ts
    tests\vitest\ca-2-node-runner.vitest.test.ts
    tests\vitest\ca-10-state-restoration.vitest.test.ts
    tests\vitest\ca-1-discovery.vitest.test.ts
    tests\vitest\base-testing-reset-seed.vitest.test.ts
    tests\vitest\base-testing-privileges.vitest.test.ts
    tests\vitest\base-testing-limpieza.vitest.test.ts
    tests\vitest\base-testing-isolation.vitest.test.ts
    tests\vitest\base-testing-entornos.vitest.test.ts
    tests\vitest\base-testing-empaquetado.vitest.test.ts
    tests\vitest\base-testing-compose.vitest.test.ts
    tests\vitest\adopcion-reserva-seguridad.vitest.test.ts
    tests\vitest\adopcion-reserva-seguridad-inventario.vitest.test.ts
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests\usuario-exclusivo.ts
    tests\adopcion-reserva-pedidos.ts
    docs\sesiones\ailen-tdd-usuarios-exclusivos-reservados.md
    docs\sesiones\ailen-tdd-sesiones-propias-reservadas.md
    docs\sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md
    docs\sesiones\ailen-tdd-admision-reserva-seguridad.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md
    docs\sesiones\ailen-spec-adopcion-reserva-seguridad.md
    src\testing\reserva-exclusiva.ts
    src\testing\proveedor-conexiones-reservadas.ts
    src\testing\operaciones-reserva.ts
    docker-compose.reserva-piloto.yml
    scripts\vitest-state-setup.ts
    scripts\vitest-pg-guard.ts
    scripts\testing\transporte-postgres-reservado.ts
    scripts\testing\reserva-exclusiva.ts
    scripts\testing\cierre-reserva.ts
    scripts\testing\bootstrap-reserva.ts
    scripts\e2e\reserva.ts
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    openspec\changes\adopcion-reserva-seguridad\tasks.md
    openspec\changes\adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\adopcion-reserva-seguridad\proposal.md
    openspec\changes\adopcion-reserva-seguridad\design.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    ✓ • 258ms

## Activity

    $ rg -n 'CA-19|CA-20|CA-25|drenaje|sesiones' openspec/changes/adopcion-reserva-seguridad
    openspec/changes/adopcion-reserva-seguridad\tasks.md:10:- [x] 2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:11:- [x] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:15:- [ ] 3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:16:- [ ] 3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:20:- [ ] 4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:26:- [ ] 5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.
    openspec/changes/adopcion-reserva-seguridad\tasks.md:30:- [ ] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:27:- **THEN** registra una ejecución individual de CA-24, CA-25, CA-27 y CA-28, y de cada uno de los subtests MOZO, BARISTA y ADMIN de CA-26 y CA-29, con sus respectivos casos padre y sin superponer roles
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:40:La infraestructura SHALL conservar la firma y el UUID externo de `conUsuarioExclusivo`. MUST acreditar la identidad del almacén usado por HTTP y por la fixture y el fin del trabajo HTTP asociado antes de habilitar la retirada de sesiones propias o la baja del usuario.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:42:#### Scenario: CA-19 Propiedad de sesión con respuesta de login perdida
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:44:- **GIVEN** un usuario exclusivo identificado con UUID externo, sesiones ajenas y una petición real de login cuyo procesamiento creó una sesión propia aunque su respuesta no llegó al agente
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:47:- **AND** se conservan las sesiones ajenas, el contrato de dos argumentos y el argumento opcional `{ uuid }`.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:49:#### Scenario: CA-20 Drenaje HTTP antes de cualquier baja dependiente
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:53:- **THEN** la infraestructura cierra la admisión HTTP del caso y espera evidencia de fin del trabajo del servidor antes de permitir la limpieza dependiente, la retirada de sesiones y la baja del usuario
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:54:- **AND** si el fin no puede confirmarse, no inicia las bajas afectadas, informa el fallo de drenaje junto al fallo original si existe, y conserva la barrera.
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:94:#### Scenario: CA-25 TDD aislado de los mecanismos de adopción
    openspec/changes/adopcion-reserva-seguridad\specs\reserva-exclusiva-testing\spec.md:96:- **GIVEN** mecanismos reales de admisión, selección, drenaje y cierre bajo prueba con puertos simulados, opciones de rechazo y centinelas de efectos externos
    openspec/changes/adopcion-reserva-seguridad\design.md:12:| `adopcion-reserva-limpieza-pedidos` | Precedente de selección cerrada, inventario de eventos de Node, preparación propia, escucha privada y cierre. Su permiso CA-19/20 y su preparación del catálogo son específicos de pedidos. |
    openspec/changes/adopcion-reserva-seguridad\design.md:18:La rama `feat/infra-reserva-compartida-impl` se inspeccionó por referencia Git. Allí `obtenerAccesoFixtureUsuario` vincula la fixture con el pool reservado fijado por `src/db.ts` y acota las consultas a preparación y limpieza. La fixture revisa el mapa real `sesiones` por coincidencia conjunta de id y username, detecta discordancias y retira las entradas propias antes de eliminar la fila. Con reserva, el alta incierta sigue la política del proveedor y de retención. La recuperación histórica por hash tiene su propio flujo. Esa rama sigue pendiente de integración y su fixture no confirma el fin del trabajo HTTP.
    openspec/changes/adopcion-reserva-seguridad\design.md:22:E entrega una entrada reservada, el límite HTTP, la coordinación con la fixture, las señales de pérdida y cierre, los puertos de acceso e instrucciones de acreditación. C registra los casos y subcasos, usa las interfaces, implementa sus auxiliares y agentes, y prepara, comprueba y limpia los recursos específicos. El protocolo de limpieza de C debe dejar tiempo al drenaje y aportar evidencia de propiedad. El cambio queda en el perímetro de testing.
    openspec/changes/adopcion-reserva-seguridad\design.md:43:| CA-25 | Un caso de privacidad de cliente con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
    openspec/changes/adopcion-reserva-seguridad\design.md:68:`seguridad.test.ts` importa db y helpers a nivel de módulo. Su `before` raíz llama a `limpiarDatosDePrueba`. Los grupos de CSRF, validación, autenticación y conexión tienen `before` con `prepararBase` y `after` con limpieza global. `helpers.ts` importa app, db e `inicializarBase`, registra el `after` que termina el pool y contiene altas con actualización en conflicto y bajas colectivas. `seguridad-sesion-cookies.test.ts` importa app, sesiones y helpers estáticamente, y comparte un `before` con usuario fijo y un `after` que lo borra y cierra sesiones por id. En estas dos suites, aislar registro y dependencias de los recorridos de C y dejar fuera los hooks históricos del recorrido reservado. Importar app puede alcanzar db aun si las solicitudes previstas no consultan SQL. Para dobles revisar también `tests/vitest/helpers/doubles.ts`, cuyos loaders llegan a servicios que importan db. La viabilidad aislada de una comprobación no habilita una modalidad operativa adicional.
    openspec/changes/adopcion-reserva-seguridad\design.md:72:### Sesiones, drenaje y cierre
    openspec/changes/adopcion-reserva-seguridad\design.md:76:La aplicación real y la fixture comparten proceso y la misma instancia de `src/middleware/sesion.ts`. REST y el contexto GraphQL leen ese módulo. El participante debe poder acreditar la identidad del mapa y observar que una sesión creada por el servidor se retira desde ese mismo mapa, incluso si se pierde la respuesta de login. La coincidencia por id y username permite retirar esas sesiones sin depender de la recepción de la cookie. Identidades discordantes impiden bajas inseguras. Conservar entradas ajenas y revalidar el proveedor y la propiedad antes de la baja parametrizada y de la comprobación posterior de ausencia.
    openspec/changes/adopcion-reserva-seguridad\design.md:80:Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.
    openspec/changes/adopcion-reserva-seguridad\design.md:88:Tras integrar esa revisión, E acredita sus interfaces mediante un recorrido controlado, específico y autorizado que pueda ejecutarse sin que estén implementados los casos de C. Usar un perfil existente acreditado, un destino privado autorizado, custodia vigente y una selección exacta aprobada para ese recorrido. Verificar continuidad de reserva, proveedor y almacén de sesiones, transporte, drenaje, limpieza propia y cierre positivo. Registrar revisión, alcance, resultado y evidencia saneada. Esta acreditación precede al trabajo dependiente de C y tiene alcance limitado a las interfaces evaluadas.
    openspec/changes/adopcion-reserva-seguridad\design.md:94:- Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan pendientes la revisión e integración conjunta de la infraestructura completa de E y la acreditación de sus interfaces. Las excepciones de verde inicial de los changes de C requieren aprobación grupal específica.
    openspec/changes/adopcion-reserva-seguridad\proposal.md:10:- Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
    ✓ • 236ms

## Activity

    $ Get-Content openspec/changes/adopcion-reserva-seguridad/{tasks,proposal}.md
    En l�nea: 2 Car�cter: 63
    + ... t-Content openspec/changes/adopcion-reserva-seguridad/{tasks,proposal ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument

    ✗ (1) • 276ms

## Activity

    $ rg --files scripts src/testing tests | rg 'seguridad|participante|supervisor|vigencia|retencion|sesiones-propias'
    tests\catalogo-seguridad.test.ts
    scripts\testing\admision-seguridad.ts
    scripts\testing\participante-pedidos.ts
    scripts\testing\supervisor-piloto-docker.ts
    tests\seguridad-probar-conexion.test.ts
    tests\seguridad-login.test.ts
    tests\seguridad-login-tiempo.test.ts
    tests\seguridad-limites-consulta.test.ts
    tests\seguridad-imagenes-ruta.test.ts
    tests\seguridad-graphql.test.ts
    tests\seguridad-fuerza-bruta.test.ts
    tests\seguridad-csrf-token-graphql.test.ts
    tests\seguridad-csrf-admin-productos.test.ts
    tests\seguridad-administracion-usuarios.test.ts
    tests\seguridad-administracion-productos.test.ts
    tests\seguridad-administracion-graphql.test.ts
    tests\seguridad-sesion-limite.test.ts
    tests\seguridad-sesion-graphql.test.ts
    tests\seguridad-sesion-cookies.test.ts
    tests\seguridad-resenas-rest.test.ts
    tests\seguridad-resenas-graphql.test.ts
    tests\seguridad-reportes-rest.test.ts
    tests\seguridad-reportes-graphql.test.ts
    tests\seguridad.test.ts
    tests\entorno-seguridad.ts
    tests\vitest\reserva-supervisor-piloto-docker.vitest.test.ts
    tests\vitest\adopcion-reserva-seguridad.vitest.test.ts
    tests\vitest\adopcion-reserva-seguridad-inventario.vitest.test.ts
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts
    ✓ • 368ms

## Activity

    $ Test-Path openspec -PathType Container; Get-Command openspec -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source; Get-Content .agents/skills/openspec-apply-change/SKILL.md -TotalCount 35; Get-Content decisiones.md -Encoding UTF8 -Tail 14
    True
    C:\nvm4w\nodejs\openspec.ps1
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
    | 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override específico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptación queda condicionada a la compatibilidad funcional y la auditoría posterior. | La instalación inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
    | 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos días incluidos. Los pedidos cancelados suman. Los importes se redondean al entero más cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. Así los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el más vendido podía cambiar entre consultas iguales. |
    | 54 | Contraseñas y edición de usuarios | Rigen para `cambiarMiContrasena` y `actualizarUsuario` y, mientras exista el REST, para `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id`, porque van en el service. Una contraseña nueva tiene de 8 a 72 bytes en UTF-8, al menos una letra y un dígito, y no puede ser igual al usuario, sin distinguir mayúsculas, ni a la contraseña actual, que se compara con el hash guardado. Si no cumple: `BAD_USER_INPUT` con el mensaje fijo de la dec. 30. Cambiar la propia contraseña cierra todas las sesiones del usuario, incluida la actual: la respuesta llega igual y la siguiente petición ya no tiene sesión. `actualizarUsuario` cierra las sesiones del usuario afectado si cambia `usuario`, `nombre` o la contraseña, y se permite sobre el propio ADMIN con la misma regla. `input` vacío, `usuario` vacío o `null` y `usuario` repetido: `BAD_USER_INPUT`. Un `nombre` vacío o `null` se guarda como `null`. `cambiarMiContrasena` no pide la contraseña actual. | bcrypt usa solo los primeros 72 bytes: contar caracteres dejaría pasar contraseñas que se recortan sin aviso. La sesión guarda una copia del usuario y del nombre, igual que del rol (dec. 44), y una contraseña cambiada tiene que dejar afuera a quien conocía la anterior. Pedir la contraseña actual exige cambiar el esquema y queda pendiente de una spec aprobada. |
    | 55 | Datos de producto | Rigen para `crearProducto` y `actualizarProducto` y, mientras exista el REST, para `POST` y `PUT /api/admin/productos`, porque van en el service. El `nombre` se recorta con los espacios de los extremos antes de validar y se guarda recortado. No puede quedar vacío ni ser igual al de otro producto sin distinguir mayúsculas (`lower(nombre) = lower($1)`, sin contar el propio producto al actualizar). `precioBase` es un entero de 1 a 99.999.999 y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` es un entero de 0 a 2.147.483.647 o `null`. `variedad` es `Brasil`, `Colombia`, `Etiopía` o `null`. En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`. Un nombre repetido responde 409 en el REST y `BAD_USER_INPUT` por GraphQL. Cualquier otro rechazo responde 400 en el REST y `BAD_USER_INPUT` por GraphQL. Ningún rechazo cambia datos. La baja sigue siendo lógica (`activo = false`). | Las columnas de precio son `NUMERIC(10, 2)` y `gramos` es `INTEGER`, y el esquema los expone como `Int`. Un decimal, un valor fuera de rango, o un tipo o una variedad desconocidos terminaría en `INTERNAL_SERVER_ERROR`. La pastelería usa `precioPorGramo` 0. Recortar y comparar sin distinguir mayúsculas evita nombres que solo difieren en espacios o mayúsculas. El 409 conserva la respuesta que el REST ya daba para un nombre repetido. |
    | 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |

    ## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)

    - La consigna menciona el stock del panel, pero el TP4 no tiene esa columna. Se decidió no agregarla.
    - `probarConexion` devuelve `ResultadoPing` en lugar de `Boolean!`, para que el panel siga mostrando la salida del comando.
    - El panel de administración conserva sus funciones. Las operaciones que no están en la consigna exigen rol ADMIN.
    - `reportes` no tenía control de rol en el TP4. Ahora lo tiene: es una corrección nueva.
    - Las colecciones tienen `limit` con máximo 100 (falla 28).
    - Los estados de pedido se traducen entre la base (en minúsculas y español) y el enum de GraphQL.
    ✓ • 462ms

## Assistant

El cambio activo es `adopcion-reserva-seguridad`. Confirmé que `41ffd01` está en la rama solicitada. Estoy revisando dónde enlazar las pruebas con la fixture y el cierre HTTP existentes.

## Activity

    $ Get-Content -Encoding UTF8 -Path docs/sesiones/ailen-tdd-admision-reserva-seguridad.md; rg -n '^export|dren|retenci|vigencia|escuch' scripts/testing/{bootstrap-reserva,admision-seguridad,supervisor-piloto-docker,cierre-reserva}.ts
    En l�nea: 2 Car�cter: 168
    + ... |retenci|vigencia|escuch' scripts/testing/{bootstrap-reserva,admision ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument

    ✗ (1) • 289ms

## Activity

    $ Get-Content -Encoding UTF8 -Path tests/usuario-exclusivo.ts,src/middleware/sesion.ts,scripts/testing/participante-pedidos.ts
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
    ✓ • 433ms

## Activity

    $ Get-Content -Encoding UTF8 -Path openspec/changes/adopcion-reserva-seguridad/proposal.md,openspec/changes/adopcion-reserva-seguridad/design.md,openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md,openspec/changes/adopcion-reserva-seguridad/tasks.md
    # Adopción de la reserva para pruebas de seguridad

    ## Por qué

    Los consumidores de C necesitan ejecutar casos HTTP de seguridad con recursos propios y cierre verificable. La entrada reservada actual admite catálogo y pedidos, mientras que las suites históricas de seguridad cargan hooks y dependencias adicionales.

    ## Qué cambia

    - Incorporar admisiones explícitas e independientes para falla 30, CSRF TP4 y CSRF de cookies. Acreditar el participante y su selección antes de cargar el grafo de la suite.
    - Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
    - Definir la verificación aislada y la acreditación operativa de las interfaces de E mediante un recorrido controlado, específico y autorizado que pueda ejecutarse antes de que C implemente sus casos. La entrega incluye el contrato de preparación, persistencia, limpieza y evidencia. Los consumidores reales se validan después, por selección.

    ## Capacidades

    ### Capacidades nuevas

    Ninguna.

    ### Capacidades modificadas

    - `reserva-exclusiva-testing` incorpora la admisión, el ciclo de vida y la verificación de las selecciones de seguridad. El contrato previo está en el change homónimo. Los contratos de los consumidores y de la fixture se referencian desde el diseño.

    ## Impacto

    E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. Una vez aprobada e integrada esta especificación, E puede desarrollar las adaptaciones sobre `feat/infra-reserva-compartida-impl` y presentar la infraestructura completa para C a revisión e integración conjunta. La revisión de todos sus mecanismos y la integración preceden a la acreditación operativa.

    El alcance se limita a infraestructura de testing y su documentación. Quedan fuera producción, SDL, dependencias, frontend, retiro del GET CSRF, Playwright, adaptación de los casos de C y habilitación de runners generales. Catálogo, pedidos, migración funcional, falla 30 y los recorridos CSRF conservan autorizaciones independientes.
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

    El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket ni la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

    Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.

    ### TDD aislado y acreditación posterior

    Ejercitar los mecanismos reales con puertos simulados de canal, instalación y carga, conexiones, HTTP, recursos y cierre. Registrar una traza trazable por CA. Inyectar aceptación, rechazo, pérdidas entre pasos, respuestas perdidas con handler todavía activo, duplicados y cierres incompletos. Usar fixtures sin credenciales y detectores de `Pool`, `Client`, red y lanzamiento de procesos, sin usar la app ni las suites reales para el RED/GREEN de E. Mantener `NODE_ENV=test`, ausencia de `DB_*`, guard de pg antes del setup de estado y restauración. Clasificar por separado los criterios de conservación ya verdes y los fallos auténticos de mecanismos nuevos.

    Una vez aprobada e integrada la especificación, las adaptaciones de E pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Presentar la infraestructura completa requerida por C a revisión e integración conjunta. Revisar todos los mecanismos de la rama compartida y de la adopción, incluida su evidencia aislada, antes de la acreditación operativa.

    Tras integrar esa revisión, E acredita sus interfaces mediante un recorrido controlado, específico y autorizado que pueda ejecutarse sin que estén implementados los casos de C. Usar un perfil existente acreditado, un destino privado autorizado, custodia vigente y una selección exacta aprobada para ese recorrido. Verificar continuidad de reserva, proveedor y almacén de sesiones, transporte, drenaje, limpieza propia y cierre positivo. Registrar revisión, alcance, resultado y evidencia saneada. Esta acreditación precede al trabajo dependiente de C y tiene alcance limitado a las interfaces evaluadas.

    La validación posterior de los consumidores reales exige su propia selección exacta y revisada, guardas y hooks compatibles, ventana coordinada, custodia vigente y conformidad del equipo. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. El recorrido de E y las validaciones de C usan las modalidades existentes dentro de sus respectivas autorizaciones. Los runners generales tienen su propio acuerdo de integración.

    ## Decisiones pendientes y dependencias operativas

    - Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan pendientes la revisión e integración conjunta de la infraestructura completa de E y la acreditación de sus interfaces. Las excepciones de verde inicial de los changes de C requieren aprobación grupal específica.
    - `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
    - Los inventarios exactos de Node y las ventanas se cierran con C sobre la revisión integrada. La selección afectada queda denegada mientras falte evidencia de registro exclusivo, hooks seguros o recursos compatibles. Confirmar que CA-72 dispone del producto activo exigido con una provisión individual autorizada o una fila existente cuya preservación sea verificable. Si la ruta REST deja de estar disponible, el recorrido queda bloqueado hasta la coordinación que exige la adaptación. No se adopta un sustituto automáticamente.

    ## Riesgos y mitigaciones

    - La coincidencia parcial por número admite casos homónimos. Usar la identidad completa de la selección y comprobar su inventario.
    - Una respuesta perdida o un socket cerrado puede ocultar actividad pendiente. Mantener cerradas la admisión y las bajas hasta recibir evidencia del servidor.
    - El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso asignado por el supervisor y con el grafo revisado.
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
    - **WHEN** E acredita sus interfaces mediante un recorrido controlado, específico y autorizado en una modalidad existente, o se realiza la validación posterior de una selección de consumidores reales de C
    - **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    - **AND** la acreditación de E puede completarse antes de que C implemente sus casos, habilita la entrega de las interfaces y tiene alcance limitado a los mecanismos evaluados
    - **AND** la validación posterior de consumidores requiere su propia autorización y evidencia por selección
    - **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.
    # Tareas

    ## 1. Aprobación SDD

    - [x] 1.1 Obtener aprobación e integración de la especificación y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar aprobación e integración antes del TDD.
    - [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.

    ## 2. TDD aislado de admisión y selección

    - [x] 2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.
    - [x] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.

    ## 3. TDD aislado de peticiones, fixtures y cierre

    - [ ] 3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.
    - [ ] 3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.

    ## 4. Revisión e integración

    - [ ] 4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    - [ ] 4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.

    ## 5. Acreditación operativa de infraestructura

    - [ ] 5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.
    - [ ] 5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.

    ## 6. Entrega de interfaces a C y validación por selección

    - [ ] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
    - [ ] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar sus precondiciones de GraphQL, REST, archivos y procesos y los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
    - [ ] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.
    ✓ • 382ms

## Activity

    $ openspec status --change adopcion-reserva-seguridad --json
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
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"adopcion-reserva-seguridad\" --json to inspect implementation progress."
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
    ✓ • 822ms

## Activity

    $ openspec instructions apply --change adopcion-reserva-seguridad --json
    {
      "changeName": "adopcion-reserva-seguridad",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "schemaName": "spec-driven",
      "contextFiles": {
        "proposal": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md"
        ],
        "specs": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\reserva-exclusiva-testing\\spec.md"
        ],
        "design": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md"
        ],
        "tasks": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md"
        ]
      },
      "progress": {
        "total": 13,
        "complete": 3,
        "remaining": 10
      },
      "tasks": [
        {
          "id": "1",
          "description": "1.1 Obtener aprobación e integración de la especificación y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar aprobación e integración antes del TDD.",
          "done": true,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 5
        },
        {
          "id": "2",
          "description": "1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 6
        },
        {
          "id": "3",
          "description": "2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.",
          "done": true,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 10
        },
        {
          "id": "4",
          "description": "2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.",
          "done": true,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 11
        },
        {
          "id": "5",
          "description": "3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 15
        },
        {
          "id": "6",
          "description": "3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 16
        },
        {
          "id": "7",
          "description": "4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 20
        },
        {
          "id": "8",
          "description": "4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 21
        },
        {
          "id": "9",
          "description": "5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 25
        },
        {
          "id": "10",
          "description": "5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 26
        },
        {
          "id": "11",
          "description": "6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 30
        },
        {
          "id": "12",
          "description": "6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar sus precondiciones de GraphQL, REST, archivos y procesos y los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 31
        },
        {
          "id": "13",
          "description": "6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 32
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
    ✓ • 870ms

## Activity

    $ rg -n 'retener|vigencia|dren|escuch|^export' scripts/testing/bootstrap-reserva.ts scripts/testing/admision-seguridad.ts scripts/testing/supervisor-piloto-docker.ts scripts/testing/cierre-reserva.ts src/testing/proveedor-conexiones-reservadas.ts
    src/testing/proveedor-conexiones-reservadas.ts:11:export interface ClienteProveedorReservado {
    src/testing/proveedor-conexiones-reservadas.ts:32:export interface InstalacionProveedorReservado {
    src/testing/proveedor-conexiones-reservadas.ts:44:type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
    src/testing/proveedor-conexiones-reservadas.ts:46:export interface ConexionFixtureUsuario {
    src/testing/proveedor-conexiones-reservadas.ts:56:  retener(motivo: MotivoRetencion): void;
    src/testing/proveedor-conexiones-reservadas.ts:62:export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
    src/testing/proveedor-conexiones-reservadas.ts:67:export function fijarProveedorReservado(): Pool | undefined {
    src/testing/proveedor-conexiones-reservadas.ts:72:export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    src/testing/proveedor-conexiones-reservadas.ts:78:export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    src/testing/proveedor-conexiones-reservadas.ts:103:  function retenerBarrera(motivo: MotivoRetencion): void {
    src/testing/proveedor-conexiones-reservadas.ts:104:    puertos.retenerBarrera(motivo);
    src/testing/proveedor-conexiones-reservadas.ts:114:    retenerBarrera,
    src/testing/proveedor-conexiones-reservadas.ts:167:          retenerBarrera('escritura-incierta');
    src/testing/proveedor-conexiones-reservadas.ts:180:        try { retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    src/testing/proveedor-conexiones-reservadas.ts:295:    retener(motivo) {
    src/testing/proveedor-conexiones-reservadas.ts:296:      if (!barreraRetenida) retenerBarrera(motivo);
    scripts/testing/supervisor-piloto-docker.ts:10:export const seleccionPilotoDocker = Object.freeze({
    scripts/testing/supervisor-piloto-docker.ts:15:export const opcionPedidosDocker = '--pedidos-ca19-ca20';
    scripts/testing/supervisor-piloto-docker.ts:16:export const seleccionPedidosDocker = Object.freeze({
    scripts/testing/supervisor-piloto-docker.ts:22:const capacidadesPedidos = Object.freeze(['leer', 'preparar', 'escuchar'] as const);
    scripts/testing/supervisor-piloto-docker.ts:24:export function resolverSeleccionPiloto(opcion?: string): SeleccionPiloto {
    scripts/testing/supervisor-piloto-docker.ts:30:export function capacidadesSeleccionPiloto(seleccion: SeleccionPiloto) {
    scripts/testing/supervisor-piloto-docker.ts:34:export function coincideSeleccionPiloto(
    scripts/testing/supervisor-piloto-docker.ts:43:export interface EvidenciaPreflightDocker {
    scripts/testing/supervisor-piloto-docker.ts:65:export interface ContextoPilotoDocker extends ReservaPilotoDocker {
    scripts/testing/supervisor-piloto-docker.ts:69:export interface PuertosSupervisorPilotoDocker {
    scripts/testing/supervisor-piloto-docker.ts:96:  drenaje(contexto: ContextoPilotoDocker): PuertosDrenaje;
    scripts/testing/supervisor-piloto-docker.ts:100:export interface SolicitudPilotoDocker {
    scripts/testing/supervisor-piloto-docker.ts:108:export interface ResultadoPilotoDocker {
    scripts/testing/supervisor-piloto-docker.ts:116:export async function ejecutarPilotoDocker(
    scripts/testing/supervisor-piloto-docker.ts:278:    const recursos = puertos.drenaje(contexto);
    scripts/testing/supervisor-piloto-docker.ts:280:    const drenaje: PuertosDrenaje = {
    scripts/testing/supervisor-piloto-docker.ts:302:    cierre = await puertos.cierre.drenar(recorrido, plazoCierreMs, drenaje);
    scripts/testing/admision-seguridad.ts:8:export type CasoSeguridad = IdentidadCriterio & (
    scripts/testing/admision-seguridad.ts:13:export interface AlcanceSeguridad {
    scripts/testing/admision-seguridad.ts:18:export interface EvidenciaGrafoSeguridad {
    scripts/testing/admision-seguridad.ts:26:export type AcreditacionEscuchaSeguridad =
    scripts/testing/admision-seguridad.ts:30:export interface ResultadoCasoSeguridad {
    scripts/testing/admision-seguridad.ts:35:export type ObservarResultadosSeguridad = (
    scripts/testing/admision-seguridad.ts:36:  alcance: AlcanceSeguridad, vigencia: AbortSignal,
    scripts/testing/admision-seguridad.ts:39:export interface PuertosAdmisionSeguridad {
    scripts/testing/admision-seguridad.ts:42:  acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
    scripts/testing/admision-seguridad.ts:43:  escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
    scripts/testing/admision-seguridad.ts:67:export function esArchivoSeguridad(archivo: string): boolean {
    scripts/testing/admision-seguridad.ts:71:export function contratoCubreSeleccion(seleccion: SeleccionCalificada): boolean {
    scripts/testing/admision-seguridad.ts:81:export function copiarInventarioAutorizado(
    scripts/testing/admision-seguridad.ts:126:export function mismoInventarioSeguridad(esperado: readonly CasoSeguridad[], observado: readonly CasoSeguridad[]): boolean {
    scripts/testing/admision-seguridad.ts:135:export function copiarResultadosAprobados(
    scripts/testing/cierre-reserva.ts:5:export interface MarcaPersistente {
    scripts/testing/cierre-reserva.ts:11:export interface RegistroCierreReserva {
    scripts/testing/cierre-reserva.ts:18:export interface IdentidadBackend {
    scripts/testing/cierre-reserva.ts:23:export interface ControlRecorrido {
    scripts/testing/cierre-reserva.ts:30:export type ConfirmacionCierre = 'confirmado' | 'incierto';
    scripts/testing/cierre-reserva.ts:32:export interface EvidenciaArbol {
    scripts/testing/cierre-reserva.ts:39:export interface CatalogoCierre {
    scripts/testing/cierre-reserva.ts:46:export interface RelojDrenaje {
    scripts/testing/cierre-reserva.ts:50:export interface PuertosDrenaje {
    scripts/testing/cierre-reserva.ts:68:export interface SolicitudRecuperacion {
    scripts/testing/cierre-reserva.ts:73:export type EvidenciaRecuperacion =
    scripts/testing/cierre-reserva.ts:84:export interface PuertosRecuperacion {
    scripts/testing/cierre-reserva.ts:90:export type ResultadoCierre = { readonly estado: 'liberada' | 'retenida' };
    scripts/testing/cierre-reserva.ts:92:export interface SupervisorCierreReserva {
    scripts/testing/cierre-reserva.ts:93:  drenar(recorrido: ControlRecorrido, plazoMs: number, puertos: PuertosDrenaje): Promise<ResultadoCierre>;
    scripts/testing/cierre-reserva.ts:148:async function drenarConPlazo(
    scripts/testing/cierre-reserva.ts:173:      // El reloj ya no decide el resultado ni puede reanudar un drenaje finalizado.
    scripts/testing/cierre-reserva.ts:178:export function crearSupervisorCierre(registro: RegistroCierreReserva): SupervisorCierreReserva {
    scripts/testing/cierre-reserva.ts:200:    drenar(recorrido, plazoMs, puertos) {
    scripts/testing/cierre-reserva.ts:207:        return drenarConPlazo(plazoMs, puertos, async senal => {
    scripts/testing/bootstrap-reserva.ts:12:export type EntornoExplicito = Readonly<Record<string, string | undefined>>;
    scripts/testing/bootstrap-reserva.ts:13:export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';
    scripts/testing/bootstrap-reserva.ts:15:export interface IdentidadProceso {
    scripts/testing/bootstrap-reserva.ts:20:export interface IdentidadCanal {
    scripts/testing/bootstrap-reserva.ts:26:export interface SeleccionCalificada {
    scripts/testing/bootstrap-reserva.ts:35:export interface SolicitudParticipante {
    scripts/testing/bootstrap-reserva.ts:45:export interface ParticipanteAsignado extends SolicitudParticipante {
    scripts/testing/bootstrap-reserva.ts:49:export interface ReservaParticipantes {
    scripts/testing/bootstrap-reserva.ts:55:export interface RegistroParticipantes {
    scripts/testing/bootstrap-reserva.ts:60:export type Acreditacion =
    scripts/testing/bootstrap-reserva.ts:64:export interface CanalParticipante {
    scripts/testing/bootstrap-reserva.ts:67:  solicitarEscuchaPrivada?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<AcreditacionEscuchaSeguridad>;
    scripts/testing/bootstrap-reserva.ts:70:export interface EntradaParticipante {
    scripts/testing/bootstrap-reserva.ts:76:export interface EfectosBootstrap {
    scripts/testing/bootstrap-reserva.ts:83:export interface EntradaRunner {
    scripts/testing/bootstrap-reserva.ts:92:export interface PoliticaEntrada {
    scripts/testing/bootstrap-reserva.ts:99:export interface Lanzamiento {
    scripts/testing/bootstrap-reserva.ts:107:export type SalidaBootstrap =
    scripts/testing/bootstrap-reserva.ts:153:      capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar');
    scripts/testing/bootstrap-reserva.ts:156:export function coincideParticipante(esperado: SolicitudParticipante, recibido: SolicitudParticipante): boolean {
    scripts/testing/bootstrap-reserva.ts:166:export function copiarPlanParticipante(solicitud: Omit<SolicitudParticipante, 'proceso'>): Omit<SolicitudParticipante, 'proceso'> {
    scripts/testing/bootstrap-reserva.ts:183:export function acreditarParticipante(
    scripts/testing/bootstrap-reserva.ts:229:  readonly vigencia: AbortSignal;
    scripts/testing/bootstrap-reserva.ts:234:  | { readonly tipo: 'piloto'; readonly participante: SolicitudParticipante; readonly vigencia: AbortSignal }
    scripts/testing/bootstrap-reserva.ts:259:  if (!seleccion) return admisionSeguridad ? undefined : { tipo: 'piloto', participante, vigencia: desconexion };
    scripts/testing/bootstrap-reserva.ts:273:  return { tipo: 'seguridad', vigencia: desconexion, solicitarEscucha, evidencia: Object.freeze({
    scripts/testing/bootstrap-reserva.ts:278:// Acredita únicamente el grafo. El permiso de escucha y la ejecución pertenecen a etapas posteriores.
    scripts/testing/bootstrap-reserva.ts:279:export async function acreditarGrafoParticipante(
    scripts/testing/bootstrap-reserva.ts:285:    return arranque?.tipo === 'seguridad' && !arranque.vigencia.aborted ? arranque.evidencia : undefined;
    scripts/testing/bootstrap-reserva.ts:298:  { evidencia, vigencia, solicitarEscucha }: AcreditacionArranqueSeguridad,
    scripts/testing/bootstrap-reserva.ts:305:  const escuchar = admision?.escucharPrivado.bind(admision);
    scripts/testing/bootstrap-reserva.ts:311:      if (iniciada || vigencia.aborted || !escuchar) return false;
    scripts/testing/bootstrap-reserva.ts:315:        if (vigencia.aborted || !solicitarEscucha) return false;
    scripts/testing/bootstrap-reserva.ts:317:        const permiso = await solicitarEscucha(alcance, vigencia);
    scripts/testing/bootstrap-reserva.ts:318:        if (vigencia.aborted || permiso?.autorizada !== true) return false;
    scripts/testing/bootstrap-reserva.ts:323:        if (vigencia.aborted) return false;
    scripts/testing/bootstrap-reserva.ts:324:        await escuchar(alcance);
    scripts/testing/bootstrap-reserva.ts:325:        return !vigencia.aborted;
    scripts/testing/bootstrap-reserva.ts:332:        if (vigencia.aborted) return { codigoSalida: 1 };
    scripts/testing/bootstrap-reserva.ts:333:        const observados = await observar(alcance, vigencia);
    scripts/testing/bootstrap-reserva.ts:334:        if (vigencia.aborted) return { codigoSalida: 1 };
    scripts/testing/bootstrap-reserva.ts:336:        return resultados && !vigencia.aborted ? { codigoSalida: 0, resultados } : { codigoSalida: 1 };
    scripts/testing/bootstrap-reserva.ts:346:export async function prepararAdmisionSeguridad(
    scripts/testing/bootstrap-reserva.ts:352:    if (arranque?.tipo !== 'seguridad' || arranque.vigencia.aborted) return;
    scripts/testing/bootstrap-reserva.ts:359:export async function arrancarParticipante(
    scripts/testing/bootstrap-reserva.ts:365:    if (!arranque || arranque.vigencia.aborted) return { codigoSalida: 1 };
    scripts/testing/bootstrap-reserva.ts:368:      if (!await admision.habilitarEscuchaPrivada() || arranque.vigencia.aborted) return { codigoSalida: 1 };
    scripts/testing/bootstrap-reserva.ts:371:      return arranque.vigencia.aborted ? { codigoSalida: 1 } : salida;
    scripts/testing/bootstrap-reserva.ts:373:    const { participante, vigencia } = arranque;
    scripts/testing/bootstrap-reserva.ts:376:    if (vigencia.aborted) return { codigoSalida: 1 };
    scripts/testing/bootstrap-reserva.ts:378:    return { codigoSalida: vigencia.aborted ? 1 : 0 };
    scripts/testing/bootstrap-reserva.ts:409:export async function ejecutarEntrada(
    ✓ • 207ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/adopcion-reserva-seguridad.vitest.test.ts
    import { EventEmitter } from 'node:events';
    import net from 'node:net';
    import tls from 'node:tls';
    import dgram from 'node:dgram';
    import { PassThrough } from 'node:stream';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import {
      acreditarParticipante, arrancarParticipante, ejecutarEntrada,
      type Acreditacion, type EntradaRunner, type SolicitudParticipante,
    } from '../../scripts/testing/bootstrap-reserva';
    import { capacidadesSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
    import type { SesionControlVerificable } from '../../scripts/testing/sesion-control';

    const { accesos, bloquear } = vi.hoisted(() => {
      const accesos: string[] = [];
      function bloquear(recurso: string): never {
        accesos.push(recurso);
        throw new Error(`Efecto externo durante la prueba: ${recurso}`);
      }
      return { accesos, bloquear };
    });

    vi.mock('node:child_process', () => {
      const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
        .map(nombre => [nombre, () => bloquear(`node:child_process.${nombre}`)]));
      return { ...metodos, default: metodos };
    });
    vi.mock('../../src/app', () => bloquear('aplicación real'));
    vi.mock('../../src/db', () => bloquear('pool de la aplicación'));
    vi.mock('../../src/config', () => bloquear('configuración de la aplicación'));
    vi.mock('../../tests/seguridad-graphql.test', () => bloquear('suite histórica de GraphQL'));
    vi.mock('../../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
    vi.mock('../../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));

    beforeEach(() => {
      accesos.length = 0;
      class Pool { constructor() { bloquear('pg.Pool'); } }
      class Client { constructor() { bloquear('pg.Client'); } }
      vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));
      vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('net.Socket.connect'));
      vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('net.Server.listen'));
      vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
      vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
    });

    afterEach(() => {
      vi.doUnmock('pg');
      expect(accesos).toEqual([]);
    });

    const falla30 = 'tests/seguridad-graphql.test.ts';
    const csrfTp4 = 'tests/seguridad.test.ts';
    const cookies = 'tests/seguridad-sesion-cookies.test.ts';
    const solicitud: SolicitudParticipante = {
      ejecucion: 'ejecucion-simulada', destino: { instancia: 'instancia-simulada', base: 'base-simulada' },
      proceso: { pid: 101, inicio: '123' }, modo: 'test', seleccion: ['suite-simulada.ts'],
      capacidades: ['leer', 'preparar', 'escuchar'],
    };
    const entorno = { NODE_ENV: 'test', DB_NAME: solicitud.destino.base };
    const rechazo = { codigoSalida: 1 };

    function prepararBootstrap(asignada = solicitud) {
      const perdido = new AbortController();
      const traza: string[] = [];
      const canal = {
        etiqueta: 'canal-simulado', desconexion: perdido.signal,
        solicitar: vi.fn(async (presentada: SolicitudParticipante): Promise<Acreditacion> => {
          const respuesta = acreditarParticipante({
            marcaPropia: true, bloqueoVigente: true, asignado: { ...asignada, canal },
          }, canal, presentada, { estado: () => 'activo', registrar() {} });
          if (respuesta.aceptada) traza.push('acreditación IPC');
          return respuesta;
        }),
      };
      const instalarGuarda = vi.fn(async () => { traza.push('instalar guarda'); });
      const cargarSuite = vi.fn(async (_archivos: readonly string[]) => { traza.push('solicitar carga'); });
      return { perdido, traza, canal, instalarGuarda, cargarSuite };
    }

    it('CA-15/CA-25: la pérdida durante la guarda impide solicitar la carga', async () => {
      const efectos = prepararBootstrap();
      efectos.instalarGuarda.mockImplementationOnce(async () => {
        efectos.traza.push('instalar guarda');
        await Promise.resolve();
        efectos.perdido.abort();
      });

      expect(await arrancarParticipante({ solicitud, entorno }, efectos)).toEqual(rechazo);
      expect(efectos.traza).toEqual(['acreditación IPC', 'instalar guarda']);
      expect(efectos.cargarSuite).not.toHaveBeenCalled();
    });

    it('CA-15/CA-25: la pérdida durante la carga impide informar éxito del bootstrap', async () => {
      const efectos = prepararBootstrap();
      efectos.cargarSuite.mockImplementationOnce(async () => {
        efectos.traza.push('solicitar carga');
        await Promise.resolve();
        efectos.perdido.abort();
        efectos.traza.push('carga resuelta tras pérdida');
      });

      const salida = await arrancarParticipante({ solicitud, entorno }, efectos);
      expect(efectos.traza).toEqual([
        'acreditación IPC', 'instalar guarda', 'solicitar carga', 'carga resuelta tras pérdida',
      ]);
      expect(salida).toEqual(rechazo);
    });

    const autorizada: EntradaRunner = {
      recorrido: 'reservado', entorno, heredado: {}, seleccion: [falla30], precargas: [],
    };
    const solicitudesInvalidas: [string, Partial<EntradaRunner>][] = [
      ['selección ausente', { seleccion: [] }],
      ['archivo desconocido', { seleccion: ['suite-ajena.ts'] }],
      ['archivo duplicado', { seleccion: [falla30, falla30] }],
      ['selección ampliada', { seleccion: [falla30, csrfTp4] }],
      ['precarga explícita ajena', { precargas: ['precarga-ajena'] }],
      ['precarga heredada', { heredado: { NODE_OPTIONS: '--require=precarga-ajena' } }],
      ['configuración de destino ajena', { heredado: { PGHOST: 'destino-ajeno' } }],
      ['modo incompatible', { entorno: { ...entorno, NODE_ENV: 'development' } }],
      ['descubrimiento global', { seleccion: ['tests/**/*.test.ts'] }],
      ['runner general', { seleccion: ['npm test'] }],
      ['runner de seguridad', { seleccion: ['test:seguridad'] }],
    ];

    it.each(solicitudesInvalidas)('CA-16/CA-25: rechaza %s antes de llamar al puerto de lanzamiento', async (_, cambios) => {
      const lanzar = vi.fn(async () => ({ codigoSalida: 0 as const }));
      expect(await ejecutarEntrada({ ...autorizada, ...cambios }, {
        seleccionReservada: autorizada.seleccion, entornoReservado: entorno, precargasPermitidas: [],
      }, lanzar)).toEqual(rechazo);
      expect(lanzar).not.toHaveBeenCalled();
    });

    it.each(['ausente', 'denegada', 'ajena', 'perdida'] as const)(
      'CA-16/CA-25: una solicitud directa con acreditación %s queda sin guarda ni carga', async estado => {
        const presentada = { ...solicitud, seleccion: [falla30] };
        const efectos = prepararBootstrap(presentada);
        if (estado === 'denegada') efectos.canal.solicitar.mockResolvedValueOnce({ aceptada: false });
        if (estado === 'ajena') efectos.canal.solicitar.mockResolvedValueOnce({ aceptada: true, participante: solicitud });
        if (estado === 'perdida') efectos.perdido.abort();

        const salida = await arrancarParticipante({ solicitud: presentada, entorno }, {
          ...efectos, canal: estado === 'ausente' ? undefined : efectos.canal,
        });
        expect(salida).toEqual(rechazo);
        expect(efectos.traza).toEqual([]);
        expect(efectos.instalarGuarda).not.toHaveBeenCalled();
        expect(efectos.cargarSuite).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['CA-17', 'falla 30 sin change, capacidad de autorización ni inventario de criterios y roles', falla30],
      ['CA-18', 'CSRF TP4 sin acreditar su grafo', csrfTp4],
      ['CA-18', 'cookies sin acreditar su grafo', cookies],
    ])('%s/CA-25: deniega %s antes de pedir la carga', async (_, __, archivo) => {
      const presentada = { ...solicitud, seleccion: [archivo] };
      const efectos = prepararBootstrap(presentada);

      const salida = await arrancarParticipante({ solicitud: presentada, entorno }, efectos);
      expect(efectos.cargarSuite.mock.calls, 'Traza: ' + efectos.traza.join(' → ')).toEqual([]);
      expect(salida).toEqual(rechazo);
    });

    async function canalEnMemoria() {
      const { escribirPiloto, mensajesPiloto, objeto } = await import('../../scripts/testing/control-piloto-docker');
      const { conectarCanalControlPiloto } = await import('../../scripts/testing/entrada-piloto-docker');
      const stdin = new PassThrough();
      const stdout = new PassThrough();
      const proceso = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough() });
      const traza: string[] = [];
      const responder = (async () => {
        for await (const peticion of mensajesPiloto(stdin)) {
          if (!objeto(peticion) || typeof peticion.tipo !== 'string') throw new Error('Petición IPC inválida');
          traza.push(peticion.tipo);
          const respuestas = new Map<string, object>([
            ['inicio', { listo: true }], ['lanzar', { proceso: solicitud.proceso }], ['salir', { fin: true }],
          ]);
          const resultado = respuestas.get(peticion.tipo) ?? bloquear(`IPC inesperado: ${peticion.tipo}`);
          await escribirPiloto(stdout, { id: peticion.id, ok: true, resultado });
          if (peticion.tipo === 'salir') break;
        }
      })().finally(() => {
        stdout.end();
        proceso.emit('close', 0, null);
      });
      const canal = await conectarCanalControlPiloto(proceso, undefined, async () => undefined, async () => true);
      return { canal, traza, async cerrar() { await canal.cerrarCanal(); await responder; } };
    }

    it.each([seleccionPilotoDocker, seleccionPedidosDocker])(
      'CA-16/CA-25: el canal de $archivo conserva el alcance asignado ante solicitudes directas', async seleccion => {
        const { canal, traza, cerrar } = await canalEnMemoria();
        const { proceso, ...base } = solicitud;
        const plan = { ...base, seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion) };
        const asignada = { ...plan, proceso };
        const marca = { destino: plan.destino, ejecucion: plan.ejecucion, revision: 'revision-simulada' };
        const sesion: SesionControlVerificable = {
          perdida: new AbortController().signal, identidadBackend: () => undefined,
          validarDestino: async () => true, intentarBloqueo: async () => true,
          verificarBloqueo: async () => undefined, liberarBloqueo: async () => undefined, cerrar: async () => undefined,
        };
        try {
          const { efectos } = await canal.participante({ solicitud: plan, sesion, marca });
          const acreditar = efectos.canal?.solicitar;
          if (!acreditar) throw new Error('El canal no entregó el puerto de acreditación');

          expect(await acreditar(asignada)).toEqual({ aceptada: true, participante: asignada });
          const ajenas = [seleccionPilotoDocker.archivo, seleccionPedidosDocker.archivo, falla30, csrfTp4, cookies]
            .filter(archivo => archivo !== seleccion.archivo);
          const respuestas = await Promise.all(ajenas.map(async archivo => ({
            archivo, aceptada: (await acreditar({ ...asignada, seleccion: [archivo] })).aceptada,
          })));
          expect(traza).toEqual(['inicio', 'lanzar']);
          expect(respuestas).toEqual(ajenas.map(archivo => ({ archivo, aceptada: false })));
        } finally {
          await cerrar();
        }
      },
    );
    ✓ • 291ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/bootstrap-reserva.ts
    import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';
    import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
    import { posix } from 'node:path';
    import {
      contratoCubreSeleccion, copiarInventarioAutorizado, copiarResultadosAprobados, esArchivoSeguridad, mismoInventarioSeguridad,
    } from './admision-seguridad';
    import type {
      AcreditacionEscuchaSeguridad, AlcanceSeguridad, EvidenciaGrafoSeguridad, ObservarResultadosSeguridad, PuertosAdmisionSeguridad,
      ResultadoCasoSeguridad,
    } from './admision-seguridad';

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

    export interface SeleccionCalificada {
      readonly cambio: string;
      readonly capacidades: readonly string[];
      readonly archivo: string;
      readonly bloque: string;
      readonly revision: string;
      readonly perfil: string;
    }

    export interface SolicitudParticipante {
      readonly ejecucion: string;
      readonly destino: DestinoCanonico;
      readonly proceso: IdentidadProceso;
      readonly modo: 'test';
      readonly seleccion: readonly string[];
      readonly capacidades: readonly CapacidadParticipante[];
      readonly seleccionCalificada?: SeleccionCalificada;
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
      solicitarEscuchaPrivada?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<AcreditacionEscuchaSeguridad>;
    }

    export interface EntradaParticipante {
      readonly solicitud: SolicitudParticipante;
      readonly entorno: EntornoExplicito;
      readonly referenciaCopiada?: SolicitudParticipante;
    }

    export interface EfectosBootstrap {
      readonly canal?: CanalParticipante;
      readonly admisionSeguridad?: PuertosAdmisionSeguridad;
      instalarGuarda(participante: SolicitudParticipante): Promise<void>;
      cargarSuite(seleccion: readonly string[]): Promise<void | readonly ResultadoCasoSeguridad[]>;
    }

    export interface EntradaRunner {
      readonly recorrido: 'reservado' | 'historico' | 'aislado';
      readonly entorno: EntornoExplicito;
      readonly heredado: EntornoExplicito;
      readonly seleccion: readonly string[];
      readonly precargas: readonly string[];
      readonly seleccionCalificada?: SeleccionCalificada;
    }

    export interface PoliticaEntrada {
      readonly seleccionReservada: readonly string[];
      readonly entornoReservado: EntornoExplicito;
      readonly precargasPermitidas: readonly string[];
      readonly seleccionCalificada?: SeleccionCalificada;
    }

    export interface Lanzamiento {
      readonly recorrido: EntradaRunner['recorrido'];
      readonly entorno: EntornoExplicito;
      readonly seleccion: readonly string[];
      readonly precargas: readonly string[];
      readonly seleccionCalificada?: SeleccionCalificada;
    }

    export type SalidaBootstrap =
      | { readonly codigoSalida: 0; readonly resultados?: readonly ResultadoCasoSeguridad[] }
      | { readonly codigoSalida: 1 };

    const configuracionDeCarga = /^(?:NODE_OPTIONS|NODE_PATH|DOTENV_.*|TSX_TSCONFIG_PATH)$/i;
    const configuracionDeDestino = /^(?:NODE_ENV|DB_.*|PG.*|DATABASE_URL)$/i;

    function listaExplicita(valores: readonly string[]): boolean {
      return Array.isArray(valores) && new Set(valores).size === valores.length &&
        [...valores].every(identificadorExplicito);
    }

    function mismaSeleccion(esperada: readonly string[], recibida: readonly string[]): boolean {
      return esperada.length === recibida.length && esperada.every((ruta, indice) => ruta === recibida[indice]);
    }

    function seleccionCalificadaValida(archivos: readonly string[], seleccion?: SeleccionCalificada): boolean {
      const requiereAcreditacion = archivos.some(archivo =>
        esArchivoSeguridad(posix.normalize(archivo.replaceAll('\\', '/')).toLowerCase()));
      if (seleccion === undefined) return !requiereAcreditacion;
      if (!seleccion || archivos.length !== 1 || archivos[0] !== seleccion.archivo) return false;
      return identificadorExplicito(seleccion.bloque) && identificadorExplicito(seleccion.revision) &&
        identificadorExplicito(seleccion.perfil) && listaExplicita(seleccion.capacidades) &&
        seleccion.capacidades.length > 0 && contratoCubreSeleccion(seleccion);
    }

    function mismaSeleccionCalificada(esperada?: SeleccionCalificada, recibida?: SeleccionCalificada): boolean {
      if (!esperada || !recibida) return esperada === recibida;
      return esperada.cambio === recibida.cambio && esperada.archivo === recibida.archivo &&
        esperada.bloque === recibida.bloque && esperada.revision === recibida.revision && esperada.perfil === recibida.perfil &&
        mismaSeleccion(esperada.capacidades, recibida.capacidades);
    }

    function copiarSeleccionCalificada(seleccion: SeleccionCalificada): SeleccionCalificada {
      const { cambio, capacidades, archivo, bloque, revision, perfil } = seleccion;
      return Object.freeze({ cambio, capacidades: Object.freeze([...capacidades]), archivo, bloque, revision, perfil });
    }

    function participanteValido(participante: SolicitudParticipante): boolean {
      return participante?.modo === 'test' && identificadorExplicito(participante.ejecucion) &&
        identificadorExplicito(participante.destino?.instancia) && identificadorExplicito(participante.destino.base) &&
        Number.isSafeInteger(participante.proceso?.pid) && participante.proceso.pid > 0 &&
        identificadorExplicito(participante.proceso.inicio) && listaExplicita(participante.seleccion) &&
        participante.seleccion.length > 0 && seleccionCalificadaValida(participante.seleccion, participante.seleccionCalificada) &&
        listaExplicita(participante.capacidades) &&
        participante.capacidades.length > 0 && participante.capacidades.every(capacidad =>
          capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar');
    }

    export function coincideParticipante(esperado: SolicitudParticipante, recibido: SolicitudParticipante): boolean {
      return participanteValido(recibido) && esperado.ejecucion === recibido.ejecucion &&
        esperado.modo === recibido.modo && esperado.destino.instancia === recibido.destino.instancia &&
        esperado.destino.base === recibido.destino.base && esperado.proceso.pid === recibido.proceso.pid &&
        esperado.proceso.inicio === recibido.proceso.inicio && mismaSeleccion(esperado.seleccion, recibido.seleccion) &&
        mismaSeleccionCalificada(esperado.seleccionCalificada, recibido.seleccionCalificada) &&
        esperado.capacidades.length === recibido.capacidades.length &&
        esperado.capacidades.every(capacidad => recibido.capacidades.includes(capacidad));
    }

    export function copiarPlanParticipante(solicitud: Omit<SolicitudParticipante, 'proceso'>): Omit<SolicitudParticipante, 'proceso'> {
      const calificada = solicitud.seleccionCalificada;
      return Object.freeze({
        ejecucion: solicitud.ejecucion,
        destino: Object.freeze({ instancia: solicitud.destino.instancia, base: solicitud.destino.base }),
        modo: solicitud.modo,
        seleccion: Object.freeze([...solicitud.seleccion]),
        capacidades: Object.freeze([...solicitud.capacidades]),
        ...(calificada ? { seleccionCalificada: copiarSeleccionCalificada(calificada) } : {}),
      });
    }

    function copiarParticipante(solicitud: SolicitudParticipante): SolicitudParticipante {
      const { pid, inicio } = solicitud.proceso;
      return Object.freeze({ ...copiarPlanParticipante(solicitud), proceso: Object.freeze({ pid, inicio }) });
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

    interface AcreditacionArranqueSeguridad {
      readonly tipo: 'seguridad';
      readonly evidencia: EvidenciaGrafoSeguridad;
      readonly vigencia: AbortSignal;
      readonly solicitarEscucha?: CanalParticipante['solicitarEscuchaPrivada'];
    }

    type AcreditacionArranque =
      | { readonly tipo: 'piloto'; readonly participante: SolicitudParticipante; readonly vigencia: AbortSignal }
      | AcreditacionArranqueSeguridad;

    async function acreditarArranque(
      entrada: EntradaParticipante,
      { canal, admisionSeguridad }: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad'>,
    ): Promise<AcreditacionArranque | undefined> {
      const { entorno, solicitud } = entrada;
      if (!canal) return;
      const { desconexion } = canal;
      if (desconexion.aborted || entorno.NODE_ENV !== 'test' ||
          !participanteValido(solicitud) || entorno.DB_NAME !== solicitud.destino.base ||
          Object.keys(entorno).some(clave => configuracionDeCarga.test(clave))) return;

      const participante = copiarParticipante(solicitud);
      const seleccion = participante.seleccionCalificada;
      if (admisionSeguridad && (!Array.isArray(admisionSeguridad.inventario) || !Array.isArray(admisionSeguridad.modulosAutorizados))) return;
      const inventario = admisionSeguridad && Object.freeze(admisionSeguridad.inventario.map(caso => Object.freeze({ ...caso })));
      const modulos = admisionSeguridad && Object.freeze([...admisionSeguridad.modulosAutorizados]);
      const acreditarGrafo = admisionSeguridad?.acreditarGrafo?.bind(admisionSeguridad);
      const solicitarEscucha = canal.solicitarEscuchaPrivada?.bind(canal);
      const respuesta = await esperarAcreditacion(canal, desconexion, participante);
      if (desconexion.aborted || respuesta?.aceptada !== true ||
          !coincideParticipante(participante, respuesta.participante)) return;

      if (!seleccion) return admisionSeguridad ? undefined : { tipo: 'piloto', participante, vigencia: desconexion };
      if (!inventario || !modulos || !listaExplicita(modulos) || modulos.length === 0) return;
      const alcance = Object.freeze({ participante, inventario });
      const evidencia = await acreditarGrafo?.(alcance, desconexion);
      const declarado = evidencia?.alcance;
      if (desconexion.aborted || !evidencia || !declarado || !coincideParticipante(participante, declarado.participante) ||
          !Array.isArray(evidencia.actividadNoReservada) || evidencia.actividadNoReservada.length !== 0) return;

      const observados = evidencia.modulos;
      if (!listaExplicita(observados) || observados.length !== modulos.length || modulos.some(modulo => !observados.includes(modulo))) return;
      const autorizados = copiarInventarioAutorizado(seleccion, inventario);
      const observadosEnGrafo = copiarInventarioAutorizado(seleccion, declarado.inventario);
      if (!autorizados || !observadosEnGrafo || !mismoInventarioSeguridad(autorizados, observadosEnGrafo) || desconexion.aborted) return;

      return { tipo: 'seguridad', vigencia: desconexion, solicitarEscucha, evidencia: Object.freeze({
        alcance: Object.freeze({ participante, inventario: autorizados }), modulos, actividadNoReservada: Object.freeze([]),
      }) };
    }

    // Acredita únicamente el grafo. El permiso de escucha y la ejecución pertenecen a etapas posteriores.
    export async function acreditarGrafoParticipante(
      entrada: EntradaParticipante,
      efectos: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad'>,
    ): Promise<EvidenciaGrafoSeguridad | undefined> {
      try {
        const arranque = await acreditarArranque(entrada, efectos);
        return arranque?.tipo === 'seguridad' && !arranque.vigencia.aborted ? arranque.evidencia : undefined;
      } catch {
        return undefined;
      }
    }

    interface AdmisionSeguridadAcreditada {
      readonly evidencia: EvidenciaGrafoSeguridad;
      habilitarEscuchaPrivada(): Promise<boolean>;
      observarResultados(observar: ObservarResultadosSeguridad): Promise<SalidaBootstrap>;
    }

    function continuarAdmisionSeguridad(
      { evidencia, vigencia, solicitarEscucha }: AcreditacionArranqueSeguridad,
      efectos: Pick<EfectosBootstrap, 'admisionSeguridad' | 'instalarGuarda'>,
    ): AdmisionSeguridadAcreditada {
      const { alcance } = evidencia;
      const { participante, inventario } = alcance;
      const instalarGuarda = efectos.instalarGuarda.bind(efectos);
      const admision = efectos.admisionSeguridad;
      const escuchar = admision?.escucharPrivado.bind(admision);
      let iniciada = false;

      return Object.freeze({
        evidencia,
        async habilitarEscuchaPrivada() {
          if (iniciada || vigencia.aborted || !escuchar) return false;
          iniciada = true;
          try {
            await instalarGuarda(participante);
            if (vigencia.aborted || !solicitarEscucha) return false;

            const permiso = await solicitarEscucha(alcance, vigencia);
            if (vigencia.aborted || permiso?.autorizada !== true) return false;
            const autorizado = permiso.alcance;
            if (!autorizado || !coincideParticipante(participante, autorizado.participante) ||
                !mismoInventarioSeguridad(inventario, autorizado.inventario)) return false;

            if (vigencia.aborted) return false;
            await escuchar(alcance);
            return !vigencia.aborted;
          } catch {
            return false;
          }
        },
        async observarResultados(observar: ObservarResultadosSeguridad): Promise<SalidaBootstrap> {
          try {
            if (vigencia.aborted) return { codigoSalida: 1 };
            const observados = await observar(alcance, vigencia);
            if (vigencia.aborted) return { codigoSalida: 1 };
            const resultados = copiarResultadosAprobados(inventario, observados);
            return resultados && !vigencia.aborted ? { codigoSalida: 0, resultados } : { codigoSalida: 1 };
          } catch {
            return { codigoSalida: 1 };
          }
        },
      });
    }

    // Continuación ligada al mismo canal que acreditó el grafo, sin despachar la suite.
    // La observación independiente solo valida resultados aislados. El arranque integral los toma de su propia carga.
    export async function prepararAdmisionSeguridad(
      entrada: EntradaParticipante,
      efectos: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad' | 'instalarGuarda'>,
    ): Promise<AdmisionSeguridadAcreditada | undefined> {
      try {
        const arranque = await acreditarArranque(entrada, efectos);
        if (arranque?.tipo !== 'seguridad' || arranque.vigencia.aborted) return;
        return continuarAdmisionSeguridad(arranque, efectos);
      } catch {
        return undefined;
      }
    }

    export async function arrancarParticipante(
      entrada: EntradaParticipante,
      efectos: EfectosBootstrap,
    ): Promise<SalidaBootstrap> {
      try {
        const arranque = await acreditarArranque(entrada, efectos);
        if (!arranque || arranque.vigencia.aborted) return { codigoSalida: 1 };
        if (arranque.tipo === 'seguridad') {
          const admision = continuarAdmisionSeguridad(arranque, efectos);
          if (!await admision.habilitarEscuchaPrivada() || arranque.vigencia.aborted) return { codigoSalida: 1 };
          const salida = await admision.observarResultados(async ({ participante }) =>
            (await efectos.cargarSuite(participante.seleccion)) ?? undefined);
          return arranque.vigencia.aborted ? { codigoSalida: 1 } : salida;
        }
        const { participante, vigencia } = arranque;
        await efectos.instalarGuarda(participante);
        // La guarda también puede ceder el control mientras se instala.
        if (vigencia.aborted) return { codigoSalida: 1 };
        await efectos.cargarSuite(participante.seleccion);
        return { codigoSalida: vigencia.aborted ? 1 : 0 };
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
          !seleccionCalificadaValida(seleccion, entrada.seleccionCalificada) ||
          !mismaSeleccionCalificada(politica.seleccionCalificada, entrada.seleccionCalificada) ||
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
        const { recorrido, entorno, seleccion, precargas, seleccionCalificada } = entrada;
        switch (recorrido) {
          case 'reservado': {
            if (!Array.isArray(seleccion) || !Array.isArray(precargas) ||
                (seleccionCalificada !== undefined && (!seleccionCalificada || !Array.isArray(seleccionCalificada.capacidades)))) {
              return { codigoSalida: 1 };
            }
            const configuracion: Lanzamiento = Object.freeze({
              recorrido,
              entorno: Object.freeze({ ...entorno }),
              seleccion: Object.freeze([...seleccion]),
              precargas: Object.freeze([...precargas]),
              ...(seleccionCalificada ? { seleccionCalificada: copiarSeleccionCalificada(seleccionCalificada) } : {}),
            });
            if (!configuracionReservadaValida({ ...configuracion, heredado: entrada.heredado }, politica)) return { codigoSalida: 1 };
            return await lanzar(configuracion);
          }
          case 'historico':
          case 'aislado':
            if (seleccionCalificada !== undefined) return { codigoSalida: 1 };
            return await lanzar({ recorrido, entorno: { ...entorno }, seleccion: [...seleccion], precargas: [...precargas] });
          default:
            return { codigoSalida: 1 };
        }
      } catch {
        return { codigoSalida: 1 };
      }
    }
    ✓ • 324ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    import { randomBytes } from 'node:crypto';
    import { Socket } from 'node:net';
    import { isDeepStrictEqual } from 'node:util';
    import bcrypt from 'bcryptjs';
    import type { Request, Response } from 'express';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { Sesion, UsuarioSesion } from '../../src/tipos';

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
    type IdentidadSesion = Pick<UsuarioSesion, 'id' | 'username'>;

    function iniciarSesion(
      crearSesion: typeof import('../../src/middleware/sesion').crearSesion,
      { id, username }: IdentidadSesion,
      emitirCookie: Response['cookie'] = vi.fn(),
    ) {
      return crearSesion({ headers: {} } as Request, { cookie: emitirCookie } as Response, {
        id, username, rol: 'barista', nombre: null,
      });
    }

    async function preparar(opciones: {
      otraAcreditacion?: boolean;
      otroDestino?: boolean;
      capacidades?: readonly PropositoOperacion[];
      errorAlta?: Error;
      errorBaja?: Error;
    } = {}) {
      const { crearSesion, sesiones } = await import('../../src/middleware/sesion');
      const contexto: ContextoOperaciones = {
        ejecucion: 'ejecucion-simulada', participante: 'participante-simulado', destino, ruta, usuario,
        capacidades: opciones.capacidades ?? ['peticion', 'preparacion', 'limpieza'],
      };
      const acreditado = opciones.otraAcreditacion ? { ...contexto, ejecucion: 'otra-ejecucion' } : contexto;
      const anterior: Fila = { id: 3, username: 'usuario-anterior', password: 'hash-anterior', rol: 'cliente' };
      const filas = new Map([[anterior.id, anterior]]);
      const envios: Envio[] = [];
      const sesionesAlEnviarBaja: { id: unknown; sesiones: ReadonlyMap<string, Sesion> }[] = [];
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
      let siguienteIdUsuario = 7;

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
                const fila = { id: siguienteIdUsuario++, username: nombre, password: hash, rol };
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
                  sesionesAlEnviarBaja.push({ id: parametros[0], sesiones: structuredClone(sesiones) });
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
        sesiones, sesionesAlEnviarBaja, abrirSesion: iniciarSesion.bind(undefined, crearSesion),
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

    it('CA-AM-3 / CA-AM-4: un hash distinto conserva la fila y su sesión y retiene la barrera', async () => {
      const reserva = await preparar();
      const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
      const abrirSesion = vi.fn(reserva.abrirSesion);
      const caso = vi.fn(async (identidad: IdentidadSesion) => {
        abrirSesion(identidad);
        reserva.filas.set(ajena.id, ajena);
      });

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();

      expect(caso).toHaveBeenCalledTimes(1);
      const sid = abrirSesion.mock.results[0].value;
      expect(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id: ajena.id, username });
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

    it('CA-AM-4: retira todas las sesiones antes de cada baja y preserva las de otros casos', async () => {
      const reserva = await preparar();
      reserva.abrirSesion(reserva.anterior);
      const anteriores = structuredClone(reserva.sesiones);
      const interior = vi.fn(async (identidad: IdentidadSesion) => {
        reserva.abrirSesion(identidad);
        reserva.abrirSesion(identidad);
      });
      const exterior = vi.fn(async (identidad: IdentidadSesion) => {
        reserva.abrirSesion(identidad);
        reserva.abrirSesion(identidad);
        const antesDelInterior = structuredClone(reserva.sesiones);

        await reserva.conUsuarioExclusivo('barista', interior);

        expect.soft(reserva.sesionesAlEnviarBaja[0], 'Al enviar el DELETE del caso interior').toEqual({
          id: interior.mock.calls[0][0].id, sesiones: antesDelInterior,
        });
        expect.soft(reserva.sesiones, 'Después del caso interior').toEqual(antesDelInterior);
      });

      await reserva.conUsuarioExclusivo('barista', exterior, { uuid });

      expect.soft(reserva.sesionesAlEnviarBaja[1], 'Al enviar el DELETE del caso exterior').toEqual({
        id: exterior.mock.calls[0][0].id, sesiones: anteriores,
      });
      expect.soft(reserva.sesiones, 'Después de ambos casos').toEqual(anteriores);
      expect(reserva.sesionesAlEnviarBaja).toHaveLength(2);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      expect(reserva.retenerBarrera).not.toHaveBeenCalled();
    });

    it('CA-AM-4: retira sesiones al fallar el caso aunque no se haya recibido la cookie', async () => {
      const reserva = await preparar();
      const errorOriginal = new Error('Se perdió la respuesta del login simulado.');
      const emitirCookie = vi.fn(() => {
        expect(reserva.sesiones.size).toBe(2);
        throw errorOriginal;
      });
      const caso = vi.fn(async (identidad: IdentidadSesion) => {
        reserva.abrirSesion(identidad);
        reserva.abrirSesion(identidad, emitirCookie);
      });

      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toBe(errorOriginal);

      expect(emitirCookie).toHaveBeenCalledTimes(1);
      expect.soft(reserva.sesionesAlEnviarBaja, 'Sesiones al enviar el DELETE').toEqual([
        { id: caso.mock.calls[0][0].id, sesiones: new Map() },
      ]);
      expect.soft(reserva.sesiones.size, 'Sesiones después de propagar el error').toBe(0);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      expect(reserva.retenerBarrera).not.toHaveBeenCalled();
    });

    it.each([
      ['ID propio y username ajeno', (propia: IdentidadSesion, ajena: IdentidadSesion) =>
        ({ id: propia.id, username: ajena.username })],
      ['username propio e ID ajeno', (propia: IdentidadSesion, ajena: IdentidadSesion) =>
        ({ id: ajena.id, username: propia.username })],
    ] as const)('CA-AM-4: conserva la barrera ante una sesión con %s', async (_, contradecir) => {
      const reserva = await preparar();
      const abrirSesion = vi.fn(reserva.abrirSesion);
      const caso = vi.fn(async (identidad: IdentidadSesion) => {
        abrirSesion(contradecir(identidad, reserva.anterior));
      });

      await expect.soft(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toBeInstanceOf(Error);

      const [identidad] = caso.mock.calls[0];
      expect.soft(reserva.sesiones.get(abrirSesion.mock.results[0].value)?.usuario).toMatchObject(
        contradecir(identidad, reserva.anterior),
      );
      expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE').toEqual([]);
      expect.soft(reserva.filas.get(identidad.id), 'Fila del usuario exclusivo').toMatchObject({
        id: identidad.id, username: identidad.username,
      });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    });

    it('CA-AM-4: una sesión residual impide la baja y conserva los errores del caso y de limpieza', async () => {
      const reserva = await preparar();
      const errorOriginal = new Error('Falló el caso simulado.');
      const abrirSesion = vi.fn(reserva.abrirSesion);
      const borrar = reserva.sesiones.delete.bind(reserva.sesiones);
      const caso = vi.fn(async (identidad: IdentidadSesion) => {
        const sid = abrirSesion(identidad);
        // Simula una retirada que informa éxito pero deja la sesión en el Map real.
        vi.spyOn(reserva.sesiones, 'delete').mockImplementation(clave => clave === sid || borrar(clave));
        throw errorOriginal;
      });

      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);

      expect.soft(fallo, 'Errores del caso y de limpieza').toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors).toEqual([errorOriginal, expect.any(Error)]);
        expect(fallo.errors[0]).toBe(errorOriginal);
        expect(fallo.errors[1]).not.toBe(errorOriginal);
      }
      const [{ id, username }] = caso.mock.calls[0];
      const sid = abrirSesion.mock.results[0].value;
      expect.soft(reserva.sesiones.delete, 'Intento de retirar la sesión propia').toHaveBeenCalledWith(sid);
      expect.soft(reserva.sesiones.get(sid)?.usuario).toMatchObject({ id, username });
      expect.soft(reserva.sesionesAlEnviarBaja, 'Envíos de DELETE con una sesión residual').toEqual([]);
      expect.soft(reserva.filas.get(id), 'Fila del usuario exclusivo').toMatchObject({ id, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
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
    ✓ • 352ms

## Activity

    $ Get-Content -Encoding UTF8 docs/sesiones/ailen-tdd-admision-reserva-seguridad.md; Get-Content vitest.config.ts,tsconfig.vitest.json,tsconfig.json
    # Codex conversation

    ## User

    Trabajamos en la rama feat/infra-reserva-compartida-impl. El change adopcion-reserva-seguridad fue aprobado e integrado mediante PR #203. La infraestructura compartida de usuarios exclusivos, conexiones reservadas y retirada de sesiones propias ya cuenta con TDD previo.

    Objetivo exclusivo de esta sesión: fase RED de la tarea 2.1 de adopcion-reserva-seguridad, correspondiente a CA-15 a CA-18 y las comprobaciones aplicables de CA-25.

    Antes de modificar archivos:

    - Leer AGENTS.md, decisiones.md y la propuesta, diseño, especificación y tareas de adopcion-reserva-seguridad.
    - Revisar los contratos relevantes de reserva-exclusiva-testing, adopcion-reserva-limpieza-pedidos, verificacion-autorizacion-campos y adaptacion-tests-tp4-csrf-graphql.
    - Revisar los mecanismos existentes de entrada, supervisor, control IPC, bootstrap, participante de pedidos y sus pruebas aisladas.
    - Reutilizar las convenciones, guardas, puertos simulados y mecanismos de restauración existentes.
    - Confirmar que la implementación propuesta no duplica infraestructura previamente desarrollada.

    Preparar exclusivamente las pruebas RED necesarias para acreditar:

    CA-15:
    - Acreditación anterior a la instalación de guardas y carga autorizada.
    - Cero evaluaciones de suite, aplicación o pool, registros de hooks, preparaciones y escuchas antes de la guarda.
    - Autorización vigente antes de permitir escucha privada.
    - Pérdida de acreditación entre pasos asíncronos.

    CA-16:
    - Rechazo previo a efectos ante selección ausente, desconocida, parcial, duplicada, ampliada o incompatible.
    - Rechazo de acreditaciones ajenas, ausentes, denegadas o perdidas.
    - Rechazo de precargas y configuraciones incompatibles.
    - Independencia entre autorizaciones de catálogo, pedidos, migración funcional, falla 30, CSRF TP4 y cookies.
    - Rechazo de solicitudes directas del participante sin acreditación válida.
    - Ninguna autorización habilita descubrimiento global ni runners generales.

    CA-17:
    - Identificación calificada de verificacion-autorizacion-campos, capacidad autorizacion y tests/seguridad-graphql.test.ts.
    - Inventario exacto de CA-24, CA-25, CA-27 y CA-28.
    - CA-26 y CA-29 con sus respectivos padres y subcasos independientes MOZO, BARISTA y ADMIN.
    - Rechazo de roles omitidos, duplicados, casos homónimos, introspección, omisiones y actividad ajena.
    - No inventar títulos definitivos de Node para los casos que todavía debe implementar C.

    CA-18:
    - Admisiones independientes de los recorridos persistentes CSRF TP4 y cookies.
    - Rechazo de inventarios incompatibles, hooks históricos, preparación o limpieza global y comprobaciones autorizadas únicamente para dobles aislados.
    - Rechazo anterior a la carga cuando no pueda acreditarse el grafo autorizado.

    CA-25 aplicable:
    - Probar mecanismos reales de infraestructura mediante puertos simulados, no reimplementaciones ficticias dentro de los tests.
    - Incorporar trazas observables de efectos y centinelas adecuados.
    - Distinguir fallos auténticos de mecanismos nuevos de comprobaciones de conservación que ya estén verdes.

    Restricciones:

    - Escribir exclusivamente las pruebas necesarias para esta fase RED.
    - No implementar GREEN ni modificar mecanismos productivos o de infraestructura para hacer pasar las pruebas.
    - Si el mecanismo nuevo carece de una interfaz comprobable, informar el bloqueo y proponer el mínimo punto de integración, sin implementarlo unilateralmente.
    - No modificar los casos, agentes, hooks ni auxiliares específicos de C.
    - No anticipar CA-19 a CA-24 ni CA-26.
    - No resolver unilateralmente el perfil PostgreSQL de falla 30 ni la provisión del producto activo de CA-72.
    - No modificar SDL, dependencias, frontend, Playwright ni runners generales.
    - No recuperar ni modificar ningún stash.
    - No modificar archivos históricos no versionados.
    - No marcar tareas OpenSpec.
    - No imprimir .env, credenciales ni secretos.

    Validación:

    Ejecutar únicamente la selección focalizada de Vitest necesaria para demostrar el RED, con NODE_ENV=test, entorno saneado sin DB_*, envFile: false, guarda de PostgreSQL anterior al setup de estado y bloqueo de conexiones reales y lanzamiento de procesos operativos.

    No ejecutar aplicación real, PostgreSQL, Docker, npm test, test:seguridad, test:todo ni descubrimiento global de pruebas.

    Comprobar tipos de los archivos afectados y git diff --check. No considerar evidencia RED un error de compilación, import inexistente, filtro incorrecto o ausencia de tests ejecutados.

    Informar al finalizar:

    1. Archivos creados o modificados.
    2. Correspondencia de las pruebas con cada CA.
    3. Comandos exactos ejecutados y códigos de salida.
    4. Cantidad de pruebas fallidas, aprobadas y omitidas.
    5. Causa contractual de cada fallo RED.
    6. Evidencia de ausencia de efectos externos.
    7. Comprobaciones de conservación que ya estén verdes.
    8. Limitaciones o decisiones pendientes.
    9. Propuesta mínima para la posterior fase GREEN, sin implementarla.

    No realizar commits, push ni abrir PR. Detenerse después de informar los resultados del RED.

    ## Assistant

    Voy a usar la skill `openspec` para revisar el cambio aprobado y contrastarlo con la infraestructura existente antes de escribir las pruebas RED.

    ## Activity

        $ git status --short --branch; rg --files -g AGENTS.md -g decisiones.md -g '*vitest*' -g '*supervis*' -g '*particip*' -g '*bootstrap*' -g '*ipc*' -g '*reserva*'
        ## feat/infra-reserva-compartida-impl...origin/dev [ahead 11]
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
        vitest.config.ts
        tsconfig.vitest.json
        tests\vitest\base-testing-entornos.vitest.test.ts
        tests\vitest\base-testing-empaquetado.vitest.test.ts
        tests\vitest\base-testing-compose.vitest.test.ts
        tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
        tests\verificacion-e2e\supervisar.ps1
        docker-compose.reserva-piloto.yml
        tests\adopcion-reserva-pedidos.ts
        tests\vitest\usuario-exclusivo.vitest.test.ts
        tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts
        tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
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
        tests\vitest\graphql-codegen.vitest.test.ts
        tests\vitest\frontend-sesion.dom.vitest.test.ts
        tests\vitest\frontend-sesion-roles.dom.vitest.test.ts
        tests\vitest\frontend-sesion-reporte-variedad.dom.vitest.test.ts
        tests\vitest\frontend-sesion-regresiones.dom.vitest.test.ts
        tests\vitest\frontend-sesion-inicio.dom.vitest.test.ts
        tests\vitest\frontend-sesion-concurrencia.dom.vitest.test.ts
        tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts
        tests\vitest\frontend-sesion-borrador-reverificacion.dom.vitest.test.ts
        tests\vitest\frontend-sesion-borrador-reintento.dom.vitest.test.ts
        tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts
        tests\vitest\frontend-resenas-consulta.dom.vitest.test.ts
        tests\vitest\frontend-catalogo-recuperacion.dom.vitest.test.ts
        tests\vitest\frontend-catalogo-presentacion.dom.vitest.test.ts
        tests\vitest\frontend-catalogo-interacciones.dom.vitest.test.ts
        tests\vitest\frontend-catalogo-consulta.dom.vitest.test.ts
        tests\vitest\frontend-carrito-pedidos-validacion.dom.vitest.test.ts
        tests\vitest\frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts
        tests\vitest\frontend-carrito-pedidos-regresiones.dom.vitest.test.ts
        tests\vitest\frontend-carrito-pedidos-regresiones-adicionales.dom.vitest.test.ts
        tests\vitest\frontend-carrito-pedidos-persistencia.dom.vitest.test.ts
        tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts
        tests\vitest\frontend-barra-inicializacion.dom.vitest.test.ts
        tests\vitest\frontend-barra-consulta.dom.vitest.test.ts
        tests\vitest\frontend-admin-usuarios.dom.vitest.test.ts
        tests\vitest\frontend-admin-resenas.dom.vitest.test.ts
        decisiones.md
        tests\vitest\frontend-admin-reportes.dom.vitest.test.ts
        AGENTS.md
        tests\vitest\frontend-admin-recuperacion.dom.vitest.test.ts
        tests\vitest\frontend-admin-productos.dom.vitest.test.ts
        tests\vitest\frontend-admin-pedidos.dom.vitest.test.ts
        tests\vitest\frontend-admin-imagenes.dom.vitest.test.ts
        tests\vitest\frontend-admin-herramientas.dom.vitest.test.ts
        tests\vitest\frontend-admin-cuenta.dom.vitest.test.ts
        tests\vitest\frontend-admin-concurrencia.dom.vitest.test.ts
        tests\vitest\frontend-admin-acceso.dom.vitest.test.ts
        src\testing\reserva-exclusiva.ts
        src\testing\proveedor-conexiones-reservadas.ts
        src\testing\operaciones-reserva.ts
        tests\vitest\documentos-pedidos-frontend.vitest.test.ts
        tests\vitest\dataloader-pedidos.vitest.test.ts
        tests\vitest\dataloader-pedidos-invalidacion.vitest.test.ts
        tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
        tests\vitest\cliente-graphql.vitest.test.ts
        tests\vitest\cliente-graphql-imagenes.vitest.test.ts
        tests\vitest\cliente-graphql-errores.vitest.test.ts
        tests\vitest\cliente-graphql-comunicacion.vitest.test.ts
        tests\vitest\cliente-graphql-admin.vitest.test.ts
        tests\vitest\catalogo-variedades.vitest.test.ts
        tests\vitest\ca-9-typed-mocks.vitest.test.ts
        tests\vitest\ca-6-8-runner-aggregation.vitest.test.ts
        tests\vitest\ca-5-single-run.vitest.test.ts
        tests\vitest\ca-4-dom-environment.dom.vitest.test.ts
        tests\vitest\ca-3-node-environment.vitest.test.ts
        tests\vitest\ca-2-node-runner.vitest.test.ts
        tests\vitest\ca-10-state-restoration.vitest.test.ts
        tests\vitest\ca-1-discovery.vitest.test.ts
        tests\vitest\base-testing-reset-seed.vitest.test.ts
        tests\vitest\base-testing-privileges.vitest.test.ts
        tests\vitest\base-testing-limpieza.vitest.test.ts
        tests\vitest\base-testing-isolation.vitest.test.ts
        docs\sesiones\ailen-tdd-usuarios-exclusivos-reservados.md
        docs\sesiones\ailen-tdd-sesiones-propias-reservadas.md
        docs\sesiones\ailen-tdd-cierre-participante-pedidos.md
        docs\sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md
        docs\sesiones\ailen-spec-reserva-exclusiva-testing.md
        docs\sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md
        docs\sesiones\ailen-spec-adopcion-reserva-seguridad.md
        scripts\vitest-state-setup.ts
        scripts\vitest-pg-guard.ts
        scripts\testing\cierre-reserva.ts
        scripts\testing\bootstrap-reserva.ts
        scripts\testing\participante-pedidos.ts
        scripts\testing\reserva-exclusiva.ts
        scripts\testing\transporte-postgres-reservado.ts
        scripts\testing\supervisor-piloto-docker.ts
        scripts\e2e\reserva.ts
        ✓ • 314ms

    ## Activity

        $ Get-Content -LiteralPath '.agents/skills/openspec/SKILL.md','AGENTS.md','decisiones.md'; rg --files openspec | rg 'adopcion-reserva-seguridad|reserva-exclusiva-testing|adopcion-reserva-limpieza-pedidos|verificacion-autorizacion-campos|adaptacion-tests-tp4-csrf-graphql'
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
        |
    ... command output truncated for persistence ...
    selección de tests/seguridad.test.ts 4ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-18/CA-25: admite por su propia acreditación la selección de tests/seguridad-sesion-cookies.test.ts 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con otro change en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con capacidad omitida en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con capacidad ampliada en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con capacidad duplicada en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con capacidad incompatible con el archivo en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con otro archivo con el mismo change en la entrada y ante la asignación IPC 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con otro bloque en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con otra revisión en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: rechaza un descriptor con otro perfil en la entrada y ante la asignación IPC 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-18/CA-25: la selección de tests/seguridad-graphql.test.ts no acredita tests/seguridad.test.ts 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-18/CA-25: la selección de tests/seguridad.test.ts no acredita tests/seguridad-sesion-cookies.test.ts 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-18/CA-25: la selección de tests/seguridad-sesion-cookies.test.ts no acredita tests/seguridad.test.ts 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-18/CA-25: una negativa del puerto de carga de tests/seguridad.test.ts impide guarda y carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-18/CA-25: una negativa del puerto de carga de tests/seguridad-sesion-cookies.test.ts impide guarda y carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-18/CA-25: una respuesta IPC positiva para otra revisión no llega al verificador de carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-15/CA-18/CA-25: la desconexión durante la acreditación de carga invalida su confirmación tardía 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: el verificador de carga recibe la asignación congelada pese a cambios en las referencias originales 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: la asignación validada impide sustituir el archivo de la lista validada en el puerto de lanzamiento 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: la asignación validada impide sustituir el descriptor completo en el puerto de lanzamiento 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: una acreditación de seguridad no autoriza el piloto de tests/integration/catalogo-variedades.i… 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: una acreditación de seguridad no autoriza el piloto de tests/pedidos.test.ts 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: una selección calificada no puede reutilizarse por el recorrido historico 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts > CA-16/CA-25: una selección calificada no puede reutilizarse por el recorrido aislado 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro inventario queda sin carga 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo ajeno al grafo queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo omitido queda sin carga 4ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo duplicado queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con la autorización completa de cookies queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra revisión queda sin carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro perfil queda sin carga 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro archivo queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro bloque queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra capacidad queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: emite éxito con todos los casos, padres y roles acreditados 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: el resultado acreditado permanece congelado e independiente del observador 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado omitido en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado duplicado en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado padre omitido en la observación 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol omitido en la observación 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol duplicado en la observación 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-26 incompleto en la observación 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-29 incompleto en la observación 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado homónimo en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado de introspección en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado fallido en la observación 4ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado skip en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado todo en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con criterio ajeno en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con capacidad ajena en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con archivo ajeno en la observación 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con cambio ajeno en la observación 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con otro bloque en la observación 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-15/CA-17/CA-25: la pérdida de vigencia con resultados pendientes impide informar éxito 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: habilita la escucha solo con permiso del mismo canal y alcance 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: acreditar el grafo no habilita la escucha si el canal carece del propósito específico 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha denegada impide escuchar 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha ajena impide escuchar 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha para otro inventario impide escuchar 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha perdida durante la consulta impide escuchar 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida durante la instalación de la guarda impide pedir permiso de escucha 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida después de resolver el permiso y antes de escuchar impide habilitar la escucha 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el alcance no permite volver a pedir ni habilitar la escucha tras perder la reserva 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: la misma continuación no duplica la guarda, la consulta ni la escucha 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario incompleto bloquea escucha y carga en el arranque integral 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario duplicado bloquea escucha y carga en el arranque integral 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: perder la vigencia al completar la escucha bloquea la carga integral 1ms

         Test Files  2 passed (2)
              Tests  108 passed (108)
           Start at  03:54:55
           Duration  887ms (transform 45%, tests 21%, import 20%, setup 13%, worker 2%)

        ✓ • 1.98s

    ## Activity

        $ node node_modules/typescript/bin/tsc --project tsconfig.json; exit $LASTEXITCODE
        ✓ • 6.98s

    ## Activity

        $ node node_modules/typescript/bin/tsc --project tsconfig.vitest.json; exit $LASTEXITCODE
        ✓ • 8.38s

    ## Assistant

    Las dos suites completas pasaron: 108 pruebas, incluidas las integrales. Los positivos completaron la escucha y la carga simuladas, y los negativos llegaron al mecanismo que debían comprobar. Estoy verificando las regresiones de catálogo, pedidos y del bootstrap previo.

    ## Activity

        $ git diff --check; $diff=$LASTEXITCODE; git diff --exit-code c34cc414d9315e59be5d8856eaeb859935f16b6d -- tests/vitest/adopcion-reserva-seguridad.vitest.test.ts; $primero=$LASTEXITCODE; git diff --exit-code HEAD -- tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts; $acreditacion=$LASTEXITCODE; Write-Output "diff_check=$diff primer_red=$primero suite_acreditacion=$acreditacion"; git diff --numstat -- tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts; if ($diff -ne 0 -or $primero -ne 0 -or $acreditacion -ne 0) { exit 1 }
        warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
        diff_check=0 primer_red=0 suite_acreditacion=0
        warning: in the working copy of 'tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
        51    0    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts
        ✓ • 235ms

    ## Activity

        $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; $env:RESERVA_GREEN_REGRESIONES='1'; node node_modules/vitest/vitest.mjs run --config .codex-green-admision-temporal/vitest.config.ts --pool=threads --reporter=verbose -t 'pérdida durante la guarda impide|pérdida durante la carga impide|una solicitud directa con acreditación|deniega (falla 30|CSRF TP4|cookies) sin|el canal de|CA-6: mantiene el arranque|CA-4: el supervisor acredita|CA-2/CA-7: acredita antes|CA-AD-2: prepara|CA-AD-3: si se pierde'; exit $LASTEXITCODE

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

         ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-7: acredita antes de cargar el CA-1 de catálogo «devuelve variedades distintas con descripción» 15ms
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4: obtiene la identidad del participante recién después de adquirir la marca y el bloqueo
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4/CA-13: si el lanzamiento no acredita al proceso, no importa la suite ni retira la marca
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza archivo de Vitest antes de adquirir la marca
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza selección ampliada antes de adquirir la marca
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: el preflight verifica custodia del registro, recursos, esquema y catálogo antes de reservar
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: custodia incompatible rechaza antes de crear la marca o iniciar suite
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: control-ajeno
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: observador-piloto
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5/CA-12: la nueva marca tras el retiro no altera el cierre ni se lee o retira desde el piloto
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-13: cierre incierto conserva la marca propia
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-11/CA-13: drena y propaga el fallo original sin retirar la marca aunque los recursos cierren
         ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: el piloto no ejecuta healthchecks SQL antes de acreditar el aislamiento
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con ningún canal y sin canal delegado
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con una referencia copiada con todos los datos correctos y sin canal delegado
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con señales heredadas de reserva y sin canal delegado
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra ejecución antes de producir efectos
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otro destino antes de producir efectos
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otro proceso antes de producir efectos
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra capacidad antes de producir efectos
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra selección antes de producir efectos
         ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: el supervisor acredita y registra al participante del canal asignado antes de cargar su ruta 60ms
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un canal distinto aunque copie su etiqueta sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un PID desconocido sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un PID reutilizado sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un proceso terminado sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una capacidad no asignada sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otra ejecución con el mismo proceso sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otro destino con el mismo proceso sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otra selección con el mismo proceso sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una reserva sin marca propia sin registrar al participante
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una reserva sin bloqueo vigente sin registrar al participante
         ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego aceptada 3ms
         ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego denegada 1ms
         ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego tardía tras desconexión 1ms
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un canal que ya estaba desconectado sin enviar la solicitud
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo ausente antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo incompatible antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo test solo heredado antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza selección ampliada antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza selección vacía antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza destino explícito distinto antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza destino incompatible heredado antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza precarga heredada en NODE_OPTIONS antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza precarga explícita no autorizada antes de lanzar procesos o importar
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: conserva la selección, el modo y el entorno explícito de cada recorrido
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: conserva la salida fallida del proceso y no reintenta con otra selección
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: el hijo arranca con el entorno explícito y la selección que entrega el padre
         ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: el hijo rechaza un modo incompatible aunque la respuesta del canal sea válida
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-15/CA-25: la pérdida durante la guarda impide solicitar la carga 9ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-15/CA-25: la pérdida durante la carga impide informar éxito del bootstrap 2ms
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza selección ausente antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza archivo desconocido antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza archivo duplicado antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza selección ampliada antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza precarga explícita ajena antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza precarga heredada antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza configuración de destino ajena antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza modo incompatible antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza descubrimiento global antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza runner general antes de llamar al puerto de lanzamiento
         ↓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: rechaza runner de seguridad antes de llamar al puerto de lanzamiento
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: una solicitud directa con acreditación ausente queda sin guarda ni carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: una solicitud directa con acreditación denegada queda sin guarda ni carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: una solicitud directa con acreditación ajena queda sin guarda ni carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: una solicitud directa con acreditación perdida queda sin guarda ni carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-17/CA-25: deniega falla 30 sin change, capacidad de autorización ni inventario de criterios y roles antes de pedir la carga 2ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-18/CA-25: deniega CSRF TP4 sin acreditar su grafo antes de pedir la carga 1ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-18/CA-25: deniega cookies sin acreditar su grafo antes de pedir la carga 2ms
         ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar 10ms
         ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado 3ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: el canal de tests/integration/catalogo-variedades.i… conserva el alcance asignado ante solicitudes directas 448ms
         ✓ tests/vitest/adopcion-reserva-seguridad.vitest.test.ts > CA-16/CA-25: el canal de tests/pedidos.test.ts conserva el alcance asignado ante solicitudes directas 4ms

         Test Files  4 passed (4)
              Tests  18 passed | 58 skipped (76)
           Start at  03:55:16
           Duration  893ms (transform 40%, tests 36%, import 12%, setup 9%, worker 2%)

        ✓ • 1.65s

    ## Reasoning

    **Capturing effect snapshots**

    ## Reasoning

    **Checking current interface**

    ## Activity

        $ $green = Join-Path (Get-Location) '.codex-green-admision-temporal'
            if ((Resolve-Path -LiteralPath $green).Path -ne [IO.Path]::GetFullPath($green)) { throw 'La ruta temporal no coincide' }
            'vitest.config.ts','centinelas.ts' | ForEach-Object { Remove-Item -LiteralPath (Join-Path $green $_) }
            Remove-Item -LiteralPath $green
            if (Test-Path -LiteralPath $green) { throw 'La configuración temporal sigue presente' }
            git diff --check
            $diff=$LASTEXITCODE
            git diff --exit-code c34cc414d9315e59be5d8856eaeb859935f16b6d -- tests/vitest/adopcion-reserva-seguridad.vitest.test.ts
            $primero=$LASTEXITCODE
            git diff --exit-code d662406 -- tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts
            $acreditacion=$LASTEXITCODE
            Write-Output "diff_check=$diff primer_red=$primero suite_acreditacion=$acreditacion"
            git status --short --untracked-files=no
            if ($diff -ne 0 -or $primero -ne 0 -or $acreditacion -ne 0) { exit 1 }
        warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
        diff_check=0 primer_red=0 suite_acreditacion=0
         M scripts/testing/admision-seguridad.ts
         M scripts/testing/bootstrap-reserva.ts
         M tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts
        ✓ • 228ms

    ## Assistant

    **GREEN de admisión reservada verificado con puertos simulados.** Las dos suites focalizadas pasaron completas, incluidas las pruebas integrales. El despacho operativo de seguridad sigue cerrado.

    - [bootstrap-reserva.ts](/D:/Programas/Programas/Programacion%20VI/trabajo-practico-4/scripts/testing/bootstrap-reserva.ts) conecta la acreditación IPC y del grafo con la guarda, el permiso específico, la escucha, la carga y la validación de resultados. El permiso se comprueba en el mismo canal contra toda la asignación y el inventario. Una continuación admite un solo intento de escucha, incluso ante llamadas concurrentes. La pérdida de vigencia bloquea la carga o el éxito según la etapa.
    - [admision-seguridad.ts](/D:/Programas/Programas/Programacion%20VI/trabajo-practico-4/scripts/testing/admision-seguridad.ts) valida cantidad, identidad completa y estado aprobado. Consume cada identidad una sola vez para detectar duplicados y devuelve resultados congelados. La observación aislada reutiliza esta validación. El éxito integral proviene de la carga que ejecuta el propio bootstrap después de la escucha autorizada.
    - [adopcion-reserva-seguridad-inventario.vitest.test.ts](/D:/Programas/Programas/Programacion%20VI/trabajo-practico-4/tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts) incorpora cinco pruebas de regresión sin modificar las aserciones RED.

    | Validación | Resultado | Código de salida |
    |---|---|---:|
    | Suite de acreditación | 26 aprobadas, ninguna omitida | `0` |
    | Suite de inventario, escucha y resultados | 82 aprobadas, ninguna omitida | `0` |
    | Regresiones directas | 18 aprobadas, 58 fuera del filtro | `0` |
    | TypeScript general y de Vitest, `git diff --check` e integridad del primer RED | Correctos | `0` cada uno |

    Los centinelas registraron cero efectos externos. Se mantuvieron `NODE_ENV=test`, el entorno sin `DB_*`, `envFile: false` y la guarda PostgreSQL antes del setup de estado. Retiré la configuración temporal.

    La validación cubre el contrato lógico con puertos simulados. La integración con los registros físicos de C y la acreditación operativa quedan pendientes. No se hicieron commits, push ni PR.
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
    ✓ • 1.71s

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts -TotalCount 170; Get-Content -Encoding UTF8 scripts/testing/admision-seguridad.ts -TotalCount 70
    import net from 'node:net';
    import tls from 'node:tls';
    import dgram from 'node:dgram';
    import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
    import {
      acreditarGrafoParticipante, acreditarParticipante, arrancarParticipante, prepararAdmisionSeguridad,
      type CanalParticipante, type EfectosBootstrap, type SeleccionCalificada, type SolicitudParticipante,
    } from '../../scripts/testing/bootstrap-reserva';
    import type {
      AcreditacionEscuchaSeguridad, AlcanceSeguridad, CasoSeguridad, EvidenciaGrafoSeguridad, ObservarResultadosSeguridad,
      PuertosAdmisionSeguridad, ResultadoCasoSeguridad,
    } from '../../scripts/testing/admision-seguridad';

    const { accesos, bloquear } = vi.hoisted(() => {
      const accesos: string[] = [];
      function bloquear(recurso: string): never {
        accesos.push(recurso);
        throw new Error(`Efecto externo durante la prueba: ${recurso}`);
      }
      return { accesos, bloquear };
    });

    vi.mock('node:child_process', () => {
      const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
        .map(nombre => [nombre, () => bloquear(`node:child_process.${nombre}`)]));
      return { ...metodos, default: metodos };
    });
    vi.mock('../../src/app', () => bloquear('aplicación real'));
    vi.mock('../../src/db', () => bloquear('pool de la aplicación'));
    vi.mock('../../tests/seguridad-graphql.test', () => bloquear('suite histórica de GraphQL'));
    vi.mock('../../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
    vi.mock('../../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));

    beforeEach(() => {
      expect(process.env.NODE_ENV).toBe('test');
      expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
      class Pool { constructor() { bloquear('pg.Pool'); } }
      class Client { constructor() { bloquear('pg.Client'); } }
      vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));
      vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('net.Socket.connect'));
      vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('net.Server.listen'));
      vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
      vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
    });
    afterEach(() => {
      vi.doUnmock('pg');
      expect(accesos).toEqual([]);
    });

    const revision = 'revision-simulada';
    const perfil = 'perfil-simulado';
    const falla30 = {
      cambio: 'verificacion-autorizacion-campos', capacidades: ['autorizacion'],
      archivo: 'tests/seguridad-graphql.test.ts', bloque: 'bloque-simulado-falla-30', revision, perfil,
    };
    const tp4 = {
      cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion'],
      archivo: 'tests/seguridad.test.ts', bloque: 'bloque-simulado-tp4', revision, perfil,
    };
    const cookies = {
      cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
      archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies', revision, perfil,
    };

    function criterio(seleccion: SeleccionCalificada, capacidad: string, criterio: string) {
      const { cambio, archivo, bloque } = seleccion;
      return { cambio, archivo, bloque, capacidad, criterio };
    }

    const inventarioFalla30: readonly CasoSeguridad[] = [
      ...['CA-24', 'CA-25', 'CA-27', 'CA-28'].map(ca => ({ ...criterio(falla30, 'autorizacion', ca), tipo: 'caso' as const })),
      ...['CA-26', 'CA-29'].flatMap(ca => {
        const padre = criterio(falla30, 'autorizacion', ca);
        return [
          { ...padre, tipo: 'padre' as const },
          ...(['MOZO', 'BARISTA', 'ADMIN'] as const).map(rol => ({ ...padre, tipo: 'subcaso' as const, rol })),
        ];
      }),
    ];
    // Ejemplos lógicos para los puertos simulados, sin registrar títulos ni jerarquías físicas de Node.
    const inventarioTp4 = ['CA-66', 'CA-67', 'CA-69', 'CA-70', 'CA-71']
      .map(ca => ({ ...criterio(tp4, 'sesion', ca), tipo: 'caso' as const }));
    const inventarioCookies = [
      { ...criterio(cookies, 'sesion-cookies', 'CA-1'), tipo: 'caso' },
      { ...criterio(cookies, 'sesion-cookies', 'CA-2'), tipo: 'caso' },
      { ...criterio(cookies, 'sesion-cookies', 'CA-3'), tipo: 'caso' },
    ] as const;
    const entorno = { NODE_ENV: 'test', DB_NAME: 'base-simulada' };
    const rechazo = { codigoSalida: 1 } as const;

    function escenario(seleccion: SeleccionCalificada, inventario: readonly CasoSeguridad[]) {
      const participante: SolicitudParticipante = {
        ejecucion: 'ejecucion-simulada', proceso: { pid: 101, inicio: '123' }, modo: 'test',
        destino: { instancia: 'instancia-simulada', base: entorno.DB_NAME },
        capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
      };
      const alcance = { participante, inventario } satisfies AlcanceSeguridad;
      const control = new AbortController();
      const identidadCanal = { etiqueta: 'canal-simulado', desconexion: control.signal };
      const traza: string[] = [];
      const canal = {
        desconexion: control.signal,
        async solicitar(presentada) {
          return acreditarParticipante({
            marcaPropia: true, bloqueoVigente: true, asignado: { ...participante, canal: identidadCanal },
          }, identidadCanal, presentada, {
            estado: () => 'activo', registrar() { traza.push('acreditación IPC'); },
          });
        },
        solicitarEscuchaPrivada: vi.fn<NonNullable<CanalParticipante['solicitarEscuchaPrivada']>>(async () => {
          traza.push('autorizar escucha');
          return { autorizada: true, alcance };
        }),
      } satisfies CanalParticipante;
      const evidencia: EvidenciaGrafoSeguridad = { alcance, modulos: ['entrada-simulada'], actividadNoReservada: [] };
      const admisionSeguridad = {
        inventario, modulosAutorizados: ['entrada-simulada'],
        acreditarGrafo: vi.fn<NonNullable<PuertosAdmisionSeguridad['acreditarGrafo']>>(async () => {
          traza.push('solicitar evidencia del grafo');
          return evidencia;
        }),
        escucharPrivado: vi.fn(async () => { traza.push('escucha simulada'); }),
      } satisfies PuertosAdmisionSeguridad;
      const resultados = inventario.map(caso => ({ caso, resultado: 'aprobado' as const }));
      const efectos = {
        canal, admisionSeguridad,
        instalarGuarda: vi.fn(async () => { traza.push('instalar guarda'); }),
        cargarSuite: vi.fn<EfectosBootstrap['cargarSuite']>(async () => {
          traza.push('cargar y observar');
          return resultados;
        }),
      } satisfies EfectosBootstrap;
      const entrada = { solicitud: participante, entorno };
      const arrancar = (puertos: EfectosBootstrap = efectos) => arrancarParticipante(entrada, puertos);
      const acreditarGrafo = () => acreditarGrafoParticipante(entrada, efectos);
      const prepararAdmision = (puertos: EfectosBootstrap = efectos) => prepararAdmisionSeguridad(entrada, puertos);
      return { alcance, evidencia, resultados, control, traza, efectos, arrancar, acreditarGrafo, prepararAdmision };
    }

    const recorridos = [
      { ca: 'CA-17', seleccion: falla30, inventario: inventarioFalla30 },
      { ca: 'CA-18', seleccion: tp4, inventario: inventarioTp4 },
      { ca: 'CA-18', seleccion: cookies, inventario: inventarioCookies },
    ];

    it.each(recorridos)('$ca/CA-15/CA-25: acredita por separado el grafo de $seleccion.archivo antes de los efectos', async ({ seleccion, inventario }) => {
      const f = escenario(seleccion, inventario);
      const acreditada = await f.acreditarGrafo();

      expect(acreditada).toEqual(f.evidencia);
      expect(f.efectos.admisionSeguridad.acreditarGrafo).toHaveBeenCalledExactlyOnceWith(f.alcance, f.control.signal);
      expect(f.traza).toEqual(['acreditación IPC', 'solicitar evidencia del grafo']);
      expect(f.efectos.canal.solicitarEscuchaPrivada).not.toHaveBeenCalled();
      expect(f.efectos.instalarGuarda).not.toHaveBeenCalled();
      expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    });

    it.each([
      { capacidad: 'crear-pedido', criterios: ['CA-72'] },
      { capacidad: 'imagenes-ruta', criterios: ['CA-73', 'CA-74'] },
      { capacidad: 'administracion', criterios: ['CA-75', 'CA-76'] },
    ])('CA-18/CA-25: $capacidad se acredita sin seleccionar las otras capacidades de TP4', async ({ capacidad, criterios }) => {
      const seleccion = { ...tp4, capacidades: [capacidad] };
      const f = escenario(seleccion, criterios.map(ca => ({ ...criterio(seleccion, capacidad, ca), tipo: 'caso' })));
      expect(await f.acreditarGrafo()).toEqual(f.evidencia);
      expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    });

    it.each([
    import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';

    type IdentidadCriterio = Pick<SeleccionCalificada, 'cambio' | 'archivo' | 'bloque'> & {
      readonly capacidad: string;
      readonly criterio: string;
    };

    export type CasoSeguridad = IdentidadCriterio & (
      | { readonly tipo: 'caso' | 'padre' }
      | { readonly tipo: 'subcaso'; readonly rol: 'MOZO' | 'BARISTA' | 'ADMIN' }
    );

    export interface AlcanceSeguridad {
      readonly participante: SolicitudParticipante;
      readonly inventario: readonly CasoSeguridad[];
    }

    export interface EvidenciaGrafoSeguridad {
      readonly alcance: AlcanceSeguridad;
      readonly modulos: readonly string[];
      readonly actividadNoReservada: readonly (
        'hook-historico' | 'preparacion-global' | 'limpieza-global' | 'solo-dobles'
      )[];
    }

    export type AcreditacionEscuchaSeguridad =
      | { readonly autorizada: true; readonly alcance: AlcanceSeguridad }
      | { readonly autorizada: false };

    export interface ResultadoCasoSeguridad {
      readonly caso: CasoSeguridad;
      readonly resultado: 'aprobado' | 'fallido' | 'skip' | 'todo';
    }

    export type ObservarResultadosSeguridad = (
      alcance: AlcanceSeguridad, vigencia: AbortSignal,
    ) => Promise<readonly ResultadoCasoSeguridad[] | undefined>;

    export interface PuertosAdmisionSeguridad {
      readonly inventario: readonly CasoSeguridad[];
      readonly modulosAutorizados: readonly string[];
      acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
      escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
    }

    interface ContratoSeguridad {
      readonly cambio: string;
      readonly criterios: Readonly<Record<string, readonly string[]>>;
    }

    // Identidades lógicas. El registro físico de Node se acredita por separado.
    const contratos = new Map<string, ContratoSeguridad>([
      ['tests/seguridad-graphql.test.ts', {
        cambio: 'verificacion-autorizacion-campos', criterios: { autorizacion: ['CA-24', 'CA-25', 'CA-27', 'CA-28'] },
      }],
      ['tests/seguridad.test.ts', {
        cambio: 'adaptacion-tests-tp4-csrf-graphql', criterios: {
          sesion: ['CA-66', 'CA-67', 'CA-70', 'CA-71'], 'crear-pedido': ['CA-72'],
          'imagenes-ruta': ['CA-73', 'CA-74'], administracion: ['CA-75', 'CA-76'],
        },
      }],
      ['tests/seguridad-sesion-cookies.test.ts', {
        cambio: 'adaptacion-tests-tp4-csrf-graphql', criterios: { 'sesion-cookies': ['CA-1', 'CA-2', 'CA-3'] },
      }],
    ]);

    export function esArchivoSeguridad(archivo: string): boolean {
      return contratos.has(archivo);
    }

    ✓ • 250ms

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md | Select-Object -Skip 39 -First 62; Get-Content -Encoding UTF8 openspec/changes/adopcion-reserva-seguridad/design.md | Select-Object -Skip 71 -First 10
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
    ### Sesiones, drenaje y cierre

    Mantener `conUsuarioExclusivo(rol, caso, opciones?: Readonly<{ uuid: string }>): Promise<void>` y `{ id, username, password }` en el callback. El UUID externo canónico se conserva íntegro en `fx_<uuid>` y correlaciona recursos. La propiedad exige evidencia adicional de id, username y hash de la creación para la baja del usuario. Las operaciones del fixture pasan por el acceso del proveedor asociado al pool fijado. Preparación, petición, persistencia y limpieza conservan sus propósitos y sus guardas por conexión y despacho. No se permite el fallback al pool histórico en una selección reservada.

    La aplicación real y la fixture comparten proceso y la misma instancia de `src/middleware/sesion.ts`. REST y el contexto GraphQL leen ese módulo. El participante debe poder acreditar la identidad del mapa y observar que una sesión creada por el servidor se retira desde ese mismo mapa, incluso si se pierde la respuesta de login. La coincidencia por id y username permite retirar esas sesiones sin depender de la recepción de la cookie. Identidades discordantes impiden bajas inseguras. Conservar entradas ajenas y revalidar el proveedor y la propiedad antes de la baja parametrizada y de la comprobación posterior de ausencia.

    El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket ni la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

    Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.

    ✓ • 243ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/cierre-reserva.ts | Select-Object -Skip 175 -First 81; Get-Content -Encoding UTF8 scripts/testing/supervisor-piloto-docker.ts | Select-Object -Skip 270 -First 56; rg -n '^it|^test' tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts; node --version; Test-Path node_modules/.bin/vitest.cmd; Test-Path node_modules/.bin/tsc.cmd
    }

    export function crearSupervisorCierre(registro: RegistroCierreReserva): SupervisorCierreReserva {
      const enCurso = new Set<string>();

      async function conMarca(
        solicitada: MarcaPersistente,
        operar: (marca: MarcaPersistente) => Promise<ResultadoCierre>,
      ): Promise<ResultadoCierre> {
        if (!marcaValida(solicitada)) return retenida;
        const marca = copiarMarca(solicitada);
        const clave = JSON.stringify([marca.destino.instancia, marca.destino.base]);
        if (enCurso.has(clave)) return retenida;
        enCurso.add(clave);
        try {
          return await operar(marca);
        } catch {
          return retenida;
        } finally {
          enCurso.delete(clave);
        }
      }

      return {
        drenar(recorrido, plazoMs, puertos) {
          return conMarca(recorrido.marca, async marca => {
            const procesos = [recorrido.hijo, ...recorrido.descendientes];
            if (!procesos.every(identidadValida) || !recorrido.backends.every(identidadValida)) return retenida;
            const esperados = procesos.map(({ pid, inicio }) => ({ pid, inicio }));
            const sesion = puertos.sesion;

            return drenarConPlazo(plazoMs, puertos, async senal => {
              // Cada fase vuelve a comprobar la señal antes y después de ceder el control.
              // Una resolución tardía de un puerto no puede iniciar la siguiente fase.
              async function paso<T>(accion: () => Promise<T>): Promise<T> {
                senal.throwIfAborted();
                const resultado = await accion();
                senal.throwIfAborted();
                return resultado;
              }

              if (!coincideMarca(marca, await paso(() => registro.leer(marca.destino)))) return retenida;
              if (await paso(() => puertos.bloquearTrabajo()) !== 'confirmado') return retenida;

              const [listeners, conexiones, pools, hijo, arbol] = await Promise.all([
                paso(() => puertos.cerrarListeners()), paso(() => puertos.cerrarConexiones()),
                paso(() => puertos.cerrarPools()), paso(() => puertos.cerrarHijo()), paso(() => puertos.cerrarArbol()),
              ]);
              if (listeners !== 'confirmado' || conexiones !== 'confirmado' || pools !== 'confirmado' ||
                  !coincideProceso(esperados[0], hijo) || !arbolConfirmado(esperados, arbol)) return retenida;
              if (!catalogoSinActividad(await paso(() => puertos.inspeccionarCatalogo(marca)))) return retenida;

              if (!coincideMarca(marca, await paso(() => registro.leer(marca.destino)))) return retenida;
              if (await paso(() => sesion.liberarBloqueo(senal)) !== 'confirmado') return retenida;
              if (await paso(() => sesion.cerrar(senal)) !== 'confirmado') return retenida;
              return await paso(() => registro.retirarSiCoincide(marca, senal)) === true ? liberada : retenida;
            });
          });
        },
        recuperar(solicitud, puertos) {
          return conMarca(solicitud.marca, async marca => {
            const { orden } = solicitud;
            if (!identificadorExplicito(orden) || !coincideMarca(marca, await registro.leer(marca.destino))) return retenida;

            const revision = Object.freeze({ marca, orden });
            if (await puertos.autorizar(revision) !== true) return retenida;
            if (!recuperacionAcreditada(marca, await puertos.verificar(revision))) return retenida;
            return await registro.retirarSiCoincide(marca) === true ? liberada : retenida;
          });
        },
      };
    }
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
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:253:it('CA-2/CA-7: acredita antes de cargar el CA-1 de catálogo «devuelve variedades distintas con descripción»', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:267:it('CA-4: obtiene la identidad del participante recién después de adquirir la marca y el bloqueo', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:273:it('CA-4/CA-13: si el lanzamiento no acredita al proceso, no importa la suite ni retira la marca', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:281:it.each([
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:291:it('CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:297:it('CA-2/CA-11: el preflight verifica custodia del registro, recursos, esquema y catálogo antes de reservar', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:305:it('CA-2/CA-11: custodia incompatible rechaza antes de crear la marca o iniciar suite', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:312:it.each(['control-ajeno', 'observador-piloto'])(
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:328:it('CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:340:it('CA-5/CA-12: la nueva marca tras el retiro no altera el cierre ni se lee o retira desde el piloto', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:348:it('CA-13: cierre incierto conserva la marca propia', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:357:it('CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:366:it('CA-11/CA-13: drena y propaga el fallo original sin retirar la marca aunque los recursos cierren', async () => {
    tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts:376:it('CA-2: el piloto no ejecuta healthchecks SQL antes de acreditar el aislamiento', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:181:it('CA-12: espera el cierre del árbol y de los recursos, libera y confirma la sesión antes de retirar la marca', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:241:it.each(recursosPendientes)('CA-13: vencer el plazo con %s pendiente conserva la marca para otra invocación', async (_, recurso, paso) => {
    tests/vitest/reserva-cierre.vitest.test.ts:266:it.each(sinEvidenciaSuficiente)('CA-13: conserva la marca si %s', async (_, controles) => {
    tests/vitest/reserva-cierre.vitest.test.ts:273:it.each(['supervisor', 'bloqueo'] as const)('CA-13: la pérdida de %s retiene la marca aunque otra sesión pueda bloquear', async perdida => {
    tests/vitest/reserva-cierre.vitest.test.ts:298:it('CA-13: una liberación de bloqueo no confirmada impide devolver la sesión y retirar la marca', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:308:it('CA-13: si la sesión de control sigue pendiente al vencer el plazo, no retira la marca', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:325:it('CA-13: un fallo al cerrar la sesión conserva la barrera después de liberar el bloqueo', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:343:it('CA-13: un supervisor sin la marca propia no libera un bloqueo ni retira una marca ajena', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:350:it('CA-13: el retiro atómico conserva un reemplazo creado con el mismo identificador de ejecución', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:390:it('CA-13: otro supervisor puede recuperar la marca persistida tras una caída con autorización y evidencia suficientes', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:412:it('CA-13: el descarte acreditado permite retirar la marca del destino descartado', async () => {
    tests/vitest/reserva-cierre.vitest.test.ts:429:it.each(recuperacionesInsuficientes)('CA-13: rechaza la recuperación si %s aunque haya pasado el plazo', async (_, autorizada, evidencia) => {
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:51:it('CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar', async () => {
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:64:it('CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado', async () => {
    v22.23.3
    True
    True
    ✓ • 308ms

## Activity

    $ Get-Content -Encoding UTF8 tests/usuario-exclusivo.ts -TotalCount 56; Get-Content -Encoding UTF8 scripts/vitest-pg-guard.ts,scripts/vitest-state-setup.ts; rg -n 'centinelas.ts|vi.spyOn\(.*prototype|vi.mock\(' docs/sesiones/ailen-tdd-admision-reserva-seguridad.md | Select-Object -First 22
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
    2413:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:18:vi.mock('node:fs/promises', () => ({ lstat: dobles.lstat }));
    2414:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:19:vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
    2415:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:20:vi.mock('../../scripts/testing/registro-persistente', () => ({ crearRegistroPersistente: dobles.registro }));
    2416:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:21:vi.mock('../../scripts/testing/cierre-reserva', () => ({ crearSupervisorCierre: dobles.cierre }));
    2417:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:22:vi.mock('../../scripts/testing/custodia-registro-piloto', () => ({ crearCustodiaRegistroHostLinux: dobles.custodia }));
    2418:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:23:vi.mock('../../scripts/testing/preflight-piloto-docker', () => ({ crearPreflightPilotoDocker: dobles.preflight }));
    2419:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:24:vi.mock('../../scripts/testing/inspeccion-docker-host', () => ({ inspeccionarDockerHost: dobles.inspeccion }));
    2420:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:25:vi.mock('../../scripts/testing/supervisor-piloto-docker', async importar => ({
    2421:    tests/vitest\reserva-entrada-piloto-docker.vitest.test.ts:29:vi.mock('../../scripts/testing/transporte-comandos-docker', () => ({ crearProyectoComposePiloto: dobles.crearProyecto }));
    2428:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:12:vi.mock('esbuild', () => ({ stop: dobles.detenerEsbuild }));
    2429:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:13:vi.mock('node:child_process', async importar => ({
    2430:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:16:vi.mock('node:fs/promises', async importar => ({
    2431:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:19:vi.mock('node:process', () => ({ platform: 'linux' }));
    2432:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:20:vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
    2433:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:23:vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.sesion }));
    2434:    tests/vitest\reserva-canal-control-piloto.vitest.test.ts:24:vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));
    3699:    vi.mock('esbuild', () => ({ stop: dobles.detenerEsbuild }));
    3700:    vi.mock('node:child_process', async importar => ({
    3703:    vi.mock('node:fs/promises', async importar => ({
    3706:    vi.mock('node:process', () => ({ platform: 'linux' }));
    3707:    vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
    3710:    vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.sesion }));
    ✓ • 311ms

## Reasoning

**Defining optional case lifecycle**

**Evalúo usar ejecutarCaso**

## Reasoning

**Defino el ciclo de cierre**

## Activity

    $ Get-Content tests/usuario-exclusivo.ts -TotalCount 25; Get-Content src/testing/proveedor-conexiones-reservadas.ts -TotalCount 80; Get-Content scripts/testing/admision-seguridad.ts | Select-Object -Skip 64 -First 60; rg -n 'crearSesion\(' src/graphql src/routes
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
      // El bootstrap fija el propÃ³sito de esta entrada. El proveedor no lo deduce del SQL.
      readonly proposito: PropositoOperacion;
      // ConfirmaciÃ³n del participante por el canal activo del bootstrap.
      acreditarParticipante(contexto: ContextoOperaciones): Promise<boolean>;
      adquirir(): Promise<ClienteProveedorReservado>;
    }

    type PropositoFixtureUsuario = 'preparacion' | 'limpieza';
    type DestinoFixtureUsuario = { host: string; port: number; database: string; usuario: string };
    type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];

    export interface ConexionFixtureUsuario {
      query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]): Promise<QueryResult<Fila>>;
    }

    interface AccesoFixtureUsuario {
      conConsultas(
        proposito: PropositoFixtureUsuario,
        entorno: DestinoFixtureUsuario,
        operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
      ): Promise<void>;
      retener(motivo: MotivoRetencion): void;
    }

    let proveedor: { pool: Pool; fixtureUsuario: AccesoFixtureUsuario } | undefined;
    let rutaFijada = false;

    export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
      if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
      proveedor = construirProveedorReservado(instalacion);
    }

    export function fijarProveedorReservado(): Pool | undefined {
      rutaFijada = true;
      return proveedor?.pool;
    }

    export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
      if (!proveedor) return undefined;
      if (!rutaFijada || pool !== proveedor.pool) throw new Error('El pool no corresponde a la reserva de pruebas fijada.');
      return proveedor.fixtureUsuario;
    }

    export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
      return construirProveedorReservado(instalacion).pool;
    }
    ]);

    export function esArchivoSeguridad(archivo: string): boolean {
      return contratos.has(archivo);
    }

    export function contratoCubreSeleccion(seleccion: SeleccionCalificada): boolean {
      const contrato = contratos.get(seleccion.archivo);
      return contrato?.cambio === seleccion.cambio &&
        seleccion.capacidades.every(capacidad => Object.hasOwn(contrato.criterios, capacidad));
    }

    function claveCaso(capacidad: string, criterio: string, tipo: CasoSeguridad['tipo'], rol?: string): string {
      return JSON.stringify([capacidad, criterio, tipo, rol]);
    }

    export function copiarInventarioAutorizado(
      seleccion: SeleccionCalificada, inventario: readonly CasoSeguridad[],
    ): readonly CasoSeguridad[] | undefined {
      const contrato = contratos.get(seleccion.archivo);
      if (!contrato || !contratoCubreSeleccion(seleccion) || !Array.isArray(inventario) || inventario.length === 0) return;

      const requeridos = new Set(seleccion.capacidades.flatMap(capacidad =>
        contrato.criterios[capacidad].map(ca => claveCaso(capacidad, ca, 'caso'))));
      if (seleccion.cambio === 'verificacion-autorizacion-campos') {
        for (const ca of ['CA-26', 'CA-29']) {
          requeridos.add(claveCaso('autorizacion', ca, 'padre'));
          for (const rol of ['MOZO', 'BARISTA', 'ADMIN']) requeridos.add(claveCaso('autorizacion', ca, 'subcaso', rol));
        }
      }
      const aplicableCa69 = seleccion.archivo === 'tests/seguridad.test.ts' && seleccion.capacidades.includes('sesion');
      const vistos = new Set<string>();
      const copia: CasoSeguridad[] = [];
      for (const caso of inventario as readonly CasoSeguridad[]) {
        if (!caso) return;
        const { cambio, archivo, bloque, capacidad, criterio, tipo } = caso;
        if (cambio !== seleccion.cambio || archivo !== seleccion.archivo || bloque !== seleccion.bloque ||
            typeof capacidad !== 'string' || typeof criterio !== 'string') return;
        const rol = 'rol' in caso ? caso.rol : undefined;
        if (tipo === 'subcaso' ? rol !== 'MOZO' && rol !== 'BARISTA' && rol !== 'ADMIN' :
          (tipo !== 'caso' && tipo !== 'padre') || rol !== undefined) return;
        const clave = claveCaso(capacidad, criterio, tipo, rol);
        if (vistos.has(clave) || (!requeridos.delete(clave) && !(aplicableCa69 && clave === claveCaso('sesion', 'CA-69', 'caso')))) return;
        vistos.add(clave);
        const identidad = { cambio, archivo, bloque, capacidad, criterio };
        copia.push(Object.freeze(tipo === 'subcaso' ? { ...identidad, tipo, rol: caso.rol } : { ...identidad, tipo }));
      }
      return requeridos.size === 0 ? Object.freeze(copia) : undefined;
    }

    function retirarCaso(pendientes: CasoSeguridad[], observado: CasoSeguridad): CasoSeguridad | undefined {
      if (!observado || typeof observado !== 'object') return;
      const { cambio, archivo, bloque, capacidad, criterio, tipo } = observado;
      const rol = 'rol' in observado ? observado.rol : undefined;
      const indice = pendientes.findIndex(caso =>
        caso.cambio === cambio && caso.archivo === archivo && caso.bloque === bloque && caso.capacidad === capacidad &&
        caso.criterio === criterio && caso.tipo === tipo && (caso.tipo === 'subcaso' ? caso.rol : undefined) === rol);
      if (indice < 0) return;
      return pendientes.splice(indice, 1)[0];
    }
    src/routes\auth.routes.ts:37:    crearSesion(req, res, {
    ✓ • 623ms

## Activity

    $ Get-Content src/testing/proveedor-conexiones-reservadas.ts | Select-Object -Skip 227 -First 80; Get-Content src/testing/arranque.ts -TotalCount 75; rg -n '^it|^test' tests/vitest/reserva-proveedor-db.vitest.test.ts; rg -n 'function.*[Dd]ifer|Promise.withResolvers' tests/vitest/reserva-cierre.vitest.test.ts
                  causa = error;
                  const rechazo = rechazoConfirmado(error);
                  if (rechazo) return rechazo;
                  throw error;
                }
              };
              const estado = await guarda.ejecutar({ proposito: finalidad, sql, parametros: valores }, {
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

      async function consultaDirecta<Fila extends QueryResultRow>(
        sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
      ): Promise<QueryResult<Fila>> {
        const valores = [...parametros];
        const prestado = await adquirir('pool-directo', propositoFixture);
        return prestado.query<Fila>(sql, valores);
      }

      const fixtureUsuario: AccesoFixtureUsuario = {
        async conConsultas(finalidad, entorno, operar) {
          await acreditar('preparacion', 'limpieza');
          if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
              entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
            throw new Error('Destino de pruebas no autorizado.');
          }
          let faseActiva = true;
          try {
            await operar({
              async query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]) {
                if (!faseActiva) throw new Error('La fase de consultas del usuario de prueba ya finalizÃ³.');
                return consultaDirecta<Fila>(sql, parametros, finalidad);
              },
            });
          } finally {
            faseActiva = false;
          }
          exigirVigencia();
        },
        retener(motivo) {
          if (!barreraRetenida) retenerBarrera(motivo);
        },
      };

      const fachada = Object.assign(new EventEmitter(), {
        async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            throw new Error('La conexiÃ³n reservada requiere SQL y parÃ¡metros mediante promesas.');
          }
          return consultaDirecta<Fila>(sql, parametros);
        },
        async connect() {
    import { verificarPrivilegiosTesting, formatoToken, type ClienteTesting } from './aislamiento';

    export interface EntornoTesting {
      readonly [nombre: string]: string | undefined;
    }

    export interface DependenciasArranqueTesting {
      adquirirCliente(): Promise<ClienteTesting>;
      inicializarBase?(): Promise<void>;
      escribir?(): Promise<void>;
      escuchar(token: string, host: string, claves: ClavesSeed): void | Promise<void>;
    }

    export interface ClavesSeed {
      readonly cliente: string;
      readonly barista: string;
    }

    export function validarEntornoTesting(entorno: EntornoTesting) {
      const { NODE_ENV, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, SESSION_SECRET,
        TEST_RESET_TOKEN, TEST_CLIENT_PASSWORD, TEST_BARISTA_PASSWORD } = entorno;
      if (
        NODE_ENV !== 'test' || (DB_HOST !== '127.0.0.1' && DB_HOST !== 'db-test') ||
        !DB_PORT || !/^\d+$/.test(DB_PORT) || Number(DB_PORT) < 1 || Number(DB_PORT) > 65535 ||
        DB_NAME !== 'origen_test' || DB_USER !== 'origen_test_app' ||
        !DB_PASSWORD?.trim() || !SESSION_SECRET?.trim() || !TEST_CLIENT_PASSWORD?.trim() ||
        !TEST_BARISTA_PASSWORD?.trim() || !TEST_RESET_TOKEN || !formatoToken.test(TEST_RESET_TOKEN) ||
        SESSION_SECRET === TEST_RESET_TOKEN
      ) {
        throw new Error('ConfiguraciÃ³n de pruebas invÃ¡lida.');
      }
      return {
        database: DB_NAME, usuario: DB_USER, host: DB_HOST, token: TEST_RESET_TOKEN,
        claves: { cliente: TEST_CLIENT_PASSWORD, barista: TEST_BARISTA_PASSWORD },
      };
    }

    export async function arrancarServidorTesting(
      entorno: EntornoTesting,
      dependencias: DependenciasArranqueTesting
    ): Promise<void> {
      const { database, usuario, host, token, claves } = validarEntornoTesting(entorno);
      try {
        const cliente = await dependencias.adquirirCliente();
        try {
          await verificarPrivilegiosTesting(cliente, database, usuario);
        } finally {
          cliente.release();
        }
      } catch {
        throw new Error('No se pudo verificar el entorno de pruebas.');
      }
      await dependencias.escuchar(token, host, claves);
    }
    166:it.each(['development', 'test'] as const)('CA-9: sin proveedor conserva el pool habitual en modo %s', async modo => {
    182:it('CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual', async () => {
    189:it.each(['db.query', 'pool.query'] as const)('CA-9: %s devuelve el resultado tipado y conserva los parámetros en el cliente validado', async entrada => {
    207:it('CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT', async () => {
    235:it('CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual', async () => {
    247:it('CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez', async () => {
    265:it('CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual', async () => {
    275:it('CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test', async () => {
    287:it('CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura', async () => {
    25:function diferida<T>() {
    ✓ • 110ms

## Reasoning

**Planning case cleanup port**

## Assistant

La fixture ya conserva el UUID externo y retira las sesiones por id y username, incluso si se pierde la cookie. El bootstrap acredita la escucha privada, pero todavía no vincula el almacén HTTP con la fixture ni espera el trabajo del servidor antes de la baja. Voy a probar ese enlace y el orden de cierre sobre el flujo existente.

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\admision-seguridad.ts
    @@ -1,2 +1,4 @@
     import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';
    +import type { ConfirmacionCierre } from './cierre-reserva';
    +import type { Sesion } from '../../src/tipos';

    @@ -38,2 +40,10 @@

    +export interface HttpCasoSeguridad {
    +  readonly almacenSesiones: ReadonlyMap<string, Sesion>;
    +  cerrarAdmision(): void;
    +  confirmarFinSolicitudes(): Promise<ConfirmacionCierre>;
    +  confirmarFinTrabajoAsociado(): Promise<ConfirmacionCierre>;
    +  limpiarDependencias(): Promise<void>;
    +}
    +
     export interface PuertosAdmisionSeguridad {
    @@ -43,2 +53,3 @@
       escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
    +  abrirCasoHttp?(username: string): HttpCasoSeguridad;
     }

## Reasoning

**Mocking SQL clause tests**

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    import { setImmediate } from 'node:timers/promises';
    import type { Request, Response } from 'express';
    import type { QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import { arrancarParticipante, type EfectosBootstrap, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
    import type { HttpCasoSeguridad } from '../../scripts/testing/admision-seguridad';
    import type { ConfirmacionCierre } from '../../scripts/testing/cierre-reserva';
    import { crearSesion, sesiones } from '../../src/middleware/sesion';
    import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { UsuarioSesion } from '../../src/tipos';
    import { conUsuarioExclusivo } from '../usuario-exclusivo';

    vi.mock('../../src/db', () => ({ pool: Object.freeze({}) }));
    vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({ obtenerAccesoFixtureUsuario: vi.fn() }));
    vi.mock('../../src/testing/arranque', () => ({
      validarEntornoTesting: () => ({ host: '127.0.0.1', database: 'origen_test', usuario: 'origen_test_app' }),
    }));

    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const username = `fx_${uuid}`;
    const ajeno = { id: 3, username: 'usuario-ajeno' };
    const seleccion = {
      cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
      archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies',
      revision: 'revision-simulada', perfil: 'perfil-simulado',
    };
    const inventario = ['CA-1', 'CA-2', 'CA-3'].map(criterio => ({
      cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
      capacidad: 'sesion-cookies', criterio, tipo: 'caso' as const,
    }));
    const entrada: EntradaParticipante = {
      entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
      solicitud: {
        ejecucion: 'ejecucion-simulada', proceso: { pid: 101, inicio: '123' }, modo: 'test',
        destino: { instancia: 'instancia-simulada', base: 'origen_test' },
        capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
      },
    };

    type Identidad = Pick<UsuarioSesion, 'id' | 'username'>;

    function iniciarSesion(identidad: Identidad, cookie: Response['cookie'] = vi.fn()) {
      return crearSesion({ headers: {} } as Request, { cookie } as Response, {
        ...identidad, rol: 'barista', nombre: null,
      });
    }

    function diferida<T>() {
      let resolver!: (valor: T) => void;
      const promesa = new Promise<T>(resolve => { resolver = resolve; });
      return { promesa, resolver };
    }

    beforeEach(() => {
      expect(process.env.NODE_ENV).toBe('test');
      expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
    });
    afterEach(() => sesiones.clear());

    function preparar() {
      const traza: string[] = [];
      const sidAjeno = iniciarSesion(ajeno);
      const sesionAjena = sesiones.get(sidAjeno);
      const retirar = sesiones.delete.bind(sesiones);
      vi.spyOn(sesiones, 'delete').mockImplementation(sid => {
        traza.push(sid === sidAjeno ? 'retirar sesión ajena' : 'retirar sesión propia');
        return retirar(sid);
      });
      let fila: (Identidad & { hash: string }) | undefined;
      const cliente: ConexionFixtureUsuario = {
        async query<R extends QueryResultRow>(texto: string, parametros: unknown[]) {
          const sql = texto.trim().replace(/\s+/g, ' ');
          const [primero, segundo, tercero] = parametros;
          let rows: Identidad[] = [];
          if (sql === 'SELECT id FROM usuarios WHERE username = $1') {
            if (fila?.username === primero && fila) rows = [fila];
          } else if (sql.startsWith('INSERT INTO usuarios ') && primero === username && typeof segundo === 'string') {
            traza.push('alta de usuario');
            fila = { id: 7, username, hash: segundo };
            rows = [fila];
          } else if (sql === 'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2') {
            if (fila && fila.username === primero && fila.hash === segundo) rows = [fila];
          } else if (sql === 'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3' &&
                     fila && fila.id === primero && fila.username === segundo && fila.hash === tercero) {
            traza.push('baja de usuario');
            rows = [fila];
            fila = undefined;
          } else if (sql === 'SELECT id FROM usuarios WHERE id = $1 OR username = $2') {
            if (fila && (fila.id === primero || fila.username === segundo)) rows = [fila];
          } else {
            throw new Error('Operación no prevista por el puerto SQL simulado.');
          }
          return { rows: rows as R[], rowCount: rows.length, command: sql.split(' ', 1)[0], oid: 0, fields: [] };
        },
      };
      const acceso: NonNullable<ReturnType<typeof obtenerAccesoFixtureUsuario>> = {
        async conConsultas(finalidad, _entorno, operar) {
          traza.push(finalidad);
          await operar(cliente);
        },
        retener(motivo) { traza.push(`retener: ${motivo}`); },
      };
      vi.mocked(obtenerAccesoFixtureUsuario).mockReturnValue(acceso);
      return { traza, sidAjeno, sesionAjena, usuarioPresente: () => fila !== undefined };
    }

    function transporte(traza: string[], almacenSesiones = sesiones) {
      const liberarHandler = diferida<void>();
      const liberarAsociado = diferida<void>();
      const finHandler = diferida<ConfirmacionCierre>();
      const finAsociado = diferida<ConfirmacionCierre>();
      const peticionIniciada = diferida<void>();
      const clienteTerminado = diferida<void>();
      let admite = true;
      let trabajo = Promise.resolve();
      const http: HttpCasoSeguridad = {
        almacenSesiones,
        cerrarAdmision() {
          admite = false;
          traza.push('cerrar admisión HTTP');
        },
        confirmarFinSolicitudes: () => finHandler.promesa,
        confirmarFinTrabajoAsociado: () => finAsociado.promesa,
        async limpiarDependencias() { traza.push('limpiar dependencia del caso'); },
      };

      return {
        http, peticionIniciada, liberarHandler, liberarAsociado,
        iniciarLogin(identidad: Identidad) {
          traza.push('iniciar petición');
          iniciarSesion(identidad, vi.fn(() => { traza.push('emitir cookie sin entregarla'); }));
          trabajo = Promise.all([
            liberarHandler.promesa.then(() => {
              traza.push('terminar handler');
              finHandler.resolver('confirmado');
            }),
            liberarAsociado.promesa.then(() => {
              iniciarSesion(identidad);
              traza.push('terminar trabajo asociado');
              finAsociado.resolver('confirmado');
            }),
          ]).then(() => undefined);
          peticionIniciada.resolver();
          return clienteTerminado.promesa;
        },
        perderRespuesta() {
          traza.push('perder respuesta', 'cerrar socket');
          clienteTerminado.resolver();
        },
        forzarCierre() { traza.push('forzar cierre del transporte'); },
        perderEvidencia() {
          traza.push('fin HTTP incierto');
          finHandler.resolver('incierto');
          finAsociado.resolver('incierto');
        },
        nuevaPeticion() {
          traza.push(admite ? 'admitir petición nueva' : 'denegar petición nueva');
          return admite;
        },
        async terminarTrabajoSimulado() {
          liberarHandler.resolver();
          liberarAsociado.resolver();
          await trabajo;
        },
      };
    }

    function ejecutar(
      traza: string[], http: HttpCasoSeguridad, caso: (identidad: Identidad) => Promise<void>,
    ) {
      const falloFixture = vi.fn<(error: unknown) => void>();
      const efectos: EfectosBootstrap = {
        canal: {
          desconexion: new AbortController().signal,
          async solicitar(participante) {
            traza.push('acreditar participante');
            return { aceptada: true, participante };
          },
          async solicitarEscuchaPrivada(alcance) {
            traza.push('autorizar escucha');
            return { autorizada: true, alcance };
          },
        },
        admisionSeguridad: {
          inventario, modulosAutorizados: ['suite-simulada'],
          async acreditarGrafo(alcance) {
            traza.push('acreditar grafo');
            return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] };
          },
          async escucharPrivado() { traza.push('escucha simulada'); },
          abrirCasoHttp(marca) {
            expect(marca).toBe(username);
            traza.push('abrir caso HTTP');
            return http;
          },
        },
        async instalarGuarda() { traza.push('instalar guarda'); },
        async cargarSuite() {
          traza.push('cargar suite simulada');
          try {
            await conUsuarioExclusivo('barista', caso, { uuid });
          } catch (error) {
            falloFixture(error);
            throw error;
          }
          return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
        },
      };
      return { salida: arrancarParticipante(entrada, efectos), falloFixture };
    }

    it('CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso', async () => {
      const { traza } = preparar();
      const discordante = new Map(sesiones);
      const { http } = transporte(traza, discordante);
      const caso = vi.fn(async () => { traza.push('ejecutar caso dependiente'); });
      const { salida } = ejecutar(traza, http, caso);

      expect(discordante).not.toBe(sesiones);
      expect(discordante).toEqual(sesiones);
      expect(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
      expect(caso).not.toHaveBeenCalled();
      expect(traza).not.toContain('preparacion');
      expect(traza).not.toContain('limpieza');
    });

    it('CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login', async () => {
      const { traza, sidAjeno, sesionAjena } = preparar();
      const red = transporte(traza);
      const { salida } = ejecutar(traza, red.http, async identidad => {
        expect(identidad.username).toBe(username);
        await red.iniciarLogin(identidad);
        traza.push('terminar callback');
      });
      const iniciada = await Promise.race([red.peticionIniciada.promesa.then(() => true), salida.then(() => false)]);
      expect(iniciada, traza.join(' → ')).toBe(true);

      try {
        expect([...sesiones.values()].some(({ usuario }) => usuario.username === username)).toBe(true);
        red.perderRespuesta();
        await setImmediate();
        expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → ')).toBeGreaterThan(traza.indexOf('terminar callback'));
        expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        expect.soft(traza, 'Con el handler pendiente').not.toContain('limpieza');
        expect.soft(traza, 'Con el handler pendiente').not.toContain('limpiar dependencia del caso');
        expect.soft(traza, 'Con el handler pendiente').not.toContain('retirar sesión propia');

        red.liberarHandler.resolver();
        await setImmediate();
        expect.soft(traza, 'Con el trabajo asociado pendiente').not.toContain('limpieza');
        expect.soft(traza, 'Con el trabajo asociado pendiente').not.toContain('limpiar dependencia del caso');
      } finally {
        await red.terminarTrabajoSimulado();
      }

      expect.soft(await salida).toMatchObject({ codigoSalida: 0 });
      expect.soft(traza.filter(paso => [
        'terminar handler', 'terminar trabajo asociado', 'limpiar dependencia del caso',
        'retirar sesión propia', 'baja de usuario',
      ].includes(paso)), traza.join(' → ')).toEqual([
        'terminar handler', 'terminar trabajo asociado', 'limpiar dependencia del caso',
        'retirar sesión propia', 'retirar sesión propia', 'baja de usuario',
      ]);
      expect.soft(sesiones).toEqual(new Map([[sidAjeno, sesionAjena]]));
    });

    it('CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original', async () => {
      const { traza, sidAjeno, sesionAjena, usuarioPresente } = preparar();
      const red = transporte(traza);
      const errorOriginal = new Error('El caso perdió la respuesta.');
      const { salida, falloFixture } = ejecutar(traza, red.http, async identidad => {
        await red.iniciarLogin(identidad);
        traza.push('fallar callback');
        throw errorOriginal;
      });
      const iniciada = await Promise.race([red.peticionIniciada.promesa.then(() => true), salida.then(() => false)]);
      expect(iniciada, traza.join(' → ')).toBe(true);

      try {
        red.perderRespuesta();
        await setImmediate();
        red.forzarCierre();
        expect.soft(traza, 'El cierre forzado no habilita la limpieza').not.toContain('limpieza');
        red.perderEvidencia();

        expect.soft(await salida).toEqual({ codigoSalida: 1 });
        const fallo: unknown = falloFixture.mock.calls[0]?.[0];
        expect.soft(fallo, 'El error debe incluir el fallo de drenaje').toBeInstanceOf(AggregateError);
        if (fallo instanceof AggregateError) {
          expect.soft(fallo.errors[0]).toBe(errorOriginal);
          expect.soft(fallo.errors[1]).toBeInstanceOf(Error);
          expect.soft(fallo.errors[1]).toHaveProperty('message', expect.stringMatching(/drenaje|trabajo HTTP/i));
        }
        expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza-pendiente');
        expect.soft(traza).not.toContain('limpiar dependencia del caso');
        expect.soft(traza).not.toContain('retirar sesión propia');
        expect.soft(traza).not.toContain('baja de usuario');
        expect.soft(usuarioPresente()).toBe(true);
        expect.soft([...sesiones.values()].some(({ usuario }) => usuario.username === username)).toBe(true);
        expect.soft(sesiones.get(sidAjeno)).toBe(sesionAjena);
      } finally {
        await red.terminarTrabajoSimulado();
      }
    });

## Reasoning

**Refining test assertions**

## Activity

    $ Get-Content tests/vitest/reserva-proveedor-db.vitest.test.ts -TotalCount 76; Get-Content tests/vitest/reserva-preparacion-pedidos.vitest.test.ts -TotalCount 60; Get-Content tests/vitest/adopcion-reserva-seguridad.vitest.test.ts -TotalCount 75
    import { EventEmitter } from 'node:events';
    import { expect, expectTypeOf, it, vi } from 'vitest';
    import type { PoolConfig, QueryResult, QueryResultRow } from 'pg';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ContextoOperaciones } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado, InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';

    type Fila = { etiqueta: string; cantidad: number };

    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const usuario = 'origen_test_app';
    const contexto: ContextoOperaciones = {
      ejecucion: 'ejecucion-simulada', participante: 'proceso-simulado', destino, ruta, usuario, capacidades: ['peticion'],
    };
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: usuario, session_username: usuario, superuser: false,
      createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };
    const consulta = '/* consulta simulada */ WITH fila AS (SELECT $1 AS etiqueta, $2 AS cantidad) SELECT * FROM fila';
    const parametros = [{ etiqueta: 'dato simulado' }, 7];
    const comandoCommit = '/* confirma la transacciÃ³n simulada */\nCOMMIT';

    function resultado(etiqueta: string): QueryResult<Fila> {
      return {
        rows: [{ etiqueta, cantidad: 7 }], rowCount: 1, command: 'SELECT', oid: 0,
        fields: [
          { name: 'etiqueta', tableID: 0, columnID: 0, dataTypeID: 25, dataTypeSize: -1, dataTypeModifier: -1, format: 'text' },
          { name: 'cantidad', tableID: 0, columnID: 0, dataTypeID: 23, dataTypeSize: 4, dataTypeModifier: -1, format: 'text' },
        ],
      };
    }

    async function preparar(opciones: {
      modo?: 'development' | 'test';
      reservado?: boolean;
      acreditado?: boolean;
      capacidades?: ContextoOperaciones['capacidades'];
      catalogo?: EstadoPrivilegiosTesting;
    } = {}) {
      vi.resetModules();
      const modo = opciones.modo ?? 'test';
      const habitual: string[] = [];
      const eventos: string[] = [];
      const configuraciones: PoolConfig[] = [];
      const envios: { id: string; sql: string; parametros: readonly unknown[] }[] = [];
      const liberaciones: { id: string; descartar: boolean }[] = [];
      const respuestaHabitual = resultado('habitual');
      const respuestaReservada = resultado('reservada');
      const perdida = new AbortController();
      const contextoEfectivo = { ...contexto, capacidades: opciones.capacidades ?? contexto.capacidades };
      let serial = 0;
      let clienteDeCatalogo: string | undefined;
      let autorizado: string | undefined;
      let perderEnComprobacion = false;

      class PoolHabitualSimulado extends EventEmitter {
        constructor(configuracion: PoolConfig) {
          super();
          configuraciones.push(configuracion);
          habitual.push('construir');
        }

        async query(sql: string, valores: readonly unknown[] = []) {
          habitual.push('consultar');
          envios.push({ id: 'habitual', sql, parametros: valores });
          return respuestaHabitual;
        }

        async connect() {
          habitual.push('prestar');
          return {
            query: (sql: string, valores?: readonly unknown[]) => this.query(sql, valores),
            release: () => { habitual.push('devolver'); },
          };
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
    import { EventEmitter } from 'node:events';
    import net from 'node:net';
    import tls from 'node:tls';
    import dgram from 'node:dgram';
    import { PassThrough } from 'node:stream';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import {
      acreditarParticipante, arrancarParticipante, ejecutarEntrada,
      type Acreditacion, type EntradaRunner, type SolicitudParticipante,
    } from '../../scripts/testing/bootstrap-reserva';
    import { capacidadesSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';
    import type { SesionControlVerificable } from '../../scripts/testing/sesion-control';

    const { accesos, bloquear } = vi.hoisted(() => {
      const accesos: string[] = [];
      function bloquear(recurso: string): never {
        accesos.push(recurso);
        throw new Error(`Efecto externo durante la prueba: ${recurso}`);
      }
      return { accesos, bloquear };
    });

    vi.mock('node:child_process', () => {
      const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
        .map(nombre => [nombre, () => bloquear(`node:child_process.${nombre}`)]));
      return { ...metodos, default: metodos };
    });
    vi.mock('../../src/app', () => bloquear('aplicaciÃ³n real'));
    vi.mock('../../src/db', () => bloquear('pool de la aplicaciÃ³n'));
    vi.mock('../../src/config', () => bloquear('configuraciÃ³n de la aplicaciÃ³n'));
    vi.mock('../../tests/seguridad-graphql.test', () => bloquear('suite histÃ³rica de GraphQL'));
    vi.mock('../../tests/seguridad.test', () => bloquear('suite histÃ³rica de seguridad'));
    vi.mock('../../tests/seguridad-sesion-cookies.test', () => bloquear('suite histÃ³rica de cookies'));

    beforeEach(() => {
      accesos.length = 0;
      class Pool { constructor() { bloquear('pg.Pool'); } }
      class Client { constructor() { bloquear('pg.Client'); } }
      vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));
      vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('net.Socket.connect'));
      vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('net.Server.listen'));
      vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
      vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
    });

    afterEach(() => {
      vi.doUnmock('pg');
      expect(accesos).toEqual([]);
    });

    const falla30 = 'tests/seguridad-graphql.test.ts';
    const csrfTp4 = 'tests/seguridad.test.ts';
    const cookies = 'tests/seguridad-sesion-cookies.test.ts';
    const solicitud: SolicitudParticipante = {
      ejecucion: 'ejecucion-simulada', destino: { instancia: 'instancia-simulada', base: 'base-simulada' },
      proceso: { pid: 101, inicio: '123' }, modo: 'test', seleccion: ['suite-simulada.ts'],
      capacidades: ['leer', 'preparar', 'escuchar'],
    };
    const entorno = { NODE_ENV: 'test', DB_NAME: solicitud.destino.base };
    const rechazo = { codigoSalida: 1 };

    function prepararBootstrap(asignada = solicitud) {
      const perdido = new AbortController();
      const traza: string[] = [];
      const canal = {
        etiqueta: 'canal-simulado', desconexion: perdido.signal,
        solicitar: vi.fn(async (presentada: SolicitudParticipante): Promise<Acreditacion> => {
          const respuesta = acreditarParticipante({
            marcaPropia: true, bloqueoVigente: true, asignado: { ...asignada, canal },
          }, canal, presentada, { estado: () => 'activo', registrar() {} });
          if (respuesta.aceptada) traza.push('acreditaciÃ³n IPC');
          return respuesta;
        }),
      };
    ✓ • 97ms

## Activity

    $ rg -n -A55 -B15 'envFile: false' docs/sesiones/ailen-tdd-admision-reserva-seguridad.md | Select-Object -Last 95; git status --short --untracked-files=no; git log --all -5 --oneline --grep='203'
    19407-        if (registro.estado(participante.proceso) !== 'activo' || canalObservado.desconexion?.aborted) {
    19408-          return { aceptada: false };
    19409-        }
    19410-        registro.registrar(participante);
    --
    19988-    +    expect(await f.arrancar()).toEqual(rechazo);
    19989-    +    expect(f.efectos.admisionSeguridad.escucharPrivado).toHaveBeenCalledExactlyOnceWith(f.alcance);
    19990-    +    expect(f.efectos.cargarSuite).not.toHaveBeenCalled();
    19991-    +  });
    19992-     });
    19993-
    19994-## Activity
    19995-
    19996-    $ $green = Join-Path (Get-Location) '.codex-green-admision-temporal'
    19997-        if (Test-Path -LiteralPath $green) { throw 'El directorio temporal ya existe' }
    19998-        New-Item -ItemType Directory -Path $green | Out-Null
    19999-        @'
    20000-        import { mergeConfig } from 'vitest/config';
    20001-        import base from '../vitest.config';
    20002-
    20003:        const config = mergeConfig(base, { envFile: false, test: { setupFiles: [__dirname + '/centinelas.ts'] } });
    20004-        const archivos = process.env.RESERVA_GREEN_REGRESIONES === '1'
    20005-          ? ['adopcion-reserva-seguridad', 'reserva-bootstrap', 'reserva-supervisor-piloto-docker', 'reserva-preparacion-pedidos']
    20006-          : ['adopcion-reserva-seguridad-acreditacion', 'adopcion-reserva-seguridad-inventario'];
    20007-        export default {
    20008-          ...config,
    20009-          test: {
    20010-            ...config.test,
    20011-            include: archivos.map(nombre => 'tests/vitest/' + nombre + '.vitest.test.ts'),
    20012-          },
    20013-        };
    20014-        '@ | Set-Content -Encoding utf8 -LiteralPath (Join-Path $green 'vitest.config.ts')
    20015-        @'
    20016-        import net from 'node:net';
    20017-        import tls from 'node:tls';
    20018-        import dgram from 'node:dgram';
    20019-        import { afterEach, beforeEach, expect, vi } from 'vitest';
    20020-
    20021-        const { intentos, bloquear } = vi.hoisted(() => {
    20022-          const intentos: string[] = [];
    20023-          function bloquear(efecto: string): never {
    20024-            intentos.push(efecto);
    20025-            throw new Error('Efecto fuera de los puertos simulados: ' + efecto);
    20026-          }
    20027-          return { intentos, bloquear };
    20028-        });
    20029-        vi.mock('node:child_process', () => {
    20030-          const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
    20031-            .map(nombre => [nombre, () => bloquear(nombre)]));
    20032-          return { ...metodos, default: metodos };
    20033-        });
    20034-        vi.mock('../src/app', () => bloquear('aplicación real'));
    20035-        vi.mock('../src/db', () => bloquear('pool de la aplicación'));
    20036-        class Pool { constructor() { bloquear('pg.Pool'); } }
    20037-        class Client { constructor() { bloquear('pg.Client'); } }
    20038-        vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));
    20039-        beforeEach(() => {
    20040-          expect(process.env.NODE_ENV).toBe('test');
    20041-          expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
    20042-          vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('Socket.connect'));
    20043-          vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('Server.listen'));
    20044-          vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
    20045-          vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
    20046-          vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
    20047-        });
    20048-        afterEach(() => expect(intentos).toEqual([]));
    20049-        '@ | Set-Content -Encoding utf8 -LiteralPath (Join-Path $green 'centinelas.ts')
    20050-    ✓ • 74ms
    20051-
    20052-## Activity
    20053-
    20054-    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; $env:RESERVA_GREEN_REGRESIONES='0'; node node_modules/vitest/vitest.mjs run --config .codex-green-admision-temporal/vitest.config.ts --pool=threads --reporter=verbose; exit $LASTEXITCODE
    20055-
    20056-     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    20057-
    20058-     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-graphql.test.ts antes de los efectos 19ms
    --
    20320-## Assistant
    20321-
    20322-**GREEN de admisión reservada verificado con puertos simulados.** Las dos suites focalizadas pasaron completas, incluidas las pruebas integrales. El despacho operativo de seguridad sigue cerrado.
    20323-
    20324-- [bootstrap-reserva.ts](/D:/Programas/Programas/Programacion%20VI/trabajo-practico-4/scripts/testing/bootstrap-reserva.ts) conecta la acreditación IPC y del grafo con la guarda, el permiso específico, la escucha, la carga y la validación de resultados. El permiso se comprueba en el mismo canal contra toda la asignación y el inventario. Una continuación admite un solo intento de escucha, incluso ante llamadas concurrentes. La pérdida de vigencia bloquea la carga o el éxito según la etapa.
    20325-- [admision-seguridad.ts](/D:/Programas/Programas/Programacion%20VI/trabajo-practico-4/scripts/testing/admision-seguridad.ts) valida cantidad, identidad completa y estado aprobado. Consume cada identidad una sola vez para detectar duplicados y devuelve resultados congelados. La observación aislada reutiliza esta validación. El éxito integral proviene de la carga que ejecuta el propio bootstrap después de la escucha autorizada.
    20326-- [adopcion-reserva-seguridad-inventario.vitest.test.ts](/D:/Programas/Programas/Programacion%20VI/trabajo-practico-4/tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts) incorpora cinco pruebas de regresión sin modificar las aserciones RED.
    20327-
    20328-| Validación | Resultado | Código de salida |
    20329-|---|---|---:|
    20330-| Suite de acreditación | 26 aprobadas, ninguna omitida | `0` |
    20331-| Suite de inventario, escucha y resultados | 82 aprobadas, ninguna omitida | `0` |
    20332-| Regresiones directas | 18 aprobadas, 58 fuera del filtro | `0` |
    20333-| TypeScript general y de Vitest, `git diff --check` e integridad del primer RED | Correctos | `0` cada uno |
    20334-
    20335:Los centinelas registraron cero efectos externos. Se mantuvieron `NODE_ENV=test`, el entorno sin `DB_*`, `envFile: false` y la guarda PostgreSQL antes del setup de estado. Retiré la configuración temporal.
    20336-
    20337-La validación cubre el contrato lógico con puertos simulados. La integración con los registros físicos de C y la acreditación operativa quedan pendientes. No se hicieron commits, push ni PR.
     M scripts/testing/admision-seguridad.ts
    ea4ea13 docs: registrar aprobacion de adopcion reservada de seguridad PR 203
    bd7b6a9 Merge pull request #203 from AndresAguay0/spec/adopcion-reserva-seguridad
    ✓ • 712ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    @@ -75,3 +75,3 @@
           if (sql === 'SELECT id FROM usuarios WHERE username = $1') {
    -        if (fila?.username === primero && fila) rows = [fila];
    +        if (fila && fila.username === primero) rows = [fila];
           } else if (sql.startsWith('INSERT INTO usuarios ') && primero === username && typeof segundo === 'string') {
    @@ -218,4 +218,4 @@

    -  expect(discordante).not.toBe(sesiones);
    -  expect(discordante).toEqual(sesiones);
    +  expect(discordante === sesiones).toBe(false);
    +  expect(discordante.get([...sesiones.keys()][0]) === [...sesiones.values()][0]).toBe(true);
       expect(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
    @@ -263,3 +263,4 @@
       ]);
    -  expect.soft(sesiones).toEqual(new Map([[sidAjeno, sesionAjena]]));
    +  expect.soft(sesiones.size).toBe(1);
    +  expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
     });
    @@ -299,3 +300,3 @@
         expect.soft([...sesiones.values()].some(({ usuario }) => usuario.username === username)).toBe(true);
    -    expect.soft(sesiones.get(sidAjeno)).toBe(sesionAjena);
    +    expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
       } finally {

## Activity

    $ $rutaRed = Join-Path (Get-Location) '.codex-red-ciclo-temporal'
        if (Test-Path -LiteralPath $rutaRed) { throw 'Ya existe la ruta temporal.' }
        New-Item -ItemType Directory -Path $rutaRed | Out-Null
        @'
        import base from '../vitest.config';
        import { resolve } from 'node:path';

        export default {
          ...base,
          envFile: false,
          test: {
            ...base.test,
            setupFiles: [...base.test.setupFiles, resolve(__dirname, 'centinelas.ts')],
          },
        };
        '@ | Set-Content -Encoding utf8 -LiteralPath (Join-Path $rutaRed 'vitest.config.ts')
        @'
        import net from 'node:net';
        import tls from 'node:tls';
        import dgram from 'node:dgram';
        import { afterAll, beforeEach, expect, vi } from 'vitest';

        const { intentos, bloquear } = vi.hoisted(() => {
          const intentos: string[] = [];
          function bloquear(efecto: string): never {
            intentos.push(efecto);
            throw new Error('Efecto fuera de los puertos simulados: ' + efecto);
          }
          return { intentos, bloquear };
        });
        vi.mock('node:child_process', () => {
          const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
            .map(metodo => [metodo, () => bloquear(metodo)]));
          return { ...metodos, default: metodos };
        });
        vi.mock('../src/app', () => bloquear('aplicación'));
        vi.mock('../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));
        vi.mock('../tests/seguridad-graphql.test', () => bloquear('suite histórica GraphQL'));
        vi.mock('../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
        class Pool { constructor() { bloquear('pg.Pool'); } }
        class Client { constructor() { bloquear('pg.Client'); } }
        vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));

        beforeEach(() => {
          expect(process.env.NODE_ENV).toBe('test');
          expect(Object.keys(process.env).some(clave => /^DB_/i.test(clave))).toBe(false);
          vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('Socket.connect'));
          vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('Server.listen'));
          vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
          vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
          vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
        });
        afterAll(() => {
          console.info('centinelas: ' + intentos.length + ' efectos externos');
          expect(intentos).toEqual([]);
        });
        '@ | Set-Content -Encoding utf8 -LiteralPath (Join-Path $rutaRed 'centinelas.ts')
    ✓ • 51ms

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-red-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso 382ms
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → ejecutar caso dependiente → limpieza → baja de usuario: expected { codigoSalida: +0, …(1) } to deeply equal { codigoSalida: 1 }
     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login 352ms
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario: expected -1 to be greater than 12
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva: expected true to be false // Object.is equality
       → Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
       → Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'retirar sesión propia'
       → Con el trabajo asociado pendiente: expected [ 'acreditar participante', …(17) ] to not include 'limpieza'
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva → terminar handler → terminar trabajo asociado: expected [ 'retirar sesión propia', …(3) ] to deeply equal [ 'terminar handler', …(5) ]
       → expected 2 to be 1 // Object.is equality
    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    centinelas: 0 efectos externos

     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original 348ms
       → El cierre forzado no habilita la limpieza: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
       → El error debe incluir el fallo de drenaje: expected Error: El caso perdió la respuesta. to be an instance of AggregateError
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → fallar callback → limpieza → retirar sesión propia → baja de usuario → forzar cierre del transporte → fin HTTP incierto: expected [ 'acreditar participante', …(17) ] to include 'retener: limpieza-pendiente'
       → expected [ 'acreditar participante', …(17) ] to not include 'retirar sesión propia'
       → expected [ 'acreditar participante', …(17) ] to not include 'baja de usuario'
       → expected false to be true // Object.is equality
       → expected false to be true // Object.is equality

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → ejecutar caso dependiente → limpieza → baja de usuario: expected { codigoSalida: +0, …(1) } to deeply equal { codigoSalida: 1 }

    - Expected
    + Received

      {
    -   "codigoSalida": 1,
    +   "codigoSalida": 0,
    +   "resultados": [
    +     {
    +       "caso": {
    +         "archivo": "tests/seguridad-sesion-cookies.test.ts",
    +         "bloque": "bloque-simulado-cookies",
    +         "cambio": "adaptacion-tests-tp4-csrf-graphql",
    +         "capacidad": "sesion-cookies",
    +         "criterio": "CA-1",
    +         "tipo": "caso",
    +       },
    +       "resultado": "aprobado",
    +     },
    +     {
    +       "caso": {
    +         "archivo": "tests/seguridad-sesion-cookies.test.ts",
    +         "bloque": "bloque-simulado-cookies",
    +         "cambio": "adaptacion-tests-tp4-csrf-graphql",
    +         "capacidad": "sesion-cookies",
    +         "criterio": "CA-2",
    +         "tipo": "caso",
    +       },
    +       "resultado": "aprobado",
    +     },
    +     {
    +       "caso": {
    +         "archivo": "tests/seguridad-sesion-cookies.test.ts",
    +         "bloque": "bloque-simulado-cookies",
    +         "cambio": "adaptacion-tests-tp4-csrf-graphql",
    +         "capacidad": "sesion-cookies",
    +         "criterio": "CA-3",
    +         "tipo": "caso",
    +       },
    +       "resultado": "aprobado",
    +     },
    +   ],
      }

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:221:43
        219|   expect(discordante === sesiones).toBe(false);
        220|   expect(discordante.get([...sesiones.keys()][0]) === [...sesiones.val…
        221|   expect(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
           |                                           ^
        222|   expect(caso).not.toHaveBeenCalled();
        223|   expect(traza).not.toContain('preparacion');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario: expected -1 to be greater than 12
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:242:75
        240|     red.perderRespuesta();
        241|     await setImmediate();
        242|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
           |                                                                           ^
        243|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva: expected true to be false // Object.is equality

    - Expected
    + Received

    - false
    + true

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:243:57
        241|     await setImmediate();
        242|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
        243|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
           |                                                         ^
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        245|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:244:56
        242|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
        243|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
           |                                                        ^
        245|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('reti…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'retirar sesión propia'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:246:56
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        245|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('reti…
           |                                                        ^
        247|
        248|     red.liberarHandler.resolver();

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el trabajo asociado pendiente: expected [ 'acreditar participante', …(17) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:250:65
        248|     red.liberarHandler.resolver();
        249|     await setImmediate();
        250|     expect.soft(traza, 'Con el trabajo asociado pendiente').not.toCont…
           |                                                                 ^
        251|     expect.soft(traza, 'Con el trabajo asociado pendiente').not.toCont…
        252|   } finally {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva → terminar handler → terminar trabajo asociado: expected [ 'retirar sesión propia', …(3) ] to deeply equal [ 'terminar handler', …(5) ]

    - Expected
    + Received

      [
    +   "retirar sesión propia",
    +   "baja de usuario",
        "terminar handler",
        "terminar trabajo asociado",
    -   "limpiar dependencia del caso",
    -   "retirar sesión propia",
    -   "retirar sesión propia",
    -   "baja de usuario",
      ]

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:260:41
        258|     'terminar handler', 'terminar trabajo asociado', 'limpiar dependen…
        259|     'retirar sesión propia', 'baja de usuario',
        260|   ].includes(paso)), traza.join(' → ')).toEqual([
           |                                         ^
        261|     'terminar handler', 'terminar trabajo asociado', 'limpiar dependen…
        262|     'retirar sesión propia', 'retirar sesión propia', 'baja de usuario…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: expected 2 to be 1 // Object.is equality

    - Expected
    + Received

    - 1
    + 2

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:264:30
        262|     'retirar sesión propia', 'retirar sesión propia', 'baja de usuario…
        263|   ]);
        264|   expect.soft(sesiones.size).toBe(1);
           |                              ^
        265|   expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
        266| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: El cierre forzado no habilita la limpieza: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:284:73
        282|     await setImmediate();
        283|     red.forzarCierre();
        284|     expect.soft(traza, 'El cierre forzado no habilita la limpieza').no…
           |                                                                         ^
        285|     red.perderEvidencia();
        286|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: El error debe incluir el fallo de drenaje: expected Error: El caso perdió la respuesta. to be an instance of AggregateError
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:289:69
        287|     expect.soft(await salida).toEqual({ codigoSalida: 1 });
        288|     const fallo: unknown = falloFixture.mock.calls[0]?.[0];
        289|     expect.soft(fallo, 'El error debe incluir el fallo de drenaje').to…
           |                                                                     ^
        290|     if (fallo instanceof AggregateError) {
        291|       expect.soft(fallo.errors[0]).toBe(errorOriginal);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → fallar callback → limpieza → retirar sesión propia → baja de usuario → forzar cierre del transporte → fin HTTP incierto: expected [ 'acreditar participante', …(17) ] to include 'retener: limpieza-pendiente'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:295:43
        293|       expect.soft(fallo.errors[1]).toHaveProperty('message', expect.st…
        294|     }
        295|     expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza…
           |                                           ^
        296|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        297|     expect.soft(traza).not.toContain('retirar sesión propia');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected [ 'acreditar participante', …(17) ] to not include 'retirar sesión propia'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:297:28
        295|     expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza…
        296|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        297|     expect.soft(traza).not.toContain('retirar sesión propia');
           |                            ^
        298|     expect.soft(traza).not.toContain('baja de usuario');
        299|     expect.soft(usuarioPresente()).toBe(true);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[12/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected [ 'acreditar participante', …(17) ] to not include 'baja de usuario'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:298:28
        296|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        297|     expect.soft(traza).not.toContain('retirar sesión propia');
        298|     expect.soft(traza).not.toContain('baja de usuario');
           |                            ^
        299|     expect.soft(usuarioPresente()).toBe(true);
        300|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[13/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected false to be true // Object.is equality

    - Expected
    + Received

    - true
    + false

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:299:36
        297|     expect.soft(traza).not.toContain('retirar sesión propia');
        298|     expect.soft(traza).not.toContain('baja de usuario');
        299|     expect.soft(usuarioPresente()).toBe(true);
           |                                    ^
        300|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…
        301|     expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[14/15]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected false to be true // Object.is equality

    - Expected
    + Received

    - true
    + false

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:300:94
        298|     expect.soft(traza).not.toContain('baja de usuario');
        299|     expect.soft(usuarioPresente()).toBe(true);
        300|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…
           |                                                                                              ^
        301|     expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
        302|   } finally {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/15]⎯


     Test Files  1 failed (1)
          Tests  3 failed (3)
       Start at  04:09:08
       Duration  2.30s (tests 57%, import 19%, transform 19%, setup 5%, worker 1%)

    ✗ (1) • 3.31s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.json; exit $LASTEXITCODE
    ✓ • 6.55s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.vitest.json; exit $LASTEXITCODE
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts(93,22): error TS2352: Conversion of type 'Identidad[]' to type 'R[]' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
      Type 'Identidad' is not comparable to type 'R'.
        'Identidad' is assignable to the constraint of type 'R', but 'R' could be instantiated with a different subtype of constraint 'QueryResultRow'.
          Type 'UsuarioSesion[P]' is not comparable to type 'R[P]'.
            Type 'UsuarioSesion' is not comparable to type 'R'.
              'UsuarioSesion' is assignable to the constraint of type 'R', but 'R' could be instantiated with a different subtype of constraint 'QueryResultRow'.
                Type 'Usuario[P]' is not comparable to type 'R[P]'.
                  Type 'Usuario' is not comparable to type 'R'.
                    'Usuario' is assignable to the constraint of type 'R', but 'R' could be instantiated with a different subtype of constraint 'QueryResultRow'.
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts(131,32): error TS2345: Argument of type 'Mock<() => void>' is not assignable to parameter of type '{ (name: string, val: string, options: CookieOptions): Response<any, Record<string, any>>; (name: string, val: any, options: CookieOptions): Response<...>; (name: string, val: any): Response<...>; } | undefined'.
      Type 'Mock<() => void>' is not assignable to type '{ (name: string, val: string, options: CookieOptions): Response<any, Record<string, any>>; (name: string, val: any, options: CookieOptions): Response<...>; (name: string, val: any): Response<...>; }'.
        Type 'void' is not assignable to type 'Response<any, Record<string, any>>'.
    ✗ (2) • 8.08s

## Reasoning

**Refining forced-close tests**

## Activity

    $ rg -n 'stubEnv|process.env|^it|^test|^vi.mock' tests/vitest/usuario-exclusivo.vitest.test.ts tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts | Select-Object -First 105; git merge-base --is-ancestor bd7b6a9 HEAD; exit $LASTEXITCODE
    tests/vitest/reserva-proveedor-db.vitest.test.ts:166:it.each(['development', 'test'] as const)('CA-9: sin proveedor conserva el pool habitual en modo %s', async modo => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:168:  vi.stubEnv('NODE_ENV', modo);
    tests/vitest/reserva-proveedor-db.vitest.test.ts:169:  vi.stubEnv('TEST_RESERVA', '1');
    tests/vitest/reserva-proveedor-db.vitest.test.ts:182:it('CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual', async () => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:189:it.each(['db.query', 'pool.query'] as const)('CA-9: %s devuelve el resultado tipado y conserva los parámetros en el cliente validado', async entrada => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:207:it('CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT', async () => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:235:it('CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual', async () => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:247:it('CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez', async () => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:265:it('CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual', async () => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:275:it('CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test', async () => {
    tests/vitest/reserva-proveedor-db.vitest.test.ts:276:  vi.stubEnv('NODE_ENV', 'test');
    tests/vitest/reserva-proveedor-db.vitest.test.ts:277:  vi.stubEnv('TEST_RESERVA', '1');
    tests/vitest/reserva-proveedor-db.vitest.test.ts:287:it('CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:5:vi.mock('bcryptjs', () => ({ default: { hash: async () => 'hash-simulado' } }));
    tests/vitest/usuario-exclusivo.vitest.test.ts:17:vi.mock('../../src/db', () => ({ query: dobles.query, pool: { options: dobles.destino, connect: dobles.connect } }));
    tests/vitest/usuario-exclusivo.vitest.test.ts:18:vi.mock('../../src/testing/arranque', () => ({ validarEntornoTesting: dobles.validar }));
    tests/vitest/usuario-exclusivo.vitest.test.ts:19:vi.mock('../../src/testing/aislamiento', () => ({ verificarPrivilegiosTesting: dobles.verificar }));
    tests/vitest/usuario-exclusivo.vitest.test.ts:24:  vi.stubEnv('DB_PORT', String(dobles.destino.port));
    tests/vitest/usuario-exclusivo.vitest.test.ts:89:it('CA-71: una colisión no autoriza actualizar ni retirar al usuario previo', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:101:it('CA-71/CA-72: dos casos superpuestos conservan identidades independientes', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:114:it.each(['validar', 'verificar'] as const)('CA-2/CA-4: rechazo de %s antes de escribir', async guarda => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:127:it('CA-5: cada escritura usa la conexión validada, con hash e id devuelto al insertar', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:152:it('CA-4/CA-5: si se revocan privilegios durante el caso, la limpieza no escribe', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:167:it('CA-71: la limpieza cubre un alta exclusiva que pierde la respuesta', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:178:it('CA-71: sin respuesta y con dos candidatos conserva ambos y reporta la ambigüedad', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:195:it('CA-71: si el id conserva otro username, falla sin borrar', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:206:it('CA-71: si el nombre pasa a otro id, falla sin borrar', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:217:it('CA-72: ante fallo del caso limpia y confirma la ausencia por relectura', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:225:it('CA-72: falla si la baja informa éxito pero queda el usuario', async () => {
    tests/vitest/usuario-exclusivo.vitest.test.ts:232:it('CA-72: conserva el error original junto al de limpieza', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:65:vi.mock('pg', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:74:vi.mock('node:crypto', async importOriginal => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:79:vi.mock('bcryptjs', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:83:vi.mock('../../src/db', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:90:vi.mock('../../src/testing/arranque', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:94:vi.mock('../../src/testing/aislamiento', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:141:  vi.stubEnv('DB_PORT', '5432');
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:329:it('CA-14: dos fixtures superpuestos mantienen sus identidades', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:356:it('CA-15: usa el UUID exacto, rol, hash e id', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:381:it.each([
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:410:it('CA-17: rechaza colisión previa sin modificar la fila', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:430:it('CA-17: carrera después de lectura previa produce 23505', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:456:it.each(['hash', 'id', 'contradicción'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:486:it('CA-19: recupera alta sin respuesta por username y hash propios', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:504:it.each(['ambiguo', 'propietarioAusente'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:527:it.each(['entorno', 'pool', 'cliente', 'privilegios'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:561:it('CA-20: valida cada cliente antes de escribir', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:587:it('CA-20: revocación posterior al alta impide la baja', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:607:it.each([false, true])(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:634:it.each(['residuo', 'bajaCero'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:650:it('CA-22: conserva error ordinario y error de limpieza en orden', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:668:it('CA-22: sanea errores del driver durante alta y limpieza', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:693:it('CA-22: sanea el error del driver durante la baja', async () => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:23:vi.mock('node:child_process', () => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:28:vi.mock('../../src/app', () => bloquear('aplicación real'));
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:29:vi.mock('../../src/db', () => bloquear('pool de la aplicación'));
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:30:vi.mock('../../tests/seguridad-graphql.test', () => bloquear('suite histórica de GraphQL'));
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:31:vi.mock('../../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:32:vi.mock('../../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:35:  expect(process.env.NODE_ENV).toBe('test');
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:36:  expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:147:it.each(recorridos)('$ca/CA-15/CA-25: acredita por separado el grafo de $seleccion.archivo antes de los efectos', async ({ seleccion, inventario }) => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:159:it.each([
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:170:it.each([
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:185:it('CA-16/CA-25: congela el registro antes de esperar IPC y acredita una copia independiente de la evidencia', async () => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:212:it.each(recorridos)('$ca/CA-15/CA-25: admite el grafo acreditado de $seleccion.archivo y entrega sus resultados', async ({ seleccion, inventario }) => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:240:it.each(inventariosIncorrectos)('CA-17/CA-25: una selección de falla 30 con $motivo queda sin carga', async ({ inventario }) => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:250:it.each(recorridos.slice(1).flatMap(recorrido => actividadExcluida.map(actividad => ({ ...recorrido, actividad }))))(
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:290:it.each(discrepancias)('CA-16/CA-18/CA-25: la evidencia con %s queda sin carga', async (_, evidencia) => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:299:it('CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana', async () => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:310:it('CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga', async () => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:325:it('CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión', async () => {
    tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts:338:it('CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga', async () => {
    ✓ • 100ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    @@ -41,3 +41,3 @@

    -function iniciarSesion(identidad: Identidad, cookie: Response['cookie'] = vi.fn()) {
    +function iniciarSesion(identidad: Identidad, cookie: () => void = () => {}) {
       return crearSesion({ headers: {} } as Request, { cookie } as Response, {
    @@ -92,3 +92,3 @@
           }
    -      return { rows: rows as R[], rowCount: rows.length, command: sql.split(' ', 1)[0], oid: 0, fields: [] };
    +      return { rows: rows as unknown as R[], rowCount: rows.length, command: sql.split(' ', 1)[0], oid: 0, fields: [] };
         },
    @@ -130,3 +130,3 @@
           traza.push('iniciar petición');
    -      iniciarSesion(identidad, vi.fn(() => { traza.push('emitir cookie sin entregarla'); }));
    +      iniciarSesion(identidad, () => { traza.push('emitir cookie sin entregarla'); });
           trabajo = Promise.all([
    @@ -212,3 +212,3 @@
     it('CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso', async () => {
    -  const { traza } = preparar();
    +  const { traza, sidAjeno, sesionAjena } = preparar();
       const discordante = new Map(sesiones);
    @@ -219,7 +219,7 @@
       expect(discordante === sesiones).toBe(false);
    -  expect(discordante.get([...sesiones.keys()][0]) === [...sesiones.values()][0]).toBe(true);
    -  expect(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
    -  expect(caso).not.toHaveBeenCalled();
    -  expect(traza).not.toContain('preparacion');
    -  expect(traza).not.toContain('limpieza');
    +  expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
    +  expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoSalida: 1 });
    +  expect.soft(traza).not.toContain('ejecutar caso dependiente');
    +  expect.soft(traza).not.toContain('preparacion');
    +  expect.soft(traza).not.toContain('limpieza');
     });
    @@ -257,6 +257,7 @@
       expect.soft(traza.filter(paso => [
    -    'terminar handler', 'terminar trabajo asociado', 'limpiar dependencia del caso',
    -    'retirar sesión propia', 'baja de usuario',
    +    'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'terminar handler',
    +    'terminar trabajo asociado', 'limpiar dependencia del caso', 'retirar sesión propia', 'baja de usuario',
       ].includes(paso)), traza.join(' → ')).toEqual([
    -    'terminar handler', 'terminar trabajo asociado', 'limpiar dependencia del caso',
    +    'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'terminar handler',
    +    'terminar trabajo asociado', 'limpiar dependencia del caso',
         'retirar sesión propia', 'retirar sesión propia', 'baja de usuario',
    @@ -286,3 +287,3 @@

    -    expect.soft(await salida).toEqual({ codigoSalida: 1 });
    +    expect.soft(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
         const fallo: unknown = falloFixture.mock.calls[0]?.[0];

## Activity

    $ rg -n '^it|^  it' tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts | Select-Object -Last 31; Get-Content tests/vitest/reserva-proveedor-db.vitest.test.ts | Select-Object -Skip 85 -First 78
    147:it.each(recorridos)('$ca/CA-15/CA-25: acredita por separado el grafo de $seleccion.archivo antes de los efectos', async ({ seleccion, inventario }) => {
    159:it.each([
    170:it.each([
    185:it('CA-16/CA-25: congela el registro antes de esperar IPC y acredita una copia independiente de la evidencia', async () => {
    212:it.each(recorridos)('$ca/CA-15/CA-25: admite el grafo acreditado de $seleccion.archivo y entrega sus resultados', async ({ seleccion, inventario }) => {
    240:it.each(inventariosIncorrectos)('CA-17/CA-25: una selección de falla 30 con $motivo queda sin carga', async ({ inventario }) => {
    250:it.each(recorridos.slice(1).flatMap(recorrido => actividadExcluida.map(actividad => ({ ...recorrido, actividad }))))(
    290:it.each(discrepancias)('CA-16/CA-18/CA-25: la evidencia con %s queda sin carga', async (_, evidencia) => {
    299:it('CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana', async () => {
    310:it('CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga', async () => {
    325:it('CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión', async () => {
    338:it('CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga', async () => {
    367:  it('CA-17/CA-25: emite éxito con todos los casos, padres y roles acreditados', async () => {
    378:  it('CA-17/CA-25: el resultado acreditado permanece congelado e independiente del observador', async () => {
    418:  it.each(resultadosIncorrectos)('CA-17/CA-25: rechaza un resultado %s en la observación', async (_, alterar) => {
    427:  it('CA-15/CA-17/CA-25: la pérdida de vigencia con resultados pendientes impide informar éxito', async () => {
    452:  it('CA-15/CA-16/CA-25: habilita la escucha solo con permiso del mismo canal y alcance', async () => {
    465:  it('CA-15/CA-25: acreditar el grafo no habilita la escucha si el canal carece del propósito específico', async () => {
    474:  it.each(['denegada', 'ajena', 'para otro inventario', 'perdida durante la consulta'] as const)(
    496:  it('CA-15/CA-25: la pérdida durante la instalación de la guarda impide pedir permiso de escucha', async () => {
    510:  it('CA-15/CA-25: la pérdida después de resolver el permiso y antes de escuchar impide habilitar la escucha', async () => {
    535:  it('CA-15/CA-16/CA-25: el alcance no permite volver a pedir ni habilitar la escucha tras perder la reserva', async () => {
    548:  it('CA-15/CA-16/CA-25: la misma continuación no duplica la guarda, la consulta ni la escucha', async () => {
    558:  it.each([
    571:  it('CA-15/CA-25: perder la vigencia al completar la escucha bloquea la carga integral', async () => {
      } }));

      const clientes: ClienteProveedorReservado[] = [];
      const proveedor: InstalacionProveedorReservado = {
        contexto: contextoEfectivo,
        proposito: 'peticion',
        async acreditarParticipante(solicitado) {
          eventos.push('acreditar');
          expect(solicitado).toEqual(contextoEfectivo);
          return opciones.acreditado ?? true;
        },
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar(solicitud) {
              expect(solicitud.contexto).toEqual(contextoEfectivo);
              expect(solicitud.proposito).toBe('peticion');
              expect(clienteDeCatalogo).toBeDefined();
              eventos.push(`autorizar:${clienteDeCatalogo}`);
              autorizado = clienteDeCatalogo;
              clienteDeCatalogo = undefined;
              if (perderEnComprobacion) perdida.abort('canal');
              return 'vigente';
            },
            invalidar(motivo) { eventos.push(`invalidar:${motivo}`); },
          },
          retenerBarrera(motivo) { eventos.push(`retener:${motivo}`); },
          diagnosticar(codigo) { eventos.push(`diagnosticar:${codigo}`); },
        },
        async adquirir() {
          const id = `cliente-${++serial}`;
          eventos.push(`adquirir:${id}`);
          const cliente: ClienteProveedorReservado = {
            async identificar() { eventos.push(`identificar:${id}`); return { destino, ruta }; },
            async consultarCatalogo(sql) {
              expect(sql).toContain('pg_catalog.pg_roles');
              expect(sql).toContain('session_user');
              eventos.push(`catalogo:${id}`);
              clienteDeCatalogo = id;
              return { rows: [opciones.catalogo ?? catalogo] };
            },
            async query<R extends QueryResultRow>(sql: string, valores: readonly unknown[]) {
              envios.push({ id, sql, parametros: valores });
              expect(perdida.signal.aborted).toBe(false);
              expect(autorizado).toBe(id);
              autorizado = undefined;
              eventos.push(`enviar:${id}`);
              // El doble solo devuelve Fila para las consultas de esta prueba.
              return respuestaReservada as unknown as QueryResult<R>;
            },
            liberar(descartar) {
              eventos.push(`liberar:${id}`);
              liberaciones.push({ id, descartar });
            },
          };
          clientes.push(cliente);
          return cliente;
        },
      };

      if (opciones.reservado !== false) {
        const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
        instalarProveedorReservado(proveedor);
      }
      const db = await import('../../src/db');
      return {
        db, habitual, configuraciones, eventos, envios, liberaciones, clientes, respuestaHabitual, respuestaReservada,
        perder: () => perdida.abort('canal'), perderAlAutorizar: () => { perderEnComprobacion = true; },
      };
    }

    function comprobarOrden(eventos: readonly string[], pasos: readonly string[]) {
      let posicion = -1;
      for (const paso of pasos) {
        const siguiente = eventos.indexOf(paso, posicion + 1);
        expect(siguiente, `Falta ${paso} despuÃ©s de los pasos previos`).toBeGreaterThan(posicion);
        posicion = siguiente;
      }
    ✓ • 104ms

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-red-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts -t 'admite el grafo acreditado|habilita la escucha solo|al completar la escucha|instalar antes de evaluar|cliente efectivo y revalida|CA-AD-[23]|cierre incierto conserva la marca|drena y propaga el fallo original|vencer el plazo con listeners pendiente|espera el cierre del árbol'; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

    stdout | tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-graphql.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: acredita por separado el grafo de tests/seguridad.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-sesion-cookies.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: crear-pedido se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: imagenes-ruta se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: administracion se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza CA-68 en el grafo persistente aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza cookies sin CA-3 aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza cookie histórica aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza CA-72 sin seleccionar su capacidad aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-25: congela el registro antes de esperar IPC y acredita una copia independiente de la evidencia
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: admite el grafo acreditado de tests/seguridad-graphql.test.ts y entrega sus resultados 22ms
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: admite el grafo acreditado de tests/seguridad.test.ts y entrega sus resultados 8ms
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: admite el grafo acreditado de tests/seguridad-sesion-cookies.test.ts y entrega sus resultados 3ms
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con padre omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con rol omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con rol duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con caso homónimo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con introspección queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio ajeno queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene hook-historico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene preparacion-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene limpieza-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene solo-dobles
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene hook-historico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene preparacion-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene limpieza-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene solo-dobles
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra ejecución queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro PID e inicio queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro destino queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro modo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otras capacidades del participante queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro inventario queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo ajeno al grafo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con la autorización completa de cookies queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra revisión queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro perfil queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro archivo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro bloque queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra capacidad queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: emite éxito con todos los casos, padres y roles acreditados
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: el resultado acreditado permanece congelado e independiente del observador
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado duplicado en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado padre omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol duplicado en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-26 incompleto en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-29 incompleto en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado homónimo en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado de introspección en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado fallido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado skip en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado todo en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con criterio ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con capacidad ajena en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con archivo ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con cambio ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con otro bloque en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-15/CA-17/CA-25: la pérdida de vigencia con resultados pendientes impide informar éxito
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: habilita la escucha solo con permiso del mismo canal y alcance 8ms
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: acreditar el grafo no habilita la escucha si el canal carece del propósito específico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha denegada impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha ajena impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha para otro inventario impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha perdida durante la consulta impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida durante la instalación de la guarda impide pedir permiso de escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida después de resolver el permiso y antes de escuchar impide habilitar la escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el alcance no permite volver a pedir ni habilitar la escucha tras perder la reserva
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: la misma continuación no duplica la guarda, la consulta ni la escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario incompleto bloquea escucha y carga en el arranque integral
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario duplicado bloquea escucha y carga en el arranque integral
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: perder la vigencia al completar la escucha bloquea la carga integral 12ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: sin proveedor conserva el pool habitual en modo development
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: sin proveedor conserva el pool habitual en modo test
    stdout | tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-7: acredita antes de cargar el CA-1 de catálogo «devuelve variedades distintas con descripción»
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4: obtiene la identidad del participante recién después de adquirir la marca y el bloqueo
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4/CA-13: si el lanzamiento no acredita al proceso, no importa la suite ni retira la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza archivo de Vitest antes de adquirir la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza selección ampliada antes de adquirir la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: el preflight verifica custodia del registro, recursos, esquema y catálogo antes de reservar
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: custodia incompatible rechaza antes de crear la marca o iniciar suite
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: control-ajeno
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: observador-piloto
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5/CA-12: la nueva marca tras el retiro no altera el cierre ni se lee o retira desde el piloto
     ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-13: cierre incierto conserva la marca propia 31ms
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca
     ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-11/CA-13: drena y propaga el fallo original sin retirar la marca aunque los recursos cierren 4ms
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: el piloto no ejecuta healthchecks SQL antes de acreditar el aislamiento
    stdout | tests/vitest/reserva-cierre.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-cierre.vitest.test.ts > CA-12: espera el cierre del árbol y de los recursos, libera y confirma la sesión antes de retirar la marca 26ms
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con grupo de descendientes pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con listener pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con pool pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con conexión pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el hijo no acredita su cierre
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID del hijo reaparece con otra identidad
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID descendiente se reutiliza
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el árbol aún tiene un descendiente pendiente
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si la inspección del árbol es incompleta
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si sigue activo el backend del cliente registrado
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID de backend se reutiliza y hay actividad ajena
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el catálogo vacío tiene visibilidad parcial
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si no se puede acreditar ausencia de actividad
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: la pérdida de supervisor retiene la marca aunque otra sesión pueda bloquear
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: la pérdida de bloqueo retiene la marca aunque otra sesión pueda bloquear
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: una liberación de bloqueo no confirmada impide devolver la sesión y retirar la marca
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: si la sesión de control sigue pendiente al vencer el plazo, no retira la marca
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: un fallo al cerrar la sesión conserva la barrera después de liberar el bloqueo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: un supervisor sin la marca propia no libera un bloqueo ni retira una marca ajena
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: el retiro atómico conserva un reemplazo creado con el mismo identificador de ejecución
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: otro supervisor puede recuperar la marca persistida tras una caída con autorización y evidencia suficientes
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: el descarte acreditado permite retirar la marca del destino descartado
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si no hay autorización aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si no hay evidencia actual aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si un catálogo vacío es la única evidencia positiva aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si la sesión sigue sin confirmación de cierre aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si quedan residuos pendientes aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si la evidencia pertenece a otra marca aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si el descarte no está confirmado aunque haya pasado el plazo
    stdout | tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar 23ms
     ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado 4ms
    stdout | tests/vitest/reserva-proveedor-db.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual 444ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: db.query devuelve el resultado tipado y conserva los parámetros en el cliente validado
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: pool.query devuelve el resultado tipado y conserva los parámetros en el cliente validado
     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT 11ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura

     Test Files  5 passed (5)
          Tests  12 passed | 129 skipped (141)
       Start at  04:10:00
       Duration  1.22s (transform 60%, tests 19%, setup 11%, import 8%, worker 2%)

    ✓ • 2.47s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-red-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso 380ms
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → ejecutar caso dependiente → limpieza → baja de usuario: expected { codigoSalida: +0, …(1) } to match object { codigoSalida: 1 }
    (1 matching property omitted from actual)
       → expected [ 'acreditar participante', …(10) ] to not include 'ejecutar caso dependiente'
       → expected [ 'acreditar participante', …(10) ] to not include 'preparacion'
       → expected [ 'acreditar participante', …(10) ] to not include 'limpieza'
     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login 344ms
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario: expected -1 to be greater than 12
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva: expected true to be false // Object.is equality
       → Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
       → Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'retirar sesión propia'
       → Con el trabajo asociado pendiente: expected [ 'acreditar participante', …(17) ] to not include 'limpieza'
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva → terminar handler → terminar trabajo asociado: expected [ 'preparacion', …(4) ] to deeply equal [ 'abrir caso HTTP', …(8) ]
       → expected 2 to be 1 // Object.is equality
    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    centinelas: 0 efectos externos

     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original 342ms
       → El cierre forzado no habilita la limpieza: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
       → El error debe incluir el fallo de drenaje: expected Error: El caso perdió la respuesta. to be an instance of AggregateError
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → fallar callback → limpieza → retirar sesión propia → baja de usuario → forzar cierre del transporte → fin HTTP incierto: expected [ 'acreditar participante', …(17) ] to include 'retener: limpieza-pendiente'
       → expected [ 'acreditar participante', …(17) ] to not include 'retirar sesión propia'
       → expected [ 'acreditar participante', …(17) ] to not include 'baja de usuario'
       → expected false to be true // Object.is equality
       → expected false to be true // Object.is equality

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → ejecutar caso dependiente → limpieza → baja de usuario: expected { codigoSalida: +0, …(1) } to match object { codigoSalida: 1 }
    (1 matching property omitted from actual)

    - Expected
    + Received

      {
    -   "codigoSalida": 1,
    +   "codigoSalida": 0,
      }

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:221:48
        219|   expect(discordante === sesiones).toBe(false);
        220|   expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
        221|   expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoS…
           |                                                ^
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
        223|   expect.soft(traza).not.toContain('preparacion');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: expected [ 'acreditar participante', …(10) ] to not include 'ejecutar caso dependiente'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:222:26
        220|   expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
        221|   expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoS…
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
           |                          ^
        223|   expect.soft(traza).not.toContain('preparacion');
        224|   expect.soft(traza).not.toContain('limpieza');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: expected [ 'acreditar participante', …(10) ] to not include 'preparacion'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:223:26
        221|   expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoS…
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
        223|   expect.soft(traza).not.toContain('preparacion');
           |                          ^
        224|   expect.soft(traza).not.toContain('limpieza');
        225| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: expected [ 'acreditar participante', …(10) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:224:26
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
        223|   expect.soft(traza).not.toContain('preparacion');
        224|   expect.soft(traza).not.toContain('limpieza');
           |                          ^
        225| });
        226|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario: expected -1 to be greater than 12
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:242:75
        240|     red.perderRespuesta();
        241|     await setImmediate();
        242|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
           |                                                                           ^
        243|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva: expected true to be false // Object.is equality

    - Expected
    + Received

    - false
    + true

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:243:57
        241|     await setImmediate();
        242|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
        243|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
           |                                                         ^
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        245|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:244:56
        242|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
        243|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
           |                                                        ^
        245|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('reti…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'retirar sesión propia'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:246:56
        244|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        245|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('reti…
           |                                                        ^
        247|
        248|     red.liberarHandler.resolver();

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el trabajo asociado pendiente: expected [ 'acreditar participante', …(17) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:250:65
        248|     red.liberarHandler.resolver();
        249|     await setImmediate();
        250|     expect.soft(traza, 'Con el trabajo asociado pendiente').not.toCont…
           |                                                                 ^
        251|     expect.soft(traza, 'Con el trabajo asociado pendiente').not.toCont…
        252|   } finally {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva → terminar handler → terminar trabajo asociado: expected [ 'preparacion', …(4) ] to deeply equal [ 'abrir caso HTTP', …(8) ]

    - Expected
    + Received

      [
    -   "abrir caso HTTP",
        "preparacion",
    -   "cerrar admisión HTTP",
    +   "retirar sesión propia",
    +   "baja de usuario",
        "terminar handler",
        "terminar trabajo asociado",
    -   "limpiar dependencia del caso",
    -   "retirar sesión propia",
    -   "retirar sesión propia",
    -   "baja de usuario",
      ]

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:260:41
        258|     'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'termina…
        259|     'terminar trabajo asociado', 'limpiar dependencia del caso', 'reti…
        260|   ].includes(paso)), traza.join(' → ')).toEqual([
           |                                         ^
        261|     'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'termina…
        262|     'terminar trabajo asociado', 'limpiar dependencia del caso',

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: expected 2 to be 1 // Object.is equality

    - Expected
    + Received

    - 1
    + 2

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:265:30
        263|     'retirar sesión propia', 'retirar sesión propia', 'baja de usuario…
        264|   ]);
        265|   expect.soft(sesiones.size).toBe(1);
           |                              ^
        266|   expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
        267| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: El cierre forzado no habilita la limpieza: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:285:73
        283|     await setImmediate();
        284|     red.forzarCierre();
        285|     expect.soft(traza, 'El cierre forzado no habilita la limpieza').no…
           |                                                                         ^
        286|     red.perderEvidencia();
        287|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[12/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: El error debe incluir el fallo de drenaje: expected Error: El caso perdió la respuesta. to be an instance of AggregateError
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:290:69
        288|     expect.soft(await salida, traza.join(' → ')).toEqual({ codigoSalid…
        289|     const fallo: unknown = falloFixture.mock.calls[0]?.[0];
        290|     expect.soft(fallo, 'El error debe incluir el fallo de drenaje').to…
           |                                                                     ^
        291|     if (fallo instanceof AggregateError) {
        292|       expect.soft(fallo.errors[0]).toBe(errorOriginal);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[13/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → fallar callback → limpieza → retirar sesión propia → baja de usuario → forzar cierre del transporte → fin HTTP incierto: expected [ 'acreditar participante', …(17) ] to include 'retener: limpieza-pendiente'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:296:43
        294|       expect.soft(fallo.errors[1]).toHaveProperty('message', expect.st…
        295|     }
        296|     expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza…
           |                                           ^
        297|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        298|     expect.soft(traza).not.toContain('retirar sesión propia');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[14/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected [ 'acreditar participante', …(17) ] to not include 'retirar sesión propia'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:298:28
        296|     expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza…
        297|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        298|     expect.soft(traza).not.toContain('retirar sesión propia');
           |                            ^
        299|     expect.soft(traza).not.toContain('baja de usuario');
        300|     expect.soft(usuarioPresente()).toBe(true);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected [ 'acreditar participante', …(17) ] to not include 'baja de usuario'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:299:28
        297|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        298|     expect.soft(traza).not.toContain('retirar sesión propia');
        299|     expect.soft(traza).not.toContain('baja de usuario');
           |                            ^
        300|     expect.soft(usuarioPresente()).toBe(true);
        301|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[16/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected false to be true // Object.is equality

    - Expected
    + Received

    - true
    + false

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:300:36
        298|     expect.soft(traza).not.toContain('retirar sesión propia');
        299|     expect.soft(traza).not.toContain('baja de usuario');
        300|     expect.soft(usuarioPresente()).toBe(true);
           |                                    ^
        301|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…
        302|     expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[17/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected false to be true // Object.is equality

    - Expected
    + Received

    - true
    + false

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:301:94
        299|     expect.soft(traza).not.toContain('baja de usuario');
        300|     expect.soft(usuarioPresente()).toBe(true);
        301|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…
           |                                                                                              ^
        302|     expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
        303|   } finally {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[18/18]⎯


     Test Files  1 failed (1)
          Tests  3 failed (3)
       Start at  04:10:00
       Duration  2.17s (tests 61%, import 20%, transform 14%, setup 5%, worker 1%)

    ✗ (1) • 3.46s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.json; exit $LASTEXITCODE
    ✓ • 7.13s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.vitest.json; exit $LASTEXITCODE
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts(43,50): error TS2352: Conversion of type '{ cookie: () => void; }' to type 'Response<any, Record<string, any>>' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
      Type '{ cookie: () => void; }' is missing the following properties from type 'Response<any, Record<string, any>>': status, sendStatus, links, send, and 88 more.
    ✗ (2) • 8.51s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    @@ -41,5 +41,5 @@

    -function iniciarSesion(identidad: Identidad, cookie: () => void = () => {}) {
    -  return crearSesion({ headers: {} } as Request, { cookie } as Response, {
    -    ...identidad, rol: 'barista', nombre: null,
    +function iniciarSesion({ id, username }: Identidad, cookie: () => void = () => {}) {
    +  return crearSesion({ headers: {} } as Request, { cookie } as unknown as Response, {
    +    id, username, rol: 'barista', nombre: null,
       });
    @@ -229,4 +229,6 @@
       const red = transporte(traza);
    +  let propia: Identidad | undefined;
       const { salida } = ejecutar(traza, red.http, async identidad => {
         expect(identidad.username).toBe(username);
    +    propia = identidad;
         await red.iniciarLogin(identidad);
    @@ -238,3 +240,3 @@
       try {
    -    expect([...sesiones.values()].some(({ usuario }) => usuario.username === username)).toBe(true);
    +    expect([...sesiones.values()].some(({ usuario }) => usuario.id === propia?.id && usuario.username === username)).toBe(true);
         red.perderRespuesta();

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; git diff --check; $seguidos=$LASTEXITCODE; git diff --no-index --check -- /dev/null tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts; $nuevo=$LASTEXITCODE; git diff --quiet HEAD -- tests/vitest/adopcion-reserva-seguridad.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts openspec/changes/adopcion-reserva-seguridad; $integridad=$LASTEXITCODE; Write-Output "diff_check=$seguidos nuevo_check=$nuevo integridad=$integridad"; if ($seguidos -ne 0 -or $nuevo -ne 0 -or $integridad -ne 0) { exit 1 }
    warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    diff_check=0 nuevo_check=1 integridad=0
    ✗ (1) • 364ms

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-red-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso 335ms
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → ejecutar caso dependiente → limpieza → baja de usuario: expected { codigoSalida: +0, …(1) } to match object { codigoSalida: 1 }
    (1 matching property omitted from actual)
       → expected [ 'acreditar participante', …(10) ] to not include 'ejecutar caso dependiente'
       → expected [ 'acreditar participante', …(10) ] to not include 'preparacion'
       → expected [ 'acreditar participante', …(10) ] to not include 'limpieza'
     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login 349ms
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario: expected -1 to be greater than 12
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva: expected true to be false // Object.is equality
       → Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
       → Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'retirar sesión propia'
       → Con el trabajo asociado pendiente: expected [ 'acreditar participante', …(17) ] to not include 'limpieza'
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva → terminar handler → terminar trabajo asociado: expected [ 'preparacion', …(4) ] to deeply equal [ 'abrir caso HTTP', …(8) ]
       → expected 2 to be 1 // Object.is equality
    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    centinelas: 0 efectos externos

     × tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original 345ms
       → El cierre forzado no habilita la limpieza: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
       → El error debe incluir el fallo de drenaje: expected Error: El caso perdió la respuesta. to be an instance of AggregateError
       → acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → fallar callback → limpieza → retirar sesión propia → baja de usuario → forzar cierre del transporte → fin HTTP incierto: expected [ 'acreditar participante', …(17) ] to include 'retener: limpieza-pendiente'
       → expected [ 'acreditar participante', …(17) ] to not include 'retirar sesión propia'
       → expected [ 'acreditar participante', …(17) ] to not include 'baja de usuario'
       → expected false to be true // Object.is equality
       → expected false to be true // Object.is equality

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → ejecutar caso dependiente → limpieza → baja de usuario: expected { codigoSalida: +0, …(1) } to match object { codigoSalida: 1 }
    (1 matching property omitted from actual)

    - Expected
    + Received

      {
    -   "codigoSalida": 1,
    +   "codigoSalida": 0,
      }

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:221:48
        219|   expect(discordante === sesiones).toBe(false);
        220|   expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
        221|   expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoS…
           |                                                ^
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
        223|   expect.soft(traza).not.toContain('preparacion');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: expected [ 'acreditar participante', …(10) ] to not include 'ejecutar caso dependiente'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:222:26
        220|   expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
        221|   expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoS…
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
           |                          ^
        223|   expect.soft(traza).not.toContain('preparacion');
        224|   expect.soft(traza).not.toContain('limpieza');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: expected [ 'acreditar participante', …(10) ] to not include 'preparacion'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:223:26
        221|   expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoS…
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
        223|   expect.soft(traza).not.toContain('preparacion');
           |                          ^
        224|   expect.soft(traza).not.toContain('limpieza');
        225| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso
    AssertionError: expected [ 'acreditar participante', …(10) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:224:26
        222|   expect.soft(traza).not.toContain('ejecutar caso dependiente');
        223|   expect.soft(traza).not.toContain('preparacion');
        224|   expect.soft(traza).not.toContain('limpieza');
           |                          ^
        225| });
        226|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario: expected -1 to be greater than 12
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:244:75
        242|     red.perderRespuesta();
        243|     await setImmediate();
        244|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
           |                                                                           ^
        245|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva: expected true to be false // Object.is equality

    - Expected
    + Received

    - false
    + true

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:245:57
        243|     await setImmediate();
        244|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
        245|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
           |                                                         ^
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        247|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:246:56
        244|     expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → …
        245|     expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
           |                                                        ^
        247|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        248|     expect.soft(traza, 'Con el handler pendiente').not.toContain('reti…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el handler pendiente: expected [ 'acreditar participante', …(16) ] to not include 'retirar sesión propia'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:248:56
        246|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        247|     expect.soft(traza, 'Con el handler pendiente').not.toContain('limp…
        248|     expect.soft(traza, 'Con el handler pendiente').not.toContain('reti…
           |                                                        ^
        249|
        250|     red.liberarHandler.resolver();

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: Con el trabajo asociado pendiente: expected [ 'acreditar participante', …(17) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:252:65
        250|     red.liberarHandler.resolver();
        251|     await setImmediate();
        252|     expect.soft(traza, 'Con el trabajo asociado pendiente').not.toCont…
           |                                                                 ^
        253|     expect.soft(traza, 'Con el trabajo asociado pendiente').not.toCont…
        254|   } finally {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → terminar callback → limpieza → retirar sesión propia → baja de usuario → admitir petición nueva → terminar handler → terminar trabajo asociado: expected [ 'preparacion', …(4) ] to deeply equal [ 'abrir caso HTTP', …(8) ]

    - Expected
    + Received

      [
    -   "abrir caso HTTP",
        "preparacion",
    -   "cerrar admisión HTTP",
    +   "retirar sesión propia",
    +   "baja de usuario",
        "terminar handler",
        "terminar trabajo asociado",
    -   "limpiar dependencia del caso",
    -   "retirar sesión propia",
    -   "retirar sesión propia",
    -   "baja de usuario",
      ]

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:262:41
        260|     'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'termina…
        261|     'terminar trabajo asociado', 'limpiar dependencia del caso', 'reti…
        262|   ].includes(paso)), traza.join(' → ')).toEqual([
           |                                         ^
        263|     'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'termina…
        264|     'terminar trabajo asociado', 'limpiar dependencia del caso',

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login
    AssertionError: expected 2 to be 1 // Object.is equality

    - Expected
    + Received

    - 1
    + 2

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:267:30
        265|     'retirar sesión propia', 'retirar sesión propia', 'baja de usuario…
        266|   ]);
        267|   expect.soft(sesiones.size).toBe(1);
           |                              ^
        268|   expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
        269| });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: El cierre forzado no habilita la limpieza: expected [ 'acreditar participante', …(16) ] to not include 'limpieza'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:287:73
        285|     await setImmediate();
        286|     red.forzarCierre();
        287|     expect.soft(traza, 'El cierre forzado no habilita la limpieza').no…
           |                                                                         ^
        288|     red.perderEvidencia();
        289|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[12/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: El error debe incluir el fallo de drenaje: expected Error: El caso perdió la respuesta. to be an instance of AggregateError
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:292:69
        290|     expect.soft(await salida, traza.join(' → ')).toEqual({ codigoSalid…
        291|     const fallo: unknown = falloFixture.mock.calls[0]?.[0];
        292|     expect.soft(fallo, 'El error debe incluir el fallo de drenaje').to…
           |                                                                     ^
        293|     if (fallo instanceof AggregateError) {
        294|       expect.soft(fallo.errors[0]).toBe(errorOriginal);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[13/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: acreditar participante → acreditar grafo → instalar guarda → autorizar escucha → escucha simulada → cargar suite simulada → preparacion → alta de usuario → iniciar petición → emitir cookie sin entregarla → perder respuesta → cerrar socket → fallar callback → limpieza → retirar sesión propia → baja de usuario → forzar cierre del transporte → fin HTTP incierto: expected [ 'acreditar participante', …(17) ] to include 'retener: limpieza-pendiente'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:298:43
        296|       expect.soft(fallo.errors[1]).toHaveProperty('message', expect.st…
        297|     }
        298|     expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza…
           |                                           ^
        299|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        300|     expect.soft(traza).not.toContain('retirar sesión propia');

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[14/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected [ 'acreditar participante', …(17) ] to not include 'retirar sesión propia'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:300:28
        298|     expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza…
        299|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        300|     expect.soft(traza).not.toContain('retirar sesión propia');
           |                            ^
        301|     expect.soft(traza).not.toContain('baja de usuario');
        302|     expect.soft(usuarioPresente()).toBe(true);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected [ 'acreditar participante', …(17) ] to not include 'baja de usuario'
     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:301:28
        299|     expect.soft(traza).not.toContain('limpiar dependencia del caso');
        300|     expect.soft(traza).not.toContain('retirar sesión propia');
        301|     expect.soft(traza).not.toContain('baja de usuario');
           |                            ^
        302|     expect.soft(usuarioPresente()).toBe(true);
        303|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[16/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected false to be true // Object.is equality

    - Expected
    + Received

    - true
    + false

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:302:36
        300|     expect.soft(traza).not.toContain('retirar sesión propia');
        301|     expect.soft(traza).not.toContain('baja de usuario');
        302|     expect.soft(usuarioPresente()).toBe(true);
           |                                    ^
        303|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…
        304|     expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[17/18]⎯

     FAIL  tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original
    AssertionError: expected false to be true // Object.is equality

    - Expected
    + Received

    - true
    + false

     ❯ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:303:94
        301|     expect.soft(traza).not.toContain('baja de usuario');
        302|     expect.soft(usuarioPresente()).toBe(true);
        303|     expect.soft([...sesiones.values()].some(({ usuario }) => usuario.u…
           |                                                                                              ^
        304|     expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
        305|   } finally {

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[18/18]⎯


     Test Files  1 failed (1)
          Tests  3 failed (3)
       Start at  04:10:31
       Duration  1.79s (tests 71%, import 16%, transform 9%, setup 3%, worker 1%)

    ✗ (1) • 3.05s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.json; exit $LASTEXITCODE
    ✓ • 6.60s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.vitest.json; exit $LASTEXITCODE
    ✓ • 8.17s

## Assistant

Las tres pruebas focalizadas fallan después de que el bootstrap acredita el recorrido y carga la suite simulada. La traza muestra un almacén discordante aceptado y dos limpiezas iniciadas con trabajo HTTP pendiente. Los dos proyectos TypeScript compilan, las 12 regresiones seleccionadas pasaron y los centinelas registraron cero efectos externos.

## Activity

    $ $rutaRed = Join-Path (Get-Location) '.codex-red-ciclo-temporal'
        if ((Resolve-Path -LiteralPath $rutaRed).Path -ne [IO.Path]::GetFullPath($rutaRed)) { throw 'La ruta temporal no coincide.' }
        foreach ($archivoRed in @('centinelas.ts','vitest.config.ts')) {
          Remove-Item -LiteralPath (Join-Path $rutaRed $archivoRed)
        }
        Remove-Item -LiteralPath $rutaRed
        if (Test-Path -LiteralPath $rutaRed) { throw 'La configuración temporal sigue presente.' }
        git diff --check
        $checkRed = $LASTEXITCODE
        rg -n '[[:blank:]]+$' tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
        $blancosRed = $LASTEXITCODE
        git diff --quiet HEAD -- tests/vitest/adopcion-reserva-seguridad.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts openspec/changes/adopcion-reserva-seguridad
        $previosRed = $LASTEXITCODE
        git status --short --branch -- scripts/testing/admision-seguridad.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts openspec/changes/adopcion-reserva-seguridad .codex-red-ciclo-temporal
        Write-Output "diff_check=$checkRed rg_blancos=$blancosRed integridad_previos=$previosRed configuracion_temporal=retirada"
        if ($checkRed -ne 0 -or $blancosRed -ne 1 -or $previosRed -ne 0) { exit 1 }
    warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 21]
     M scripts/testing/admision-seguridad.ts
    ?? tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    diff_check=0 rg_blancos=1 integridad_previos=0 configuracion_temporal=retirada
    ✓ • 222ms

## Activity

    $ rg -n 'export interface HttpCasoSeguridad|abrirCasoHttp|^it\(' scripts/testing/admision-seguridad.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts; git diff --stat
    scripts/testing/admision-seguridad.ts:41:export interface HttpCasoSeguridad {
    scripts/testing/admision-seguridad.ts:54:  abrirCasoHttp?(username: string): HttpCasoSeguridad;
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:191:      abrirCasoHttp(marca) {
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:212:it('CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso', async () => {
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:227:it('CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login', async () => {
    tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:271:it('CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original', async () => {
    warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
     scripts/testing/admision-seguridad.ts | 11 +++++++++++
     1 file changed, 11 insertions(+)
    ✓ • 60ms

## Assistant

Dejé en RED la parte solicitada de la tarea 3.1 en `feat/infra-reserva-compartida-impl`. Las tres pruebas focalizadas fallaron por incumplimientos del contrato después de que el bootstrap acreditó y cargó la suite simulada.

| Criterio | Traza observada y causa del RED |
|---|---|
| CA-19 / CA-25 | `escucha autorizada → alta → caso → baja → salida 0`. Un almacén con el mismo contenido pero distinta identidad permitió la preparación y el caso. La salida esperada era `1` antes de cualquier operación dependiente. |
| CA-19 / CA-20 / CA-25 | `cookie emitida sin entrega → cierre del socket → fin del callback → retirada de sesión → baja → fin del handler → fin del trabajo asociado`. La admisión seguía abierta. El trabajo asociado pudo crear otra sesión propia después de la baja. El bootstrap informó salida `0`. |
| CA-20 / CA-25 | `fallo del callback → retirada de sesión → baja → cierre forzado → fin incierto`. El bootstrap informó salida `1` por el fallo original. Faltaron el error de drenaje y la señal de retención `limpieza-pendiente`, y los recursos propios ya se habían retirado. |

El recorrido reutiliza la admisión del bootstrap, `conUsuarioExclusivo` con su firma y UUID externo, y el almacén real de sesiones. La fixture ya retira sesiones por id y username aunque la cookie se pierda, las retira antes de la baja y preserva las ajenas. El SQL, el acceso reservado de la fixture y el transporte se simularon en el RED. Las regresiones ejercitaron por separado el proveedor, la preparación de pedidos, la escucha acreditada y el cierre supervisado.

| Validación | Resultado | Salida |
|---|---|---:|
| RED focalizado | 3 fallidas, 0 aprobadas, 0 omitidas | `1` |
| Regresiones directas | 12 aprobadas, 0 fallidas, 129 fuera del filtro | `0` |
| TypeScript general, TypeScript de Vitest y `git diff --check` | Correctos | `0` cada uno |

Los centinelas registraron **0 efectos externos** con `NODE_ENV=test`, sin `DB_*`, `envFile: false` y la guarda PostgreSQL antes del setup de estado. Las suites de fixture que requieren `DB_*` simuladas quedaron fuera de la ejecución. La configuración temporal se retiró y las pruebas anteriores siguen intactas.

**Archivos modificados**

- Tres pruebas con promesas controladas y trazas de orden. [adopcion-reserva-seguridad-ciclo-http.vitest.test.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:212>)
- Declaraciones de tipo para el puerto HTTP por caso. [admision-seguridad.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/scripts/testing/admision-seguridad.ts:41>)

**GREEN mínimo posterior.** Vincular el puerto HTTP al caso acreditado y comparar la referencia del almacén antes de preparar. Al cerrar el caso, clausurar la admisión y exigir evidencia del fin del handler y de su trabajo asociado antes de habilitar las bajas. Si la evidencia es incierta, conservar los recursos, señalar la retención por el mecanismo vigente y agregar el fallo de drenaje al error original. Quedan pendientes el adaptador de transporte y la acreditación operativa.

El ciclo termina en RED para revisión humana. No hubo cambios de estado en OpenSpec, commits, push ni PR.

## User

La revisión humana del RED de CA-19, CA-20 y CA-25 es favorable. El commit RED ya fue registrado manualmente.

Implementar exclusivamente el GREEN correspondiente, conforme a la especificación aprobada adopcion-reserva-seguridad y al diseño vigente.

**1. Identidad efectiva del almacén**

Vincular el puerto HTTP al caso reservado acreditado.

Antes de cualquier preparación dependiente, comprobar que el almacén de sesiones del puerto HTTP es exactamente la misma instancia utilizada por la fixture conUsuarioExclusivo.

No comparar solamente contenido, identificadores declarados ni copias del almacén.

La ausencia del puerto HTTP, un almacén discordante o una vinculación inválida deben impedir la preparación y ejecución dependientes. No introducir una vía alternativa histórica que permita eludir esta garantía.

Preservar la firma de conUsuarioExclusivo, el UUID externo y el comportamiento histórico legítimo fuera de la selección reservada de seguridad.

**2. Drenaje HTTP**

Vincular el ciclo HTTP a la identidad del caso y a la admisión acreditada, reutilizando los mecanismos existentes.

Al finalizar o fallar el callback:

- Clausurar la admisión de nuevas peticiones del caso.
- Exigir confirmación del fin de las solicitudes y del trabajo asociado.
- Impedir cualquier limpieza dependiente mientras alguno permanezca pendiente.
- Ejecutar la limpieza de dependencias únicamente después de acreditar ambos fines.
- Retirar las sesiones propias antes de eliminar el usuario exclusivo.
- Preservar las sesiones y recursos ajenos.

No considerar la pérdida de respuesta, el cierre del socket, la finalización del cliente ni el cierre forzado como evidencia suficiente de drenaje.

Evitar estado global mutable que permita sustituir o reutilizar el puerto de otro caso. No ampliar el contrato público de la fixture si puede reutilizarse la infraestructura existente.

**3. Drenaje incierto**

Si falta una confirmación, es incierta o falla el mecanismo de drenaje:

- Impedir la limpieza dependiente.
- Conservar los recursos propios afectados.
- Señalar retención mediante el mecanismo existente con motivo limpieza-pendiente.
- Conservar el error original.
- Agregar el error de drenaje mediante AggregateError cuando corresponda.
- Impedir una salida exitosa del bootstrap.

No liberar la barrera ni convertir un cierre forzado en evidencia positiva.

**4. Conservación de RED y regresiones**

No modificar las tres pruebas RED ni debilitar sus aserciones.

Agregar únicamente las regresiones focalizadas indispensables para comprobar, si todavía no están cubiertas:

- Ausencia del puerto HTTP en un caso reservado dependiente.
- Rechazo de una vinculación perteneciente a otro caso.
- Fallo o rechazo de una confirmación de drenaje.
- Conservación del comportamiento legítimo de la fixture histórica y de las selecciones reservadas anteriores.

No duplicar cobertura existente.

Si el GREEN requiere modificar un contrato aprobado o ampliar el alcance, detenerse y explicar el impedimento antes de implementar.

**5. Validación**

Ejecutar las tres pruebas RED originales, las regresiones nuevas indispensables y las regresiones directamente afectadas.

Mantener NODE_ENV=test, entorno saneado sin DB_*, envFile: false, guarda PostgreSQL anterior al setup de estado y centinelas de efectos externos.

Ejecutar ambos proyectos TypeScript y git diff --check.

Informar:

- Archivos modificados y motivo.
- Mecanismo de vinculación del puerto HTTP al caso.
- Comprobación de identidad efectiva del almacén.
- Trazas del orden de drenaje y limpieza.
- Tratamiento de errores y retención.
- Cantidad de pruebas aprobadas, fallidas y fuera del filtro.
- Códigos de salida.
- Efectos externos detectados.
- Limitaciones pendientes del adaptador de transporte y de la acreditación operativa.

**Restricciones**

No modificar consumidores de C, producción, SDL, dependencias, frontend, Playwright ni runners generales.

No habilitar el despacho operativo de seguridad.

No ampliar el alcance a CA-21 a CA-24 o CA-26, salvo la retención estrictamente necesaria para CA-20.

No ejecutar Docker, PostgreSQL real, aplicación real, sockets reales, procesos operativos ni baterías generales.

No recuperar el stash, imprimir credenciales ni marcar tareas OpenSpec.

Retirar configuraciones temporales.

No realizar commits, push ni PR.

Detenerse después de informar los resultados GREEN para permitir la revisión humana.

## Assistant

Voy a usar la skill `openspec-apply-change` para verificar el RED registrado e implementar el GREEN de identidad y drenaje sobre la rama actual. Mantendré la validación en puertos simulados.

## Activity

    $ git status --short --branch --untracked-files=no; git log -5 --oneline; Get-Content decisiones.md -Encoding UTF8 | Out-String
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 22]
    59071be test: RED de identidad de sesiones y drenaje HTTP reservado
    1fbd08a docs: registrar TDD de admision reservada de seguridad
    41ffd01 test: GREEN de admision reservada de seguridad
    d662406 test: RED de escucha privada y resultados individuales de seguridad
    f07d4eb test: GREEN parcial de acreditacion estructurada de seguridad
    # Decisiones de diseño: API GraphQL de Cafetería Origen

    | # | Tema | Decisión | Motivo |
    |---|---|---|---|
    | 1 | `Producto.stock` | Se quita del esquema y de los inputs. | El TP4 no tiene la columna ni el dato. |
    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    | 3 | `Usuario.nombre` | Se agrega como `String` nullable. | Columna `usuarios.nombre`, de tipo `TEXT`. |
    | 4 | Reportes | `facturacion` devuelve `Facturacion`. `reportePorOrigen` devuelve una fila por producto (variedad, producto, unidades y facturado), igual que el REST. `masVendido` devuelve `ProductoMasVendido` o null. `ticketPromedio` devuelve un entero. | Respuestas actuales de `reportes.service.ts`. |
    | 5 | `rol` fuera de `ActualizarUsuarioInput` | El rol solo se cambia con `cambiarRol`. | Es la única vía de escalada de privilegios (falla 19). |
    | 6 | `yo` sin sesión | Devuelve `null`. | Lo pide la consigna. El REST responde 401. |
    | 7 | `cambiarRol` y `actualizarUsuario` | Conviven. El resolver de `actualizarUsuario` descarta el campo `rol`. | La consigna nombra `cambiarRol`. |
    | 8 | `probarConexion` | Devuelve `ResultadoPing` (`comando`, `salida`, `error`) en lugar de `Boolean!`. | Permite que el panel siga mostrando la salida. Es un desvío de la consigna pero esta justificado. |
    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    | 10 | Filtro por fecha en reportes | `desde` y `hasta` filtran por `pedidos.creado_en`. | La columna existe (`TIMESTAMPTZ`). |
    | 11 | Valores de `TipoProducto` | `EXPRESO` se mapea a `espresso`, `FILTRADO` a `filtrado` y `PASTELERIA` a `pasteleria`. | Valores guardados en `01-esquema.sql` y `catalogo.ts`. |
    | 12 | Mesas | No hay tabla de mesas. `Mesa` tiene `numero: Int!` y `pedidos`, sin `id`. `mesaId` se guarda como texto. | `pedidos.mesa` es de tipo `TEXT`. |
    | 13 | Control de rol en reportes | Todos los reportes exigen rol ADMIN. | La ruta no tiene middleware. Es una corrección nueva. |
    | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones válidas se controlan en el service. Se agrega "cancelado" al front. | La base y el front usan minúsculas en español. |
    | 15 | Precios en los inputs de producto | Se agregan `precioBase`, `precioPorGramo`, `descripcion` y `activo` a `NuevoProductoInput` y `ActualizarProductoInput`. | El panel los envía. |
    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    | 17 | Obtención del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesión identificada por la petición o `null` cuando no existe una sesión válida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva únicamente durante la transición y se retira al completar la migración de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesión, rol y validación CSRF según corresponda. La subida mediante `POST /api/admin/imagenes` exige sesión ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protección `csrfPrevention` de Apollo. | Cumplir la migración de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protección de la subida de imágenes. |
    | 18 | Mesas válidas | Número entero entre 1 y 20, como constante. Si está fuera de rango, `BAD_USER_INPUT`. | No hay tabla de mesas. |
    | 19 | Filtro `precioMax` | Se calcula como `COALESCE(gramos,0) * precio_por_gramo + precio_base`. | Es la fórmula de `calcularPrecio` en `catalogo.ts`. |
    | 20 | `Variedad.descripcion` | Se toma de `NOTAS_ORIGEN` en `catalogo.ts`. | Constante en el código. |
    | 21 | Autor de las reseñas | Sale de la sesión: el nombre del usuario, o su username si no tiene nombre. | La consigna exige sesión. El REST lo toma del body. |
    | 22 | Cantidad por ítem | Entero entre 1 y 20. | Lo pide la consigna. El service actual permite hasta 100 y debe cambiar. |
    | 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, así que requiere cambios. |
    | 24 | Texto de reseña | Entre 1 y 500 caracteres. | Lo pide la consigna. El service actual acepta hasta 1000. |
    | 25 | `Producto.descripcion` | Se agrega como `String`. | La columna existe y el panel la usa. |
    | 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol` y, mientras exista el REST, en `PUT /api/admin/usuarios/:id`, que responde 403 si el cuerpo trae `rol` y el id es el de la sesión, con cualquier valor de `rol` y aunque vengan otros campos. | Lo pide la consigna. Si el control estuviera solo en GraphQL, el REST permitiría saltearlo (falla 19). |
    | 27 | Filtros de fecha en todos los reportes | `desde` y hasta en `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. | Extensión para que todos los reportes sean consistentes. No la pide la consigna. |
    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    | 29 | Cambio de contraseña propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesión, y cada uno cambia solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
    | 30 | Mensajes de error | Mensajes fijos en castellano por código, sin datos de la entrada. | Evita reflejar contenido del cliente (VUL-06) y describir el esquema. |
    | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y todo error sin código esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no está en la lista de códigos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de `actualizarUsuario`. |
    | 32 | Regeneración de la sesión en el login | Si `login` llega con una cookie `sid` de una sesión anterior, esa sesión se borra del servidor antes de crear la nueva. La cookie vieja deja de servir. | Evita la fijación de sesión. Hoy `crearSesion` genera un id nuevo pero no borra la sesión anterior. Lo pide la corrección descrita en `src/middleware/sesion.ts`. |
    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. El sitio, el panel y la barra inician sesión con el `login` de GraphQL (`sesion.js`), y el panel muestra "No pudimos iniciar sesión: Necesitás iniciar sesión.". `POST /api/auth/login` se mantiene solo mientras algún cliente lo use y se retira con la migración. Mientras exista, responde 401 con "Usuario o contraseña incorrectos." en los mismos tres casos. | Cumple la dec. 16: cada camino responde con el mismo código y el mismo mensaje en todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    | 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no son válidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones enviadas por GET. El código HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST` no está en la lista de códigos de AGENTS.md y es un error esperado, así que no puede quedar como `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglés describe cómo saltear la protección. Verificado con un experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    | 36 | Máximo de alias por operación | 5 alias por operación, con una regla de validación general en servidor-graphql. Una operación que lo supere se rechaza antes de ejecutarse con GRAPHQL_VALIDATION_FAILED (dec. 31 → BAD_USER_INPUT). | Con el contador por intento, 5 alias agotan el límite de intentos, y ninguna operación puede saltearlo (falla 26). Número no fijado por la consigna; tomado por el área B sin confirmación del grupo. Cambiarlo es una constante. |
    | 37 | Versión de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo académico que corre en Docker local, sin exposición pública. Migrar a 5.x requiere cambiar la integración con Express (`@as-integrations/express4`) y revisar los tests y la verificación de CSRF (dec. 34), con 8 días de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
    | 38 | Introspección | Activa en desarrollo y apagada en producción, con `introspection: config.nodeEnv !== 'production'` explícito en `src/graphql/servidor.ts`. `config.nodeEnv` sale de `NODE_ENV`. En producción, `NODE_ENV` tiene que estar en `production`; sin esa variable la introspección queda activa. | Permite explorar el esquema en desarrollo, por ejemplo con Postman o curl. En producción expondría el mapa completo de la API (falla 25). |
    | 39 | `login` con alias en una operación (CA-10 de `sesion`) | `login` sigue siendo `Usuario!`. En una operación con varios `login` inválidos con alias, se ejecuta solo el primero: su error corta los siguientes y `data` queda en `null`. Ese `login` suma un intento fallido. El bloqueo a los 5 intentos fallidos se mantiene. Se corrige CA-10 de la spec de `sesion` en ese sentido. | Así lo ejecuta graphql-js con un campo de mutación no nulo (comprobado con graphql 16). Es lo más estricto: una operación nunca suma más de un intento fallido, y no hace falta cambiar el esquema, que es la fuente de verdad (falla 26). |
    | 40 | Cookie mal codificada en el login (dec. 32) | `crearSesion` borra la sesión anterior dentro de un `try/catch` que ignora solo `URIError`, el error de `leerCookies` ante una cookie mal codificada (por ejemplo `x=%`). Cualquier otro error se vuelve a lanzar. Quedan dos huecos: si la petición trae una cookie mal codificada junto con `sid`, en cualquier orden, la sesión anterior no se borra y sigue activa hasta que vence (30 minutos); y con una cookie así, toda ruta que lea la sesión responde 500: `GET /api/auth/yo`, `GET /api/auth/csrf-token`, GraphQL (`src/graphql/contexto.ts`) y las rutas REST que la leen a través de `src/middleware/auth.ts` o `src/middleware/csrf.ts`. La corrección de `leerCookies` queda pendiente, a definir por el grupo. | Sin el `try/catch`, la dec. 32 haría que el login por REST pasara de 200 a 500 con una cookie mal codificada, que puede ser ajena a la app. Los dos huecos salen de `leerCookies`, que es anterior a este change: corregirla cambia la lectura de cookies de toda la API y necesita su propio criterio en la spec y su test. |
    | 41 | Borrado de reseñas por REST | `DELETE /api/comentarios/:id` exige sesión y rol ADMIN: 401 sin sesión y 403 con otro rol. Leer y publicar por `/api/comentarios` no cambian hasta que el sitio use GraphQL; ahí se retira la ruta. | Por GraphQL solo ADMIN puede borrar, pero el REST dejaba borrar sin sesión (falla 18). Ni el sitio ni el panel usan el DELETE. Publicar queda abierto porque el formulario actual lo necesita: se acepta ese riesgo hasta la migración. |
    | 42 | Conteo y guardado del texto de reseña (dec. 24) | En `crearResena`, el texto tiene que tener al menos un carácter que no sea espacio y como máximo 500 en total, contando todo lo enviado, también los espacios de los extremos. Se cuenta en puntos de código Unicode y se guarda tal cual, sin recortar. El carácter nulo (U+0000) se rechaza. En todos los casos, `BAD_USER_INPUT`. Rige para GraphQL. | La dec. 24 no dice cómo contar ni qué guardar. Contar todo evita que el relleno con espacios saltee el límite (VUL-11) y coincide con `frontend-resenas`, que valida el valor completo. PostgreSQL no puede guardar el carácter nulo: sin este control, un dato del cliente terminaría en `INTERNAL_SERVER_ERROR`. |
    | 43 | Lista blanca de `probarConexion` | Solo se permite `proveedor.origen.com` y `127.0.0.1`, con comparación exacta. Otro valor: `BAD_USER_INPUT`, sin ejecutar nada. El ping tiene un tiempo máximo de 10 segundos; si lo supera, se corta y el motivo va en `error` de `ResultadoPing`. Rige para GraphQL. | La consigna pide lista blanca (falla 20), y el REST solo valida el formato. `proveedor.origen.com` es el ejemplo del panel; `127.0.0.1` permite probar sin salir a la red. `db` y `app` quedan afuera porque exponen la red interna. |
    | 44 | Sesiones al cambiar un rol | Un `cambiarRol` aceptado cierra todas las sesiones del usuario afectado, también si el rol pedido es el que ya tenía. Mientras exista el REST, `PUT /api/admin/usuarios/:id` cierra todas las sesiones del usuario afectado si se acepta y el rol guardado cambia de verdad; si el rol pedido es el actual, ese campo no cierra sesiones. Un rechazo no cierra ninguna. | El rol se lee de la sesión. Sin esto, quien pierde ADMIN lo conserva hasta que la sesión vence, a los 30 minutos (fallas 18 y 19). En el REST no se cierran con el mismo rol para no sacar a nadie cuando el panel manda un rol que ya estaba guardado, por ejemplo con la tabla desactualizada. |
    | 45 | Hash de la contraseña en el REST | `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` dejan de devolver `password`. Las rutas se mantienen. | El hash no tiene que salir del servidor (falla 11). El panel no usa ese campo. |
    | 46 | Período y cancelados en `reportePorOrigen` | `desde` y `hasta` son fechas `AAAA-MM-DD`, en hora de Argentina y con los dos días incluidos. Los pedidos cancelados suman. | La dec. 10 no fija el formato ni la zona, y la base guarda en UTC. Sumar los cancelados mantiene los números del REST. |
    | 47 | Cookies mal codificadas | `leerCookies` ignora solo la cookie que no se puede decodificar (`URIError`) y sigue leyendo las demás; cualquier otro error se vuelve a lanzar. Una `sid` mal codificada equivale a no tener sesión. Se quita el `try/catch` de `crearSesion`. Rige para GraphQL y REST. | Cierra los dos huecos de la dec. 40. Una cookie ajena a la app no tiene que impedir iniciar o cerrar sesión, ni dejar activa la sesión anterior (dec. 32). |
    | 48 | Falla 21: diagnóstico | Se mantiene `/api/_diagnostico` sin cambios (no se toca `debug.routes.ts`). Lo cubren dos tests de `tests/seguridad.test.ts`. Sin sesión, el endpoint no expone ningún secreto (`el endpoint de diagnóstico NO expone secretos`). Con sesión ADMIN responde 200 con una lista cerrada de campos (`mensaje`, `version` y `sistema`, con las claves `node`, `plataforma`, `arquitectura`, `memoria`, `uptime` y `pid`) y sin el nombre ni el valor de las variables de `.env.example` (`el diagnóstico NO expone secretos a un ADMIN`). Se mantiene mientras exista el REST; al retirarlo se quita, salvo que el grupo decida otra cosa. | Opción A: el TP4 ya lo protegía con el control de rol y no hace falta reescribir la ruta. El hueco que tenía esta decisión (faltaba probar qué ve un ADMIN) se cerró con el test de `6f80cec`. La lista cerrada hace fallar el test si la respuesta suma un campo, como un `env`. |
    | 49 | Límites de profundidad y costo | Profundidad máxima 6 por operación, con `BAD_USER_INPUT`. Costo máximo 1000, con `TOO_MANY_REQUESTS` (HTTP 429) y el mensaje fijo "La consulta supera el costo permitido.", que se suma a los de la dec. 30. Cada campo cuesta 1, y una lista con `limit` cuesta 1 + `limit` × el costo de sus campos (50 si se omite). La introspección no cuenta para ninguno de los dos. Se implementa en el change `limites-consulta`, sin dependencias nuevas. | Fallas 27 y 28. La consigna fija 6 para la profundidad y no fija un número para el costo. Con 100 se rechazaban la barra y tres listados del panel; con 1000 pasan (la barra cuesta 802) y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto (2601). "Demasiados intentos. Probá más tarde." sería engañoso, porque reintentar la misma consulta no sirve. |
    | 50 | Orden de los pedidos en `Query.pedidos` | Solo `Query.pedidos` admite el argumento opcional `orden` del enum `OrdenPedido` (`ASC` o `DESC`). Si se omite o se envía `null`, se usa `DESC`. Se filtra, se ordena por ID numérico y luego se aplica `limit`. La dirección en SQL se elige entre dos valores fijos permitidos (`ASC` y `DESC`), sin interpolar directamente entradas del usuario. `Mesa.pedidos` conserva sus argumentos y el orden descendente. La barra usa `ASC` y `limit: 50` en los alias para `PENDIENTE` y `EN_PREPARACION`. Al alcanzar 50 en una columna, avisa que podría haber más pedidos en ese estado. El objetivo de hasta cuatro consultas SQL del grafo por operación `ConsultarBarra` queda pendiente de medición con DataLoader. | El valor predeterminado conserva el comportamiento del panel y de las consultas existentes. Ordenar antes de limitar permite a la barra priorizar los pedidos de menor ID que quedarían fuera al seleccionar los 50 más recientes de cada estado, sin agregar paginación ni cambiar los límites de las dec. 9 y 49. |
    | 51 | Versión mínima de Node | Elevar `engines.node` de `^22.12.0` a `^22.22.2`. Se mantiene Node 22 y la imagen `node:22-alpine`. Se comprobará el runtime efectivo en Docker. | Las dependencias transitivas de GraphQL Code Generator requieren versiones superiores a Node 22.12. Además, npm 12.2.0 requiere Node 22.22.2 dentro de la rama 22. Cambio autorizado por el equipo. |
    | 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override específico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptación queda condicionada a la compatibilidad funcional y la auditoría posterior. | La instalación inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
    | 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos días incluidos. Los pedidos cancelados suman. Los importes se redondean al entero más cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. Así los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el más vendido podía cambiar entre consultas iguales. |
    | 54 | Contraseñas y edición de usuarios | Rigen para `cambiarMiContrasena` y `actualizarUsuario` y, mientras exista el REST, para `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id`, porque van en el service. Una contraseña nueva tiene de 8 a 72 bytes en UTF-8, al menos una letra y un dígito, y no puede ser igual al usuario, sin distinguir mayúsculas, ni a la contraseña actual, que se compara con el hash guardado. Si no cumple: `BAD_USER_INPUT` con el mensaje fijo de la dec. 30. Cambiar la propia contraseña cierra todas las sesiones del usuario, incluida la actual: la respuesta llega igual y la siguiente petición ya no tiene sesión. `actualizarUsuario` cierra las sesiones del usuario afectado si cambia `usuario`, `nombre` o la contraseña, y se permite sobre el propio ADMIN con la misma regla. `input` vacío, `usuario` vacío o `null` y `usuario` repetido: `BAD_USER_INPUT`. Un `nombre` vacío o `null` se guarda como `null`. `cambiarMiContrasena` no pide la contraseña actual. | bcrypt usa solo los primeros 72 bytes: contar caracteres dejaría pasar contraseñas que se recortan sin aviso. La sesión guarda una copia del usuario y del nombre, igual que del rol (dec. 44), y una contraseña cambiada tiene que dejar afuera a quien conocía la anterior. Pedir la contraseña actual exige cambiar el esquema y queda pendiente de una spec aprobada. |
    | 55 | Datos de producto | Rigen para `crearProducto` y `actualizarProducto` y, mientras exista el REST, para `POST` y `PUT /api/admin/productos`, porque van en el service. El `nombre` se recorta con los espacios de los extremos antes de validar y se guarda recortado. No puede quedar vacío ni ser igual al de otro producto sin distinguir mayúsculas (`lower(nombre) = lower($1)`, sin contar el propio producto al actualizar). `precioBase` es un entero de 1 a 99.999.999 y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` es un entero de 0 a 2.147.483.647 o `null`. `variedad` es `Brasil`, `Colombia`, `Etiopía` o `null`. En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`. Un nombre repetido responde 409 en el REST y `BAD_USER_INPUT` por GraphQL. Cualquier otro rechazo responde 400 en el REST y `BAD_USER_INPUT` por GraphQL. Ningún rechazo cambia datos. La baja sigue siendo lógica (`activo = false`). | Las columnas de precio son `NUMERIC(10, 2)` y `gramos` es `INTEGER`, y el esquema los expone como `Int`. Un decimal, un valor fuera de rango, o un tipo o una variedad desconocidos terminaría en `INTERNAL_SERVER_ERROR`. La pastelería usa `precioPorGramo` 0. Recortar y comparar sin distinguir mayúsculas evita nombres que solo difieren en espacios o mayúsculas. El 409 conserva la respuesta que el REST ya daba para un nombre repetido. |
    | 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |

    ## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)

    - La consigna menciona el stock del panel, pero el TP4 no tiene esa columna. Se decidió no agregarla.
    - `probarConexion` devuelve `ResultadoPing` en lugar de `Boolean!`, para que el panel siga mostrando la salida del comando.
    - El panel de administración conserva sus funciones. Las operaciones que no están en la consigna exigen rol ADMIN.
    - `reportes` no tenía control de rol en el TP4. Ahora lo tiene: es una corrección nueva.
    - Las colecciones tienen `limit` con máximo 100 (falla 28).
    - Los estados de pedido se traducen entre la base (en minúsculas y español) y el enum de GraphQL.

    ✓ • 471ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/admision-seguridad.ts; Get-Content -Encoding UTF8 tests/usuario-exclusivo.ts; Get-Content -Encoding UTF8 scripts/testing/bootstrap-reserva.ts | Select-Object -Skip 225 -First 160
    import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';
    import type { ConfirmacionCierre } from './cierre-reserva';
    import type { Sesion } from '../../src/tipos';

    type IdentidadCriterio = Pick<SeleccionCalificada, 'cambio' | 'archivo' | 'bloque'> & {
      readonly capacidad: string;
      readonly criterio: string;
    };

    export type CasoSeguridad = IdentidadCriterio & (
      | { readonly tipo: 'caso' | 'padre' }
      | { readonly tipo: 'subcaso'; readonly rol: 'MOZO' | 'BARISTA' | 'ADMIN' }
    );

    export interface AlcanceSeguridad {
      readonly participante: SolicitudParticipante;
      readonly inventario: readonly CasoSeguridad[];
    }

    export interface EvidenciaGrafoSeguridad {
      readonly alcance: AlcanceSeguridad;
      readonly modulos: readonly string[];
      readonly actividadNoReservada: readonly (
        'hook-historico' | 'preparacion-global' | 'limpieza-global' | 'solo-dobles'
      )[];
    }

    export type AcreditacionEscuchaSeguridad =
      | { readonly autorizada: true; readonly alcance: AlcanceSeguridad }
      | { readonly autorizada: false };

    export interface ResultadoCasoSeguridad {
      readonly caso: CasoSeguridad;
      readonly resultado: 'aprobado' | 'fallido' | 'skip' | 'todo';
    }

    export type ObservarResultadosSeguridad = (
      alcance: AlcanceSeguridad, vigencia: AbortSignal,
    ) => Promise<readonly ResultadoCasoSeguridad[] | undefined>;

    export interface HttpCasoSeguridad {
      readonly almacenSesiones: ReadonlyMap<string, Sesion>;
      cerrarAdmision(): void;
      confirmarFinSolicitudes(): Promise<ConfirmacionCierre>;
      confirmarFinTrabajoAsociado(): Promise<ConfirmacionCierre>;
      limpiarDependencias(): Promise<void>;
    }

    export interface PuertosAdmisionSeguridad {
      readonly inventario: readonly CasoSeguridad[];
      readonly modulosAutorizados: readonly string[];
      acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
      escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
      abrirCasoHttp?(username: string): HttpCasoSeguridad;
    }

    interface ContratoSeguridad {
      readonly cambio: string;
      readonly criterios: Readonly<Record<string, readonly string[]>>;
    }

    // Identidades lógicas. El registro físico de Node se acredita por separado.
    const contratos = new Map<string, ContratoSeguridad>([
      ['tests/seguridad-graphql.test.ts', {
        cambio: 'verificacion-autorizacion-campos', criterios: { autorizacion: ['CA-24', 'CA-25', 'CA-27', 'CA-28'] },
      }],
      ['tests/seguridad.test.ts', {
        cambio: 'adaptacion-tests-tp4-csrf-graphql', criterios: {
          sesion: ['CA-66', 'CA-67', 'CA-70', 'CA-71'], 'crear-pedido': ['CA-72'],
          'imagenes-ruta': ['CA-73', 'CA-74'], administracion: ['CA-75', 'CA-76'],
        },
      }],
      ['tests/seguridad-sesion-cookies.test.ts', {
        cambio: 'adaptacion-tests-tp4-csrf-graphql', criterios: { 'sesion-cookies': ['CA-1', 'CA-2', 'CA-3'] },
      }],
    ]);

    export function esArchivoSeguridad(archivo: string): boolean {
      return contratos.has(archivo);
    }

    export function contratoCubreSeleccion(seleccion: SeleccionCalificada): boolean {
      const contrato = contratos.get(seleccion.archivo);
      return contrato?.cambio === seleccion.cambio &&
        seleccion.capacidades.every(capacidad => Object.hasOwn(contrato.criterios, capacidad));
    }

    function claveCaso(capacidad: string, criterio: string, tipo: CasoSeguridad['tipo'], rol?: string): string {
      return JSON.stringify([capacidad, criterio, tipo, rol]);
    }

    export function copiarInventarioAutorizado(
      seleccion: SeleccionCalificada, inventario: readonly CasoSeguridad[],
    ): readonly CasoSeguridad[] | undefined {
      const contrato = contratos.get(seleccion.archivo);
      if (!contrato || !contratoCubreSeleccion(seleccion) || !Array.isArray(inventario) || inventario.length === 0) return;

      const requeridos = new Set(seleccion.capacidades.flatMap(capacidad =>
        contrato.criterios[capacidad].map(ca => claveCaso(capacidad, ca, 'caso'))));
      if (seleccion.cambio === 'verificacion-autorizacion-campos') {
        for (const ca of ['CA-26', 'CA-29']) {
          requeridos.add(claveCaso('autorizacion', ca, 'padre'));
          for (const rol of ['MOZO', 'BARISTA', 'ADMIN']) requeridos.add(claveCaso('autorizacion', ca, 'subcaso', rol));
        }
      }
      const aplicableCa69 = seleccion.archivo === 'tests/seguridad.test.ts' && seleccion.capacidades.includes('sesion');
      const vistos = new Set<string>();
      const copia: CasoSeguridad[] = [];
      for (const caso of inventario as readonly CasoSeguridad[]) {
        if (!caso) return;
        const { cambio, archivo, bloque, capacidad, criterio, tipo } = caso;
        if (cambio !== seleccion.cambio || archivo !== seleccion.archivo || bloque !== seleccion.bloque ||
            typeof capacidad !== 'string' || typeof criterio !== 'string') return;
        const rol = 'rol' in caso ? caso.rol : undefined;
        if (tipo === 'subcaso' ? rol !== 'MOZO' && rol !== 'BARISTA' && rol !== 'ADMIN' :
          (tipo !== 'caso' && tipo !== 'padre') || rol !== undefined) return;
        const clave = claveCaso(capacidad, criterio, tipo, rol);
        if (vistos.has(clave) || (!requeridos.delete(clave) && !(aplicableCa69 && clave === claveCaso('sesion', 'CA-69', 'caso')))) return;
        vistos.add(clave);
        const identidad = { cambio, archivo, bloque, capacidad, criterio };
        copia.push(Object.freeze(tipo === 'subcaso' ? { ...identidad, tipo, rol: caso.rol } : { ...identidad, tipo }));
      }
      return requeridos.size === 0 ? Object.freeze(copia) : undefined;
    }

    function retirarCaso(pendientes: CasoSeguridad[], observado: CasoSeguridad): CasoSeguridad | undefined {
      if (!observado || typeof observado !== 'object') return;
      const { cambio, archivo, bloque, capacidad, criterio, tipo } = observado;
      const rol = 'rol' in observado ? observado.rol : undefined;
      const indice = pendientes.findIndex(caso =>
        caso.cambio === cambio && caso.archivo === archivo && caso.bloque === bloque && caso.capacidad === capacidad &&
        caso.criterio === criterio && caso.tipo === tipo && (caso.tipo === 'subcaso' ? caso.rol : undefined) === rol);
      if (indice < 0) return;
      return pendientes.splice(indice, 1)[0];
    }

    export function mismoInventarioSeguridad(esperado: readonly CasoSeguridad[], observado: readonly CasoSeguridad[]): boolean {
      if (!Array.isArray(observado) || esperado.length !== observado.length) return false;
      const pendientes = [...esperado];
      for (const caso of observado) {
        if (!retirarCaso(pendientes, caso)) return false;
      }
      return pendientes.length === 0;
    }

    export function copiarResultadosAprobados(
      inventario: readonly CasoSeguridad[], observados: readonly ResultadoCasoSeguridad[] | undefined,
    ): readonly ResultadoCasoSeguridad[] | undefined {
      if (!Array.isArray(observados) || inventario.length !== observados.length) return;
      const pendientes = [...inventario];
      const resultados: ResultadoCasoSeguridad[] = [];
      for (const observado of observados) {
        if (observado?.resultado !== 'aprobado') return;
        const caso = retirarCaso(pendientes, observado.caso);
        if (!caso) return;
        resultados.push(Object.freeze({ caso, resultado: 'aprobado' }));
      }
      return pendientes.length === 0 ? Object.freeze(resultados) : undefined;
    }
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
    interface AcreditacionArranqueSeguridad {
      readonly tipo: 'seguridad';
      readonly evidencia: EvidenciaGrafoSeguridad;
      readonly vigencia: AbortSignal;
      readonly solicitarEscucha?: CanalParticipante['solicitarEscuchaPrivada'];
    }

    type AcreditacionArranque =
      | { readonly tipo: 'piloto'; readonly participante: SolicitudParticipante; readonly vigencia: AbortSignal }
      | AcreditacionArranqueSeguridad;

    async function acreditarArranque(
      entrada: EntradaParticipante,
      { canal, admisionSeguridad }: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad'>,
    ): Promise<AcreditacionArranque | undefined> {
      const { entorno, solicitud } = entrada;
      if (!canal) return;
      const { desconexion } = canal;
      if (desconexion.aborted || entorno.NODE_ENV !== 'test' ||
          !participanteValido(solicitud) || entorno.DB_NAME !== solicitud.destino.base ||
          Object.keys(entorno).some(clave => configuracionDeCarga.test(clave))) return;

      const participante = copiarParticipante(solicitud);
      const seleccion = participante.seleccionCalificada;
      if (admisionSeguridad && (!Array.isArray(admisionSeguridad.inventario) || !Array.isArray(admisionSeguridad.modulosAutorizados))) return;
      const inventario = admisionSeguridad && Object.freeze(admisionSeguridad.inventario.map(caso => Object.freeze({ ...caso })));
      const modulos = admisionSeguridad && Object.freeze([...admisionSeguridad.modulosAutorizados]);
      const acreditarGrafo = admisionSeguridad?.acreditarGrafo?.bind(admisionSeguridad);
      const solicitarEscucha = canal.solicitarEscuchaPrivada?.bind(canal);
      const respuesta = await esperarAcreditacion(canal, desconexion, participante);
      if (desconexion.aborted || respuesta?.aceptada !== true ||
          !coincideParticipante(participante, respuesta.participante)) return;

      if (!seleccion) return admisionSeguridad ? undefined : { tipo: 'piloto', participante, vigencia: desconexion };
      if (!inventario || !modulos || !listaExplicita(modulos) || modulos.length === 0) return;
      const alcance = Object.freeze({ participante, inventario });
      const evidencia = await acreditarGrafo?.(alcance, desconexion);
      const declarado = evidencia?.alcance;
      if (desconexion.aborted || !evidencia || !declarado || !coincideParticipante(participante, declarado.participante) ||
          !Array.isArray(evidencia.actividadNoReservada) || evidencia.actividadNoReservada.length !== 0) return;

      const observados = evidencia.modulos;
      if (!listaExplicita(observados) || observados.length !== modulos.length || modulos.some(modulo => !observados.includes(modulo))) return;
      const autorizados = copiarInventarioAutorizado(seleccion, inventario);
      const observadosEnGrafo = copiarInventarioAutorizado(seleccion, declarado.inventario);
      if (!autorizados || !observadosEnGrafo || !mismoInventarioSeguridad(autorizados, observadosEnGrafo) || desconexion.aborted) return;

      return { tipo: 'seguridad', vigencia: desconexion, solicitarEscucha, evidencia: Object.freeze({
        alcance: Object.freeze({ participante, inventario: autorizados }), modulos, actividadNoReservada: Object.freeze([]),
      }) };
    }

    // Acredita únicamente el grafo. El permiso de escucha y la ejecución pertenecen a etapas posteriores.
    export async function acreditarGrafoParticipante(
      entrada: EntradaParticipante,
      efectos: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad'>,
    ): Promise<EvidenciaGrafoSeguridad | undefined> {
      try {
        const arranque = await acreditarArranque(entrada, efectos);
        return arranque?.tipo === 'seguridad' && !arranque.vigencia.aborted ? arranque.evidencia : undefined;
      } catch {
        return undefined;
      }
    }

    interface AdmisionSeguridadAcreditada {
      readonly evidencia: EvidenciaGrafoSeguridad;
      habilitarEscuchaPrivada(): Promise<boolean>;
      observarResultados(observar: ObservarResultadosSeguridad): Promise<SalidaBootstrap>;
    }

    function continuarAdmisionSeguridad(
      { evidencia, vigencia, solicitarEscucha }: AcreditacionArranqueSeguridad,
      efectos: Pick<EfectosBootstrap, 'admisionSeguridad' | 'instalarGuarda'>,
    ): AdmisionSeguridadAcreditada {
      const { alcance } = evidencia;
      const { participante, inventario } = alcance;
      const instalarGuarda = efectos.instalarGuarda.bind(efectos);
      const admision = efectos.admisionSeguridad;
      const escuchar = admision?.escucharPrivado.bind(admision);
      let iniciada = false;

      return Object.freeze({
        evidencia,
        async habilitarEscuchaPrivada() {
          if (iniciada || vigencia.aborted || !escuchar) return false;
          iniciada = true;
          try {
            await instalarGuarda(participante);
            if (vigencia.aborted || !solicitarEscucha) return false;

            const permiso = await solicitarEscucha(alcance, vigencia);
            if (vigencia.aborted || permiso?.autorizada !== true) return false;
            const autorizado = permiso.alcance;
            if (!autorizado || !coincideParticipante(participante, autorizado.participante) ||
                !mismoInventarioSeguridad(inventario, autorizado.inventario)) return false;

            if (vigencia.aborted) return false;
            await escuchar(alcance);
            return !vigencia.aborted;
          } catch {
            return false;
          }
        },
        async observarResultados(observar: ObservarResultadosSeguridad): Promise<SalidaBootstrap> {
          try {
            if (vigencia.aborted) return { codigoSalida: 1 };
            const observados = await observar(alcance, vigencia);
            if (vigencia.aborted) return { codigoSalida: 1 };
            const resultados = copiarResultadosAprobados(inventario, observados);
            return resultados && !vigencia.aborted ? { codigoSalida: 0, resultados } : { codigoSalida: 1 };
          } catch {
            return { codigoSalida: 1 };
          }
        },
      });
    }

    // Continuación ligada al mismo canal que acreditó el grafo, sin despachar la suite.
    // La observación independiente solo valida resultados aislados. El arranque integral los toma de su propia carga.
    export async function prepararAdmisionSeguridad(
      entrada: EntradaParticipante,
      efectos: Pick<EfectosBootstrap, 'canal' | 'admisionSeguridad' | 'instalarGuarda'>,
    ): Promise<AdmisionSeguridadAcreditada | undefined> {
      try {
        const arranque = await acreditarArranque(entrada, efectos);
        if (arranque?.tipo !== 'seguridad' || arranque.vigencia.aborted) return;
        return continuarAdmisionSeguridad(arranque, efectos);
      } catch {
        return undefined;
      }
    }

    export async function arrancarParticipante(
      entrada: EntradaParticipante,
      efectos: EfectosBootstrap,
    ): Promise<SalidaBootstrap> {
      try {
        const arranque = await acreditarArranque(entrada, efectos);
        if (!arranque || arranque.vigencia.aborted) return { codigoSalida: 1 };
        if (arranque.tipo === 'seguridad') {
          const admision = continuarAdmisionSeguridad(arranque, efectos);
          if (!await admision.habilitarEscuchaPrivada() || arranque.vigencia.aborted) return { codigoSalida: 1 };
          const salida = await admision.observarResultados(async ({ participante }) =>
            (await efectos.cargarSuite(participante.seleccion)) ?? undefined);
          return arranque.vigencia.aborted ? { codigoSalida: 1 } : salida;
        }
        const { participante, vigencia } = arranque;
        await efectos.instalarGuarda(participante);
        // La guarda también puede ceder el control mientras se instala.
        if (vigencia.aborted) return { codigoSalida: 1 };
        await efectos.cargarSuite(participante.seleccion);
        return { codigoSalida: vigencia.aborted ? 1 : 0 };
      } catch {
        return { codigoSalida: 1 };
      }
    }

    function configuracionReservadaValida(entrada: EntradaRunner, politica: PoliticaEntrada): boolean {
      const { entorno, heredado, seleccion, precargas } = entrada;
    ✓ • 499ms

## Activity

    $ Get-Content -Encoding UTF8 tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts; rg -n 'AsyncLocalStorage|abrirCasoHttp|obtenerAccesoFixtureUsuario' src scripts tests
    import { setImmediate } from 'node:timers/promises';
    import type { Request, Response } from 'express';
    import type { QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import { arrancarParticipante, type EfectosBootstrap, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
    import type { HttpCasoSeguridad } from '../../scripts/testing/admision-seguridad';
    import type { ConfirmacionCierre } from '../../scripts/testing/cierre-reserva';
    import { crearSesion, sesiones } from '../../src/middleware/sesion';
    import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { UsuarioSesion } from '../../src/tipos';
    import { conUsuarioExclusivo } from '../usuario-exclusivo';

    vi.mock('../../src/db', () => ({ pool: Object.freeze({}) }));
    vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({ obtenerAccesoFixtureUsuario: vi.fn() }));
    vi.mock('../../src/testing/arranque', () => ({
      validarEntornoTesting: () => ({ host: '127.0.0.1', database: 'origen_test', usuario: 'origen_test_app' }),
    }));

    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const username = `fx_${uuid}`;
    const ajeno = { id: 3, username: 'usuario-ajeno' };
    const seleccion = {
      cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
      archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies',
      revision: 'revision-simulada', perfil: 'perfil-simulado',
    };
    const inventario = ['CA-1', 'CA-2', 'CA-3'].map(criterio => ({
      cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
      capacidad: 'sesion-cookies', criterio, tipo: 'caso' as const,
    }));
    const entrada: EntradaParticipante = {
      entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
      solicitud: {
        ejecucion: 'ejecucion-simulada', proceso: { pid: 101, inicio: '123' }, modo: 'test',
        destino: { instancia: 'instancia-simulada', base: 'origen_test' },
        capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
      },
    };

    type Identidad = Pick<UsuarioSesion, 'id' | 'username'>;

    function iniciarSesion({ id, username }: Identidad, cookie: () => void = () => {}) {
      return crearSesion({ headers: {} } as Request, { cookie } as unknown as Response, {
        id, username, rol: 'barista', nombre: null,
      });
    }

    function diferida<T>() {
      let resolver!: (valor: T) => void;
      const promesa = new Promise<T>(resolve => { resolver = resolve; });
      return { promesa, resolver };
    }

    beforeEach(() => {
      expect(process.env.NODE_ENV).toBe('test');
      expect(Object.keys(process.env).filter(clave => /^DB_/i.test(clave))).toEqual([]);
    });
    afterEach(() => sesiones.clear());

    function preparar() {
      const traza: string[] = [];
      const sidAjeno = iniciarSesion(ajeno);
      const sesionAjena = sesiones.get(sidAjeno);
      const retirar = sesiones.delete.bind(sesiones);
      vi.spyOn(sesiones, 'delete').mockImplementation(sid => {
        traza.push(sid === sidAjeno ? 'retirar sesión ajena' : 'retirar sesión propia');
        return retirar(sid);
      });
      let fila: (Identidad & { hash: string }) | undefined;
      const cliente: ConexionFixtureUsuario = {
        async query<R extends QueryResultRow>(texto: string, parametros: unknown[]) {
          const sql = texto.trim().replace(/\s+/g, ' ');
          const [primero, segundo, tercero] = parametros;
          let rows: Identidad[] = [];
          if (sql === 'SELECT id FROM usuarios WHERE username = $1') {
            if (fila && fila.username === primero) rows = [fila];
          } else if (sql.startsWith('INSERT INTO usuarios ') && primero === username && typeof segundo === 'string') {
            traza.push('alta de usuario');
            fila = { id: 7, username, hash: segundo };
            rows = [fila];
          } else if (sql === 'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2') {
            if (fila && fila.username === primero && fila.hash === segundo) rows = [fila];
          } else if (sql === 'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3' &&
                     fila && fila.id === primero && fila.username === segundo && fila.hash === tercero) {
            traza.push('baja de usuario');
            rows = [fila];
            fila = undefined;
          } else if (sql === 'SELECT id FROM usuarios WHERE id = $1 OR username = $2') {
            if (fila && (fila.id === primero || fila.username === segundo)) rows = [fila];
          } else {
            throw new Error('Operación no prevista por el puerto SQL simulado.');
          }
          return { rows: rows as unknown as R[], rowCount: rows.length, command: sql.split(' ', 1)[0], oid: 0, fields: [] };
        },
      };
      const acceso: NonNullable<ReturnType<typeof obtenerAccesoFixtureUsuario>> = {
        async conConsultas(finalidad, _entorno, operar) {
          traza.push(finalidad);
          await operar(cliente);
        },
        retener(motivo) { traza.push(`retener: ${motivo}`); },
      };
      vi.mocked(obtenerAccesoFixtureUsuario).mockReturnValue(acceso);
      return { traza, sidAjeno, sesionAjena, usuarioPresente: () => fila !== undefined };
    }

    function transporte(traza: string[], almacenSesiones = sesiones) {
      const liberarHandler = diferida<void>();
      const liberarAsociado = diferida<void>();
      const finHandler = diferida<ConfirmacionCierre>();
      const finAsociado = diferida<ConfirmacionCierre>();
      const peticionIniciada = diferida<void>();
      const clienteTerminado = diferida<void>();
      let admite = true;
      let trabajo = Promise.resolve();
      const http: HttpCasoSeguridad = {
        almacenSesiones,
        cerrarAdmision() {
          admite = false;
          traza.push('cerrar admisión HTTP');
        },
        confirmarFinSolicitudes: () => finHandler.promesa,
        confirmarFinTrabajoAsociado: () => finAsociado.promesa,
        async limpiarDependencias() { traza.push('limpiar dependencia del caso'); },
      };

      return {
        http, peticionIniciada, liberarHandler, liberarAsociado,
        iniciarLogin(identidad: Identidad) {
          traza.push('iniciar petición');
          iniciarSesion(identidad, () => { traza.push('emitir cookie sin entregarla'); });
          trabajo = Promise.all([
            liberarHandler.promesa.then(() => {
              traza.push('terminar handler');
              finHandler.resolver('confirmado');
            }),
            liberarAsociado.promesa.then(() => {
              iniciarSesion(identidad);
              traza.push('terminar trabajo asociado');
              finAsociado.resolver('confirmado');
            }),
          ]).then(() => undefined);
          peticionIniciada.resolver();
          return clienteTerminado.promesa;
        },
        perderRespuesta() {
          traza.push('perder respuesta', 'cerrar socket');
          clienteTerminado.resolver();
        },
        forzarCierre() { traza.push('forzar cierre del transporte'); },
        perderEvidencia() {
          traza.push('fin HTTP incierto');
          finHandler.resolver('incierto');
          finAsociado.resolver('incierto');
        },
        nuevaPeticion() {
          traza.push(admite ? 'admitir petición nueva' : 'denegar petición nueva');
          return admite;
        },
        async terminarTrabajoSimulado() {
          liberarHandler.resolver();
          liberarAsociado.resolver();
          await trabajo;
        },
      };
    }

    function ejecutar(
      traza: string[], http: HttpCasoSeguridad, caso: (identidad: Identidad) => Promise<void>,
    ) {
      const falloFixture = vi.fn<(error: unknown) => void>();
      const efectos: EfectosBootstrap = {
        canal: {
          desconexion: new AbortController().signal,
          async solicitar(participante) {
            traza.push('acreditar participante');
            return { aceptada: true, participante };
          },
          async solicitarEscuchaPrivada(alcance) {
            traza.push('autorizar escucha');
            return { autorizada: true, alcance };
          },
        },
        admisionSeguridad: {
          inventario, modulosAutorizados: ['suite-simulada'],
          async acreditarGrafo(alcance) {
            traza.push('acreditar grafo');
            return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] };
          },
          async escucharPrivado() { traza.push('escucha simulada'); },
          abrirCasoHttp(marca) {
            expect(marca).toBe(username);
            traza.push('abrir caso HTTP');
            return http;
          },
        },
        async instalarGuarda() { traza.push('instalar guarda'); },
        async cargarSuite() {
          traza.push('cargar suite simulada');
          try {
            await conUsuarioExclusivo('barista', caso, { uuid });
          } catch (error) {
            falloFixture(error);
            throw error;
          }
          return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
        },
      };
      return { salida: arrancarParticipante(entrada, efectos), falloFixture };
    }

    it('CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso', async () => {
      const { traza, sidAjeno, sesionAjena } = preparar();
      const discordante = new Map(sesiones);
      const { http } = transporte(traza, discordante);
      const caso = vi.fn(async () => { traza.push('ejecutar caso dependiente'); });
      const { salida } = ejecutar(traza, http, caso);

      expect(discordante === sesiones).toBe(false);
      expect(discordante.get(sidAjeno) === sesionAjena).toBe(true);
      expect.soft(await salida, traza.join(' → ')).toMatchObject({ codigoSalida: 1 });
      expect.soft(traza).not.toContain('ejecutar caso dependiente');
      expect.soft(traza).not.toContain('preparacion');
      expect.soft(traza).not.toContain('limpieza');
    });

    it('CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login', async () => {
      const { traza, sidAjeno, sesionAjena } = preparar();
      const red = transporte(traza);
      let propia: Identidad | undefined;
      const { salida } = ejecutar(traza, red.http, async identidad => {
        expect(identidad.username).toBe(username);
        propia = identidad;
        await red.iniciarLogin(identidad);
        traza.push('terminar callback');
      });
      const iniciada = await Promise.race([red.peticionIniciada.promesa.then(() => true), salida.then(() => false)]);
      expect(iniciada, traza.join(' → ')).toBe(true);

      try {
        expect([...sesiones.values()].some(({ usuario }) => usuario.id === propia?.id && usuario.username === username)).toBe(true);
        red.perderRespuesta();
        await setImmediate();
        expect.soft(traza.indexOf('cerrar admisión HTTP'), traza.join(' → ')).toBeGreaterThan(traza.indexOf('terminar callback'));
        expect.soft(red.nuevaPeticion(), traza.join(' → ')).toBe(false);
        expect.soft(traza, 'Con el handler pendiente').not.toContain('limpieza');
        expect.soft(traza, 'Con el handler pendiente').not.toContain('limpiar dependencia del caso');
        expect.soft(traza, 'Con el handler pendiente').not.toContain('retirar sesión propia');

        red.liberarHandler.resolver();
        await setImmediate();
        expect.soft(traza, 'Con el trabajo asociado pendiente').not.toContain('limpieza');
        expect.soft(traza, 'Con el trabajo asociado pendiente').not.toContain('limpiar dependencia del caso');
      } finally {
        await red.terminarTrabajoSimulado();
      }

      expect.soft(await salida).toMatchObject({ codigoSalida: 0 });
      expect.soft(traza.filter(paso => [
        'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'terminar handler',
        'terminar trabajo asociado', 'limpiar dependencia del caso', 'retirar sesión propia', 'baja de usuario',
      ].includes(paso)), traza.join(' → ')).toEqual([
        'abrir caso HTTP', 'preparacion', 'cerrar admisión HTTP', 'terminar handler',
        'terminar trabajo asociado', 'limpiar dependencia del caso',
        'retirar sesión propia', 'retirar sesión propia', 'baja de usuario',
      ]);
      expect.soft(sesiones.size).toBe(1);
      expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
    });

    it('CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original', async () => {
      const { traza, sidAjeno, sesionAjena, usuarioPresente } = preparar();
      const red = transporte(traza);
      const errorOriginal = new Error('El caso perdió la respuesta.');
      const { salida, falloFixture } = ejecutar(traza, red.http, async identidad => {
        await red.iniciarLogin(identidad);
        traza.push('fallar callback');
        throw errorOriginal;
      });
      const iniciada = await Promise.race([red.peticionIniciada.promesa.then(() => true), salida.then(() => false)]);
      expect(iniciada, traza.join(' → ')).toBe(true);

      try {
        red.perderRespuesta();
        await setImmediate();
        red.forzarCierre();
        expect.soft(traza, 'El cierre forzado no habilita la limpieza').not.toContain('limpieza');
        red.perderEvidencia();

        expect.soft(await salida, traza.join(' → ')).toEqual({ codigoSalida: 1 });
        const fallo: unknown = falloFixture.mock.calls[0]?.[0];
        expect.soft(fallo, 'El error debe incluir el fallo de drenaje').toBeInstanceOf(AggregateError);
        if (fallo instanceof AggregateError) {
          expect.soft(fallo.errors[0]).toBe(errorOriginal);
          expect.soft(fallo.errors[1]).toBeInstanceOf(Error);
          expect.soft(fallo.errors[1]).toHaveProperty('message', expect.stringMatching(/drenaje|trabajo HTTP/i));
        }
        expect.soft(traza, traza.join(' → ')).toContain('retener: limpieza-pendiente');
        expect.soft(traza).not.toContain('limpiar dependencia del caso');
        expect.soft(traza).not.toContain('retirar sesión propia');
        expect.soft(traza).not.toContain('baja de usuario');
        expect.soft(usuarioPresente()).toBe(true);
        expect.soft([...sesiones.values()].some(({ usuario }) => usuario.username === username)).toBe(true);
        expect.soft(sesiones.get(sidAjeno) === sesionAjena).toBe(true);
      } finally {
        await red.terminarTrabajoSimulado();
      }
    });
    src\testing\proveedor-conexiones-reservadas.ts:72:export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    tests\vitest\usuario-exclusivo-reserva.vitest.test.ts:185:  const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
    tests\vitest\usuario-exclusivo-reserva.vitest.test.ts:186:  const acceso = obtenerAccesoFixtureUsuario(pool);
    tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:9:import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:14:vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({ obtenerAccesoFixtureUsuario: vi.fn() }));
    tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:96:  const acceso: NonNullable<ReturnType<typeof obtenerAccesoFixtureUsuario>> = {
    tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:103:  vi.mocked(obtenerAccesoFixtureUsuario).mockReturnValue(acceso);
    tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:191:      abrirCasoHttp(marca) {
    scripts\testing\admision-seguridad.ts:54:  abrirCasoHttp?(username: string): HttpCasoSeguridad;
    tests\usuario-exclusivo.ts:8:import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
    tests\usuario-exclusivo.ts:78:  const reserva = obtenerAccesoFixtureUsuario(pool);
    ✓ • 662ms

## Activity

    $ Get-Content .agents/skills/openspec-apply-change/SKILL.md -Encoding UTF8; openspec status --change adopcion-reserva-seguridad --json; openspec instructions apply --change adopcion-reserva-seguridad --json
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
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"adopcion-reserva-seguridad\" --json to inspect implementation progress."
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
      "changeName": "adopcion-reserva-seguridad",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad",
      "schemaName": "spec-driven",
      "contextFiles": {
        "proposal": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\proposal.md"
        ],
        "specs": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\specs\\reserva-exclusiva-testing\\spec.md"
        ],
        "design": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\design.md"
        ],
        "tasks": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md"
        ]
      },
      "progress": {
        "total": 13,
        "complete": 3,
        "remaining": 10
      },
      "tasks": [
        {
          "id": "1",
          "description": "1.1 Obtener aprobación e integración de la especificación y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar aprobación e integración antes del TDD.",
          "done": true,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 5
        },
        {
          "id": "2",
          "description": "1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 6
        },
        {
          "id": "3",
          "description": "2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.",
          "done": true,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 10
        },
        {
          "id": "4",
          "description": "2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.",
          "done": true,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 11
        },
        {
          "id": "5",
          "description": "3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 15
        },
        {
          "id": "6",
          "description": "3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 16
        },
        {
          "id": "7",
          "description": "4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 20
        },
        {
          "id": "8",
          "description": "4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 21
        },
        {
          "id": "9",
          "description": "5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 25
        },
        {
          "id": "10",
          "description": "5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 26
        },
        {
          "id": "11",
          "description": "6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 30
        },
        {
          "id": "12",
          "description": "6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar sus precondiciones de GraphQL, REST, archivos y procesos y los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 31
        },
        {
          "id": "13",
          "description": "6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-seguridad\\tasks.md",
          "line": 32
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
    ✓ • 1.52s

## Reasoning

**Defining one-use port claims**

**Adding failure scope marker**

## Reasoning

**Handling dependency cleanup failures**

## Activity

    $ Get-Content -Encoding UTF8 -Path openspec/changes/adopcion-reserva-seguridad/proposal.md,openspec/changes/adopcion-reserva-seguridad/design.md,openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md,openspec/changes/adopcion-reserva-seguridad/tasks.md
    # Adopción de la reserva para pruebas de seguridad

    ## Por qué

    Los consumidores de C necesitan ejecutar casos HTTP de seguridad con recursos propios y cierre verificable. La entrada reservada actual admite catálogo y pedidos, mientras que las suites históricas de seguridad cargan hooks y dependencias adicionales.

    ## Qué cambia

    - Incorporar admisiones explícitas e independientes para falla 30, CSRF TP4 y CSRF de cookies. Acreditar el participante y su selección antes de cargar el grafo de la suite.
    - Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
    - Definir la verificación aislada y la acreditación operativa de las interfaces de E mediante un recorrido controlado, específico y autorizado que pueda ejecutarse antes de que C implemente sus casos. La entrega incluye el contrato de preparación, persistencia, limpieza y evidencia. Los consumidores reales se validan después, por selección.

    ## Capacidades

    ### Capacidades nuevas

    Ninguna.

    ### Capacidades modificadas

    - `reserva-exclusiva-testing` incorpora la admisión, el ciclo de vida y la verificación de las selecciones de seguridad. El contrato previo está en el change homónimo. Los contratos de los consumidores y de la fixture se referencian desde el diseño.

    ## Impacto

    E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. Una vez aprobada e integrada esta especificación, E puede desarrollar las adaptaciones sobre `feat/infra-reserva-compartida-impl` y presentar la infraestructura completa para C a revisión e integración conjunta. La revisión de todos sus mecanismos y la integración preceden a la acreditación operativa.

    El alcance se limita a infraestructura de testing y su documentación. Quedan fuera producción, SDL, dependencias, frontend, retiro del GET CSRF, Playwright, adaptación de los casos de C y habilitación de runners generales. Catálogo, pedidos, migración funcional, falla 30 y los recorridos CSRF conservan autorizaciones independientes.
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

    El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket ni la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

    Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.

    ### TDD aislado y acreditación posterior

    Ejercitar los mecanismos reales con puertos simulados de canal, instalación y carga, conexiones, HTTP, recursos y cierre. Registrar una traza trazable por CA. Inyectar aceptación, rechazo, pérdidas entre pasos, respuestas perdidas con handler todavía activo, duplicados y cierres incompletos. Usar fixtures sin credenciales y detectores de `Pool`, `Client`, red y lanzamiento de procesos, sin usar la app ni las suites reales para el RED/GREEN de E. Mantener `NODE_ENV=test`, ausencia de `DB_*`, guard de pg antes del setup de estado y restauración. Clasificar por separado los criterios de conservación ya verdes y los fallos auténticos de mecanismos nuevos.

    Una vez aprobada e integrada la especificación, las adaptaciones de E pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Presentar la infraestructura completa requerida por C a revisión e integración conjunta. Revisar todos los mecanismos de la rama compartida y de la adopción, incluida su evidencia aislada, antes de la acreditación operativa.

    Tras integrar esa revisión, E acredita sus interfaces mediante un recorrido controlado, específico y autorizado que pueda ejecutarse sin que estén implementados los casos de C. Usar un perfil existente acreditado, un destino privado autorizado, custodia vigente y una selección exacta aprobada para ese recorrido. Verificar continuidad de reserva, proveedor y almacén de sesiones, transporte, drenaje, limpieza propia y cierre positivo. Registrar revisión, alcance, resultado y evidencia saneada. Esta acreditación precede al trabajo dependiente de C y tiene alcance limitado a las interfaces evaluadas.

    La validación posterior de los consumidores reales exige su propia selección exacta y revisada, guardas y hooks compatibles, ventana coordinada, custodia vigente y conformidad del equipo. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. El recorrido de E y las validaciones de C usan las modalidades existentes dentro de sus respectivas autorizaciones. Los runners generales tienen su propio acuerdo de integración.

    ## Decisiones pendientes y dependencias operativas

    - Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan pendientes la revisión e integración conjunta de la infraestructura completa de E y la acreditación de sus interfaces. Las excepciones de verde inicial de los changes de C requieren aprobación grupal específica.
    - `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
    - Los inventarios exactos de Node y las ventanas se cierran con C sobre la revisión integrada. La selección afectada queda denegada mientras falte evidencia de registro exclusivo, hooks seguros o recursos compatibles. Confirmar que CA-72 dispone del producto activo exigido con una provisión individual autorizada o una fila existente cuya preservación sea verificable. Si la ruta REST deja de estar disponible, el recorrido queda bloqueado hasta la coordinación que exige la adaptación. No se adopta un sustituto automáticamente.

    ## Riesgos y mitigaciones

    - La coincidencia parcial por número admite casos homónimos. Usar la identidad completa de la selección y comprobar su inventario.
    - Una respuesta perdida o un socket cerrado puede ocultar actividad pendiente. Mantener cerradas la admisión y las bajas hasta recibir evidencia del servidor.
    - El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso asignado por el supervisor y con el grafo revisado.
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
    - **WHEN** E acredita sus interfaces mediante un recorrido controlado, específico y autorizado en una modalidad existente, o se realiza la validación posterior de una selección de consumidores reales de C
    - **THEN** se registra revisión, perfil y modo saneados, selección, resultados individuales, código de salida, comprobación de propiedad y limpieza y evidencia positiva de cierre
    - **AND** la acreditación de E puede completarse antes de que C implemente sus casos, habilita la entrega de las interfaces y tiene alcance limitado a los mecanismos evaluados
    - **AND** la validación posterior de consumidores requiere su propia autorización y evidencia por selección
    - **AND** un fallo contractual, una ejecución inválida por infraestructura y un resultado sin cierre acreditado quedan identificados en la evidencia, sin extender la autorización a otra selección.
    # Tareas

    ## 1. Aprobación SDD

    - [x] 1.1 Obtener aprobación e integración de la especificación y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar aprobación e integración antes del TDD.
    - [ ] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.

    ## 2. TDD aislado de admisión y selección

    - [x] 2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.
    - [x] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.

    ## 3. TDD aislado de peticiones, fixtures y cierre

    - [ ] 3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.
    - [ ] 3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.

    ## 4. Revisión e integración

    - [ ] 4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
    - [ ] 4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.

    ## 5. Acreditación operativa de infraestructura

    - [ ] 5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.
    - [ ] 5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.

    ## 6. Entrega de interfaces a C y validación por selección

    - [ ] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
    - [ ] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar sus precondiciones de GraphQL, REST, archivos y procesos y los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
    - [ ] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.
    ✓ • 92ms

## Activity

    $ Get-Content -Encoding UTF8 scripts/testing/admision-seguridad.ts -TotalCount 67; Get-Content -Encoding UTF8 scripts/testing/bootstrap-reserva.ts -TotalCount 12; Get-Content -Encoding UTF8 src/testing/proveedor-conexiones-reservadas.ts | Select-Object -Skip 270 -First 34; Get-Content -Encoding UTF8 tests/vitest/usuario-exclusivo.vitest.test.ts -TotalCount 90; git show --stat 59071be
    import type { SeleccionCalificada, SolicitudParticipante } from './bootstrap-reserva';
    import type { ConfirmacionCierre } from './cierre-reserva';
    import type { Sesion } from '../../src/tipos';

    type IdentidadCriterio = Pick<SeleccionCalificada, 'cambio' | 'archivo' | 'bloque'> & {
      readonly capacidad: string;
      readonly criterio: string;
    };

    export type CasoSeguridad = IdentidadCriterio & (
      | { readonly tipo: 'caso' | 'padre' }
      | { readonly tipo: 'subcaso'; readonly rol: 'MOZO' | 'BARISTA' | 'ADMIN' }
    );

    export interface AlcanceSeguridad {
      readonly participante: SolicitudParticipante;
      readonly inventario: readonly CasoSeguridad[];
    }

    export interface EvidenciaGrafoSeguridad {
      readonly alcance: AlcanceSeguridad;
      readonly modulos: readonly string[];
      readonly actividadNoReservada: readonly (
        'hook-historico' | 'preparacion-global' | 'limpieza-global' | 'solo-dobles'
      )[];
    }

    export type AcreditacionEscuchaSeguridad =
      | { readonly autorizada: true; readonly alcance: AlcanceSeguridad }
      | { readonly autorizada: false };

    export interface ResultadoCasoSeguridad {
      readonly caso: CasoSeguridad;
      readonly resultado: 'aprobado' | 'fallido' | 'skip' | 'todo';
    }

    export type ObservarResultadosSeguridad = (
      alcance: AlcanceSeguridad, vigencia: AbortSignal,
    ) => Promise<readonly ResultadoCasoSeguridad[] | undefined>;

    export interface HttpCasoSeguridad {
      readonly almacenSesiones: ReadonlyMap<string, Sesion>;
      cerrarAdmision(): void;
      confirmarFinSolicitudes(): Promise<ConfirmacionCierre>;
      confirmarFinTrabajoAsociado(): Promise<ConfirmacionCierre>;
      limpiarDependencias(): Promise<void>;
    }

    export interface PuertosAdmisionSeguridad {
      readonly inventario: readonly CasoSeguridad[];
      readonly modulosAutorizados: readonly string[];
      acreditarGrafo?(alcance: AlcanceSeguridad, vigencia: AbortSignal): Promise<EvidenciaGrafoSeguridad | undefined>;
      escucharPrivado(alcance: AlcanceSeguridad): Promise<void>;
      abrirCasoHttp?(username: string): HttpCasoSeguridad;
    }

    interface ContratoSeguridad {
      readonly cambio: string;
      readonly criterios: Readonly<Record<string, readonly string[]>>;
    }

    // Identidades lógicas. El registro físico de Node se acredita por separado.
    const contratos = new Map<string, ContratoSeguridad>([
      ['tests/seguridad-graphql.test.ts', {
        cambio: 'verificacion-autorizacion-campos', criterios: { autorizacion: ['CA-24', 'CA-25', 'CA-27', 'CA-28'] },
      }],
      ['tests/seguridad.test.ts', {
    import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';
    import { identificadorExplicito } from '../../src/testing/reserva-exclusiva';
    import { posix } from 'node:path';
    import {
      contratoCubreSeleccion, copiarInventarioAutorizado, copiarResultadosAprobados, esArchivoSeguridad, mismoInventarioSeguridad,
    } from './admision-seguridad';
    import type {
      AcreditacionEscuchaSeguridad, AlcanceSeguridad, EvidenciaGrafoSeguridad, ObservarResultadosSeguridad, PuertosAdmisionSeguridad,
      ResultadoCasoSeguridad,
    } from './admision-seguridad';

    export type EntornoExplicito = Readonly<Record<string, string | undefined>>;
        const prestado = await adquirir('pool-directo', propositoFixture);
        return prestado.query<Fila>(sql, valores);
      }

      const fixtureUsuario: AccesoFixtureUsuario = {
        async conConsultas(finalidad, entorno, operar) {
          await acreditar('preparacion', 'limpieza');
          if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
              entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
            throw new Error('Destino de pruebas no autorizado.');
          }
          let faseActiva = true;
          try {
            await operar({
              async query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]) {
                if (!faseActiva) throw new Error('La fase de consultas del usuario de prueba ya finalizó.');
                return consultaDirecta<Fila>(sql, parametros, finalidad);
              },
            });
          } finally {
            faseActiva = false;
          }
          exigirVigencia();
        },
        retener(motivo) {
          if (!barreraRetenida) retenerBarrera(motivo);
        },
      };

      const fachada = Object.assign(new EventEmitter(), {
        async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
          }
    import { randomUUID } from 'node:crypto';
    import { afterEach, expect, it, vi } from 'vitest';
    import { conUsuarioExclusivo } from '../usuario-exclusivo';

    vi.mock('bcryptjs', () => ({ default: { hash: async () => 'hash-simulado' } }));

    type Fila = { id: number; username: string };
    type Consulta = (sql: string, valores?: unknown[]) => Promise<{ rows: Fila[]; rowCount: number }>;
    type Cliente = { query: Consulta; release(): void };
    const dobles = vi.hoisted(() => ({
      destino: { host: '127.0.0.1', port: 5432, database: 'origen_test', user: 'origen_test_app' },
      query: vi.fn<Consulta>(),
      connect: vi.fn<() => Promise<Cliente>>(),
      validar: vi.fn(),
      verificar: vi.fn(),
    }));
    vi.mock('../../src/db', () => ({ query: dobles.query, pool: { options: dobles.destino, connect: dobles.connect } }));
    vi.mock('../../src/testing/arranque', () => ({ validarEntornoTesting: dobles.validar }));
    vi.mock('../../src/testing/aislamiento', () => ({ verificarPrivilegiosTesting: dobles.verificar }));

    afterEach(() => { vi.unstubAllEnvs(); });

    function escenario() {
      vi.stubEnv('DB_PORT', String(dobles.destino.port));
      const filas = new Map<number, Fila>();
      const eventos: string[] = [];
      const opciones = {
        colision: false, residuo: false, falloBorrado: false, sinRespuesta: false,
        recuperacionAmbigua: false,
      };
      let siguiente = 1;
      const ejecutar: Consulta = async (sql, valores = []) => {
        const sentencia = sql.trim().replace(/\s+/g, ' ').toLowerCase();
        const resultado = (rows: Fila[]) => ({ rows, rowCount: rows.length });
        if (sentencia.startsWith('select password')) return resultado([]);
        const coincide = (fila: Fila) => {
          const condiciones = [...sentencia.matchAll(/\b(id|username)\s*=\s*\$(\d+)/g)];
          if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada');
          return condiciones.every(([, campo, indice]) =>
            fila[campo as keyof Fila] === valores[Number(indice) - 1]);
        };
        if (sentencia.startsWith('insert into usuarios')) {
          const [username, hash] = valores;
          if (typeof username !== 'string') throw new Error('Falta username parametrizado');
          eventos.push('alta');
          if (opciones.colision) {
            filas.set(99, { id: 99, username });
            if (!sentencia.includes('do update')) {
              if (sentencia.includes('do nothing')) return resultado([]);
              throw Object.assign(new Error('Colisión'), { code: '23505' });
            }
            eventos.push('sobrescritura');
            return resultado([]);
          }
          if (hash === 'hash-simulado') eventos.push('hash');
          const fila = { id: siguiente++, username };
          filas.set(fila.id, fila);
          // Respuesta contradictoria del doble para probar el rechazo ante dos candidatos.
          if (opciones.recuperacionAmbigua) filas.set(99, { id: 99, username });
          if (opciones.sinRespuesta) throw new Error('Alta sin respuesta');
          return resultado(sentencia.includes('returning') ? [fila] : []);
        }
        const seleccion = [...filas.values()].filter(coincide);
        if (sentencia.startsWith('select')) {
          eventos.push('lectura');
          return resultado(seleccion);
        }
        if (sentencia.startsWith('delete from usuarios')) {
          eventos.push('baja');
          if (opciones.falloBorrado) throw new Error('Fallo de baja');
          if (!opciones.residuo) seleccion.forEach(fila => filas.delete(fila.id));
          return resultado(seleccion);
        }
        throw new Error('SQL inesperado');
      };
      dobles.query.mockImplementation(ejecutar);
      dobles.validar.mockImplementation(() => {
        eventos.push('configuración');
        return { host: dobles.destino.host, database: 'origen_test', usuario: 'origen_test_app' };
      });
      dobles.connect.mockImplementation(async () => {
        const cliente = { ...dobles.destino, query: vi.fn(ejecutar), release: vi.fn() };
        return cliente;
      });
      dobles.verificar.mockResolvedValue(undefined);
      return { filas, eventos, opciones };
    }

    it('CA-71: una colisión no autoriza actualizar ni retirar al usuario previo', async () => {
      const { opciones, filas, eventos } = escenario();
    commit 59071bea1c4f996f70407e187d909c4a879d9f80
    Author: Ailén Villalba <ailuv0324@gmail.com>
    Date:   Wed Dec 23 04:12:41 2026 -0300

        test: RED de identidad de sesiones y drenaje HTTP reservado

        Co-authored-by: Codex <codex@openai.com>

     scripts/testing/admision-seguridad.ts              |  11 +
     ...ion-reserva-seguridad-ciclo-http.vitest.test.ts | 308 +++++++++++++++++++++
     2 files changed, 319 insertions(+)
    ✓ • 182ms

## Reasoning

**Reordeno la inicialización del fixture**

**Ajusto el cierre del fixture**

## Reasoning

**Refining drain cancellation**

**Reviewing release dependencies**

## Reasoning

**Preparo el validador del método almacenado**

**Preparo el arnés de regresiones**

## Assistant

El bootstrap ya tiene un punto de entrada después de acreditar la escucha. Voy a usar ese punto para vincular la carga a un contexto asíncrono y mantener la firma de la fixture. El puerto se asignará una sola vez, y la limpieza dependerá de dos confirmaciones explícitas del servidor.

## Activity

    file changes: Completed · 3 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\bootstrap-reserva.ts
    @@ -3,2 +3,3 @@
     import { posix } from 'node:path';
    +import { conCicloHttpSeguridad } from './ciclo-http-seguridad';
     import {
    @@ -366,2 +367,4 @@
         if (arranque.tipo === 'seguridad') {
    +      const puertos = efectos.admisionSeguridad;
    +      const abrirCasoHttp = puertos?.abrirCasoHttp?.bind(puertos);
           const admision = continuarAdmisionSeguridad(arranque, efectos);
    @@ -369,3 +372,4 @@
           const salida = await admision.observarResultados(async ({ participante }) =>
    -        (await efectos.cargarSuite(participante.seleccion)) ?? undefined);
    +        (await conCicloHttpSeguridad(abrirCasoHttp, arranque.vigencia, () =>
    +          efectos.cargarSuite(participante.seleccion))) ?? undefined);
           return arranque.vigencia.aborted ? { codigoSalida: 1 } : salida;
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\ciclo-http-seguridad.ts
    import { AsyncLocalStorage } from 'node:async_hooks';
    import type { Sesion } from '../../src/tipos';
    import type { HttpCasoSeguridad, PuertosAdmisionSeguridad } from './admision-seguridad';

    interface VinculoHttpCaso {
      drenar(limpiarDependencias: boolean): Promise<void>;
      terminar(): void;
    }

    type VincularCaso = (
      username: string, sesiones: ReadonlyMap<string, Sesion>, tieneProveedorReservado: boolean,
    ) => VinculoHttpCaso;

    const vincularCasoActivo = new AsyncLocalStorage<VincularCaso>();
    // La identidad del puerto solo se reclama una vez, incluso entre admisiones concurrentes.
    const puertosAsignados = new WeakSet<HttpCasoSeguridad>();

    export function vincularHttpCasoSeguridad(
      username: string, sesiones: ReadonlyMap<string, Sesion>, tieneProveedorReservado: boolean,
    ): VinculoHttpCaso | undefined {
      return vincularCasoActivo.getStore()?.(username, sesiones, tieneProveedorReservado);
    }

    async function confirmarDrenaje(
      vigencia: AbortSignal,
      confirmarSolicitudes: HttpCasoSeguridad['confirmarFinSolicitudes'],
      confirmarTrabajo: HttpCasoSeguridad['confirmarFinTrabajoAsociado'],
    ): Promise<void> {
      const error = new Error('No se pudo confirmar el drenaje HTTP del caso.');
      let cancelar!: () => void;
      const cancelacion = new Promise<never>((_, rechazar) => { cancelar = () => rechazar(error); });
      async function confirmar(observar: typeof confirmarSolicitudes) {
        if (await observar() !== 'confirmado') throw error;
      }

      vigencia.throwIfAborted();
      vigencia.addEventListener('abort', cancelar, { once: true });
      try {
        await Promise.race([cancelacion, Promise.all([confirmar(confirmarSolicitudes), confirmar(confirmarTrabajo)])]);
        vigencia.throwIfAborted();
      } finally {
        vigencia.removeEventListener('abort', cancelar);
      }
    }

    export async function conCicloHttpSeguridad<T>(
      abrirCasoHttp: PuertosAdmisionSeguridad['abrirCasoHttp'],
      vigenciaAdmision: AbortSignal,
      cargarSuite: () => Promise<T>,
    ): Promise<T> {
      const ambito = new AbortController();
      const vigencia = AbortSignal.any([vigenciaAdmision, ambito.signal]);
      const casosActivos = new Set<string>();
      let fallo = false;

      const vincular: VincularCaso = (username, sesiones, tieneProveedorReservado) => {
        try {
          vigencia.throwIfAborted();
          if (!tieneProveedorReservado || casosActivos.has(username)) throw new Error();
          const puerto = abrirCasoHttp?.(username);
          if (!puerto || puertosAsignados.has(puerto)) throw new Error();
          puertosAsignados.add(puerto);
          if (puerto.almacenSesiones !== sesiones) throw new Error();
          const cerrarAdmision = puerto.cerrarAdmision.bind(puerto);
          const confirmarSolicitudes = puerto.confirmarFinSolicitudes.bind(puerto);
          const confirmarTrabajo = puerto.confirmarFinTrabajoAsociado.bind(puerto);
          const limpiar = puerto.limpiarDependencias.bind(puerto);
          vigencia.throwIfAborted();
          casosActivos.add(username);

          return {
            async drenar(limpiarDependencias) {
              try {
                cerrarAdmision();
                await confirmarDrenaje(vigencia, confirmarSolicitudes, confirmarTrabajo);
              } catch {
                fallo = true;
                throw new Error('No se pudo confirmar el drenaje HTTP del caso.');
              }
              if (!limpiarDependencias) return;
              try {
                vigencia.throwIfAborted();
                await limpiar();
                vigencia.throwIfAborted();
              } catch {
                fallo = true;
                throw new Error('Falló la limpieza de dependencias del caso HTTP.');
              }
            },
            terminar() { casosActivos.delete(username); },
          };
        } catch {
          fallo = true;
          throw new Error('No se acreditó el puerto HTTP y su almacén de sesiones para el caso reservado.');
        }
      };

      try {
        const resultado = await vincularCasoActivo.run(vincular, cargarSuite);
        if (fallo || casosActivos.size || vigencia.aborted) throw new Error('El ciclo HTTP reservado no quedó acreditado.');
        return resultado;
      } finally {
        ambito.abort();
      }
    }
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\usuario-exclusivo.ts
    @@ -9,2 +9,3 @@
     import type { Rol } from '../src/tipos';
    +import { vincularHttpCasoSeguridad } from '../scripts/testing/ciclo-http-seguridad';

    @@ -44,3 +45,3 @@

    -/** El caso retira sus dependencias antes de devolver el control. Con reserva, la fixture retira las sesiones propias. */
    +/** En seguridad reservada se drena HTTP antes de retirar las dependencias, sesiones y usuario del caso. */
     export async function conUsuarioExclusivo(
    @@ -78,2 +79,3 @@
       const reserva = obtenerAccesoFixtureUsuario(pool);
    +  const cicloHttp = vincularHttpCasoSeguridad(username, sesiones, reserva !== undefined);
       const errores: unknown[] = [];
    @@ -82,2 +84,3 @@
       let altaSinIdentidad = false;
    +  let casoIniciado = false;
       let motivoLimpieza: 'limpieza-pendiente' | 'propiedad-dudosa' = 'limpieza-pendiente';
    @@ -178,3 +181,6 @@
         }
    -    if (id !== undefined && !errores.length) await caso({ id, username, password });
    +    if (id !== undefined && !errores.length) {
    +      casoIniciado = true;
    +      await caso({ id, username, password });
    +    }
       } catch (error) {
    @@ -182,9 +188,12 @@
       } finally {
    -    if (reserva ? id !== undefined : altaIntentada) {
    -      try {
    +    try {
    +      if (cicloHttp) await cicloHttp.drenar(casoIniciado);
    +      if (reserva ? id !== undefined : altaIntentada) {
             await ejecutarFase('limpieza', limpiar);
    -      } catch (error) {
    -        errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
    -        retener(motivoLimpieza);
           }
    +    } catch (error) {
    +      errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
    +      retener(motivoLimpieza);
    +    } finally {
    +      cicloHttp?.terminar();
         }

## Reasoning

**Adding missing-port test**

**Adding rejection-path tests**

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts
    import type { QueryResultRow } from 'pg';
    import { beforeEach, expect, it, vi } from 'vitest';
    import type { HttpCasoSeguridad, PuertosAdmisionSeguridad } from '../../scripts/testing/admision-seguridad';
    import { arrancarParticipante, type EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
    import { sesiones } from '../../src/middleware/sesion';
    import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
    import { conUsuarioExclusivo } from '../usuario-exclusivo';

    vi.mock('../../src/db', () => ({ pool: Object.freeze({}) }));
    vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({ obtenerAccesoFixtureUsuario: vi.fn() }));
    vi.mock('../../src/testing/arranque', () => ({
      validarEntornoTesting: () => ({ host: '127.0.0.1', database: 'origen_test', usuario: 'origen_test_app' }),
    }));
    vi.mock('bcryptjs', () => ({ default: { hash: async () => 'hash-simulado' } }));

    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const otroUuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe92';
    const seleccion = {
      cambio: 'adaptacion-tests-tp4-csrf-graphql', capacidades: ['sesion-cookies'],
      archivo: 'tests/seguridad-sesion-cookies.test.ts', bloque: 'bloque-simulado-cookies',
      revision: 'revision-simulada', perfil: 'perfil-simulado',
    };
    const inventario = ['CA-1', 'CA-2', 'CA-3'].map(criterio => ({
      cambio: seleccion.cambio, archivo: seleccion.archivo, bloque: seleccion.bloque,
      capacidad: 'sesion-cookies', criterio, tipo: 'caso' as const,
    }));

    beforeEach(() => {
      expect(process.env.NODE_ENV).toBe('test');
      expect(Object.keys(process.env).some(clave => /^DB_/i.test(clave))).toBe(false);
    });

    function preparar() {
      const traza: string[] = [];
      let usuario: { id: number; username: unknown } | undefined;
      const cliente: ConexionFixtureUsuario = {
        async query<R extends QueryResultRow>(sql: string, parametros: unknown[]) {
          let rows: object[] = [];
          let rowCount = 0;
          if (sql.startsWith('INSERT')) {
            usuario = { id: 7, username: parametros[0] };
            rows = [usuario];
            traza.push('alta');
          } else if (sql.startsWith('SELECT id, username') && usuario) {
            rows = [usuario];
          } else if (sql.startsWith('DELETE') && usuario) {
            usuario = undefined;
            rowCount = 1;
            traza.push('baja');
          }
          return { rows: rows as R[], rowCount: rowCount || rows.length, command: '', oid: 0, fields: [] };
        },
      };
      const conConsultas = vi.fn<NonNullable<ReturnType<typeof obtenerAccesoFixtureUsuario>>['conConsultas']>(
        async (finalidad, _entorno, operar) => {
          traza.push(finalidad);
          await operar(cliente);
        },
      );
      vi.mocked(obtenerAccesoFixtureUsuario).mockReturnValue({
        conConsultas,
        retener(motivo) { traza.push(`retener: ${motivo}`); },
      });

      const http: HttpCasoSeguridad = {
        almacenSesiones: sesiones,
        cerrarAdmision() { traza.push('cerrar admisión'); },
        async confirmarFinSolicitudes() { traza.push('fin solicitudes'); return 'confirmado'; },
        async confirmarFinTrabajoAsociado() { traza.push('fin trabajo asociado'); return 'confirmado'; },
        async limpiarDependencias() { traza.push('limpiar dependencias'); },
      };

      function arrancar(
        abrirCasoHttp: PuertosAdmisionSeguridad['abrirCasoHttp'], ejecutar: () => Promise<void>,
        ejecucion = 'ejecucion-simulada',
      ) {
        const entrada: EntradaParticipante = {
          entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' },
          solicitud: {
            ejecucion, proceso: { pid: 101, inicio: '123' }, modo: 'test',
            destino: { instancia: 'instancia-simulada', base: 'origen_test' },
            capacidades: ['leer', 'preparar', 'escuchar'], seleccion: [seleccion.archivo], seleccionCalificada: seleccion,
          },
        };
        return arrancarParticipante(entrada, {
          canal: {
            desconexion: new AbortController().signal,
            async solicitar(participante) { return { aceptada: true, participante }; },
            async solicitarEscuchaPrivada(alcance) { return { autorizada: true, alcance }; },
          },
          admisionSeguridad: {
            inventario, modulosAutorizados: ['suite-simulada'], abrirCasoHttp,
            async acreditarGrafo(alcance) {
              return { alcance, modulos: ['suite-simulada'], actividadNoReservada: [] };
            },
            async escucharPrivado() { traza.push('escucha autorizada'); },
          },
          async instalarGuarda() {},
          async cargarSuite() {
            await ejecutar();
            return inventario.map(caso => ({ caso, resultado: 'aprobado' }));
          },
        });
      }
      return { traza, arrancar, http, conConsultas, usuarioPresente: () => usuario !== undefined };
    }

    it('CA-19/CA-25: sin puerto HTTP la fixture reservada rechaza la preparación aunque la suite informe éxito', async () => {
      const { arrancar, traza, conConsultas } = preparar();
      const caso = vi.fn(async () => {});
      const salida = await arrancar(undefined, async () => {
        await expect(conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow(/puerto HTTP/);
      });

      expect(salida).toEqual({ codigoSalida: 1 });
      expect(traza).toEqual(['escucha autorizada']);
      expect(conConsultas).not.toHaveBeenCalled();
      expect(caso.mock.calls.length).toBe(0);
    });

    it('CA-19/CA-25: un puerto asignado a otro usuario y otra admisión no puede reutilizarse', async () => {
      const { arrancar, http, traza, conConsultas } = preparar();
      const abrir = vi.fn(() => http);
      const primera = await arrancar(abrir, () => conUsuarioExclusivo('barista', async () => {}, { uuid }));
      expect(primera.codigoSalida).toBe(0);
      expect(traza).toEqual([
        'escucha autorizada', 'preparacion', 'alta', 'cerrar admisión', 'fin solicitudes',
        'fin trabajo asociado', 'limpiar dependencias', 'limpieza', 'baja',
      ]);

      traza.length = 0;
      conConsultas.mockClear();
      const caso = vi.fn(async () => {});
      const segunda = await arrancar(abrir, () => conUsuarioExclusivo('barista', caso, { uuid: otroUuid }), 'otra-ejecucion');
      expect(segunda).toEqual({ codigoSalida: 1 });
      expect(abrir.mock.calls).toEqual([[`fx_${uuid}`], [`fx_${otroUuid}`]]);
      expect(traza).toEqual(['escucha autorizada']);
      expect(conConsultas).not.toHaveBeenCalled();
      expect(caso.mock.calls.length).toBe(0);
    });

    it('CA-20/CA-25: el rechazo al confirmar trabajo asociado retiene y bloquea la salida exitosa', async () => {
      const { arrancar, http, traza, usuarioPresente } = preparar();
      const puerto: HttpCasoSeguridad = {
        ...http,
        async confirmarFinTrabajoAsociado() {
          traza.push('rechazar evidencia de trabajo asociado');
          throw new Error('Fallo simulado de observación.');
        },
      };
      const salida = await arrancar(() => puerto, async () => {
        await expect(conUsuarioExclusivo('barista', async () => { traza.push('fin callback'); }, { uuid }))
          .rejects.toThrow(/drenaje HTTP/);
      });

      expect(salida).toEqual({ codigoSalida: 1 });
      expect(usuarioPresente()).toBe(true);
      expect(traza).toEqual([
        'escucha autorizada', 'preparacion', 'alta', 'fin callback', 'cerrar admisión',
        'fin solicitudes', 'rechazar evidencia de trabajo asociado', 'retener: limpieza-pendiente',
      ]);
    });

## Activity

    $ rg -n 'prepararAdmisionSeguridad\(|arrancarParticipante\(|acreditarGrafoParticipante\(' scripts tests | Select-Object -First 45; git diff --check; git diff --stat
    scripts\testing\supervisor-piloto-docker.ts:263:    bootstrap = await arrancarParticipante(entrada, efectos);
    tests\vitest\reserva-transporte-postgres.vitest.test.ts:71:    const arrancarParticipante: Arrancar = (entrada, efectos) => real.arrancarParticipante(entrada, {
    tests\vitest\adopcion-reserva-seguridad.vitest.test.ts:89:  expect(await arrancarParticipante({ solicitud, entorno }, efectos)).toEqual(rechazo);
    tests\vitest\adopcion-reserva-seguridad.vitest.test.ts:103:  const salida = await arrancarParticipante({ solicitud, entorno }, efectos);
    tests\vitest\adopcion-reserva-seguridad.vitest.test.ts:143:    const salida = await arrancarParticipante({ solicitud: presentada, entorno }, {
    tests\vitest\adopcion-reserva-seguridad.vitest.test.ts:161:  const salida = await arrancarParticipante({ solicitud: presentada, entorno }, efectos);
    tests\vitest\adopcion-reserva-seguridad-inventario.vitest.test.ts:135:  const arrancar = (puertos: EfectosBootstrap = efectos) => arrancarParticipante(entrada, puertos);
    tests\vitest\adopcion-reserva-seguridad-inventario.vitest.test.ts:136:  const acreditarGrafo = () => acreditarGrafoParticipante(entrada, efectos);
    tests\vitest\adopcion-reserva-seguridad-inventario.vitest.test.ts:137:  const prepararAdmision = (puertos: EfectosBootstrap = efectos) => prepararAdmisionSeguridad(entrada, puertos);
    tests\vitest\adopcion-reserva-seguridad-ciclo-http.vitest.test.ts:209:  return { salida: arrancarParticipante(entrada, efectos), falloFixture };
    tests\adopcion-reserva-pedidos.ts:67:  const salida = await arrancarParticipante(entrada, {
    tests\vitest\adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts:85:    return arrancarParticipante(entrada, {
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:178:    arrancarParticipante({
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:223:  expect(await arrancarParticipante({ entorno, solicitud: solicitudPara(ajena) }, efectos)).toEqual(rechazo);
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:237:  expect(await arrancarParticipante({ entorno, solicitud: asignada }, efectos)).toEqual(rechazo);
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:249:  expect(await arrancarParticipante({ entorno, solicitud }, efectos)).toEqual(rechazo);
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:268:  const arranque = arrancarParticipante({ entorno, solicitud: asignada }, efectos);
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:302:  const salida = await arrancarParticipante({ entorno, solicitud }, efectos);
    tests\vitest\adopcion-reserva-seguridad-acreditacion.vitest.test.ts:343:    expect(await arrancarParticipante({ entorno, solicitud: solicitudPiloto }, efectos)).toEqual(rechazo);
    scripts\testing\caso-piloto-catalogo.ts:99:  const salida = await arrancarParticipante(entrada, {
    scripts\testing\bootstrap-reserva.ts:280:export async function acreditarGrafoParticipante(
    scripts\testing\bootstrap-reserva.ts:347:export async function prepararAdmisionSeguridad(
    scripts\testing\bootstrap-reserva.ts:360:export async function arrancarParticipante(
    tests\vitest\reserva-bootstrap.vitest.test.ts:84:  expect(await arrancarParticipante(entrada, efectos())).toEqual(fallo);
    tests\vitest\reserva-bootstrap.vitest.test.ts:99:  expect(await arrancarParticipante(entradaHijo, efectos(ipc.canal))).toEqual(fallo);
    tests\vitest\reserva-bootstrap.vitest.test.ts:122:  expect(await arrancarParticipante(entradaHijo, efectos(ipc.canal))).toEqual(exito);
    tests\vitest\reserva-bootstrap.vitest.test.ts:169:    const arranque = arrancarParticipante(entradaHijo, efectos(ipc.canal));
    tests\vitest\reserva-bootstrap.vitest.test.ts:201:  expect(await arrancarParticipante(entradaHijo, efectos(ipc.canal))).toEqual(fallo);
    tests\vitest\reserva-bootstrap.vitest.test.ts:278:    return arrancarParticipante({
    tests\vitest\reserva-bootstrap.vitest.test.ts:291:  expect(await arrancarParticipante({
    tests\vitest\reserva-aislamiento.vitest.test.ts:162:        const salida = await arrancarParticipante({ solicitud, entorno: modo }, {
     scripts/testing/bootstrap-reserva.ts |  6 +++++-
     tests/usuario-exclusivo.ts           | 23 ++++++++++++++++-------
     2 files changed, 21 insertions(+), 8 deletions(-)
    ✓ • 156ms

## Reasoning

**Binding trusted factory**

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\bootstrap-reserva.ts
    @@ -231,2 +231,4 @@
       readonly solicitarEscucha?: CanalParticipante['solicitarEscuchaPrivada'];
    +  readonly escucharPrivado?: PuertosAdmisionSeguridad['escucharPrivado'];
    +  readonly abrirCasoHttp?: PuertosAdmisionSeguridad['abrirCasoHttp'];
     }
    @@ -254,2 +256,4 @@
       const acreditarGrafo = admisionSeguridad?.acreditarGrafo?.bind(admisionSeguridad);
    +  const escucharPrivado = admisionSeguridad?.escucharPrivado?.bind(admisionSeguridad);
    +  const abrirCasoHttp = admisionSeguridad?.abrirCasoHttp?.bind(admisionSeguridad);
       const solicitarEscucha = canal.solicitarEscuchaPrivada?.bind(canal);
    @@ -273,3 +277,3 @@

    -  return { tipo: 'seguridad', vigencia: desconexion, solicitarEscucha, evidencia: Object.freeze({
    +  return { tipo: 'seguridad', vigencia: desconexion, solicitarEscucha, escucharPrivado, abrirCasoHttp, evidencia: Object.freeze({
         alcance: Object.freeze({ participante, inventario: autorizados }), modulos, actividadNoReservada: Object.freeze([]),
    @@ -298,4 +302,4 @@
     function continuarAdmisionSeguridad(
    -  { evidencia, vigencia, solicitarEscucha }: AcreditacionArranqueSeguridad,
    -  efectos: Pick<EfectosBootstrap, 'admisionSeguridad' | 'instalarGuarda'>,
    +  { evidencia, vigencia, solicitarEscucha, escucharPrivado }: AcreditacionArranqueSeguridad,
    +  efectos: Pick<EfectosBootstrap, 'instalarGuarda'>,
     ): AdmisionSeguridadAcreditada {
    @@ -304,4 +308,2 @@
       const instalarGuarda = efectos.instalarGuarda.bind(efectos);
    -  const admision = efectos.admisionSeguridad;
    -  const escuchar = admision?.escucharPrivado.bind(admision);
       let iniciada = false;
    @@ -311,3 +313,3 @@
         async habilitarEscuchaPrivada() {
    -      if (iniciada || vigencia.aborted || !escuchar) return false;
    +      if (iniciada || vigencia.aborted || !escucharPrivado) return false;
           iniciada = true;
    @@ -324,3 +326,3 @@
             if (vigencia.aborted) return false;
    -        await escuchar(alcance);
    +        await escucharPrivado(alcance);
             return !vigencia.aborted;
    @@ -367,4 +369,2 @@
         if (arranque.tipo === 'seguridad') {
    -      const puertos = efectos.admisionSeguridad;
    -      const abrirCasoHttp = puertos?.abrirCasoHttp?.bind(puertos);
           const admision = continuarAdmisionSeguridad(arranque, efectos);
    @@ -372,3 +372,3 @@
           const salida = await admision.observarResultados(async ({ participante }) =>
    -        (await conCicloHttpSeguridad(abrirCasoHttp, arranque.vigencia, () =>
    +        (await conCicloHttpSeguridad(arranque.abrirCasoHttp, arranque.vigencia, () =>
               efectos.cargarSuite(participante.seleccion))) ?? undefined);
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\ciclo-http-seguridad.ts
    @@ -56,9 +56,10 @@
       const vincular: VincularCaso = (username, sesiones, tieneProveedorReservado) => {
    +    const rechazo = new Error('No se acreditó el puerto HTTP y su almacén de sesiones para el caso reservado.');
         try {
           vigencia.throwIfAborted();
    -      if (!tieneProveedorReservado || casosActivos.has(username)) throw new Error();
    +      if (!tieneProveedorReservado || casosActivos.has(username)) throw rechazo;
           const puerto = abrirCasoHttp?.(username);
    -      if (!puerto || puertosAsignados.has(puerto)) throw new Error();
    +      if (!puerto || puertosAsignados.has(puerto)) throw rechazo;
           puertosAsignados.add(puerto);
    -      if (puerto.almacenSesiones !== sesiones) throw new Error();
    +      if (puerto.almacenSesiones !== sesiones) throw rechazo;
           const cerrarAdmision = puerto.cerrarAdmision.bind(puerto);
    @@ -73,3 +74,3 @@
               try {
    -            cerrarAdmision();
    +            await cerrarAdmision();
                 await confirmarDrenaje(vigencia, confirmarSolicitudes, confirmarTrabajo);
    @@ -93,3 +94,3 @@
           fallo = true;
    -      throw new Error('No se acreditó el puerto HTTP y su almacén de sesiones para el caso reservado.');
    +      throw rechazo;
         }

## Activity

    $ $rutaGreen = Join-Path (Get-Location) '.codex-green-ciclo-temporal'
        if (Test-Path -LiteralPath $rutaGreen) { throw 'Ya existe la ruta temporal.' }
        New-Item -ItemType Directory -Path $rutaGreen | Out-Null
        @'
        import base from '../vitest.config';
        import { resolve } from 'node:path';

        export default {
          ...base,
          envFile: false,
          test: {
            ...base.test,
            setupFiles: [...base.test.setupFiles, resolve(__dirname, 'centinelas.ts')],
          },
        };
        '@ | Set-Content -Encoding utf8 -LiteralPath (Join-Path $rutaGreen 'vitest.config.ts')
        @'
        import net from 'node:net';
        import tls from 'node:tls';
        import dgram from 'node:dgram';
        import { afterAll, beforeEach, expect, vi } from 'vitest';

        const { intentos, bloquear } = vi.hoisted(() => {
          const intentos: string[] = [];
          function bloquear(efecto: string): never {
            intentos.push(efecto);
            throw new Error('Efecto fuera de los puertos simulados: ' + efecto);
          }
          return { intentos, bloquear };
        });
        vi.mock('node:child_process', () => {
          const metodos = Object.fromEntries(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']
            .map(metodo => [metodo, () => bloquear(metodo)]));
          return { ...metodos, default: metodos };
        });
        vi.mock('../src/app', () => bloquear('aplicación'));
        vi.mock('../tests/seguridad-sesion-cookies.test', () => bloquear('suite histórica de cookies'));
        vi.mock('../tests/seguridad-graphql.test', () => bloquear('suite histórica GraphQL'));
        vi.mock('../tests/seguridad.test', () => bloquear('suite histórica de seguridad'));
        class Pool { constructor() { bloquear('pg.Pool'); } }
        class Client { constructor() { bloquear('pg.Client'); } }
        vi.doMock('pg', () => ({ Pool, Client, default: { Pool, Client } }));

        beforeEach(() => {
          expect(process.env.NODE_ENV).toBe('test');
          expect(Object.keys(process.env).some(clave => /^DB_/i.test(clave))).toBe(false);
          vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => bloquear('Socket.connect'));
          vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => bloquear('Server.listen'));
          vi.spyOn(tls, 'connect').mockImplementation(() => bloquear('tls.connect'));
          vi.spyOn(dgram, 'createSocket').mockImplementation(() => bloquear('dgram.createSocket'));
          vi.spyOn(globalThis, 'fetch').mockImplementation(() => bloquear('fetch'));
        });
        afterAll(() => {
          console.info('centinelas: ' + intentos.length + ' efectos externos');
          expect(intentos).toEqual([]);
        });
        '@ | Set-Content -Encoding utf8 -LiteralPath (Join-Path $rutaGreen 'centinelas.ts')
    ✓ • 54ms

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-green-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts tests/vitest/reserva-bootstrap.vitest.test.ts -t 'admite el grafo acreditado|habilita la escucha solo|al completar la escucha|instalar antes de evaluar|cliente efectivo y revalida|CA-AD-[23]|cierre incierto conserva la marca|drena y propaga el fallo original|espera el cierre del árbol|acredita y registra al participante del canal asignado|mantiene el arranque sin efectos con la acreditación pendiente'; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: sin proveedor conserva el pool habitual en modo development
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: sin proveedor conserva el pool habitual en modo test
    stdout | tests/vitest/reserva-cierre.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-cierre.vitest.test.ts > CA-12: espera el cierre del árbol y de los recursos, libera y confirma la sesión antes de retirar la marca 17ms
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con grupo de descendientes pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con listener pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con pool pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con conexión pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el hijo no acredita su cierre
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID del hijo reaparece con otra identidad
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID descendiente se reutiliza
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el árbol aún tiene un descendiente pendiente
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si la inspección del árbol es incompleta
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si sigue activo el backend del cliente registrado
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID de backend se reutiliza y hay actividad ajena
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el catálogo vacío tiene visibilidad parcial
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si no se puede acreditar ausencia de actividad
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: la pérdida de supervisor retiene la marca aunque otra sesión pueda bloquear
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: la pérdida de bloqueo retiene la marca aunque otra sesión pueda bloquear
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: una liberación de bloqueo no confirmada impide devolver la sesión y retirar la marca
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: si la sesión de control sigue pendiente al vencer el plazo, no retira la marca
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: un fallo al cerrar la sesión conserva la barrera después de liberar el bloqueo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: un supervisor sin la marca propia no libera un bloqueo ni retira una marca ajena
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: el retiro atómico conserva un reemplazo creado con el mismo identificador de ejecución
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: otro supervisor puede recuperar la marca persistida tras una caída con autorización y evidencia suficientes
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: el descarte acreditado permite retirar la marca del destino descartado
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si no hay autorización aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si no hay evidencia actual aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si un catálogo vacío es la única evidencia positiva aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si la sesión sigue sin confirmación de cierre aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si quedan residuos pendientes aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si la evidencia pertenece a otra marca aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si el descarte no está confirmado aunque haya pasado el plazo
    stdout | tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-7: acredita antes de cargar el CA-1 de catálogo «devuelve variedades distintas con descripción»
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4: obtiene la identidad del participante recién después de adquirir la marca y el bloqueo
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4/CA-13: si el lanzamiento no acredita al proceso, no importa la suite ni retira la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza archivo de Vitest antes de adquirir la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza selección ampliada antes de adquirir la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: el preflight verifica custodia del registro, recursos, esquema y catálogo antes de reservar
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: custodia incompatible rechaza antes de crear la marca o iniciar suite
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: control-ajeno
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: observador-piloto
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5/CA-12: la nueva marca tras el retiro no altera el cierre ni se lee o retira desde el piloto
     ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-13: cierre incierto conserva la marca propia 29ms
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca
     ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-11/CA-13: drena y propaga el fallo original sin retirar la marca aunque los recursos cierren 4ms
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: el piloto no ejecuta healthchecks SQL antes de acreditar el aislamiento
    stdout | tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-graphql.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: acredita por separado el grafo de tests/seguridad.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-sesion-cookies.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: crear-pedido se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: imagenes-ruta se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: administracion se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza CA-68 en el grafo persistente aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza cookies sin CA-3 aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza cookie histórica aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza CA-72 sin seleccionar su capacidad aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-25: congela el registro antes de esperar IPC y acredita una copia independiente de la evidencia
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: admite el grafo acreditado de tests/seguridad-graphql.test.ts y entrega sus resultados 35ms
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: admite el grafo acreditado de tests/seguridad.test.ts y entrega sus resultados 6ms
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: admite el grafo acreditado de tests/seguridad-sesion-cookies.test.ts y entrega sus resultados 9ms
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con padre omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con rol omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con rol duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con caso homónimo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con introspección queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio ajeno queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene hook-historico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene preparacion-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene limpieza-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene solo-dobles
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene hook-historico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene preparacion-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene limpieza-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene solo-dobles
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra ejecución queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro PID e inicio queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro destino queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro modo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otras capacidades del participante queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro inventario queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo ajeno al grafo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con la autorización completa de cookies queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra revisión queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro perfil queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro archivo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro bloque queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra capacidad queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: emite éxito con todos los casos, padres y roles acreditados
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: el resultado acreditado permanece congelado e independiente del observador
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado duplicado en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado padre omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol duplicado en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-26 incompleto en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-29 incompleto en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado homónimo en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado de introspección en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado fallido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado skip en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado todo en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con criterio ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con capacidad ajena en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con archivo ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con cambio ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con otro bloque en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-15/CA-17/CA-25: la pérdida de vigencia con resultados pendientes impide informar éxito
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: habilita la escucha solo con permiso del mismo canal y alcance 4ms
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: acreditar el grafo no habilita la escucha si el canal carece del propósito específico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha denegada impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha ajena impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha para otro inventario impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha perdida durante la consulta impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida durante la instalación de la guarda impide pedir permiso de escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida después de resolver el permiso y antes de escuchar impide habilitar la escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el alcance no permite volver a pedir ni habilitar la escucha tras perder la reserva
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: la misma continuación no duplica la guarda, la consulta ni la escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario incompleto bloquea escucha y carga en el arranque integral
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario duplicado bloquea escucha y carga en el arranque integral
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: perder la vigencia al completar la escucha bloquea la carga integral 3ms
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con ningún canal y sin canal delegado
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con una referencia copiada con todos los datos correctos y sin canal delegado
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con señales heredadas de reserva y sin canal delegado
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra ejecución antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otro destino antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otro proceso antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra capacidad antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra selección antes de producir efectos
    stdout | tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar 24ms
     ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado 4ms
    stdout | tests/vitest/reserva-bootstrap.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: el supervisor acredita y registra al participante del canal asignado antes de cargar su ruta 164ms
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un canal distinto aunque copie su etiqueta sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un PID desconocido sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un PID reutilizado sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un proceso terminado sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una capacidad no asignada sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otra ejecución con el mismo proceso sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otro destino con el mismo proceso sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otra selección con el mismo proceso sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una reserva sin marca propia sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una reserva sin bloqueo vigente sin registrar al participante
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego aceptada 3ms
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego denegada 1ms
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego tardía tras desconexión 2ms
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un canal que ya estaba desconectado sin enviar la solicitud
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo ausente antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo incompatible antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo test solo heredado antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza selección ampliada antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza selección vacía antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza destino explícito distinto antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza destino incompatible heredado antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza precarga heredada en NODE_OPTIONS antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza precarga explícita no autorizada antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: conserva la selección, el modo y el entorno explícito de cada recorrido
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: conserva la salida fallida del proceso y no reintenta con otra selección
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: el hijo arranca con el entorno explícito y la selección que entrega el padre
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: el hijo rechaza un modo incompatible aunque la respuesta del canal sea válida
    stdout | tests/vitest/reserva-proveedor-db.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual 398ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: db.query devuelve el resultado tipado y conserva los parámetros en el cliente validado
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: pool.query devuelve el resultado tipado y conserva los parámetros en el cliente validado
     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT 30ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura

     Test Files  6 passed (6)
          Tests  16 passed | 161 skipped (177)
       Start at  04:17:06
       Duration  1.02s (transform 46%, tests 24%, setup 16%, import 12%, worker 2%)

    ✓ • 2.18s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-green-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts > CA-19/CA-25: sin puerto HTTP la fixture reservada rechaza la preparación aunque la suite informe éxito 23ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts > CA-19/CA-25: un puerto asignado a otro usuario y otra admisión no puede reutilizarse 7ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts > CA-20/CA-25: el rechazo al confirmar trabajo asociado retiene y bloquea la salida exitosa 4ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso 344ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login 315ms
    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original 324ms

     Test Files  2 passed (2)
          Tests  6 passed (6)
       Start at  04:17:06
       Duration  2.05s (tests 45%, import 32%, transform 16%, setup 7%, worker 1%)

    ✓ • 3.17s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.json; exit $LASTEXITCODE
    ✓ • 6.87s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.vitest.json; exit $LASTEXITCODE
    ✓ • 8.43s

## Reasoning

**Reviewing factory lifecycle**

**Reviewing cleanup retention**

## Reasoning

**Reviewing port capture**

**Adding post-prep scope check**

## Reasoning

**Checking Vigencia linkage**

## Assistant

Las tres pruebas RED originales y las tres nuevas ya pasan. El rechazo de una confirmación conserva el usuario y solicita retención incluso cuando la suite intenta informar éxito. Estoy revisando el cierre del contexto y la integridad del commit RED antes de retirar la configuración temporal.

## Activity

    file changes: Completed · 3 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\admision-seguridad.ts
    @@ -43,2 +43,3 @@
       cerrarAdmision(): void;
    +  // El transporte devuelve «incierto» cuando pierde la posibilidad de observar el fin del trabajo del servidor.
       confirmarFinSolicitudes(): Promise<ConfirmacionCierre>;
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\ciclo-http-seguridad.ts
    @@ -5,2 +5,3 @@
     interface VinculoHttpCaso {
    +  comprobarVigencia(): void;
       drenar(limpiarDependencias: boolean): Promise<void>;
    @@ -72,2 +73,5 @@
           return {
    +        comprobarVigencia() {
    +          if (vigencia.aborted) throw rechazo;
    +        },
             async drenar(limpiarDependencias) {
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\usuario-exclusivo.ts
    @@ -45,3 +45,3 @@

    -/** En seguridad reservada se drena HTTP antes de retirar las dependencias, sesiones y usuario del caso. */
    +/** En seguridad reservada el puerto drena HTTP y retira las dependencias antes de la baja de la fixture. */
     export async function conUsuarioExclusivo(
    @@ -182,2 +182,3 @@
         if (id !== undefined && !errores.length) {
    +      cicloHttp?.comprobarVigencia();
           casoIniciado = true;
    @@ -189,3 +190,6 @@
         try {
    -      if (cicloHttp) await cicloHttp.drenar(casoIniciado);
    +      if (cicloHttp) {
    +        await cicloHttp.drenar(casoIniciado);
    +        cicloHttp.comprobarVigencia();
    +      }
           if (reserva ? id !== undefined : altaIntentada) {

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; git diff --check; $dg=$LASTEXITCODE; git diff --quiet 59071be -- tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts tests/vitest/adopcion-reserva-seguridad.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-acreditacion.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts openspec/changes/adopcion-reserva-seguridad; $ig=$LASTEXITCODE; rg -n '[[:blank:]]+$' scripts/testing/ciclo-http-seguridad.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts; $rgGreen=$LASTEXITCODE; Write-Output "diff_check=$dg integridad=$ig rg_blancos=$rgGreen"; if ($dg -ne 0 -or $ig -ne 0 -or $rgGreen -ne 1) { exit 1 }
    warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
    diff_check=0 integridad=0 rg_blancos=1
    ✓ • 412ms

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-green-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-cierre.vitest.test.ts tests/vitest/reserva-bootstrap.vitest.test.ts -t 'admite el grafo acreditado|habilita la escucha solo|al completar la escucha|instalar antes de evaluar|cliente efectivo y revalida|CA-AD-[23]|cierre incierto conserva la marca|drena y propaga el fallo original|espera el cierre del árbol|acredita y registra al participante del canal asignado|mantiene el arranque sin efectos con la acreditación pendiente'; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

    stdout | tests/vitest/reserva-cierre.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-cierre.vitest.test.ts > CA-12: espera el cierre del árbol y de los recursos, libera y confirma la sesión antes de retirar la marca 20ms
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con grupo de descendientes pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con listener pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con pool pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: vencer el plazo con conexión pendiente conserva la marca para otra invocación
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el hijo no acredita su cierre
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID del hijo reaparece con otra identidad
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID descendiente se reutiliza
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el árbol aún tiene un descendiente pendiente
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si la inspección del árbol es incompleta
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si sigue activo el backend del cliente registrado
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el PID de backend se reutiliza y hay actividad ajena
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si el catálogo vacío tiene visibilidad parcial
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: conserva la marca si no se puede acreditar ausencia de actividad
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: la pérdida de supervisor retiene la marca aunque otra sesión pueda bloquear
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: la pérdida de bloqueo retiene la marca aunque otra sesión pueda bloquear
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: una liberación de bloqueo no confirmada impide devolver la sesión y retirar la marca
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: si la sesión de control sigue pendiente al vencer el plazo, no retira la marca
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: un fallo al cerrar la sesión conserva la barrera después de liberar el bloqueo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: un supervisor sin la marca propia no libera un bloqueo ni retira una marca ajena
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: el retiro atómico conserva un reemplazo creado con el mismo identificador de ejecución
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: otro supervisor puede recuperar la marca persistida tras una caída con autorización y evidencia suficientes
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: el descarte acreditado permite retirar la marca del destino descartado
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si no hay autorización aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si no hay evidencia actual aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si un catálogo vacío es la única evidencia positiva aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si la sesión sigue sin confirmación de cierre aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si quedan residuos pendientes aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si la evidencia pertenece a otra marca aunque haya pasado el plazo
     ↓ tests/vitest/reserva-cierre.vitest.test.ts > CA-13: rechaza la recuperación si el descarte no está confirmado aunque haya pasado el plazo
    stdout | tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-graphql.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: acredita por separado el grafo de tests/seguridad.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: acredita por separado el grafo de tests/seguridad-sesion-cookies.test.ts antes de los efectos
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: crear-pedido se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: imagenes-ruta se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: administracion se acredita sin seleccionar las otras capacidades de TP4
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza CA-68 en el grafo persistente aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza cookies sin CA-3 aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza cookie histórica aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: rechaza CA-72 sin seleccionar su capacidad aunque el registro y la evidencia coincidan
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-25: congela el registro antes de esperar IPC y acredita una copia independiente de la evidencia
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-15/CA-25: admite el grafo acreditado de tests/seguridad-graphql.test.ts y entrega sus resultados 18ms
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: admite el grafo acreditado de tests/seguridad.test.ts y entrega sus resultados 5ms
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-15/CA-25: admite el grafo acreditado de tests/seguridad-sesion-cookies.test.ts y entrega sus resultados 3ms
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con padre omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con rol omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con rol duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con caso homónimo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con introspección queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-17/CA-25: una selección de falla 30 con criterio ajeno queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene hook-historico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene preparacion-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene limpieza-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad.test.ts queda sin carga si el grafo contiene solo-dobles
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene hook-historico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene preparacion-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene limpieza-global
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: tests/seguridad-sesion-cookies.test.ts queda sin carga si el grafo contiene solo-dobles
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra ejecución queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro PID e inicio queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro destino queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro modo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otras capacidades del participante queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro inventario queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo ajeno al grafo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo omitido queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con módulo duplicado queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con la autorización completa de cookies queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra revisión queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro perfil queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro archivo queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otro bloque queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia con otra capacidad queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-18/CA-25: la admisión estructurada sin evidencia no usa como sustituto la acreditación booleana
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: una selección calificada con solo acreditación booleana positiva queda sin guarda ni carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-15/CA-25: la etapa previa no entrega evidencia válida si la prueba gráfica llega después de la desconexión
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > CA-16/CA-18/CA-25: la evidencia recibida tras perder la vigencia queda sin carga
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: emite éxito con todos los casos, padres y roles acreditados
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: el resultado acreditado permanece congelado e independiente del observador
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado duplicado en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado padre omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol omitido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado rol duplicado en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-26 incompleto en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado CA-29 incompleto en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado homónimo en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado de introspección en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado fallido en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado skip en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado todo en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con criterio ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con capacidad ajena en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con archivo ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con cambio ajeno en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-17/CA-25: rechaza un resultado con otro bloque en la observación
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Observaciones de la ejecución acreditada > CA-15/CA-17/CA-25: la pérdida de vigencia con resultados pendientes impide informar éxito
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: habilita la escucha solo con permiso del mismo canal y alcance 4ms
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: acreditar el grafo no habilita la escucha si el canal carece del propósito específico
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha denegada impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha ajena impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha para otro inventario impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la autorización de escucha perdida durante la consulta impide escuchar
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida durante la instalación de la guarda impide pedir permiso de escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: la pérdida después de resolver el permiso y antes de escuchar impide habilitar la escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el alcance no permite volver a pedir ni habilitar la escucha tras perder la reserva
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: la misma continuación no duplica la guarda, la consulta ni la escucha
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario incompleto bloquea escucha y carga en el arranque integral
     ↓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-16/CA-25: el permiso con un inventario duplicado bloquea escucha y carga en el arranque integral
     ✓ tests/vitest/adopcion-reserva-seguridad-inventario.vitest.test.ts > Escucha sobre el grafo acreditado > CA-15/CA-25: perder la vigencia al completar la escucha bloquea la carga integral 3ms
    stdout | tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-7: acredita antes de cargar el CA-1 de catálogo «devuelve variedades distintas con descripción»
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4: obtiene la identidad del participante recién después de adquirir la marca y el bloqueo
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-4/CA-13: si el lanzamiento no acredita al proceso, no importa la suite ni retira la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza archivo de Vitest antes de adquirir la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-7: rechaza selección ampliada antes de adquirir la marca
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: evidencia Docker incompatible no adquiere marca ni abre la sesión
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: el preflight verifica custodia del registro, recursos, esquema y catálogo antes de reservar
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2/CA-11: custodia incompatible rechaza antes de crear la marca o iniciar suite
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: control-ajeno
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: rechaza identidad de control incompatible: observador-piloto
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-12: mantiene la marca y sesión propias hasta que el supervisor confirme drenaje y cierre
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5/CA-12: la nueva marca tras el retiro no altera el cierre ni se lee o retira desde el piloto
     ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-13: cierre incierto conserva la marca propia 18ms
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca
     ✓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-11/CA-13: drena y propaga el fallo original sin retirar la marca aunque los recursos cierren 21ms
     ↓ tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts > CA-2: el piloto no ejecuta healthchecks SQL antes de acreditar el aislamiento
    stdout | tests/vitest/reserva-bootstrap.vitest.test.ts
    centinelas: 0 efectos externos

     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con ningún canal y sin canal delegado
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con una referencia copiada con todos los datos correctos y sin canal delegado
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un arranque con señales heredadas de reserva y sin canal delegado
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra ejecución antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otro destino antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otro proceso antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra capacidad antes de producir efectos
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3/CA-4: descarta una respuesta para otra selección antes de producir efectos
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: el supervisor acredita y registra al participante del canal asignado antes de cargar su ruta 42ms
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un canal distinto aunque copie su etiqueta sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un PID desconocido sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un PID reutilizado sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega un proceso terminado sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una capacidad no asignada sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otra ejecución con el mismo proceso sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otro destino con el mismo proceso sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega otra selección con el mismo proceso sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una reserva sin marca propia sin registrar al participante
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-4: deniega una reserva sin bloqueo vigente sin registrar al participante
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego aceptada 3ms
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego denegada 3ms
     ✓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6: mantiene el arranque sin efectos con la acreditación pendiente y luego tardía tras desconexión 2ms
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-3: rechaza un canal que ya estaba desconectado sin enviar la solicitud
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo ausente antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo incompatible antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza modo test solo heredado antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza selección ampliada antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza selección vacía antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza destino explícito distinto antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza destino incompatible heredado antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza precarga heredada en NODE_OPTIONS antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-6/CA-7: rechaza precarga explícita no autorizada antes de lanzar procesos o importar
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: conserva la selección, el modo y el entorno explícito de cada recorrido
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: conserva la salida fallida del proceso y no reintenta con otra selección
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: el hijo arranca con el entorno explícito y la selección que entrega el padre
     ↓ tests/vitest/reserva-bootstrap.vitest.test.ts > CA-7: el hijo rechaza un modo incompatible aunque la respuesta del canal sea válida
    stdout | tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar 15ms
     ✓ tests/vitest/reserva-preparacion-pedidos.vitest.test.ts > CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado 4ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: sin proveedor conserva el pool habitual en modo development
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: sin proveedor conserva el pool habitual en modo test
    stdout | tests/vitest/reserva-proveedor-db.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual 323ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: db.query devuelve el resultado tipado y conserva los parámetros en el cliente validado
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: pool.query devuelve el resultado tipado y conserva los parámetros en el cliente validado
     ✓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT 16ms
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test
     ↓ tests/vitest/reserva-proveedor-db.vitest.test.ts > CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura

     Test Files  6 passed (6)
          Tests  16 passed | 161 skipped (177)
       Start at  04:18:13
       Duration  899ms (transform 34%, tests 24%, setup 23%, import 16%, worker 4%)

    ✓ • 2.13s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/vitest/vitest.mjs run --config .codex-green-ciclo-temporal/vitest.config.ts --pool=threads --reporter=verbose tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts; exit $LASTEXITCODE

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts > CA-19/CA-25: sin puerto HTTP la fixture reservada rechaza la preparación aunque la suite informe éxito 16ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts > CA-19/CA-25: un puerto asignado a otro usuario y otra admisión no puede reutilizarse 8ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts > CA-20/CA-25: el rechazo al confirmar trabajo asociado retiene y bloquea la salida exitosa 4ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-25: rechaza un almacén HTTP discordante antes de la preparación y del caso 332ms
     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-19/CA-20/CA-25: drena el handler y su trabajo asociado antes de limpiar tras perder el login 318ms
    stdout | tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts
    centinelas: 0 efectos externos

     ✓ tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts > CA-20/CA-25: un cierre forzado sin fin acreditado conserva sesiones, usuario y barrera junto al fallo original 361ms

     Test Files  2 passed (2)
          Tests  6 passed (6)
       Start at  04:18:13
       Duration  2.06s (tests 45%, import 27%, transform 17%, setup 9%, worker 2%)

    ✓ • 3.24s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.json; exit $LASTEXITCODE
    ✓ • 6.98s

## Activity

    $ [Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem Env: | Where-Object Name -Match '^(DB_|PG|DATABASE_URL$|NODE_OPTIONS$|NODE_PATH$|DOTENV_|TSX_)' | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }; $env:NODE_ENV='test'; node node_modules/typescript/bin/tsc --project tsconfig.vitest.json; exit $LASTEXITCODE
    ✓ • 8.51s

## Activity

    $ $rutaGreen = Join-Path (Get-Location) '.codex-green-ciclo-temporal'
        if ((Resolve-Path -LiteralPath $rutaGreen).Path -ne [IO.Path]::GetFullPath($rutaGreen)) { throw 'La ruta temporal no coincide.' }
        foreach ($archivoGreen in @('centinelas.ts','vitest.config.ts')) { Remove-Item -LiteralPath (Join-Path $rutaGreen $archivoGreen) }
        Remove-Item -LiteralPath $rutaGreen
        if (Test-Path -LiteralPath $rutaGreen) { throw 'Sigue presente la configuración temporal.' }
        git diff --check
        $diffGreen=$LASTEXITCODE
        git status --short --branch -- scripts/testing/admision-seguridad.ts scripts/testing/bootstrap-reserva.ts scripts/testing/ciclo-http-seguridad.ts tests/usuario-exclusivo.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http.vitest.test.ts openspec/changes/adopcion-reserva-seguridad .codex-green-ciclo-temporal
        git rev-parse --short HEAD
        rg -n 'function conCicloHttpSeguridad|export interface HttpCasoSeguridad|export async function arrancarParticipante|export async function conUsuarioExclusivo|^it\(' scripts/testing/ciclo-http-seguridad.ts scripts/testing/admision-seguridad.ts scripts/testing/bootstrap-reserva.ts tests/usuario-exclusivo.ts tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts
        exit $diffGreen
    warning: in the working copy of 'scripts/testing/admision-seguridad.ts', LF will be replaced by CRLF the next time Git touches it
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 22]
     M scripts/testing/admision-seguridad.ts
     M scripts/testing/bootstrap-reserva.ts
     M tests/usuario-exclusivo.ts
    ?? scripts/testing/ciclo-http-seguridad.ts
    ?? tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts
    59071be
    scripts/testing/admision-seguridad.ts:41:export interface HttpCasoSeguridad {
    tests/usuario-exclusivo.ts:47:export async function conUsuarioExclusivo(
    scripts/testing/bootstrap-reserva.ts:362:export async function arrancarParticipante(
    tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts:108:it('CA-19/CA-25: sin puerto HTTP la fixture reservada rechaza la preparación aunque la suite informe éxito', async () => {
    tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts:121:it('CA-19/CA-25: un puerto asignado a otro usuario y otra admisión no puede reutilizarse', async () => {
    tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts:142:it('CA-20/CA-25: el rechazo al confirmar trabajo asociado retiene y bloquea la salida exitosa', async () => {
    scripts/testing/ciclo-http-seguridad.ts:47:export async function conCicloHttpSeguridad<T>(
    ✓ • 165ms

## Assistant

**GREEN aislado de CA-19, CA-20 y CA-25.** Pasaron las tres pruebas RED originales, las tres regresiones nuevas y 16 regresiones directas. Verifiqué que las pruebas RED conservan el contenido del commit `59071be`.

El bootstrap vincula el puerto HTTP a la carga acreditada mediante un contexto asíncrono. Cada puerto se asigna una sola vez, con el `username` del caso. Antes de preparar el usuario, la fixture exige el proveedor reservado y compara por referencia el almacén del puerto con el `Map` real de sesiones. Un puerto ausente, discordante o reutilizado bloquea la preparación. La firma de `conUsuarioExclusivo` y el UUID externo se conservan.

**Trazas verificadas**

- **Drenaje confirmado:** fin del callback → cierre de admisión → fin del handler y del trabajo asociado → limpieza de dependencias → retirada de sesiones propias → baja del usuario. La sesión ajena se conserva.
- **Drenaje incierto o rechazado:** cierre de admisión → retención `limpieza-pendiente` → salida `1` del bootstrap. Los recursos propios se conservan. Si también falló el callback, `AggregateError` conserva primero el error original y luego el de drenaje.

| Validación | Aprobadas | Fallidas | Fuera del filtro | Salida |
|---|---:|---:|---:|---:|
| RED original | 3 | 0 | 0 | `0` |
| Regresiones nuevas | 3 | 0 | 0 | `0` |
| Regresiones directas | 16 | 0 | 161 | `0` |

Ambos proyectos TypeScript y `git diff --check` terminaron con salida `0`. Los centinelas registraron **0 efectos externos** con `NODE_ENV=test`, sin `DB_*`, `envFile: false` y la guarda PostgreSQL antes del setup de estado. Las suites históricas de fixture que introducen `DB_*` quedaron fuera de esta ejecución. Retiré la configuración temporal.

**Archivos modificados**

- [ciclo-http-seguridad.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/scripts/testing/ciclo-http-seguridad.ts:47>) incorpora la vinculación por caso y exige las dos confirmaciones de drenaje.
- [bootstrap-reserva.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/scripts/testing/bootstrap-reserva.ts:362>) enlaza el ciclo con la carga acreditada y bloquea el resultado exitoso ante un fallo del ciclo.
- [usuario-exclusivo.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/usuario-exclusivo.ts:47>) integra el drenaje antes de la limpieza y reutiliza la retención del proveedor.
- [admision-seguridad.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/scripts/testing/admision-seguridad.ts:41>) documenta cuándo el puerto informa evidencia incierta.
- [adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/vitest/adopcion-reserva-seguridad-ciclo-http-regresiones.vitest.test.ts:108>) cubre ausencia del puerto, reutilización entre casos y rechazo de una confirmación.

Quedan pendientes el adaptador que observe el trabajo real del servidor y la acreditación operativa. El despacho operativo de seguridad sigue cerrado. El GREEN queda listo para revisión humana, sin cambios de estado en OpenSpec, commits, push ni PR.
