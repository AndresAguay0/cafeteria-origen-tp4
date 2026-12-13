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
| 17 | `csrf-token` por REST | Se mantiene como REST. | La subida de archivos exige token CSRF. |
| 18 | Mesas válidas | Número entero entre 1 y 20, como constante. Si está fuera de rango, `BAD_USER_INPUT`. | No hay tabla de mesas. |
| 19 | Filtro `precioMax` | Se calcula como `COALESCE(gramos,0) * precio_por_gramo + precio_base`. | Es la fórmula de `calcularPrecio` en `catalogo.ts`. |
| 20 | `Variedad.descripcion` | Se toma de `NOTAS_ORIGEN` en `catalogo.ts`. | Constante en el código. |
| 21 | Autor de las reseñas | Sale de la sesión: el nombre del usuario, o su username si no tiene nombre. | La consigna exige sesión. El REST lo toma del body. |
| 22 | Cantidad por ítem | Entero entre 1 y 20. | Lo pide la consigna. El service actual permite hasta 100 y debe cambiar. |
| 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, así que requiere cambios. |
| 24 | Texto de reseña | Entre 1 y 500 caracteres. | Lo pide la consigna. El service actual acepta hasta 1000. |
| 25 | `Producto.descripcion` | Se agrega como `String`. | La columna existe y el panel la usa. |
| 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol`. | Lo pide la consigna. El REST solo verifica que quien llama sea admin. |
| 27 | Filtros de fecha en todos los reportes | `desde` y hasta en `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. | Extensión para que todos los reportes sean consistentes. No la pide la consigna. |
| 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
| 29 | Cambio de contraseña propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesión, y cada uno cambia solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
| 30 | Mensajes de error | Mensajes fijos en castellano por código, sin datos de la entrada. | Evita reflejar contenido del cliente (VUL-06) y describir el esquema. |
| 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y todo error sin código esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no está en la lista de códigos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de `actualizarUsuario`. |
| 32 | Regeneración de la sesión en el login | Si `login` llega con una cookie `sid` de una sesión anterior, esa sesión se borra del servidor antes de crear la nueva. La cookie vieja deja de servir. | Evita la fijación de sesión. Hoy `crearSesion` genera un id nuevo pero no borra la sesión anterior. Lo pide la corrección descrita en `src/middleware/sesion.ts`. |
| 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
| 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no son válidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones enviadas por GET. El código HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST` no está en la lista de códigos de AGENTS.md y es un error esperado, así que no puede quedar como `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglés describe cómo saltear la protección. Verificado con un experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
| 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
| 36 | Máximo de alias por operación | 5 alias por operación, con una regla de validación general en servidor-graphql. Una operación que lo supere se rechaza antes de ejecutarse con GRAPHQL_VALIDATION_FAILED (dec. 31 → BAD_USER_INPUT). | Con el contador por intento, 5 alias agotan el límite de intentos, y ninguna operación puede saltearlo (falla 26). Número no fijado por la consigna; tomado por el área B sin confirmación del grupo. Cambiarlo es una constante. |
| 37 | Versión de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo académico que corre en Docker local, sin exposición pública. Migrar a 5.x requiere cambiar la integración con Express (`@as-integrations/express4`) y revisar los tests y la verificación de CSRF (dec. 34), con 8 días de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |

## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)

- La consigna menciona el stock del panel, pero el TP4 no tiene esa columna. Se decidió no agregarla.
- `probarConexion` devuelve `ResultadoPing` en lugar de `Boolean!`, para que el panel siga mostrando la salida del comando.
- El panel de administración conserva sus funciones. Las operaciones que no están en la consigna exigen rol ADMIN.
- `reportes` no tenía control de rol en el TP4. Ahora lo tiene: es una corrección nueva.
- Las colecciones tienen `limit` con máximo 100 (falla 28).
- Los estados de pedido se traducen entre la base (en minúsculas y español) y el enum de GraphQL.