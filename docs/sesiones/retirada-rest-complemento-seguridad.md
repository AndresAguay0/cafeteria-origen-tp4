# Complemento histórico de seguridad de retirada REST

Base local `0235494`. Aplicación de la [matriz de seguridad y transporte](../../openspec/changes/archive/2026-12-31-retirada-rest/design.md#matriz-de-seguridad-y-de-transporte) y de servidor CA-29/31. Se conservan los 17 archivos del inventario y su orden.

## Equivalencias y retiros por caso

| Caso histórico | Cobertura vigente y motivo del retiro |
| --- | --- |
| Búsqueda de catálogo | `productos(filtro: { texto })` exige una lista GraphQL válida y que cada resultado contenga el texto literal. Se conserva la cobertura de catálogo CA-4/20. |
| Filtro por origen de catálogo | `productos(filtro: { origen })` devuelve solo Colombia para un control con resultados y una lista vacía explícita para el valor histórico inválido. Se conserva catálogo CA-3/20 y la comprobación SQL existente. |
| Filtro por mesa | `pedidos(mesaId:)` con sesión BARISTA comprueba una consulta tipada válida y exige `BAD_USER_INPUT` sin datos para la cadena histórica. Se conserva la parametrización comprobada en gestión de pedidos. |
| Filtro por origen de reportes | `reportePorOrigen` con sesión ADMIN verifica el filtro válido, el rechazo saneado del valor histórico y que no aparezcan hashes de usuarios. Equivale a administración CA-17/18. |
| Privilegios PostgreSQL | Se conserva la consulta de usuario efectivo y el rechazo de un superusuario. |
| HTML en errores generales | `crearPedido` con ID inválido exige el error fijo GraphQL. El fallback REST con el valor en la URL exige el 404 JSON exacto. Se conservan GraphQL CA-9/10/12. |
| HTML en el error de login | `login` exige el mismo error genérico que el usuario inexistente y ausencia de cookie. |
| Uso de `innerHTML` | Se conserva la comprobación estática y se mantiene la cobertura DOM vigente. |
| Token con y sin alta de pedidos REST | Se retira el par exclusivo del alta REST, antes excluido del complemento. La lectura y los rechazos del token se cubren con imágenes CA-10/11 y el CA-31 reservado. Apollo CA-5/6/7 y sesión CA-15/16 cubren el transporte GraphQL. CA-70 cubre el alta pública. |
| Cantidad negativa | `crearPedido` exige `BAD_USER_INPUT` y compara pedidos e ítems antes y después, como CA-9. |
| Cantidad no numérica | Se conserva el valor textual histórico. `crearPedido` exige rechazo de coerción saneado sin datos y sin cambios en pedidos e ítems, como CA-11. |
| Reseña extensa | `crearResena` con sesión mantiene los 5000 caracteres del caso histórico. Exige `BAD_USER_INPUT` y ausencia de alta, junto a reseñas CA-13/15. |
| Archivo ejecutable y nombre con ruta | Se mantiene la exclusión histórica porque CA-73/74 acreditan estos escenarios con control de efectos, y se conserva la suite de imágenes. La rama ordinaria usa login GraphQL y exige el rechazo específico del endpoint vigente, además de verificar que no se escribió fuera de uploads. |
| Contraseña almacenada y atributos de cookie | Se mantiene la comprobación bcrypt sobre el valor persistido. La cookie se lee del `Set-Cookie` de `login` GraphQL con las comprobaciones previas de HttpOnly, SameSite y Secure. |
| Aleatoriedad de la sid | Tres logins GraphQL independientes conservan las comprobaciones de unicidad, longitud y formato de la sid. |
| Logout histórico | Se elimina su cuerpo REST y la exclusión correspondiente. CA-71 conserva vencimiento, destrucción de sid y token. Sesión CA-19/71 conserva el rechazo posterior de la carga de imágenes con el mismo token y cookie. |
| Acceso sin rol ADMIN | Se comprueba `FORBIDDEN` con sesión CLIENTE válida para `usuarios` y `actualizarProducto`. Se conservan los controles del panel y administración de productos CA-2. |
| Cambio de rol propio | `cambiarRol` con sesión CLIENTE exige `FORBIDDEN` y comprueba que el rol persistido y la identidad de sesión siguen siendo CLIENTE. Administración CA-6/7/13 cubre permisos y rechazo sin revocación. |
| Conexión con separador | Se retiran el cuerpo REST y su exclusión. CA-75 reservado conserva el caso por separado con `probarConexion`, rechazo y cero llamadas al ejecutor. |
| Conexión con segundo comando | Se retiran el cuerpo REST y su exclusión. CA-76 reservado conserva la comprobación independiente de rechazo y cero llamadas al ejecutor. |
| Diagnóstico anónimo | Exige exactamente el 404 JSON común y examina la respuesta en busca de variables y valores sensibles configurados. |
| Diagnóstico ADMIN | Comprueba primero la identidad ADMIN por GraphQL. Exige luego el mismo 404 JSON sin secretos. La lista de campos del antiguo 200 se extingue con el endpoint. |
| Stack y cabeceras | Se conserva el error saneado de un pedido con producto inexistente y la cobertura GraphQL CA-9 a CA-12. Las cabeceras se comprueban en HTTP con éxito para sitio y salud. |
| Login genérico | `seguridad-login` exige respuestas completas idénticas y sin cookie para contraseña incorrecta y usuario inexistente. Sesión CA-4/5 conserva ambos escenarios. |
| Login con la primera variante SQL | Sesión CA-6 conserva la entrada original, el error fijo, la ausencia de cookie, el conteo de sesiones y `yo: null`. |
| Login con la segunda variante SQL | Sesión CA-6 comprueba las mismas aserciones con la variante histórica que comenta la contraseña. |
| Bloqueo de login | `seguridad-fuerza-bruta` exige cinco fallos de credenciales seguidos por `TOO_MANY_REQUESTS` al sexto intento y ninguna sid. Se mantiene sesión CA-7/8/10. |
| Login válido tras bloqueo | En el mismo proceso y la misma IP se comprueba el bloqueo y se avanza el reloj más allá de la ventana. La recuperación exige identidad y sid. |
| Tiempo uniforme CA-3 REST | Duplicaba CA-1 de GraphQL, que conserva exactamente un `bcrypt.compare` contra el hash ficticio. CA-2/4/5/6 se conservan. |
| Sesión CA-3 REST | Duplicaba la renovación GraphQL y la invalidación de la sid anterior del CA-3 vigente. |
| Sesión CA-15/16 | Se conservan la petición simple y el GET. Después de cada rechazo, la misma sid devuelve la identidad completa por `yo`. |
| Sesión CA-17 | Una sesión ADMIN creada con login GraphQL y su token alcanzan el validador de imágenes. El cuerpo vacío comprueba ese paso sin escribir un archivo. |
| Sesión CA-18 | El POST de login retirado devuelve 404 JSON, sin emitir sid ni agregar una sesión. El login GraphQL válido conserva la identidad completa en `yo`. |
| Sesión CA-19 | Una sid válida permite llegar al validador de imágenes. Tras `logout`, `yo` y `csrfToken` devuelven `null` y la subida rechaza esa misma sid. |
| Sesión límite CA-8 compartido | Se extingue el contador entre dos transportes. Se conservan el bloqueo GraphQL CA-8, CA-7/9/10 y el límite de alias CA-11 en la suite de sesión. |
| Expiración en diagnóstico | Se conserva la prueba directa de eliminación de la sesión vencida. Dos sid vencidas independientes comprueban `yo: null`, `UNAUTHENTICATED` del resolver `usuarios` y la eliminación efectiva en ambos caminos. |
| Cookies CA-1 | Se retira la lectura REST duplicada. GraphQL conserva identidad y token de la misma sesión en ambos órdenes. Sigue excluido del complemento por su selección reservada. |
| Cookies CA-2 | Se retira el 401 de `GET /api/auth/yo`. GraphQL exige `yo` y token `null`. Sigue excluido del complemento por su selección reservada. |
| Cookies CA-3 | Se conserva la decodificación del espacio con `yo`. Sigue excluido del complemento por su selección reservada. |
| Cookies CA-5 | Duplicaba CA-4, que conserva login y lectura de la sid nueva con ambos valores mal codificados. |
| Cookies CA-6 | Se conservan ambos órdenes, la identidad del login, una sid nueva y la eliminación de la anterior. Se retira el transporte REST duplicado. |
| Cookies CA-7 | Se conservan ambos valores, el retorno de logout y la cookie vencida. Se retira el logout REST duplicado. |
| Cookies CA-8 | Se conservan ambos órdenes, la eliminación de cada sesión y la cookie vencida. Se retira el logout REST duplicado. |
| Cookies CA-9 | Se mantiene la petición simple rechazada por Apollo en ambos órdenes, sin vencer ni eliminar la sesión. |
| Productos CA-23 | Se retira el 400 REST. CA-5/9/10/11/14 conservan validaciones y ausencia de cambios. Se incorporan precio decimal y tipo ajeno al enum a los mismos recorridos. El valor `EXPRESO` es válido en GraphQL y su rechazo por el antiguo contrato de tipos REST se extingue. |
| Productos CA-24 | Se retira el 409 REST. CA-6/7/13 conservan coincidencia exacta, comparación sin distinguir mayúsculas, rechazo de POST y edición equivalentes, y ausencia de escritura. |
| Usuarios CA-22 | Se retira el estado REST. Seguridad de usuarios CA-6 conserva las mismas variantes de contraseña inválida y persistencia intacta. Los casos funcionales CA-4/5/7/8 conservan operación válida, retorno y cierre de sesiones. |
| Usuarios CA-23 | Se retira el estado REST. CA-12/17/18/19/21 cubren los rechazos, la persistencia y las sesiones intactas. CA-9/10/11/13/20 conservan la edición válida y la revocación selectiva. |
| Usuarios sin hash CA-26/27/28 | La suite ya usa `usuarios`, `actualizarUsuario` y `cambiarMiContrasena` y comprueba los campos públicos, el rechazo de `password` y el hash persistido. |

Las suites de GraphQL, límites, reseñas, reportes, token, imágenes y proceso de conexión que ya usaban operaciones vigentes conservan sus casos. Los 404 de `csrf-token` y `subir-archivo` siguen siendo regresiones explícitas de retirada. Las suites de reportes, reseñas y CSRF de productos bajo `tests/historicos-rest` ya estaban fuera de los 17 archivos del complemento. Su correspondencia está en la matriz aprobada.

## Huellas y alcance

Se revisaron las ramas de `tests/seguridad.test.ts` y `tests/seguridad-sesion-cookies.test.ts` y se conciliaron exclusivamente sus huellas bajo `fuentesTp4`. El registro de las ramas reservadas, las huellas históricas, la fixture acreditada de CA-31, el código acreditado de CA-75/76 y la lógica de reservas conservan la revisión base. El SDL y los endpoints vigentes también conservan esa revisión.

## Verificación aislada y pendientes

- RED `933fe17`. La prueba de inventario falló con 62 referencias a rutas o helpers REST. GREEN. La misma regresión pasó con la guarda de Vitest.
- Node con PostgreSQL bloqueado y filas de usuarios en memoria. Pasaron 32 casos de login, límite, tiempo uniforme, cookies, sesión y expiración. Express, Apollo, bcrypt y el reloj del límite se ejecutaron en el proceso de prueba. Siete comprobaciones HTTP adicionales confirmaron los errores exactos de coerción, validación y permisos.
- Vitest con guarda PostgreSQL. Pasaron 98 casos en siete archivos de inventario, sesión, superficie HTTP, CA-31, integración TP4, lanzador Docker simulado y composición de runners. El primer intento no pudo crear las fixtures de agregación porque faltaba el directorio de caché, y los subprocesos de `tsx` fallaron en `uv_os_get_passwd` dentro del sandbox. El reintento autorizado pasó tras crear el directorio y mantuvo los dobles. También pasaron `typecheck`, `codegen:check` y `openspec validate retirada-rest --strict`.
- Queda pendiente volver a ejecutar el complemento histórico completo con la imagen de la revisión final en el perfil autorizado y comprobar salida, resultados por archivo, cierre positivo y liberación de la reserva. La recuperación previa de la reserva por el supervisor no acredita aquella ejecución.
- La persistencia, los privilegios efectivos, el checklist en el perfil operativo y las acreditaciones de la revisión final siguen sujetos a sus perfiles autorizados. Esta verificación aislada no cambia el estado de las acreditaciones registradas.
