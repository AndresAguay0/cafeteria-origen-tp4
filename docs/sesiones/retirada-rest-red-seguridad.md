# RED de conservación de seguridad y del checklist

Base `109b6bb`. Alcance de 4.1 y 4.3 de `retirada-rest`. La matriz registra los destinos y las condiciones pendientes por caso. La revisión aislada solo acredita los controles que ejercita. [Matriz aprobada](../../openspec/changes/archive/2026-12-31-retirada-rest/design.md#matriz-de-seguridad-y-de-transporte) · [Superficie HTTP aprobada](../../openspec/changes/archive/2026-12-31-retirada-rest/specs/servidor-graphql/spec.md#requirement-superficie-http-final)

## Correcciones de la consigna

| Falla | Caso original y destino vigente | Estado de esta fase |
| --- | --- | --- |
| 1 · SQL en login | `seguridad-login` → `seguridad-sesion-graphql` CA-4 a CA-6. Se mantiene la comprobación de los parámetros y del error genérico. | Variantes benignas de credenciales verificadas en sesión aislada. Las entradas de regresión históricas se conservan sin ejecutarlas en esta fase. |
| 2 · SQL en catálogo | Búsqueda y filtro por origen → `catalogo-graphql` CA-3/4/20. Conservar dominio de origen y vinculación de parámetros. | Consultas contra PostgreSQL pendientes. |
| 3 · SQL en mesa | Filtro de mesa → `gestion-pedidos-filtros` CA-7/9 y `gestion-pedidos-limites` CA-13. | Parametrización SQL real pendiente. |
| 4 · SQL en reportes | Filtro por origen → `administracion` CA-17 y `seguridad-administracion-graphql` CA-18. Conservar resultado limitado al origen y rechazo de un origen fuera de dominio. | PostgreSQL y acceso efectivo a tablas pendientes. |
| 5 · XSS reflejado | Mensaje general → `seguridad-graphql` CA-9/10/12 y 404 JSON de CA-29. Mensaje de login → `seguridad-sesion-graphql` CA-4/5/6. | 404 de forma cerrada e igualdad de mensajes de sesión comprobados en Vitest. Las pruebas de entrada histórica siguen disponibles. |
| 6 · XSS almacenado | Renderizado de reseñas en texto y comprobación estática de `innerHTML` de `seguridad.test.ts`. | Se conserva el caso DOM y el control XSS-04 para su traslado en 4.4. |
| 7 · XSS de DOM del panel | Aserción estática de `innerHTML` y regresiones DOM del panel con contenido textual. | Se conserva la cobertura existente. La corrida aislada incluye el panel de imágenes. |
| 8 · CSRF | `seguridad-graphql` CA-5/6/7 y sesión CA-15/16 para Apollo. En imágenes se conservan origen, sesión y token propio. | HTTP de sesión CA-69/71, cookies CA-9 e imágenes CA-10/11 y sesión CA-31 en Vitest. |
| 9 · Validación de pedidos | Cantidad negativa → `crear-pedido` CA-9. Cantidad no numérica → CA-11. Ambas aserciones conservan ausencia de escritura. | PostgreSQL pendiente. |
| 10 · Subida de archivos | `imagenes-ruta` CA-1 a CA-12, sesión CA-30/31 y CA-73/74 de confinamiento. | HTTP aislado para método, tamaño, tipos, nombre y controles. Pasaron los puertos aislados de confinamiento, queda pendiente el recorrido reservado real. |
| 11 · Contraseñas | Comprobación del hash almacenado y exposición de campos públicos en administración CA-26/27/28. | Casos trasladados a GraphQL. La comprobación de persistencia y autenticación real queda pendiente. |
| 12 · Límite de login | `seguridad-sesion-limite` CA-7/8/10 y recuperación controlada después de la ventana. | Verificada recuperación en el mismo origen y con reloj controlado. La identidad provino de una fixture. |
| 13 · Cookies | `Set-Cookie` de `login`. Conservar HttpOnly, SameSite y Secure en producción. | HttpOnly y SameSite comprobados en la fixture HTTP. Secure en el entorno de producción pendiente. |
| 14 · ID de sesión | Sesiones independientes y regeneración al iniciar sesión. | Se verificaron formato, diferencia e invalidación de la sid previa en Vitest. |
| 15 · Expiración | `sesion-expiracion` conserva la eliminación en memoria. El rechazo HTTP se traslada del diagnóstico a `yo` y `usuarios`. | Ambas rutas GraphQL comprobaron expiración y eliminación en Vitest. |
| 16 · Cierre | `sesion.test.ts` CA-12/13 y sesión CA-71 conservan el vencimiento de la cookie, eliminación de la sid e identidad ajena intacta. | HTTP aislado CA-71 y rechazo de subida con la sid anterior. Recorrido reservado real pendiente. |
| 17 · Enumeración | `seguridad-sesion-graphql` CA-4/5/6 y `seguridad-login-tiempo` CA-1/2/4/5/6 conservan el mensaje uniforme y la comparación del hash ficticio. | Cuenta inexistente y contraseña incorrecta dieron la misma respuesta aislada. Consultas y comparación real pendientes. |
| 18 · Permisos de administración | `seguridad-administracion-graphql` CA-1/2 y DOM de acceso al panel. | Rechazo por sesión ausente o vencida en fixtures HTTP. Roles de carga comprobados en `imagenes-ruta` CA-10 aislado. |
| 19 · Rol propio | `seguridad-administracion-graphql` CA-6/7/13 conserva el rol y las sesiones en rechazos. | PostgreSQL pendiente. |
| 20 · Ejecutor de conectividad | Administración CA-23/24 y los dos casos CA-75/76 conservan el rechazo y el requisito de cero llamadas al ejecutor. | Casos existentes preservados. Quedan fuera de la ejecución los escenarios de reproducción y el recorrido real. |
| 21 · Diagnóstico | Las dos variantes de `seguridad.test.ts` tienen equivalente en CA-29 con agentes anónimo y ADMIN. La lista de campos del antiguo 200 se extingue. | Pasó el 404 JSON exacto para ambos agentes, sin invocar el diagnóstico. CFG-03/04 quedan en RED. |
| 22 · Errores internos | `seguridad-graphql` CA-9 a CA-12 y los errores de lectura de `dataloader-pedidos` CA-12. | Pasó el saneamiento con puertos de lectura simulados. |
| 23 · Cabeceras | Caso HTTP de `seguridad.test.ts`, archivos estáticos de 2.2 y CFG-01. | Se conserva su destino y la evidencia HTTP aislada de 2.2. |
| 24 · Privilegios de PostgreSQL | `seguridad.test.ts`, controles SQLI-03/05 y evidencia de identidad efectiva de la reserva. | Acreditación real pendiente. |
| 25 · Introspección | `seguridad-graphql` CA-25 a CA-28 conserva el comportamiento por entorno y las consultas ordinarias. | Se conservó la suite. Revalidación del perfil real pendiente. |
| 26 · Alias y límite | `seguridad-sesion-graphql` CA-11 y `seguridad-sesion-limite` CA-8/10. | Verificada recuperación aislada del contador. Conteo del recorrido HTTP real pendiente. |
| 27 · Profundidad | `seguridad-limites-consulta` mantiene sus límites y fragmentos. | Suite preservada. |
| 28 · Costo y paginación | `seguridad-limites-consulta` y DataLoader mantienen límites y selección de datos. | Regresiones aisladas de DataLoader pasaron. Medición SQL pendiente. |
| 29 · Batching | `seguridad-graphql` CA-16 conserva el rechazo y el contador sin mutaciones. | Caso preservado. |
| 30 · Autorización por campo | `seguridad-graphql` CA-24 a CA-29 conserva sin sesión, CLIENTE, MOZO, BARISTA y ADMIN. Verifica `Pedido.cliente` y `Mesa.pedidos`. | `dataloader-pedidos` verificó los roles con caché y por campo en aislamiento. Los casos HTTP reservados con PostgreSQL quedan pendientes. |
| 31 · Sugerencias y errores | `seguridad-graphql` CA-9/10/12 y formateador fijo. | Errores de lectura saneados en Vitest. |
| 32 · Tamaño HTTP | `seguridad-graphql` CA-18 a CA-24. Se preserva el 413 previo a GraphQL y el alcance del límite. | CA-24 corroborado por `retirada-rest-servidor`. Resto de la selección Node preservado. |

## Casos de transición de la matriz

| Casos | Conciliación |
| --- | --- |
| Sesión CA-3 REST, CA-17, CA-18 y CA-19 | El login GraphQL regenera la sesión. La comprobación aislada confirma que la sid válida llega a `yo` y a la subida. La cookie Secure en HTTPS queda pendiente del perfil de producción. El login REST retirado se comprueba por 404 sin cookie. El cierre por GraphQL conserva invalidación y rechazo posterior de imágenes. Se mantiene la evidencia HTTP aislada sin equipararla a la acreditación real. |
| Sesión CA-8 · contador compartido | Se extingue la equivalencia entre dos transportes de autenticación. Permanecen CA-7 a CA-11 por GraphQL y recuperación con el mismo origen. |
| Cookies CA-1 y CA-2 | Se conserva la lectura GraphQL con ambas posiciones de la cookie ajena y la distinción de una sid inutilizable. La variante reservada sigue pendiente de migración operativa. |
| Cookies CA-3 | `yo` conserva la decodificación positiva. Se reemplazó la lectura REST en el caso Node. |
| Cookies CA-4/5 | Login válido por GraphQL con cookie inválida en CA-4. CA-5 de login REST era duplicado durante coexistencia. |
| Cookies CA-6 | Se mantienen ambas posiciones de la cookie ajena y regeneración de la sid. |
| Cookies CA-7 | El logout de GraphQL conserva las dos variantes inválidas y el vencimiento. |
| Cookies CA-8 | Se conservan las dos posiciones, la invalidación y el vencimiento de la cookie. La variante de coexistencia se mantiene como antecedente, pendiente de retirar en GREEN. |
| Cookies CA-9 | Se sustituyó el POST REST por el rechazo HTTP 400 de Apollo al transporte simple de `logout`. Ambas posiciones preservan la sesión y no emiten cookie de vencimiento. |
| Administración CA-26 | `usuarios` debe incluir al ADMIN de prueba y devolver únicamente `id`, `usuario`, `nombre` y `rol`. Se conserva el rechazo del campo privado en CA-4. |
| Administración CA-27 | `actualizarUsuario` devuelve campos públicos tanto al editar el nombre como al cambiar la contraseña. La selección del campo privado se rechaza sin aplicar la edición; se comprueba el login posterior. |
| Administración CA-28 | `cambiarMiContrasena` conserva `Usuario!`. Se comprueba que el campo privado es rechazado y que el nuevo hash solo queda en persistencia. |
| Reportes REST CA-1 | Falta de sesión, sid vencida y sid desconocida en `seguridad-reportes-graphql`. |
| Reportes REST CA-2/3 | Rechazo para CLIENTE, MOZO y BARISTA. ADMIN conserva los cinco resultados en los tests de reportes y administración. |
| Reseñas REST CA-1/2/3 | `eliminarResena`: CA-21 sin sesión, CA-22 con rol ajeno y CA-20 borrado como ADMIN. |
| Reseñas REST CA-4/5 | CA-23/24 conservan errores y ausencia de efectos. La protección ante formatos simples y GET se comprueba por Apollo. |
| Límite de longitud de reseñas TP4 | `seguridad-resenas-graphql` CA-13/15 conserva el rechazo de texto demasiado largo y la ausencia de alta. La persistencia queda pendiente del perfil real. |
| CSRF de productos REST CA-1/2/3/4 | Las variantes sin token, token incorrecto, origen ajeno y alta permitida pierden su POST de negocio. Conservan creación GraphQL y controles efectivos de transporte. |
| CSRF de productos REST CA-5/6/7/8 | Las cuatro variantes pierden su PUT de negocio. Se conserva edición GraphQL y el rechazo de transporte aplicable. |
| CSRF de productos REST CA-9/10/11/12 | Las cuatro variantes pierden su DELETE de negocio. Se conserva baja lógica GraphQL y el rechazo de transporte aplicable. |
| CSRF de productos REST CA-13/14/15 | Referer ajeno, precedencia de origen y token de otra sesión pasan a imágenes. Pasaron las tres variantes aisladas y sus aserciones de ausencia de escrituras. |
| Transporte CA-66/67/68 | Conservar agente, consulta única, cancelación y rechazos del token. Los contratos quedan en `transporte-csrf-tp4`. |
| Transporte CA-69 | Se conserva el POST de imágenes con cambio de sesión y rechazo de token cruzado. Los otros tres verbos pertenecían a rutas de negocio retiradas. |
| Transporte CA-70 | Login inicial y repetido, JSON de identidad y alta pública migran a GraphQL. El cambio de estado conserva rechazo anónimo y éxito del personal autorizado en gestión de pedidos. El alta y la transición reales quedan pendientes. |
| Transporte CA-71 | Se verificó invalidación de sid y rechazo de una subida posterior. |
| Transporte CA-72 | Se extingue el doble intento REST sin token y con token. La protección de GraphQL y el alta funcional conservan sus casos específicos. |
| Imágenes CA-31/73/74 | Se mantiene aislamiento entre tokens, confinamiento de la escritura y restitución de recursos propios. Los puertos aislados no acreditan el entorno reservado real. |
| Administración CA-75/76 | Quedan los dos casos históricos diferenciados y sus oráculos de rechazo y cero invocaciones. El cambio del participante reservado y su acreditación están pendientes. |

Los casos existentes que reproducen entradas de explotación quedan intactos y fuera de la ejecución de esta fase. El RED traslada los controles defensivos y las aserciones aplicables sin crear ni ejecutar reproducciones de explotación. Los archivos de sesiones reservadas, el inventario y los permisos de ejecución no se modificaron.

## Evidencia aislada

Checklist CA-29/31 usa el script vigente en una VM con archivos de prueba superpuestos en memoria. La fixture de diagnóstico tiene una respuesta inocua y las variantes de imágenes se analizan como texto. No se ejecuta la app desprotegida de ninguna fixture. En el árbol vigente, CFG-03, CFG-04 y AUTH-14 siguen apuntando a ubicaciones anteriores. Las fixtures con diagnóstico montado u operación en el SDL resultan aprobadas indebidamente. La referencia con sesión y rol válidos tampoco se reconoce. El análisis aprueba las fixtures en las que faltan CSRF, origen, lista de extensiones o límite de tamaño. Estos son los nueve fallos esperados de 4.3.

La selección terminó con **9 fallos esperados y 156 pruebas aprobadas** sobre 165 pruebas y ocho archivos. Los fallos se concentraron en el checklist. Pasaron `typecheck`, OpenSpec estricto y `git diff --check`. La suite de sesión usa un doble de autenticación para ejercitar Apollo, el reloj del contador y las sesiones reales en memoria bajo la guarda de PostgreSQL. Las escrituras de imagen HTTP se registran con dobles. El confinamiento existente usa un árbol temporal propio.

La verificación del almacenamiento de hashes y la edición de usuarios, la persistencia de pedidos y reportes, el ciclo reservado de seguridad, la comprobación de privilegios efectivos y la acreditación del checklist en el perfil final siguen pendientes. Las tareas 4.1 y 4.3 quedan abiertas. La implementación del checklist, el SDL operativo y las autorizaciones se conservan.

Selección ejecutada desde el worktree

```powershell
$seleccionRed = @(
  'tests/vitest/retirada-rest-checklist.vitest.test.ts',
  'tests/vitest/retirada-rest-sesion-seguridad.vitest.test.ts',
  'tests/vitest/retirada-rest-servidor.vitest.test.ts',
  'tests/vitest/reserva-pg-guard.vitest.test.ts',
  'tests/vitest/dataloader-pedidos.vitest.test.ts',
  'tests/vitest/cliente-graphql-imagenes.vitest.test.ts',
  'tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts',
  'tests/vitest/confinamiento-imagenes-tp4.vitest.test.ts'
)
node node_modules/vitest/vitest.mjs run @seleccionRed --reporter=dot
```
